import { useEffect, useMemo, useRef, useState } from 'react';
import { useStudio } from '../../context/StudioContext';
import { formatMessage } from '../../i18n/translations';
import { StudioHttpError } from '../../services/api/client';
import {
  findActiveCueAtPlayhead,
  formatSubtitles,
  SUBTITLE_LANGUAGES,
  timecodeToPercent,
} from '../../services/subtitles/subtitlesService';
import type { SubtitleCue } from '../../types/studio';
import { cn } from '../../utils/cn';
import { formatNumber } from '../../utils/format';

function buildLyricsDraft(cues: SubtitleCue[]): string {
  if (cues.length === 0) {
    return `[00:01:18:12] Shadows fading in the neon glow
[00:01:24:18] Running through the electric night
[00:01:29:10] Chasing echoes at the speed of light`;
  }
  return cues.map((cue) => `[${cue.startTimecode}] ${cue.sourceText}`).join('\n');
}

export function SubtitleSidebarPanel() {
  const {
    activeProject,
    activeProjectSubtitles,
    activeProjectDurationSec,
    activeProjectFps,
    transportPlayheadPct,
    setProjectSubtitles,
    saveProjectSubtitles,
    streamProjectSubtitles,
    setSubtitleSidebarOpen,
    setTransportPlayheadPct,
    pushToast,
    language,
    t,
  } = useStudio();

  const activeCueId = useMemo(
    () =>
      findActiveCueAtPlayhead(
        activeProjectSubtitles,
        transportPlayheadPct,
        activeProjectDurationSec,
        activeProjectFps
      )?.id ?? null,
    [activeProjectSubtitles, transportPlayheadPct, activeProjectDurationSec, activeProjectFps]
  );

  const initialSourceLang =
    activeProject.lyrics_language && activeProject.lyrics_language !== 'none'
      ? activeProject.lyrics_language
      : activeProject.song_language && activeProject.song_language !== 'instrumental'
        ? activeProject.song_language
        : 'en';

  const initialTargetLang =
    activeProject.output_subtitle_language && activeProject.output_subtitle_language !== 'none'
      ? activeProject.output_subtitle_language
      : 'fr';

  const [lyricsInput, setLyricsInput] = useState(() => buildLyricsDraft(activeProjectSubtitles));
  const [sourceLanguage, setSourceLanguage] = useState<string>(initialSourceLang);
  const [targetLanguages, setTargetLanguages] = useState<string[]>(() => {
    const base = new Set<string>([initialTargetLang]);
    if (initialTargetLang !== 'fr') base.add('fr');
    if (initialTargetLang !== 'zh-CN') base.add('zh-CN');
    return Array.from(base).slice(0, 3);
  });
  const [previewLang, setPreviewLang] = useState<string>(initialTargetLang);
  const [bilingual, setBilingual] = useState<boolean>(true);
  const [isStreaming, setIsStreaming] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [streamError, setStreamError] = useState<string | null>(null);
  const [editingCueId, setEditingCueId] = useState<string | null>(null);
  const [editingDraft, setEditingDraft] = useState('');

  const abortRef = useRef<AbortController | null>(null);
  const lastProjectIdRef = useRef<string>(activeProject.id);

  useEffect(() => {
    if (lastProjectIdRef.current !== activeProject.id) {
      lastProjectIdRef.current = activeProject.id;
      abortRef.current?.abort();
      setIsStreaming(false);
      setStreamError(null);
      setEditingCueId(null);
      setLyricsInput(buildLyricsDraft(activeProjectSubtitles));
      const nextSrc =
        activeProject.lyrics_language && activeProject.lyrics_language !== 'none'
          ? activeProject.lyrics_language
          : 'en';
      const nextTarget =
        activeProject.output_subtitle_language &&
        activeProject.output_subtitle_language !== 'none'
          ? activeProject.output_subtitle_language
          : 'fr';
      setSourceLanguage(nextSrc);
      setPreviewLang(nextTarget);
      setTargetLanguages((prev) =>
        prev.includes(nextTarget) ? prev : [nextTarget, ...prev.slice(0, 2)]
      );
    }
  }, [activeProject, activeProjectSubtitles]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const availablePreviewLanguages = useMemo(() => {
    const set = new Set<string>(targetLanguages);
    for (const cue of activeProjectSubtitles) {
      for (const lang of Object.keys(cue.translations || {})) {
        set.add(lang);
      }
    }
    return Array.from(set);
  }, [targetLanguages, activeProjectSubtitles]);

  const activePreviewLang = availablePreviewLanguages.includes(previewLang)
    ? previewLang
    : availablePreviewLanguages[0] || targetLanguages[0] || 'en';

  const toggleTargetLanguage = (code: string) => {
    setTargetLanguages((prev) => {
      if (prev.includes(code)) {
        if (prev.length === 1) return prev;
        const next = prev.filter((item) => item !== code);
        if (previewLang === code) {
          setPreviewLang(next[0]);
        }
        return next;
      }
      if (prev.length >= 6) return prev;
      setPreviewLang(code);
      return [...prev, code];
    });
  };

  const handleGenerate = async () => {
    if (!lyricsInput.trim() || isStreaming) return;
    setStreamError(null);
    setEditingCueId(null);
    setIsStreaming(true);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const generated = await streamProjectSubtitles(
        {
          projectId: activeProject.id,
          lyricsInput: lyricsInput.trim(),
          sourceLanguage,
          targetLanguages,
          bpm: activeProject.bpm,
          preserveTiming: lyricsInput.includes('['),
        },
        {
          signal: controller.signal,
        }
      );

      if (!controller.signal.aborted && generated.length > 0) {
        pushToast(
          t.subtitles.generatedToastTitle,
          formatMessage(t.subtitles.generatedToastSub, {
            count: formatNumber(generated.length, language),
            langs: formatNumber(targetLanguages.length, language),
          }),
          'success'
        );
      }
    } catch (err) {
      if (controller.signal.aborted) return;
      const msg =
        err instanceof StudioHttpError || err instanceof Error
          ? err.message
          : t.errorBoundary.unknownError;
      setStreamError(msg);
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
      setIsStreaming(false);
    }
  };

  const handleAbort = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsStreaming(false);
  };

  const handleCommitCueEdit = (cueId: string) => {
    const trimmed = editingDraft.trim();
    const updated = activeProjectSubtitles.map((cue) => {
      if (cue.id !== cueId) return cue;
      return {
        ...cue,
        translations: {
          ...cue.translations,
          [activePreviewLang]: trimmed,
        },
      };
    });
    setProjectSubtitles(activeProject.id, updated);
    setEditingCueId(null);
  };

  const handleSyncToTimeline = async () => {
    setIsSaving(true);
    setStreamError(null);
    try {
      await saveProjectSubtitles(activeProject.id, activeProjectSubtitles);
      pushToast(
        t.subtitles.syncSuccessTitle,
        formatMessage(t.subtitles.syncSuccessSub, {
          count: formatNumber(activeProjectSubtitles.length, language),
          project: activeProject.title,
        }),
        'success'
      );
    } catch (err) {
      const msg =
        err instanceof StudioHttpError || err instanceof Error
          ? err.message
          : t.errorBoundary.unknownError;
      setStreamError(msg);
    } finally {
      setIsSaving(false);
    }
  };

  const handleRemoveCue = (cueId: string) => {
    const updated = activeProjectSubtitles.filter((cue) => cue.id !== cueId);
    setProjectSubtitles(activeProject.id, updated);
    if (editingCueId === cueId) {
      setEditingCueId(null);
    }
  };

  const handleExport = (format: 'srt' | 'vtt' | 'lrc') => {
    if (activeProjectSubtitles.length === 0) return;
    const content = formatSubtitles(
      activeProjectSubtitles,
      activePreviewLang,
      format,
      bilingual
    );
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeProject.slug || 'subtitles'}-${activePreviewLang}.${format}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    pushToast(
      formatMessage(t.subtitles.exportedToastTitle, { format: format.toUpperCase() }),
      formatMessage(t.subtitles.exportedToastSub, {
        count: formatNumber(activeProjectSubtitles.length, language),
        lang: activePreviewLang.toUpperCase(),
      }),
      'success'
    );
  };

  return (
    <div
      className="flex flex-col h-full bg-surface-container-low border-l border-outline-variant/25 text-on-surface"
      data-testid="subtitle-sidebar-panel"
    >
      {/* Panel Header */}
      <div className="h-16 px-4 flex items-center justify-between gap-2 border-b border-outline-variant/20 shrink-0">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span
              className="material-symbols-outlined text-[18px] text-primary shrink-0"
              aria-hidden="true"
            >
              subtitles
            </span>
            <h2 className="text-[14px] font-semibold tracking-tight text-on-surface truncate">
              {t.subtitles.panelTitle}
            </h2>
          </div>
          <div className="text-[11px] font-mono text-on-surface-variant truncate tabular-nums">
            {activeProject.title} · {formatNumber(activeProject.bpm, language)} BPM ·{' '}
            {formatMessage(t.subtitles.cueCountLabel, {
              count: formatNumber(activeProjectSubtitles.length, language),
            })}
          </div>
        </div>
        <button
          type="button"
          onClick={() => setSubtitleSidebarOpen(false)}
          aria-label={t.subtitles.closeAria}
          className="p-1.5 rounded-lg text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-colors cursor-pointer shrink-0"
        >
          <span className="material-symbols-outlined text-[18px]">close</span>
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* Source Lyrics Input */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="subtitle-lyrics-input"
              className="font-label-caps text-[10.5px] text-on-surface-variant"
            >
              {t.subtitles.lyricsInputLabel}
            </label>
            <button
              type="button"
              onClick={() => setLyricsInput(buildLyricsDraft(activeProjectSubtitles))}
              className="text-[11px] font-medium text-primary hover:underline cursor-pointer whitespace-nowrap shrink-0"
            >
              {t.subtitles.pullFromLyricsBtn}
            </button>
          </div>
          <textarea
            id="subtitle-lyrics-input"
            rows={4}
            value={lyricsInput}
            onChange={(e) => setLyricsInput(e.target.value)}
            placeholder={t.subtitles.lyricsPlaceholder}
            className="w-full px-3 py-2 rounded-lg bg-surface-container-lowest border border-outline-variant/25 text-[12.5px] leading-relaxed text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none focus:border-primary resize-y font-mono"
          />
        </div>

        {/* Source & Target Language Controls */}
        <div className="space-y-3">
          <label className="flex flex-col gap-1">
            <span className="font-label-caps text-[10px] text-on-surface-variant">
              {t.subtitles.sourceLangLabel}
            </span>
            <select
              aria-label={t.subtitles.sourceLangLabel}
              value={sourceLanguage}
              onChange={(e) => setSourceLanguage(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg bg-surface-container-lowest border border-outline-variant/25 text-[12.5px] text-on-surface focus:outline-none focus:border-primary"
            >
              {SUBTITLE_LANGUAGES.map((code) => (
                <option key={code} value={code}>
                  {t.creativeLanguages[code]}
                </option>
              ))}
            </select>
          </label>

          <div className="space-y-1.5">
            <div className="font-label-caps text-[10px] text-on-surface-variant">
              {t.subtitles.targetLangsLabel}
            </div>
            <div
              role="group"
              aria-label={t.subtitles.targetLangsLabel}
              className="flex flex-wrap gap-1.5"
            >
              {SUBTITLE_LANGUAGES.map((code) => {
                const selected = targetLanguages.includes(code);
                return (
                  <button
                    key={code}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => toggleTargetLanguage(code)}
                    className={cn(
                      'px-2.5 py-1 rounded-lg text-[11px] font-mono border transition-colors cursor-pointer whitespace-nowrap shrink-0',
                      selected
                        ? 'bg-primary/15 text-primary border-primary/40 font-semibold'
                        : 'bg-surface-container-lowest text-on-surface-variant border-outline-variant/25 hover:text-on-surface'
                    )}
                  >
                    {code.toUpperCase()}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isStreaming || !lyricsInput.trim()}
              onClick={() => void handleGenerate()}
              className={cn(
                'flex-1 h-9 px-3 rounded-lg font-medium text-[12.5px] flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0',
                isStreaming || !lyricsInput.trim()
                  ? 'bg-primary/40 text-on-primary/70 cursor-not-allowed'
                  : 'bg-primary text-on-primary hover:bg-primary-container'
              )}
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                {isStreaming ? 'sync' : 'translate'}
              </span>
              <span>{isStreaming ? t.subtitles.generatingBtn : t.subtitles.generateBtn}</span>
            </button>

            {isStreaming && (
              <button
                type="button"
                onClick={handleAbort}
                className="h-9 px-3 rounded-lg bg-error-container/30 border border-error/40 text-error text-[12px] font-medium hover:bg-error-container/45 cursor-pointer whitespace-nowrap shrink-0"
              >
                {t.subtitles.stopBtn}
              </button>
            )}
          </div>
        </div>

        {/* Explicit Error Banner (never swallowed or mocked) */}
        {streamError && (
          <div
            role="alert"
            className="rounded-lg p-3 bg-error-container/20 border border-error/40 text-[12px] text-error space-y-1"
          >
            <div className="font-semibold">{t.subtitles.errorBannerTitle}</div>
            <div className="text-on-surface-variant leading-snug">{streamError}</div>
          </div>
        )}

        {/* Caption Preview Controls */}
        <div className="pt-2 border-t border-outline-variant/20 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-label-caps text-[10px] text-on-surface-variant">
              {t.subtitles.previewLangLabel}
            </span>
            <button
              type="button"
              aria-pressed={bilingual}
              onClick={() => setBilingual((b) => !b)}
              className={cn(
                'px-2 py-0.5 rounded text-[11px] font-mono border cursor-pointer whitespace-nowrap shrink-0 transition-colors',
                bilingual
                  ? 'bg-secondary/15 text-secondary border-secondary/40'
                  : 'bg-surface-container-lowest text-on-surface-variant border-outline-variant/25'
              )}
            >
              {t.subtitles.bilingualToggle}
            </button>
          </div>

          <div
            role="group"
            aria-label={t.subtitles.previewLangLabel}
            className="flex items-center gap-1.5 overflow-x-auto pb-1"
          >
            {availablePreviewLanguages.map((code) => (
              <button
                key={code}
                type="button"
                aria-pressed={activePreviewLang === code}
                onClick={() => {
                  setPreviewLang(code);
                  setEditingCueId(null);
                }}
                className={cn(
                  'px-2.5 py-1 rounded-lg text-[11px] font-mono border cursor-pointer whitespace-nowrap shrink-0 transition-colors',
                  activePreviewLang === code
                    ? 'bg-secondary/15 text-secondary border-secondary/45 font-semibold'
                    : 'bg-surface-container text-on-surface-variant border-outline-variant/20 hover:text-on-surface'
                )}
              >
                {code.toUpperCase()}
              </button>
            ))}
          </div>

          {isStreaming && (
            <div className="text-[11px] font-mono text-tertiary flex items-center gap-1.5">
              <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                graphic_eq
              </span>
              <span>{t.subtitles.streamingStatus}</span>
            </div>
          )}

          {/* Subtitle Cues List */}
          {activeProjectSubtitles.length === 0 ? (
            <div className="rounded-lg border border-outline-variant/20 bg-surface-container-lowest p-4 text-center space-y-1">
              <div className="text-[12.5px] font-medium text-on-surface">
                {t.subtitles.emptyStateTitle}
              </div>
              <p className="text-[11.5px] text-on-surface-variant leading-relaxed">
                {t.subtitles.emptyStateSub}
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {activeProjectSubtitles.map((cue) => {
                const translated = cue.translations?.[activePreviewLang] || '';
                const isEditing = editingCueId === cue.id;
                const isCueActive = cue.id === activeCueId;
                return (
                  <div
                    key={cue.id}
                    className={cn(
                      'rounded-lg p-2.5 border space-y-1.5 transition-colors',
                      isCueActive
                        ? 'bg-surface-container-high border-primary/40'
                        : 'bg-surface-container-lowest border-outline-variant/20'
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setTransportPlayheadPct(
                            timecodeToPercent(
                              cue.startTimecode,
                              activeProjectDurationSec,
                              activeProjectFps
                            )
                          )
                        }
                        aria-label={formatMessage(t.subtitles.jumpTimecodeAria, {
                          timecode: cue.startTimecode,
                        })}
                        className="font-mono text-[11px] text-primary hover:underline tabular-nums cursor-pointer"
                      >
                        {cue.startTimecode} → {cue.endTimecode}
                      </button>
                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingCueId(cue.id);
                            setEditingDraft(translated || cue.sourceText);
                          }}
                          aria-label={t.subtitles.editTranslationAria}
                          className="p-1 rounded text-on-surface-variant hover:text-on-surface hover:bg-surface-container cursor-pointer shrink-0"
                        >
                          <span className="material-symbols-outlined text-[14px]">edit</span>
                        </button>
                        {!isStreaming && (
                          <button
                            type="button"
                            onClick={() => handleRemoveCue(cue.id)}
                            aria-label={t.subtitles.deleteCueAria}
                            className="p-1 rounded text-on-surface-variant hover:text-error hover:bg-surface-container cursor-pointer shrink-0"
                          >
                            <span className="material-symbols-outlined text-[14px]">delete</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {isEditing ? (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={editingDraft}
                          onChange={(e) => setEditingDraft(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') handleCommitCueEdit(cue.id);
                            if (e.key === 'Escape') setEditingCueId(null);
                          }}
                          className="flex-1 min-w-0 px-2 py-1 rounded bg-surface-container border border-primary/40 text-[12px] text-on-surface focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => handleCommitCueEdit(cue.id)}
                          className="px-2 py-1 rounded bg-primary text-on-primary text-[11px] font-medium cursor-pointer whitespace-nowrap shrink-0"
                        >
                          {t.common.save}
                        </button>
                      </div>
                    ) : (
                      <div className="text-[12.5px] font-medium text-on-surface leading-snug">
                        {translated || cue.sourceText}
                      </div>
                    )}

                    {bilingual && translated && translated !== cue.sourceText && (
                      <div className="text-[11px] text-on-surface-variant leading-snug">
                        {cue.sourceText}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Footer Sync & Export Bar */}
      <div className="p-3 border-t border-outline-variant/20 bg-surface-container-lowest/70 space-y-2 shrink-0">
        <button
          type="button"
          disabled={isSaving || isStreaming || activeProjectSubtitles.length === 0}
          onClick={() => void handleSyncToTimeline()}
          className={cn(
            'w-full h-9 px-3 rounded-lg font-medium text-[12px] flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0',
            isSaving || isStreaming || activeProjectSubtitles.length === 0
              ? 'bg-surface-container text-on-surface-variant/60 cursor-not-allowed'
              : 'bg-primary-container text-on-primary-container hover:opacity-90'
          )}
        >
          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
            sync
          </span>
          <span>{t.subtitles.syncBtn}</span>
        </button>

        <div className="grid grid-cols-3 gap-1.5">
          <button
            type="button"
            disabled={activeProjectSubtitles.length === 0}
            onClick={() => handleExport('srt')}
            className="h-8 px-2 rounded-lg bg-surface-container hover:bg-surface-container-high border border-outline-variant/25 text-[11px] font-medium text-on-surface disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
          >
            {t.subtitles.exportSrtBtn}
          </button>
          <button
            type="button"
            disabled={activeProjectSubtitles.length === 0}
            onClick={() => handleExport('vtt')}
            className="h-8 px-2 rounded-lg bg-surface-container hover:bg-surface-container-high border border-outline-variant/25 text-[11px] font-medium text-on-surface disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
          >
            {t.subtitles.exportVttBtn}
          </button>
          <button
            type="button"
            disabled={activeProjectSubtitles.length === 0}
            onClick={() => handleExport('lrc')}
            className="h-8 px-2 rounded-lg bg-surface-container hover:bg-surface-container-high border border-outline-variant/25 text-[11px] font-medium text-on-surface disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
          >
            {t.subtitles.exportLrcBtn}
          </button>
        </div>
      </div>
    </div>
  );
}
