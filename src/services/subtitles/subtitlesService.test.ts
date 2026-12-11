import { describe, expect, it } from 'vitest';
import type { SubtitleCue } from '../../types/studio';
import {
  findActiveCueAtPlayhead,
  formatSubtitles,
  parseSseFrames,
} from './subtitlesService';

describe('subtitlesService utilities', () => {
  it('parses chunked SSE frames and preserves incomplete remainder', () => {
    const chunk1 = 'event: start\ndata: {"projectId":"p1"}\n\nevent: cue\ndata: {"cue":';
    const first = parseSseFrames(chunk1);
    expect(first.events).toHaveLength(1);
    expect(first.events[0]).toEqual({
      event: 'start',
      data: '{"projectId":"p1"}',
    });
    expect(first.remainder).toBe('event: cue\ndata: {"cue":');

    const chunk2 = `${first.remainder}{"id":"c1"}}\n\n`;
    const second = parseSseFrames(chunk2);
    expect(second.events).toHaveLength(1);
    expect(second.events[0]).toEqual({
      event: 'cue',
      data: '{"cue":{"id":"c1"}}',
    });
    expect(second.remainder).toBe('');
  });

  it('formats cues cleanly to SRT, WebVTT, LRC, and bilingual captions', () => {
    const cues: SubtitleCue[] = [
      {
        id: 'c1',
        startTimecode: '00:01:18:12',
        endTimecode: '00:01:24:00',
        sourceText: 'Shadows fading in the neon glow',
        sourceLanguage: 'en',
        translations: {
          fr: 'Les ombres s’effacent dans la lueur néon',
        },
      },
    ];

    const srt = formatSubtitles(cues, 'fr', 'srt', false);
    expect(srt).toContain('1\n00:01:18,500 --> 00:01:24,000\nLes ombres s’effacent dans la lueur néon');

    const vtt = formatSubtitles(cues, 'fr', 'vtt', true);
    expect(vtt.startsWith('WEBVTT')).toBe(true);
    expect(vtt).toContain('00:01:18.500 --> 00:01:24.000');
    expect(vtt).toContain('Les ombres s’effacent dans la lueur néon\nShadows fading in the neon glow');

    const lrc = formatSubtitles(cues, 'fr', 'lrc', false);
    expect(lrc).toBe('[01:18.50]Les ombres s’effacent dans la lueur néon');
  });

  it('matches active cue dynamically from transport playhead percentage', () => {
    const cues: SubtitleCue[] = [
      {
        id: 'c1',
        startTimecode: '00:00:10:00',
        endTimecode: '00:00:20:00',
        sourceText: 'First line',
        sourceLanguage: 'en',
        translations: {},
      },
      {
        id: 'c2',
        startTimecode: '00:00:50:00',
        endTimecode: '00:01:00:00',
        sourceText: 'Second line',
        sourceLanguage: 'en',
        translations: {},
      },
    ];
    // 55% of 100s = 55s -> matches second cue
    expect(findActiveCueAtPlayhead(cues, 55, 100, 24)?.id).toBe('c2');
    // 15% of 100s = 15s -> matches first cue
    expect(findActiveCueAtPlayhead(cues, 15, 100, 24)?.id).toBe('c1');
  });
});
