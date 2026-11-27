import 'dotenv/config';
import crypto from 'crypto';
import express, { type Request, type Response, type NextFunction } from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';
import { STUDIO_IMAGES } from './src/data/studioMockData';
import {
  ALLOWED_MEDIA_EXTENSIONS,
  MAX_UPLOAD_BYTES,
  hashPassword,
  loadDatabase,
  recomputeWorkspaceStorage,
  resolveSafeMediaPath,
  sanitizePublicUser,
  saveDatabase,
  signSessionToken,
  verifyPassword,
  verifySessionToken,
} from './server/store';
import type {
  MediaAsset,
  Notification,
  ProjectSettings,
  RenderJob,
  StudioProject,
} from './src/types/studio';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);

interface AuthedRequest extends Request {
  userId?: string;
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

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Authentication token is required.' });
    return;
  }
  const verified = verifySessionToken(token);
  if (!verified) {
    res.status(401).json({ error: 'Invalid or expired session token.' });
    return;
  }
  req.userId = verified.sub;
  next();
}

function getSafeExt(filename: string): string {
  const raw = path.basename(filename).split('.').pop()?.toLowerCase() || '';
  return raw.replace(/[^a-z0-9]/g, '');
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '4mb' }));

  // Ensure persistent DB initializes cleanly at startup
  loadDatabase();

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'alexura-motion-studio', persistence: 'disk-json+media' });
  });

  // --- Auth Endpoints ---
  app.post('/api/auth/register', (req, res) => {
    const { email, password, name, studioName } = req.body ?? {};
    if (
      typeof email !== 'string' ||
      !email.includes('@') ||
      typeof password !== 'string' ||
      password.length < 6
    ) {
      res.status(400).json({ error: 'Valid email and password (min 6 chars) are required.' });
      return;
    }

    const db = loadDatabase();
    const normalizedEmail = email.trim().toLowerCase();
    if (db.users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
      res.status(409).json({ error: 'An account with that email already exists.' });
      return;
    }

    const cleanName = (typeof name === 'string' && name.trim()) || normalizedEmail.split('@')[0];
    const initials = cleanName
      .split(/\s+/)
      .slice(0, 2)
      .map((s) => s[0]?.toUpperCase() || '')
      .join('') || 'AX';

    const { hash, salt } = hashPassword(password);
    const newUser = {
      id: `usr-${Date.now()}`,
      email: normalizedEmail,
      name: cleanName,
      studioName: (typeof studioName === 'string' && studioName.trim()) || 'Alexura Studio',
      role: 'Studio Director',
      initials,
      createdAt: new Date().toISOString(),
      passwordHash: hash,
      passwordSalt: salt,
    };

    db.users.push(newUser);
    saveDatabase(db);

    const token = signSessionToken(newUser.id);
    res.status(201).json({ token, user: sanitizePublicUser(newUser) });
  });

  app.post('/api/auth/login', (req, res) => {
    const { email, password } = req.body ?? {};
    if (typeof email !== 'string' || typeof password !== 'string') {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const db = loadDatabase();
    const normalizedEmail = email.trim().toLowerCase();
    const found = db.users.find((u) => u.email.toLowerCase() === normalizedEmail);
    if (!found) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    if (!found.passwordHash || !found.passwordSalt) {
      res.status(401).json({
        error: 'Preview account uses Instant Preview Workspace sign-in, or register a password-protected account.',
      });
      return;
    }

    if (!verifyPassword(password, found.passwordHash, found.passwordSalt)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const token = signSessionToken(found.id);
    res.json({ token, user: sanitizePublicUser(found) });
  });

  app.post('/api/auth/demo', (req, res) => {
    const { email } = req.body ?? {};
    const db = loadDatabase();
    const target =
      (typeof email === 'string' &&
        db.users.find((u) => u.email.toLowerCase() === email.trim().toLowerCase() && !u.passwordHash)) ||
      db.users[0];
    const token = signSessionToken(target.id);
    res.json({ token, user: sanitizePublicUser(target) });
  });

  app.post('/api/auth/logout', (_req, res) => {
    res.json({ ok: true });
  });

  // --- Bootstrap Workspace State ---
  app.get('/api/bootstrap', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDatabase();
    const user = db.users.find((u) => u.id === req.userId) || db.users[0];
    const workspace = recomputeWorkspaceStorage(db);
    saveDatabase(db);
    res.json({
      user: sanitizePublicUser(user),
      workspace,
      projects: db.projects,
      mediaAssets: db.mediaAssets,
      audioTracks: db.audioTracks,
      videoTracks: db.videoTracks,
      projectSettings: db.projectSettings,
      renderJobs: db.renderJobs,
      aiUsage: db.aiUsage,
      notifications: db.notifications,
      preferences: db.preferences,
      timelineCues: db.timelineCues,
      copilotMessages: db.copilotMessages,
      collaborators: db.collaborators,
      auditLogs: db.auditLogs,
      hardwareKeys: db.hardwareKeys,
    });
  });

  // --- Projects CRUD ---
  app.post('/api/projects', requireAuth, (req, res) => {
    const input = req.body ?? {};
    if (!input.title || typeof input.title !== 'string') {
      res.status(400).json({ error: 'Project title is required.' });
      return;
    }

    const db = loadDatabase();
    const aspectRatio = String(input.aspectRatio || '2.39:1');
    const resolution = String(input.resolution || '3840 × 1606');
    const formatTag: StudioProject['formatTag'] =
      aspectRatio === '9:16'
        ? 'Social Vertical'
        : aspectRatio === '2.39:1'
          ? 'Anamorphic'
          : resolution.includes('4K')
            ? '4K HDR'
            : '2K DCI';

    const id = `proj-${Date.now()}`;
    const nowIso = new Date().toISOString();
    const ifaceLocale =
      input.interface_locale === 'fr' || input.interface_locale === 'zh-CN' || input.interface_locale === 'en'
        ? input.interface_locale
        : input.language === 'fr' || input.language === 'zh-CN' || input.language === 'en'
          ? input.language
          : db.preferences.language || 'en';
    const songLanguage = String(input.song_language || input.language || 'en');
    const lyricsLanguage = String(input.lyrics_language || songLanguage);
    const outputSubtitleLanguage = String(input.output_subtitle_language || ifaceLocale);

    const newProj: StudioProject = {
      id,
      guid: `NX-${Math.floor(1000 + Math.random() * 8999)}-NEW`,
      workspaceId: db.workspace.id,
      title: input.title.trim(),
      description: typeof input.description === 'string' ? input.description.trim() : '',
      slug: String(input.slug || 'untitled-master'),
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
      fps: String(input.fps || '23.976 FPS'),
      defaultExportFormat: String(input.defaultExportFormat || 'ProRes 4444 XQ • 4K HDR'),
      autosaveEnabled: true,
      autosaveIntervalSec: 60,
      bpm: Number(input.bpm) || 128,
      duration: String(input.duration || '03:48'),
      audioTrack: String(input.audioTrack || 'Master_Stem.wav'),
      audioAssetId: typeof input.audioAssetId === 'string' ? input.audioAssetId : undefined,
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
        autoTranslateSubtitles: songLanguage !== outputSubtitleLanguage && outputSubtitleLanguage !== 'none',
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

    db.audioTracks.push({
      id: `atrk-${id}`,
      projectId: id,
      name: newProj.audioTrack,
      assetId: newProj.audioAssetId,
      bpm: newProj.bpm,
      keySignature: 'F Minor',
      durationSec: 228,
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
    db.aiUsage.lastUpdated = new Date().toISOString();

    db.notifications.unshift({
      id: `notif-${Date.now()}`,
      title: `Workspace Initialized: ${newProj.title}`,
      message: `${newProj.aspectRatio} • ${newProj.fps} persisted to server repository.`,
      category: 'system',
      severity: 'success',
      read: false,
      targetScreen: 'library',
      createdAt: 'Just now',
    });

    const workspace = recomputeWorkspaceStorage(db);
    saveDatabase(db);
    res.status(201).json({ project: newProj, workspace, aiUsage: db.aiUsage });
  });

  app.patch('/api/projects/:id', requireAuth, (req, res) => {
    const db = loadDatabase();
    const idx = db.projects.findIndex((p) => p.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }

    const patch = req.body ?? {};
    const current = db.projects[idx];
    const nowIso = new Date().toISOString();
    const updated: StudioProject = {
      ...current,
      title: typeof patch.title === 'string' && patch.title.trim() ? patch.title.trim() : current.title,
      description: typeof patch.description === 'string' ? patch.description : current.description,
      aspectRatio: typeof patch.aspectRatio === 'string' ? patch.aspectRatio : current.aspectRatio,
      resolution: typeof patch.resolution === 'string' ? patch.resolution : current.resolution,
      fps: typeof patch.fps === 'string' ? patch.fps : current.fps,
      colorSpace: typeof patch.colorSpace === 'string' ? patch.colorSpace : current.colorSpace,
      language: typeof patch.language === 'string' ? patch.language : current.language,
      interface_locale:
        patch.interface_locale === 'en' || patch.interface_locale === 'fr' || patch.interface_locale === 'zh-CN'
          ? patch.interface_locale
          : current.interface_locale,
      song_language:
        typeof patch.song_language === 'string' ? patch.song_language : current.song_language,
      lyrics_language:
        typeof patch.lyrics_language === 'string' ? patch.lyrics_language : current.lyrics_language,
      output_subtitle_language:
        typeof patch.output_subtitle_language === 'string'
          ? patch.output_subtitle_language
          : current.output_subtitle_language,
      defaultExportFormat:
        typeof patch.defaultExportFormat === 'string'
          ? patch.defaultExportFormat
          : current.defaultExportFormat,
      autosaveEnabled:
        typeof patch.autosaveEnabled === 'boolean' ? patch.autosaveEnabled : current.autosaveEnabled,
      autosaveIntervalSec:
        typeof patch.autosaveIntervalSec === 'number'
          ? patch.autosaveIntervalSec
          : current.autosaveIntervalSec,
      autoArchiveDaysRemaining:
        typeof patch.autoArchiveDaysRemaining === 'number'
          ? patch.autoArchiveDaysRemaining
          : current.autoArchiveDaysRemaining,
      updatedAt: nowIso,
      updatedAtIso: nowIso,
    };

    db.projects[idx] = updated;
    saveDatabase(db);
    res.json({ project: updated });
  });

  app.post('/api/projects/:id/duplicate', requireAuth, (req, res) => {
    const db = loadDatabase();
    const source = db.projects.find((p) => p.id === req.params.id);
    if (!source) {
      res.status(404).json({ error: 'Source project not found.' });
      return;
    }
    const nowIso = new Date().toISOString();
    const copy: StudioProject = {
      ...source,
      id: `proj-${Date.now()}`,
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
    recomputeWorkspaceStorage(db);
    saveDatabase(db);
    res.status(201).json({ project: copy });
  });

  app.post('/api/projects/:id/archive', requireAuth, (req, res) => {
    const db = loadDatabase();
    const idx = db.projects.findIndex((p) => p.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }
    const reason =
      typeof req.body?.reason === 'string' && req.body.reason.trim()
        ? req.body.reason.trim()
        : 'Manual studio archive to cold vault';
    const nowIso = new Date().toISOString();
    db.projects[idx] = {
      ...db.projects[idx],
      status: 'Archived',
      archivedAt: nowIso,
      archivedAtIso: nowIso,
      archiveReason: reason,
      coldVaultTier: 'Obsidian Glacier S3-Deep',
      autoArchiveDaysRemaining: undefined,
    };
    saveDatabase(db);
    res.json({ project: db.projects[idx] });
  });

  app.post('/api/projects/:id/restore', requireAuth, (req, res) => {
    const db = loadDatabase();
    const idx = db.projects.findIndex((p) => p.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Project not found.' });
      return;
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
  });

  app.delete('/api/projects/:id', requireAuth, (req, res) => {
    const db = loadDatabase();
    db.projects = db.projects.filter((p) => p.id !== req.params.id);
    delete db.projectSettings[req.params.id];
    const workspace = recomputeWorkspaceStorage(db);
    saveDatabase(db);
    res.json({ ok: true, workspace });
  });

  app.post('/api/projects/batch', requireAuth, (req, res) => {
    const { action, ids } = req.body ?? {};
    if (!Array.isArray(ids) || (action !== 'archive' && action !== 'delete')) {
      res.status(400).json({ error: 'Invalid batch operation.' });
      return;
    }
    const db = loadDatabase();
    if (action === 'archive') {
      db.projects = db.projects.map((p) =>
        ids.includes(p.id)
          ? {
              ...p,
              status: 'Archived',
              archivedAt: 'Just now',
              archiveReason: 'Batch vault compression action',
              coldVaultTier: 'Obsidian Glacier S3-Deep',
              autoArchiveDaysRemaining: undefined,
            }
          : p
      );
    } else {
      db.projects = db.projects.filter((p) => !ids.includes(p.id));
    }
    const workspace = recomputeWorkspaceStorage(db);
    saveDatabase(db);
    res.json({ projects: db.projects, workspace });
  });

  // --- Media Upload, Replace, Stream & Delete ---
  app.post(
    '/api/media/upload',
    requireAuth,
    express.raw({ type: '*/*', limit: `${MAX_UPLOAD_BYTES}` }),
    (req, res) => {
      const rawNameHeader = req.headers['x-file-name'];
      const projectIdHeader = req.headers['x-project-id'];
      const decodedName =
        typeof rawNameHeader === 'string'
          ? decodeURIComponent(rawNameHeader)
          : `upload-${Date.now()}.bin`;
      const safeOriginalName = path.basename(decodedName).replace(/[^\w.\-() ]+/g, '_');
      const ext = getSafeExt(safeOriginalName);
      const spec = ALLOWED_MEDIA_EXTENSIONS[ext];

      if (!spec) {
        res.status(400).json({
          error: `Unsupported file format (.${ext || 'unknown'}). Allowed: ${Object.keys(ALLOWED_MEDIA_EXTENSIONS).join(', ')}`,
        });
        return;
      }

      const buffer = Buffer.isBuffer(req.body) ? req.body : Buffer.from([]);
      if (buffer.length === 0) {
        res.status(400).json({ error: 'Uploaded file is empty.' });
        return;
      }
      if (buffer.length > MAX_UPLOAD_BYTES) {
        res.status(413).json({ error: 'File exceeds 50 MB server limit.' });
        return;
      }

      const assetId = `asset-${Date.now()}-${crypto.randomBytes(12).toString('hex')}`;
      const storedFileName = `${assetId}.${ext}`;
      const safePath = resolveSafeMediaPath(storedFileName);
      if (!safePath) {
        res.status(400).json({ error: 'Invalid media target path.' });
        return;
      }

      fs.writeFileSync(safePath, buffer);
      const md5 = crypto.createHash('md5').update(buffer).digest('hex');

      const db = loadDatabase();
      const storageUrl = `/api/media/${assetId}/file`;
      const sizeMb = Math.max(0.01, buffer.length / (1024 * 1024));
      const newAsset: MediaAsset = {
        id: assetId,
        projectId: typeof projectIdHeader === 'string' ? projectIdHeader : undefined,
        name: safeOriginalName,
        category: spec.category,
        codec: spec.codec,
        durationOrRes:
          spec.category === 'Audio Stems'
            ? 'Master Stem (Verified)'
            : spec.category === 'Image Keyframes'
              ? 'High-Res Still'
              : 'Conformed Source',
        sampleRateOrBitdepth:
          spec.category === 'Audio Stems' ? '96 kHz • Verified PCM' : 'ACEScct 16-bit',
        sizeLabel: `${sizeMb.toFixed(2)} MB`,
        fileSizeBytes: buffer.length,
        mimeType: spec.mime,
        storageUrl,
        status: 'Synced',
        thumbnail: spec.category === 'Image Keyframes' ? storageUrl : undefined,
        waveform:
          spec.category === 'Audio Stems'
            ? [28, 56, 82, 64, 91, 74, 48, 84, 95, 68, 52, 78, 88, 60, 44, 72]
            : undefined,
        md5,
        bpm: spec.category === 'Audio Stems' ? 128 : undefined,
        lufs: spec.category === 'Audio Stems' ? '-11.8 LUFS' : undefined,
        createdAt: 'Just now',
      };

      db.mediaFileMap[assetId] = { fileName: storedFileName, mimeType: spec.mime };
      db.mediaAssets.unshift(newAsset);
      const workspace = recomputeWorkspaceStorage(db);
      saveDatabase(db);

      res.status(201).json({ asset: newAsset, workspace });
    }
  );

  app.post(
    '/api/media/:id/replace',
    requireAuth,
    express.raw({ type: '*/*', limit: `${MAX_UPLOAD_BYTES}` }),
    (req, res) => {
      const db = loadDatabase();
      const idx = db.mediaAssets.findIndex((a) => a.id === req.params.id);
      if (idx === -1) {
        res.status(404).json({ error: 'Media asset not found.' });
        return;
      }

      const rawNameHeader = req.headers['x-file-name'];
      const decodedName =
        typeof rawNameHeader === 'string'
          ? decodeURIComponent(rawNameHeader)
          : db.mediaAssets[idx].name;
      const safeOriginalName = path.basename(decodedName).replace(/[^\w.\-() ]+/g, '_');
      const ext = getSafeExt(safeOriginalName);
      const spec = ALLOWED_MEDIA_EXTENSIONS[ext];
      if (!spec) {
        res.status(400).json({ error: `Unsupported replacement format (.${ext}).` });
        return;
      }

      const buffer = Buffer.isBuffer(req.body) ? req.body : Buffer.from([]);
      if (buffer.length === 0) {
        res.status(400).json({ error: 'Replacement file is empty.' });
        return;
      }

      // Clean old stored binary if any
      const prevFile = db.mediaFileMap[req.params.id];
      if (prevFile) {
        const prevPath = resolveSafeMediaPath(prevFile.fileName);
        if (prevPath && fs.existsSync(prevPath)) {
          fs.unlinkSync(prevPath);
        }
      }

      const storedFileName = `${req.params.id}-v${Date.now()}.${ext}`;
      const safePath = resolveSafeMediaPath(storedFileName);
      if (!safePath) {
        res.status(400).json({ error: 'Invalid storage path.' });
        return;
      }

      fs.writeFileSync(safePath, buffer);
      const md5 = crypto.createHash('md5').update(buffer).digest('hex');
      const storageUrl = `/api/media/${req.params.id}/file?v=${Date.now()}`;
      const sizeMb = Math.max(0.01, buffer.length / (1024 * 1024));

      const updated: MediaAsset = {
        ...db.mediaAssets[idx],
        name: safeOriginalName,
        category: spec.category,
        codec: spec.codec,
        sizeLabel: `${sizeMb.toFixed(2)} MB`,
        fileSizeBytes: buffer.length,
        mimeType: spec.mime,
        storageUrl,
        thumbnail: spec.category === 'Image Keyframes' ? storageUrl : db.mediaAssets[idx].thumbnail,
        status: 'Synced',
        errorNote: undefined,
        md5,
        createdAt: 'Replaced just now',
      };

      db.mediaFileMap[req.params.id] = { fileName: storedFileName, mimeType: spec.mime };
      db.mediaAssets[idx] = updated;
      const workspace = recomputeWorkspaceStorage(db);
      saveDatabase(db);

      res.json({ asset: updated, workspace });
    }
  );

  app.get('/api/media/:id/file', requireAuth, (req, res) => {
    const db = loadDatabase();
    const mapping = db.mediaFileMap[req.params.id];
    if (!mapping) {
      res.status(404).json({ error: 'Media binary file not found.' });
      return;
    }
    const safePath = resolveSafeMediaPath(mapping.fileName);
    if (!safePath || !fs.existsSync(safePath)) {
      res.status(404).json({ error: 'Media binary file missing on disk.' });
      return;
    }
    res.setHeader('Content-Type', mapping.mimeType);
    res.setHeader('Cache-Control', 'private, max-age=3600');
    res.sendFile(safePath);
  });

  app.patch('/api/media/:id', requireAuth, (req, res) => {
    const db = loadDatabase();
    const idx = db.mediaAssets.findIndex((a) => a.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Asset not found.' });
      return;
    }
    const patch = req.body ?? {};
    db.mediaAssets[idx] = {
      ...db.mediaAssets[idx],
      status: patch.status || db.mediaAssets[idx].status,
      errorNote: patch.errorNote === null ? undefined : (patch.errorNote ?? db.mediaAssets[idx].errorNote),
      durationOrRes: patch.durationOrRes || db.mediaAssets[idx].durationOrRes,
    };
    saveDatabase(db);
    res.json({ asset: db.mediaAssets[idx] });
  });

  app.delete('/api/media/:id', requireAuth, (req, res) => {
    const db = loadDatabase();
    const mapping = db.mediaFileMap[req.params.id];
    if (mapping) {
      const safePath = resolveSafeMediaPath(mapping.fileName);
      if (safePath && fs.existsSync(safePath)) {
        fs.unlinkSync(safePath);
      }
      delete db.mediaFileMap[req.params.id];
    }
    db.mediaAssets = db.mediaAssets.filter((a) => a.id !== req.params.id);
    const workspace = recomputeWorkspaceStorage(db);
    saveDatabase(db);
    res.json({ ok: true, workspace });
  });

  // --- Settings & Preferences ---
  app.put('/api/settings/:projectId', requireAuth, (req, res) => {
    const db = loadDatabase();
    const incoming = req.body as ProjectSettings;
    const projectId = req.params.projectId;
    const nowIso = new Date().toISOString();
    const ifaceLocale = incoming.interface_locale || incoming.language || db.projectSettings[projectId]?.interface_locale || 'en';
    const merged: ProjectSettings = {
      ...db.projectSettings[projectId],
      ...incoming,
      language: ifaceLocale,
      interface_locale: ifaceLocale,
      projectId,
    };
    db.projectSettings[projectId] = merged;

    // Sync matching top-level fields on StudioProject
    const projIdx = db.projects.findIndex((p) => p.id === projectId);
    if (projIdx !== -1) {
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
    }

    saveDatabase(db);
    res.json({ settings: merged });
  });

  app.put('/api/preferences', requireAuth, (req, res) => {
    const db = loadDatabase();
    db.preferences = {
      ...db.preferences,
      ...(req.body ?? {}),
    };
    saveDatabase(db);
    res.json({ preferences: db.preferences });
  });

  // --- Render Jobs ---
  app.post('/api/render-jobs', requireAuth, (req, res) => {
    const { projectId, projectTitle, sequence, codec } = req.body ?? {};
    const db = loadDatabase();
    const job: RenderJob = {
      id: `job-${Date.now()}`,
      projectId,
      projectTitle: String(projectTitle || 'Master Sequence'),
      sequence: String(sequence || 'Master Timeline Pass'),
      codec: String(codec || 'ProRes 4444 XQ • 4K'),
      progress: 12,
      status: 'Rendering',
      eta: '02m 15s',
      fpsSpeed: '19.8 fps (Metal 3)',
      createdAt: 'Just now',
    };
    db.renderJobs.unshift(job);
    db.aiUsage.creditsRemaining = Math.max(0, db.aiUsage.creditsRemaining - 30);
    db.aiUsage.creditsUsedMonthly += 30;
    db.aiUsage.renderPasses += 1;
    db.aiUsage.lastUpdated = new Date().toISOString();
    const workspace = recomputeWorkspaceStorage(db);
    saveDatabase(db);
    res.status(201).json({ job, workspace, aiUsage: db.aiUsage });
  });

  app.patch('/api/render-jobs/:id', requireAuth, (req, res) => {
    const db = loadDatabase();
    const idx = db.renderJobs.findIndex((j) => j.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Render job not found.' });
      return;
    }
    db.renderJobs[idx] = { ...db.renderJobs[idx], ...(req.body ?? {}) };
    saveDatabase(db);
    res.json({ job: db.renderJobs[idx] });
  });

  // --- Notifications ---
  app.post('/api/notifications', requireAuth, (req, res) => {
    const db = loadDatabase();
    const { title, message, category, severity, targetScreen } = req.body ?? {};
    const notif: Notification = {
      id: `notif-${Date.now()}`,
      title: String(title || 'Studio Notification'),
      message: String(message || ''),
      category: category || 'system',
      severity: severity || 'info',
      read: false,
      targetScreen,
      createdAt: 'Just now',
    };
    db.notifications.unshift(notif);
    saveDatabase(db);
    res.status(201).json({ notification: notif });
  });

  app.patch('/api/notifications/:id', requireAuth, (req, res) => {
    const db = loadDatabase();
    const idx = db.notifications.findIndex((n) => n.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Notification not found.' });
      return;
    }
    db.notifications[idx].read = Boolean(req.body?.read ?? true);
    saveDatabase(db);
    res.json({ notification: db.notifications[idx] });
  });

  app.post('/api/notifications/read-all', requireAuth, (_req, res) => {
    const db = loadDatabase();
    db.notifications = db.notifications.map((n) => ({ ...n, read: true }));
    saveDatabase(db);
    res.json({ notifications: db.notifications });
  });

  app.delete('/api/notifications/:id', requireAuth, (req, res) => {
    const db = loadDatabase();
    db.notifications = db.notifications.filter((n) => n.id !== req.params.id);
    saveDatabase(db);
    res.json({ ok: true });
  });

  // --- Credits, Timeline Cues, Copilot Persistence, Governance ---
  app.post('/api/workspace/credits', requireAuth, (req, res) => {
    const amount = Number(req.body?.amount || 0);
    if (amount <= 0 || amount > 50000) {
      res.status(400).json({ error: 'Invalid credit top-up amount.' });
      return;
    }
    const db = loadDatabase();
    db.aiUsage.creditsRemaining += amount;
    db.aiUsage.lastUpdated = new Date().toISOString();
    const workspace = recomputeWorkspaceStorage(db);
    saveDatabase(db);
    res.json({ workspace, aiUsage: db.aiUsage });
  });

  app.post('/api/timeline/cues', requireAuth, (req, res) => {
    const db = loadDatabase();
    const cue = { ...req.body, id: `cue-${Date.now()}` };
    db.timelineCues.push(cue);
    saveDatabase(db);
    res.status(201).json({ cue });
  });

  app.put('/api/copilot/messages', requireAuth, (req, res) => {
    const db = loadDatabase();
    if (Array.isArray(req.body?.messages)) {
      db.copilotMessages = req.body.messages.slice(-50);
      saveDatabase(db);
    }
    res.json({ ok: true });
  });

  app.post('/api/governance/audit', requireAuth, (req, res) => {
    const db = loadDatabase();
    const entry = { ...req.body, id: `aud-${Date.now()}` };
    db.auditLogs.unshift(entry);
    saveDatabase(db);
    res.status(201).json({ entry });
  });

  app.patch('/api/governance/collaborators/:id', requireAuth, (req, res) => {
    const db = loadDatabase();
    const idx = db.collaborators.findIndex((c) => c.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Collaborator not found.' });
      return;
    }
    db.collaborators[idx] = { ...db.collaborators[idx], ...(req.body ?? {}) };
    saveDatabase(db);
    res.json({ collaborator: db.collaborators[idx] });
  });

  app.post('/api/governance/hardware-keys', requireAuth, (req, res) => {
    const db = loadDatabase();
    const device = { ...req.body, id: `hk-${Date.now()}`, registeredAt: 'Just now' };
    db.hardwareKeys.push(device);
    saveDatabase(db);
    res.status(201).json({ device });
  });

  // --- AI Copilot (Gemini 4 Hydrogen) ---
  app.post('/api/copilot/chat', requireAuth, async (req, res) => {
    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        res.status(500).json({
          error: 'GEMINI_API_KEY is not configured in the server environment.',
        });
        return;
      }

      const {
        prompt,
        projectTitle,
        playheadTimecode,
        bpm,
        colorSpace,
        history,
      } = req.body ?? {};

      if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
        res.status(400).json({ error: 'A directorial prompt is required.' });
        return;
      }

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
        res.status(502).json({ error: 'Empty response returned from Gemini API.' });
        return;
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
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Failed to generate AI Copilot response.';
      res.status(500).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Alexura Motion Studio server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
