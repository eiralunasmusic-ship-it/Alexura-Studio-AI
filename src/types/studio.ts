export type ScreenId =
  | 'welcome'
  | 'onboarding'
  | 'dashboard'
  | 'library'
  | 'new-project'
  | 'media'
  | 'copilot'
  | 'settings'
  | 'timeline'
  | 'music-analyzer'
  | 'lyrics-studio'
  | 'fx-beats'
  | 'ai-director'
  | 'character-studio'
  | 'environment-studio'
  | 'motion-studio'
  | 'visualizer-studio'
  | 'montage-studio'
  | 'export-studio';

export type SupportedLanguage = 'en' | 'fr' | 'zh-CN';

export type ProjectStatus = 'Active' | 'Rendering' | 'Completed' | 'Archived';

export interface User {
  id: string;
  email: string;
  name: string;
  studioName: string;
  role: string;
  initials: string;
  createdAt: string;
}

export type WorkspaceRole = 'owner' | 'admin' | 'editor' | 'viewer';

export interface Workspace {
  id: string;
  name: string;
  ownerId: string;
  nodeRegion: string;
  storageLimitGb: number;
  storageUsedGb: number;
  creditsRemaining: number;
  createdAt?: string;
}

export interface WorkspaceMember {
  id: string;
  workspaceId: string;
  userId: string;
  role: WorkspaceRole;
  createdAt: string;
}

export interface MultilingualPipelineConfig {
  autoTranscribe: boolean;
  autoTranslateSubtitles: boolean;
  preserveOriginalLyrics: boolean;
}

export interface StudioProject {
  id: string;
  guid: string;
  ownerId?: string;
  workspaceId?: string;
  title: string;
  description?: string;
  slug: string;
  language?: SupportedLanguage | string;
  interface_locale?: SupportedLanguage;
  song_language: string;
  lyrics_language: string;
  output_subtitle_language: string;
  paradigm: 'Music Video' | 'Narrative Short' | 'Audio Visualizer' | 'Live Concert Visuals';
  status: ProjectStatus;
  formatTag: '4K HDR' | 'Anamorphic' | 'Social Vertical' | '2K DCI' | 'Dolby Vision';
  aspectRatio: string;
  resolution: string;
  fps: string;
  defaultExportFormat?: string;
  autosaveEnabled?: boolean;
  autosaveIntervalSec?: number;
  bpm: number;
  duration: string;
  audioTrack: string;
  audioAssetId?: string;
  thumbnail: string;
  updatedAt: string;
  updatedAtIso?: string;
  sizeGb: number;
  autoArchiveDaysRemaining?: number;
  archiveReason?: string;
  archivedAt?: string;
  archivedAtIso?: string;
  coldVaultTier?: string;
  scenesCount: number;
  colorSpace: string;
}

export type Project = StudioProject;

export interface AudioTrack {
  id: string;
  projectId: string;
  name: string;
  assetId?: string;
  bpm: number;
  keySignature: string;
  durationSec: number;
  sampleRateHz: number;
  lufs: number;
  muted: boolean;
  solo: boolean;
}

export interface VideoTrack {
  id: string;
  projectId: string;
  name: string;
  resolution: string;
  fps: string;
  colorSpace: string;
  clipCount: number;
  locked: boolean;
}

export interface ProjectSettings {
  projectId: string;
  language: SupportedLanguage;
  interface_locale?: SupportedLanguage;
  song_language: string;
  lyrics_language: string;
  output_subtitle_language: string;
  multilingualPipeline?: MultilingualPipelineConfig;
  resolution: string;
  aspectRatio: string;
  fps: string;
  colorSpace: string;
  viewingLut: string;
  defaultExportFormat: string;
  autosaveEnabled: boolean;
  autosaveIntervalSec: number;
  autoArchiveDays: number;
  warningLeadDays: number;
  slackChannel: string;
}

export interface UserPreferences {
  userId?: string;
  language: SupportedLanguage;
  gpuAcceleration: boolean;
  proxyResolution: string;
  audioBuffer: string;
  timecodeFormat: string;
  autosaveDefault: boolean;
  updatedAt?: string;
}

export interface AIUsage {
  creditsRemaining: number;
  creditsUsedMonthly: number;
  copilotRequests: number;
  stemAnalyses: number;
  renderPasses: number;
  lastUpdated: string;
}

export interface Notification {
  id: string;
  userId?: string;
  title: string;
  message: string;
  category: 'copilot' | 'media' | 'lifecycle' | 'render' | 'system';
  severity: 'info' | 'success' | 'warning' | 'error';
  read: boolean;
  targetScreen?: ScreenId;
  createdAt: string;
}

export interface RenderJob {
  id: string;
  ownerId?: string;
  workspaceId?: string;
  projectId?: string;
  projectTitle: string;
  sequence: string;
  codec: string;
  progress: number;
  status: 'Rendering' | 'Queued' | 'Paused' | 'Completed';
  eta: string;
  fpsSpeed: string;
  createdAt?: string;
}

export type MediaCategory =
  | 'All'
  | 'Audio Stems'
  | 'Video Plates'
  | 'Image Keyframes'
  | '3D / Depth';

export interface MediaAsset {
  id: string;
  ownerId?: string;
  workspaceId?: string;
  projectId?: string;
  name: string;
  category: Exclude<MediaCategory, 'All'>;
  codec: string;
  durationOrRes: string;
  sampleRateOrBitdepth: string;
  sizeLabel: string;
  fileSizeBytes?: number;
  mimeType?: string;
  storageUrl?: string;
  storageKey?: string;
  status: 'Synced' | 'Transcoding' | 'Warning' | 'Error';
  errorNote?: string;
  thumbnail?: string;
  waveform?: number[];
  md5: string;
  bpm?: number;
  lufs?: string;
  tags?: string[];
  colorSpace?: string;
  lutProfile?: string;
  transcodeCodec?: string;
  lastTranscodedAt?: string;
  aiAnalysisSummary?: string;
  aiAnalyzedAt?: string;
  createdAt: string;
}

export interface TimelineCue {
  id: string;
  timecode: string;
  label: string;
  cameraSpec: string;
  audioTrigger: string;
  positionPercent: number;
  approved: boolean;
}

export type SubtitleCueStatus = 'PLAYED' | 'ACTIVE' | 'UPCOMING';

export interface SubtitleCue {
  id: string;
  startTimecode: string;
  endTimecode: string;
  sourceText: string;
  sourceLanguage: string;
  translations: Record<string, string>;
  syllables?: string[];
  status?: SubtitleCueStatus;
}

export interface CopilotProposal {
  title: string;
  timecode: string;
  summary: string;
  cameraSpec: string;
  audioTrigger: string;
  actionType?:
    | 'timeline.add_cue'
    | 'camera.rig_update'
    | 'color.grade_shift'
    | 'audio.beat_sync';
}

export interface CopilotMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  proposal?: CopilotProposal | null;
  proposalState?: 'pending' | 'approved' | 'declined';
}

export interface AuditLogEntry {
  id: string;
  title: string;
  badge: string;
  badgeTone: 'primary' | 'secondary' | 'tertiary' | 'error';
  collaborator: string;
  authorizer: string;
  category: 'override' | 'routing' | 'lifecycle' | 'governance';
  timestamp: string;
  description: string;
  sig: string;
}

export interface CollaboratorMember {
  id: string;
  name: string;
  role: string;
  email: string;
  initials: string;
  accessLevel:
    | 'Owner / Master'
    | 'Lead Editor'
    | 'Colorist'
    | 'Audio Mixer'
    | 'Reviewer';
  canExportMaster: boolean;
  canApproveCopilot: boolean;
  canArchive: boolean;
  hardwareKeyStatus: 'YubiKey 5C Verified' | 'Touch ID Enclave' | 'Pending Key';
}

export interface HardwareKeyDevice {
  id: string;
  label: string;
  serial: string;
  protocol: string;
  status: 'Active Primary' | 'Backup Verified' | 'Standby';
  registeredAt: string;
}

export interface ToastNotification {
  id: string;
  title: string;
  subtitle?: string;
  tone: 'info' | 'success' | 'warning' | 'error';
}

export type {
  InterfaceLocale,
  CanonicalProjectStatus,
  CanonicalProjectSettings,
  CanonicalProject,
  CanonicalMediaAsset,
  CanonicalRenderJob,
} from './canonical';

