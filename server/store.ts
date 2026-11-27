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
  TimelineCue,
  User,
  UserPreferences,
  VideoTrack,
  Workspace,
} from '../src/types/studio';

export const DATA_DIR = path.resolve(process.cwd(), '.alexura-data');
export const MEDIA_DIR = path.resolve(DATA_DIR, 'media');
export const DB_PATH = path.resolve(DATA_DIR, 'studio-db.json');
export const MAX_UPLOAD_BYTES = 50 * 1024 * 1024; // 50 MB

export const ALLOWED_MEDIA_EXTENSIONS: Record<
  string,
  { category: MediaAsset['category']; mime: string; codec: string }
> = {
  wav: { category: 'Audio Stems', mime: 'audio/wav', codec: 'PCM 24-bit / 96kHz' },
  mp3: { category: 'Audio Stems', mime: 'audio/mpeg', codec: 'MPEG-1 Layer 3 320kbps' },
  flac: { category: 'Audio Stems', mime: 'audio/flac', codec: 'FLAC Lossless 24-bit' },
  aiff: { category: 'Audio Stems', mime: 'audio/aiff', codec: 'AIFF Uncompressed' },
  m4a: { category: 'Audio Stems', mime: 'audio/mp4', codec: 'AAC / ALAC 48kHz' },
  ogg: { category: 'Audio Stems', mime: 'audio/ogg', codec: 'Ogg Vorbis' },
  mp4: { category: 'Video Plates', mime: 'video/mp4', codec: 'H.264 / HEVC 10-bit' },
  mov: { category: 'Video Plates', mime: 'video/quicktime', codec: 'ProRes 422 HQ' },
  webm: { category: 'Video Plates', mime: 'video/webm', codec: 'VP9 / AV1 Alpha' },
  png: { category: 'Image Keyframes', mime: 'image/png', codec: 'PNG 16-bit RGBA' },
  jpg: { category: 'Image Keyframes', mime: 'image/jpeg', codec: 'JPEG sRGB/P3' },
  jpeg: { category: 'Image Keyframes', mime: 'image/jpeg', codec: 'JPEG sRGB/P3' },
  webp: { category: 'Image Keyframes', mime: 'image/webp', codec: 'WebP Lossless' },
  tif: { category: 'Image Keyframes', mime: 'image/tiff', codec: 'TIFF 16-bit' },
  exr: { category: '3D / Depth', mime: 'application/octet-stream', codec: 'OpenEXR 32-bit Float' },
  obj: { category: '3D / Depth', mime: 'text/plain', codec: 'Wavefront 3D Mesh' },
  usdz: { category: '3D / Depth', mime: 'model/vnd.usdz+zip', codec: 'Apple USDZ Scene' },
};

interface StoredUser extends User {
  passwordHash?: string;
  passwordSalt?: string;
}

export interface StudioDatabase {
  users: StoredUser[];
  workspace: Workspace;
  projects: StudioProject[];
  mediaAssets: MediaAsset[];
  mediaFileMap: Record<string, { fileName: string; mimeType: string }>;
  audioTracks: AudioTrack[];
  videoTracks: VideoTrack[];
  projectSettings: Record<string, ProjectSettings>;
  renderJobs: RenderJob[];
  aiUsage: AIUsage;
  notifications: Notification[];
  preferences: UserPreferences;
  timelineCues: TimelineCue[];
  copilotMessages: CopilotMessage[];
  collaborators: CollaboratorMember[];
  auditLogs: AuditLogEntry[];
  hardwareKeys: HardwareKeyDevice[];
}

const SESSION_SECRET =
  process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

export function hashPassword(password: string, salt?: string): { hash: string; salt: string } {
  const actualSalt = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, actualSalt, 64).toString('hex');
  return { hash: derived, salt: actualSalt };
}

export function verifyPassword(password: string, storedHash: string, storedSalt: string): boolean {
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

function createInitialDatabase(): StudioDatabase {
  const defaultUser: StoredUser = {
    id: 'usr-elena-01',
    email: 'elena@alexura.cinema',
    name: 'Elena Rostova',
    studioName: 'Rostova Cinema Lab',
    role: 'Master Director',
    initials: 'ER',
    createdAt: new Date().toISOString(),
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

  const totalStorageGb = INITIAL_PROJECTS.reduce((acc, p) => acc + p.sizeGb, 0);

  return {
    users: [defaultUser],
    workspace: {
      id: 'ws-rostova-01',
      name: 'Rostova Cinema Lab',
      ownerId: defaultUser.id,
      nodeRegion: 'US-WEST-04 • Metal 3',
      storageLimitGb: 2000,
      storageUsedGb: Number(totalStorageGb.toFixed(1)),
      creditsRemaining: 4850,
    },
    projects: INITIAL_PROJECTS.map((p) => ({
      ...p,
      workspaceId: 'ws-rostova-01',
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
    mediaAssets: INITIAL_MEDIA_ASSETS,
    mediaFileMap: {},
    audioTracks,
    videoTracks,
    projectSettings: settingsMap,
    renderJobs: INITIAL_RENDER_JOBS,
    aiUsage: {
      creditsRemaining: 4850,
      creditsUsedMonthly: 1150,
      copilotRequests: 18,
      stemAnalyses: 9,
      renderPasses: 14,
      lastUpdated: new Date().toISOString(),
    },
    notifications: [
      {
        id: 'notif-1',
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
        title: 'Auto-Archive Warning (2d Left)',
        message: 'Subterfuge Synthwave Teaser approaching 30d cold tier.',
        category: 'lifecycle',
        severity: 'warning',
        read: false,
        targetScreen: 'library',
        createdAt: '2h ago',
      },
    ],
    preferences: {
      language: 'en',
      gpuAcceleration: true,
      proxyResolution: 'Half (1920 × 803)',
      audioBuffer: '256 Samples (Low Latency)',
      timecodeFormat: 'SMPTE Non-Drop (23.976)',
      autosaveDefault: true,
    },
    timelineCues: INITIAL_TIMELINE_CUES,
    copilotMessages: INITIAL_COPILOT_MESSAGES,
    collaborators: INITIAL_COLLABORATORS,
    auditLogs: INITIAL_AUDIT_LOGS,
    hardwareKeys: INITIAL_HARDWARE_KEYS,
  };
}

function ensureDirectories() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(MEDIA_DIR)) {
    fs.mkdirSync(MEDIA_DIR, { recursive: true });
  }
}

export function loadDatabase(): StudioDatabase {
  ensureDirectories();
  if (!fs.existsSync(DB_PATH)) {
    const initial = createInitialDatabase();
    saveDatabase(initial);
    return initial;
  }
  try {
    const raw = fs.readFileSync(DB_PATH, 'utf8');
    const parsed = JSON.parse(raw) as StudioDatabase;
    if (!parsed.projects || !parsed.workspace) {
      const initial = createInitialDatabase();
      saveDatabase(initial);
      return initial;
    }
    const fallbackLocale = parsed.preferences?.language || 'en';
    parsed.projects = parsed.projects.map((p) => {
      const iface =
        p.interface_locale === 'fr' || p.interface_locale === 'zh-CN' || p.interface_locale === 'en'
          ? p.interface_locale
          : fallbackLocale;
      const songLang = p.song_language || (typeof p.language === 'string' && p.language) || 'en';
      const lyricsLang = p.lyrics_language || songLang;
      const subLang = p.output_subtitle_language || iface;
      return {
        ...p,
        interface_locale: iface,
        song_language: songLang,
        lyrics_language: lyricsLang,
        output_subtitle_language: subLang,
      };
    });
    for (const proj of parsed.projects) {
      const existing = parsed.projectSettings?.[proj.id];
      if (existing) {
        const iface = existing.interface_locale || existing.language || proj.interface_locale || 'en';
        parsed.projectSettings[proj.id] = {
          ...existing,
          language: existing.language || iface,
          interface_locale: iface,
          song_language: existing.song_language || proj.song_language || 'en',
          lyrics_language: existing.lyrics_language || proj.lyrics_language || 'en',
          output_subtitle_language: existing.output_subtitle_language || proj.output_subtitle_language || iface,
          multilingualPipeline: existing.multilingualPipeline || {
            autoTranscribe: true,
            autoTranslateSubtitles:
              (existing.song_language || proj.song_language) !==
              (existing.output_subtitle_language || proj.output_subtitle_language),
            preserveOriginalLyrics: true,
          },
        };
      }
    }
    return parsed;
  } catch {
    const initial = createInitialDatabase();
    saveDatabase(initial);
    return initial;
  }
}

export function saveDatabase(db: StudioDatabase): void {
  ensureDirectories();
  const tmpPath = `${DB_PATH}.${process.pid}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpPath, DB_PATH);
}

export function recomputeWorkspaceStorage(db: StudioDatabase): Workspace {
  const projectsGb = db.projects.reduce((acc, p) => acc + (p.sizeGb || 0), 0);
  const uploadedMediaGb = Object.values(db.mediaAssets).reduce((acc, a) => {
    if (a.fileSizeBytes) return acc + a.fileSizeBytes / (1024 * 1024 * 1024);
    return acc;
  }, 0);
  db.workspace.storageUsedGb = Number((projectsGb + uploadedMediaGb).toFixed(2));
  db.workspace.creditsRemaining = db.aiUsage.creditsRemaining;
  return db.workspace;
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
  const safeBase = path.basename(fileName);
  const resolved = path.resolve(MEDIA_DIR, safeBase);
  if (!resolved.startsWith(MEDIA_DIR + path.sep)) {
    return null;
  }
  return resolved;
}
