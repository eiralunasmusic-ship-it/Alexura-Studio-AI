import React, { useEffect, useRef, useState } from 'react';
import { Button } from '../../components/buttons/Button';
import { ErrorState } from '../../components/feedback/ErrorState';
import { SelectField, TextAreaField, TextField } from '../../components/forms/FormField';
import { en } from '../../i18n/en';
import { formatMessage, LANGUAGE_LABELS, normalizeLocale } from '../../i18n/translations';
import type { TranslationBundle } from '../../i18n/types';
import type { CreateProjectDTO } from '../../repositories/types';
import {
  AUDIO_FILE_INPUT_ACCEPT,
  extractFileExtension,
  MAX_AUDIO_FILE_BYTES,
  probeAudioDurationLabel,
  validateMediaFile,
} from '../../schemas/media.schema';
import {
  SUPPORTED_FPS_OPTIONS,
  validateCreateProjectInput,
} from '../../schemas/project.schema';
import {
  CREATIVE_LANGUAGE_CODES,
  OUTPUT_SUBTITLE_LANGUAGE_CODES,
  RESOLUTION_OPTIONS,
} from '../../schemas/settings.schema';
import type { MediaAsset, StudioProject, SupportedLanguage } from '../../types/studio';
import { cn } from '../../utils/cn';
import { formatNumber, slugifyTitle } from '../../utils/format';

const ASPECT_RATIOS = [
  { ratio: '2.39:1', dims: '3840 × 1606', key: 'cinemaScope' as const },
  { ratio: '16:9', dims: '3840 × 2160', key: 'uhdWide' as const },
  { ratio: '9:16', dims: '2160 × 3840', key: 'socialVertical' as const },
  { ratio: '1:1', dims: '2160 × 2160', key: 'squareAlbum' as const },
  { ratio: '4:3', dims: '2880 × 2160', key: 'academy' as const },
  { ratio: '21:9', dims: '5120 × 2160', key: 'ledWide' as const },
];

const WIZARD_FPS_OPTIONS = [
  ...SUPPORTED_FPS_OPTIONS,
  '25.000 FPS',
  '50.000 FPS',
] as const;

const PRESET_STEMS = [
  { name: 'Cyberpunk_Overture_Master.wav', bpm: 128, duration: '03:48', assetId: 'asset-01' },
  { name: 'Neon_Horizon_Master_24bit.wav', bpm: 124, duration: '04:02' },
  { name: 'Subterfuge_Club_Cut.wav', bpm: 140, duration: '02:56' },
];

export interface ProjectWizardProps {
  defaultLanguage: string;
  locale?: SupportedLanguage;
  labels: TranslationBundle['wizard'];
  creativeLanguages?: TranslationBundle['creativeLanguages'];
  validationMessages?: TranslationBundle['validation'];
  validationErrorTitle?: string;
  dismissErrorAria?: string;
  onUploadAudio: (
    file: File,
    onProgress: (pct: number) => void
  ) => Promise<MediaAsset>;
  resolveMediaUrl: (url?: string) => string | undefined;
  onCreateProject: (input: CreateProjectDTO) => Promise<void>;
  onCancel: () => void;
}

export function ProjectWizard({
  defaultLanguage,
  locale,
  labels,
  creativeLanguages = en.creativeLanguages,
  validationMessages = en.validation,
  validationErrorTitle = en.media.validationErrorTitle,
  dismissErrorAria = en.feedback.dismissErrorAria,
  onUploadAudio,
  resolveMediaUrl,
  onCreateProject,
  onCancel,
}: ProjectWizardProps) {
  const activeUiLocale = normalizeLocale(locale || defaultLanguage);
  const [title, setTitle] = useState('Chromatica Nocturne');
  const [description, setDescription] = useState(
    'Rain-slicked neo-noir music video locked to 128 BPM snare transients with cyan volumetric lighting.'
  );
  const [customSlug, setCustomSlug] = useState('');
  const [songLanguage, setSongLanguage] = useState<string>(defaultLanguage || 'en');
  const [lyricsLanguage, setLyricsLanguage] = useState<string>(defaultLanguage || 'en');
  const [outputSubtitleLanguage, setOutputSubtitleLanguage] = useState<string>(activeUiLocale);
  const [seed, setSeed] = useState(84920411);
  const [selectedStem, setSelectedStem] = useState<{
    name: string;
    bpm: number;
    duration: string;
    assetId?: string;
    storageUrl?: string;
    codec?: string;
    sizeLabel?: string;
    isCustomUpload?: boolean;
  }>(PRESET_STEMS[0]);
  const [paradigm, setParadigm] = useState<StudioProject['paradigm']>('Music Video');
  const [aspectRatio, setAspectRatio] = useState('2.39:1');
  const [resolution, setResolution] = useState('3840 × 1606');
  const [fps, setFps] = useState('23.976 FPS');

  const [uploadingAudio, setUploadingAudio] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isDraggingAudio, setIsDraggingAudio] = useState(false);
  const [localAudioPreviewUrl, setLocalAudioPreviewUrl] = useState<string | null>(null);
  const localPreviewUrlRef = useRef<string | null>(null);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const computedSlug = customSlug || slugifyTitle(title);

  useEffect(() => {
    return () => {
      if (localPreviewUrlRef.current && typeof URL !== 'undefined') {
        try {
          URL.revokeObjectURL(localPreviewUrlRef.current);
        } catch {
          // ignore cleanup failure
        }
      }
    };
  }, []);

  const paradigms: {
    id: StudioProject['paradigm'];
    title: string;
    desc: string;
    icon: string;
  }[] = [
    {
      id: 'Music Video',
      title: labels.paradigms.musicVideo.label,
      desc: labels.paradigms.musicVideo.desc,
      icon: 'music_video',
    },
    {
      id: 'Narrative Short',
      title: labels.paradigms.narrativeShort.label,
      desc: labels.paradigms.narrativeShort.desc,
      icon: 'theaters',
    },
    {
      id: 'Audio Visualizer',
      title: labels.paradigms.audioVisualizer.label,
      desc: labels.paradigms.audioVisualizer.desc,
      icon: 'waves',
    },
    {
      id: 'Live Concert Visuals',
      title: labels.paradigms.liveConcert.label,
      desc: labels.paradigms.liveConcert.desc,
      icon: 'stadium',
    },
  ];

  const getAspectLabel = (ar: (typeof ASPECT_RATIOS)[number]) => {
    if (ar.key === 'academy') return '4:3 Academy';
    if (ar.key === 'ledWide') return '21:9 LED Stage';
    return labels.aspectLabels[ar.key];
  };

  const processAudioFile = async (file: File) => {
    setUploadError(null);
    const ext = extractFileExtension(file.name);

    const validation = validateMediaFile(file, {
      audioOnly: true,
      maxBytes: MAX_AUDIO_FILE_BYTES,
      messages: validationMessages,
    });
    if (!validation.valid) {
      setUploadError(
        validation.error ||
          formatMessage(validationMessages.mediaUnsupported, {
            name: file.name,
            ext: ext || 'none',
          })
      );
      return;
    }

    setUploadingAudio(true);
    setUploadProgress(5);
    try {
      const [probedDuration, uploaded] = await Promise.all([
        probeAudioDurationLabel(file).catch(() => null),
        onUploadAudio(file, (pct) => setUploadProgress(pct)),
      ]);

      if (localPreviewUrlRef.current && typeof URL !== 'undefined') {
        try {
          URL.revokeObjectURL(localPreviewUrlRef.current);
        } catch {
          // ignore revoke failure
        }
        localPreviewUrlRef.current = null;
      }

      let previewUrl: string | null = null;
      if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
        try {
          previewUrl = URL.createObjectURL(file);
          localPreviewUrlRef.current = previewUrl;
        } catch {
          previewUrl = null;
        }
      }
      setLocalAudioPreviewUrl(previewUrl);

      const cleanDuration =
        probedDuration ||
        (uploaded.durationOrRes && /^\d{1,2}:\d{2}/.test(uploaded.durationOrRes)
          ? uploaded.durationOrRes
          : '03:48');

      setSelectedStem({
        name: uploaded.name,
        bpm: uploaded.bpm || 126,
        duration: cleanDuration,
        assetId: uploaded.id,
        storageUrl: uploaded.storageUrl,
        codec: uploaded.codec,
        sizeLabel: uploaded.sizeLabel,
        isCustomUpload: true,
      });
    } catch (err) {
      const fallbackMsg = formatMessage(validationMessages.mediaUnsupported, {
        name: file.name,
        ext: ext || 'audio',
      });
      setUploadError(err instanceof Error && err.message ? err.message : fallbackMsg);
    } finally {
      setUploadingAudio(false);
    }
  };

  const handleAudioFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    await processAudioFile(file);
  };

  const handleAudioDrop = (e: React.DragEvent<HTMLElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingAudio(false);
    if (uploadingAudio) return;
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void processAudioFile(file);
    }
  };

  const handleInitialize = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    const payload: CreateProjectDTO = {
      title,
      description,
      slug: computedSlug,
      language: activeUiLocale,
      interface_locale: activeUiLocale,
      song_language: songLanguage,
      lyrics_language: lyricsLanguage,
      output_subtitle_language: outputSubtitleLanguage,
      seed,
      audioTrack: selectedStem.name,
      audioAssetId: selectedStem.assetId,
      bpm: selectedStem.bpm,
      duration: selectedStem.duration,
      paradigm,
      aspectRatio,
      resolution,
      fps,
    };

    const validated = validateCreateProjectInput(payload, validationMessages);
    if (!validated.valid || !validated.data) {
      setFormErrors(validated.errors);
      return;
    }

    setFormErrors({});
    setSubmitting(true);
    try {
      await onCreateProject(validated.data);
    } catch (err) {
      setFormErrors({
        submit: err instanceof Error ? err.message : 'Unable to save project',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleInitialize}
      className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto space-y-6"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="font-label-caps text-[10px] text-primary mb-1">
            {labels.eyebrow}
          </div>
          <h1 className="font-headline-lg text-on-surface">{labels.title}</h1>
          <p className="font-label-code-sm text-[11.5px] text-tertiary mt-1 truncate">
            alexura://studio/projects/{computedSlug}
          </p>
        </div>

        <Button variant="outline" size="md" onClick={onCancel}>
          {labels.cancelToLibrary}
        </Button>
      </div>

      {formErrors.submit && (
        <ErrorState
          title="Initialization Error"
          message={formErrors.submit}
          onDismiss={() => setFormErrors((prev) => ({ ...prev, submit: '' }))}
        />
      )}

      {/* Section 1: Identity & Independent Creative Languages */}
      <section className="p-5 sm:p-6 rounded-2xl bg-surface-container-low border border-outline-variant/25 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-outline-variant/20 pb-3">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-primary text-[20px]" aria-hidden="true">
              badge
            </span>
            <h2 className="font-headline-sm text-on-surface">{labels.sectionIdentity}</h2>
          </div>
          <span className="px-2.5 py-1 rounded-lg bg-tertiary/10 border border-tertiary/30 font-label-code-sm text-[11px] text-tertiary">
            {formatMessage(labels.interfaceLocaleNotice, {
              locale: LANGUAGE_LABELS[activeUiLocale].name,
            })}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <TextField
            label={labels.projectTitle}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={labels.titlePlaceholder}
            error={formErrors.title}
            required
          />

          <TextField
            label="URI Slug"
            value={computedSlug}
            onChange={(e) => setCustomSlug(slugifyTitle(e.target.value))}
            inputClassName="font-label-code-sm text-primary"
          />

          <TextAreaField
            label={labels.projectDescription}
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={labels.descriptionPlaceholder}
            className="md:col-span-2"
          />

          <SelectField
            label={labels.songLanguageLabel}
            value={songLanguage}
            onChange={(e) => setSongLanguage(e.target.value)}
            options={CREATIVE_LANGUAGE_CODES.map((code) => ({
              value: code,
              label: creativeLanguages[code],
            }))}
          />

          <SelectField
            label={labels.lyricsLanguageLabel}
            value={lyricsLanguage}
            onChange={(e) => setLyricsLanguage(e.target.value)}
            options={OUTPUT_SUBTITLE_LANGUAGE_CODES.map((code) => ({
              value: code,
              label:
                code === 'none'
                  ? creativeLanguages.instrumental
                  : creativeLanguages[code],
            }))}
          />

          <SelectField
            label={labels.outputSubtitleLanguageLabel}
            value={outputSubtitleLanguage}
            onChange={(e) => setOutputSubtitleLanguage(e.target.value)}
            options={OUTPUT_SUBTITLE_LANGUAGE_CODES.map((code) => ({
              value: code,
              label: creativeLanguages[code],
            }))}
          />

          <div className="space-y-1.5">
            <label
              htmlFor="wizard-seed-input"
              className="block font-label-caps text-[10px] text-on-surface-variant"
            >
              Seed
            </label>
            <div className="flex gap-2">
              <input
                id="wizard-seed-input"
                type="number"
                value={seed}
                onChange={(e) => setSeed(Number(e.target.value))}
                className="flex-1 px-3.5 py-2.5 rounded-xl bg-surface-container border border-outline-variant/30 font-label-code-sm text-[13px] text-secondary focus:outline-none focus:border-primary min-w-0"
              />
              <Button
                variant="secondary"
                size="md"
                onClick={() => setSeed(Math.floor(10000000 + Math.random() * 89999999))}
              >
                ↻
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Audio Upload */}
      <section
        onDragOver={(e) => {
          e.preventDefault();
          if (!uploadingAudio) setIsDraggingAudio(true);
        }}
        onDragLeave={() => setIsDraggingAudio(false)}
        onDrop={handleAudioDrop}
        className={cn(
          'p-5 sm:p-6 rounded-2xl border transition-colors space-y-4',
          isDraggingAudio
            ? 'bg-primary/5 border-primary'
            : 'bg-surface-container-low border-outline-variant/25'
        )}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-outline-variant/20 pb-3">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-tertiary text-[20px]" aria-hidden="true">
              graphic_eq
            </span>
            <h2 className="font-headline-sm text-on-surface">{labels.sectionAudio}</h2>
          </div>

          <label
            className={cn(
              'px-3.5 py-2 rounded-xl bg-tertiary/15 hover:bg-tertiary/25 border border-tertiary/35 text-tertiary font-body-medium text-[12.5px] flex items-center gap-1.5 transition-colors',
              uploadingAudio ? 'opacity-60 cursor-wait' : 'cursor-pointer'
            )}
          >
            <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
              upload_file
            </span>
            <span>{labels.uploadAudio}</span>
            <input
              type="file"
              accept={AUDIO_FILE_INPUT_ACCEPT}
              disabled={uploadingAudio}
              onChange={handleAudioFileUpload}
              className="hidden"
            />
          </label>
        </div>

        <p className="font-body-sm text-[12px] text-on-surface-variant">{labels.audioDropHint}</p>

        {uploadingAudio && (
          <div className="p-3 rounded-xl bg-surface-container border border-primary/30 space-y-1.5">
            <div className="flex justify-between font-label-code-sm text-[11px] text-primary">
              <span>{labels.audioUploading}</span>
              <span className="tabular-nums">{uploadProgress}%</span>
            </div>
            <div className="h-1.5 rounded-full bg-surface-container-highest overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-primary to-tertiary transition-all"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
          </div>
        )}

        {uploadError && (
          <ErrorState
            title={validationErrorTitle}
            message={uploadError}
            dismissAriaLabel={dismissErrorAria}
            onDismiss={() => setUploadError(null)}
          />
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {PRESET_STEMS.map((stem) => {
            const active = !selectedStem.isCustomUpload && selectedStem.name === stem.name;
            return (
              <button
                key={stem.name}
                type="button"
                onClick={() => {
                  setLocalAudioPreviewUrl(null);
                  setSelectedStem(stem);
                }}
                className={cn(
                  'p-3.5 rounded-xl border text-left transition-all cursor-pointer min-w-0',
                  active
                    ? 'bg-primary/15 border-primary/50'
                    : 'bg-surface-container border-outline-variant/20 hover:border-outline-variant/45'
                )}
              >
                <div className="font-body-medium text-[12.5px] text-on-surface truncate">
                  {stem.name}
                </div>
                <div className="font-label-code-sm text-[11px] text-tertiary mt-1 tabular-nums">
                  {formatNumber(stem.bpm, activeUiLocale)} BPM • {stem.duration}
                </div>
              </button>
            );
          })}
        </div>

        <div className="p-3.5 rounded-xl bg-surface-container-lowest border border-outline-variant/20 space-y-2.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-end gap-1 h-10 flex-1">
              {[
                28, 56, 82, 64, 92, 74, 48, 84, 95, 68, 52, 78, 88, 60, 44, 72, 90, 66,
                54, 80, 94, 62, 48, 76,
              ].map((val, i) => (
                <div
                  key={i}
                  className="flex-1 rounded-sm bg-gradient-to-t from-primary to-tertiary"
                  style={{ height: `${val}%` }}
                />
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <div className="font-label-code-sm text-[11px] text-on-surface-variant">
                {labels.audioUploadedBadge}:{' '}
                <span className="text-primary font-medium">{selectedStem.name}</span>
                {selectedStem.duration ? ` • ${selectedStem.duration}` : ''}
                {selectedStem.sizeLabel ? ` • ${selectedStem.sizeLabel}` : ''}
              </div>
              <label className="inline-flex items-center gap-1.5 font-label-code-sm text-[11px] text-on-surface-variant">
                <span>BPM</span>
                <input
                  type="number"
                  min={20}
                  max={300}
                  value={selectedStem.bpm}
                  aria-label={labels.tempoBpm}
                  onChange={(e) => {
                    const nextBpm = Number(e.target.value);
                    setSelectedStem((prev) => ({
                      ...prev,
                      bpm: Number.isFinite(nextBpm) && nextBpm > 0 ? nextBpm : 120,
                    }));
                  }}
                  className="w-16 px-2 py-1 rounded-lg bg-surface-container border border-outline-variant/30 text-on-surface text-right tabular-nums focus:outline-none focus:border-primary"
                />
              </label>
            </div>
          </div>

          {(localAudioPreviewUrl || selectedStem.storageUrl) && (
            <audio
              controls
              src={localAudioPreviewUrl || resolveMediaUrl(selectedStem.storageUrl)}
              className="w-full h-8"
            />
          )}
        </div>
      </section>

      {/* Section 3: Production Paradigm */}
      <section className="p-5 sm:p-6 rounded-2xl bg-surface-container-low border border-outline-variant/25 space-y-4">
        <div className="flex items-center gap-2 border-b border-outline-variant/20 pb-3">
          <span className="material-symbols-outlined text-secondary text-[20px]" aria-hidden="true">
            psychology
          </span>
          <h2 className="font-headline-sm text-on-surface">{labels.sectionParadigm}</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {paradigms.map((p) => {
            const active = paradigm === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setParadigm(p.id)}
                className={cn(
                  'p-4 rounded-xl border text-left transition-all cursor-pointer flex flex-col gap-2 min-w-0',
                  active
                    ? 'bg-secondary/15 border-secondary/50'
                    : 'bg-surface-container border-outline-variant/20 hover:border-outline-variant/45'
                )}
              >
                <span
                  className={cn(
                    'material-symbols-outlined text-[24px]',
                    active ? 'text-secondary' : 'text-on-surface-variant'
                  )}
                  aria-hidden="true"
                >
                  {p.icon}
                </span>
                <div className="font-headline-sm text-[13.5px] text-on-surface">
                  {p.title}
                </div>
                <div className="font-body-sm text-on-surface-variant">{p.desc}</div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Section 4: Geometry */}
      <section className="p-5 sm:p-6 rounded-2xl bg-surface-container-low border border-outline-variant/25 space-y-4">
        <div className="flex items-center gap-2 border-b border-outline-variant/20 pb-3">
          <span className="material-symbols-outlined text-primary text-[20px]" aria-hidden="true">
            aspect_ratio
          </span>
          <h2 className="font-headline-sm text-on-surface">{labels.sectionGeometry}</h2>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {ASPECT_RATIOS.map((ar) => {
            const active = aspectRatio === ar.ratio;
            return (
              <button
                key={ar.ratio}
                type="button"
                onClick={() => {
                  setAspectRatio(ar.ratio);
                  setResolution(ar.dims);
                }}
                className={cn(
                  'p-3 rounded-xl border text-left cursor-pointer transition-all min-w-0',
                  active
                    ? 'bg-primary/15 border-primary/50 text-primary'
                    : 'bg-surface-container border-outline-variant/20 text-on-surface hover:border-outline-variant/45'
                )}
              >
                <div className="font-headline-sm text-[14px]">{ar.ratio}</div>
                <div className="font-body-sm text-[11px] text-on-surface-variant truncate">
                  {getAspectLabel(ar)}
                </div>
                <div className="font-label-code-sm text-[10px] text-tertiary mt-1">
                  {ar.dims}
                </div>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
          <SelectField
            label={labels.resolutionPreviewLabel}
            value={resolution}
            onChange={(e) => setResolution(e.target.value)}
            options={RESOLUTION_OPTIONS.map((r) => ({ value: r, label: r }))}
          />

          <SelectField
            label={labels.fpsLabel}
            value={fps}
            onChange={(e) => setFps(e.target.value)}
            options={WIZARD_FPS_OPTIONS.map((f) => ({ value: f, label: f }))}
          />
        </div>
      </section>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl bg-surface-container border border-primary/30">
        <div className="min-w-0">
          <div className="font-headline-sm text-on-surface">
            {labels.createAction}
          </div>
          <div className="font-label-code-sm text-[11.5px] text-on-surface-variant mt-0.5 truncate">
            {aspectRatio} • {resolution} • {fps} • {selectedStem.name}
          </div>
        </div>

        <Button
          type="submit"
          variant="primary"
          size="lg"
          loading={submitting}
          leftIcon="rocket_launch"
        >
          {submitting ? labels.creating : labels.createAction}
        </Button>
      </div>
    </form>
  );
}
