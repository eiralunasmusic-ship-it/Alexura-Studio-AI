import type { MediaAsset, Workspace } from '../../types/studio';
import { studioApiClient } from '../api/client';

export interface SignedUploadUrlResponse {
  uploadId: string;
  assetId: string;
  storageKey: string;
  uploadUrl: string;
  method: 'PUT';
  expiresAt: number;
  maxUploadBytes: number;
}

export interface PaginatedMediaResponse {
  mediaAssets: MediaAsset[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

export const mediaService = {
  async listByProject(
    projectId: string,
    page = 1,
    limit = 20
  ): Promise<PaginatedMediaResponse> {
    const params = new URLSearchParams({ page: String(page), limit: String(limit) });
    return studioApiClient.request<PaginatedMediaResponse>(
      `/api/projects/${projectId}/media?${params.toString()}`
    );
  },

  async upload(
    file: File,
    projectId: string | undefined,
    onProgress?: (percent: number) => void
  ): Promise<{ asset: MediaAsset; workspace: Workspace }> {
    if (projectId) {
      const signed = await studioApiClient.request<SignedUploadUrlResponse>(
        `/api/projects/${projectId}/media/upload-url`,
        {
          method: 'POST',
          body: JSON.stringify({
            filename: file.name,
            mimeType: file.type || 'application/octet-stream',
            sizeBytes: file.size,
          }),
        }
      );

      await studioApiClient.uploadToSignedUrl(signed.uploadUrl, file, onProgress);

      const completed = await studioApiClient.request<{
        asset: MediaAsset;
        workspace: Workspace;
      }>(`/api/projects/${projectId}/media/complete`, {
        method: 'POST',
        body: JSON.stringify({ uploadId: signed.uploadId }),
      });

      onProgress?.(100);
      return completed;
    }

    return studioApiClient.uploadBinaryWithProgress(
      '/api/media/upload',
      file,
      projectId,
      onProgress
    );
  },

  replace(
    assetId: string,
    file: File,
    onProgress?: (percent: number) => void
  ): Promise<{ asset: MediaAsset; workspace: Workspace }> {
    return studioApiClient.uploadBinaryWithProgress(
      `/api/media/${assetId}/replace`,
      file,
      undefined,
      onProgress
    );
  },

  async update(id: string, patch: Partial<MediaAsset>): Promise<MediaAsset> {
    const res = await studioApiClient.request<{ asset: MediaAsset }>(`/api/media/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
    return res.asset;
  },

  delete(id: string): Promise<{ workspace: Workspace }> {
    return studioApiClient.request(`/api/media/${id}`, { method: 'DELETE' });
  },
};
