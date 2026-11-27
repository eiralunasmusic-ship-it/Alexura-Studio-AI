import type { CreateProjectDTO } from '../../repositories/types';
import type { AIUsage, ProjectSettings, StudioProject, Workspace } from '../../types/studio';
import { studioApiClient } from '../api/client';

export const projectsService = {
  create(
    input: CreateProjectDTO
  ): Promise<{ project: StudioProject; workspace: Workspace; aiUsage: AIUsage }> {
    return studioApiClient.request('/api/projects', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  async update(id: string, patch: Partial<StudioProject>): Promise<StudioProject> {
    const res = await studioApiClient.request<{ project: StudioProject }>(
      `/api/projects/${id}`,
      {
        method: 'PATCH',
        body: JSON.stringify(patch),
      }
    );
    return res.project;
  },

  async duplicate(id: string): Promise<StudioProject> {
    const res = await studioApiClient.request<{ project: StudioProject }>(
      `/api/projects/${id}/duplicate`,
      { method: 'POST' }
    );
    return res.project;
  },

  async archive(id: string, reason?: string): Promise<StudioProject> {
    const res = await studioApiClient.request<{ project: StudioProject }>(
      `/api/projects/${id}/archive`,
      {
        method: 'POST',
        body: JSON.stringify({ reason }),
      }
    );
    return res.project;
  },

  async restore(id: string): Promise<StudioProject> {
    const res = await studioApiClient.request<{ project: StudioProject }>(
      `/api/projects/${id}/restore`,
      { method: 'POST' }
    );
    return res.project;
  },

  delete(id: string): Promise<{ workspace: Workspace }> {
    return studioApiClient.request(`/api/projects/${id}`, { method: 'DELETE' });
  },

  batch(
    action: 'archive' | 'delete',
    ids: string[]
  ): Promise<{ projects: StudioProject[]; workspace: Workspace }> {
    return studioApiClient.request('/api/projects/batch', {
      method: 'POST',
      body: JSON.stringify({ action, ids }),
    });
  },

  async saveSettings(projectId: string, settings: ProjectSettings): Promise<ProjectSettings> {
    const res = await studioApiClient.request<{ settings: ProjectSettings }>(
      `/api/settings/${projectId}`,
      {
        method: 'PUT',
        body: JSON.stringify(settings),
      }
    );
    return res.settings;
  },
};
