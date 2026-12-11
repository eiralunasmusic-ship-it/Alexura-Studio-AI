import crypto from 'crypto';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { GoogleGenAI, Type } from '@google/genai';
import { ZodError } from 'zod';
import { STUDIO_IMAGES } from '../src/data/studioMockData';
import type {
  MediaAsset,
  Notification,
  ProjectSettings,
  RenderJob,
  StudioProject,
  SubtitleCue,
} from '../src/types/studio';
import {
  fromCanonicalSettingsPatch,
  mapCanonicalStatusToLegacy,
  toCanonicalMediaAsset,
  toCanonicalProject,
  toCanonicalProjectSettings,
  toCanonicalRenderJob,
  type CanonicalProjectSettings,
} from '../src/types/canonical';
import { isFirebaseAuthConfigured, verifyFirebaseIdToken } from './firebaseAdmin';
import {
  getMonitoringTelemetry,
  logger,
  requestLoggerMiddleware,
  type RequestWithContext,
} from './logger';
import {
  ALLOWED_MEDIA_EXTENSIONS,
  assembleMediaChunks,
  buildSignedUploadUrl,
  cleanupMediaChunks,
  deletePrivateMediaBinary,
  getStorageStatus,
  resolveMediaSpec,
  sanitizeOriginalFilename,
  verifyUploadSignature,
  writeMediaChunk,
  writePrivateMediaBinary,
  type PendingUploadRecord,
} from './storage';
import {
  canDeleteProject,
  canEditMediaAsset,
  canEditProject,
  canReadMediaAsset,
  canReadProject,
  ensurePersonalWorkspace,
  getMediaDir,
  getOrCreatePersonalPreferences,
  getWorkspaceRole,
  hashPassword,
  loadDatabase,
  recomputeWorkspaceStorage,
  resolveSafeMediaPath,
  sanitizePublicUser,
  saveDatabase,
  signSessionToken,
  upsertUserWithPersonalSpace,
  verifyPassword,
  verifySessionToken,
} from './store';
import {
  analyzeMediaAssetWithGemini,
  MediaAiError,
  type MediaAssetAnalyzerFn,
} from './mediaAnalyzer';
import {
  streamSubtitlesWithGemini,
  SubtitleAiError,
  type SubtitleGeneratorFn,
} from './subtitleGenerator';
import {
  ArchiveProjectSchema,
  AnalyzeMediaAssetSchema,
  AuditLogCreateSchema,
  BatchProjectsSchema,
  BatchTranscodeMediaSchema,
  CanonicalProjectPatchSchema,
  CanonicalSettingsPatchSchema,
  CollaboratorPatchSchema,
  CompleteChunkedUploadSchema,
  CompleteMediaUploadSchema,
  CopilotChatSchema,
  CopilotMessagesPutSchema,
  CreateNotificationSchema,
  CreateProjectSchema,
  CreateRenderJobSchema,
  HardwareKeyCreateSchema,
  InitChunkedUploadSchema,
  LoginSchema,
  MAX_UPLOAD_BYTES,
  MediaListQuerySchema,
  MediaPatchSchema,
  PreferencesPatchSchema,
  ProjectListQuerySchema,
  ProjectSettingsPutSchema,
  ProjectSubtitlesPutSchema,
  RegisterSchema,
  RequestMediaUploadUrlSchema,
  SubtitleGenerateSchema,
  TimelineCueCreateSchema,
  UpdateProjectSchema,
  UpdateRenderJobSchema,
} from './validation';

export class ApiError extends Error {
  statusCode: number;
  code: string;
  details?: unknown;

  constructor(statusCode: number, code: string, message: string, details?: unknown) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

function decodeHeaderFilename(rawHeader: string | string[] | undefined, fallback: string): string {
  if (typeof rawHeader !== 'string' || !rawHeader.trim()) return fallback;
  try {
    return decodeURIComponent(rawHeader);
  } catch {
    return rawHeader;
  }
}

function parseDurationLabelToSec(duration?: string): number {
  if (!duration) return 228;
  const parts = duration
    .trim()
    .split(':')
    .map((p) => Number.parseInt(p, 10));
  if (parts.some((n) => !Number.isFinite(n) || n < 0)) return 228;
  if (parts.length === 2) return Math.max(1, parts[0] * 60 + parts[1]);
  if (parts.length === 3) return Math.max(1, parts[0] * 3600 + parts[1] * 60 + parts[2]);
  return 228;
}

function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  const queryToken = req.query.token;
  if (typeof queryToken === 'string' && queryToken.trim()) {
    return queryToken.trim();
  }
  return null;
}

async function resolveAuthenticatedUserId(token: string): Promise<string | null> {
  const localVerified = verifySessionToken(token);
  if (localVerified) {
    const db = loadDatabase();
    const exists = db.users.some((u) => u.id === localVerified.sub);
    return exists ? localVerified.sub : null;
  }

  const firebaseDecoded = await verifyFirebaseIdToken(token);
  if (firebaseDecoded) {
    const db = loadDatabase();
    const email = firebaseDecoded.email || `${firebaseDecoded.uid}@firebase.alexura.local`;
    const displayName =
      typeof firebaseDecoded.name === 'string' && firebaseDecoded.name.trim()
        ? firebaseDecoded.name.trim()
        : email.split('@')[0];
    upsertUserWithPersonalSpace(db, {
      id: firebaseDecoded.uid,
      email,
      name: displayName,
      authProvider: 'firebase',
      emailVerified: Boolean(firebaseDecoded.email_verified),
    });
    saveDatabase(db);
    return firebaseDecoded.uid;
  }

  return null;
}

function requireAuth(req: RequestWithContext, _res: Response, next: NextFunction) {
  const token = extractBearerToken(req);
  if (!token) {
    next(new ApiError(401, 'AUTH_REQUIRED', 'Authentication token is required.'));
    return;
  }

  void resolveAuthenticatedUserId(token)
    .then((userId) => {
      if (!userId) {
        next(new ApiError(401, 'AUTH_INVALID', 'Invalid or expired authentication token.'));
        return;
      }
      req.userId = userId;
      next();
    })
    .catch((err) => next(err));
}

function paginate<T>(items: T[], page: number, limit: number) {
  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * limit;
  const data = items.slice(start, start + limit);
  return {
    items: data,
    pagination: {
      page: safePage,
      limit,
      total,
      totalPages,
      hasNext: safePage < totalPages,
      hasPrev: safePage > 1,
    },
  };
}

let subtitleGeneratorTestOverride: SubtitleGeneratorFn | null = null;

export function setSubtitleGeneratorForTests(fn: SubtitleGeneratorFn | null) {
  subtitleGeneratorTestOverride = fn;
}

export interface CreateApiAppOptions {
  analyzeMediaWithAi?: MediaAssetAnalyzerFn;
  streamSubtitlesWithAi?: SubtitleGeneratorFn;
}

export function createApiApp(options: CreateApiAppOptions = {}) {
  const analyzeMediaFn = options.analyzeMediaWithAi ?? analyzeMediaAssetWithGemini;
  const resolveSubtitleGenerator = (): SubtitleGeneratorFn =>
    options.streamSubtitlesWithAi ?? subtitleGeneratorTestOverride ?? streamSubtitlesWithGemini;
  const app = express();
  app.use(requestLoggerMiddleware);
  app.use((req, res, next) => {
    if (
      req.path === '/api/media/upload' ||
      req.path.startsWith('/api/media/upload-signed/') ||
      req.path.startsWith('/api/media/upload-chunk/') ||
      (req.path.startsWith('/api/media/') && req.path.endsWith('/replace'))
    ) {
      next();
      return;
    }
    express.json({ limit: '4mb' })(req, res, next);
  });

  // Initialize database & run idempotent migrations
  loadDatabase();

  app.get('/api/health', (_req, res) => {
    const db = loadDatabase();
    res.json({
      status: 'ok',
      service: 'alexura-motion-studio',
      persistence: 'migrated-json-store+private-vault',
      auth: {
        sessionAuth: true,
        firebaseAuthConfigured: isFirebaseAuthConfigured(),
      },
      storage: getStorageStatus(),
      migrationsApplied: db.schemaMigrations.length,
    });
  });

  app.get('/api/monitoring/stats', requireAuth, (_req: RequestWithContext, res) => {
    const db = loadDatabase();
    const telemetry = getMonitoringTelemetry();
    const mem = process.memoryUsage();
    const activeJobs = db.renderJobs.filter((j) => j.status === 'Rendering').length;
    const queuedJobs = db.renderJobs.filter((j) => j.status === 'Queued').length;
    const maxWorkers = 16;
    const activeWorkers = Math.min(maxWorkers, activeJobs * 4);
    const idleWorkers = Math.max(0, maxWorkers - activeWorkers);

    res.json({
      status: telemetry.recent5xxCount >= 5 ? 'degraded' : 'ok',
      timestamp: new Date().toISOString(),
      uptimeSec: Math.round(process.uptime()),
      memory: {
        rssBytes: mem.rss,
        heapTotalBytes: mem.heapTotal,
        heapUsedBytes: mem.heapUsed,
        externalBytes: mem.external,
        rssMb: Number((mem.rss / (1024 * 1024)).toFixed(2)),
        heapUsedMb: Number((mem.heapUsed / (1024 * 1024)).toFixed(2)),
      },
      connections: {
        activeHttpSockets: telemetry.activeHttpSockets,
        activeInFlightRequests: telemetry.activeInFlightRequests,
        enginePool: {
          maxWorkers,
          activeWorkers,
          queuedJobs,
          idleWorkers,
          utilizationPct: Math.round((activeWorkers / maxWorkers) * 100),
        },
      },
      requests: {
        totalApiRequests: telemetry.totalApiRequests,
        requestsLast15m: telemetry.requestsLast15m,
        avgDurationMs: telemetry.avgDurationMs,
      },
      errors: {
        totalErrors: telemetry.totalErrors,
        recent4xxCount: telemetry.recent4xxCount,
        recent5xxCount: telemetry.recent5xxCount,
        recentErrors: telemetry.recentErrors,
      },
      storage: getStorageStatus(),
      migrationsApplied: db.schemaMigrations.length,
    });
  });

  // --- Auth Endpoints ---
  app.post('/api/auth/register', (req, res, next) => {
    try {
      const parsed = RegisterSchema.parse(req.body ?? {});
      const db = loadDatabase();
      const normalizedEmail = parsed.email.toLowerCase();
      if (db.users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
        throw new ApiError(409, 'EMAIL_EXISTS', 'An account with that email already exists.');
      }

      const cleanName = parsed.name || normalizedEmail.split('@')[0];
      const { hash, salt } = hashPassword(parsed.password);
      const userId = `usr-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;

      const { user, workspace } = upsertUserWithPersonalSpace(db, {
        id: userId,
        email: normalizedEmail,
        name: cleanName,
        studioName: parsed.studioName || `${cleanName} Studio`,
        authProvider: 'local',
        emailVerified: true,
        passwordHash: hash,
        passwordSalt: salt,
      });

      saveDatabase(db);
      const token = signSessionToken(user.id);
      logger.info('auth.register', { userId: user.id, workspaceId: workspace.id });
      res.status(201).json({ token, user: sanitizePublicUser(user), workspace });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/auth/login', (req, res, next) => {
    try {
      const parsed = LoginSchema.parse(req.body ?? {});
      const db = loadDatabase();
      const normalizedEmail = parsed.email.toLowerCase();
      const found = db.users.find((u) => u.email.toLowerCase() === normalizedEmail);
      if (!found) {
        throw new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
      }
      if (!found.passwordHash || !found.passwordSalt) {
        throw new ApiError(
          401,
          'PASSWORD_UNSET',
          'This account uses Google Sign-In or Instant Preview access.'
        );
      }
      if (!verifyPassword(parsed.password, found.passwordHash, found.passwordSalt)) {
        throw new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
      }

      const workspace = ensurePersonalWorkspace(db, found);
      getOrCreatePersonalPreferences(db, found.id);
      saveDatabase(db);

      const token = signSessionToken(found.id);
      logger.info('auth.login', { userId: found.id });
      res.json({ token, user: sanitizePublicUser(found), workspace });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/auth/firebase', async (req, res, next) => {
    try {
      const token =
        extractBearerToken(req) ||
        (typeof req.body?.idToken === 'string' ? req.body.idToken.trim() : null);
      if (!token) {
        throw new ApiError(400, 'TOKEN_REQUIRED', 'Firebase ID token is required.');
      }
      const decoded = await verifyFirebaseIdToken(token);
      if (!decoded) {
        throw new ApiError(401, 'FIREBASE_TOKEN_INVALID', 'Invalid Firebase ID token.');
      }
      const db = loadDatabase();
      const email = decoded.email || `${decoded.uid}@firebase.alexura.local`;
      const displayName =
        typeof decoded.name === 'string' && decoded.name.trim()
          ? decoded.name.trim()
          : email.split('@')[0];

      const { user, workspace } = upsertUserWithPersonalSpace(db, {
        id: decoded.uid,
        email,
        name: displayName,
        authProvider: 'firebase',
        emailVerified: Boolean(decoded.email_verified),
      });
      saveDatabase(db);
      logger.info('auth.firebase', { userId: user.id, workspaceId: workspace.id });
      res.json({
        user: sanitizePublicUser(user),
        workspace,
        provider: 'firebase',
      });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/auth/demo', (req, res) => {
    const { email } = req.body ?? {};
    const db = loadDatabase();
    const target =
      (typeof email === 'string' &&
        db.users.find(
          (u) => u.email.toLowerCase() === email.trim().toLowerCase() && !u.passwordHash
        )) ||
      db.users[0];
    const workspace = ensurePersonalWorkspace(db, target);
    getOrCreatePersonalPreferences(db, target.id);
    saveDatabase(db);
    const token = signSessionToken(target.id);
    res.json({ token, user: sanitizePublicUser(target), workspace });
  });

  app.post('/api/auth/logout', (_req, res) => {
    res.json({ ok: true });
  });

  // --- Bootstrap Workspace State ---
  app.get('/api/bootstrap', requireAuth, (req: RequestWithContext, res) => {
    const userId = req.userId!;
    const db = loadDatabase();
    const user = db.users.find((u) => u.id === userId)!;
    const workspace = ensurePersonalWorkspace(db, user);
    const preferences = getOrCreatePersonalPreferences(db, userId);

    const visibleProjects = db.projects.filter((p) => canReadProject(db, p, userId));
    const visibleProjectIds = new Set(visibleProjects.map((p) => p.id));
    const visibleMedia = db.mediaAssets.filter((asset) => canReadMediaAsset(db, asset, userId));
    const visibleSettings: Record<string, ProjectSettings> = {};
    for (const projId of visibleProjectIds) {
      if (db.projectSettings[projId]) {
        visibleSettings[projId] = db.projectSettings[projId];
      }
    }
    const visibleAudioTracks = db.audioTracks.filter((t) => visibleProjectIds.has(t.projectId));
    const visibleVideoTracks = db.videoTracks.filter((t) => visibleProjectIds.has(t.projectId));
    const visibleRenderJobs = db.renderJobs.filter(
      (j) =>
        j.ownerId === userId ||
        (j.projectId ? visibleProjectIds.has(j.projectId) : false)
    );
    const visibleNotifications = db.notifications.filter(
      (n) => !n.userId || n.userId === userId
    );
    const visibleSubtitles: Record<string, SubtitleCue[]> = {};
    for (const projId of visibleProjectIds) {
      if (db.projectSubtitles?.[projId]) {
        visibleSubtitles[projId] = db.projectSubtitles[projId];
      }
    }

    recomputeWorkspaceStorage(db, workspace.id);
    saveDatabase(db);

    res.json({
      user: sanitizePublicUser(user),
      workspace,
      workspaceMembers: db.workspaceMembers.filter((m) => m.workspaceId === workspace.id),
      projects: visibleProjects,
      mediaAssets: visibleMedia,
      audioTracks: visibleAudioTracks,
      videoTracks: visibleVideoTracks,
      projectSettings: visibleSettings,
      renderJobs: visibleRenderJobs,
      aiUsage: db.aiUsage,
      notifications: visibleNotifications,
      preferences,
      timelineCues: db.timelineCues,
      projectSubtitles: visibleSubtitles,
      copilotMessages: db.copilotMessages,
      collaborators: db.collaborators,
      auditLogs: db.auditLogs,
      hardwareKeys: db.hardwareKeys,
      storage: getStorageStatus(),
    });
  });

  // --- Projects API ---
  app.get('/api/projects', requireAuth, (req: RequestWithContext, res, next) => {
    try {
      const userId = req.userId!;
      const query = ProjectListQuerySchema.parse(req.query);
      const db = loadDatabase();

      let filtered = db.projects.filter((p) => canReadProject(db, p, userId));
      if (query.workspaceId) {
        const role = getWorkspaceRole(db, query.workspaceId, userId);
        if (!role) {
          throw new ApiError(403, 'FORBIDDEN', 'You do not have access to this workspace.');
        }
        filtered = filtered.filter((p) => p.workspaceId === query.workspaceId);
      }
      if (query.status) {
        filtered = filtered.filter((p) => p.status === query.status);
      }
      if (query.search) {
        const needle = query.search.toLowerCase();
        filtered = filtered.filter(
          (p) =>
            p.title.toLowerCase().includes(needle) ||
            (p.description || '').toLowerCase().includes(needle) ||
            p.guid.toLowerCase().includes(needle)
        );
      }

      const paged = paginate(filtered, query.page, query.limit);
      res.json({
        projects: paged.items,
        pagination: paged.pagination,
      });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/projects/:id', requireAuth, (req: RequestWithContext, res, next) => {
    try {
      const userId = req.userId!;
      const db = loadDatabase();
      const project = db.projects.find((p) => p.id === req.params.id);
      if (!project) {
        throw new ApiError(404, 'PROJECT_NOT_FOUND', 'Project not found.');
      }
      if (!canReadProject(db, project, userId)) {
        throw new ApiError(403, 'FORBIDDEN', 'You do not have access to this project.');
      }
      res.json({
        project,
        settings: db.projectSettings[project.id] || null,
      });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/projects', requireAuth, (req: RequestWithContext, res, next) => {
    try {
      const userId = req.userId!;
      const input = CreateProjectSchema.parse(req.body ?? {});
      const db = loadDatabase();
      const user = db.users.find((u) => u.id === userId)!;
      const personalWorkspace = ensurePersonalWorkspace(db, user);

      let targetWorkspaceId = personalWorkspace.id;
      if (input.workspaceId && input.workspaceId !== personalWorkspace.id) {
        const role = getWorkspaceRole(db, input.workspaceId, userId);
        if (!role || role === 'viewer') {
          throw new ApiError(
            403,
            'WORKSPACE_FORBIDDEN',
            'You do not have permission to create projects in this workspace.'
          );
        }
        targetWorkspaceId = input.workspaceId;
      }

      const prefs = getOrCreatePersonalPreferences(db, userId);
      const aspectRatio = input.aspectRatio || '2.39:1';
      const resolution = input.resolution || '3840 × 1606';
      const formatTag: StudioProject['formatTag'] =
        aspectRatio === '9:16'
          ? 'Social Vertical'
          : aspectRatio === '2.39:1'
            ? 'Anamorphic'
            : resolution.includes('4K')
              ? '4K HDR'
              : '2K DCI';

      const id = `proj-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
      const nowIso = new Date().toISOString();
      const ifaceLocale =
        input.interface_locale ||
        (input.language === 'fr' || input.language === 'zh-CN' || input.language === 'en'
          ? input.language
          : prefs.language) ||
        'en';
      const songLanguage = input.song_language || input.language || 'en';
      const lyricsLanguage = input.lyrics_language || songLanguage;
      const outputSubtitleLanguage = input.output_subtitle_language || ifaceLocale;

      const newProj: StudioProject = {
        id,
        guid: `NX-${Math.floor(1000 + Math.random() * 8999)}-NEW`,
        ownerId: userId,
        workspaceId: targetWorkspaceId,
        title: input.title,
        description: input.description || '',
        slug:
          input.slug ||
          input.title
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/(^-|-$)/g, '') ||
          'untitled-master',
        language: ifaceLocale,
        interface_locale: ifaceLocale,
        song_language: songLanguage,
        lyrics_language: lyricsLanguage,
        output_subtitle_language: outputSubtitleLanguage,
        paradigm: input.paradigm || 'Music Video',
        status: 'Active',
        formatTag,
        aspectRatio,
        resolution,
        fps: input.fps || '23.976 FPS',
        defaultExportFormat: input.defaultExportFormat || 'ProRes 4444 XQ • 4K HDR',
        autosaveEnabled: true,
        autosaveIntervalSec: 60,
        bpm: input.bpm || 128,
        duration: input.duration || '03:48',
        audioTrack: input.audioTrack || 'Master_Stem.wav',
        audioAssetId: input.audioAssetId,
        thumbnail: STUDIO_IMAGES.dashNeonHorizon,
        updatedAt: nowIso,
        updatedAtIso: nowIso,
        sizeGb: 12.4,
        autoArchiveDaysRemaining: 30,
        scenesCount: 8,
        colorSpace: 'ACEScct 16-bit HDR',
      };

      db.projects.unshift(newProj);
      db.projectSettings[id] = {
        projectId: id,
        language: ifaceLocale,
        interface_locale: ifaceLocale,
        song_language: songLanguage,
        lyrics_language: lyricsLanguage,
        output_subtitle_language: outputSubtitleLanguage,
        multilingualPipeline: {
          autoTranscribe: true,
          autoTranslateSubtitles:
            songLanguage !== outputSubtitleLanguage && outputSubtitleLanguage !== 'none',
          preserveOriginalLyrics: true,
        },
        resolution: newProj.resolution,
        aspectRatio: newProj.aspectRatio,
        fps: newProj.fps,
        colorSpace: newProj.colorSpace,
        viewingLut: 'Alexura_CyanNoir_v2.cube',
        defaultExportFormat: newProj.defaultExportFormat || 'ProRes 4444 XQ • 4K HDR',
        autosaveEnabled: true,
        autosaveIntervalSec: 60,
        autoArchiveDays: 30,
        warningLeadDays: 14,
        slackChannel: '#audio-post-alerts',
      };

      if (newProj.audioAssetId) {
        const linkedIdx = db.mediaAssets.findIndex(
          (a) => a.id === newProj.audioAssetId && canEditMediaAsset(db, a, userId)
        );
        if (linkedIdx !== -1) {
          db.mediaAssets[linkedIdx] = {
            ...db.mediaAssets[linkedIdx],
            projectId: id,
            workspaceId: targetWorkspaceId,
          };
        }
      }

      db.audioTracks.push({
        id: `atrk-${id}`,
        projectId: id,
        name: newProj.audioTrack,
        assetId: newProj.audioAssetId,
        bpm: newProj.bpm,
        keySignature: 'F Minor',
        durationSec: parseDurationLabelToSec(newProj.duration),
        sampleRateHz: 96000,
        lufs: -11.4,
        muted: false,
        solo: false,
      });

      db.videoTracks.push({
        id: `vtrk-${id}`,
        projectId: id,
        name: 'V1 Master Plate',
        resolution: newProj.resolution,
        fps: newProj.fps,
        colorSpace: newProj.colorSpace,
        clipCount: newProj.scenesCount,
        locked: false,
      });

      db.aiUsage.creditsRemaining = Math.max(0, db.aiUsage.creditsRemaining - 45);
      db.aiUsage.creditsUsedMonthly += 45;
      db.aiUsage.lastUpdated = nowIso;

      db.notifications.unshift({
        id: `notif-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
        userId,
        title: `Workspace Initialized: ${newProj.title}`,
        message: `${newProj.aspectRatio} • ${newProj.fps} persisted to server repository.`,
        category: 'system',
        severity: 'success',
        read: false,
        targetScreen: 'library',
        createdAt: 'Just now',
      });

      const workspace = recomputeWorkspaceStorage(db, targetWorkspaceId);
      saveDatabase(db);
      logger.info('projects.create', { userId, projectId: id, workspaceId: targetWorkspaceId });
      res.status(201).json({ project: newProj, workspace, aiUsage: db.aiUsage });
    } catch (err) {
      next(err);
    }
  });

  app.patch('/api/projects/:id', requireAuth, (req: RequestWithContext, res, next) => {
    try {
      const userId = req.userId!;
      const patch = UpdateProjectSchema.parse(req.body ?? {});
      const db = loadDatabase();
      const idx = db.projects.findIndex((p) => p.id === req.params.id);
      if (idx === -1) {
        throw new ApiError(404, 'PROJECT_NOT_FOUND', 'Project not found.');
      }

      const current = db.projects[idx];
      if (!canEditProject(db, current, userId)) {
        throw new ApiError(403, 'FORBIDDEN', 'You do not have permission to modify this project.');
      }

      const nowIso = new Date().toISOString();
      const updated: StudioProject = {
        ...current,
        title: patch.title ?? current.title,
        description: patch.description ?? current.description,
        aspectRatio: patch.aspectRatio ?? current.aspectRatio,
        resolution: patch.resolution ?? current.resolution,
        fps: patch.fps ?? current.fps,
        colorSpace: patch.colorSpace ?? current.colorSpace,
        language: patch.interface_locale ?? patch.language ?? current.language,
        interface_locale: patch.interface_locale ?? current.interface_locale,
        song_language: patch.song_language ?? current.song_language,
        lyrics_language: patch.lyrics_language ?? current.lyrics_language,
        output_subtitle_language:
          patch.output_subtitle_language ?? current.output_subtitle_language,
        defaultExportFormat: patch.defaultExportFormat ?? current.defaultExportFormat,
        autosaveEnabled: patch.autosaveEnabled ?? current.autosaveEnabled,
        autosaveIntervalSec: patch.autosaveIntervalSec ?? current.autosaveIntervalSec,
        autoArchiveDaysRemaining:
          patch.autoArchiveDaysRemaining ?? current.autoArchiveDaysRemaining,
        updatedAt: nowIso,
        updatedAtIso: nowIso,
      };

      db.projects[idx] = updated;
      if (db.projectSettings[updated.id]) {
        db.projectSettings[updated.id] = {
          ...db.projectSettings[updated.id],
          language: updated.interface_locale || db.projectSettings[updated.id].language,
          interface_locale:
            updated.interface_locale || db.projectSettings[updated.id].interface_locale,
          song_language: updated.song_language,
          lyrics_language: updated.lyrics_language,
          output_subtitle_language: updated.output_subtitle_language,
          resolution: updated.resolution,
          aspectRatio: updated.aspectRatio,
          fps: updated.fps,
          colorSpace: updated.colorSpace,
          defaultExportFormat:
            updated.defaultExportFormat || db.projectSettings[updated.id].defaultExportFormat,
          autosaveEnabled:
            updated.autosaveEnabled ?? db.projectSettings[updated.id].autosaveEnabled,
          autosaveIntervalSec:
            updated.autosaveIntervalSec ?? db.projectSettings[updated.id].autosaveIntervalSec,
        };
      }
      saveDatabase(db);
      res.json({ project: updated });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/projects/:id/duplicate', requireAuth, (req: RequestWithContext, res, next) => {
    try {
      const userId = req.userId!;
      const db = loadDatabase();
      const source = db.projects.find((p) => p.id === req.params.id);
      if (!source) {
        throw new ApiError(404, 'PROJECT_NOT_FOUND', 'Source project not found.');
      }
      if (!canEditProject(db, source, userId)) {
        throw new ApiError(403, 'FORBIDDEN', 'You do not have permission to duplicate this project.');
      }

      const nowIso = new Date().toISOString();
      const copyId = `proj-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
      const copy: StudioProject = {
        ...source,
        id: copyId,
        ownerId: userId,
        guid: `NX-${Math.floor(1000 + Math.random() * 8999)}-DUP`,
        title: `${source.title} (Copy)`,
        slug: `${source.slug}-copy`,
        updatedAt: nowIso,
        updatedAtIso: nowIso,
        status: source.status === 'Archived' ? 'Active' : source.status,
        autoArchiveDaysRemaining: 30,
        archivedAt: undefined,
        archivedAtIso: undefined,
        archiveReason: undefined,
      };
      db.projects.unshift(copy);
      if (db.projectSettings[source.id]) {
        db.projectSettings[copy.id] = {
          ...db.projectSettings[source.id],
          projectId: copy.id,
        };
      }
      recomputeWorkspaceStorage(db, copy.workspaceId);
      saveDatabase(db);
      res.status(201).json({ project: copy });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/projects/:id/archive', requireAuth, (req: RequestWithContext, res, next) => {
    try {
      const userId = req.userId!;
      const body = ArchiveProjectSchema.parse(req.body ?? {});
      const db = loadDatabase();
      const idx = db.projects.findIndex((p) => p.id === req.params.id);
      if (idx === -1) {
        throw new ApiError(404, 'PROJECT_NOT_FOUND', 'Project not found.');
      }
      if (!canEditProject(db, db.projects[idx], userId)) {
        throw new ApiError(403, 'FORBIDDEN', 'You do not have permission to archive this project.');
      }
      const nowIso = new Date().toISOString();
      db.projects[idx] = {
        ...db.projects[idx],
        status: 'Archived',
        archivedAt: nowIso,
        archivedAtIso: nowIso,
        archiveReason: body.reason || 'Manual studio archive to cold vault',
        coldVaultTier: 'Obsidian Glacier S3-Deep',
        autoArchiveDaysRemaining: undefined,
        updatedAt: nowIso,
        updatedAtIso: nowIso,
      };
      saveDatabase(db);
      res.json({ project: db.projects[idx] });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/projects/:id/restore', requireAuth, (req: RequestWithContext, res, next) => {
    try {
      const userId = req.userId!;
      const db = loadDatabase();
      const idx = db.projects.findIndex((p) => p.id === req.params.id);
      if (idx === -1) {
        throw new ApiError(404, 'PROJECT_NOT_FOUND', 'Project not found.');
      }
      if (!canEditProject(db, db.projects[idx], userId)) {
        throw new ApiError(403, 'FORBIDDEN', 'You do not have permission to restore this project.');
      }
      const nowIso = new Date().toISOString();
      db.projects[idx] = {
        ...db.projects[idx],
        status: 'Active',
        updatedAt: nowIso,
        updatedAtIso: nowIso,
        autoArchiveDaysRemaining: 30,
        archivedAt: undefined,
        archivedAtIso: undefined,
        archiveReason: undefined,
      };
      saveDatabase(db);
      res.json({ project: db.projects[idx] });
    } catch (err) {
      next(err);
    }
  });

  app.delete('/api/projects/:id', requireAuth, (req: RequestWithContext, res, next) => {
    try {
      const userId = req.userId!;
      const db = loadDatabase();
      const project = db.projects.find((p) => p.id === req.params.id);
      if (!project) {
        throw new ApiError(404, 'PROJECT_NOT_FOUND', 'Project not found.');
      }
      if (!canDeleteProject(db, project, userId)) {
        throw new ApiError(403, 'FORBIDDEN', 'You do not have permission to delete this project.');
      }
      db.projects = db.projects.filter((p) => p.id !== req.params.id);
      delete db.projectSettings[req.params.id];
      const workspace = recomputeWorkspaceStorage(db, project.workspaceId);
      saveDatabase(db);
      res.json({ ok: true, workspace });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/projects/batch', requireAuth, (req: RequestWithContext, res, next) => {
    try {
      const userId = req.userId!;
      const { action, ids } = BatchProjectsSchema.parse(req.body ?? {});
      const db = loadDatabase();
      const targets = db.projects.filter((p) => ids.includes(p.id));
      for (const proj of targets) {
        const allowed =
          action === 'delete'
            ? canDeleteProject(db, proj, userId)
            : canEditProject(db, proj, userId);
        if (!allowed) {
          throw new ApiError(
            403,
            'FORBIDDEN',
            `You do not have permission to ${action} project ${proj.id}.`
          );
        }
      }

      const nowIso = new Date().toISOString();
      if (action === 'archive') {
        db.projects = db.projects.map((p) =>
          ids.includes(p.id)
            ? {
                ...p,
                status: 'Archived',
                archivedAt: nowIso,
                archivedAtIso: nowIso,
                archiveReason: 'Batch vault compression action',
                coldVaultTier: 'Obsidian Glacier S3-Deep',
                autoArchiveDaysRemaining: undefined,
              }
            : p
        );
      } else {
        db.projects = db.projects.filter((p) => !ids.includes(p.id));
        for (const id of ids) {
          delete db.projectSettings[id];
        }
      }

      const user = db.users.find((u) => u.id === userId)!;
      const personalWs = ensurePersonalWorkspace(db, user);
      const workspace = recomputeWorkspaceStorage(db, personalWs.id);
      saveDatabase(db);
      res.json({
        projects: db.projects.filter((p) => canReadProject(db, p, userId)),
        workspace,
      });
    } catch (err) {
      next(err);
    }
  });

  // --- Phase 01 Media API (Signed Upload Flow + Listing + Authenticated Streaming + Delete) ---
  app.post(
    '/api/projects/:id/media/upload-url',
    requireAuth,
    (req: RequestWithContext, res, next) => {
      try {
        const userId = req.userId!;
        const projectId = req.params.id;
        const body = RequestMediaUploadUrlSchema.parse(req.body ?? {});
        const maxMb = Math.round(MAX_UPLOAD_BYTES / (1024 * 1024));
        if (body.sizeBytes > MAX_UPLOAD_BYTES) {
          throw new ApiError(413, 'FILE_TOO_LARGE', `File exceeds ${maxMb} MB server limit.`);
        }

        const db = loadDatabase();
        const project = db.projects.find((p) => p.id === projectId);
        if (!project) {
          throw new ApiError(404, 'PROJECT_NOT_FOUND', 'Project not found.');
        }
        if (!canEditProject(db, project, userId)) {
          throw new ApiError(
            403,
            'FORBIDDEN',
            'You do not have permission to upload media to this project.'
          );
        }

        const safeName = sanitizeOriginalFilename(body.filename);
        const resolved = resolveMediaSpec(safeName, body.mimeType);
        if (!resolved) {
          throw new ApiError(
            400,
            'UNSUPPORTED_FORMAT',
            `Unsupported file format (${safeName}).`
          );
        }
        const { ext, spec } = resolved;

        const uploadId = `upl-${Date.now()}-${crypto.randomBytes(10).toString('hex')}`;
        const assetId = `asset-${Date.now()}-${crypto.randomBytes(8).toString('hex')}`;
        const storageKey = `${assetId}.${ext}`;
        const expiresAt = Date.now() + 10 * 60 * 1000; // 10 minutes
        const nowIso = new Date().toISOString();

        const pending: PendingUploadRecord = {
          uploadId,
          assetId,
          userId,
          projectId: project.id,
          workspaceId: project.workspaceId || db.workspace.id,
          filename: safeName,
          ext,
          mimeType:
            body.mimeType && body.mimeType !== 'application/octet-stream'
              ? body.mimeType
              : spec.mime,
          declaredSizeBytes: body.sizeBytes,
          storageKey,
          expiresAt,
          uploaded: false,
          used: false,
          createdAt: nowIso,
        };

        const sizeMb = Math.max(0.01, body.sizeBytes / (1024 * 1024));
        const pendingAsset: MediaAsset = {
          id: assetId,
          ownerId: userId,
          workspaceId: pending.workspaceId,
          projectId: project.id,
          name: safeName,
          category: spec.category,
          codec: spec.codec,
          durationOrRes: 'Awaiting binary upload',
          sampleRateOrBitdepth:
            spec.category === 'Audio Stems' ? '96 kHz • Verified PCM' : 'ACEScct 16-bit',
          sizeLabel: `${sizeMb.toFixed(2)} MB`,
          fileSizeBytes: body.sizeBytes,
          mimeType: pending.mimeType,
          storageKey,
          storageUrl: `/api/media/${assetId}/file`,
          status: 'Transcoding',
          md5: 'pending',
          createdAt: nowIso,
        };

        db.pendingUploads[uploadId] = pending;
        db.mediaAssets.unshift(pendingAsset);
        saveDatabase(db);

        const uploadUrl = buildSignedUploadUrl(pending);
        logger.info('media.upload_url_issued', { userId, projectId, uploadId, assetId });

        res.status(201).json({
          uploadId,
          assetId,
          storageKey,
          uploadUrl,
          method: 'PUT',
          expiresAt,
          maxUploadBytes: MAX_UPLOAD_BYTES,
          storage: getStorageStatus(),
        });
      } catch (err) {
        next(err);
      }
    }
  );

  const handleSignedUploadBinary = (
    req: RequestWithContext,
    res: Response,
    next: NextFunction
  ) => {
    try {
      const uploadId = req.params.uploadId;
      const db = loadDatabase();
      const pending = db.pendingUploads[uploadId];
      if (!pending) {
        throw new ApiError(404, 'UPLOAD_NOT_FOUND', 'Signed upload session not found.');
      }
      if (pending.used) {
        throw new ApiError(409, 'UPLOAD_ALREADY_COMPLETED', 'Signed upload URL has already been used.');
      }

      const expParam = typeof req.query.exp === 'string' ? req.query.exp : undefined;
      const sigParam = typeof req.query.sig === 'string' ? req.query.sig : undefined;
      const verification = verifyUploadSignature(pending, expParam, sigParam);
      if (verification.ok === false) {
        throw new ApiError(403, 'INVALID_UPLOAD_SIGNATURE', verification.reason);
      }

      const token = extractBearerToken(req);
      if (token) {
        const localVerified = verifySessionToken(token);
        if (!localVerified || localVerified.sub !== pending.userId) {
          throw new ApiError(403, 'FORBIDDEN', 'Signed upload belongs to another user.');
        }
      }

      const buffer = Buffer.isBuffer(req.body) ? req.body : Buffer.from([]);
      if (buffer.length === 0) {
        throw new ApiError(400, 'EMPTY_UPLOAD', 'Uploaded file is empty.');
      }
      const maxMb = Math.round(MAX_UPLOAD_BYTES / (1024 * 1024));
      if (buffer.length > MAX_UPLOAD_BYTES) {
        throw new ApiError(413, 'FILE_TOO_LARGE', `File exceeds ${maxMb} MB server limit.`);
      }

      const written = writePrivateMediaBinary(getMediaDir(), pending.storageKey, buffer);
      pending.uploaded = true;
      pending.md5 = written.md5;
      pending.actualSizeBytes = written.sizeBytes;
      db.pendingUploads[uploadId] = pending;
      saveDatabase(db);

      res.status(200).json({
        ok: true,
        uploadId,
        assetId: pending.assetId,
        sizeBytes: written.sizeBytes,
        md5: written.md5,
      });
    } catch (err) {
      next(err);
    }
  };

  app.put(
    '/api/media/upload-signed/:uploadId',
    express.raw({ type: '*/*', limit: MAX_UPLOAD_BYTES }),
    handleSignedUploadBinary
  );
  app.post(
    '/api/media/upload-signed/:uploadId',
    express.raw({ type: '*/*', limit: MAX_UPLOAD_BYTES }),
    handleSignedUploadBinary
  );

  app.post(
    '/api/projects/:id/media/complete',
    requireAuth,
    (req: RequestWithContext, res, next) => {
      try {
        const userId = req.userId!;
        const projectId = req.params.id;
        const body = CompleteMediaUploadSchema.parse(req.body ?? {});
        const db = loadDatabase();

        const project = db.projects.find((p) => p.id === projectId);
        if (!project) {
          throw new ApiError(404, 'PROJECT_NOT_FOUND', 'Project not found.');
        }
        if (!canEditProject(db, project, userId)) {
          throw new ApiError(403, 'FORBIDDEN', 'You do not have permission to complete uploads on this project.');
        }

        const pending = db.pendingUploads[body.uploadId];
        if (!pending) {
          throw new ApiError(404, 'UPLOAD_NOT_FOUND', 'Upload session not found.');
        }
        if (pending.projectId !== projectId || pending.userId !== userId) {
          throw new ApiError(403, 'FORBIDDEN', 'Upload session does not belong to this project or user.');
        }
        if (pending.used) {
          throw new ApiError(409, 'UPLOAD_ALREADY_COMPLETED', 'Upload session already completed.');
        }
        if (!pending.uploaded) {
          throw new ApiError(400, 'UPLOAD_BINARY_MISSING', 'Binary payload has not been uploaded to the signed URL yet.');
        }

        const safePath = resolveSafeMediaPath(pending.storageKey);
        if (!safePath || !fs.existsSync(safePath)) {
          throw new ApiError(400, 'UPLOAD_BINARY_MISSING', 'Uploaded binary missing in private vault.');
        }

        const assetIdx = db.mediaAssets.findIndex((a) => a.id === pending.assetId);
        if (assetIdx === -1) {
          throw new ApiError(404, 'ASSET_NOT_FOUND', 'Media asset record missing.');
        }

        const actualBytes = pending.actualSizeBytes ?? pending.declaredSizeBytes;
        const sizeMb = Math.max(0.01, actualBytes / (1024 * 1024));
        const spec =
          ALLOWED_MEDIA_EXTENSIONS[pending.ext] ||
          resolveMediaSpec(pending.filename, pending.mimeType)?.spec;
        const storageUrl = `/api/media/${pending.assetId}/file`;

        const completedAsset: MediaAsset = {
          ...db.mediaAssets[assetIdx],
          status: 'Synced',
          fileSizeBytes: actualBytes,
          sizeLabel: `${sizeMb.toFixed(2)} MB`,
          md5: pending.md5 || 'verified',
          storageKey: pending.storageKey,
          storageUrl,
          thumbnail: spec?.category === 'Image Keyframes' ? storageUrl : undefined,
          waveform:
            spec?.category === 'Audio Stems'
              ? [28, 56, 82, 64, 91, 74, 48, 84, 95, 68, 52, 78, 88, 60, 44, 72]
              : undefined,
          durationOrRes:
            body.durationOrRes ||
            (spec?.category === 'Audio Stems'
              ? 'Master Stem (Verified)'
              : spec?.category === 'Image Keyframes'
                ? 'High-Res Still'
                : 'Conformed Source'),
          bpm: body.bpm ?? (spec?.category === 'Audio Stems' ? 128 : undefined),
          lufs: body.lufs ?? (spec?.category === 'Audio Stems' ? '-11.8 LUFS' : undefined),
        };

        pending.used = true;
        db.pendingUploads[body.uploadId] = pending;
        db.mediaAssets[assetIdx] = completedAsset;
        db.mediaFileMap[completedAsset.id] = {
          fileName: pending.storageKey,
          mimeType: pending.mimeType,
        };

        const workspace = recomputeWorkspaceStorage(db, pending.workspaceId);
        saveDatabase(db);
        logger.info('media.upload_completed', {
          userId,
          projectId,
          assetId: completedAsset.id,
          sizeBytes: actualBytes,
        });

        res.json({
          asset: completedAsset,
          workspace,
          storage: getStorageStatus(),
        });
      } catch (err) {
        next(err);
      }
    }
  );

  app.get('/api/projects/:id/media', requireAuth, (req: RequestWithContext, res, next) => {
    try {
      const userId = req.userId!;
      const projectId = req.params.id;
      const query = MediaListQuerySchema.parse(req.query);
      const db = loadDatabase();

      const project = db.projects.find((p) => p.id === projectId);
      if (!project) {
        throw new ApiError(404, 'PROJECT_NOT_FOUND', 'Project not found.');
      }
      if (!canReadProject(db, project, userId)) {
        throw new ApiError(403, 'FORBIDDEN', 'You do not have access to this project media.');
      }

      const matching = db.mediaAssets.filter((a) => a.projectId === projectId);
      const paged = paginate(matching, query.page, query.limit);
      res.json({
        mediaAssets: paged.items,
        pagination: paged.pagination,
      });
    } catch (err) {
      next(err);
    }
  });

  // Chunked media upload session (bypasses proxy single-request payload limits like Cloud Run 32 MB 413)
  app.post(
    '/api/media/upload-session/init',
    requireAuth,
    (req: RequestWithContext, res, next) => {
      try {
        const userId = req.userId!;
        const body = InitChunkedUploadSchema.parse(req.body ?? {});
        const maxMb = Math.round(MAX_UPLOAD_BYTES / (1024 * 1024));
        if (body.sizeBytes > MAX_UPLOAD_BYTES) {
          throw new ApiError(413, 'FILE_TOO_LARGE', `File exceeds ${maxMb} MB server limit.`);
        }

        const db = loadDatabase();
        const user = db.users.find((u) => u.id === userId)!;
        const personalWs = ensurePersonalWorkspace(db, user);
        let workspaceId = personalWs.id;
        let projectId = '';

        if (body.replaceAssetId) {
          const existingAsset = db.mediaAssets.find((a) => a.id === body.replaceAssetId);
          if (!existingAsset) {
            throw new ApiError(404, 'ASSET_NOT_FOUND', 'Media asset not found.');
          }
          if (!canEditMediaAsset(db, existingAsset, userId)) {
            throw new ApiError(
              403,
              'FORBIDDEN',
              'You do not have permission to replace this media asset.'
            );
          }
          workspaceId = existingAsset.workspaceId || workspaceId;
          projectId = existingAsset.projectId || '';
        } else if (body.projectId) {
          const project = db.projects.find((p) => p.id === body.projectId);
          if (!project) {
            throw new ApiError(404, 'PROJECT_NOT_FOUND', 'Target project not found.');
          }
          if (!canEditProject(db, project, userId)) {
            throw new ApiError(
              403,
              'FORBIDDEN',
              'You do not have permission to upload to this project.'
            );
          }
          workspaceId = project.workspaceId || workspaceId;
          projectId = project.id;
        }

        const safeName = sanitizeOriginalFilename(body.filename);
        const resolved = resolveMediaSpec(safeName, body.mimeType);
        if (!resolved) {
          throw new ApiError(
            400,
            'UNSUPPORTED_FORMAT',
            `Unsupported file format (${safeName}).`
          );
        }
        const { ext, spec } = resolved;
        const effectiveMime =
          body.mimeType && body.mimeType !== 'application/octet-stream'
            ? body.mimeType.split(';')[0].trim()
            : spec.mime;

        const uploadId = `upl-${Date.now()}-${crypto.randomBytes(10).toString('hex')}`;
        const assetId =
          body.replaceAssetId || `asset-${Date.now()}-${crypto.randomBytes(8).toString('hex')}`;
        const storageKey = body.replaceAssetId
          ? `${body.replaceAssetId}-v${Date.now()}.${ext}`
          : `${assetId}.${ext}`;

        const pending: PendingUploadRecord = {
          uploadId,
          assetId,
          userId,
          projectId,
          workspaceId,
          filename: safeName,
          ext,
          mimeType: effectiveMime,
          declaredSizeBytes: body.sizeBytes,
          storageKey,
          expiresAt: Date.now() + 30 * 60 * 1000, // 30 minutes
          uploaded: false,
          used: false,
          createdAt: new Date().toISOString(),
          chunked: true,
          totalChunks: body.totalChunks,
          receivedChunkIndices: [],
          replaceAssetId: body.replaceAssetId,
          durationOrRes: body.durationOrRes,
        };

        db.pendingUploads[uploadId] = pending;
        saveDatabase(db);
        logger.info('media.chunked_upload_init', {
          userId,
          uploadId,
          totalChunks: body.totalChunks,
          sizeBytes: body.sizeBytes,
        });

        res.status(201).json({
          uploadId,
          assetId,
          totalChunks: body.totalChunks,
          maxUploadBytes: MAX_UPLOAD_BYTES,
        });
      } catch (err) {
        next(err);
      }
    }
  );

  app.put(
    '/api/media/upload-chunk/:uploadId',
    requireAuth,
    express.raw({ type: '*/*', limit: 16 * 1024 * 1024 }),
    (req: RequestWithContext, res, next) => {
      try {
        const userId = req.userId!;
        const uploadId = req.params.uploadId;
        const indexRaw = req.query.index;
        const chunkIndex = Number(indexRaw);

        const db = loadDatabase();
        const pending = db.pendingUploads[uploadId];
        if (!pending || !pending.chunked) {
          throw new ApiError(404, 'UPLOAD_NOT_FOUND', 'Chunked upload session not found.');
        }
        if (pending.userId !== userId) {
          throw new ApiError(403, 'FORBIDDEN', 'Upload session belongs to another user.');
        }
        if (pending.used) {
          throw new ApiError(409, 'UPLOAD_ALREADY_COMPLETED', 'Upload session already completed.');
        }
        if (Date.now() > pending.expiresAt) {
          cleanupMediaChunks(getMediaDir(), uploadId);
          throw new ApiError(410, 'UPLOAD_EXPIRED', 'Upload session has expired.');
        }
        const totalChunks = pending.totalChunks ?? 1;
        if (!Number.isInteger(chunkIndex) || chunkIndex < 0 || chunkIndex >= totalChunks) {
          throw new ApiError(400, 'INVALID_CHUNK_INDEX', 'Invalid upload chunk index.');
        }

        const buffer = Buffer.isBuffer(req.body) ? req.body : Buffer.from([]);
        if (buffer.length === 0) {
          throw new ApiError(400, 'EMPTY_UPLOAD', 'Uploaded chunk is empty.');
        }

        const writtenBytes = writeMediaChunk(getMediaDir(), uploadId, chunkIndex, buffer);
        const receivedSet = new Set(pending.receivedChunkIndices || []);
        receivedSet.add(chunkIndex);
        pending.receivedChunkIndices = Array.from(receivedSet).sort((a, b) => a - b);
        pending.uploaded = pending.receivedChunkIndices.length >= totalChunks;
        db.pendingUploads[uploadId] = pending;
        saveDatabase(db);

        res.status(200).json({
          ok: true,
          uploadId,
          chunkIndex,
          writtenBytes,
          receivedCount: pending.receivedChunkIndices.length,
          totalChunks,
        });
      } catch (err) {
        next(err);
      }
    }
  );

  app.post(
    '/api/media/upload-session/:uploadId/complete',
    requireAuth,
    (req: RequestWithContext, res, next) => {
      try {
        const userId = req.userId!;
        const uploadId = req.params.uploadId;
        const body = CompleteChunkedUploadSchema.parse(req.body ?? {});

        const db = loadDatabase();
        const pending = db.pendingUploads[uploadId];
        if (!pending || !pending.chunked) {
          throw new ApiError(404, 'UPLOAD_NOT_FOUND', 'Chunked upload session not found.');
        }
        if (pending.userId !== userId) {
          throw new ApiError(403, 'FORBIDDEN', 'Upload session belongs to another user.');
        }
        if (pending.used) {
          throw new ApiError(409, 'UPLOAD_ALREADY_COMPLETED', 'Upload session already completed.');
        }
        if (Date.now() > pending.expiresAt) {
          cleanupMediaChunks(getMediaDir(), uploadId);
          throw new ApiError(410, 'UPLOAD_EXPIRED', 'Upload session has expired.');
        }

        const totalChunks = pending.totalChunks ?? 1;
        if ((pending.receivedChunkIndices?.length ?? 0) < totalChunks) {
          throw new ApiError(
            400,
            'UPLOAD_INCOMPLETE',
            `Missing upload chunks (${pending.receivedChunkIndices?.length ?? 0}/${totalChunks} received).`
          );
        }

        let assembled: { md5: string; sizeBytes: number };
        try {
          assembled = assembleMediaChunks(
            getMediaDir(),
            uploadId,
            totalChunks,
            pending.storageKey
          );
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'Failed to assemble uploaded chunks.';
          if (msg.includes('exceeds')) {
            throw new ApiError(413, 'FILE_TOO_LARGE', msg);
          }
          throw new ApiError(400, 'UPLOAD_INCOMPLETE', msg);
        }

        const resolvedSpec =
          ALLOWED_MEDIA_EXTENSIONS[pending.ext] ||
          resolveMediaSpec(pending.filename, pending.mimeType)?.spec;
        const sizeMb = Math.max(0.01, assembled.sizeBytes / (1024 * 1024));
        const durationLabel = body.durationOrRes || pending.durationOrRes;

        let finalAsset: MediaAsset;
        if (pending.replaceAssetId) {
          const idx = db.mediaAssets.findIndex((a) => a.id === pending.replaceAssetId);
          if (idx === -1) {
            throw new ApiError(404, 'ASSET_NOT_FOUND', 'Media asset not found.');
          }
          const prevFile = db.mediaFileMap[pending.replaceAssetId];
          if (prevFile) {
            deletePrivateMediaBinary(getMediaDir(), prevFile.fileName);
          }
          const storageUrl = `/api/media/${pending.replaceAssetId}/file?v=${Date.now()}`;
          const isAudio = resolvedSpec?.category === 'Audio Stems';
          finalAsset = {
            ...db.mediaAssets[idx],
            name: pending.filename,
            category: resolvedSpec?.category || db.mediaAssets[idx].category,
            codec: resolvedSpec?.codec || db.mediaAssets[idx].codec,
            durationOrRes: durationLabel || db.mediaAssets[idx].durationOrRes,
            sampleRateOrBitdepth: isAudio
              ? '96 kHz • Verified PCM'
              : db.mediaAssets[idx].sampleRateOrBitdepth,
            sizeLabel: `${sizeMb.toFixed(2)} MB`,
            fileSizeBytes: assembled.sizeBytes,
            mimeType: pending.mimeType,
            storageKey: pending.storageKey,
            storageUrl,
            thumbnail:
              resolvedSpec?.category === 'Image Keyframes'
                ? storageUrl
                : db.mediaAssets[idx].thumbnail,
            waveform: isAudio
              ? db.mediaAssets[idx].waveform || [
                  28, 56, 82, 64, 91, 74, 48, 84, 95, 68, 52, 78, 88, 60, 44, 72,
                ]
              : db.mediaAssets[idx].waveform,
            bpm: body.bpm ?? (isAudio ? db.mediaAssets[idx].bpm || 128 : db.mediaAssets[idx].bpm),
            lufs:
              body.lufs ??
              (isAudio ? db.mediaAssets[idx].lufs || '-11.8 LUFS' : db.mediaAssets[idx].lufs),
            status: 'Synced',
            errorNote: undefined,
            md5: assembled.md5,
            createdAt: new Date().toISOString(),
          };
          db.mediaAssets[idx] = finalAsset;
          db.mediaFileMap[pending.replaceAssetId] = {
            fileName: pending.storageKey,
            mimeType: pending.mimeType,
          };
        } else {
          const storageUrl = `/api/media/${pending.assetId}/file`;
          finalAsset = {
            id: pending.assetId,
            ownerId: userId,
            workspaceId: pending.workspaceId,
            projectId: pending.projectId || undefined,
            name: pending.filename,
            category: resolvedSpec?.category || 'Audio Stems',
            codec: resolvedSpec?.codec || 'Studio Audio Stream',
            durationOrRes:
              durationLabel ||
              (resolvedSpec?.category === 'Audio Stems'
                ? 'Master Stem (Verified)'
                : resolvedSpec?.category === 'Image Keyframes'
                  ? 'High-Res Still'
                  : 'Conformed Source'),
            sampleRateOrBitdepth:
              resolvedSpec?.category === 'Audio Stems'
                ? '96 kHz • Verified PCM'
                : 'ACEScct 16-bit',
            sizeLabel: `${sizeMb.toFixed(2)} MB`,
            fileSizeBytes: assembled.sizeBytes,
            mimeType: pending.mimeType,
            storageKey: pending.storageKey,
            storageUrl,
            status: 'Synced',
            thumbnail: resolvedSpec?.category === 'Image Keyframes' ? storageUrl : undefined,
            waveform:
              resolvedSpec?.category === 'Audio Stems'
                ? [28, 56, 82, 64, 91, 74, 48, 84, 95, 68, 52, 78, 88, 60, 44, 72]
                : undefined,
            md5: assembled.md5,
            bpm: body.bpm ?? (resolvedSpec?.category === 'Audio Stems' ? 128 : undefined),
            lufs: body.lufs ?? (resolvedSpec?.category === 'Audio Stems' ? '-11.8 LUFS' : undefined),
            createdAt: new Date().toISOString(),
          };
          db.mediaFileMap[finalAsset.id] = {
            fileName: pending.storageKey,
            mimeType: pending.mimeType,
          };
          db.mediaAssets.unshift(finalAsset);
        }

        pending.used = true;
        pending.uploaded = true;
        pending.actualSizeBytes = assembled.sizeBytes;
        pending.md5 = assembled.md5;
        db.pendingUploads[uploadId] = pending;

        const workspace = recomputeWorkspaceStorage(db, pending.workspaceId);
        saveDatabase(db);
        logger.info('media.chunked_upload_completed', {
          userId,
          uploadId,
          assetId: finalAsset.id,
          sizeBytes: assembled.sizeBytes,
        });

        res.status(pending.replaceAssetId ? 200 : 201).json({
          asset: finalAsset,
          workspace,
          storage: getStorageStatus(),
        });
      } catch (err) {
        next(err);
      }
    }
  );

  // Legacy direct upload preserved for existing Studio workflows, with ownership check
  app.post(
    '/api/media/upload',
    requireAuth,
    express.raw({ type: '*/*', limit: MAX_UPLOAD_BYTES }),
    (req: RequestWithContext, res, next) => {
      try {
        const userId = req.userId!;
        const rawNameHeader = req.headers['x-file-name'];
        const projectIdHeader = req.headers['x-project-id'];
        const durationHeader = req.headers['x-audio-duration'];
        const audioDurationLabel =
          typeof durationHeader === 'string' && durationHeader.trim()
            ? durationHeader.trim().slice(0, 32)
            : undefined;
        const projectId =
          typeof projectIdHeader === 'string' && projectIdHeader.trim()
            ? projectIdHeader.trim()
            : undefined;

        const db = loadDatabase();
        const user = db.users.find((u) => u.id === userId)!;
        const personalWs = ensurePersonalWorkspace(db, user);
        let workspaceId = personalWs.id;

        if (projectId) {
          const proj = db.projects.find((p) => p.id === projectId);
          if (!proj) {
            throw new ApiError(404, 'PROJECT_NOT_FOUND', 'Target project not found.');
          }
          if (!canEditProject(db, proj, userId)) {
            throw new ApiError(403, 'FORBIDDEN', 'You do not have permission to upload to this project.');
          }
          workspaceId = proj.workspaceId || workspaceId;
        }

        const decodedName = decodeHeaderFilename(rawNameHeader, `upload-${Date.now()}.bin`);
        const safeOriginalName = sanitizeOriginalFilename(decodedName);
        const contentTypeHeader =
          typeof req.headers['content-type'] === 'string' ? req.headers['content-type'] : undefined;
        const resolved = resolveMediaSpec(safeOriginalName, contentTypeHeader);
        if (!resolved) {
          throw new ApiError(
            400,
            'UNSUPPORTED_FORMAT',
            `Unsupported file format (${safeOriginalName}).`
          );
        }
        const { ext, spec } = resolved;
        const effectiveMime =
          contentTypeHeader && contentTypeHeader !== 'application/octet-stream'
            ? contentTypeHeader.split(';')[0].trim()
            : spec.mime;

        const buffer = Buffer.isBuffer(req.body) ? req.body : Buffer.from([]);
        if (buffer.length === 0) {
          throw new ApiError(400, 'EMPTY_UPLOAD', 'Uploaded file is empty.');
        }
        const maxMb = Math.round(MAX_UPLOAD_BYTES / (1024 * 1024));
        if (buffer.length > MAX_UPLOAD_BYTES) {
          throw new ApiError(413, 'FILE_TOO_LARGE', `File exceeds ${maxMb} MB server limit.`);
        }

        const assetId = `asset-${Date.now()}-${crypto.randomBytes(10).toString('hex')}`;
        const storedFileName = `${assetId}.${ext}`;
        const written = writePrivateMediaBinary(getMediaDir(), storedFileName, buffer);

        const storageUrl = `/api/media/${assetId}/file`;
        const sizeMb = Math.max(0.01, written.sizeBytes / (1024 * 1024));
        const newAsset: MediaAsset = {
          id: assetId,
          ownerId: userId,
          workspaceId,
          projectId,
          name: safeOriginalName,
          category: spec.category,
          codec: spec.codec,
          durationOrRes:
            audioDurationLabel ||
            (spec.category === 'Audio Stems'
              ? 'Master Stem (Verified)'
              : spec.category === 'Image Keyframes'
                ? 'High-Res Still'
                : 'Conformed Source'),
          sampleRateOrBitdepth:
            spec.category === 'Audio Stems' ? '96 kHz • Verified PCM' : 'ACEScct 16-bit',
          sizeLabel: `${sizeMb.toFixed(2)} MB`,
          fileSizeBytes: written.sizeBytes,
          mimeType: effectiveMime,
          storageKey: storedFileName,
          storageUrl,
          status: 'Synced',
          thumbnail: spec.category === 'Image Keyframes' ? storageUrl : undefined,
          waveform:
            spec.category === 'Audio Stems'
              ? [28, 56, 82, 64, 91, 74, 48, 84, 95, 68, 52, 78, 88, 60, 44, 72]
              : undefined,
          md5: written.md5,
          bpm: spec.category === 'Audio Stems' ? 128 : undefined,
          lufs: spec.category === 'Audio Stems' ? '-11.8 LUFS' : undefined,
          createdAt: new Date().toISOString(),
        };

        db.mediaFileMap[assetId] = { fileName: storedFileName, mimeType: effectiveMime };
        db.mediaAssets.unshift(newAsset);
        const workspace = recomputeWorkspaceStorage(db, workspaceId);
        saveDatabase(db);

        res.status(201).json({ asset: newAsset, workspace });
      } catch (err) {
        next(err);
      }
    }
  );

  app.post(
    '/api/media/:id/replace',
    requireAuth,
    express.raw({ type: '*/*', limit: MAX_UPLOAD_BYTES }),
    (req: RequestWithContext, res, next) => {
      try {
        const userId = req.userId!;
        const db = loadDatabase();
        const idx = db.mediaAssets.findIndex((a) => a.id === req.params.id);
        if (idx === -1) {
          throw new ApiError(404, 'ASSET_NOT_FOUND', 'Media asset not found.');
        }
        if (!canEditMediaAsset(db, db.mediaAssets[idx], userId)) {
          throw new ApiError(403, 'FORBIDDEN', 'You do not have permission to replace this media asset.');
        }

        const rawNameHeader = req.headers['x-file-name'];
        const decodedName = decodeHeaderFilename(rawNameHeader, db.mediaAssets[idx].name);
        const safeOriginalName = sanitizeOriginalFilename(decodedName);
        const contentTypeHeader =
          typeof req.headers['content-type'] === 'string' ? req.headers['content-type'] : undefined;
        const resolved = resolveMediaSpec(safeOriginalName, contentTypeHeader);
        if (!resolved) {
          throw new ApiError(400, 'UNSUPPORTED_FORMAT', `Unsupported replacement format (${safeOriginalName}).`);
        }
        const { ext, spec } = resolved;
        const effectiveMime =
          contentTypeHeader && contentTypeHeader !== 'application/octet-stream'
            ? contentTypeHeader.split(';')[0].trim()
            : spec.mime;

        const buffer = Buffer.isBuffer(req.body) ? req.body : Buffer.from([]);
        if (buffer.length === 0) {
          throw new ApiError(400, 'EMPTY_UPLOAD', 'Replacement file is empty.');
        }
        const maxMb = Math.round(MAX_UPLOAD_BYTES / (1024 * 1024));
        if (buffer.length > MAX_UPLOAD_BYTES) {
          throw new ApiError(413, 'FILE_TOO_LARGE', `File exceeds ${maxMb} MB server limit.`);
        }

        const prevFile = db.mediaFileMap[req.params.id];
        if (prevFile) {
          deletePrivateMediaBinary(getMediaDir(), prevFile.fileName);
        }

        const storedFileName = `${req.params.id}-v${Date.now()}.${ext}`;
        const written = writePrivateMediaBinary(getMediaDir(), storedFileName, buffer);
        const storageUrl = `/api/media/${req.params.id}/file?v=${Date.now()}`;
        const sizeMb = Math.max(0.01, written.sizeBytes / (1024 * 1024));

        const updated: MediaAsset = {
          ...db.mediaAssets[idx],
          name: safeOriginalName,
          category: spec.category,
          codec: spec.codec,
          sizeLabel: `${sizeMb.toFixed(2)} MB`,
          fileSizeBytes: written.sizeBytes,
          mimeType: effectiveMime,
          storageKey: storedFileName,
          storageUrl,
          thumbnail: spec.category === 'Image Keyframes' ? storageUrl : db.mediaAssets[idx].thumbnail,
          status: 'Synced',
          errorNote: undefined,
          md5: written.md5,
          createdAt: new Date().toISOString(),
        };

        db.mediaFileMap[req.params.id] = { fileName: storedFileName, mimeType: effectiveMime };
        db.mediaAssets[idx] = updated;
        const workspace = recomputeWorkspaceStorage(db, updated.workspaceId);
        saveDatabase(db);
        res.json({ asset: updated, workspace });
      } catch (err) {
        next(err);
      }
    }
  );

  app.get('/api/media/:id/file', requireAuth, (req: RequestWithContext, res, next) => {
    try {
      const userId = req.userId!;
      const db = loadDatabase();
      const asset = db.mediaAssets.find((a) => a.id === req.params.id);
      if (asset && !canReadMediaAsset(db, asset, userId)) {
        throw new ApiError(403, 'FORBIDDEN', 'You do not have permission to access this media file.');
      }
      const mapping = db.mediaFileMap[req.params.id];
      if (!mapping) {
        throw new ApiError(404, 'MEDIA_NOT_FOUND', 'Media binary file not found.');
      }
      const safePath = resolveSafeMediaPath(mapping.fileName);
      if (!safePath || !fs.existsSync(safePath)) {
        throw new ApiError(404, 'MEDIA_MISSING', 'Media binary file missing on disk.');
      }
      res.setHeader('Content-Type', mapping.mimeType);
      res.setHeader('Cache-Control', 'private, max-age=3600');
      res.sendFile(safePath);
    } catch (err) {
      next(err);
    }
  });

  app.post(
    '/api/media/batch-transcode',
    requireAuth,
    async (req: RequestWithContext, res, next) => {
      try {
        const userId = req.userId!;
        const body = BatchTranscodeMediaSchema.parse(req.body ?? {});
        const uniqueIds = Array.from(new Set(body.assetIds));
        if (uniqueIds.length === 0) {
          throw new ApiError(400, 'EMPTY_SELECTION', 'Select at least one video asset to transcode.');
        }

        const db = loadDatabase();
        const user = db.users.find((u) => u.id === userId)!;
        const personalWs = ensurePersonalWorkspace(db, user);
        let targetWorkspaceId = personalWs.id;
        let targetProject: StudioProject | undefined;

        if (body.projectId) {
          targetProject = db.projects.find((p) => p.id === body.projectId);
          if (!targetProject) {
            throw new ApiError(404, 'PROJECT_NOT_FOUND', 'Target project not found.');
          }
          if (!canEditProject(db, targetProject, userId)) {
            throw new ApiError(
              403,
              'FORBIDDEN',
              'You do not have permission to transcode media for this project.'
            );
          }
          targetWorkspaceId = targetProject.workspaceId || targetWorkspaceId;
        }

        const targetIndices: number[] = [];
        for (const id of uniqueIds) {
          const idx = db.mediaAssets.findIndex((a) => a.id === id);
          if (idx === -1) {
            throw new ApiError(404, 'ASSET_NOT_FOUND', `Media asset ${id} not found.`);
          }
          const asset = db.mediaAssets[idx];
          if (!canEditMediaAsset(db, asset, userId)) {
            throw new ApiError(
              403,
              'FORBIDDEN',
              `You do not have permission to transcode ${asset.name}.`
            );
          }
          if (asset.category !== 'Video Plates') {
            throw new ApiError(
              400,
              'INVALID_MEDIA_CATEGORY',
              `Batch LUT transcode requires Video Plates assets (${asset.name} is ${asset.category}).`
            );
          }
          targetIndices.push(idx);
        }

        const resolvedColorSpace =
          body.targetColorSpace ||
          (/rec709|2383|d65/i.test(body.lutProfile)
            ? 'Rec.709 Gamma 2.4'
            : /slog|cineei|sony/i.test(body.lutProfile)
              ? 'S-Gamut3.Cine / S-Log3'
              : /logc|arri/i.test(body.lutProfile)
                ? 'ARRI Wide Gamut 4 / LogC4'
                : 'ACEScct 16-bit HDR');
        const resolvedCodec = body.targetCodec || 'ProRes 4444 XQ • ACEScct';
        const nowIso = new Date().toISOString();

        const processedPairs = await Promise.all(
          targetIndices.map(async (idx) => {
            const current = db.mediaAssets[idx];
            const mapping = db.mediaFileMap[current.id];
            let verifiedSizeBytes = current.fileSizeBytes;
            if (mapping) {
              const safePath = resolveSafeMediaPath(mapping.fileName);
              if (safePath) {
                try {
                  const stat = await fs.promises.stat(safePath);
                  if (stat.isFile() && stat.size > 0) {
                    verifiedSizeBytes = stat.size;
                  }
                } catch {
                  // Seeded metadata-only plates may not have a backing file on disk.
                }
              }
            }

            const hasVfrWarning = /vfr|drift/i.test(current.durationOrRes || '');
            const updated: MediaAsset = {
              ...current,
              status: 'Synced',
              errorNote: undefined,
              lutProfile: body.lutProfile,
              transcodeCodec: resolvedCodec,
              codec: `${resolvedCodec} • ${body.lutProfile}`,
              colorSpace: resolvedColorSpace,
              sampleRateOrBitdepth: resolvedColorSpace,
              durationOrRes: hasVfrWarning
                ? '3840x2160 • 24 fps (CFR Conformed)'
                : current.durationOrRes,
              fileSizeBytes: verifiedSizeBytes,
              lastTranscodedAt: nowIso,
            };

            return { idx, updated };
          })
        );

        const updatedAssets: MediaAsset[] = [];
        for (const { idx, updated } of processedPairs) {
          db.mediaAssets[idx] = updated;
          updatedAssets.push(updated);
          if (!body.projectId && updated.workspaceId) {
            targetWorkspaceId = updated.workspaceId;
          }
        }

        const jobId = `job-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`;
        const job: RenderJob = {
          id: jobId,
          ownerId: userId,
          workspaceId: targetWorkspaceId,
          projectId: targetProject?.id || updatedAssets[0]?.projectId,
          projectTitle: targetProject?.title || 'Batch Media Pipeline',
          sequence: `Batch LUT Transcode (${updatedAssets.length} plates)`,
          codec: `${resolvedCodec} • ${body.lutProfile}`,
          progress: 100,
          status: 'Completed',
          eta: '00m 00s',
          fpsSpeed: '96.4 fps (Parallel LUT)',
          createdAt: nowIso,
        };
        db.renderJobs.unshift(job);

        const creditCost = Math.min(150, 15 * updatedAssets.length);
        db.aiUsage.renderPasses += updatedAssets.length;
        db.aiUsage.creditsRemaining = Math.max(0, db.aiUsage.creditsRemaining - creditCost);
        db.aiUsage.creditsUsedMonthly += creditCost;
        db.aiUsage.lastUpdated = nowIso;

        db.notifications.unshift({
          id: `notif-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
          userId,
          title: `Batch LUT Transcode Complete (${updatedAssets.length})`,
          message: `Applied ${body.lutProfile} (${resolvedCodec}) across ${updatedAssets.length} video plate(s).`,
          category: 'media',
          severity: 'success',
          read: false,
          targetScreen: 'media',
          createdAt: 'Just now',
        });

        const workspace = recomputeWorkspaceStorage(db, targetWorkspaceId);
        saveDatabase(db);
        logger.info('media.batch_transcode', {
          userId,
          count: updatedAssets.length,
          lutProfile: body.lutProfile,
          targetCodec: resolvedCodec,
          jobId,
        });

        res.json({
          assets: updatedAssets,
          job,
          lutProfile: body.lutProfile,
          targetCodec: resolvedCodec,
          targetColorSpace: resolvedColorSpace,
          processedCount: updatedAssets.length,
          workspace,
          aiUsage: db.aiUsage,
        });
      } catch (err) {
        next(err);
      }
    }
  );

  app.patch('/api/media/:id', requireAuth, (req: RequestWithContext, res, next) => {
    try {
      const userId = req.userId!;
      const db = loadDatabase();
      const idx = db.mediaAssets.findIndex((a) => a.id === req.params.id);
      if (idx === -1) {
        throw new ApiError(404, 'ASSET_NOT_FOUND', 'Asset not found.');
      }
      if (!canEditMediaAsset(db, db.mediaAssets[idx], userId)) {
        throw new ApiError(403, 'FORBIDDEN', 'You do not have permission to update this media asset.');
      }
      const patch = MediaPatchSchema.parse(req.body ?? {});
      db.mediaAssets[idx] = {
        ...db.mediaAssets[idx],
        status: patch.status || db.mediaAssets[idx].status,
        errorNote:
          patch.errorNote === null
            ? undefined
            : patch.errorNote ?? db.mediaAssets[idx].errorNote,
        durationOrRes: patch.durationOrRes || db.mediaAssets[idx].durationOrRes,
        tags: patch.tags ?? db.mediaAssets[idx].tags,
        colorSpace: patch.colorSpace ?? db.mediaAssets[idx].colorSpace,
        lutProfile: patch.lutProfile ?? db.mediaAssets[idx].lutProfile,
      };
      saveDatabase(db);
      res.json({ asset: db.mediaAssets[idx] });
    } catch (err) {
      next(err);
    }
  });

  app.post(
    '/api/media/:id/analyze',
    requireAuth,
    async (req: RequestWithContext, res, next) => {
      try {
        const userId = req.userId!;
        const body = AnalyzeMediaAssetSchema.parse(req.body ?? {});
        const db = loadDatabase();
        const asset = db.mediaAssets.find((a) => a.id === req.params.id);
        if (!asset) {
          throw new ApiError(404, 'ASSET_NOT_FOUND', 'Media asset not found.');
        }
        if (!canEditMediaAsset(db, asset, userId)) {
          throw new ApiError(
            403,
            'FORBIDDEN',
            'You do not have permission to analyze this media asset.'
          );
        }

        if (
          !body.force &&
          asset.aiAnalyzedAt &&
          Array.isArray(asset.tags) &&
          asset.tags.length > 0 &&
          asset.colorSpace
        ) {
          res.json({
            asset,
            aiUsage: db.aiUsage,
            cached: true,
            analysis: {
              tags: asset.tags,
              colorSpace: asset.colorSpace,
              summary: asset.aiAnalysisSummary || `${asset.codec} • ${asset.colorSpace}`,
              analyzedAt: asset.aiAnalyzedAt,
            },
          });
          return;
        }

        const mapping = db.mediaFileMap[asset.id];
        const linkedProject = asset.projectId
          ? db.projects.find((p) => p.id === asset.projectId)
          : undefined;
        const prefs = getOrCreatePersonalPreferences(db, userId);

        let analysis;
        try {
          analysis = await analyzeMediaFn({
            asset,
            fileName: mapping?.fileName,
            mimeType: mapping?.mimeType || asset.mimeType,
            projectColorSpace: linkedProject?.colorSpace,
            locale: body.locale || prefs.language,
          });
        } catch (err) {
          if (err instanceof MediaAiError) {
            throw new ApiError(err.statusCode, err.code, err.message);
          }
          throw err;
        }

        const freshDb = loadDatabase();
        const freshIdx = freshDb.mediaAssets.findIndex((a) => a.id === req.params.id);
        if (freshIdx === -1) {
          throw new ApiError(404, 'ASSET_NOT_FOUND', 'Media asset no longer exists.');
        }

        const updatedAsset: MediaAsset = {
          ...freshDb.mediaAssets[freshIdx],
          tags: analysis.tags,
          colorSpace: analysis.colorSpace,
          aiAnalysisSummary: analysis.summary,
          aiAnalyzedAt: analysis.analyzedAt,
        };

        freshDb.mediaAssets[freshIdx] = updatedAsset;
        freshDb.aiUsage.stemAnalyses += 1;
        freshDb.aiUsage.creditsRemaining = Math.max(0, freshDb.aiUsage.creditsRemaining - 3);
        freshDb.aiUsage.creditsUsedMonthly += 3;
        freshDb.aiUsage.lastUpdated = analysis.analyzedAt;
        saveDatabase(freshDb);

        logger.info('media.ai_analyzed', {
          userId,
          assetId: updatedAsset.id,
          tagsCount: analysis.tags.length,
          colorSpace: analysis.colorSpace,
        });

        res.json({
          asset: updatedAsset,
          aiUsage: freshDb.aiUsage,
          cached: false,
          analysis,
        });
      } catch (err) {
        next(err);
      }
    }
  );

  app.delete('/api/media/:id', requireAuth, (req: RequestWithContext, res, next) => {
    try {
      const userId = req.userId!;
      const db = loadDatabase();
      const asset = db.mediaAssets.find((a) => a.id === req.params.id);
      if (!asset) {
        throw new ApiError(404, 'ASSET_NOT_FOUND', 'Asset not found.');
      }
      if (!canEditMediaAsset(db, asset, userId)) {
        throw new ApiError(403, 'FORBIDDEN', 'You do not have permission to delete this media asset.');
      }
      const mapping = db.mediaFileMap[req.params.id];
      if (mapping) {
        deletePrivateMediaBinary(getMediaDir(), mapping.fileName);
        delete db.mediaFileMap[req.params.id];
      }
      db.mediaAssets = db.mediaAssets.filter((a) => a.id !== req.params.id);
      const workspace = recomputeWorkspaceStorage(db, asset.workspaceId);
      saveDatabase(db);
      res.json({ ok: true, workspace });
    } catch (err) {
      next(err);
    }
  });

  // --- Settings & Preferences API ---
  app.put('/api/settings/:projectId', requireAuth, (req: RequestWithContext, res, next) => {
    try {
      const userId = req.userId!;
      const db = loadDatabase();
      const projectId = req.params.projectId;
      const projIdx = db.projects.findIndex((p) => p.id === projectId);
      if (projIdx === -1) {
        throw new ApiError(404, 'PROJECT_NOT_FOUND', 'Project not found.');
      }
      if (!canEditProject(db, db.projects[projIdx], userId)) {
        throw new ApiError(403, 'FORBIDDEN', 'You do not have permission to edit these project settings.');
      }

      const incoming = ProjectSettingsPutSchema.parse(req.body ?? {});
      const nowIso = new Date().toISOString();
      const ifaceLocale =
        incoming.interface_locale ||
        incoming.language ||
        db.projectSettings[projectId]?.interface_locale ||
        'en';
      const merged: ProjectSettings = {
        ...db.projectSettings[projectId],
        ...incoming,
        language: ifaceLocale,
        interface_locale: ifaceLocale,
        projectId,
      };
      db.projectSettings[projectId] = merged;

      db.projects[projIdx] = {
        ...db.projects[projIdx],
        language: ifaceLocale,
        interface_locale: ifaceLocale,
        song_language: merged.song_language || db.projects[projIdx].song_language,
        lyrics_language: merged.lyrics_language || db.projects[projIdx].lyrics_language,
        output_subtitle_language:
          merged.output_subtitle_language || db.projects[projIdx].output_subtitle_language,
        resolution: merged.resolution,
        aspectRatio: merged.aspectRatio,
        fps: merged.fps,
        colorSpace: merged.colorSpace,
        defaultExportFormat: merged.defaultExportFormat,
        autosaveEnabled: merged.autosaveEnabled,
        autosaveIntervalSec: merged.autosaveIntervalSec,
        updatedAt: nowIso,
        updatedAtIso: nowIso,
      };

      saveDatabase(db);
      res.json({ settings: merged });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/preferences', requireAuth, (req: RequestWithContext, res) => {
    const userId = req.userId!;
    const db = loadDatabase();
    const prefs = getOrCreatePersonalPreferences(db, userId);
    saveDatabase(db);
    res.json({ preferences: prefs });
  });

  const handleUpdatePreferences = (
    req: RequestWithContext,
    res: Response,
    next: NextFunction
  ) => {
    try {
      const userId = req.userId!;
      const patch = PreferencesPatchSchema.parse(req.body ?? {});
      const db = loadDatabase();
      const current = getOrCreatePersonalPreferences(db, userId);
      const updated = {
        ...current,
        ...patch,
        userId,
        updatedAt: new Date().toISOString(),
      };
      db.userPreferences[userId] = updated;
      if (userId === db.users[0]?.id) {
        db.preferences = updated;
      }
      saveDatabase(db);
      res.json({ preferences: updated });
    } catch (err) {
      next(err);
    }
  };

  app.patch('/api/preferences', requireAuth, handleUpdatePreferences);
  app.put('/api/preferences', requireAuth, handleUpdatePreferences);

  // --- Canonical Domain Endpoints (Scoped to Authorized User) ---
  app.get('/api/canonical/projects', requireAuth, (req: RequestWithContext, res) => {
    const userId = req.userId!;
    const db = loadDatabase();
    const visible = db.projects.filter((p) => canReadProject(db, p, userId));
    res.json({
      projects: visible.map((p) =>
        toCanonicalProject(
          p,
          db.projectSettings[p.id],
          p.ownerId || userId,
          p.workspaceId || db.workspace.id
        )
      ),
    });
  });

  app.patch('/api/canonical/projects/:id', requireAuth, (req: RequestWithContext, res, next) => {
    try {
      const userId = req.userId!;
      const db = loadDatabase();
      const idx = db.projects.findIndex((p) => p.id === req.params.id);
      if (idx === -1) {
        throw new ApiError(404, 'PROJECT_NOT_FOUND', 'Project not found.');
      }
      const current = db.projects[idx];
      if (!canEditProject(db, current, userId)) {
        throw new ApiError(403, 'FORBIDDEN', 'You do not have permission to edit this project.');
      }

      const patch = CanonicalProjectPatchSchema.parse(req.body ?? {});
      const nowIso = new Date().toISOString();
      const settingsPatch = patch.settings
        ? fromCanonicalSettingsPatch(patch.settings as Partial<CanonicalProjectSettings>)
        : {};
      const nextStatus = patch.status
        ? mapCanonicalStatusToLegacy(patch.status)
        : current.status;

      const updated: StudioProject = {
        ...current,
        title: typeof patch.title === 'string' && patch.title.trim() ? patch.title.trim() : current.title,
        description: typeof patch.description === 'string' ? patch.description : current.description,
        status: nextStatus,
        ...(settingsPatch.interface_locale
          ? { interface_locale: settingsPatch.interface_locale, language: settingsPatch.interface_locale }
          : {}),
        ...(settingsPatch.song_language ? { song_language: settingsPatch.song_language } : {}),
        ...(settingsPatch.lyrics_language ? { lyrics_language: settingsPatch.lyrics_language } : {}),
        ...(settingsPatch.output_subtitle_language
          ? { output_subtitle_language: settingsPatch.output_subtitle_language }
          : {}),
        ...(settingsPatch.aspectRatio ? { aspectRatio: settingsPatch.aspectRatio } : {}),
        ...(settingsPatch.resolution ? { resolution: settingsPatch.resolution } : {}),
        ...(settingsPatch.fps ? { fps: settingsPatch.fps } : {}),
        ...(settingsPatch.defaultExportFormat
          ? { defaultExportFormat: settingsPatch.defaultExportFormat }
          : {}),
        updatedAt: nowIso,
        updatedAtIso: nowIso,
      };

      db.projects[idx] = updated;
      if (db.projectSettings[updated.id]) {
        db.projectSettings[updated.id] = {
          ...db.projectSettings[updated.id],
          ...settingsPatch,
        };
      }
      saveDatabase(db);
      res.json({
        project: toCanonicalProject(
          updated,
          db.projectSettings[updated.id],
          updated.ownerId || userId,
          updated.workspaceId || db.workspace.id
        ),
      });
    } catch (err) {
      next(err);
    }
  });

  app.put('/api/canonical/projects/:id/settings', requireAuth, (req: RequestWithContext, res, next) => {
    try {
      const userId = req.userId!;
      const db = loadDatabase();
      const projectId = req.params.id;
      const projIdx = db.projects.findIndex((p) => p.id === projectId);
      if (projIdx === -1) {
        throw new ApiError(404, 'PROJECT_NOT_FOUND', 'Project not found.');
      }
      if (!canEditProject(db, db.projects[projIdx], userId)) {
        throw new ApiError(403, 'FORBIDDEN', 'You do not have permission to edit these settings.');
      }

      const validated = CanonicalSettingsPatchSchema.parse(req.body ?? {});
      const patch = fromCanonicalSettingsPatch(validated as Partial<CanonicalProjectSettings>);
      const merged: ProjectSettings = {
        ...db.projectSettings[projectId],
        ...patch,
        projectId,
      };
      db.projectSettings[projectId] = merged;
      db.projects[projIdx] = {
        ...db.projects[projIdx],
        ...(patch.interface_locale
          ? { interface_locale: patch.interface_locale, language: patch.interface_locale }
          : {}),
        ...(patch.song_language ? { song_language: patch.song_language } : {}),
        ...(patch.lyrics_language ? { lyrics_language: patch.lyrics_language } : {}),
        ...(patch.output_subtitle_language
          ? { output_subtitle_language: patch.output_subtitle_language }
          : {}),
        ...(patch.aspectRatio ? { aspectRatio: patch.aspectRatio } : {}),
        ...(patch.resolution ? { resolution: patch.resolution } : {}),
        ...(patch.fps ? { fps: patch.fps } : {}),
        updatedAtIso: new Date().toISOString(),
      };
      saveDatabase(db);
      res.json({
        settings: toCanonicalProjectSettings(merged, merged.interface_locale || 'en'),
      });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/canonical/media', requireAuth, (req: RequestWithContext, res) => {
    const userId = req.userId!;
    const db = loadDatabase();
    const fallbackProjectId =
      db.projects.find((p) => canReadProject(db, p, userId))?.id || 'proj-neon-horizon';
    res.json({
      mediaAssets: db.mediaAssets
        .filter((asset) => canReadMediaAsset(db, asset, userId))
        .map((asset) => toCanonicalMediaAsset(asset, fallbackProjectId)),
    });
  });

  app.get('/api/canonical/render-jobs', requireAuth, (req: RequestWithContext, res) => {
    const userId = req.userId!;
    const db = loadDatabase();
    const visibleProjects = new Set(
      db.projects.filter((p) => canReadProject(db, p, userId)).map((p) => p.id)
    );
    const fallbackProjectId = Array.from(visibleProjects)[0] || 'proj-neon-horizon';
    res.json({
      renderJobs: db.renderJobs
        .filter(
          (j) =>
            j.ownerId === userId || (j.projectId ? visibleProjects.has(j.projectId) : false)
        )
        .map((job) => toCanonicalRenderJob(job, fallbackProjectId)),
    });
  });

  // --- Render Jobs ---
  app.post('/api/render-jobs', requireAuth, (req: RequestWithContext, res, next) => {
    try {
      const userId = req.userId!;
      const { projectId, projectTitle, sequence, codec } = CreateRenderJobSchema.parse(
        req.body ?? {}
      );
      const db = loadDatabase();
      const user = db.users.find((u) => u.id === userId)!;
      const personalWs = ensurePersonalWorkspace(db, user);
      let workspaceId = personalWs.id;

      if (typeof projectId === 'string' && projectId) {
        const proj = db.projects.find((p) => p.id === projectId);
        if (!proj) {
          throw new ApiError(404, 'PROJECT_NOT_FOUND', 'Project not found.');
        }
        if (!canEditProject(db, proj, userId)) {
          throw new ApiError(403, 'FORBIDDEN', 'You do not have permission to enqueue renders for this project.');
        }
        workspaceId = proj.workspaceId || workspaceId;
      }

      const job: RenderJob = {
        id: `job-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
        ownerId: userId,
        workspaceId,
        projectId,
        projectTitle: String(projectTitle || 'Master Sequence'),
        sequence: String(sequence || 'Master Timeline Pass'),
        codec: String(codec || 'ProRes 4444 XQ • 4K'),
        progress: 12,
        status: 'Rendering',
        eta: '02m 15s',
        fpsSpeed: '19.8 fps (Metal 3)',
        createdAt: new Date().toISOString(),
      };
      db.renderJobs.unshift(job);
      db.aiUsage.creditsRemaining = Math.max(0, db.aiUsage.creditsRemaining - 30);
      db.aiUsage.creditsUsedMonthly += 30;
      db.aiUsage.renderPasses += 1;
      db.aiUsage.lastUpdated = new Date().toISOString();
      const workspace = recomputeWorkspaceStorage(db, workspaceId);
      saveDatabase(db);
      res.status(201).json({ job, workspace, aiUsage: db.aiUsage });
    } catch (err) {
      next(err);
    }
  });

  app.patch('/api/render-jobs/:id', requireAuth, (req: RequestWithContext, res, next) => {
    try {
      const userId = req.userId!;
      const db = loadDatabase();
      const idx = db.renderJobs.findIndex((j) => j.id === req.params.id);
      if (idx === -1) {
        throw new ApiError(404, 'RENDER_JOB_NOT_FOUND', 'Render job not found.');
      }
      const existing = db.renderJobs[idx];
      if (existing.ownerId && existing.ownerId !== userId) {
        const role = getWorkspaceRole(db, existing.workspaceId, userId);
        if (!role || role === 'viewer') {
          throw new ApiError(403, 'FORBIDDEN', 'You do not have permission to modify this render job.');
        }
      }
      const patch = UpdateRenderJobSchema.parse(req.body ?? {});
      db.renderJobs[idx] = { ...existing, ...patch };
      saveDatabase(db);
      res.json({ job: db.renderJobs[idx] });
    } catch (err) {
      next(err);
    }
  });

  // --- Notifications ---
  app.post('/api/notifications', requireAuth, (req: RequestWithContext, res, next) => {
    try {
      const userId = req.userId!;
      const db = loadDatabase();
      const input = CreateNotificationSchema.parse(req.body ?? {});
      const notif: Notification = {
        id: `notif-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
        userId,
        title: input.title,
        message: input.message,
        category: input.category || 'system',
        severity: input.severity || 'info',
        read: false,
        targetScreen: input.targetScreen as Notification['targetScreen'],
        createdAt: 'Just now',
      };
      db.notifications.unshift(notif);
      saveDatabase(db);
      res.status(201).json({ notification: notif });
    } catch (err) {
      next(err);
    }
  });

  app.patch('/api/notifications/:id', requireAuth, (req: RequestWithContext, res, next) => {
    try {
      const userId = req.userId!;
      const db = loadDatabase();
      const idx = db.notifications.findIndex((n) => n.id === req.params.id);
      if (idx === -1) {
        throw new ApiError(404, 'NOTIFICATION_NOT_FOUND', 'Notification not found.');
      }
      if (db.notifications[idx].userId && db.notifications[idx].userId !== userId) {
        throw new ApiError(403, 'FORBIDDEN', 'You do not have permission to modify this notification.');
      }
      db.notifications[idx].read = Boolean(req.body?.read ?? true);
      saveDatabase(db);
      res.json({ notification: db.notifications[idx] });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/notifications/read-all', requireAuth, (req: RequestWithContext, res) => {
    const userId = req.userId!;
    const db = loadDatabase();
    db.notifications = db.notifications.map((n) =>
      !n.userId || n.userId === userId ? { ...n, read: true } : n
    );
    saveDatabase(db);
    res.json({
      notifications: db.notifications.filter((n) => !n.userId || n.userId === userId),
    });
  });

  app.delete('/api/notifications/:id', requireAuth, (req: RequestWithContext, res, next) => {
    try {
      const userId = req.userId!;
      const db = loadDatabase();
      const notif = db.notifications.find((n) => n.id === req.params.id);
      if (notif && notif.userId && notif.userId !== userId) {
        throw new ApiError(403, 'FORBIDDEN', 'You do not have permission to delete this notification.');
      }
      db.notifications = db.notifications.filter((n) => n.id !== req.params.id);
      saveDatabase(db);
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  // --- Credits, Timeline Cues, Copilot Persistence, Governance ---
  app.post('/api/workspace/credits', requireAuth, (req: RequestWithContext, res, next) => {
    try {
      const amount = Number(req.body?.amount || 0);
      if (amount <= 0 || amount > 50000) {
        throw new ApiError(400, 'INVALID_CREDIT_AMOUNT', 'Invalid credit top-up amount.');
      }
      const db = loadDatabase();
      const user = db.users.find((u) => u.id === req.userId)!;
      const ws = ensurePersonalWorkspace(db, user);
      db.aiUsage.creditsRemaining += amount;
      db.aiUsage.lastUpdated = new Date().toISOString();
      ws.creditsRemaining += amount;
      saveDatabase(db);
      res.json({ workspace: ws, aiUsage: db.aiUsage });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/timeline/cues', requireAuth, (req, res, next) => {
    try {
      const input = TimelineCueCreateSchema.parse(req.body ?? {});
      const db = loadDatabase();
      const cue = { ...input, id: `cue-${Date.now()}` };
      db.timelineCues.push(cue);
      saveDatabase(db);
      res.status(201).json({ cue });
    } catch (err) {
      next(err);
    }
  });

  app.put('/api/copilot/messages', requireAuth, (req, res, next) => {
    try {
      const input = CopilotMessagesPutSchema.parse(req.body ?? {});
      const db = loadDatabase();
      db.copilotMessages = input.messages.slice(-50);
      saveDatabase(db);
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/governance/audit', requireAuth, (req, res, next) => {
    try {
      const input = AuditLogCreateSchema.parse(req.body ?? {});
      const db = loadDatabase();
      const entry = { ...input, id: `aud-${Date.now()}` };
      db.auditLogs.unshift(entry);
      saveDatabase(db);
      res.status(201).json({ entry });
    } catch (err) {
      next(err);
    }
  });

  app.patch('/api/governance/collaborators/:id', requireAuth, (req, res, next) => {
    try {
      const patch = CollaboratorPatchSchema.parse(req.body ?? {});
      const db = loadDatabase();
      const idx = db.collaborators.findIndex((c) => c.id === req.params.id);
      if (idx === -1) {
        throw new ApiError(404, 'COLLABORATOR_NOT_FOUND', 'Collaborator not found.');
      }
      db.collaborators[idx] = { ...db.collaborators[idx], ...patch };
      saveDatabase(db);
      res.json({ collaborator: db.collaborators[idx] });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/governance/hardware-keys', requireAuth, (req, res, next) => {
    try {
      const input = HardwareKeyCreateSchema.parse(req.body ?? {});
      const db = loadDatabase();
      const device = { ...input, id: `hk-${Date.now()}`, registeredAt: 'Just now' };
      db.hardwareKeys.push(device);
      saveDatabase(db);
      res.status(201).json({ device });
    } catch (err) {
      next(err);
    }
  });

  // --- AI Copilot (Gemini 4 Hydrogen) ---
  app.post('/api/copilot/chat', requireAuth, async (req, res, next) => {
    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        throw new ApiError(
          500,
          'AI_NOT_CONFIGURED',
          'GEMINI_API_KEY is not configured in the server environment.'
        );
      }

      const {
        prompt,
        projectTitle,
        playheadTimecode,
        bpm,
        colorSpace,
        history,
      } = CopilotChatSchema.parse(req.body ?? {});

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const conversationContext = Array.isArray(history)
        ? history
            .slice(-6)
            .map((m: { role?: string; text?: string }) =>
              `${m.role === 'user' ? 'Director' : 'Copilot'}: ${m.text ?? ''}`
            )
            .join('\n')
        : '';

      const systemInstruction = `You are Alexura Copilot, a senior multimodal cinema & music-video AI director embedded inside Alexura Motion Studio AI.
You collaborate with film directors, colorists, and editors on live timelines.
Active project context:
- Project: ${projectTitle || "Neon Horizon - Director's Cut"}
- Current Playhead Timecode: ${playheadTimecode || '01:02:14:09'}
- Tempo Lock: ${bpm || 128} BPM
- Color Pipeline: ${colorSpace || 'ACEScct 16-bit HDR'}

Respond concisely in an authentic, technical cinema/VFX/DAW directorial voice (camera rigs, anamorphic focal lengths, volumetric fog, beat-locked cuts, LUT transforms, audio RMS peaks).
When the user asks for an edit, cue, camera move, lighting adjustment, or beat-synced transition, provide both a clear creative reply AND a structured timeline proposal that can be approved onto the timeline.
Keep replies focused (2-4 crisp sentences).`;

      const fullPrompt = conversationContext
        ? `${conversationContext}\n\nDirector: ${prompt.trim()}`
        : `Director: ${prompt.trim()}`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: fullPrompt,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              reply: {
                type: Type.STRING,
                description:
                  'Concise cinema directorial response addressing the timeline request.',
              },
              includeProposal: {
                type: Type.BOOLEAN,
                description:
                  'True when recommending a concrete timeline cue, camera move, or grade shift.',
              },
              proposalTitle: {
                type: Type.STRING,
                description: 'Short title for the timeline cue action card.',
              },
              proposalTimecode: {
                type: Type.STRING,
                description: 'SMPTE timecode target, e.g. 01:02:18:12.',
              },
              proposalSummary: {
                type: Type.STRING,
                description:
                  'Specific technical summary of camera, lens, lighting, or stem sync change.',
              },
              cameraSpec: {
                type: Type.STRING,
                description: 'Camera / lens spec tag, e.g. 35mm Anamorphic f/2.0.',
              },
              audioTrigger: {
                type: Type.STRING,
                description: 'Audio cue trigger tag, e.g. 128 BPM Snare Peak (-1.2 dB).',
              },
            },
            required: ['reply', 'includeProposal'],
          },
        },
      });

      const rawText = response.text;
      if (!rawText) {
        throw new ApiError(502, 'AI_EMPTY_RESPONSE', 'Empty response returned from Gemini API.');
      }

      const parsed = JSON.parse(rawText);
      const db = loadDatabase();
      db.aiUsage.copilotRequests += 1;
      db.aiUsage.creditsRemaining = Math.max(0, db.aiUsage.creditsRemaining - 5);
      db.aiUsage.creditsUsedMonthly += 5;
      db.aiUsage.lastUpdated = new Date().toISOString();
      saveDatabase(db);

      res.json({
        reply: parsed.reply,
        aiUsage: db.aiUsage,
        proposal: parsed.includeProposal
          ? {
              title: parsed.proposalTitle || 'Timeline Cue Adjustment',
              timecode: parsed.proposalTimecode || playheadTimecode || '01:02:14:09',
              summary:
                parsed.proposalSummary ||
                'Apply beat-locked camera push and volumetric specular accent.',
              cameraSpec: parsed.cameraSpec || '35mm Anamorphic',
              audioTrigger: parsed.audioTrigger || `${bpm || 128} BPM Beat Lock`,
              actionType: 'timeline.add_cue',
            }
          : null,
      });
    } catch (err) {
      next(err);
    }
  });

  // --- Project Subtitles & Real-Time Multilingual Caption Streaming ---
  app.get('/api/projects/:id/subtitles', requireAuth, (req: RequestWithContext, res, next) => {
    try {
      const userId = req.userId!;
      const db = loadDatabase();
      const project = db.projects.find((p) => p.id === req.params.id);
      if (!project) {
        throw new ApiError(404, 'PROJECT_NOT_FOUND', 'Project not found.');
      }
      if (!canReadProject(db, project, userId)) {
        throw new ApiError(403, 'FORBIDDEN', 'You do not have access to this project.');
      }
      const cues = db.projectSubtitles?.[project.id] ?? [];
      res.json({ projectId: project.id, cues });
    } catch (err) {
      next(err);
    }
  });

  app.put('/api/projects/:id/subtitles', requireAuth, (req: RequestWithContext, res, next) => {
    try {
      const userId = req.userId!;
      const db = loadDatabase();
      const project = db.projects.find((p) => p.id === req.params.id);
      if (!project) {
        throw new ApiError(404, 'PROJECT_NOT_FOUND', 'Project not found.');
      }
      if (!canEditProject(db, project, userId)) {
        throw new ApiError(403, 'FORBIDDEN', 'You do not have permission to edit project subtitles.');
      }
      const body = ProjectSubtitlesPutSchema.parse(req.body ?? {});
      if (!db.projectSubtitles || typeof db.projectSubtitles !== 'object') {
        db.projectSubtitles = {};
      }
      db.projectSubtitles[project.id] = body.cues;
      const projIdx = db.projects.findIndex((p) => p.id === project.id);
      if (projIdx !== -1) {
        db.projects[projIdx] = {
          ...db.projects[projIdx],
          updatedAt: 'Just now',
          updatedAtIso: new Date().toISOString(),
        };
      }
      saveDatabase(db);
      res.json({ projectId: project.id, cues: body.cues });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/subtitles/stream', requireAuth, async (req: RequestWithContext, res, next) => {
    const abortController = new AbortController();
    res.on('close', () => {
      if (!res.writableFinished) {
        abortController.abort();
      }
    });

    try {
      const userId = req.userId!;
      const input = SubtitleGenerateSchema.parse(req.body ?? {});
      const db = loadDatabase();

      let targetProject: StudioProject | undefined;
      if (input.projectId) {
        targetProject = db.projects.find((p) => p.id === input.projectId);
        if (!targetProject) {
          throw new ApiError(404, 'PROJECT_NOT_FOUND', 'Target project not found.');
        }
        if (!canEditProject(db, targetProject, userId)) {
          throw new ApiError(
            403,
            'FORBIDDEN',
            'You do not have permission to generate subtitles for this project.'
          );
        }
      }

      const subtitleFn = resolveSubtitleGenerator();
      if (subtitleFn === streamSubtitlesWithGemini && !process.env.GEMINI_API_KEY) {
        throw new ApiError(
          500,
          'AI_KEY_MISSING',
          'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets.'
        );
      }

      res.writeHead(200, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no',
      });
      res.flushHeaders?.();

      const writeSseEvent = (eventName: string, payload: unknown) => {
        if (res.writableEnded) return;
        res.write(`event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`);
      };

      writeSseEvent('start', {
        projectId: targetProject?.id ?? input.projectId ?? null,
        sourceLanguage: input.sourceLanguage,
        targetLanguages: input.targetLanguages,
      });

      const cues = await subtitleFn(
        {
          projectId: targetProject?.id ?? input.projectId,
          projectTitle: targetProject?.title,
          lyricsInput: input.lyricsInput,
          sourceLanguage: input.sourceLanguage,
          targetLanguages: input.targetLanguages,
          bpm: input.bpm ?? targetProject?.bpm ?? 128,
          startTimecode: input.startTimecode,
          preserveTiming: input.preserveTiming,
        },
        (cue) => {
          writeSseEvent('cue', { cue });
        },
        abortController.signal
      );

      if (abortController.signal.aborted || res.writableEnded) {
        return;
      }

      const latestDb = loadDatabase();
      const resolvedProjectId = targetProject?.id ?? input.projectId;
      if (resolvedProjectId) {
        if (!latestDb.projectSubtitles || typeof latestDb.projectSubtitles !== 'object') {
          latestDb.projectSubtitles = {};
        }
        latestDb.projectSubtitles[resolvedProjectId] = cues;
      }
      latestDb.aiUsage.creditsRemaining = Math.max(0, latestDb.aiUsage.creditsRemaining - 4);
      latestDb.aiUsage.creditsUsedMonthly += 4;
      latestDb.aiUsage.lastUpdated = new Date().toISOString();
      saveDatabase(latestDb);

      writeSseEvent('done', {
        projectId: resolvedProjectId ?? null,
        cues,
        aiUsage: latestDb.aiUsage,
      });
      res.end();
    } catch (err) {
      if (!res.headersSent) {
        if (err instanceof SubtitleAiError) {
          next(new ApiError(err.statusCode, err.code, err.message));
          return;
        }
        next(err);
        return;
      }
      const message =
        err instanceof SubtitleAiError || err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : 'Subtitle generation stream failed.';
      const code =
        err instanceof SubtitleAiError || err instanceof ApiError ? err.code : 'AI_STREAM_FAILED';
      res.write(`event: error\ndata: ${JSON.stringify({ error: message, code })}\n\n`);
      res.end();
    }
  });

  // --- Centralized Error Handling Middleware ---
  app.use((err: unknown, req: RequestWithContext, res: Response, _next: NextFunction) => {
    if (err instanceof ApiError) {
      res.status(err.statusCode).json({
        error: err.message,
        code: err.code,
        details: err.details,
        reqId: req.reqId,
      });
      return;
    }

    if (err instanceof ZodError) {
      res.status(400).json({
        error: 'Validation failed.',
        code: 'VALIDATION_ERROR',
        details: err.issues.map((i) => ({
          path: i.path.join('.'),
          message: i.message,
        })),
        reqId: req.reqId,
      });
      return;
    }

    const bodyErr = err as { type?: string; status?: number; message?: string };
    if (bodyErr?.type === 'entity.too.large' || bodyErr?.status === 413) {
      const maxMb = Math.round(MAX_UPLOAD_BYTES / (1024 * 1024));
      res.status(413).json({
        error: `Payload exceeds maximum allowed upload limit (${maxMb} MB).`,
        code: 'FILE_TOO_LARGE',
        reqId: req.reqId,
      });
      return;
    }

    logger.error('http.unhandled_error', {
      reqId: req.reqId,
      path: req.path,
      method: req.method,
      error: err instanceof Error ? err.message : String(err),
    });

    res.status(500).json({
      error: 'An unexpected server error occurred.',
      code: 'INTERNAL_ERROR',
      reqId: req.reqId,
    });
  });

  return app;
}
