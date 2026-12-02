import { afterEach, describe, expect, it, vi } from 'vitest';
import { StudioHttpError, studioApiClient } from '../api/client';
import { mediaService } from './mediaService';

describe('mediaService chunked upload & 413 fallback', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('automatically uploads audio files larger than 2 MB in 2 MB chunks', async () => {
    const largeAudioBytes = new Uint8Array(5 * 1024 * 1024); // 5 MB -> 3 chunks (2MB, 2MB, 1MB)
    const file = new File([largeAudioBytes], 'Master_Orchestra_96k.wav', { type: 'audio/wav' });

    const requestSpy = vi
      .spyOn(studioApiClient, 'request')
      .mockResolvedValueOnce({
        uploadId: 'upl-test-1',
        assetId: 'asset-test-1',
        totalChunks: 3,
        maxUploadBytes: 250 * 1024 * 1024,
      })
      .mockResolvedValueOnce({
        asset: { id: 'asset-test-1', name: 'Master_Orchestra_96k.wav' } as any,
        workspace: { id: 'ws-1' } as any,
      });

    const chunkLengths: number[] = [];
    const chunkSpy = vi
      .spyOn(studioApiClient, 'uploadBlobChunk')
      .mockImplementation(async (_url, blob, onProgress) => {
        chunkLengths.push(blob.size);
        onProgress?.(100);
        return { ok: true };
      });

    const progressUpdates: number[] = [];
    const result = await mediaService.upload(file, undefined, (pct) => progressUpdates.push(pct));

    expect(result.asset.id).toBe('asset-test-1');
    expect(requestSpy).toHaveBeenNthCalledWith(
      1,
      '/api/media/upload-session/init',
      expect.objectContaining({ method: 'POST' })
    );
    expect(requestSpy).toHaveBeenNthCalledWith(
      2,
      '/api/media/upload-session/upl-test-1/complete',
      expect.objectContaining({ method: 'POST' })
    );
    expect(chunkSpy).toHaveBeenCalledTimes(3);
    expect(chunkLengths).toEqual([2 * 1024 * 1024, 2 * 1024 * 1024, 1 * 1024 * 1024]);
    expect(progressUpdates[progressUpdates.length - 1]).toBe(100);
  });

  it('retries automatically with 512 KB chunks when a direct upload receives HTTP 413', async () => {
    const mediumAudioBytes = new Uint8Array(1200 * 1024); // 1.2 MB (under 2 MB threshold, over 512 KB)
    const file = new File([mediumAudioBytes], 'Vocal_Stem.mp3', { type: 'audio/mpeg' });

    vi.spyOn(studioApiClient, 'uploadBinaryWithProgress').mockRejectedValueOnce(
      new StudioHttpError(413, 'Upload failed (413)')
    );

    const requestSpy = vi
      .spyOn(studioApiClient, 'request')
      .mockResolvedValueOnce({
        uploadId: 'upl-fallback-1',
        assetId: 'asset-fallback-1',
        totalChunks: 3,
        maxUploadBytes: 250 * 1024 * 1024,
      })
      .mockResolvedValueOnce({
        asset: { id: 'asset-fallback-1', name: 'Vocal_Stem.mp3' } as any,
        workspace: { id: 'ws-1' } as any,
      });

    const chunkLengths: number[] = [];
    vi.spyOn(studioApiClient, 'uploadBlobChunk').mockImplementation(async (_url, blob) => {
      chunkLengths.push(blob.size);
      return { ok: true };
    });

    const result = await mediaService.upload(file, undefined);

    expect(result.asset.id).toBe('asset-fallback-1');
    expect(requestSpy).toHaveBeenCalledTimes(2);
    expect(chunkLengths).toEqual([512 * 1024, 512 * 1024, 176 * 1024]);
  });

  it('steps down from 2 MB chunks to 512 KB chunks if proxy rejects a 2 MB chunk with HTTP 413', async () => {
    const audioBytes = new Uint8Array(2.5 * 1024 * 1024); // 2.5 MB -> 2 MB chunk hits 413 -> retries 512 KB
    const file = new File([audioBytes], 'Strict_Proxy_Track.aiff', { type: 'audio/aiff' });

    vi.spyOn(studioApiClient, 'request')
      .mockResolvedValueOnce({ uploadId: 'upl-2mb', assetId: 'asset-x', totalChunks: 2 })
      .mockResolvedValueOnce({ uploadId: 'upl-512k', assetId: 'asset-x', totalChunks: 5 })
      .mockResolvedValueOnce({
        asset: { id: 'asset-x', name: 'Strict_Proxy_Track.aiff' } as any,
        workspace: { id: 'ws-1' } as any,
      });

    const chunkSpy = vi
      .spyOn(studioApiClient, 'uploadBlobChunk')
      .mockImplementation(async (url, blob) => {
        if (url.includes('upl-2mb')) {
          throw new StudioHttpError(413, 'Chunk upload failed (413)');
        }
        return { ok: true, size: blob.size };
      });

    const result = await mediaService.upload(file, undefined);
    expect(result.asset.id).toBe('asset-x');
    // 1 failed attempt on 2 MB + 5 succeeded chunks of 512 KB = 6 calls
    expect(chunkSpy).toHaveBeenCalledTimes(6);
  });
});
