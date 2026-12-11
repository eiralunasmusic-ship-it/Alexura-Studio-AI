import crypto from 'crypto';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import type { SubtitleCue } from '../src/types/studio';

export interface SubtitleGenerationContext {
  projectId?: string;
  projectTitle?: string;
  lyricsInput: string;
  sourceLanguage: string;
  targetLanguages: string[];
  bpm?: number;
  startTimecode?: string;
  preserveTiming?: boolean;
}

export type SubtitleGeneratorFn = (
  ctx: SubtitleGenerationContext,
  onCue: (cue: SubtitleCue) => void | Promise<void>,
  signal?: AbortSignal
) => Promise<SubtitleCue[]>;

export class SubtitleAiError extends Error {
  statusCode: number;
  code: string;

  constructor(statusCode: number, code: string, message: string) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

const LANGUAGE_NAME_HINTS: Record<string, string> = {
  en: 'English',
  fr: 'French',
  'zh-CN': 'Simplified Chinese',
  ja: 'Japanese',
  ko: 'Korean',
  es: 'Spanish',
  de: 'German',
};

function mapSubtitleGeminiError(err: unknown): SubtitleAiError {
  if (err instanceof SubtitleAiError) return err;
  const status =
    (err as { status?: number; statusCode?: number })?.status ??
    (err as { statusCode?: number })?.statusCode;
  const msg = err instanceof Error ? err.message : String(err);
  const lower = msg.toLowerCase();

  if (status === 400 || lower.includes('api_key_invalid')) {
    return new SubtitleAiError(
      400,
      'AI_KEY_INVALID',
      'Gemini API key appears invalid. Verify GEMINI_API_KEY in Settings > Secrets.'
    );
  }
  if (status === 403 || lower.includes('permission_denied')) {
    return new SubtitleAiError(
      403,
      'AI_PERMISSION_DENIED',
      'Gemini API permission denied. Verify GEMINI_API_KEY in Settings > Secrets.'
    );
  }
  if (status === 429 || lower.includes('resource_exhausted')) {
    return new SubtitleAiError(
      429,
      'AI_QUOTA_EXCEEDED',
      'Gemini API rate limit or quota reached. Try again shortly or upgrade in Settings > Secrets.'
    );
  }
  return new SubtitleAiError(
    502,
    'AI_STREAM_FAILED',
    msg || 'Gemini subtitle generation stream failed.'
  );
}

function formatFallbackTimecode(secondsTotal: number): string {
  const safe = Math.max(0, secondsTotal);
  const h = Math.floor(safe / 3600)
    .toString()
    .padStart(2, '0');
  const m = Math.floor((safe % 3600) / 60)
    .toString()
    .padStart(2, '0');
  const s = Math.floor(safe % 60)
    .toString()
    .padStart(2, '0');
  const f = Math.round((safe % 1) * 24)
    .toString()
    .padStart(2, '0')
    .slice(0, 2);
  return `${h}:${m}:${s}:${f}`;
}

function normalizeCueCandidate(
  raw: unknown,
  index: number,
  ctx: SubtitleGenerationContext
): SubtitleCue | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const sourceTextRaw =
    typeof obj.sourceText === 'string'
      ? obj.sourceText
      : typeof obj.text === 'string'
        ? obj.text
        : '';
  const sourceText = sourceTextRaw.trim().slice(0, 600);
  if (!sourceText) return null;

  const baseSec = 8 + index * 4.5;
  const startTimecode =
    typeof obj.startTimecode === 'string' && obj.startTimecode.trim()
      ? obj.startTimecode.trim().slice(0, 32)
      : formatFallbackTimecode(baseSec);
  const endTimecode =
    typeof obj.endTimecode === 'string' && obj.endTimecode.trim()
      ? obj.endTimecode.trim().slice(0, 32)
      : formatFallbackTimecode(baseSec + 4.1);

  const translations: Record<string, string> = {};
  if (obj.translations && typeof obj.translations === 'object') {
    for (const [lang, val] of Object.entries(obj.translations as Record<string, unknown>)) {
      if (typeof val === 'string' && val.trim()) {
        translations[lang] = val.trim().slice(0, 800);
      }
    }
  }

  for (const targetLang of ctx.targetLanguages) {
    if (!translations[targetLang] && targetLang === ctx.sourceLanguage) {
      translations[targetLang] = sourceText;
    }
  }

  const syllables = Array.isArray(obj.syllables)
    ? obj.syllables
        .filter((s): s is string => typeof s === 'string' && Boolean(s.trim()))
        .map((s) => s.trim().slice(0, 64))
        .slice(0, 24)
    : undefined;

  return {
    id:
      typeof obj.id === 'string' && obj.id.trim()
        ? obj.id.trim().slice(0, 128)
        : `sub-${Date.now()}-${index + 1}-${crypto.randomBytes(2).toString('hex')}`,
    startTimecode,
    endTimecode,
    sourceText,
    sourceLanguage:
      typeof obj.sourceLanguage === 'string' && obj.sourceLanguage.trim()
        ? obj.sourceLanguage.trim().slice(0, 32)
        : ctx.sourceLanguage,
    translations,
    ...(syllables && syllables.length > 0 ? { syllables } : {}),
    status: index === 0 ? 'ACTIVE' : 'UPCOMING',
  };
}

function tryParseJsonLine(line: string): unknown | null {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith('```')) return null;
  const cleaned = trimmed.replace(/^,\s*/, '').replace(/,\s*$/, '');
  if (!cleaned.startsWith('{') || !cleaned.endsWith('}')) return null;
  try {
    return JSON.parse(cleaned);
  } catch {
    return null;
  }
}

export const streamSubtitlesWithGemini: SubtitleGeneratorFn = async (
  ctx,
  onCue,
  signal
): Promise<SubtitleCue[]> => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new SubtitleAiError(
      500,
      'AI_KEY_MISSING',
      'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets.'
    );
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const targetDesc = ctx.targetLanguages
    .map((code) => `${code} (${LANGUAGE_NAME_HINTS[code] || code})`)
    .join(', ');

  const systemInstruction = `You are a real-time multilingual music subtitle & lyric translation director at Alexura Motion Studio AI.
Split or refine the user's lyric lines into time-aligned subtitle cues and translate each line naturally and poetically into ALL requested target languages.
Output STRICTLY newline-delimited JSON objects (NDJSON): one complete JSON object per line, with NO markdown code fences, NO array brackets, and NO extra prose.
Each line MUST match this exact JSON object schema:
{"startTimecode":"HH:MM:SS:FF","endTimecode":"HH:MM:SS:FF","sourceText":"original lyric line","translations":{"${ctx.targetLanguages[0] || 'fr'}":"translated line"}}
Rules:
- Preserve line rhythm, emotion, and singable cadence suitable for video captions.
- Include EVERY requested target language key in "translations": ${ctx.targetLanguages.join(', ')}.
- Timecodes must advance sequentially in 24fps SMPTE format (HH:MM:SS:FF), tempo-aware around ${ctx.bpm || 128} BPM.
- If the input already contains bracketed timecodes like [00:01:18:12], preserve their timing.`;

  const prompt = `Project: ${ctx.projectTitle || 'Studio Production'}
Tempo: ${ctx.bpm || 128} BPM
Start Timecode Hint: ${ctx.startTimecode || '00:00:08:00'}
Preserve Existing Timing: ${ctx.preserveTiming ? 'Yes' : 'Auto-align if missing'}
Source Language: ${ctx.sourceLanguage} (${LANGUAGE_NAME_HINTS[ctx.sourceLanguage] || ctx.sourceLanguage})
Target Languages: ${targetDesc}

Lyrics / Vocal Lines:
${ctx.lyricsInput.trim()}`;

  try {
    const stream = await ai.models.generateContentStream({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    });

    const cues: SubtitleCue[] = [];
    let buffer = '';
    let fullOutput = '';

    for await (const chunk of stream) {
      if (signal?.aborted) {
        break;
      }
      const chunkText = typeof chunk.text === 'string' ? chunk.text : '';
      if (!chunkText) continue;
      fullOutput += chunkText;
      buffer += chunkText;

      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';

      for (const line of lines) {
        const parsed = tryParseJsonLine(line);
        if (!parsed) continue;
        const cue = normalizeCueCandidate(parsed, cues.length, ctx);
        if (cue) {
          cues.push(cue);
          await onCue(cue);
        }
      }
    }

    if (!signal?.aborted && buffer.trim()) {
      const tailParsed = tryParseJsonLine(buffer);
      if (tailParsed) {
        const cue = normalizeCueCandidate(tailParsed, cues.length, ctx);
        if (cue) {
          cues.push(cue);
          await onCue(cue);
        }
      }
    }

    // Fallback if Gemini emitted a JSON array in one block rather than NDJSON lines
    if (!signal?.aborted && cues.length === 0 && fullOutput.trim()) {
      const stripped = fullOutput
        .trim()
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/, '')
        .trim();
      if (stripped.startsWith('[')) {
        try {
          const arr = JSON.parse(stripped) as unknown[];
          for (const item of arr) {
            const cue = normalizeCueCandidate(item, cues.length, ctx);
            if (cue) {
              cues.push(cue);
              await onCue(cue);
            }
          }
        } catch {
          // Handled below as empty parse failure
        }
      }
    }

    if (!signal?.aborted && cues.length === 0) {
      throw new SubtitleAiError(
        502,
        'AI_EMPTY_RESPONSE',
        'No valid subtitle cues were returned from Gemini API.'
      );
    }

    return cues;
  } catch (err) {
    if (signal?.aborted) {
      return [];
    }
    throw mapSubtitleGeminiError(err);
  }
};
