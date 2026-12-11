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
} from '../types/studio';

export interface BootstrapPayload {
  user: User;
  workspace: Workspace;
  projects: StudioProject[];
  mediaAssets: MediaAsset[];
  audioTracks: AudioTrack[];
  videoTracks: VideoTrack[];
  projectSettings: Record<string, ProjectSettings>;
  renderJobs: RenderJob[];
  aiUsage: AIUsage;
  notifications: Notification[];
  preferences: UserPreferences;
  timelineCues: TimelineCue[];
  projectSubtitles?: Record<string, SubtitleCue[]>;
  copilotMessages: CopilotMessage[];
  collaborators: CollaboratorMember[];
  auditLogs: AuditLogEntry[];
  hardwareKeys: HardwareKeyDevice[];
}

export interface CreateProjectDTO {
  title: string;
  description?: string;
  slug: string;
  language?: string;
  interface_locale?: 'en' | 'fr' | 'zh-CN';
  song_language: string;
  lyrics_language: string;
  output_subtitle_language: string;
  seed: number;
  audioTrack: string;
  audioAssetId?: string;
  bpm: number;
  duration: string;
  paradigm: StudioProject['paradigm'];
  aspectRatio: string;
  resolution: string;
  fps: string;
  defaultExportFormat?: string;
}

export interface IStudioRepository {
  setAuthToken(token: string | null): void;
  login(email: string, password: string): Promise<{ token: string; user: User }>;
  register(input: {
    email: string;
    password: string;
    name: string;
    studioName: string;
  }): Promise<{ token: string; user: User }>;
  loginDemoWorkspace(email?: string): Promise<{ token: string; user: User }>;
  loginWithFirebaseIdToken(idToken: string): Promise<{ user: User; workspace: Workspace }>;
  logout(): Promise<void>;
  bootstrap(): Promise<BootstrapPayload>;

  createProject(input: CreateProjectDTO): Promise<{ project: StudioProject; workspace: Workspace; aiUsage: AIUsage }>;
  updateProject(id: string, patch: Partial<StudioProject>): Promise<StudioProject>;
  duplicateProject(id: string): Promise<StudioProject>;
  archiveProject(id: string, reason?: string): Promise<StudioProject>;
  restoreProject(id: string): Promise<StudioProject>;
  deleteProject(id: string): Promise<{ workspace: Workspace }>;
  batchProjects(action: 'archive' | 'delete', ids: string[]): Promise<{ projects: StudioProject[]; workspace: Workspace }>;

  uploadMedia(
    file: File,
    projectId: string | undefined,
    onProgress?: (percent: number) => void
  ): Promise<{ asset: MediaAsset; workspace: Workspace }>;
  replaceMedia(
    assetId: string,
    file: File,
    onProgress?: (percent: number) => void
  ): Promise<{ asset: MediaAsset; workspace: Workspace }>;
  updateMedia(id: string, patch: Partial<MediaAsset>): Promise<MediaAsset>;
  analyzeMedia(
    id: string,
    options?: { force?: boolean; locale?: string }
  ): Promise<{ asset: MediaAsset; aiUsage: AIUsage; cached?: boolean }>;
  batchTranscodeMedia(input: {
    assetIds: string[];
    lutProfile: string;
    targetCodec?: string;
    targetColorSpace?: string;
    projectId?: string;
  }): Promise<{
    assets: MediaAsset[];
    job: RenderJob;
    lutProfile: string;
    targetCodec: string;
    targetColorSpace: string;
    processedCount: number;
    workspace: Workspace;
    aiUsage: AIUsage;
  }>;
  deleteMedia(id: string): Promise<{ workspace: Workspace }>;

  saveProjectSettings(projectId: string, settings: ProjectSettings): Promise<ProjectSettings>;
  savePreferences(prefs: UserPreferences): Promise<UserPreferences>;

  createRenderJob(input: { projectId?: string; projectTitle: string; sequence: string; codec: string }): Promise<{ job: RenderJob; workspace: Workspace; aiUsage: AIUsage }>;
  updateRenderJob(id: string, patch: Partial<RenderJob>): Promise<RenderJob>;

  addTimelineCue(cue: Omit<TimelineCue, 'id'>): Promise<TimelineCue>;
  getProjectSubtitles(projectId: string): Promise<SubtitleCue[]>;
  saveProjectSubtitles(projectId: string, cues: SubtitleCue[]): Promise<SubtitleCue[]>;
  updateCopilotMessages(messages: CopilotMessage[]): Promise<void>;

  createNotification(input: Omit<Notification, 'id' | 'createdAt' | 'read'>): Promise<Notification>;
  markNotificationRead(id: string): Promise<Notification>;
  markAllNotificationsRead(): Promise<Notification[]>;
  deleteNotification(id: string): Promise<void>;

  topUpCredits(amount: number): Promise<{ workspace: Workspace; aiUsage: AIUsage }>;
  appendAuditLog(entry: Omit<AuditLogEntry, 'id'>): Promise<AuditLogEntry>;
  updateCollaborator(id: string, patch: Partial<CollaboratorMember>): Promise<CollaboratorMember>;
  addHardwareKey(device: Omit<HardwareKeyDevice, 'id' | 'registeredAt'>): Promise<HardwareKeyDevice>;
}
