import type { MediaAsset, ProjectSettings, RenderJob, StudioProject, SupportedLanguage } from './studio';

export type InterfaceLocale = 'fr' | 'en' | 'zh-CN';

export type CanonicalProjectStatus =
  | 'draft'
  | 'uploading'
  | 'ready'
  | 'processing'
  | 'completed'
  | 'failed'
  | 'archived';

export interface CanonicalProjectSettings {
  interfaceLocale: InterfaceLocale;
  songLanguage: string | null;
  lyricsLanguage: string | null;
  outputSubtitleLanguage: string | null;
  aspectRatio: '16:9' | '9:16' | '1:1';
  resolution: '1080p' | '4K';
  frameRate: 24 | 25 | 30 | 50 | 60;
  exportFormat: 'mp4';
}

export interface CanonicalProject {
  id: string;
  ownerId: string;
  workspaceId: string;
  title: string;
  description: string;
  status: CanonicalProjectStatus;
  coverAssetId: string | null;
  settings: CanonicalProjectSettings;
  createdAt: string;
  updatedAt: string;
  archivedAt: string | null;
}

export interface CanonicalMediaAsset {
  id: string;
  projectId: string;
  filename: string;
  mediaType: 'audio' | 'video' | 'image';
  mimeType: string;
  sizeBytes: number;
  durationSeconds: number | null;
  storageKey: string;
  uploadStatus: 'pending' | 'uploading' | 'uploaded' | 'failed';
  createdAt: string;
}

export interface CanonicalRenderJob {
  id: string;
  projectId: string;
  jobType: string;
  status: 'queued' | 'running' | 'completed' | 'failed' | 'cancelled';
  progress: number;
  errorMessage: string | null;
  createdAt: string;
  completedAt: string | null;
}

export function normalizeInterfaceLocale(value?: string | null): InterfaceLocale {
  if (!value) return 'en';
  const lower = value.toLowerCase();
  if (lower.startsWith('fr')) return 'fr';
  if (lower.startsWith('zh')) return 'zh-CN';
  return 'en';
}

export function mapProjectStatusToCanonical(
  status: StudioProject['status'],
  hasAudioTrack = true
): CanonicalProjectStatus {
  switch (status) {
    case 'Rendering':
      return 'processing';
    case 'Completed':
      return 'completed';
    case 'Archived':
      return 'archived';
    case 'Active':
    default:
      return hasAudioTrack ? 'ready' : 'draft';
  }
}

export function mapCanonicalStatusToLegacy(
  status: CanonicalProjectStatus
): StudioProject['status'] {
  switch (status) {
    case 'processing':
    case 'uploading':
      return 'Rendering';
    case 'completed':
      return 'Completed';
    case 'archived':
      return 'Archived';
    case 'draft':
    case 'ready':
    case 'failed':
    default:
      return 'Active';
  }
}

export function normalizeCanonicalAspectRatio(
  ratio?: string | null
): CanonicalProjectSettings['aspectRatio'] {
  if (ratio === '9:16') return '9:16';
  if (ratio === '1:1') return '1:1';
  return '16:9';
}

export function normalizeCanonicalResolution(
  resolution?: string | null
): CanonicalProjectSettings['resolution'] {
  if (!resolution) return '4K';
  const lower = resolution.toLowerCase();
  if (
    lower.includes('1080p') ||
    lower.includes('1920') ||
    lower.includes('2048') ||
    lower.includes('1080')
  ) {
    return '1080p';
  }
  return '4K';
}

export function normalizeCanonicalFrameRate(
  fps?: string | number | null
): CanonicalProjectSettings['frameRate'] {
  const numeric =
    typeof fps === 'number' ? fps : Number.parseFloat(String(fps || '24'));
  if (Number.isNaN(numeric)) return 24;
  if (numeric >= 55) return 60;
  if (numeric >= 45) return 50;
  if (numeric >= 28) return 30;
  if (Math.round(numeric) === 25) return 25;
  return 24;
}

export function toCanonicalProjectSettings(
  settings: Partial<ProjectSettings> | undefined,
  fallbackLocale: SupportedLanguage = 'en'
): CanonicalProjectSettings {
  return {
    interfaceLocale: normalizeInterfaceLocale(
      settings?.interface_locale || settings?.language || fallbackLocale
    ),
    songLanguage: settings?.song_language ?? null,
    lyricsLanguage: settings?.lyrics_language ?? null,
    outputSubtitleLanguage: settings?.output_subtitle_language ?? null,
    aspectRatio: normalizeCanonicalAspectRatio(settings?.aspectRatio),
    resolution: normalizeCanonicalResolution(settings?.resolution),
    frameRate: normalizeCanonicalFrameRate(settings?.fps),
    exportFormat: 'mp4',
  };
}

export function toCanonicalProject(
  project: StudioProject,
  settings?: ProjectSettings,
  ownerId = 'usr-elena-01',
  workspaceId = 'ws-rostova-01',
  coverAssetId: string | null = null
): CanonicalProject {
  const nowIso = new Date().toISOString();
  const effectiveSettings = toCanonicalProjectSettings(
    settings || {
      language: normalizeInterfaceLocale(project.interface_locale || project.language),
      interface_locale: normalizeInterfaceLocale(project.interface_locale || project.language),
      song_language: project.song_language,
      lyrics_language: project.lyrics_language,
      output_subtitle_language: project.output_subtitle_language,
      aspectRatio: project.aspectRatio,
      resolution: project.resolution,
      fps: project.fps,
    },
    normalizeInterfaceLocale(project.interface_locale || project.language)
  );

  return {
    id: project.id,
    ownerId,
    workspaceId: project.workspaceId || workspaceId,
    title: project.title,
    description:
      project.description ||
      `${project.paradigm} • ${project.colorSpace} • ${project.bpm} BPM`,
    status: mapProjectStatusToCanonical(project.status, Boolean(project.audioTrack)),
    coverAssetId: coverAssetId || project.audioAssetId || null,
    settings: effectiveSettings,
    createdAt: project.updatedAtIso || nowIso,
    updatedAt: project.updatedAtIso || nowIso,
    archivedAt: project.status === 'Archived' ? project.archivedAtIso || project.archivedAt || nowIso : null,
  };
}

export function fromCanonicalSettingsPatch(
  patch: Partial<CanonicalProjectSettings>
): Partial<ProjectSettings> {
  const out: Partial<ProjectSettings> = {};
  if (patch.interfaceLocale) {
    out.interface_locale = patch.interfaceLocale;
    out.language = patch.interfaceLocale;
  }
  if (patch.songLanguage !== undefined) {
    out.song_language = patch.songLanguage || 'en';
  }
  if (patch.lyricsLanguage !== undefined) {
    out.lyrics_language = patch.lyricsLanguage || 'en';
  }
  if (patch.outputSubtitleLanguage !== undefined) {
    out.output_subtitle_language = patch.outputSubtitleLanguage || 'none';
  }
  if (patch.aspectRatio) {
    out.aspectRatio = patch.aspectRatio;
  }
  if (patch.resolution) {
    out.resolution =
      patch.resolution === '1080p'
        ? patch.aspectRatio === '9:16'
          ? '1080 × 1920'
          : patch.aspectRatio === '1:1'
            ? '1080 × 1080'
            : '1920 × 1080'
        : patch.aspectRatio === '9:16'
          ? '2160 × 3840'
          : patch.aspectRatio === '1:1'
            ? '2160 × 2160'
            : '3840 × 2160';
  }
  if (patch.frameRate) {
    out.fps = `${patch.frameRate}.000 FPS`;
  }
  if (patch.exportFormat === 'mp4') {
    out.defaultExportFormat = 'Social 9:16 MP4 + Loudness Norm (-14 LUFS)';
  }
  return out;
}

export function toCanonicalMediaAsset(
  asset: MediaAsset,
  fallbackProjectId = 'proj-neon-horizon'
): CanonicalMediaAsset {
  const mediaType: CanonicalMediaAsset['mediaType'] =
    asset.category === 'Audio Stems'
      ? 'audio'
      : asset.category === 'Image Keyframes'
        ? 'image'
        : 'video';

  const uploadStatus: CanonicalMediaAsset['uploadStatus'] =
    asset.status === 'Synced'
      ? 'uploaded'
      : asset.status === 'Transcoding'
        ? 'uploading'
        : asset.status === 'Error'
          ? 'failed'
          : 'pending';

  const parsedDuration = (() => {
    const match = /(\d+):(\d{2})/.exec(asset.durationOrRes || '');
    if (!match) return null;
    return Number(match[1]) * 60 + Number(match[2]);
  })();

  return {
    id: asset.id,
    projectId: asset.projectId || fallbackProjectId,
    filename: asset.name,
    mediaType,
    mimeType:
      asset.mimeType ||
      (mediaType === 'audio'
        ? 'audio/wav'
        : mediaType === 'image'
          ? 'image/png'
          : 'video/mp4'),
    sizeBytes: asset.fileSizeBytes ?? 0,
    durationSeconds: parsedDuration,
    storageKey: asset.storageUrl || `/api/media/${asset.id}/file`,
    uploadStatus,
    createdAt: asset.createdAt,
  };
}

export function toCanonicalRenderJob(
  job: RenderJob,
  fallbackProjectId = 'proj-neon-horizon'
): CanonicalRenderJob {
  const status: CanonicalRenderJob['status'] =
    job.status === 'Rendering'
      ? 'running'
      : job.status === 'Queued'
        ? 'queued'
        : job.status === 'Paused'
          ? 'cancelled'
          : 'completed';

  const nowIso = new Date().toISOString();
  return {
    id: job.id,
    projectId: job.projectId || fallbackProjectId,
    jobType: `${job.sequence} (${job.codec})`,
    status,
    progress: job.progress,
    errorMessage: null,
    createdAt: job.createdAt || nowIso,
    completedAt: status === 'completed' ? nowIso : null,
  };
}
