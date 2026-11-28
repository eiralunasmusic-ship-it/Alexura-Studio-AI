import type { CreateProjectDTO } from '../../repositories/types';
import type { AIUsage, ProjectSettings, StudioProject, Workspace } from '../../types/studio';
import { studioApiClient } from '../api/client';

export interface ProjectListParams {
  page?: number;
  limit?: number;
  status?: StudioProject['status'];
  search?: string;
  workspaceId?: string;
}

export interface PaginatedProjectsResponse {
  projects: StudioProject[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

export const projectsService = {
  list(params: ProjectListParams = {}): Promise<PaginatedProjectsResponse> {
    const query = new URLSearchParams();
    if (params.page) query.set('page', String(params.page));
    if (params.limit) query.set('limit', String(params.limit));
    if (params.status) query.set('status', params.status);
    if (params.search) query.set('search', params.search);
    if (params.workspaceId) query.set('workspaceId', params.workspaceId);
    const qs = query.toString();
    return studioApiClient.request<PaginatedProjectsResponse>(
      `/api/projects${qs ? `?${qs}` : ''}`
    );
  },

  getById(id: string): Promise<{ project: StudioProject; settings: ProjectSettings | null }> {
    return studioApiClient.request(`/api/projects/${id}`);
  },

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
