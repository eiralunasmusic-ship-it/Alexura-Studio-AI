import { z } from 'zod';

export const MAX_UPLOAD_BYTES = 250 * 1024 * 1024; // 250 MB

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

export const InitChunkedUploadSchema = z.object({
  filename: z.string().trim().min(1).max(255),
  mimeType: z.string().trim().min(1).max(128).optional(),
  sizeBytes: z.number().int().positive(),
  totalChunks: z.number().int().min(1).max(2000),
  projectId: z.string().trim().min(1).max(128).optional(),
  replaceAssetId: z.string().trim().min(1).max(128).optional(),
  durationOrRes: z.string().trim().max(120).optional(),
});

export const CompleteChunkedUploadSchema = z.object({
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

export const MediaPatchSchema = z
  .object({
    status: z.enum(['Synced', 'Transcoding', 'Warning', 'Error']).optional(),
    errorNote: z.string().trim().max(300).nullable().optional(),
    durationOrRes: z.string().trim().min(1).max(120).optional(),
    tags: z.array(z.string().trim().min(1).max(40)).max(12).optional(),
    colorSpace: z.string().trim().min(1).max(80).optional(),
    lutProfile: z.string().trim().min(1).max(120).optional(),
  })
  .strict();

export const AnalyzeMediaAssetSchema = z.object({
  force: z.boolean().optional(),
  locale: InterfaceLocaleSchema.optional(),
});

export const BatchTranscodeMediaSchema = z.object({
  assetIds: z.array(z.string().trim().min(1).max(128)).min(1).max(50),
  lutProfile: z
    .string()
    .trim()
    .min(2)
    .max(120)
    .refine(
      (val) => /^[a-zA-Z0-9._\-\s/]+$/.test(val),
      'LUT profile contains unsupported characters.'
    ),
  targetCodec: z.string().trim().min(2).max(120).optional(),
  targetColorSpace: z.string().trim().min(2).max(80).optional(),
  projectId: z.string().trim().min(1).max(128).optional(),
});

export const ProjectSettingsPutSchema = z.object({
  language: InterfaceLocaleSchema.optional(),
  interface_locale: InterfaceLocaleSchema.optional(),
  song_language: z.string().trim().min(1).max(32).optional(),
  lyrics_language: z.string().trim().min(1).max(32).optional(),
  output_subtitle_language: z.string().trim().min(1).max(32).optional(),
  multilingualPipeline: z
    .object({
      autoTranscribe: z.boolean(),
      autoTranslateSubtitles: z.boolean(),
      preserveOriginalLyrics: z.boolean(),
    })
    .optional(),
  resolution: z.string().trim().min(1).max(64).optional(),
  aspectRatio: z.string().trim().min(1).max(32).optional(),
  fps: z.string().trim().min(1).max(32).optional(),
  colorSpace: z.string().trim().min(1).max(64).optional(),
  viewingLut: z.string().trim().min(1).max(120).optional(),
  defaultExportFormat: z.string().trim().min(1).max(120).optional(),
  autosaveEnabled: z.boolean().optional(),
  autosaveIntervalSec: z.number().int().min(10).max(3600).optional(),
  autoArchiveDays: z.number().int().min(1).max(365).optional(),
  warningLeadDays: z.number().int().min(1).max(90).optional(),
  slackChannel: z.string().trim().max(120).optional(),
});

export const CanonicalSettingsPatchSchema = z.object({
  interfaceLocale: InterfaceLocaleSchema.optional(),
  songLanguage: z.string().trim().max(32).nullable().optional(),
  lyricsLanguage: z.string().trim().max(32).nullable().optional(),
  outputSubtitleLanguage: z.string().trim().max(32).nullable().optional(),
  aspectRatio: z.enum(['16:9', '9:16', '1:1']).optional(),
  resolution: z.enum(['1080p', '4K']).optional(),
  frameRate: z.union([z.literal(24), z.literal(25), z.literal(30), z.literal(50), z.literal(60)]).optional(),
  exportFormat: z.literal('mp4').optional(),
});

export const CanonicalProjectPatchSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
  description: z.string().trim().max(2000).optional(),
  status: z
    .enum(['draft', 'uploading', 'ready', 'processing', 'completed', 'failed', 'archived'])
    .optional(),
  settings: CanonicalSettingsPatchSchema.optional(),
});

export const CreateRenderJobSchema = z
  .object({
    projectId: z.string().trim().min(1).max(128).optional(),
    projectTitle: z.string().trim().min(1).max(140).optional(),
    sequence: z.string().trim().min(1).max(140).optional(),
    codec: z.string().trim().min(1).max(140).optional(),
  })
  .strict();

export const UpdateRenderJobSchema = z
  .object({
    status: z.enum(['Rendering', 'Queued', 'Paused', 'Completed']).optional(),
    progress: z.number().min(0).max(100).optional(),
    eta: z.string().trim().max(64).optional(),
    fpsSpeed: z.string().trim().max(64).optional(),
  })
  .strict();

export const CreateNotificationSchema = z.object({
  title: z.string().trim().min(1).max(160),
  message: z.string().trim().max(600).default(''),
  category: z.enum(['copilot', 'media', 'lifecycle', 'render', 'system']).optional(),
  severity: z.enum(['info', 'success', 'warning', 'error']).optional(),
  targetScreen: z.string().trim().max(64).optional(),
});

export const TimelineCueCreateSchema = z.object({
  timecode: z.string().trim().min(1).max(32),
  label: z.string().trim().min(1).max(160),
  cameraSpec: z.string().trim().min(1).max(120),
  audioTrigger: z.string().trim().min(1).max(120),
  positionPercent: z.number().min(0).max(100),
  approved: z.boolean(),
});

export const CopilotMessagesPutSchema = z.object({
  messages: z
    .array(
      z.object({
        id: z.string().trim().min(1).max(128),
        role: z.enum(['user', 'assistant']),
        text: z.string().max(8000),
        timestamp: z.string().max(64),
        proposalState: z.enum(['pending', 'approved', 'declined']).optional(),
        proposal: z
          .object({
            title: z.string().max(200),
            timecode: z.string().max(32),
            summary: z.string().max(1000),
            cameraSpec: z.string().max(160),
            audioTrigger: z.string().max(160),
            actionType: z.literal('timeline.add_cue'),
          })
          .optional(),
      })
    )
    .max(50),
});

export const AuditLogCreateSchema = z.object({
  title: z.string().trim().min(1).max(200),
  badge: z.string().trim().max(80).default('EVENT'),
  badgeTone: z.enum(['primary', 'secondary', 'tertiary', 'error']).default('primary'),
  collaborator: z.string().trim().min(1).max(120),
  authorizer: z.string().trim().min(1).max(120),
  category: z.enum(['override', 'routing', 'lifecycle', 'governance']),
  timestamp: z.string().trim().max(64),
  description: z.string().trim().max(600),
  sig: z.string().trim().max(120),
});

export const CollaboratorPatchSchema = z
  .object({
    accessLevel: z
      .enum(['Owner / Master', 'Lead Editor', 'Colorist', 'Audio Mixer', 'Reviewer'])
      .optional(),
    canExportMaster: z.boolean().optional(),
    canApproveCopilot: z.boolean().optional(),
    canArchive: z.boolean().optional(),
    status: z.enum(['Active', 'MFA Verified', 'Suspended']).optional(),
  })
  .strict();

export const HardwareKeyCreateSchema = z.object({
  label: z.string().trim().min(1).max(120),
  serial: z.string().trim().min(1).max(64),
  protocol: z.string().trim().min(1).max(80),
  status: z.enum(['Active Primary', 'Backup Verified', 'Standby']),
});

export const CopilotChatSchema = z.object({
  prompt: z.string().trim().min(1).max(4000),
  projectTitle: z.string().trim().max(160).optional(),
  playheadTimecode: z.string().trim().max(32).optional(),
  bpm: z.number().min(20).max(320).optional(),
  colorSpace: z.string().trim().max(80).optional(),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']).optional(),
        text: z.string().max(4000).optional(),
      })
    )
    .max(20)
    .optional(),
});

export const SUBTITLE_TARGET_LANGUAGES = ['en', 'fr', 'zh-CN', 'ja', 'ko', 'es', 'de'] as const;

export const SubtitleTargetLanguageSchema = z.enum(SUBTITLE_TARGET_LANGUAGES);

export const SubtitleCueSchema = z.object({
  id: z.string().trim().min(1).max(128),
  startTimecode: z.string().trim().min(4).max(32),
  endTimecode: z.string().trim().min(4).max(32),
  sourceText: z.string().trim().min(1).max(600),
  sourceLanguage: z.string().trim().min(1).max(32),
  translations: z.record(z.string(), z.string().trim().max(800)),
  syllables: z.array(z.string().trim().min(1).max(64)).max(32).optional(),
  status: z.enum(['PLAYED', 'ACTIVE', 'UPCOMING']).optional(),
});

export const SubtitleGenerateSchema = z.object({
  projectId: z.string().trim().min(1).max(128).optional(),
  lyricsInput: z.string().trim().min(1).max(4000),
  sourceLanguage: z.string().trim().min(1).max(32).default('en'),
  targetLanguages: z.array(SubtitleTargetLanguageSchema).min(1).max(6),
  bpm: z.number().min(20).max(320).optional(),
  startTimecode: z.string().trim().max(32).optional(),
  preserveTiming: z.boolean().optional(),
});

export const ProjectSubtitlesPutSchema = z.object({
  cues: z.array(SubtitleCueSchema).max(150),
});

