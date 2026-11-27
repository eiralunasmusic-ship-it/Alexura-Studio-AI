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

export type ProjectStatus = 'Active' | 'Rendering' | 'Completed' | 'Archived';

export interface StudioProject {
  id: string;
  guid: string;
  title: string;
  slug: string;
  paradigm: 'Music Video' | 'Narrative Short' | 'Audio Visualizer' | 'Live Concert Visuals';
  status: ProjectStatus;
  formatTag: '4K HDR' | 'Anamorphic' | 'Social Vertical' | '2K DCI' | 'Dolby Vision';
  aspectRatio: string;
  resolution: string;
  fps: string;
  bpm: number;
  duration: string;
  audioTrack: string;
  thumbnail: string;
  updatedAt: string;
  sizeGb: number;
  autoArchiveDaysRemaining?: number;
  archiveReason?: string;
  archivedAt?: string;
  coldVaultTier?: string;
  scenesCount: number;
  colorSpace: string;
}

export interface RenderJob {
  id: string;
  projectTitle: string;
  sequence: string;
  codec: string;
  progress: number;
  status: 'Rendering' | 'Queued' | 'Paused' | 'Completed';
  eta: string;
  fpsSpeed: string;
}

export type MediaCategory = 'All' | 'Audio Stems' | 'Video Plates' | 'Image Keyframes' | '3D / Depth';

export interface MediaAsset {
  id: string;
  name: string;
  category: Exclude<MediaCategory, 'All'>;
  codec: string;
  durationOrRes: string;
  sampleRateOrBitdepth: string;
  sizeLabel: string;
  status: 'Synced' | 'Transcoding' | 'Warning' | 'Error';
  errorNote?: string;
  thumbnail?: string;
  waveform?: number[];
  md5: string;
  bpm?: number;
  lufs?: string;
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

export interface CopilotProposal {
  title: string;
  timecode: string;
  summary: string;
  cameraSpec: string;
  audioTrigger: string;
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
  accessLevel: 'Owner / Master' | 'Lead Editor' | 'Colorist' | 'Audio Mixer' | 'Reviewer';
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
