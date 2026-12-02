import fs from 'fs';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type { MediaAsset, SupportedLanguage } from '../src/types/studio';
import { resolveSafeMediaPath } from './store';

const MAX_INLINE_ANALYSIS_BYTES = 12 * 1024 * 1024; // 12 MB cap for base64 inlineData

const GEMINI_SUPPORTED_INLINE_MIMES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'audio/wav',
  'audio/wave',
  'audio/x-wav',
  'audio/mpeg',
  'audio/mp3',
  'audio/flac',
  'audio/aac',
  'audio/ogg',
  'audio/opus',
  'audio/webm',
  'audio/mp4',
  'audio/aiff',
  'audio/x-aiff',
  'video/mp4',
  'video/webm',
  'video/quicktime',
]);

export interface MediaAiAnalysisResult {
  tags: string[];
  colorSpace: string;
  summary: string;
  analyzedAt: string;
}

export interface MediaAnalysisContext {
  asset: MediaAsset;
  fileName?: string;
  mimeType?: string;
  projectColorSpace?: string;
  locale?: SupportedLanguage;
}

export type MediaAssetAnalyzerFn = (
  ctx: MediaAnalysisContext
) => Promise<MediaAiAnalysisResult>;

export class MediaAiError extends Error {
  statusCode: number;
  code: string;

  constructor(statusCode: number, code: string, message: string) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

function normalizeTags(rawTags: unknown, fallbackCategory: string): string[] {
  if (!Array.isArray(rawTags)) return [fallbackCategory.toLowerCase()];
  const seen = new Set<string>();
  const cleaned: string[] = [];
  for (const item of rawTags) {
    if (typeof item !== 'string') continue;
    const normalized = item.trim().toLowerCase().replace(/\s+/g, ' ').slice(0, 40);
    if (!normalized || seen.has(normalized)) continue;
    seen.add(normalized);
    cleaned.push(normalized);
    if (cleaned.length >= 8) break;
  }
  return cleaned;
}

function isTransientGeminiError(err: unknown): boolean {
  const status = (err as { status?: number; statusCode?: number })?.status ??
    (err as { statusCode?: number })?.statusCode;
  if (status === 429 || status === 503 || status === 502) return true;
  const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
  return msg.includes('resource_exhausted') || msg.includes('unavailable') || msg.includes('timeout');
}

function mapGeminiError(err: unknown): MediaAiError {
  if (err instanceof MediaAiError) return err;
  const status =
    (err as { status?: number; statusCode?: number })?.status ??
    (err as { statusCode?: number })?.statusCode;
  const msg = err instanceof Error ? err.message : String(err);
  const lower = msg.toLowerCase();

  if (status === 400 || lower.includes('api_key_invalid')) {
    return new MediaAiError(
      400,
      'AI_KEY_INVALID',
      'Gemini API key appears invalid. Verify GEMINI_API_KEY in Settings > Secrets.'
    );
  }
  if (status === 403 || lower.includes('permission_denied')) {
    return new MediaAiError(
      403,
      'AI_PERMISSION_DENIED',
      'Gemini API permission denied. Verify GEMINI_API_KEY in Settings > Secrets.'
    );
  }
  if (status === 429 || lower.includes('resource_exhausted')) {
    return new MediaAiError(
      429,
      'AI_QUOTA_EXCEEDED',
      'Gemini API rate limit or quota reached. Try again shortly or upgrade in Settings > Secrets.'
    );
  }
  return new MediaAiError(502, 'AI_ANALYSIS_FAILED', msg || 'Gemini media analysis failed.');
}

async function sleep(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

export async function analyzeMediaAssetWithGemini(
  ctx: MediaAnalysisContext
): Promise<MediaAiAnalysisResult> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new MediaAiError(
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

  const { asset, fileName, mimeType, projectColorSpace, locale } = ctx;
  const effectiveMime = (mimeType || asset.mimeType || 'application/octet-stream')
    .split(';')[0]
    .trim()
    .toLowerCase();

  let inlineDataPart: { inlineData: { mimeType: string; data: string } } | null = null;
  if (fileName && GEMINI_SUPPORTED_INLINE_MIMES.has(effectiveMime)) {
    const safePath = resolveSafeMediaPath(fileName);
    if (safePath && fs.existsSync(safePath)) {
      const stat = fs.statSync(safePath);
      if (stat.size > 0 && stat.size <= MAX_INLINE_ANALYSIS_BYTES) {
        const buffer = fs.readFileSync(safePath);
        inlineDataPart = {
          inlineData: {
            mimeType: effectiveMime,
            data: buffer.toString('base64'),
          },
        };
      }
    }
  }

  const localeInstruction =
    locale === 'fr'
      ? 'Provide the concise summary in French, and keep descriptive tags concise (French or universal cinema/audio terms).'
      : locale === 'zh-CN'
        ? 'Provide the concise summary in Simplified Chinese, and keep descriptive tags concise.'
        : 'Provide the summary and descriptive tags in English.';

  const metadataPrompt = `Analyze this newly uploaded studio media asset for Alexura Motion Studio AI and return structured descriptive tags and color space metadata.

Asset Metadata:
- Filename: ${asset.name}
- Category: ${asset.category}
- Codec: ${asset.codec}
- MIME Type: ${effectiveMime}
- Duration / Resolution: ${asset.durationOrRes}
- Sample Rate / Bit Depth: ${asset.sampleRateOrBitdepth}
- File Size: ${asset.sizeLabel} (${asset.fileSizeBytes ?? 0} bytes)
- Project Target Color Pipeline: ${projectColorSpace || 'ACEScct 16-bit HDR'}
${asset.bpm ? `- Detected Tempo: ${asset.bpm} BPM` : ''}
${asset.lufs ? `- Loudness: ${asset.lufs}` : ''}
- Binary Payload Attached: ${inlineDataPart ? 'Yes (inspect the actual visual/audio content directly)' : 'No (infer accurately from codec, container, bit depth, and asset specs)'}

Instructions:
1. Generate 4 to 6 concise, practical descriptive production tags in lowercase (e.g., lighting, mood, lens/aspect, genre, instrumentation, texture, codec tier).
2. Determine the accurate colorSpace metadata string:
   - For Video Plates / Image Keyframes / 3D assets: e.g. "ACEScct 16-bit HDR", "ACEScg Linear", "Rec.709 Gamma 2.4", "Rec.2020 PQ HDR10", or "sRGB IEC61966-2.1" based on bit depth, HDR/EXR/ProRes container, or visual dynamic range.
   - For Audio Stems: specify an explicit non-color acoustic sync profile such as "N/A (Acoustic PCM • ACEScct Sync)".
3. ${localeInstruction}`;

  const parts = inlineDataPart
    ? [inlineDataPart, { text: metadataPrompt }]
    : [{ text: metadataPrompt }];

  const systemInstruction =
    'You are a senior DI colorist, media ingest supervisor, and audio-visual post-production metadata engineer at Alexura Motion Studio AI. Always return accurate, concise production tags and industry-standard color space metadata.';

  let lastError: unknown;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: { parts },
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              tags: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description:
                  '4 to 6 concise lowercase descriptive tags covering subject, mood, visual lighting or acoustic character, and format.',
              },
              colorSpace: {
                type: Type.STRING,
                description:
                  'Standardized studio color space metadata (e.g., ACEScct 16-bit HDR, Rec.709 Gamma 2.4, sRGB IEC61966-2.1, Rec.2020 HDR10, or N/A (Acoustic PCM • ACEScct Sync)).',
              },
              summary: {
                type: Type.STRING,
                description: 'One concise technical studio ingest summary sentence (max 160 characters).',
              },
            },
            required: ['tags', 'colorSpace', 'summary'],
          },
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        throw new MediaAiError(502, 'AI_EMPTY_RESPONSE', 'Empty response returned from Gemini API.');
      }

      const parsed = JSON.parse(rawText) as {
        tags?: unknown;
        colorSpace?: unknown;
        summary?: unknown;
      };

      const tags = normalizeTags(parsed.tags, asset.category);
      const colorSpace =
        typeof parsed.colorSpace === 'string' && parsed.colorSpace.trim()
          ? parsed.colorSpace.trim().slice(0, 80)
          : asset.category === 'Audio Stems'
            ? 'N/A (Acoustic PCM)'
            : projectColorSpace || 'Rec.709 Gamma 2.4';
      const summary =
        typeof parsed.summary === 'string' && parsed.summary.trim()
          ? parsed.summary.trim().slice(0, 240)
          : `${asset.codec} • ${colorSpace}`;

      return {
        tags,
        colorSpace,
        summary,
        analyzedAt: new Date().toISOString(),
      };
    } catch (err) {
      lastError = err;
      if (attempt < 2 && isTransientGeminiError(err)) {
        await sleep(300 * (attempt + 1));
        continue;
      }
      throw mapGeminiError(err);
    }
  }

  throw mapGeminiError(lastError);
}
