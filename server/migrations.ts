import { INITIAL_SUBTITLE_CUES } from '../src/data/studioMockData';
import type { StudioDatabase } from './store';

export interface SchemaMigrationRecord {
  version: number;
  id: string;
  description: string;
  appliedAt: string;
}

interface MigrationStep {
  version: number;
  id: string;
  description: string;
  up: (db: StudioDatabase) => void;
}

const MIGRATIONS: MigrationStep[] = [
  {
    version: 1,
    id: '001_initial_multilingual_settings',
    description: 'Normalize interface_locale, song_language, lyrics_language, and subtitle settings.',
    up: (db) => {
      const fallbackLocale = db.preferences?.language || 'en';
      db.projects = (db.projects || []).map((p) => {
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

      for (const proj of db.projects) {
        const existing = db.projectSettings?.[proj.id];
        if (existing) {
          const iface =
            existing.interface_locale || existing.language || proj.interface_locale || 'en';
          db.projectSettings[proj.id] = {
            ...existing,
            language: existing.language || iface,
            interface_locale: iface,
            song_language: existing.song_language || proj.song_language || 'en',
            lyrics_language: existing.lyrics_language || proj.lyrics_language || 'en',
            output_subtitle_language:
              existing.output_subtitle_language || proj.output_subtitle_language || iface,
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
    },
  },
  {
    version: 2,
    id: '002_normalized_entities_and_rbac',
    description:
      'Backfill workspaces, workspaceMembers, per-user preferences, ownership IDs, and pendingUploads.',
    up: (db) => {
      const defaultOwnerId = db.workspace?.ownerId || db.users?.[0]?.id || 'usr-elena-01';
      const defaultWsId = db.workspace?.id || 'ws-rostova-01';
      const nowIso = new Date().toISOString();

      if (!Array.isArray(db.workspaces) || db.workspaces.length === 0) {
        db.workspaces = db.workspace ? [{ ...db.workspace, createdAt: db.workspace.createdAt || nowIso }] : [];
      }

      if (!Array.isArray(db.workspaceMembers)) {
        db.workspaceMembers = [];
      }

      for (const ws of db.workspaces) {
        const exists = db.workspaceMembers.some(
          (m) => m.workspaceId === ws.id && m.userId === ws.ownerId
        );
        if (!exists) {
          db.workspaceMembers.push({
            id: `wsm-${ws.id}-${ws.ownerId}`,
            workspaceId: ws.id,
            userId: ws.ownerId,
            role: 'owner',
            createdAt: nowIso,
          });
        }
      }

      db.projects = (db.projects || []).map((p) => ({
        ...p,
        ownerId: p.ownerId || defaultOwnerId,
        workspaceId: p.workspaceId || defaultWsId,
      }));

      const fallbackProjectId = db.projects[0]?.id || 'proj-neon-horizon';
      db.mediaAssets = (db.mediaAssets || []).map((asset) => {
        const linkedProject = db.projects.find((p) => p.id === asset.projectId);
        return {
          ...asset,
          projectId: asset.projectId || fallbackProjectId,
          ownerId: asset.ownerId || linkedProject?.ownerId || defaultOwnerId,
          workspaceId: asset.workspaceId || linkedProject?.workspaceId || defaultWsId,
        };
      });

      db.renderJobs = (db.renderJobs || []).map((job) => {
        const linkedProject = db.projects.find((p) => p.id === job.projectId);
        return {
          ...job,
          projectId: job.projectId || fallbackProjectId,
          ownerId: job.ownerId || linkedProject?.ownerId || defaultOwnerId,
          workspaceId: job.workspaceId || linkedProject?.workspaceId || defaultWsId,
        };
      });

      db.notifications = (db.notifications || []).map((notif) => ({
        ...notif,
        userId: notif.userId || defaultOwnerId,
      }));

      if (!db.userPreferences || typeof db.userPreferences !== 'object') {
        db.userPreferences = {};
      }
      if (!db.userPreferences[defaultOwnerId]) {
        db.userPreferences[defaultOwnerId] = {
          userId: defaultOwnerId,
          language: db.preferences?.language || 'en',
          gpuAcceleration: db.preferences?.gpuAcceleration ?? true,
          proxyResolution: db.preferences?.proxyResolution || 'Half (1920 × 803)',
          audioBuffer: db.preferences?.audioBuffer || '256 Samples (Low Latency)',
          timecodeFormat: db.preferences?.timecodeFormat || 'SMPTE Non-Drop (23.976)',
          autosaveDefault: db.preferences?.autosaveDefault ?? true,
          updatedAt: nowIso,
        };
      }

      if (!db.pendingUploads || typeof db.pendingUploads !== 'object') {
        db.pendingUploads = {};
      }
    },
  },
  {
    version: 3,
    id: '003_project_subtitles_store',
    description: 'Backfill multilingual projectSubtitles track map.',
    up: (db) => {
      if (!db.projectSubtitles || typeof db.projectSubtitles !== 'object') {
        db.projectSubtitles = { ...INITIAL_SUBTITLE_CUES };
      }
    },
  },
];

export function runDatabaseMigrations(db: StudioDatabase): {
  db: StudioDatabase;
  changed: boolean;
} {
  if (!Array.isArray(db.schemaMigrations)) {
    db.schemaMigrations = [];
  }
  const appliedVersions = new Set(db.schemaMigrations.map((m) => m.version));
  let changed = false;

  for (const step of MIGRATIONS) {
    if (!appliedVersions.has(step.version)) {
      step.up(db);
      db.schemaMigrations.push({
        version: step.version,
        id: step.id,
        description: step.description,
        appliedAt: new Date().toISOString(),
      });
      changed = true;
    }
  }

  return { db, changed };
}
