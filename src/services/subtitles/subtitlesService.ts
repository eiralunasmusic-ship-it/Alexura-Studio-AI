import type { AIUsage, SubtitleCue } from '../../types/studio';
import { StudioHttpError, studioApiClient } from '../api/client';

export const SUBTITLE_LANGUAGES = ['en', 'fr', 'zh-CN', 'ja', 'ko', 'es', 'de'] as const;
export type SubtitleTargetLanguageCode = (typeof SUBTITLE_LANGUAGES)[number];

export interface SubtitleStreamRequest {
  projectId?: string;
  lyricsInput: string;
  sourceLanguage: string;
  targetLanguages: string[];
  bpm?: number;
  startTimecode?: string;
  preserveTiming?: boolean;
}

export interface SubtitleStreamCallbacks {
  onStart?: (meta: {
    projectId: string | null;
    sourceLanguage: string;
    targetLanguages: string[];
  }) => void;
  onCue: (cue: SubtitleCue) => void;
  onDone?: (payload: {
    projectId: string | null;
    cues: SubtitleCue[];
    aiUsage?: AIUsage;
  }) => void;
}

export interface ParsedSseEvent {
  event: string;
  data: string;
}

export function parseSseFrames(rawBuffer: string): {
  events: ParsedSseEvent[];
  remainder: string;
} {
  const normalized = rawBuffer.replace(/\r\n/g, '\n');
  const blocks = normalized.split('\n\n');
  const remainder = blocks.pop() ?? '';
  const events: ParsedSseEvent[] = [];

  for (const block of blocks) {
    const trimmed = block.trim();
    if (!trimmed) continue;
    let eventName = 'message';
    const dataLines: string[] = [];

    for (const line of trimmed.split('\n')) {
      if (line.startsWith('event:')) {
        eventName = line.slice(6).trim();
      } else if (line.startsWith('data:')) {
        dataLines.push(line.slice(5).trimStart());
      }
    }

    if (dataLines.length > 0) {
      events.push({ event: eventName, data: dataLines.join('\n') });
    }
  }

  return { events, remainder };
}

export function timecodeToSeconds(tc: string, fps = 24): number {
  const parts = tc.split(':').map((n) => Number.parseInt(n, 10) || 0);
  if (parts.length === 4) {
    return parts[0] * 3600 + parts[1] * 60 + parts[2] + parts[3] / Math.max(1, fps);
  }
  if (parts.length === 3) {
    return parts[0] * 3600 + parts[1] * 60 + parts[2];
  }
  return 0;
}

export function timecodeToPercent(tc: string, durationSec: number, fps = 24): number {
  const seconds = timecodeToSeconds(tc, fps);
  return Math.max(0, Math.min(100, (seconds / Math.max(1, durationSec)) * 100));
}

export function findActiveCueAtPlayhead(
  cues: SubtitleCue[],
  playheadPct: number,
  durationSec: number,
  fps = 24
): SubtitleCue | undefined {
  if (cues.length === 0) return undefined;
  const currentSec = (Math.max(0, Math.min(100, playheadPct)) / 100) * Math.max(1, durationSec);

  const exactMatch = cues.find((cue) => {
    const startSec = timecodeToSeconds(cue.startTimecode, fps);
    const endSec = Math.max(startSec + 0.5, timecodeToSeconds(cue.endTimecode, fps));
    return currentSec >= startSec && currentSec <= endSec;
  });
  if (exactMatch) return exactMatch;

  return cues.find((cue) => cue.status === 'ACTIVE') || cues[0];
}

function parseTimecodeSeconds(tc: string): number {
  return timecodeToSeconds(tc, 24);
}

function formatCaptionTimestamp(secondsTotal: number, sep: ',' | '.'): string {
  const clamped = Math.max(0, secondsTotal);
  const hours = Math.floor(clamped / 3600)
    .toString()
    .padStart(2, '0');
  const mins = Math.floor((clamped % 3600) / 60)
    .toString()
    .padStart(2, '0');
  const secs = Math.floor(clamped % 60)
    .toString()
    .padStart(2, '0');
  const ms = Math.round((clamped % 1) * 1000)
    .toString()
    .padStart(3, '0');
  return `${hours}:${mins}:${secs}${sep}${ms}`;
}

function formatLrcTimestamp(secondsTotal: number): string {
  const clamped = Math.max(0, secondsTotal);
  const mins = Math.floor(clamped / 60)
    .toString()
    .padStart(2, '0');
  const secs = Math.floor(clamped % 60)
    .toString()
    .padStart(2, '0');
  const cs = Math.round((clamped % 1) * 100)
    .toString()
    .padStart(2, '0')
    .slice(0, 2);
  return `[${mins}:${secs}.${cs}]`;
}

export function resolveCueDisplayText(
  cue: SubtitleCue,
  targetLang: string,
  bilingual = false
): string {
  const translated = cue.translations?.[targetLang]?.trim();
  if (!bilingual) {
    return translated || cue.sourceText;
  }
  if (!translated || translated === cue.sourceText) {
    return cue.sourceText;
  }
  return `${translated}\n${cue.sourceText}`;
}

export function formatSubtitles(
  cues: SubtitleCue[],
  targetLang: string,
  format: 'srt' | 'vtt' | 'lrc',
  bilingual = false
): string {
  if (format === 'lrc') {
    return cues
      .map((cue) => {
        const startSec = parseTimecodeSeconds(cue.startTimecode);
        const text = resolveCueDisplayText(cue, targetLang, bilingual).replace(/\n/g, ' / ');
        return `${formatLrcTimestamp(startSec)}${text}`;
      })
      .join('\n');
  }

  const sep = format === 'vtt' ? '.' : ',';
  const body = cues
    .map((cue, idx) => {
      const startSec = parseTimecodeSeconds(cue.startTimecode);
      const rawEnd = parseTimecodeSeconds(cue.endTimecode);
      const endSec = Math.max(startSec + 1.2, rawEnd);
      const text = resolveCueDisplayText(cue, targetLang, bilingual);
      const timing = `${formatCaptionTimestamp(startSec, sep)} --> ${formatCaptionTimestamp(endSec, sep)}`;
      return format === 'vtt' ? `${timing}\n${text}` : `${idx + 1}\n${timing}\n${text}`;
    })
    .join('\n\n');

  return format === 'vtt' ? `WEBVTT\n\n${body}\n` : `${body}\n`;
}

export const subtitlesService = {
  async getByProject(projectId: string): Promise<SubtitleCue[]> {
    const res = await studioApiClient.request<{ projectId: string; cues: SubtitleCue[] }>(
      `/api/projects/${encodeURIComponent(projectId)}/subtitles`
    );
    return res.cues;
  },

  async saveByProject(projectId: string, cues: SubtitleCue[]): Promise<SubtitleCue[]> {
    const res = await studioApiClient.request<{ projectId: string; cues: SubtitleCue[] }>(
      `/api/projects/${encodeURIComponent(projectId)}/subtitles`,
      {
        method: 'PUT',
        body: JSON.stringify({ cues }),
      }
    );
    return res.cues;
  },

  async streamGenerateAndTranslate(
    input: SubtitleStreamRequest,
    callbacks: SubtitleStreamCallbacks,
    signal?: AbortSignal
  ): Promise<{ cues: SubtitleCue[]; aiUsage?: AIUsage }> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'text/event-stream',
    };
    const token = studioApiClient.getAuthToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const res = await fetch('/api/subtitles/stream', {
      method: 'POST',
      headers,
      body: JSON.stringify(input),
      signal,
    });

    if (!res.ok) {
      const errBody = (await res.json().catch(() => ({}))) as {
        error?: string;
        code?: string;
      };
      throw new StudioHttpError(
        res.status,
        errBody.error || `Subtitle stream failed (${res.status})`,
        errBody.code
      );
    }

    if (!res.body) {
      throw new StudioHttpError(502, 'Streaming response body unavailable.', 'AI_STREAM_FAILED');
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    const streamedCues: SubtitleCue[] = [];
    let finalCues: SubtitleCue[] | null = null;
    let finalAiUsage: AIUsage | undefined;

    const handleParsedEvents = (events: ParsedSseEvent[]) => {
      for (const evt of events) {
        let parsed: Record<string, unknown> = {};
        try {
          parsed = JSON.parse(evt.data) as Record<string, unknown>;
        } catch {
          continue;
        }

        if (evt.event === 'start') {
          callbacks.onStart?.({
            projectId:
              typeof parsed.projectId === 'string' ? parsed.projectId : null,
            sourceLanguage: String(parsed.sourceLanguage || input.sourceLanguage),
            targetLanguages: Array.isArray(parsed.targetLanguages)
              ? (parsed.targetLanguages as string[])
              : input.targetLanguages,
          });
        } else if (evt.event === 'cue' && parsed.cue) {
          const cue = parsed.cue as SubtitleCue;
          streamedCues.push(cue);
          callbacks.onCue(cue);
        } else if (evt.event === 'error') {
          throw new StudioHttpError(
            502,
            typeof parsed.error === 'string'
              ? parsed.error
              : 'Subtitle generation stream failed.',
            typeof parsed.code === 'string' ? parsed.code : 'AI_STREAM_FAILED'
          );
        } else if (evt.event === 'done') {
          finalCues = Array.isArray(parsed.cues)
            ? (parsed.cues as SubtitleCue[])
            : streamedCues;
          finalAiUsage = parsed.aiUsage as AIUsage | undefined;
          callbacks.onDone?.({
            projectId:
              typeof parsed.projectId === 'string' ? parsed.projectId : null,
            cues: finalCues,
            aiUsage: finalAiUsage,
          });
        }
      }
    };

    try {
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const { events, remainder } = parseSseFrames(buffer);
        buffer = remainder;
        handleParsedEvents(events);
      }

      const trailing = decoder.decode();
      if (trailing) buffer += trailing;
      if (buffer.trim()) {
        const { events } = parseSseFrames(`${buffer}\n\n`);
        handleParsedEvents(events);
      }
    } finally {
      reader.releaseLock();
    }

    return {
      cues: finalCues ?? streamedCues,
      aiUsage: finalAiUsage,
    };
  },
};
