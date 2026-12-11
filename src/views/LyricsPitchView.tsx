import { useEffect, useRef, useState } from 'react';
import { WorkstationTabBar } from '../components/WorkstationTabBar';
import { useStudio } from '../context/StudioContext';
import { formatMessage, LANGUAGE_LABELS } from '../i18n/translations';
import {
  CREATIVE_LANGUAGE_CODES,
  OUTPUT_SUBTITLE_LANGUAGE_CODES,
} from '../schemas/settings.schema';
import { formatSubtitles } from '../services/subtitles/subtitlesService';
import type { SubtitleCue } from '../types/studio';
import { formatDecimal, formatNumber, formatPercent } from '../utils/format';

interface PitchNote {
  id: string;
  syllable: string;
  noteIdx: number; // 0 = G4, 1 = F#4, 2 = E4, 3 = D4, 4 = C#4, 5 = B3, 6 = A3
  leftPct: number;
  widthPct: number;
  tone: 'secondary' | 'primary-container' | 'primary';
}

const NOTES = ['G4', 'F#4', 'E4', 'D4', 'C#4', 'B3', 'A3'];
const NOTE_FREQS = [392.0, 369.99, 329.63, 293.66, 277.18, 246.94, 220.0];

function parseTimecodeToSeconds(tc: string): number {
  const parts = tc.split(':').map((n) => Number.parseInt(n, 10) || 0);
  if (parts.length === 4) {
    return parts[0] * 3600 + parts[1] * 60 + parts[2] + parts[3] / 24;
  }
  if (parts.length === 3) {
    return parts[0] * 3600 + parts[1] * 60 + parts[2];
  }
  return 0;
}

function formatSrtTimestamp(secondsTotal: number): string {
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
  return `${hours}:${mins}:${secs},${ms}`;
}

const INITIAL_NOTES: PitchNote[] = [
  { id: 'n1', syllable: 'Run-', noteIdx: 4, leftPct: 4, widthPct: 12, tone: 'secondary' },
  { id: 'n2', syllable: '-ning', noteIdx: 3, leftPct: 17, widthPct: 12, tone: 'secondary' },
  {
    id: 'n3',
    syllable: 'through',
    noteIdx: 2,
    leftPct: 31,
    widthPct: 13,
    tone: 'primary-container',
  },
  { id: 'n4', syllable: 'the', noteIdx: 1, leftPct: 46, widthPct: 10, tone: 'primary' },
  { id: 'n5', syllable: 'e-', noteIdx: 1, leftPct: 58, widthPct: 9, tone: 'secondary' },
  { id: 'n6', syllable: '-lec-', noteIdx: 2, leftPct: 69, widthPct: 10, tone: 'secondary' },
  {
    id: 'n7',
    syllable: '-tric',
    noteIdx: 2,
    leftPct: 81,
    widthPct: 9,
    tone: 'primary-container',
  },
  {
    id: 'n8',
    syllable: 'night',
    noteIdx: 3,
    leftPct: 91,
    widthPct: 8,
    tone: 'primary-container',
  },
];

const VOCAL_BARS = [
  6, 14, 20, 10, 24, 16, 8, 22, 28, 18, 12, 24, 20, 10, 26, 22, 16, 8, 24, 28, 18,
  12, 22, 16, 6, 20, 26, 18, 10, 24, 14, 22, 8, 18, 26, 16, 10, 20, 24, 14, 6, 18,
  22, 12, 20, 8, 16, 24, 10, 18, 6, 12,
];

interface LyricCueItem {
  id: string;
  timecode: string;
  status: 'PLAYED' | 'ACTIVE' | 'UPCOMING';
  text: string;
  translatedText?: string;
  syllables?: string[];
}

const INITIAL_LYRICS: LyricCueItem[] = [
  {
    id: 'l1',
    timecode: '00:01:18:12',
    status: 'PLAYED',
    text: 'Shadows fading in the neon glow',
  },
  {
    id: 'l2',
    timecode: '00:01:24:18',
    status: 'ACTIVE',
    text: 'Running through the electric night',
    syllables: ['Run-ning', 'through', 'the', 'e-lec-tric', 'night'],
  },
  {
    id: 'l3',
    timecode: '00:01:29:10',
    status: 'UPCOMING',
    text: 'Chasing echoes at the speed of light',
  },
];

export function LyricsPitchView() {
  const {
    activeProject,
    activeProjectSettings,
    saveProjectSettings,
    updateProject,
    activeProjectSubtitles,
    setProjectSubtitles,
    saveProjectSubtitles,
    setSubtitleSidebarOpen,
    setScreen,
    pushToast,
    t,
    language,
    transportPlaying: isPlaying,
    setTransportPlaying: setIsPlaying,
    transportLoop: loopActive,
    setTransportLoop: setLoopActive,
    transportPlayheadPct: playheadPct,
    setTransportPlayheadPct: setPlayheadPct,
    activeTimecode,
  } = useStudio();

  const [notes, setNotes] = useState<PitchNote[]>(INITIAL_NOTES);
  const [selectedNoteId, setSelectedNoteId] = useState('n4');

  const [retuneMs, setRetuneMs] = useState(0);
  const [humanizePct, setHumanizePct] = useState(18);
  const [formantSt, setFormantSt] = useState(0.5);

  const [scaleLock, setScaleLock] = useState(true);
  const [vibratoSmooth, setVibratoSmooth] = useState(true);
  const [lipSyncBind, setLipSyncBind] = useState(true);

  const [localLyrics, setLocalLyrics] = useState<LyricCueItem[]>(INITIAL_LYRICS);
  const [activeSyllableIdx, setActiveSyllableIdx] = useState(2);
  const [editingLineId, setEditingLineId] = useState<string | null>(null);
  const [editingDraft, setEditingDraft] = useState('');
  const audioCtxRef = useRef<AudioContext | null>(null);

  const targetSubLang =
    activeProject.output_subtitle_language && activeProject.output_subtitle_language !== 'none'
      ? activeProject.output_subtitle_language
      : '';

  const lyrics: LyricCueItem[] =
    activeProjectSubtitles.length > 0
      ? activeProjectSubtitles.map((cue, idx) => ({
          id: cue.id,
          timecode: cue.startTimecode,
          status: cue.status || (idx === 0 ? 'ACTIVE' : 'UPCOMING'),
          text: cue.sourceText,
          translatedText: targetSubLang ? cue.translations?.[targetSubLang] : undefined,
          syllables: cue.syllables,
        }))
      : localLyrics;

  const playPitchNote = (noteIdx: number) => {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
        audioCtxRef.current = new AudioCtx();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') {
        void ctx.resume();
      }
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const freq = NOTE_FREQS[Math.max(0, Math.min(NOTE_FREQS.length - 1, noteIdx))];
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      gain.gain.setValueAtTime(0.06, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.18);
    } catch {
      // Ignore Web Audio errors in test environments
    }
  };

  useEffect(() => {
    return () => {
      if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
        audioCtxRef.current.close().catch(() => {});
      }
    };
  }, []);

  useEffect(() => {
    if (!isPlaying) return;
    const activeLine = lyrics.find((l) => l.status === 'ACTIVE' && l.syllables?.length);
    if (!activeLine?.syllables?.length) return;
    const idx = Math.min(
      activeLine.syllables.length - 1,
      Math.max(0, Math.floor((playheadPct / 100) * activeLine.syllables.length))
    );
    setActiveSyllableIdx(idx);
  }, [isPlaying, playheadPct, lyrics]);

  const shiftSelectedNote = (delta: number) => {
    setNotes((prev) =>
      prev.map((n) => {
        if (n.id !== selectedNoteId) return n;
        const nextIdx = Math.max(0, Math.min(NOTES.length - 1, n.noteIdx + delta));
        playPitchNote(nextIdx);
        return { ...n, noteIdx: nextIdx };
      })
    );
  };

  const resolveCreativeLabel = (code: string | null | undefined, forLyrics = false) => {
    if (!code || code === 'none') {
      return forLyrics ? t.creativeLanguages.instrumental : t.creativeLanguages.none;
    }
    if (code in t.creativeLanguages) {
      return t.creativeLanguages[code as keyof typeof t.creativeLanguages];
    }
    return code;
  };

  const handleCreativeLanguageChange = (
    field: 'song_language' | 'lyrics_language' | 'output_subtitle_language',
    value: string
  ) => {
    void updateProject(activeProject.id, { [field]: value });
    void saveProjectSettings(activeProject.id, {
      ...activeProjectSettings,
      [field]: value,
    });
  };

  const subtitleLabel = resolveCreativeLabel(activeProject.output_subtitle_language);

  const handleExportSrt = () => {
    const srtContent =
      activeProjectSubtitles.length > 0
        ? formatSubtitles(
            activeProjectSubtitles,
            targetSubLang || activeProject.lyrics_language || 'en',
            'srt'
          )
        : lyrics
            .map((l, idx) => {
              const startSec = parseTimecodeToSeconds(l.timecode);
              const nextItem = lyrics[idx + 1];
              const rawEnd = nextItem
                ? parseTimecodeToSeconds(nextItem.timecode) - 0.1
                : startSec + 4.5;
              const endSec = Math.max(startSec + 1.5, rawEnd);
              return `${idx + 1}\n${formatSrtTimestamp(startSec)} --> ${formatSrtTimestamp(endSec)}\n${l.text}\n`;
            })
            .join('\n');
    const blob = new Blob([srtContent], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeProject.slug || 'neon-horizon'}-lyrics.srt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    pushToast(
      t.lyrics.srtExportedTitle,
      formatMessage(t.lyrics.srtExportedSub, {
        count: formatNumber(lyrics.length, language),
        lang: subtitleLabel,
      }),
      'success'
    );
  };

  const handleAddCue = () => {
    if (activeProjectSubtitles.length > 0) {
      const nextSub: SubtitleCue = {
        id: `sub-${Date.now()}`,
        startTimecode: '00:01:34:04',
        endTimecode: '00:01:38:12',
        sourceText: 'Synthwave horizon burning bright',
        sourceLanguage: activeProject.lyrics_language || 'en',
        translations: {},
        status: 'UPCOMING',
      };
      setProjectSubtitles(activeProject.id, [...activeProjectSubtitles, nextSub]);
    } else {
      const nextCue: LyricCueItem = {
        id: `l-${Date.now()}`,
        timecode: '00:01:34:04',
        status: 'UPCOMING',
        text: 'Synthwave horizon burning bright',
      };
      setLocalLyrics((prev) => [...prev, nextCue]);
    }
    pushToast(t.lyrics.cueStagedTitle, t.lyrics.cueStagedSub, 'info');
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-[1440px] mx-auto space-y-5">
      <WorkstationTabBar />

      {/* Independent Project Multilingual Pipeline Strip */}
      <section className="bg-surface-container-low rounded-2xl p-4 border border-outline-variant/25 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="material-symbols-outlined text-[18px] text-secondary shrink-0">
              translate
            </span>
            <h2 className="font-headline-sm text-on-surface truncate">
              {t.lyrics.languageContextTitle}
            </h2>
          </div>
          <span className="px-2.5 py-1 rounded bg-primary/15 text-primary font-label-code-sm border border-primary/25 shrink-0">
            {formatMessage(t.lyrics.uiIndependentBadge, {
              locale: LANGUAGE_LABELS[language].code,
            })}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <label className="flex flex-col gap-1">
            <span className="font-label-caps text-[10px] text-on-surface-variant">
              {t.lyrics.vocalLangLabel}
            </span>
            <select
              value={activeProject.song_language}
              onChange={(e) => handleCreativeLanguageChange('song_language', e.target.value)}
              className="px-3 py-2 rounded-xl bg-surface-container-lowest border border-outline-variant/25 text-on-surface text-[13px] focus:outline-none focus:border-primary"
            >
              {CREATIVE_LANGUAGE_CODES.map((code) => (
                <option key={code} value={code}>
                  {t.creativeLanguages[code]}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-label-caps text-[10px] text-on-surface-variant">
              {t.lyrics.lyricsLangLabel}
            </span>
            <select
              value={activeProject.lyrics_language}
              onChange={(e) => handleCreativeLanguageChange('lyrics_language', e.target.value)}
              className="px-3 py-2 rounded-xl bg-surface-container-lowest border border-outline-variant/25 text-on-surface text-[13px] focus:outline-none focus:border-primary"
            >
              {OUTPUT_SUBTITLE_LANGUAGE_CODES.map((code) => (
                <option key={code} value={code}>
                  {code === 'none'
                    ? t.creativeLanguages.instrumental
                    : t.creativeLanguages[code]}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-label-caps text-[10px] text-on-surface-variant">
              {t.lyrics.subtitleTargetLabel}
            </span>
            <select
              value={activeProject.output_subtitle_language}
              onChange={(e) =>
                handleCreativeLanguageChange('output_subtitle_language', e.target.value)
              }
              className="px-3 py-2 rounded-xl bg-surface-container-lowest border border-outline-variant/25 text-on-surface text-[13px] focus:outline-none focus:border-primary"
            >
              {OUTPUT_SUBTITLE_LANGUAGE_CODES.map((code) => (
                <option key={code} value={code}>
                  {t.creativeLanguages[code]}
                </option>
              ))}
            </select>
          </label>
        </div>
      </section>

      {/* 1. Vocal Telemetry & Transport Header */}
      <section className="flex flex-col gap-3 bg-surface-container rounded-2xl p-4 border border-outline-variant/20 shadow-md">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-2 h-2 rounded-full bg-tertiary shrink-0 animate-pulse" />
            <span className="font-label-code-sm text-on-surface-variant truncate">
              F# MIN • 432Hz • {formatPercent(99.4, language)} • {activeProject.title}
            </span>
          </div>
          <span className="font-label-caps text-tertiary bg-tertiary/15 px-2.5 py-0.5 rounded shrink-0">
            {t.lyrics.whisperSyncBadge}
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 bg-surface-container-lowest rounded-xl p-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsPlaying((p) => !p)}
              className="w-9 h-9 rounded-lg bg-primary-container text-on-primary-container flex items-center justify-center active:scale-95 transition-transform shadow-sm cursor-pointer"
              aria-label={isPlaying ? t.lyrics.pauseAuditionAria : t.lyrics.playAuditionAria}
            >
              <span
                className="material-symbols-outlined text-[20px]"
                style={{ fontVariationSettings: "'FILL' 1" }}
              >
                {isPlaying ? 'pause' : 'play_arrow'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                setIsPlaying(false);
                setPlayheadPct(0);
              }}
              className="w-9 h-9 rounded-lg bg-surface-container-high text-on-surface-variant hover:text-on-surface flex items-center justify-center active:scale-95 transition-transform cursor-pointer"
              aria-label={t.lyrics.stopAria}
            >
              <span
                className="material-symbols-outlined text-[18px]"
                style={{ fontVariationSettings: "'FILL' 1" }}
              >
                stop
              </span>
            </button>
            <button
              type="button"
              onClick={() => setLoopActive((l) => !l)}
              className={`w-9 h-9 rounded-lg flex items-center justify-center active:scale-95 transition-transform cursor-pointer ${
                loopActive
                  ? 'bg-secondary-container text-on-secondary-container'
                  : 'bg-surface-container-high text-on-surface-variant'
              }`}
              aria-label={t.lyrics.loopAria}
            >
              <span className="material-symbols-outlined text-[18px]">repeat</span>
            </button>
          </div>

          <div className="flex flex-col items-end min-w-0">
            <span className="font-label-code-lg text-primary tracking-wider tabular-nums">
              {activeTimecode}
            </span>
            <span className="font-label-code-sm text-outline tabular-nums">
              / {activeProject.duration} • {formatNumber(activeProject.bpm, language)} BPM
            </span>
          </div>
        </div>

        {/* Scrubbable Vocal-Only Waveform Strip */}
        <div
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const pct = Math.max(
              0,
              Math.min(100, ((e.clientX - rect.left) / rect.width) * 100)
            );
            setPlayheadPct(pct);
          }}
          className="relative w-full h-12 bg-surface-container-lowest rounded-lg overflow-hidden flex items-center px-1 cursor-ew-resize"
        >
          <svg
            aria-hidden="true"
            className="w-full h-9 text-tertiary"
            preserveAspectRatio="none"
            viewBox="0 0 320 32"
          >
            {VOCAL_BARS.map((h, i) => {
              const x = 4 + i * 6;
              const isMid = i >= 25 && i <= 29;
              const fill = isMid
                ? i <= 26
                  ? '#78a9ff'
                  : '#a58bff'
                : 'currentColor';
              return (
                <rect
                  key={i}
                  fill={fill}
                  height={h}
                  opacity={i >= 14 && i <= 29 ? 0.9 : 0.45}
                  rx="1"
                  width="3"
                  x={x}
                  y={(32 - h) / 2}
                />
              );
            })}
          </svg>
          <div
            className="absolute top-0 bottom-0 w-0.5 bg-primary-container shadow-[0_0_8px_rgba(120,169,255,0.8)] pointer-events-none"
            style={{ left: `${playheadPct}%` }}
          />
        </div>
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left: Piano-Roll Pitch & Phoneme Editor + Autotune Controls */}
        <div className="xl:col-span-7 space-y-4">
          <section className="flex flex-col bg-surface-container rounded-2xl p-4 gap-3 border border-outline-variant/20 shadow-md">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="material-symbols-outlined text-[17px] text-secondary shrink-0">
                  piano
                </span>
                <span className="font-label-caps text-on-surface truncate">
                  {t.lyrics.pitchRollHeading}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => shiftSelectedNote(-1)}
                  className="px-2 py-0.5 rounded bg-surface-container-high hover:bg-surface-container-highest text-on-surface font-label-code-sm cursor-pointer"
                  title={t.lyrics.shiftUpTitle}
                >
                  +1 ST
                </button>
                <button
                  type="button"
                  onClick={() => shiftSelectedNote(1)}
                  className="px-2 py-0.5 rounded bg-surface-container-high hover:bg-surface-container-highest text-on-surface font-label-code-sm cursor-pointer"
                  title={t.lyrics.shiftDownTitle}
                >
                  -1 ST
                </button>
                <span className="font-label-code-sm text-secondary bg-secondary/15 px-2 py-0.5 rounded">
                  {t.lyrics.neuralPitchLabel}: {scaleLock ? t.renderModal.onLabel : t.lyrics.freeMode}
                </span>
              </div>
            </div>

            <div className="relative w-full bg-surface-container-lowest rounded-xl overflow-hidden border border-white/5">
              {/* Beat Markers Top Bar */}
              <div className="flex items-center pl-11 pr-3 h-6 bg-surface-container-low">
                <div className="flex-1 flex justify-between font-label-code-sm text-outline">
                  <span>01:20</span>
                  <span className="text-primary font-medium">01:24</span>
                  <span>01:28</span>
                </div>
              </div>

              <div className="relative flex">
                {/* Left Note Labels */}
                <div className="w-11 shrink-0 flex flex-col bg-surface-container-low z-10">
                  {NOTES.map((note) => (
                    <div
                      key={note}
                      className={`h-6 flex items-center justify-center font-label-code-sm ${
                        note.includes('#')
                          ? 'text-primary bg-surface-container/60'
                          : 'text-on-surface-variant'
                      }`}
                    >
                      {note}
                    </div>
                  ))}
                </div>

                {/* Note Lanes & Pitch Blocks */}
                <div className="relative flex-1 flex flex-col">
                  {NOTES.map((note, idx) => (
                    <div
                      key={note}
                      className={`h-6 w-full ${
                        idx % 2 === 1
                          ? 'bg-surface-container-low/50'
                          : 'bg-surface-container-lowest'
                      }`}
                    />
                  ))}

                  <svg
                    aria-hidden="true"
                    className="absolute inset-0 w-full h-full pointer-events-none"
                    preserveAspectRatio="none"
                    viewBox="0 0 280 168"
                  >
                    <path
                      d="M 10 108 C 28 108, 30 84, 42 84 L 66 84 C 76 84, 80 60, 92 60 L 116 60 C 124 60, 128 36, 138 36 L 164 36 C 174 36, 178 60, 188 60 L 212 60 C 220 60, 224 84, 234 84 L 266 84"
                      fill="none"
                      opacity="0.65"
                      stroke="#78a9ff"
                      strokeDasharray="3 2"
                      strokeWidth="1.5"
                    />
                    {vibratoSmooth && (
                      <path
                        d="M 138 36 Q 144 33, 150 36 T 162 36"
                        fill="none"
                        opacity="0.9"
                        stroke="#e3e2e6"
                        strokeWidth="1.2"
                      />
                    )}
                  </svg>

                  {notes.map((n) => {
                    const isSelected = n.id === selectedNoteId;
                    const topPx = n.noteIdx * 24 + 2;
                    return (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => {
                          setSelectedNoteId(n.id);
                          playPitchNote(n.noteIdx);
                        }}
                        className={`absolute h-5 rounded flex items-center justify-center cursor-pointer transition-all ${
                          n.tone === 'primary'
                            ? 'bg-primary text-on-primary shadow-[0_0_14px_rgba(171,199,255,0.55)]'
                            : n.tone === 'primary-container'
                              ? 'bg-primary-container text-on-primary-container shadow-[0_0_12px_rgba(120,169,255,0.4)]'
                              : 'bg-secondary text-on-secondary shadow-[0_0_10px_rgba(205,189,255,0.3)]'
                        } ${isSelected ? 'ring-2 ring-tertiary z-10 scale-105' : ''}`}
                        style={{
                          top: `${topPx}px`,
                          left: `${n.leftPct}%`,
                          width: `${n.widthPct}%`,
                        }}
                      >
                        <span className="font-label-code-sm font-semibold truncate px-0.5">
                          {n.syllable}
                        </span>
                      </button>
                    );
                  })}

                  <div
                    className="absolute top-0 bottom-0 w-0.5 bg-primary shadow-[0_0_10px_rgba(120,169,255,0.85)] z-20 pointer-events-none"
                    style={{ left: `${playheadPct}%` }}
                  >
                    <div className="w-2.5 h-2.5 -ml-[4px] -mt-1 bg-primary rounded-full" />
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Autotune & Formant Control Strip */}
          <section className="flex flex-col gap-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="bg-surface-container rounded-xl p-3 border border-outline-variant/20 flex flex-col gap-1.5">
                <span className="font-label-caps text-on-surface-variant">{t.lyrics.retuneLabel}</span>
                <div className="flex items-baseline justify-between">
                  <span className="font-label-code-lg text-primary tabular-nums">
                    {formatNumber(retuneMs, language)} ms
                  </span>
                  <span className="font-label-code-sm text-outline">
                    {retuneMs < 8 ? t.lyrics.hardLabel : t.lyrics.smoothLabel}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={50}
                  value={retuneMs}
                  aria-label={t.lyrics.retuneLabel}
                  onChange={(e) => setRetuneMs(Number(e.target.value))}
                  className="w-full h-1.5 bg-surface-container-lowest rounded-full appearance-none cursor-pointer accent-primary"
                />
              </div>

              <div className="bg-surface-container rounded-xl p-3 border border-outline-variant/20 flex flex-col gap-1.5">
                <span className="font-label-caps text-on-surface-variant">{t.lyrics.humanizeLabel}</span>
                <div className="flex items-baseline justify-between">
                  <span className="font-label-code-lg text-secondary tabular-nums">
                    {formatPercent(humanizePct, language)}
                  </span>
                  <span className="font-label-code-sm text-outline">{t.lyrics.naturalLabel}</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={humanizePct}
                  aria-label={t.lyrics.humanizeLabel}
                  onChange={(e) => setHumanizePct(Number(e.target.value))}
                  className="w-full h-1.5 bg-surface-container-lowest rounded-full appearance-none cursor-pointer accent-secondary"
                />
              </div>

              <div className="bg-surface-container rounded-xl p-3 border border-outline-variant/20 flex flex-col gap-1.5">
                <span className="font-label-caps text-on-surface-variant">{t.lyrics.formantLabel}</span>
                <div className="flex items-baseline justify-between">
                  <span className="font-label-code-lg text-tertiary tabular-nums">
                    {formantSt >= 0
                      ? `+${formatDecimal(formantSt, language, 1)}`
                      : formatDecimal(formantSt, language, 1)}{' '}
                    st
                  </span>
                  <span className="font-label-code-sm text-outline">
                    {formantSt >= 0 ? t.lyrics.brightLabel : t.lyrics.warmLabel}
                  </span>
                </div>
                <input
                  type="range"
                  min={-3}
                  max={3}
                  step={0.1}
                  value={formantSt}
                  aria-label={t.lyrics.formantLabel}
                  onChange={(e) => setFormantSt(Number(e.target.value))}
                  className="w-full h-1.5 bg-surface-container-lowest rounded-full appearance-none cursor-pointer accent-tertiary"
                />
              </div>
            </div>

            {/* Quick Toggle Pills */}
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => setScaleLock((s) => !s)}
                className={`px-3 py-1.5 rounded-full font-label-code-sm font-medium flex items-center gap-1.5 transition-all cursor-pointer ${
                  scaleLock
                    ? 'bg-primary-container text-on-primary-container'
                    : 'bg-surface-container text-on-surface-variant opacity-60'
                }`}
              >
                <span className="material-symbols-outlined text-[14px]">lock</span>
                <span>{t.lyrics.scaleLockBtn}</span>
              </button>
              <button
                type="button"
                onClick={() => setVibratoSmooth((v) => !v)}
                className={`px-3 py-1.5 rounded-full font-label-code-sm font-medium flex items-center gap-1.5 transition-all cursor-pointer ${
                  vibratoSmooth
                    ? 'bg-secondary-container text-on-secondary-container'
                    : 'bg-surface-container text-on-surface-variant opacity-60'
                }`}
              >
                <span className="material-symbols-outlined text-[14px]">waves</span>
                <span>{t.lyrics.vibratoSmoothBtn}</span>
              </button>
              <button
                type="button"
                onClick={() => setLipSyncBind((b) => !b)}
                className={`px-3 py-1.5 rounded-full font-label-code-sm font-medium flex items-center gap-1.5 transition-all cursor-pointer ${
                  lipSyncBind
                    ? 'bg-tertiary/20 text-tertiary'
                    : 'bg-surface-container text-on-surface-variant opacity-60'
                }`}
              >
                <span className="material-symbols-outlined text-[14px]">
                  face_retouching_natural
                </span>
                <span>{t.lyrics.lipSyncBindBtn}</span>
              </button>
            </div>
          </section>
        </div>

        {/* Right: Time-Synced Lyrics & Bottom Actions */}
        <div className="xl:col-span-5 space-y-4">
          <section className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="font-label-caps text-on-surface-variant">
                {t.lyrics.timeSyncedHeading}
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setSubtitleSidebarOpen(true)}
                  className="px-2.5 py-1 rounded bg-primary/15 hover:bg-primary/25 text-primary border border-primary/30 font-label-code-sm cursor-pointer inline-flex items-center gap-1"
                >
                  <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                    subtitles
                  </span>
                  <span>{t.lyrics.openTranslatorBtn}</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    pushToast(
                      t.lyrics.realignToastTitle,
                      t.lyrics.realignToastSub,
                      'success'
                    )
                  }
                  className="px-2.5 py-1 rounded bg-surface-container-high hover:bg-surface-container-highest text-on-surface-variant font-label-code-sm cursor-pointer"
                >
                  {t.lyrics.realignBtn}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const activeLine = lyrics.find((l) => l.status === 'ACTIVE') || lyrics[0];
                    if (!activeLine) return;
                    setEditingLineId(activeLine.id);
                    setEditingDraft(activeLine.text);
                  }}
                  className="px-2.5 py-1 rounded bg-surface-container-high hover:bg-surface-container-highest text-on-surface-variant font-label-code-sm cursor-pointer"
                >
                  {t.lyrics.editTextBtn}
                </button>
                <button
                  type="button"
                  onClick={handleAddCue}
                  className="px-2.5 py-1 rounded bg-surface-container-high hover:bg-surface-container-highest text-primary font-label-code-sm cursor-pointer"
                >
                  {t.lyrics.addCueBtn}
                </button>
              </div>
            </div>

            <div className="space-y-2.5">
              {lyrics.map((line) => (
                <div
                  key={line.id}
                  className={`rounded-xl p-3.5 flex flex-col gap-2 transition-all ${
                    line.status === 'ACTIVE'
                      ? 'bg-surface-container-high shadow-[0_0_20px_rgba(120,169,255,0.2)] border border-primary/30'
                      : line.status === 'PLAYED'
                        ? 'bg-surface-container-low opacity-70 border border-outline-variant/15'
                        : 'bg-surface-container border border-outline-variant/20'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`font-label-code-sm font-semibold ${
                        line.status === 'ACTIVE'
                          ? 'text-primary'
                          : 'text-outline'
                      }`}
                    >
                      [{line.timecode}]
                    </span>
                    {line.status === 'ACTIVE' ? (
                      <div className="flex items-center gap-1 bg-tertiary/15 text-tertiary px-2 py-0.5 rounded-full">
                        <span className="w-1.5 h-1.5 rounded-full bg-tertiary animate-pulse" />
                        <span className="font-label-caps">
                          {t.lyrics.lipSyncStatusPrefix}:{' '}
                          {lipSyncBind ? t.common.active : t.lyrics.pausedLabel}
                        </span>
                      </div>
                    ) : (
                      <span
                        className={`font-label-code-sm ${
                          line.status === 'UPCOMING' ? 'text-secondary' : 'text-outline'
                        }`}
                      >
                        {line.status === 'PLAYED'
                          ? t.lyrics.playedStatus
                          : t.lyrics.upcomingStatus}
                      </span>
                    )}
                  </div>

                  {editingLineId === line.id ? (
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={editingDraft}
                        onChange={(e) => setEditingDraft(e.target.value)}
                        className="flex-1 px-2.5 py-1.5 rounded-lg bg-surface-container-lowest border border-primary/40 text-on-surface text-[13px] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (activeProjectSubtitles.length > 0) {
                            const updated = activeProjectSubtitles.map((item) =>
                              item.id === line.id ? { ...item, sourceText: editingDraft } : item
                            );
                            void saveProjectSubtitles(activeProject.id, updated).catch(() => {});
                          } else {
                            setLocalLyrics((prev) =>
                              prev.map((item) =>
                                item.id === line.id ? { ...item, text: editingDraft } : item
                              )
                            );
                          }
                          setEditingLineId(null);
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-primary text-on-primary text-[11px] font-semibold cursor-pointer"
                      >
                        {t.common.save}
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-1">
                      <p
                        className={
                          line.status === 'ACTIVE'
                            ? 'font-headline-sm text-on-surface'
                            : 'font-body-base text-on-surface-variant'
                        }
                      >
                        {line.text}
                      </p>
                      {line.translatedText && line.translatedText !== line.text && (
                        <p className="text-[12.5px] font-medium text-secondary">
                          {line.translatedText}
                        </p>
                      )}
                    </div>
                  )}

                  {line.syllables && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                      {line.syllables.map((syl, idx) => (
                        <button
                          key={`${line.id}-${syl}-${idx}`}
                          type="button"
                          onClick={() => setActiveSyllableIdx(idx)}
                          className={`px-2 py-0.5 rounded font-label-code-sm cursor-pointer transition-all ${
                            idx === activeSyllableIdx
                              ? 'bg-primary text-on-primary font-semibold shadow-sm'
                              : idx < activeSyllableIdx
                                ? 'bg-secondary-container text-on-secondary-container'
                                : 'bg-surface-container text-on-surface-variant'
                          }`}
                        >
                          {syl}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>

          <section className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => {
                pushToast(
                  t.lyrics.syncToastTitle,
                  t.lyrics.syncToastSub,
                  'success'
                );
                setScreen('timeline');
              }}
              className="flex-1 h-11 px-3 rounded-xl bg-primary-container text-on-primary-container font-headline-sm flex items-center justify-center gap-1.5 active:scale-[0.98] transition-transform shadow-[0_0_16px_rgba(120,169,255,0.3)] cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px] shrink-0">sync</span>
              <span className="truncate">{t.lyrics.syncToTimelineBtn}</span>
            </button>
            <button
              type="button"
              onClick={handleExportSrt}
              className="h-11 px-4 rounded-xl bg-surface-container-high hover:bg-surface-container-highest text-on-surface font-body-medium flex items-center justify-center gap-1.5 active:scale-[0.98] transition-transform shrink-0 border border-outline-variant/25 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">subtitles</span>
              <span>{t.lyrics.exportSrtLrcBtn}</span>
            </button>
          </section>
        </div>
      </div>
    </div>
  );
}
