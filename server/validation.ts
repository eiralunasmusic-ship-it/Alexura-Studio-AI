import { z } from 'zod';

export const MAX_UPLOAD_BYTES = 50 * 1024 * 1024; // 50 MB

export const InterfaceLocaleSchema = z.enum(['fr', 'en', 'zh-CN']);

export const RegisterSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(6).max(128),
  name: z.string().trim().min(1).max(120).optional(),
  studioName: z.string().trim().min(1).max(120).optional(),
});

export const LoginSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(128),
});

export const CreateProjectSchema = z.object({
  title: z.string().trim().min(1).max(120),
  description: z.string().trim().max(2000).optional(),
  slug: z.string().trim().min(1).max(140).optional(),
  workspaceId: z.string().trim().min(1).max(128).optional(),
  language: z.string().trim().max(32).optional(),
  interface_locale: InterfaceLocaleSchema.optional(),
  song_language: z.string().trim().min(1).max(32).optional(),
  lyrics_language: z.string().trim().min(1).max(32).optional(),
  output_subtitle_language: z.string().trim().min(1).max(32).optional(),
  seed: z.number().int().min(0).max(999999999).optional(),
  audioTrack: z.string().trim().max(255).optional(),
  audioAssetId: z.string().trim().max(128).optional(),
  bpm: z.number().min(20).max(320).optional(),
  duration: z.string().trim().max(32).optional(),
  paradigm: z
    .enum(['Music Video', 'Narrative Short', 'Audio Visualizer', 'Live Concert Visuals'])
    .optional(),
  aspectRatio: z.string().trim().max(32).optional(),
  resolution: z.string().trim().max(64).optional(),
  fps: z.string().trim().max(32).optional(),
  defaultExportFormat: z.string().trim().max(120).optional(),
});

export const UpdateProjectSchema = z
  .object({
    title: z.string().trim().min(1).max(120).optional(),
    description: z.string().trim().max(2000).optional(),
    aspectRatio: z.string().trim().max(32).optional(),
    resolution: z.string().trim().max(64).optional(),
    fps: z.string().trim().max(32).optional(),
    colorSpace: z.string().trim().max(64).optional(),
    language: z.string().trim().max(32).optional(),
    interface_locale: InterfaceLocaleSchema.optional(),
    song_language: z.string().trim().max(32).optional(),
    lyrics_language: z.string().trim().max(32).optional(),
    output_subtitle_language: z.string().trim().max(32).optional(),
    defaultExportFormat: z.string().trim().max(120).optional(),
    autosaveEnabled: z.boolean().optional(),
    autosaveIntervalSec: z.number().int().min(10).max(3600).optional(),
    autoArchiveDaysRemaining: z.number().int().min(1).max(365).optional(),
  })
  .strict();

export const ProjectListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: z.enum(['Active', 'Rendering', 'Completed', 'Archived']).optional(),
  search: z.string().trim().max(120).optional(),
  workspaceId: z.string().trim().max(128).optional(),
});

export const MediaListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const RequestMediaUploadUrlSchema = z.object({
  filename: z.string().trim().min(1).max(255),
  mimeType: z.string().trim().min(1).max(128).optional(),
  sizeBytes: z.number().int().positive(),
});

export const CompleteMediaUploadSchema = z.object({
  uploadId: z.string().trim().min(1).max(128),
  durationOrRes: z.string().trim().max(120).optional(),
  bpm: z.number().min(20).max(320).optional(),
  lufs: z.string().trim().max(40).optional(),
});

export const PreferencesPatchSchema = z
  .object({
    language: InterfaceLocaleSchema.optional(),
    gpuAcceleration: z.boolean().optional(),
    proxyResolution: z.string().trim().min(1).max(80).optional(),
    audioBuffer: z.string().trim().min(1).max(80).optional(),
    timecodeFormat: z.string().trim().min(1).max(80).optional(),
    autosaveDefault: z.boolean().optional(),
  })
  .strict();

export const BatchProjectsSchema = z.object({
  action: z.enum(['archive', 'delete']),
  ids: z.array(z.string().trim().min(1).max(128)).min(1).max(100),
});

export const ArchiveProjectSchema = z.object({
  reason: z.string().trim().max(300).optional(),
});
