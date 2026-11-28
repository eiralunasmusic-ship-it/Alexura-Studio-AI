import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useEffect } from 'react';
import { INITIAL_PROJECTS } from '../data/studioMockData';
import { StudioProvider, useStudio } from '../context/StudioContext';
import { getTranslations, LOCALE_STORAGE_KEY, type TranslationBundle } from './translations';
import type { ScreenId, SupportedLanguage } from '../types/studio';
import { WelcomeAuthView } from '../views/WelcomeAuthView';
import { StudioOnboardingView } from '../views/StudioOnboardingView';
import { DashboardView } from '../views/DashboardView';
import { ProjectLibraryView } from '../views/ProjectLibraryView';
import { NewProjectWizardView } from '../views/NewProjectWizardView';
import { MediaImportView } from '../views/MediaImportView';
import { ProjectSettingsView } from '../views/ProjectSettingsView';
import { AICopilotView } from '../views/AICopilotView';
import { StudioEngineView } from '../views/StudioEngineView';
import { TimelineEditorView } from '../views/TimelineEditorView';
import { AIStemsView } from '../views/AIStemsView';
import { LyricsPitchView } from '../views/LyricsPitchView';
import { FxBeatsView } from '../views/FxBeatsView';
import { RenderExportView } from '../views/RenderExportView';
import { RenderQueueAndPreviewModal } from '../components/RenderQueueAndPreviewModal';

function ScreenHarness({
  initialLocale,
  initialScreen,
  openRenderModal = false,
}: {
  initialLocale: SupportedLanguage;
  initialScreen: ScreenId;
  openRenderModal?: boolean;
}) {
  const { setLanguage, setScreen, setRenderModalOpen, language, activeProject } = useStudio();

  useEffect(() => {
    void setLanguage(initialLocale, { silent: true });
    setScreen(initialScreen);
    if (openRenderModal) {
      setRenderModalOpen(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialLocale, initialScreen, openRenderModal]);

  return (
    <div>
      <div data-testid="ui-locale">{language}</div>
      <div data-testid="song-lang">{activeProject.song_language}</div>
      <div data-testid="lyrics-lang">{activeProject.lyrics_language}</div>
      <div data-testid="subtitle-lang">{activeProject.output_subtitle_language}</div>
      {initialScreen === 'welcome' && <WelcomeAuthView />}
      {initialScreen === 'onboarding' && <StudioOnboardingView />}
      {initialScreen === 'dashboard' && <DashboardView />}
      {initialScreen === 'library' && <ProjectLibraryView />}
      {initialScreen === 'new-project' && <NewProjectWizardView />}
      {initialScreen === 'media' && <MediaImportView />}
      {initialScreen === 'settings' && <ProjectSettingsView />}
      {initialScreen === 'copilot' && <AICopilotView />}
      {initialScreen === 'ai-director' && <StudioEngineView engineId="ai-director" />}
      {initialScreen === 'timeline' && <TimelineEditorView />}
      {initialScreen === 'music-analyzer' && <AIStemsView />}
      {initialScreen === 'lyrics-studio' && <LyricsPitchView />}
      {initialScreen === 'fx-beats' && <FxBeatsView />}
      {initialScreen === 'export-studio' && <RenderExportView />}
      <RenderQueueAndPreviewModal />
    </div>
  );
}

const SCREENS_TO_VERIFY: Array<{
  screen: ScreenId;
  getExpected: (bundle: TranslationBundle) => string;
}> = [
  { screen: 'welcome', getExpected: (b) => b.auth.enterStudio },
  { screen: 'onboarding', getExpected: (b) => b.onboarding.phases.musicTitle },
  { screen: 'dashboard', getExpected: (b) => b.dashboard.newProject },
  { screen: 'library', getExpected: (b) => b.library.title },
  { screen: 'new-project', getExpected: (b) => b.wizard.title },
  { screen: 'media', getExpected: (b) => b.media.title },
  { screen: 'settings', getExpected: (b) => b.settings.saveConfig },
  { screen: 'copilot', getExpected: (b) => b.copilot.title },
  { screen: 'ai-director', getExpected: (b) => b.engines.catalog['ai-director'].title },
  { screen: 'timeline', getExpected: (b) => b.timeline.exportMasterBtn },
  { screen: 'music-analyzer', getExpected: (b) => b.stems.rigActive },
  { screen: 'lyrics-studio', getExpected: (b) => b.lyrics.languageContextTitle },
  { screen: 'fx-beats', getExpected: (b) => b.fxBeats.applyShortBtn },
  { screen: 'export-studio', getExpected: (b) => b.renderExport.startPriorityRenderBtn },
];

describe('Multilingual Screen Rendering & Language Independence', () => {
  beforeEach(() => {
    window.localStorage.clear();
    let mockProject = { ...INITIAL_PROJECTS[0] };
    let mockSettings: Record<string, unknown> = {
      projectId: INITIAL_PROJECTS[0].id,
      language: 'en',
      interface_locale: 'en',
      song_language: INITIAL_PROJECTS[0].song_language,
      lyrics_language: INITIAL_PROJECTS[0].lyrics_language,
      output_subtitle_language: INITIAL_PROJECTS[0].output_subtitle_language,
    };
    vi.stubGlobal(
      'fetch',
      vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
        const url = typeof input === 'string' ? input : String(input);
        if (init?.body && typeof init.body === 'string') {
          try {
            const parsed = JSON.parse(init.body);
            if (url.includes('/api/settings/')) {
              mockSettings = { ...mockSettings, ...parsed };
            } else {
              mockProject = { ...mockProject, ...parsed };
            }
          } catch {
            // ignore non-json
          }
        }
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({
            project: mockProject,
            settings: mockSettings,
          }),
        });
      })
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    window.localStorage.clear();
  });

  it('switches UI language immediately via LanguageSwitcher, updates html lang, and persists to localStorage', () => {
    render(
      <StudioProvider>
        <ScreenHarness initialLocale="en" initialScreen="welcome" />
      </StudioProvider>
    );

    expect(screen.getByText(getTranslations('en').auth.enterStudio)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'FR' }));
    expect(screen.getByText(getTranslations('fr').auth.enterStudio)).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('fr');
    expect(window.localStorage.getItem(LOCALE_STORAGE_KEY)).toBe('fr');

    fireEvent.click(screen.getByRole('button', { name: '中文' }));
    expect(screen.getByText(getTranslations('zh-CN').auth.enterStudio)).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('zh-CN');
    expect(window.localStorage.getItem(LOCALE_STORAGE_KEY)).toBe('zh-CN');
  });

  it('keeps UI interfaceLocale strictly independent from song, lyrics, and subtitle languages', async () => {
    const enBundle = getTranslations('en');
    render(
      <StudioProvider>
        <ScreenHarness initialLocale="en" initialScreen="lyrics-studio" />
      </StudioProvider>
    );

    expect(screen.getByTestId('ui-locale')).toHaveTextContent('en');

    const vocalSelect = screen.getByLabelText(enBundle.lyrics.vocalLangLabel);
    const lyricsSelect = screen.getByLabelText(enBundle.lyrics.lyricsLangLabel);
    const subtitleSelect = screen.getByLabelText(enBundle.lyrics.subtitleTargetLabel);

    fireEvent.change(vocalSelect, { target: { value: 'ja' } });
    await waitFor(() => {
      expect(screen.getByTestId('song-lang')).toHaveTextContent('ja');
    });

    fireEvent.change(lyricsSelect, { target: { value: 'ko' } });
    await waitFor(() => {
      expect(screen.getByTestId('lyrics-lang')).toHaveTextContent('ko');
    });

    fireEvent.change(subtitleSelect, { target: { value: 'fr' } });
    await waitFor(() => {
      expect(screen.getByTestId('subtitle-lang')).toHaveTextContent('fr');
    });
    expect(screen.getByTestId('ui-locale')).toHaveTextContent('en');
  });

  it.each(SCREENS_TO_VERIFY)(
    'renders screen "$screen" in EN, FR, and zh-CN with no uninterpolated {placeholders}',
    ({ screen: screenId, getExpected }) => {
      for (const locale of ['en', 'fr', 'zh-CN'] as SupportedLanguage[]) {
        const bundle = getTranslations(locale);
        const { container, unmount } = render(
          <StudioProvider>
            <ScreenHarness initialLocale={locale} initialScreen={screenId} />
          </StudioProvider>
        );

        const bodyText = container.textContent ?? '';
        expect(bodyText).toContain(getExpected(bundle));
        expect(bodyText).not.toMatch(/\{[a-zA-Z0-9_]+\}/);

        unmount();
      }
    }
  );

  it('renders RenderQueueAndPreviewModal in EN, FR, and zh-CN without uninterpolated placeholders', () => {
    for (const locale of ['en', 'fr', 'zh-CN'] as SupportedLanguage[]) {
      const bundle = getTranslations(locale);
      const { container, unmount } = render(
        <StudioProvider>
          <ScreenHarness
            initialLocale={locale}
            initialScreen="export-studio"
            openRenderModal
          />
        </StudioProvider>
      );

      const bodyText = container.textContent ?? '';
      expect(bodyText).toContain(bundle.renderModal.tabQueue);
      expect(bodyText).not.toMatch(/\{[a-zA-Z0-9_]+\}/);

      unmount();
    }
  });
});
