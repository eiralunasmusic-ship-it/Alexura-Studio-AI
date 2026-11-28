// @vitest-environment node
import fs from 'fs';
import os from 'os';
import path from 'path';
import type { Server } from 'http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApiApp } from '../../server/app';

describe('Alexura Phase 01 Backend API', () => {
  let tmpDir: string;
  let server: Server;
  let baseUrl: string;

  let tokenA = '';
  let userAId = '';
  let tokenB = '';
  let userBId = '';

  let createdProjectId = '';
  let uploadedAssetId = '';

  async function api(
    endpoint: string,
    options: RequestInit & { token?: string } = {}
  ): Promise<{ status: number; data: any; raw: Response }> {
    const headers = new Headers(options.headers);
    if (options.token) {
      headers.set('Authorization', `Bearer ${options.token}`);
    }
    if (
      options.body &&
      typeof options.body === 'string' &&
      !headers.has('Content-Type')
    ) {
      headers.set('Content-Type', 'application/json');
    }
    const raw = await fetch(`${baseUrl}${endpoint}`, {
      ...options,
      headers,
    });
    const text = await raw.text();
    let data: any = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = text;
    }
    return { status: raw.status, data, raw };
  }

  beforeAll(async () => {
    process.env.ALEXURA_SILENT_LOGS = '1';
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'alexura-backend-test-'));
    process.env.ALEXURA_DATA_DIR = tmpDir;

    const app = createApiApp();
    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const addr = server.address();
        if (addr && typeof addr === 'object') {
          baseUrl = `http://127.0.0.1:${addr.port}`;
        }
        resolve();
      });
    });
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => {
      server?.close(() => resolve());
    });
    if (tmpDir && fs.existsSync(tmpDir)) {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
    delete process.env.ALEXURA_DATA_DIR;
    delete process.env.ALEXURA_SILENT_LOGS;
  });

  it('reports health, migrations, and honest storage status', async () => {
    const res = await api('/api/health');
    expect(res.status).toBe(200);
    expect(res.data.status).toBe('ok');
    expect(res.data.migrationsApplied).toBeGreaterThanOrEqual(2);
    expect(res.data.storage.cloudObjectStorageConfigured).toBe(false);
    expect(res.data.storage.backend).toBe('local-private-vault');
  });

  it('registers two isolated users with personal workspaces and blocks unauthenticated requests', async () => {
    const unauth = await api('/api/projects');
    expect(unauth.status).toBe(401);

    const regA = await api('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        email: 'director.a@alexura.test',
        password: 'password123',
        name: 'Director Alpha',
        studioName: 'Alpha Film House',
      }),
    });
    expect(regA.status).toBe(201);
    expect(regA.data.token).toBeTruthy();
    expect(regA.data.workspace.ownerId).toBe(regA.data.user.id);
    tokenA = regA.data.token;
    userAId = regA.data.user.id;

    const regB = await api('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        email: 'director.b@alexura.test',
        password: 'password123',
        name: 'Director Beta',
        studioName: 'Beta Color Lab',
      }),
    });
    expect(regB.status).toBe(201);
    tokenB = regB.data.token;
    userBId = regB.data.user.id;
    expect(userAId).not.toBe(userBId);
  });

  it('validates project inputs and supports full Project CRUD + pagination', async () => {
    const badCreate = await api('/api/projects', {
      method: 'POST',
      token: tokenA,
      body: JSON.stringify({ title: '' }),
    });
    expect(badCreate.status).toBe(400);

    // Create 3 projects for User A (even if client attempts to spoof ownerId)
    for (let i = 1; i <= 3; i++) {
      const created = await api('/api/projects', {
        method: 'POST',
        token: tokenA,
        body: JSON.stringify({
          title: `Cyber Sonata Reel ${i}`,
          description: `Scene reel ${i}`,
          ownerId: userBId, // ignored / stripped by server validation & ownership binding
          interface_locale: 'fr',
          song_language: 'fr',
          lyrics_language: 'fr',
          output_subtitle_language: 'en',
          aspectRatio: '16:9',
          resolution: '3840 × 2160',
          fps: '24.000 FPS',
          bpm: 120 + i,
        }),
      });
      expect(created.status).toBe(201);
      expect(created.data.project.ownerId).toBe(userAId);
      if (i === 1) {
        createdProjectId = created.data.project.id;
      }
    }

    // Paginated listing
    const page1 = await api('/api/projects?page=1&limit=2', { token: tokenA });
    expect(page1.status).toBe(200);
    expect(page1.data.projects).toHaveLength(2);
    expect(page1.data.pagination).toMatchObject({
      page: 1,
      limit: 2,
      total: 3,
      totalPages: 2,
      hasNext: true,
      hasPrev: false,
    });

    const page2 = await api('/api/projects?page=2&limit=2', { token: tokenA });
    expect(page2.status).toBe(200);
    expect(page2.data.projects).toHaveLength(1);
    expect(page2.data.pagination.hasNext).toBe(false);
    expect(page2.data.pagination.hasPrev).toBe(true);

    // Get single project
    const fetched = await api(`/api/projects/${createdProjectId}`, { token: tokenA });
    expect(fetched.status).toBe(200);
    expect(fetched.data.project.id).toBe(createdProjectId);
    expect(fetched.data.settings.interface_locale).toBe('fr');

    // Patch project
    const patched = await api(`/api/projects/${createdProjectId}`, {
      method: 'PATCH',
      token: tokenA,
      body: JSON.stringify({
        title: 'Cyber Sonata Reel 1 (Director Cut)',
        output_subtitle_language: 'zh-CN',
      }),
    });
    expect(patched.status).toBe(200);
    expect(patched.data.project.title).toBe('Cyber Sonata Reel 1 (Director Cut)');
    expect(patched.data.project.output_subtitle_language).toBe('zh-CN');

    // Duplicate & Archive & Delete duplicate
    const duplicated = await api(`/api/projects/${createdProjectId}/duplicate`, {
      method: 'POST',
      token: tokenA,
    });
    expect(duplicated.status).toBe(201);
    const dupId = duplicated.data.project.id;
    expect(duplicated.data.project.title).toContain('(Copy)');

    const archived = await api(`/api/projects/${dupId}/archive`, {
      method: 'POST',
      token: tokenA,
      body: JSON.stringify({ reason: 'Test archive' }),
    });
    expect(archived.status).toBe(200);
    expect(archived.data.project.status).toBe('Archived');

    const deletedDup = await api(`/api/projects/${dupId}`, {
      method: 'DELETE',
      token: tokenA,
    });
    expect(deletedDup.status).toBe(200);

    const missingDup = await api(`/api/projects/${dupId}`, { token: tokenA });
    expect(missingDup.status).toBe(404);
  });

  it('enforces signed media upload limits, tamper checks, listing, streaming, and deletion', async () => {
    // Reject oversized upload (> 50 MB)
    const tooLarge = await api(`/api/projects/${createdProjectId}/media/upload-url`, {
      method: 'POST',
      token: tokenA,
      body: JSON.stringify({
        filename: 'huge.wav',
        mimeType: 'audio/wav',
        sizeBytes: 60 * 1024 * 1024,
      }),
    });
    expect(tooLarge.status).toBe(413);

    // Reject unsupported extension
    const badExt = await api(`/api/projects/${createdProjectId}/media/upload-url`, {
      method: 'POST',
      token: tokenA,
      body: JSON.stringify({
        filename: 'malware.exe',
        mimeType: 'application/octet-stream',
        sizeBytes: 1024,
      }),
    });
    expect(badExt.status).toBe(400);

    // Request valid signed upload URL
    const samplePayload = Buffer.from('RIFF_ALEXURA_TEST_AUDIO_STEM_DATA_96KHZ');
    const urlRes = await api(`/api/projects/${createdProjectId}/media/upload-url`, {
      method: 'POST',
      token: tokenA,
      body: JSON.stringify({
        filename: 'lead-vocals.wav',
        mimeType: 'audio/wav',
        sizeBytes: samplePayload.length,
      }),
    });
    expect(urlRes.status).toBe(201);
    const { uploadId, assetId, uploadUrl } = urlRes.data;
    expect(uploadUrl).toContain(`/api/media/upload-signed/${uploadId}`);
    uploadedAssetId = assetId;

    // Tampered signature must fail
    const tampered = await api(`${uploadUrl}tamper`, {
      method: 'PUT',
      headers: { 'Content-Type': 'audio/wav' },
      body: samplePayload,
    });
    expect(tampered.status).toBe(403);

    // Real signed PUT upload
    const putRes = await api(uploadUrl, {
      method: 'PUT',
      headers: { 'Content-Type': 'audio/wav' },
      body: samplePayload,
    });
    expect(putRes.status).toBe(200);
    expect(putRes.data.ok).toBe(true);

    // Complete upload
    const completeRes = await api(`/api/projects/${createdProjectId}/media/complete`, {
      method: 'POST',
      token: tokenA,
      body: JSON.stringify({ uploadId }),
    });
    expect(completeRes.status).toBe(200);
    expect(completeRes.data.asset.id).toBe(uploadedAssetId);
    expect(completeRes.data.asset.status).toBe('Synced');

    // Replay complete on same uploadId must fail
    const replayRes = await api(`/api/projects/${createdProjectId}/media/complete`, {
      method: 'POST',
      token: tokenA,
      body: JSON.stringify({ uploadId }),
    });
    expect(replayRes.status).toBe(409);

    // List project media
    const mediaList = await api(`/api/projects/${createdProjectId}/media`, {
      token: tokenA,
    });
    expect(mediaList.status).toBe(200);
    expect(mediaList.data.mediaAssets.some((a: any) => a.id === uploadedAssetId)).toBe(true);

    // Stream uploaded file via authenticated endpoint
    const fileRes = await fetch(`${baseUrl}/api/media/${uploadedAssetId}/file`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    expect(fileRes.status).toBe(200);
    const streamedBytes = Buffer.from(await fileRes.arrayBuffer());
    expect(streamedBytes.equals(samplePayload)).toBe(true);
  });

  it('blocks cross-user project, media, and preferences access', async () => {
    const userBProjects = await api('/api/projects', { token: tokenB });
    expect(userBProjects.status).toBe(200);
    expect(userBProjects.data.projects).toHaveLength(0);

    const bGetA = await api(`/api/projects/${createdProjectId}`, { token: tokenB });
    expect(bGetA.status).toBe(403);

    const bPatchA = await api(`/api/projects/${createdProjectId}`, {
      method: 'PATCH',
      token: tokenB,
      body: JSON.stringify({ title: 'Hijacked Title' }),
    });
    expect(bPatchA.status).toBe(403);

    const bDeleteA = await api(`/api/projects/${createdProjectId}`, {
      method: 'DELETE',
      token: tokenB,
    });
    expect(bDeleteA.status).toBe(403);

    const bUploadUrlA = await api(`/api/projects/${createdProjectId}/media/upload-url`, {
      method: 'POST',
      token: tokenB,
      body: JSON.stringify({
        filename: 'intruder.wav',
        mimeType: 'audio/wav',
        sizeBytes: 128,
      }),
    });
    expect(bDeleteA.status).toBe(403);
    expect(bUploadUrlA.status).toBe(403);

    const bListMediaA = await api(`/api/projects/${createdProjectId}/media`, {
      token: tokenB,
    });
    expect(bListMediaA.status).toBe(403);

    const bStreamA = await api(`/api/media/${uploadedAssetId}/file`, {
      token: tokenB,
    });
    expect(bStreamA.status).toBe(403);

    const bDeleteMediaA = await api(`/api/media/${uploadedAssetId}`, {
      method: 'DELETE',
      token: tokenB,
    });
    expect(bDeleteMediaA.status).toBe(403);

    // Preferences isolation per user
    const prefUpdateA = await api('/api/preferences', {
      method: 'PATCH',
      token: tokenA,
      body: JSON.stringify({ language: 'zh-CN', gpuAcceleration: false }),
    });
    expect(prefUpdateA.status).toBe(200);
    expect(prefUpdateA.data.preferences.language).toBe('zh-CN');

    const prefGetB = await api('/api/preferences', { token: tokenB });
    expect(prefGetB.status).toBe(200);
    expect(prefGetB.data.preferences.language).toBe('en');
    expect(prefGetB.data.preferences.gpuAcceleration).toBe(true);
  });

  it('persists data across logout, server restart, and re-login, and deletes media cleanly', async () => {
    // Delete uploaded media cleanly first? Wait: test persistence before & after restart!
    // Restart Express app pointing at same ALEXURA_DATA_DIR
    await new Promise<void>((resolve) => server.close(() => resolve()));
    const freshApp = createApiApp();
    await new Promise<void>((resolve) => {
      server = freshApp.listen(0, '127.0.0.1', () => {
        const addr = server.address();
        if (addr && typeof addr === 'object') {
          baseUrl = `http://127.0.0.1:${addr.port}`;
        }
        resolve();
      });
    });

    // Logout & re-login as User A
    const logoutRes = await api('/api/auth/logout', { method: 'POST', token: tokenA });
    expect(logoutRes.status).toBe(200);

    const loginRes = await api('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: 'director.a@alexura.test',
        password: 'password123',
      }),
    });
    expect(loginRes.status).toBe(200);
    const freshTokenA = loginRes.data.token;

    const projectsAfterRestart = await api('/api/projects', { token: freshTokenA });
    expect(projectsAfterRestart.status).toBe(200);
    expect(
      projectsAfterRestart.data.projects.some(
        (p: any) =>
          p.id === createdProjectId && p.title === 'Cyber Sonata Reel 1 (Director Cut)'
      )
    ).toBe(true);

    const prefsAfterRestart = await api('/api/preferences', { token: freshTokenA });
    expect(prefsAfterRestart.status).toBe(200);
    expect(prefsAfterRestart.data.preferences.language).toBe('zh-CN');
    expect(prefsAfterRestart.data.preferences.gpuAcceleration).toBe(false);

    // Media file still streams after restart
    const mediaStreamAfterRestart = await api(`/api/media/${uploadedAssetId}/file`, {
      token: freshTokenA,
    });
    expect(mediaStreamAfterRestart.status).toBe(200);

    // Delete media cleanly
    const delMedia = await api(`/api/media/${uploadedAssetId}`, {
      method: 'DELETE',
      token: freshTokenA,
    });
    expect(delMedia.status).toBe(200);

    const mediaAfterDelete = await api(`/api/media/${uploadedAssetId}/file`, {
      token: freshTokenA,
    });
    expect(mediaAfterDelete.status).toBe(404);
  });
});
