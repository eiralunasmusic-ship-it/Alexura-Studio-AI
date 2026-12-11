import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  INITIAL_AUDIT_LOGS,
  INITIAL_COLLABORATORS,
  INITIAL_COPILOT_MESSAGES,
  INITIAL_HARDWARE_KEYS,
  INITIAL_MEDIA_ASSETS,
  INITIAL_PROJECTS,
  INITIAL_RENDER_JOBS,
  INITIAL_SUBTITLE_CUES,
  INITIAL_TIMELINE_CUES,
} from '../src/data/studioMockData';
import type {
  AIUsage,
  AuditLogEntry,
  AudioTrack,
  CollaboratorMember,
  CopilotMessage,
  HardwareKeyDevice,
  MediaAsset,
  Notification,
  ProjectSettings,
  RenderJob,
  StudioProject,
  SubtitleCue,
  TimelineCue,
  User,
  UserPreferences,
  VideoTrack,
  Workspace,
  WorkspaceMember,
  WorkspaceRole,
} from '../src/types/studio';
import { runDatabaseMigrations, type SchemaMigrationRecord } from './migrations';
import type { PendingUploadRecord } from './storage';

export function getDataDir(): string {
  return process.env.ALEXURA_DATA_DIR
    ? path.resolve(process.env.ALEXURA_DATA_DIR)
    : path.resolve(process.cwd(), '.alexura-data');
}

export function getMediaDir(): string {
  return path.resolve(getDataDir(), 'media');
}

export function getDbPath(): string {
  return path.resolve(getDataDir(), 'studio-db.json');
}

export interface StoredUser extends User {
  passwordHash?: string;
  passwordSalt?: string;
  authProvider?: 'local' | 'firebase' | 'demo';
  emailVerified?: boolean;
}

export interface StudioDatabase {
  schemaMigrations: SchemaMigrationRecord[];
  users: StoredUser[];
  workspace: Workspace;
  workspaces: Workspace[];
  workspaceMembers: WorkspaceMember[];
  projects: StudioProject[];
  mediaAssets: MediaAsset[];
  mediaFileMap: Record<string, { fileName: string; mimeType: string }>;
  pendingUploads: Record<string, PendingUploadRecord>;
  audioTracks: AudioTrack[];
  videoTracks: VideoTrack[];
  projectSettings: Record<string, ProjectSettings>;
  renderJobs: RenderJob[];
  aiUsage: AIUsage;
  notifications: Notification[];
  preferences: UserPreferences;
  userPreferences: Record<string, UserPreferences>;
  timelineCues: TimelineCue[];
  projectSubtitles: Record<string, SubtitleCue[]>;
  copilotMessages: CopilotMessage[];
  collaborators: CollaboratorMember[];
  auditLogs: AuditLogEntry[];
  hardwareKeys: HardwareKeyDevice[];
}

const SESSION_SECRET =
  process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

export function hashPassword(
  password: string,
  salt?: string
): { hash: string; salt: string } {
  const actualSalt = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, actualSalt, 64).toString('hex');
  return { hash: derived, salt: actualSalt };
}

export function verifyPassword(
  password: string,
  storedHash: string,
  storedSalt: string
): boolean {
  const derived = crypto.scryptSync(password, storedSalt, 64);
  const expected = Buffer.from(storedHash, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function signSessionToken(userId: string): string {
  const payload = Buffer.from(
    JSON.stringify({
      sub: userId,
      iat: Date.now(),
      exp: Date.now() + 1000 * 60 * 60 * 24 * 7, // 7 days
    })
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string): { sub: string } | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [payload, sig] = parts;
    const expectedSig = crypto
      .createHmac('sha256', SESSION_SECRET)
      .update(payload)
      .digest('base64url');
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!decoded?.sub || typeof decoded.exp !== 'number' || decoded.exp < Date.now()) {
      return null;
    }
    return { sub: String(decoded.sub) };
  } catch {
    return null;
  }
}

export function buildDefaultPreferences(userId: string): UserPreferences {
  return {
    userId,
    language: 'en',
    gpuAcceleration: true,
    proxyResolution: 'Half (1920 × 803)',
    audioBuffer: '256 Samples (Low Latency)',
    timecodeFormat: 'SMPTE Non-Drop (23.976)',
    autosaveDefault: true,
    updatedAt: new Date().toISOString(),
  };
}

function createInitialDatabase(): StudioDatabase {
  const nowIso = new Date().toISOString();
  const defaultUser: StoredUser = {
    id: 'usr-elena-01',
    email: 'elena@alexura.cinema',
    name: 'Elena Rostova',
    studioName: 'Rostova Cinema Lab',
    role: 'Master Director',
    initials: 'ER',
    createdAt: nowIso,
    authProvider: 'demo',
    emailVerified: true,
  };

  const defaultWorkspace: Workspace = {
    id: 'ws-rostova-01',
    name: 'Rostova Cinema Lab',
    ownerId: defaultUser.id,
    nodeRegion: 'US-WEST-04 • Metal 3',
    storageLimitGb: 2000,
    storageUsedGb: Number(
      INITIAL_PROJECTS.reduce((acc, p) => acc + p.sizeGb, 0).toFixed(1)
    ),
    creditsRemaining: 4850,
    createdAt: nowIso,
  };

  const settingsMap: Record<string, ProjectSettings> = {};
  const audioTracks: AudioTrack[] = [];
  const videoTracks: VideoTrack[] = [];

  for (const proj of INITIAL_PROJECTS) {
    settingsMap[proj.id] = {
      projectId: proj.id,
      language: proj.interface_locale || 'en',
      interface_locale: proj.interface_locale || 'en',
      song_language: proj.song_language || 'en',
      lyrics_language: proj.lyrics_language || proj.song_language || 'en',
      output_subtitle_language: proj.output_subtitle_language || 'en',
      multilingualPipeline: {
        autoTranscribe: true,
        autoTranslateSubtitles: proj.song_language !== proj.output_subtitle_language,
        preserveOriginalLyrics: true,
      },
      resolution: proj.resolution,
      aspectRatio: proj.aspectRatio,
      fps: proj.fps,
      colorSpace: proj.colorSpace,
      viewingLut: 'Alexura_CyanNoir_v2.cube',
      defaultExportFormat: 'ProRes 4444 XQ • 4K HDR',
      autosaveEnabled: true,
      autosaveIntervalSec: 60,
      autoArchiveDays: 30,
      warningLeadDays: 14,
      slackChannel: '#audio-post-alerts',
    };

    audioTracks.push({
      id: `atrk-${proj.id}`,
      projectId: proj.id,
      name: proj.audioTrack,
      bpm: proj.bpm,
      keySignature: 'F Minor',
      durationSec: 228,
      sampleRateHz: 96000,
      lufs: -11.4,
      muted: false,
      solo: false,
    });

    videoTracks.push({
      id: `vtrk-${proj.id}`,
      projectId: proj.id,
      name: 'V1 Master Plate',
      resolution: proj.resolution,
      fps: proj.fps,
      colorSpace: proj.colorSpace,
      clipCount: proj.scenesCount,
      locked: false,
    });
  }

  const defaultPrefs = buildDefaultPreferences(defaultUser.id);

  const db: StudioDatabase = {
    schemaMigrations: [],
    users: [defaultUser],
    workspace: defaultWorkspace,
    workspaces: [defaultWorkspace],
    workspaceMembers: [
      {
        id: `wsm-${defaultWorkspace.id}-${defaultUser.id}`,
        workspaceId: defaultWorkspace.id,
        userId: defaultUser.id,
        role: 'owner',
        createdAt: nowIso,
      },
    ],
    projects: INITIAL_PROJECTS.map((p) => ({
      ...p,
      ownerId: defaultUser.id,
      workspaceId: defaultWorkspace.id,
      language: p.interface_locale || 'en',
      interface_locale: p.interface_locale || 'en',
      song_language: p.song_language || 'en',
      lyrics_language: p.lyrics_language || p.song_language || 'en',
      output_subtitle_language: p.output_subtitle_language || 'en',
      defaultExportFormat: 'ProRes 4444 XQ • 4K HDR',
      autosaveEnabled: true,
      autosaveIntervalSec: 60,
      description: `${p.paradigm} production mastered in ${p.colorSpace} at ${p.bpm} BPM.`,
    })),
    mediaAssets: INITIAL_MEDIA_ASSETS.map((asset) => ({
      ...asset,
      ownerId: defaultUser.id,
      workspaceId: defaultWorkspace.id,
      projectId: asset.projectId || INITIAL_PROJECTS[0].id,
    })),
    mediaFileMap: {},
    pendingUploads: {},
    audioTracks,
    videoTracks,
    projectSettings: settingsMap,
    renderJobs: INITIAL_RENDER_JOBS.map((job) => ({
      ...job,
      ownerId: defaultUser.id,
      workspaceId: defaultWorkspace.id,
      projectId: job.projectId || INITIAL_PROJECTS[0].id,
    })),
    aiUsage: {
      creditsRemaining: 4850,
      creditsUsedMonthly: 1150,
      copilotRequests: 18,
      stemAnalyses: 9,
      renderPasses: 14,
      lastUpdated: nowIso,
    },
    notifications: [
      {
        id: 'notif-1',
        userId: defaultUser.id,
        title: 'AI Copilot Cue Ready (01:02:14:09)',
        message: 'Beat-locked dolly push awaiting director sign-off.',
        category: 'copilot',
        severity: 'info',
        read: false,
        targetScreen: 'copilot',
        createdAt: '12m ago',
      },
      {
        id: 'notif-2',
        userId: defaultUser.id,
        title: 'VFR Frame Mismatch Detected',
        message: 'Anamorphic_Rain_DepthPass.exr requires 23.976p conform.',
        category: 'media',
        severity: 'error',
        read: false,
        targetScreen: 'media',
        createdAt: '38m ago',
      },
      {
        id: 'notif-3',
        userId: defaultUser.id,
        title: 'Auto-Archive Warning (2d Left)',
        message: 'Subterfuge Synthwave Teaser approaching 30d cold tier.',
        category: 'lifecycle',
        severity: 'warning',
        read: false,
        targetScreen: 'library',
        createdAt: '2h ago',
      },
    ],
    preferences: defaultPrefs,
    userPreferences: {
      [defaultUser.id]: defaultPrefs,
    },
    timelineCues: INITIAL_TIMELINE_CUES,
    projectSubtitles: INITIAL_SUBTITLE_CUES,
    copilotMessages: INITIAL_COPILOT_MESSAGES,
    collaborators: INITIAL_COLLABORATORS,
    auditLogs: INITIAL_AUDIT_LOGS,
    hardwareKeys: INITIAL_HARDWARE_KEYS,
  };

  runDatabaseMigrations(db);
  return db;
}

function ensureDirectories() {
  const dataDir = getDataDir();
  const mediaDir = getMediaDir();
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  if (!fs.existsSync(mediaDir)) {
    fs.mkdirSync(mediaDir, { recursive: true });
  }
}

export function loadDatabase(): StudioDatabase {
  ensureDirectories();
  const dbPath = getDbPath();
  if (!fs.existsSync(dbPath)) {
    const initial = createInitialDatabase();
    saveDatabase(initial);
    return initial;
  }
  try {
    const raw = fs.readFileSync(dbPath, 'utf8');
    const parsed = JSON.parse(raw) as StudioDatabase;
    if (!parsed.projects || (!parsed.workspace && !parsed.workspaces)) {
      const initial = createInitialDatabase();
      saveDatabase(initial);
      return initial;
    }
    const { db, changed } = runDatabaseMigrations(parsed);
    if (changed) {
      saveDatabase(db);
    }
    return db;
  } catch {
    const initial = createInitialDatabase();
    saveDatabase(initial);
    return initial;
  }
}

export function saveDatabase(db: StudioDatabase): void {
  ensureDirectories();
  const dbPath = getDbPath();
  const tmpPath = `${dbPath}.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpPath, dbPath);
}

export function getWorkspaceRole(
  db: StudioDatabase,
  workspaceId: string | undefined,
  userId: string
): WorkspaceRole | null {
  if (!workspaceId) return null;
  const ws = db.workspaces.find((w) => w.id === workspaceId);
  if (ws && ws.ownerId === userId) return 'owner';
  const member = db.workspaceMembers.find(
    (m) => m.workspaceId === workspaceId && m.userId === userId
  );
  return member?.role || null;
}

export function canReadProject(
  db: StudioDatabase,
  project: StudioProject,
  userId: string
): boolean {
  if (project.ownerId === userId) return true;
  const role = getWorkspaceRole(db, project.workspaceId, userId);
  return role !== null;
}

export function canEditProject(
  db: StudioDatabase,
  project: StudioProject,
  userId: string
): boolean {
  if (project.ownerId === userId) return true;
  const role = getWorkspaceRole(db, project.workspaceId, userId);
  return role === 'owner' || role === 'admin' || role === 'editor';
}

export function canDeleteProject(
  db: StudioDatabase,
  project: StudioProject,
  userId: string
): boolean {
  if (project.ownerId === userId) return true;
  const role = getWorkspaceRole(db, project.workspaceId, userId);
  return role === 'owner' || role === 'admin';
}

export function canReadMediaAsset(
  db: StudioDatabase,
  asset: MediaAsset,
  userId: string
): boolean {
  if (asset.ownerId === userId) return true;
  if (asset.projectId) {
    const project = db.projects.find((p) => p.id === asset.projectId);
    if (project) return canReadProject(db, project, userId);
  }
  if (asset.workspaceId) {
    return getWorkspaceRole(db, asset.workspaceId, userId) !== null;
  }
  return false;
}

export function canEditMediaAsset(
  db: StudioDatabase,
  asset: MediaAsset,
  userId: string
): boolean {
  if (asset.ownerId === userId) return true;
  if (asset.projectId) {
    const project = db.projects.find((p) => p.id === asset.projectId);
    if (project) return canEditProject(db, project, userId);
  }
  if (asset.workspaceId) {
    const role = getWorkspaceRole(db, asset.workspaceId, userId);
    return role === 'owner' || role === 'admin' || role === 'editor';
  }
  return false;
}

export function ensurePersonalWorkspace(
  db: StudioDatabase,
  user: StoredUser
): Workspace {
  const existingOwned = db.workspaces.find((w) => w.ownerId === user.id);
  if (existingOwned) {
    const hasMember = db.workspaceMembers.some(
      (m) => m.workspaceId === existingOwned.id && m.userId === user.id
    );
    if (!hasMember) {
      db.workspaceMembers.push({
        id: `wsm-${existingOwned.id}-${user.id}`,
        workspaceId: existingOwned.id,
        userId: user.id,
        role: 'owner',
        createdAt: new Date().toISOString(),
      });
    }
    return existingOwned;
  }

  const membership = db.workspaceMembers.find((m) => m.userId === user.id);
  if (membership) {
    const ws = db.workspaces.find((w) => w.id === membership.workspaceId);
    if (ws) return ws;
  }

  const nowIso = new Date().toISOString();
  const wsId = `ws-${user.id}`;
  const created: Workspace = {
    id: wsId,
    name: user.studioName || `${user.name}'s Studio`,
    ownerId: user.id,
    nodeRegion: 'US-WEST-04 • Metal 3',
    storageLimitGb: 500,
    storageUsedGb: 0,
    creditsRemaining: 2500,
    createdAt: nowIso,
  };
  db.workspaces.push(created);
  db.workspaceMembers.push({
    id: `wsm-${wsId}-${user.id}`,
    workspaceId: wsId,
    userId: user.id,
    role: 'owner',
    createdAt: nowIso,
  });
  return created;
}

export function getOrCreatePersonalPreferences(
  db: StudioDatabase,
  userId: string
): UserPreferences {
  if (!db.userPreferences[userId]) {
    db.userPreferences[userId] = buildDefaultPreferences(userId);
  }
  return db.userPreferences[userId];
}

export function upsertUserWithPersonalSpace(
  db: StudioDatabase,
  input: {
    id: string;
    email: string;
    name: string;
    studioName?: string;
    authProvider: 'local' | 'firebase' | 'demo';
    emailVerified?: boolean;
    passwordHash?: string;
    passwordSalt?: string;
  }
): { user: StoredUser; workspace: Workspace; created: boolean } {
  const normalizedEmail = input.email.trim().toLowerCase();
  let user = db.users.find(
    (u) => u.id === input.id || u.email.toLowerCase() === normalizedEmail
  );
  let created = false;

  if (!user) {
    const cleanName = input.name.trim() || normalizedEmail.split('@')[0];
    const initials =
      cleanName
        .split(/\s+/)
        .slice(0, 2)
        .map((s) => s[0]?.toUpperCase() || '')
        .join('') || 'AX';
    user = {
      id: input.id,
      email: normalizedEmail,
      name: cleanName,
      studioName: input.studioName?.trim() || `${cleanName} Studio`,
      role: 'Studio Director',
      initials,
      createdAt: new Date().toISOString(),
      authProvider: input.authProvider,
      emailVerified: input.emailVerified ?? false,
      passwordHash: input.passwordHash,
      passwordSalt: input.passwordSalt,
    };
    db.users.push(user);
    created = true;
  } else {
    if (input.name && input.authProvider === 'firebase') {
      user.name = input.name.trim() || user.name;
    }
    if (input.emailVerified !== undefined) {
      user.emailVerified = input.emailVerified;
    }
  }

  const workspace = ensurePersonalWorkspace(db, user);
  getOrCreatePersonalPreferences(db, user.id);

  if (created) {
    db.notifications.unshift({
      id: `notif-welcome-${Date.now()}`,
      userId: user.id,
      title: `Studio Provisioned: ${workspace.name}`,
      message: 'Private workspace, preferences, and media vault ready.',
      category: 'system',
      severity: 'success',
      read: false,
      targetScreen: 'dashboard',
      createdAt: 'Just now',
    });
  }

  return { user, workspace, created };
}

export function recomputeWorkspaceStorage(
  db: StudioDatabase,
  workspaceId?: string
): Workspace {
  const targetWsId = workspaceId || db.workspace.id;
  const ws =
    db.workspaces.find((w) => w.id === targetWsId) || db.workspace;

  const projectsGb = db.projects
    .filter((p) => (p.workspaceId || db.workspace.id) === ws.id)
    .reduce((acc, p) => acc + (p.sizeGb || 0), 0);

  const uploadedMediaGb = db.mediaAssets
    .filter((a) => (a.workspaceId || db.workspace.id) === ws.id)
    .reduce((acc, a) => {
      if (a.fileSizeBytes) return acc + a.fileSizeBytes / (1024 * 1024 * 1024);
      return acc;
    }, 0);

  ws.storageUsedGb = Number((projectsGb + uploadedMediaGb).toFixed(2));
  if (ws.id === db.workspace.id) {
    ws.creditsRemaining = db.aiUsage.creditsRemaining;
    db.workspace = ws;
  }
  return ws;
}

export function sanitizePublicUser(user: StoredUser): User {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    studioName: user.studioName,
    role: user.role,
    initials: user.initials,
    createdAt: user.createdAt,
  };
}

export function resolveSafeMediaPath(fileName: string): string | null {
  ensureDirectories();
  const mediaDir = getMediaDir();
  const safeBase = path.basename(fileName);
  const resolved = path.resolve(mediaDir, safeBase);
  if (!resolved.startsWith(mediaDir + path.sep)) {
    return null;
  }
  return resolved;
}
