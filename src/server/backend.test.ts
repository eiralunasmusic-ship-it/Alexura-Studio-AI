// @vitest-environment node
import fs from 'fs';
import os from 'os';
import path from 'path';
import type { Server } from 'http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApiApp, setSubtitleGeneratorForTests } from '../../server/app';
import { resetMonitoringTelemetryForTests } from '../../server/logger';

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
    resetMonitoringTelemetryForTests();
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
    // Reject oversized upload (> 250 MB)
    const tooLarge = await api(`/api/projects/${createdProjectId}/media/upload-url`, {
      method: 'POST',
      token: tokenA,
      body: JSON.stringify({
        filename: 'huge.wav',
        mimeType: 'audio/wav',
        sizeBytes: 260 * 1024 * 1024,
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

    // Direct upload supports all audio formats (.aif, .aac, .opus, .wma), accented names, raw % headers, and extensionless MIME fallback
    for (const track of [
      { name: "Chanson_d'été.caf", headerName: encodeURIComponent("Chanson_d'été.caf"), mime: 'audio/x-caf' },
      { name: 'Mix_100%.aac', headerName: 'Mix_100%.aac', mime: 'audio/aac' },
      { name: 'Vocal_Take.aif', headerName: 'Vocal_Take.aif', mime: 'audio/aiff' },
      { name: 'Beat_Master.opus', headerName: 'Beat_Master.opus', mime: 'audio/opus' },
      { name: 'Mobile_Voice_Note', headerName: 'Mobile_Voice_Note', mime: 'audio/mpeg' },
    ]) {
      const up = await fetch(`${baseUrl}/api/media/upload`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${tokenA}`,
          'Content-Type': track.mime,
          'X-File-Name': track.headerName,
          'X-Audio-Duration': '03:15',
        },
        body: Buffer.from(`AUDIO_DATA_${track.headerName}`),
      });
      expect(up.status).toBe(201);
      const upJson = await up.json();
      expect(upJson.asset.category).toBe('Audio Stems');
      expect(upJson.asset.durationOrRes).toBe('03:15');
    }

    // Creating a project with pre-uploaded audioAssetId links that audio asset to the project
    const preUpload = await fetch(`${baseUrl}/api/media/upload`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${tokenA}`,
        'Content-Type': 'audio/aac',
        'X-File-Name': encodeURIComponent('Prelinked_Master.aac'),
        'X-Audio-Duration': '04:05',
      },
      body: Buffer.from('AAC_MASTER_BYTES'),
    });
    expect(preUpload.status).toBe(201);
    const preAsset = (await preUpload.json()).asset;

    const projWithAudio = await api('/api/projects', {
      method: 'POST',
      token: tokenA,
      body: JSON.stringify({
        title: 'Audio Linked Production',
        audioTrack: preAsset.name,
        audioAssetId: preAsset.id,
        duration: '04:05',
        bpm: 124,
      }),
    });
    expect(projWithAudio.status).toBe(201);
    const linkedList = await api(`/api/projects/${projWithAudio.data.project.id}/media`, {
      token: tokenA,
    });
    expect(linkedList.status).toBe(200);
    expect(linkedList.data.mediaAssets.some((a: any) => a.id === preAsset.id)).toBe(true);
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

  it('exposes authenticated /api/monitoring/stats telemetry and enforces Zod validation on studio mutations', async () => {
    const unauthStats = await api('/api/monitoring/stats');
    expect(unauthStats.status).toBe(401);

    // Trigger an intentional 400 validation failure and check monitoring stats reflect recent 4xx errors
    const badCue = await api('/api/timeline/cues', {
      method: 'POST',
      token: tokenA,
      body: JSON.stringify({ label: '', progressPct: 500 }),
    });
    expect(badCue.status).toBe(400);

    const badAudit = await api('/api/governance/audit', {
      method: 'POST',
      token: tokenA,
      body: JSON.stringify({ category: 'invalid_category' }),
    });
    expect(badAudit.status).toBe(400);

    const badRenderJob = await api('/api/render-jobs', {
      method: 'POST',
      token: tokenA,
      body: JSON.stringify({ progress: 999 }),
    });
    expect(badRenderJob.status).toBe(400);

    const statsRes = await api('/api/monitoring/stats', { token: tokenA });
    expect(statsRes.status).toBe(200);
    expect(statsRes.data.status).toBe('ok');
    expect(typeof statsRes.data.uptimeSec).toBe('number');
    expect(statsRes.data.memory.rssBytes).toBeGreaterThan(0);
    expect(statsRes.data.memory.heapUsedMb).toBeGreaterThan(0);
    expect(statsRes.data.connections.enginePool.maxWorkers).toBe(16);
    expect(statsRes.data.requests.totalApiRequests).toBeGreaterThan(0);
    expect(statsRes.data.errors.recent4xxCount).toBeGreaterThanOrEqual(3);
    expect(Array.isArray(statsRes.data.errors.recentErrors)).toBe(true);
    expect(JSON.stringify(statsRes.data)).not.toContain('passwordHash');
    expect(JSON.stringify(statsRes.data)).not.toContain(tokenA);
  });

  it('supports chunked audio uploads, lossless reassembly, replacement, and rejects invalid/cross-user chunk access', async () => {
    // 1. Rejects files exceeding 250 MB limit cleanly with 413
    const oversizedInit = await api('/api/media/upload-session/init', {
      method: 'POST',
      token: tokenA,
      body: JSON.stringify({
        filename: 'Massive_Orchestra_Master.wav',
        mimeType: 'audio/wav',
        sizeBytes: 260 * 1024 * 1024,
        totalChunks: 130,
      }),
    });
    expect(oversizedInit.status).toBe(413);
    expect(oversizedInit.data.code).toBe('FILE_TOO_LARGE');

    // 2. Initialize a 3-chunk upload session for an audio master track
    const chunk0 = Buffer.from('RIFF_PART0_HEADER_DATA_001');
    const chunk1 = Buffer.from('WAVE_PART1_AUDIO_FRAMES_002');
    const chunk2 = Buffer.from('DATA_PART2_OUTRO_TAILS_003');
    const fullBuffer = Buffer.concat([chunk0, chunk1, chunk2]);

    const initRes = await api('/api/media/upload-session/init', {
      method: 'POST',
      token: tokenA,
      body: JSON.stringify({
        filename: 'Chunked_Symphony_Stem.flac',
        mimeType: 'audio/flac',
        sizeBytes: fullBuffer.length,
        totalChunks: 3,
        durationOrRes: '05:12',
      }),
    });
    expect(initRes.status).toBe(201);
    const { uploadId } = initRes.data;
    expect(uploadId).toMatch(/^upl-/);

    // 3. Cross-user protection: User B cannot push chunks or complete User A's session
    const crossChunk = await fetch(`${baseUrl}/api/media/upload-chunk/${uploadId}?index=0`, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${tokenB}`,
        'Content-Type': 'application/octet-stream',
      },
      body: chunk0,
    });
    expect(crossChunk.status).toBe(403);

    // 4. Upload chunks out-of-order / normal and test incomplete rejection before final chunk
    const put0 = await fetch(`${baseUrl}/api/media/upload-chunk/${uploadId}?index=0`, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${tokenA}`,
        'Content-Type': 'application/octet-stream',
      },
      body: chunk0,
    });
    expect(put0.status).toBe(200);

    const put2 = await fetch(`${baseUrl}/api/media/upload-chunk/${uploadId}?index=2`, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${tokenA}`,
        'Content-Type': 'application/octet-stream',
      },
      body: chunk2,
    });
    expect(put2.status).toBe(200);

    const incompleteComplete = await api(`/api/media/upload-session/${uploadId}/complete`, {
      method: 'POST',
      token: tokenA,
      body: JSON.stringify({ durationOrRes: '05:12' }),
    });
    expect(incompleteComplete.status).toBe(400);
    expect(incompleteComplete.data.code).toBe('UPLOAD_INCOMPLETE');

    const put1 = await fetch(`${baseUrl}/api/media/upload-chunk/${uploadId}?index=1`, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${tokenA}`,
        'Content-Type': 'application/octet-stream',
      },
      body: chunk1,
    });
    expect(put1.status).toBe(200);

    // 5. Complete assembly and verify streamed bytes match original buffer byte-for-byte
    const completeRes = await api(`/api/media/upload-session/${uploadId}/complete`, {
      method: 'POST',
      token: tokenA,
      body: JSON.stringify({ durationOrRes: '05:12' }),
    });
    expect(completeRes.status).toBe(201);
    expect(completeRes.data.asset.name).toBe('Chunked_Symphony_Stem.flac');
    expect(completeRes.data.asset.category).toBe('Audio Stems');
    expect(completeRes.data.asset.durationOrRes).toBe('05:12');
    expect(completeRes.data.asset.fileSizeBytes).toBe(fullBuffer.length);

    const assembledAssetId = completeRes.data.asset.id;
    const streamRes = await fetch(`${baseUrl}/api/media/${assembledAssetId}/file`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    expect(streamRes.status).toBe(200);
    const streamedBuf = Buffer.from(await streamRes.arrayBuffer());
    expect(streamedBuf.equals(fullBuffer)).toBe(true);

    // 6. Chunked replacement updates existing asset cleanly
    const replacePartA = Buffer.from('REPLACED_AUDIO_CHUNK_A_');
    const replacePartB = Buffer.from('REPLACED_AUDIO_CHUNK_B');
    const replaceFull = Buffer.concat([replacePartA, replacePartB]);

    const replaceInit = await api('/api/media/upload-session/init', {
      method: 'POST',
      token: tokenA,
      body: JSON.stringify({
        filename: 'Chunked_Symphony_v2.wav',
        mimeType: 'audio/wav',
        sizeBytes: replaceFull.length,
        totalChunks: 2,
        replaceAssetId: assembledAssetId,
      }),
    });
    expect(replaceInit.status).toBe(201);

    await fetch(`${baseUrl}/api/media/upload-chunk/${replaceInit.data.uploadId}?index=0`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${tokenA}`, 'Content-Type': 'application/octet-stream' },
      body: replacePartA,
    });
    await fetch(`${baseUrl}/api/media/upload-chunk/${replaceInit.data.uploadId}?index=1`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${tokenA}`, 'Content-Type': 'application/octet-stream' },
      body: replacePartB,
    });

    const replaceComplete = await api(
      `/api/media/upload-session/${replaceInit.data.uploadId}/complete`,
      {
        method: 'POST',
        token: tokenA,
        body: JSON.stringify({ durationOrRes: '05:15' }),
      }
    );
    expect(replaceComplete.status).toBe(200);
    expect(replaceComplete.data.asset.id).toBe(assembledAssetId);
    expect(replaceComplete.data.asset.name).toBe('Chunked_Symphony_v2.wav');
    expect(replaceComplete.data.asset.fileSizeBytes).toBe(replaceFull.length);

    const replacedStream = await fetch(`${baseUrl}/api/media/${assembledAssetId}/file`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    expect(Buffer.from(await replacedStream.arrayBuffer()).equals(replaceFull)).toBe(true);
  });

  it('triggers AI analysis on uploaded media assets to generate and persist tags & colorSpace, enforcing auth and key errors', async () => {
    // 1. Upload a new media asset as User A
    const uploadRes = await fetch(`${baseUrl}/api/media/upload`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${tokenA}`,
        'Content-Type': 'image/png',
        'X-File-Name': 'Cyber_Rain_Keyframe.png',
        'X-Project-Id': createdProjectId,
      },
      body: Buffer.from('FAKE_PNG_BINARY_FOR_METADATA_TEST'),
    });
    expect(uploadRes.status).toBe(201);
    const { asset } = await uploadRes.json();

    // 2. Auth, ownership, and missing-asset checks on live app (without GEMINI_API_KEY)
    const unauth = await api(`/api/media/${asset.id}/analyze`, { method: 'POST' });
    expect(unauth.status).toBe(401);

    const crossUser = await api(`/api/media/${asset.id}/analyze`, {
      method: 'POST',
      token: tokenB,
    });
    expect(crossUser.status).toBe(403);

    const notFound = await api('/api/media/asset-does-not-exist/analyze', {
      method: 'POST',
      token: tokenA,
    });
    expect(notFound.status).toBe(404);

    // 3. When GEMINI_API_KEY is absent, propagates 500 AI_KEY_MISSING (never fabricates output)
    const prevKey = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;
    try {
      const noKeyRes = await api(`/api/media/${asset.id}/analyze`, {
        method: 'POST',
        token: tokenA,
      });
      expect(noKeyRes.status).toBe(500);
      expect(noKeyRes.data.code).toBe('AI_KEY_MISSING');
    } finally {
      if (prevKey !== undefined) {
        process.env.GEMINI_API_KEY = prevKey;
      }
    }

    // 4. Test full AI analysis execution, DB persistence, caching, and force refresh
    await new Promise<void>((resolve) => server.close(() => resolve()));
    let analyzerCallCount = 0;
    const aiApp = createApiApp({
      analyzeMediaWithAi: async (ctx) => {
        analyzerCallCount += 1;
        expect(ctx.asset.id).toBe(asset.id);
        expect(ctx.mimeType).toBe('image/png');
        return {
          tags: ['cyberpunk', 'neon cyan', 'rain reflection', `pass-${analyzerCallCount}`],
          colorSpace: 'ACEScct 16-bit HDR',
          summary: 'High-contrast cyan neon frame calibrated for ACEScct HDR compositing.',
          analyzedAt: '2026-12-02T14:10:00.000Z',
        };
      },
    });
    await new Promise<void>((resolve) => {
      server = aiApp.listen(0, '127.0.0.1', () => {
        const addr = server.address();
        if (addr && typeof addr === 'object') {
          baseUrl = `http://127.0.0.1:${addr.port}`;
        }
        resolve();
      });
    });

    const analyzeRes = await api(`/api/media/${asset.id}/analyze`, {
      method: 'POST',
      token: tokenA,
      body: JSON.stringify({ locale: 'en' }),
    });
    expect(analyzeRes.status).toBe(200);
    expect(analyzeRes.data.cached).toBe(false);
    expect(analyzeRes.data.asset.colorSpace).toBe('ACEScct 16-bit HDR');
    expect(analyzeRes.data.asset.tags).toEqual([
      'cyberpunk',
      'neon cyan',
      'rain reflection',
      'pass-1',
    ]);
    expect(analyzeRes.data.asset.aiAnalyzedAt).toBe('2026-12-02T14:10:00.000Z');
    expect(analyzerCallCount).toBe(1);

    // Cached repeat call skips re-running Gemini
    const cachedRes = await api(`/api/media/${asset.id}/analyze`, {
      method: 'POST',
      token: tokenA,
    });
    expect(cachedRes.status).toBe(200);
    expect(cachedRes.data.cached).toBe(true);
    expect(analyzerCallCount).toBe(1);

    // Force refresh re-runs analyzer
    const forceRes = await api(`/api/media/${asset.id}/analyze`, {
      method: 'POST',
      token: tokenA,
      body: JSON.stringify({ force: true }),
    });
    expect(forceRes.status).toBe(200);
    expect(forceRes.data.cached).toBe(false);
    expect(forceRes.data.asset.tags).toContain('pass-2');
    expect(analyzerCallCount).toBe(2);

    // Persisted in project media listing
    const mediaList = await api(`/api/projects/${createdProjectId}/media`, { token: tokenA });
    expect(mediaList.status).toBe(200);
    const persisted = mediaList.data.mediaAssets.find((m: any) => m.id === asset.id);
    expect(persisted.colorSpace).toBe('ACEScct 16-bit HDR');
    expect(persisted.tags).toContain('pass-2');
  });

  it('batch-transcodes multiple video assets simultaneously with custom LUT profiles and enforces permissions & validation', async () => {
    // Upload two video plates and one audio stem into User A's project
    const upVideo1 = await fetch(`${baseUrl}/api/media/upload`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${tokenA}`,
        'Content-Type': 'video/quicktime',
        'X-File-Name': 'CamA_Rain_Reel.mov',
        'X-Project-Id': createdProjectId,
      },
      body: Buffer.from('FAKE_MOV_STREAM_A'),
    });
    expect(upVideo1.status).toBe(201);
    const videoA = (await upVideo1.json()).asset;

    const upVideo2 = await fetch(`${baseUrl}/api/media/upload`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${tokenA}`,
        'Content-Type': 'video/mp4',
        'X-File-Name': 'CamB_Skyline_Reel.mp4',
        'X-Project-Id': createdProjectId,
      },
      body: Buffer.from('FAKE_MP4_STREAM_B'),
    });
    expect(upVideo2.status).toBe(201);
    const videoB = (await upVideo2.json()).asset;

    const upAudio = await fetch(`${baseUrl}/api/media/upload`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${tokenA}`,
        'Content-Type': 'audio/wav',
        'X-File-Name': 'Drums_Only_Stem.wav',
        'X-Project-Id': createdProjectId,
      },
      body: Buffer.from('RIFF_WAV_TEST_PCM'),
    });
    expect(upAudio.status).toBe(201);
    const audioAsset = (await upAudio.json()).asset;

    // Cross-user isolation check (User B cannot batch-transcode User A's video assets)
    const crossUser = await api('/api/media/batch-transcode', {
      method: 'POST',
      token: tokenB,
      body: JSON.stringify({
        assetIds: [videoA.id, videoB.id],
        lutProfile: 'Custom_Noir_D65.cube',
      }),
    });
    expect(crossUser.status).toBe(403);

    // Rejects non-video assets (Audio Stems)
    const nonVideo = await api('/api/media/batch-transcode', {
      method: 'POST',
      token: tokenA,
      body: JSON.stringify({
        assetIds: [videoA.id, audioAsset.id],
        lutProfile: 'Custom_Noir_D65.cube',
      }),
    });
    expect(nonVideo.status).toBe(400);
    expect(nonVideo.data.code).toBe('INVALID_MEDIA_CATEGORY');

    // Rejects unsafe characters in custom LUT profile name
    const unsafeLut = await api('/api/media/batch-transcode', {
      method: 'POST',
      token: tokenA,
      body: JSON.stringify({
        assetIds: [videoA.id],
        lutProfile: 'bad;rm -rf.cube',
      }),
    });
    expect(unsafeLut.status).toBe(400);

    // Execute simultaneous batch transcode on both video plates with custom LUT
    const batchRes = await api('/api/media/batch-transcode', {
      method: 'POST',
      token: tokenA,
      body: JSON.stringify({
        assetIds: [videoA.id, videoB.id],
        lutProfile: 'Custom_Kodak_Neon_v4.cube',
        targetCodec: 'ProRes 422 HQ • Rec.709',
        targetColorSpace: 'Rec.709 Gamma 2.4',
        projectId: createdProjectId,
      }),
    });
    expect(batchRes.status).toBe(200);
    expect(batchRes.data.processedCount).toBe(2);
    expect(batchRes.data.lutProfile).toBe('Custom_Kodak_Neon_v4.cube');
    expect(batchRes.data.assets).toHaveLength(2);
    for (const updated of batchRes.data.assets) {
      expect(updated.lutProfile).toBe('Custom_Kodak_Neon_v4.cube');
      expect(updated.transcodeCodec).toBe('ProRes 422 HQ • Rec.709');
      expect(updated.colorSpace).toBe('Rec.709 Gamma 2.4');
      expect(updated.status).toBe('Synced');
      expect(updated.lastTranscodedAt).toBeTruthy();
    }
    expect(batchRes.data.job.status).toBe('Completed');
    expect(batchRes.data.job.sequence).toContain('2 plates');

    // Verify persistence across repository read
    const mediaList = await api(`/api/projects/${createdProjectId}/media`, { token: tokenA });
    expect(mediaList.status).toBe(200);
    const persistedA = mediaList.data.mediaAssets.find((m: any) => m.id === videoA.id);
    const persistedB = mediaList.data.mediaAssets.find((m: any) => m.id === videoB.id);
    expect(persistedA.lutProfile).toBe('Custom_Kodak_Neon_v4.cube');
    expect(persistedB.lutProfile).toBe('Custom_Kodak_Neon_v4.cube');
  });

  it('streams multilingual subtitle cues over SSE, persists them per project, enforces RBAC, and surfaces missing API key errors', async () => {
    // 1. Unauthenticated SSE request rejected with 401
    const unauthRes = await api('/api/subtitles/stream', {
      method: 'POST',
      body: JSON.stringify({
        projectId: createdProjectId,
        lyricsInput: 'Shadows fading in the neon glow',
        sourceLanguage: 'en',
        targetLanguages: ['fr'],
      }),
    });
    expect(unauthRes.status).toBe(401);

    // 2. Invalid payload rejected with 400 validation error
    const invalidRes = await api('/api/subtitles/stream', {
      method: 'POST',
      token: tokenA,
      body: JSON.stringify({
        projectId: createdProjectId,
        lyricsInput: '   ',
        sourceLanguage: 'en',
        targetLanguages: [],
      }),
    });
    expect(invalidRes.status).toBe(400);

    // 3. Cross-user project forbidden (403)
    const forbiddenRes = await api('/api/subtitles/stream', {
      method: 'POST',
      token: tokenB,
      body: JSON.stringify({
        projectId: createdProjectId,
        lyricsInput: 'Shadows fading in the neon glow',
        sourceLanguage: 'en',
        targetLanguages: ['fr'],
      }),
    });
    expect(forbiddenRes.status).toBe(403);

    // 4. Missing GEMINI_API_KEY fails explicitly without returning mock captions
    const savedKey = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;
    try {
      const noKeyRes = await api('/api/subtitles/stream', {
        method: 'POST',
        token: tokenA,
        body: JSON.stringify({
          projectId: createdProjectId,
          lyricsInput: 'Shadows fading in the neon glow',
          sourceLanguage: 'en',
          targetLanguages: ['fr'],
        }),
      });
      expect(noKeyRes.status).toBe(500);
      expect(noKeyRes.data.code).toBe('AI_KEY_MISSING');
    } finally {
      if (savedKey !== undefined) process.env.GEMINI_API_KEY = savedKey;
    }

    // 5. Real-time SSE streaming with test generator injection
    setSubtitleGeneratorForTests(async (_ctx, onCue) => {
      const cue1 = {
        id: 'cue-stream-1',
        startTimecode: '00:00:08:00',
        endTimecode: '00:00:12:00',
        sourceText: 'Neon rain falls over chrome streets',
        sourceLanguage: 'en',
        translations: {
          fr: 'La pluie néon tombe sur les rues chromées',
          'zh-CN': '霓虹细雨洒落镀铬街道',
        },
        status: 'ACTIVE' as const,
      };
      await onCue(cue1);
      const cue2 = {
        id: 'cue-stream-2',
        startTimecode: '00:00:12:12',
        endTimecode: '00:00:16:18',
        sourceText: 'Every heartbeat locks to the drum',
        sourceLanguage: 'en',
        translations: {
          fr: 'Chaque battement se cale sur la batterie',
          'zh-CN': '每一次心跳都紧锁鼓点',
        },
        status: 'UPCOMING' as const,
      };
      await onCue(cue2);
      return [cue1, cue2];
    });

    try {
      const streamResp = await fetch(`${baseUrl}/api/subtitles/stream`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenA}`,
        },
        body: JSON.stringify({
          projectId: createdProjectId,
          lyricsInput: 'Neon rain falls over chrome streets\nEvery heartbeat locks to the drum',
          sourceLanguage: 'en',
          targetLanguages: ['fr', 'zh-CN'],
          bpm: 128,
        }),
      });

      expect(streamResp.status).toBe(200);
      expect(streamResp.headers.get('content-type')).toContain('text/event-stream');
      const sseBody = await streamResp.text();
      expect(sseBody).toContain('event: start');
      expect(sseBody).toContain('event: cue');
      expect(sseBody).toContain('La pluie néon tombe sur les rues chromées');
      expect(sseBody).toContain('每一次心跳都紧锁鼓点');
      expect(sseBody).toContain('event: done');
    } finally {
      setSubtitleGeneratorForTests(null);
    }

    // 6. Verify cues persisted via GET /api/projects/:id/subtitles & PUT update
    const getSubRes = await api(`/api/projects/${createdProjectId}/subtitles`, { token: tokenA });
    expect(getSubRes.status).toBe(200);
    expect(getSubRes.data.cues).toHaveLength(2);
    expect(getSubRes.data.cues[0].translations.fr).toBe(
      'La pluie néon tombe sur les rues chromées'
    );

    const editedCues = getSubRes.data.cues.map((c: any, idx: number) =>
      idx === 0
        ? {
            ...c,
            translations: { ...c.translations, fr: 'Pluie néon sur le chrome nocturne' },
          }
        : c
    );
    const putSubRes = await api(`/api/projects/${createdProjectId}/subtitles`, {
      method: 'PUT',
      token: tokenA,
      body: JSON.stringify({ cues: editedCues }),
    });
    expect(putSubRes.status).toBe(200);
    expect(putSubRes.data.cues[0].translations.fr).toBe('Pluie néon sur le chrome nocturne');

    const bootstrapRes = await api('/api/bootstrap', { token: tokenA });
    expect(bootstrapRes.status).toBe(200);
    expect(bootstrapRes.data.projectSubtitles[createdProjectId]).toHaveLength(2);
    expect(bootstrapRes.data.projectSubtitles[createdProjectId][0].translations.fr).toBe(
      'Pluie néon sur le chrome nocturne'
    );
  });
});


