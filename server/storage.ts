import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { MediaAsset } from '../src/types/studio';
import { MAX_UPLOAD_BYTES } from './validation';

export interface MediaExtensionSpec {
  category: MediaAsset['category'];
  mime: string;
  codec: string;
}

export const ALLOWED_MEDIA_EXTENSIONS: Record<string, MediaExtensionSpec> = {
  wav: { category: 'Audio Stems', mime: 'audio/wav', codec: 'PCM / WAV Studio Audio' },
  wave: { category: 'Audio Stems', mime: 'audio/wav', codec: 'PCM / WAV Studio Audio' },
  bwf: { category: 'Audio Stems', mime: 'audio/wav', codec: 'Broadcast Wave Audio' },
  mp3: { category: 'Audio Stems', mime: 'audio/mpeg', codec: 'MPEG-1 Layer 3 Audio' },
  mpga: { category: 'Audio Stems', mime: 'audio/mpeg', codec: 'MPEG Audio Stream' },
  mp2: { category: 'Audio Stems', mime: 'audio/mpeg', codec: 'MPEG-1 Layer 2 Audio' },
  flac: { category: 'Audio Stems', mime: 'audio/flac', codec: 'FLAC Lossless 24-bit' },
  aiff: { category: 'Audio Stems', mime: 'audio/aiff', codec: 'AIFF Uncompressed' },
  aif: { category: 'Audio Stems', mime: 'audio/aiff', codec: 'AIFF Uncompressed' },
  aifc: { category: 'Audio Stems', mime: 'audio/aiff', codec: 'AIFF-C Compressed Audio' },
  m4a: { category: 'Audio Stems', mime: 'audio/mp4', codec: 'AAC / ALAC 48kHz' },
  m4b: { category: 'Audio Stems', mime: 'audio/mp4', codec: 'MPEG-4 Audio Track' },
  m4r: { category: 'Audio Stems', mime: 'audio/mp4', codec: 'MPEG-4 Audio Ringtone' },
  alac: { category: 'Audio Stems', mime: 'audio/mp4', codec: 'Apple Lossless (ALAC)' },
  aac: { category: 'Audio Stems', mime: 'audio/aac', codec: 'AAC Advanced Audio' },
  adts: { category: 'Audio Stems', mime: 'audio/aac', codec: 'AAC ADTS Audio' },
  ogg: { category: 'Audio Stems', mime: 'audio/ogg', codec: 'Ogg Vorbis' },
  oga: { category: 'Audio Stems', mime: 'audio/ogg', codec: 'Ogg Audio' },
  opus: { category: 'Audio Stems', mime: 'audio/opus', codec: 'Opus Audio' },
  spx: { category: 'Audio Stems', mime: 'audio/ogg', codec: 'Ogg Speex' },
  wma: { category: 'Audio Stems', mime: 'audio/x-ms-wma', codec: 'Windows Media Audio' },
  weba: { category: 'Audio Stems', mime: 'audio/webm', codec: 'WebM Audio' },
  caf: { category: 'Audio Stems', mime: 'audio/x-caf', codec: 'Apple Core Audio (CAF)' },
  amr: { category: 'Audio Stems', mime: 'audio/amr', codec: 'AMR Audio' },
  ac3: { category: 'Audio Stems', mime: 'audio/ac3', codec: 'Dolby Digital AC-3' },
  mid: { category: 'Audio Stems', mime: 'audio/midi', codec: 'MIDI Sequence' },
  midi: { category: 'Audio Stems', mime: 'audio/midi', codec: 'MIDI Sequence' },
  mp4: { category: 'Video Plates', mime: 'video/mp4', codec: 'H.264 / HEVC 10-bit' },
  mov: { category: 'Video Plates', mime: 'video/quicktime', codec: 'ProRes 422 HQ' },
  webm: { category: 'Video Plates', mime: 'video/webm', codec: 'VP9 / AV1 Alpha' },
  png: { category: 'Image Keyframes', mime: 'image/png', codec: 'PNG 16-bit RGBA' },
  jpg: { category: 'Image Keyframes', mime: 'image/jpeg', codec: 'JPEG sRGB/P3' },
  jpeg: { category: 'Image Keyframes', mime: 'image/jpeg', codec: 'JPEG sRGB/P3' },
  webp: { category: 'Image Keyframes', mime: 'image/webp', codec: 'WebP Lossless' },
  tif: { category: 'Image Keyframes', mime: 'image/tiff', codec: 'TIFF 16-bit' },
  tiff: { category: 'Image Keyframes', mime: 'image/tiff', codec: 'TIFF 16-bit' },
  exr: { category: '3D / Depth', mime: 'application/octet-stream', codec: 'OpenEXR 32-bit Float' },
  obj: { category: '3D / Depth', mime: 'text/plain', codec: 'Wavefront 3D Mesh' },
  usdz: { category: '3D / Depth', mime: 'model/vnd.usdz+zip', codec: 'Apple USDZ Scene' },
};

const MIME_TO_EXT_MAP: Record<string, string> = {
  'audio/wav': 'wav',
  'audio/x-wav': 'wav',
  'audio/vnd.wave': 'wav',
  'audio/wave': 'wav',
  'audio/mpeg': 'mp3',
  'audio/mp3': 'mp3',
  'audio/mpeg3': 'mp3',
  'audio/x-mpeg-3': 'mp3',
  'audio/flac': 'flac',
  'audio/x-flac': 'flac',
  'audio/aiff': 'aiff',
  'audio/x-aiff': 'aiff',
  'audio/mp4': 'm4a',
  'audio/x-m4a': 'm4a',
  'audio/aac': 'aac',
  'audio/x-aac': 'aac',
  'audio/aacp': 'aac',
  'audio/ogg': 'ogg',
  'application/ogg': 'ogg',
  'application/x-ogg': 'ogg',
  'audio/opus': 'opus',
  'audio/webm': 'weba',
  'audio/x-ms-wma': 'wma',
  'audio/x-caf': 'caf',
  'audio/amr': 'amr',
  'audio/ac3': 'ac3',
  'audio/midi': 'mid',
  'audio/x-midi': 'mid',
  'video/mp4': 'mp4',
  'video/quicktime': 'mov',
  'video/webm': 'webm',
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/tiff': 'tif',
};

export interface PendingUploadRecord {
  uploadId: string;
  assetId: string;
  userId: string;
  projectId: string;
  workspaceId: string;
  filename: string;
  ext: string;
  mimeType: string;
  declaredSizeBytes: number;
  actualSizeBytes?: number;
  md5?: string;
  storageKey: string;
  expiresAt: number;
  uploaded: boolean;
  used: boolean;
  createdAt: string;
  chunked?: boolean;
  totalChunks?: number;
  receivedChunkIndices?: number[];
  replaceAssetId?: string;
  durationOrRes?: string;
}

export interface StorageBackendStatus {
  configured: boolean;
  backend: 'local-private-vault';
  cloudObjectStorageConfigured: boolean;
  maxUploadBytes: number;
}

const UPLOAD_SIGNING_SECRET =
  process.env.OBJECT_STORAGE_SIGNING_SECRET ||
  process.env.SESSION_SECRET ||
  crypto.randomBytes(32).toString('hex');

export function getSafeExt(filename: string): string {
  const base = path.basename(filename);
  const dotIdx = base.lastIndexOf('.');
  if (dotIdx <= 0 || dotIdx === base.length - 1) return '';
  return base
    .slice(dotIdx + 1)
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

export function resolveMediaSpec(
  filename: string,
  mimeType?: string
): { ext: string; spec: MediaExtensionSpec } | null {
  const ext = getSafeExt(filename);
  if (ext && ALLOWED_MEDIA_EXTENSIONS[ext]) {
    return { ext, spec: ALLOWED_MEDIA_EXTENSIONS[ext] };
  }

  const normalizedMime = (mimeType || '').trim().toLowerCase().split(';')[0];
  if (!normalizedMime) return null;

  const mappedExt = MIME_TO_EXT_MAP[normalizedMime];
  if (mappedExt && ALLOWED_MEDIA_EXTENSIONS[mappedExt]) {
    return {
      ext: ext || mappedExt,
      spec: ALLOWED_MEDIA_EXTENSIONS[mappedExt],
    };
  }

  if (normalizedMime.startsWith('audio/')) {
    return {
      ext: ext || 'audio',
      spec: {
        category: 'Audio Stems',
        mime: normalizedMime,
        codec: `Audio Stream (${normalizedMime.replace('audio/', '').toUpperCase()})`,
      },
    };
  }

  if (normalizedMime.startsWith('video/')) {
    return {
      ext: ext || 'mp4',
      spec: {
        category: 'Video Plates',
        mime: normalizedMime,
        codec: `Video Stream (${normalizedMime.replace('video/', '').toUpperCase()})`,
      },
    };
  }

  if (normalizedMime.startsWith('image/')) {
    return {
      ext: ext || 'png',
      spec: {
        category: 'Image Keyframes',
        mime: normalizedMime,
        codec: `Image (${normalizedMime.replace('image/', '').toUpperCase()})`,
      },
    };
  }

  return null;
}

export function sanitizeOriginalFilename(filename: string): string {
  const base = path
    .basename(filename)
    .replace(/[\\/:*?"<>|\x00-\x1f]+/g, '_')
    .trim()
    .slice(0, 255);
  return base || 'upload.bin';
}

export function resolveSafeMediaPath(mediaDir: string, storageKey: string): string | null {
  if (!fs.existsSync(mediaDir)) {
    fs.mkdirSync(mediaDir, { recursive: true });
  }
  const safeBase = path.basename(storageKey);
  if (!safeBase || (safeBase !== storageKey && !storageKey.endsWith(`/${safeBase}`))) {
    const normalized = storageKey.replace(/\\/g, '/');
    if (normalized.includes('..')) return null;
  }
  const resolved = path.resolve(mediaDir, safeBase);
  if (!resolved.startsWith(mediaDir + path.sep)) {
    return null;
  }
  return resolved;
}

export function computeUploadSignature(input: {
  uploadId: string;
  userId: string;
  projectId: string;
  storageKey: string;
  declaredSizeBytes: number;
  expiresAt: number;
}): string {
  const payload = `${input.uploadId}:${input.userId}:${input.projectId}:${input.storageKey}:${input.declaredSizeBytes}:${input.expiresAt}`;
  return crypto
    .createHmac('sha256', UPLOAD_SIGNING_SECRET)
    .update(payload)
    .digest('base64url');
}

export function verifyUploadSignature(
  pending: PendingUploadRecord,
  expParam: string | undefined,
  sigParam: string | undefined
): { ok: true } | { ok: false; reason: string } {
  if (!expParam || !sigParam) {
    return { ok: false, reason: 'Missing upload signature or expiration.' };
  }
  const expNum = Number(expParam);
  if (!Number.isFinite(expNum) || expNum !== pending.expiresAt) {
    return { ok: false, reason: 'Upload URL expiration mismatch.' };
  }
  if (Date.now() > expNum) {
    return { ok: false, reason: 'Signed upload URL has expired.' };
  }
  const expectedSig = computeUploadSignature({
    uploadId: pending.uploadId,
    userId: pending.userId,
    projectId: pending.projectId,
    storageKey: pending.storageKey,
    declaredSizeBytes: pending.declaredSizeBytes,
    expiresAt: pending.expiresAt,
  });
  const sigBuf = Buffer.from(sigParam);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return { ok: false, reason: 'Invalid upload URL signature.' };
  }
  return { ok: true };
}

export function buildSignedUploadUrl(pending: PendingUploadRecord): string {
  const sig = computeUploadSignature({
    uploadId: pending.uploadId,
    userId: pending.userId,
    projectId: pending.projectId,
    storageKey: pending.storageKey,
    declaredSizeBytes: pending.declaredSizeBytes,
    expiresAt: pending.expiresAt,
  });
  return `/api/media/upload-signed/${pending.uploadId}?exp=${pending.expiresAt}&sig=${encodeURIComponent(sig)}`;
}

export function writePrivateMediaBinary(
  mediaDir: string,
  storageKey: string,
  buffer: Buffer
): { md5: string; sizeBytes: number } {
  if (buffer.length === 0) {
    throw new Error('Uploaded file is empty.');
  }
  const maxMb = Math.round(MAX_UPLOAD_BYTES / (1024 * 1024));
  if (buffer.length > MAX_UPLOAD_BYTES) {
    throw new Error(`File exceeds ${maxMb} MB server limit.`);
  }
  const safePath = resolveSafeMediaPath(mediaDir, storageKey);
  if (!safePath) {
    throw new Error('Invalid storage target path.');
  }
  fs.writeFileSync(safePath, buffer);
  const md5 = crypto.createHash('md5').update(buffer).digest('hex');
  return { md5, sizeBytes: buffer.length };
}

function resolveChunkDir(mediaDir: string, uploadId: string): string | null {
  if (!/^upl-[a-zA-Z0-9_-]+$/.test(uploadId)) {
    return null;
  }
  const baseChunksDir = path.resolve(mediaDir, '.chunks');
  const targetDir = path.resolve(baseChunksDir, uploadId);
  if (!targetDir.startsWith(baseChunksDir + path.sep)) {
    return null;
  }
  return targetDir;
}

export function writeMediaChunk(
  mediaDir: string,
  uploadId: string,
  chunkIndex: number,
  buffer: Buffer
): number {
  if (!Number.isInteger(chunkIndex) || chunkIndex < 0) {
    throw new Error('Invalid chunk index.');
  }
  if (buffer.length === 0) {
    throw new Error('Chunk payload is empty.');
  }
  const chunkDir = resolveChunkDir(mediaDir, uploadId);
  if (!chunkDir) {
    throw new Error('Invalid upload session identifier.');
  }
  fs.mkdirSync(chunkDir, { recursive: true });
  const chunkPath = path.join(chunkDir, `part-${String(chunkIndex).padStart(6, '0')}`);
  fs.writeFileSync(chunkPath, buffer);
  return buffer.length;
}

export function cleanupMediaChunks(mediaDir: string, uploadId: string): void {
  const chunkDir = resolveChunkDir(mediaDir, uploadId);
  if (chunkDir && fs.existsSync(chunkDir)) {
    fs.rmSync(chunkDir, { recursive: true, force: true });
  }
}

export function assembleMediaChunks(
  mediaDir: string,
  uploadId: string,
  totalChunks: number,
  targetStorageKey: string
): { md5: string; sizeBytes: number } {
  const chunkDir = resolveChunkDir(mediaDir, uploadId);
  if (!chunkDir || !fs.existsSync(chunkDir)) {
    throw new Error('Chunk staging directory not found.');
  }
  const safePath = resolveSafeMediaPath(mediaDir, targetStorageKey);
  if (!safePath) {
    throw new Error('Invalid storage target path.');
  }

  const maxMb = Math.round(MAX_UPLOAD_BYTES / (1024 * 1024));
  const hash = crypto.createHash('md5');
  let totalBytes = 0;
  const fd = fs.openSync(safePath, 'w');

  try {
    for (let i = 0; i < totalChunks; i++) {
      const chunkPath = path.join(chunkDir, `part-${String(i).padStart(6, '0')}`);
      if (!fs.existsSync(chunkPath)) {
        throw new Error(`Missing upload chunk ${i + 1} of ${totalChunks}.`);
      }
      const chunkBuf = fs.readFileSync(chunkPath);
      totalBytes += chunkBuf.length;
      if (totalBytes > MAX_UPLOAD_BYTES) {
        throw new Error(`File exceeds ${maxMb} MB server limit.`);
      }
      hash.update(chunkBuf);
      fs.writeSync(fd, chunkBuf);
    }
  } catch (err) {
    fs.closeSync(fd);
    if (fs.existsSync(safePath)) {
      fs.unlinkSync(safePath);
    }
    throw err;
  }

  fs.closeSync(fd);
  if (totalBytes === 0) {
    if (fs.existsSync(safePath)) {
      fs.unlinkSync(safePath);
    }
    throw new Error('Uploaded file is empty.');
  }

  cleanupMediaChunks(mediaDir, uploadId);
  return { md5: hash.digest('hex'), sizeBytes: totalBytes };
}

export function deletePrivateMediaBinary(mediaDir: string, storageKey: string): void {
  const safePath = resolveSafeMediaPath(mediaDir, storageKey);
  if (safePath && fs.existsSync(safePath)) {
    fs.unlinkSync(safePath);
  }
}

export function getStorageStatus(): StorageBackendStatus {
  const hasExternalBucket = Boolean(
    process.env.OBJECT_STORAGE_BUCKET &&
      process.env.OBJECT_STORAGE_ACCESS_KEY_ID &&
      process.env.OBJECT_STORAGE_SECRET_ACCESS_KEY
  );
  return {
    configured: hasExternalBucket,
    backend: 'local-private-vault',
    cloudObjectStorageConfigured: hasExternalBucket,
    maxUploadBytes: MAX_UPLOAD_BYTES,
  };
}
