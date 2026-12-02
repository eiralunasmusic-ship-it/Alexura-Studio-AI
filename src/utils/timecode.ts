export function parseFpsValue(fpsInput?: string | number | null): number {
  if (typeof fpsInput === 'number' && Number.isFinite(fpsInput) && fpsInput > 0) {
    return Math.round(fpsInput);
  }
  if (typeof fpsInput === 'string') {
    const match = fpsInput.match(/(\d+(?:\.\d+)?)/);
    if (match) {
      const parsed = Number.parseFloat(match[1]);
      if (Number.isFinite(parsed) && parsed > 0) {
        if (Math.abs(parsed - 23.976) < 0.1 || Math.abs(parsed - 24) < 0.1) return 24;
        if (Math.abs(parsed - 29.97) < 0.1 || Math.abs(parsed - 30) < 0.1) return 30;
        if (Math.abs(parsed - 59.94) < 0.1 || Math.abs(parsed - 60) < 0.1) return 60;
        return Math.max(1, Math.round(parsed));
      }
    }
  }
  return 24;
}

export function parseDurationSeconds(durationInput?: string | null): number {
  if (!durationInput) return 225;
  const parts = durationInput
    .split(':')
    .map((p) => Number.parseInt(p, 10))
    .filter((n) => Number.isFinite(n));
  if (parts.length === 2) {
    const total = parts[0] * 60 + parts[1];
    return total > 0 ? total : 225;
  }
  if (parts.length === 3) {
    const total = parts[0] * 3600 + parts[1] * 60 + parts[2];
    return total > 0 ? total : 225;
  }
  if (parts.length === 4) {
    const total = parts[0] * 3600 + parts[1] * 60 + parts[2];
    return total > 0 ? total : 225;
  }
  return 225;
}

export function clampPlayheadPct(pct: number): number {
  if (!Number.isFinite(pct)) return 0;
  return Math.max(0, Math.min(100, pct));
}

export function formatSmpteTimecode(
  playheadPct: number,
  durationSec = 225,
  fps = 24
): string {
  const safeDuration = Math.max(1, durationSec);
  const safeFps = Math.max(1, Math.round(fps));
  const totalFrames = Math.max(1, Math.round(safeDuration * safeFps));
  const clamped = clampPlayheadPct(playheadPct);
  const currentFrame = Math.round((clamped / 100) * totalFrames);
  const clampedFrame = Math.max(0, Math.min(totalFrames, currentFrame));

  const exactSec = clampedFrame / safeFps;
  const hours = Math.floor(exactSec / 3600)
    .toString()
    .padStart(2, '0');
  const mins = Math.floor((exactSec % 3600) / 60)
    .toString()
    .padStart(2, '0');
  const secs = Math.floor(exactSec % 60)
    .toString()
    .padStart(2, '0');
  const frames = (clampedFrame % safeFps).toString().padStart(2, '0');

  return `${hours}:${mins}:${secs}:${frames}`;
}

export function stepPlayheadByFrames(
  currentPct: number,
  deltaFrames: number,
  durationSec = 225,
  fps = 24
): number {
  const safeDuration = Math.max(1, durationSec);
  const safeFps = Math.max(1, Math.round(fps));
  const totalFrames = Math.max(1, Math.round(safeDuration * safeFps));
  const currentFrame = Math.round((clampPlayheadPct(currentPct) / 100) * totalFrames);
  const nextFrame = Math.max(0, Math.min(totalFrames, currentFrame + deltaFrames));
  return Number(((nextFrame / totalFrames) * 100).toFixed(4));
}

export function getFrameNumberFromPct(
  playheadPct: number,
  durationSec = 225,
  fps = 24
): { currentFrame: number; totalFrames: number } {
  const safeDuration = Math.max(1, durationSec);
  const safeFps = Math.max(1, Math.round(fps));
  const totalFrames = Math.max(1, Math.round(safeDuration * safeFps));
  const currentFrame = Math.round((clampPlayheadPct(playheadPct) / 100) * totalFrames);
  return { currentFrame, totalFrames };
}
