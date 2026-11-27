import type { MediaAsset, Workspace } from '../../types/studio';
import { studioApiClient } from '../api/client';

export const mediaService = {
  upload(
    file: File,
    projectId: string | undefined,
    onProgress?: (percent: number) => void
  ): Promise<{ asset: MediaAsset; workspace: Workspace }> {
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
