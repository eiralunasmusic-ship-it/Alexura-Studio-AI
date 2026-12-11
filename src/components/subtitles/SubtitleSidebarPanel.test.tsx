import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { StudioProvider } from '../../context/StudioContext';
import { en } from '../../i18n/en';
import { SubtitleSidebarPanel } from './SubtitleSidebarPanel';

function buildSseStreamResponse(frames: string[]): Response {
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const frame of frames) {
        controller.enqueue(encoder.encode(frame));
      }
      controller.close();
    },
  });
  return new Response(stream, {
    status: 200,
    headers: { 'Content-Type': 'text/event-stream' },
  });
}

describe('SubtitleSidebarPanel', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('streams generated multilingual subtitle cues live and supports inline translation editing', async () => {
    const streamedCue = {
      id: 'sub-live-1',
      startTimecode: '00:00:10:00',
      endTimecode: '00:00:14:12',
      sourceText: 'Digital rain across the skyline',
      sourceLanguage: 'en',
      translations: {
        fr: 'Pluie numérique sur la ligne d’horizon',
        'zh-CN': '数字细雨掠过天际线',
      },
      status: 'ACTIVE',
    };

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      buildSseStreamResponse([
        'event: start\ndata: {"projectId":"proj-neon-horizon","sourceLanguage":"en","targetLanguages":["fr","zh-CN"]}\n\n',
        `event: cue\ndata: ${JSON.stringify({ cue: streamedCue })}\n\n`,
        `event: done\ndata: ${JSON.stringify({ projectId: 'proj-neon-horizon', cues: [streamedCue] })}\n\n`,
      ])
    );

    render(
      <StudioProvider>
        <SubtitleSidebarPanel />
      </StudioProvider>
    );

    const textarea = screen.getByLabelText(en.subtitles.lyricsInputLabel);
    fireEvent.change(textarea, { target: { value: 'Digital rain across the skyline' } });

    const generateBtn = screen.getByRole('button', { name: en.subtitles.generateBtn });
    fireEvent.click(generateBtn);

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledTimes(1);
    });

    expect(
      await screen.findByText('数字细雨掠过天际线')
    ).toBeInTheDocument();

    // Switch preview track to French
    const previewGroup = screen.getByRole('group', { name: en.subtitles.previewLangLabel });
    fireEvent.click(within(previewGroup).getByRole('button', { name: 'FR' }));
    expect(
      screen.getByText('Pluie numérique sur la ligne d’horizon')
    ).toBeInTheDocument();

    // Edit translation inline
    fireEvent.click(screen.getByRole('button', { name: en.subtitles.editTranslationAria }));
    const editInput = screen.getByDisplayValue('Pluie numérique sur la ligne d’horizon');
    fireEvent.change(editInput, { target: { value: 'Pluie digitale sur les toits' } });
    fireEvent.click(screen.getByRole('button', { name: en.common.save }));

    expect(screen.getByText('Pluie digitale sur les toits')).toBeInTheDocument();
  });

  it('surfaces backend streaming errors explicitly without mocking fallback captions', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          error: 'Gemini API key is not configured on the server.',
          code: 'AI_KEY_MISSING',
        }),
        { status: 500, headers: { 'Content-Type': 'application/json' } }
      )
    );

    render(
      <StudioProvider>
        <SubtitleSidebarPanel />
      </StudioProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: en.subtitles.generateBtn }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(en.subtitles.errorBannerTitle);
    expect(alert).toHaveTextContent('Gemini API key is not configured on the server.');
  });
});
