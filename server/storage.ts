import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { MediaAsset } from '../src/types/studio';
import { MAX_UPLOAD_BYTES } from './validation';

export const ALLOWED_MEDIA_EXTENSIONS: Record<
  string,
  { category: MediaAsset['category']; mime: string; codec: string }
> = {
  wav: { category: 'Audio Stems', mime: 'audio/wav', codec: 'PCM 24-bit / 96kHz' },
  mp3: { category: 'Audio Stems', mime: 'audio/mpeg', codec: 'MPEG-1 Layer 3 320kbps' },
  flac: { category: 'Audio Stems', mime: 'audio/flac', codec: 'FLAC Lossless 24-bit' },
  aiff: { category: 'Audio Stems', mime: 'audio/aiff', codec: 'AIFF Uncompressed' },
  m4a: { category: 'Audio Stems', mime: 'audio/mp4', codec: 'AAC / ALAC 48kHz' },
  ogg: { category: 'Audio Stems', mime: 'audio/ogg', codec: 'Ogg Vorbis' },
  mp4: { category: 'Video Plates', mime: 'video/mp4', codec: 'H.264 / HEVC 10-bit' },
  mov: { category: 'Video Plates', mime: 'video/quicktime', codec: 'ProRes 422 HQ' },
  webm: { category: 'Video Plates', mime: 'video/webm', codec: 'VP9 / AV1 Alpha' },
  png: { category: 'Image Keyframes', mime: 'image/png', codec: 'PNG 16-bit RGBA' },
  jpg: { category: 'Image Keyframes', mime: 'image/jpeg', codec: 'JPEG sRGB/P3' },
  jpeg: { category: 'Image Keyframes', mime: 'image/jpeg', codec: 'JPEG sRGB/P3' },
  webp: { category: 'Image Keyframes', mime: 'image/webp', codec: 'WebP Lossless' },
  tif: { category: 'Image Keyframes', mime: 'image/tiff', codec: 'TIFF 16-bit' },
  exr: { category: '3D / Depth', mime: 'application/octet-stream', codec: 'OpenEXR 32-bit Float' },
  obj: { category: '3D / Depth', mime: 'text/plain', codec: 'Wavefront 3D Mesh' },
  usdz: { category: '3D / Depth', mime: 'model/vnd.usdz+zip', codec: 'Apple USDZ Scene' },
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
  const raw = path.basename(filename).split('.').pop()?.toLowerCase() || '';
  return raw.replace(/[^a-z0-9]/g, '');
}

export function sanitizeOriginalFilename(filename: string): string {
  return path.basename(filename).replace(/[^\w.\-() ]+/g, '_').slice(0, 255) || 'upload.bin';
}

export function resolveSafeMediaPath(mediaDir: string, storageKey: string): string | null {
  if (!fs.existsSync(mediaDir)) {
    fs.mkdirSync(mediaDir, { recursive: true });
  }
  const safeBase = path.basename(storageKey);
  if (!safeBase || safeBase !== storageKey && !storageKey.endsWith(`/${safeBase}`)) {
    // Require exact basename match or clean project/asset key with safe basename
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
  if (buffer.length > MAX_UPLOAD_BYTES) {
    throw new Error('File exceeds 50 MB server limit.');
  }
  const safePath = resolveSafeMediaPath(mediaDir, storageKey);
  if (!safePath) {
    throw new Error('Invalid storage target path.');
  }
  fs.writeFileSync(safePath, buffer);
  const md5 = crypto.createHash('md5').update(buffer).digest('hex');
  return { md5, sizeBytes: buffer.length };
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
