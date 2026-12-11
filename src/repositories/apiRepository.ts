import { studioApiClient } from '../services/api/client';
import { mediaService } from '../services/media/mediaService';
import { notificationsService } from '../services/notifications/notificationsService';
import { projectsService } from '../services/projects/projectsService';
import { subtitlesService } from '../services/subtitles/subtitlesService';
import type {
  AIUsage,
  AuditLogEntry,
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
  Workspace,
} from '../types/studio';
import type { BootstrapPayload, CreateProjectDTO, IStudioRepository } from './types';

class ApiStudioRepository implements IStudioRepository {
  setAuthToken(token: string | null) {
    studioApiClient.setAuthToken(token);
  }

  async login(email: string, password: string): Promise<{ token: string; user: User }> {
    const res = await studioApiClient.request<{ token: string; user: User }>(
      '/api/auth/login',
      {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      }
    );
    studioApiClient.setAuthToken(res.token);
    return res;
  }

  async register(input: {
    email: string;
    password: string;
    name: string;
    studioName: string;
  }): Promise<{ token: string; user: User }> {
    const res = await studioApiClient.request<{ token: string; user: User }>(
      '/api/auth/register',
      {
        method: 'POST',
        body: JSON.stringify(input),
      }
    );
    studioApiClient.setAuthToken(res.token);
    return res;
  }

  async loginDemoWorkspace(email?: string): Promise<{ token: string; user: User }> {
    const res = await studioApiClient.request<{ token: string; user: User }>(
      '/api/auth/demo',
      {
        method: 'POST',
        body: JSON.stringify({ email }),
      }
    );
    studioApiClient.setAuthToken(res.token);
    return res;
  }

  async loginWithFirebaseIdToken(
    idToken: string
  ): Promise<{ user: User; workspace: Workspace }> {
    studioApiClient.setAuthToken(idToken);
    return studioApiClient.request<{ user: User; workspace: Workspace }>(
      '/api/auth/firebase',
      {
        method: 'POST',
        body: JSON.stringify({ idToken }),
      }
    );
  }

  async logout(): Promise<void> {
    await studioApiClient.request('/api/auth/logout', { method: 'POST' }).catch(() => {});
    studioApiClient.setAuthToken(null);
  }

  bootstrap(): Promise<BootstrapPayload> {
    return studioApiClient.request<BootstrapPayload>('/api/bootstrap');
  }

  createProject(
    input: CreateProjectDTO
  ): Promise<{ project: StudioProject; workspace: Workspace; aiUsage: AIUsage }> {
    return projectsService.create(input);
  }

  updateProject(id: string, patch: Partial<StudioProject>): Promise<StudioProject> {
    return projectsService.update(id, patch);
  }

  duplicateProject(id: string): Promise<StudioProject> {
    return projectsService.duplicate(id);
  }

  archiveProject(id: string, reason?: string): Promise<StudioProject> {
    return projectsService.archive(id, reason);
  }

  restoreProject(id: string): Promise<StudioProject> {
    return projectsService.restore(id);
  }

  deleteProject(id: string): Promise<{ workspace: Workspace }> {
    return projectsService.delete(id);
  }

  batchProjects(
    action: 'archive' | 'delete',
    ids: string[]
  ): Promise<{ projects: StudioProject[]; workspace: Workspace }> {
    return projectsService.batch(action, ids);
  }

  uploadMedia(
    file: File,
    projectId: string | undefined,
    onProgress?: (percent: number) => void
  ): Promise<{ asset: MediaAsset; workspace: Workspace }> {
    return mediaService.upload(file, projectId, onProgress);
  }

  replaceMedia(
    assetId: string,
    file: File,
    onProgress?: (percent: number) => void
  ): Promise<{ asset: MediaAsset; workspace: Workspace }> {
    return mediaService.replace(assetId, file, onProgress);
  }

  updateMedia(id: string, patch: Partial<MediaAsset>): Promise<MediaAsset> {
    return mediaService.update(id, patch);
  }

  analyzeMedia(
    id: string,
    options?: { force?: boolean; locale?: string }
  ): Promise<{ asset: MediaAsset; aiUsage: AIUsage; cached?: boolean }> {
    return mediaService.analyze(id, options);
  }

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
  }> {
    return mediaService.batchTranscode(input);
  }

  deleteMedia(id: string): Promise<{ workspace: Workspace }> {
    return mediaService.delete(id);
  }

  saveProjectSettings(projectId: string, settings: ProjectSettings): Promise<ProjectSettings> {
    return projectsService.saveSettings(projectId, settings);
  }

  async savePreferences(prefs: UserPreferences): Promise<UserPreferences> {
    const payload = {
      language: prefs.language,
      gpuAcceleration: prefs.gpuAcceleration,
      proxyResolution: prefs.proxyResolution,
      audioBuffer: prefs.audioBuffer,
      timecodeFormat: prefs.timecodeFormat,
      autosaveDefault: prefs.autosaveDefault,
    };
    const res = await studioApiClient.request<{ preferences: UserPreferences }>(
      '/api/preferences',
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }
    );
    return res.preferences;
  }

  createRenderJob(input: {
    projectId?: string;
    projectTitle: string;
    sequence: string;
    codec: string;
  }): Promise<{ job: RenderJob; workspace: Workspace; aiUsage: AIUsage }> {
    return studioApiClient.request('/api/render-jobs', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  async updateRenderJob(id: string, patch: Partial<RenderJob>): Promise<RenderJob> {
    const res = await studioApiClient.request<{ job: RenderJob }>(
      `/api/render-jobs/${id}`,
      {
        method: 'PATCH',
        body: JSON.stringify(patch),
      }
    );
    return res.job;
  }

  async addTimelineCue(cue: Omit<TimelineCue, 'id'>): Promise<TimelineCue> {
    const res = await studioApiClient.request<{ cue: TimelineCue }>('/api/timeline/cues', {
      method: 'POST',
      body: JSON.stringify(cue),
    });
    return res.cue;
  }

  getProjectSubtitles(projectId: string): Promise<SubtitleCue[]> {
    return subtitlesService.getByProject(projectId);
  }

  saveProjectSubtitles(projectId: string, cues: SubtitleCue[]): Promise<SubtitleCue[]> {
    return subtitlesService.saveByProject(projectId, cues);
  }

  async updateCopilotMessages(messages: CopilotMessage[]): Promise<void> {
    await studioApiClient.request('/api/copilot/messages', {
      method: 'PUT',
      body: JSON.stringify({ messages }),
    });
  }

  createNotification(
    input: Omit<Notification, 'id' | 'createdAt' | 'read'>
  ): Promise<Notification> {
    return notificationsService.create(input);
  }

  markNotificationRead(id: string): Promise<Notification> {
    return notificationsService.markRead(id);
  }

  markAllNotificationsRead(): Promise<Notification[]> {
    return notificationsService.markAllRead();
  }

  deleteNotification(id: string): Promise<void> {
    return notificationsService.delete(id);
  }

  topUpCredits(amount: number): Promise<{ workspace: Workspace; aiUsage: AIUsage }> {
    return studioApiClient.request('/api/workspace/credits', {
      method: 'POST',
      body: JSON.stringify({ amount }),
    });
  }

  async appendAuditLog(entry: Omit<AuditLogEntry, 'id'>): Promise<AuditLogEntry> {
    const res = await studioApiClient.request<{ entry: AuditLogEntry }>(
      '/api/governance/audit',
      {
        method: 'POST',
        body: JSON.stringify(entry),
      }
    );
    return res.entry;
  }

  async updateCollaborator(
    id: string,
    patch: Partial<CollaboratorMember>
  ): Promise<CollaboratorMember> {
    const res = await studioApiClient.request<{ collaborator: CollaboratorMember }>(
      `/api/governance/collaborators/${id}`,
      {
        method: 'PATCH',
        body: JSON.stringify(patch),
      }
    );
    return res.collaborator;
  }

  async addHardwareKey(
    device: Omit<HardwareKeyDevice, 'id' | 'registeredAt'>
  ): Promise<HardwareKeyDevice> {
    const res = await studioApiClient.request<{ device: HardwareKeyDevice }>(
      '/api/governance/hardware-keys',
      {
        method: 'POST',
        body: JSON.stringify(device),
      }
    );
    return res.device;
  }
}

export const studioRepository: IStudioRepository = new ApiStudioRepository();
