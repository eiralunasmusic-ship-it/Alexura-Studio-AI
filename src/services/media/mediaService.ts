import {
  ALLOWED_AUDIO_EXTENSIONS,
  extractFileExtension,
  isSupportedAudioMime,
  probeAudioDurationLabel,
} from '../../schemas/media.schema';
import type { AIUsage, MediaAsset, RenderJob, Workspace } from '../../types/studio';
import { StudioHttpError, studioApiClient } from '../api/client';

const CHUNK_THRESHOLD_BYTES = 2 * 1024 * 1024; // 2 MB
const DEFAULT_CHUNK_SIZE_BYTES = 2 * 1024 * 1024; // 2 MB (safely under Cloud Run 32 MB ingress limit)
const FALLBACK_SMALL_CHUNK_BYTES = 512 * 1024; // 512 KB retry fallback if proxy still returns 413

export interface SignedUploadUrlResponse {
  uploadId: string;
  assetId: string;
  storageKey: string;
  uploadUrl: string;
  method: 'PUT';
  expiresAt: number;
  maxUploadBytes: number;
}

interface ChunkedUploadInitResponse {
  uploadId: string;
  assetId: string;
  totalChunks: number;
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

async function detectAudioDurationIfApplicable(file: File): Promise<string | undefined> {
  const ext = extractFileExtension(file.name);
  if (ALLOWED_AUDIO_EXTENSIONS.has(ext) || isSupportedAudioMime(file.type)) {
    const probed = await probeAudioDurationLabel(file);
    return probed || undefined;
  }
  return undefined;
}

async function uploadViaChunks(
  file: File,
  options: {
    projectId?: string;
    replaceAssetId?: string;
    durationOrRes?: string;
    chunkSizeBytes?: number;
  },
  onProgress?: (percent: number) => void
): Promise<{ asset: MediaAsset; workspace: Workspace }> {
  const chunkSize = options.chunkSizeBytes ?? DEFAULT_CHUNK_SIZE_BYTES;
  const totalChunks = Math.max(1, Math.ceil(file.size / chunkSize));

  const init = await studioApiClient.request<ChunkedUploadInitResponse>(
    '/api/media/upload-session/init',
    {
      method: 'POST',
      body: JSON.stringify({
        filename: file.name,
        mimeType: file.type || 'application/octet-stream',
        sizeBytes: file.size,
        totalChunks,
        ...(options.projectId ? { projectId: options.projectId } : {}),
        ...(options.replaceAssetId ? { replaceAssetId: options.replaceAssetId } : {}),
        ...(options.durationOrRes ? { durationOrRes: options.durationOrRes } : {}),
      }),
    }
  );

  try {
    for (let i = 0; i < totalChunks; i++) {
      const start = i * chunkSize;
      const end = Math.min(file.size, start + chunkSize);
      const chunkBlob = file.slice(start, end);

      await studioApiClient.uploadBlobChunk(
        `/api/media/upload-chunk/${init.uploadId}?index=${i}`,
        chunkBlob,
        (chunkPct) => {
          if (!onProgress) return;
          const overall = Math.round(((i + chunkPct / 100) / totalChunks) * 95);
          onProgress(Math.min(96, Math.max(5, overall)));
        }
      );
    }
  } catch (err) {
    if (
      err instanceof StudioHttpError &&
      err.status === 413 &&
      chunkSize > FALLBACK_SMALL_CHUNK_BYTES &&
      file.size > FALLBACK_SMALL_CHUNK_BYTES
    ) {
      return uploadViaChunks(
        file,
        { ...options, chunkSizeBytes: FALLBACK_SMALL_CHUNK_BYTES },
        onProgress
      );
    }
    throw err;
  }

  onProgress?.(98);
  const completed = await studioApiClient.request<{
    asset: MediaAsset;
    workspace: Workspace;
  }>(`/api/media/upload-session/${init.uploadId}/complete`, {
    method: 'POST',
    body: JSON.stringify({
      ...(options.durationOrRes ? { durationOrRes: options.durationOrRes } : {}),
    }),
  });
  onProgress?.(100);
  return completed;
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
    const durationOrRes = await detectAudioDurationIfApplicable(file);

    if (file.size > CHUNK_THRESHOLD_BYTES) {
      return uploadViaChunks(
        file,
        { projectId, durationOrRes, chunkSizeBytes: DEFAULT_CHUNK_SIZE_BYTES },
        onProgress
      );
    }

    try {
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
          body: JSON.stringify({
            uploadId: signed.uploadId,
            ...(durationOrRes ? { durationOrRes } : {}),
          }),
        });

        onProgress?.(100);
        return completed;
      }

      return await studioApiClient.uploadBinaryWithProgress(
        '/api/media/upload',
        file,
        projectId,
        onProgress,
        durationOrRes ? { 'X-Audio-Duration': durationOrRes } : undefined
      );
    } catch (err) {
      if (err instanceof StudioHttpError && err.status === 413 && file.size > FALLBACK_SMALL_CHUNK_BYTES) {
        return uploadViaChunks(
          file,
          { projectId, durationOrRes, chunkSizeBytes: FALLBACK_SMALL_CHUNK_BYTES },
          onProgress
        );
      }
      throw err;
    }
  },

  async replace(
    assetId: string,
    file: File,
    onProgress?: (percent: number) => void
  ): Promise<{ asset: MediaAsset; workspace: Workspace }> {
    const durationOrRes = await detectAudioDurationIfApplicable(file);

    if (file.size > CHUNK_THRESHOLD_BYTES) {
      return uploadViaChunks(
        file,
        { replaceAssetId: assetId, durationOrRes, chunkSizeBytes: DEFAULT_CHUNK_SIZE_BYTES },
        onProgress
      );
    }

    try {
      return await studioApiClient.uploadBinaryWithProgress(
        `/api/media/${assetId}/replace`,
        file,
        undefined,
        onProgress
      );
    } catch (err) {
      if (err instanceof StudioHttpError && err.status === 413 && file.size > FALLBACK_SMALL_CHUNK_BYTES) {
        return uploadViaChunks(
          file,
          { replaceAssetId: assetId, durationOrRes, chunkSizeBytes: FALLBACK_SMALL_CHUNK_BYTES },
          onProgress
        );
      }
      throw err;
    }
  },

  async update(id: string, patch: Partial<MediaAsset>): Promise<MediaAsset> {
    const res = await studioApiClient.request<{ asset: MediaAsset }>(`/api/media/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
    return res.asset;
  },

  async analyze(
    id: string,
    options?: { force?: boolean; locale?: string }
  ): Promise<{
    asset: MediaAsset;
    aiUsage: AIUsage;
    cached?: boolean;
    analysis: {
      tags: string[];
      colorSpace: string;
      summary: string;
      analyzedAt: string;
    };
  }> {
    return studioApiClient.request(`/api/media/${id}/analyze`, {
      method: 'POST',
      body: JSON.stringify({
        ...(options?.force ? { force: true } : {}),
        ...(options?.locale ? { locale: options.locale } : {}),
      }),
    });
  },

  async batchTranscode(input: {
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
    return studioApiClient.request('/api/media/batch-transcode', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  delete(id: string): Promise<{ workspace: Workspace }> {
    return studioApiClient.request(`/api/media/${id}`, { method: 'DELETE' });
  },
};
