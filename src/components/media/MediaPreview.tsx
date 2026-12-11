import React, { useEffect, useState } from 'react';
import { StudioImage } from '../StudioImage';
import { STUDIO_IMAGES } from '../../data/studioMockData';
import { en } from '../../i18n/en';
import type { TranslationBundle } from '../../i18n/types';
import type { MediaAsset, SupportedLanguage } from '../../types/studio';
import { cn } from '../../utils/cn';
import { formatNumber } from '../../utils/format';
import { Button } from '../buttons/Button';
import { EmptyState } from '../feedback/EmptyState';

export interface MediaPreviewProps {
  asset: MediaAsset | undefined;
  resolveUrl: (url?: string) => string | undefined;
  replaceLabel: string;
  removeLabel: string;
  locale?: SupportedLanguage;
  labels?: Partial<TranslationBundle['media']>;
  commonLabels?: Pick<
    TranslationBundle['common'],
    'none' | 'copy' | 'mediaCategories'
  >;
  analyzing?: boolean;
  onCopyChecksum: (md5: string) => void;
  onReplaceFile: (assetId: string, file: File) => void;
  onDeleteAsset: (assetId: string) => void;
  onAnalyzeAsset?: (assetId: string) => void;
  onNavigateTimeline: () => void;
}

export function MediaPreview({
  asset,
  resolveUrl,
  replaceLabel,
  removeLabel,
  locale = 'en',
  labels,
  commonLabels,
  analyzing = false,
  onCopyChecksum,
  onReplaceFile,
  onDeleteAsset,
  onAnalyzeAsset,
  onNavigateTimeline,
}: MediaPreviewProps) {
  const [scrubPos, setScrubPos] = useState(34);
  const [playingPreview, setPlayingPreview] = useState(false);

  useEffect(() => {
    setScrubPos(34);
    setPlayingPreview(false);
  }, [asset?.id]);

  useEffect(() => {
    if (!playingPreview) return;
    const timer = window.setInterval(() => {
      setScrubPos((prev) => (prev >= 100 ? 0 : prev + 2));
    }, 150);
    return () => window.clearInterval(timer);
  }, [playingPreview]);

  const m = { ...en.media, ...labels };
  const c = commonLabels || {
    none: en.common.none,
    copy: en.common.copy,
    mediaCategories: en.common.mediaCategories,
  };

  const handleReplace = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !asset) return;
    e.target.value = '';
    onReplaceFile(asset.id, file);
  };

  return (
    <aside className="xl:col-span-4 xl:sticky xl:top-20 rounded-2xl bg-surface-container-low border border-outline-variant/25 overflow-hidden">
      <div className="px-4 py-3 bg-surface-container border-b border-outline-variant/20 flex items-center justify-between gap-2">
        <span className="font-label-caps text-[10.5px] text-primary truncate">
          {m.assetInspectorTitle}
        </span>
        <span className="font-label-code-sm text-[10.5px] text-on-surface-variant shrink-0">
          {asset ? c.mediaCategories[asset.category] || asset.category : c.none}
        </span>
      </div>

      {asset ? (
        <div className="p-4 space-y-4">
          <div className="aspect-video rounded-xl overflow-hidden bg-surface-container-lowest border border-outline-variant/20 relative flex items-center justify-center">
            {asset.category === 'Video Plates' && asset.storageUrl ? (
              <video
                controls
                src={resolveUrl(asset.storageUrl)}
                className="w-full h-full object-contain bg-black"
              />
            ) : asset.category === 'Audio Stems' ? (
              <div className="w-full h-full p-4 flex flex-col justify-between bg-gradient-to-br from-surface-container-lowest to-surface-container">
                <div className="flex items-center justify-between font-label-code-sm text-[10.5px] text-tertiary tabular-nums">
                  <span>{formatNumber(asset.bpm || 128, locale)} BPM</span>
                  <span>{asset.lufs || '-11.4 LUFS'}</span>
                </div>
                <div className="flex items-end gap-1 h-16">
                  {(asset.waveform || [45, 80, 62, 92, 70, 50, 88]).map((h, idx) => (
                    <div
                      key={idx}
                      className={cn(
                        'flex-1 rounded-sm',
                        playingPreview && idx % 2 === 0 ? 'bg-tertiary' : 'bg-primary'
                      )}
                      style={{ height: `${h}%` }}
                    />
                  ))}
                </div>
                {asset.storageUrl && (
                  <audio
                    controls
                    src={resolveUrl(asset.storageUrl)}
                    className="w-full h-8"
                  />
                )}
              </div>
            ) : (
              <StudioImage
                src={
                  resolveUrl(asset.storageUrl) ||
                  asset.thumbnail ||
                  STUDIO_IMAGES.mediaInspectorPlate
                }
                alt={asset.name}
                className="w-full h-full object-cover"
                fallbackLabel={asset.name}
              />
            )}

            {!asset.storageUrl && (
              <button
                type="button"
                onClick={() => setPlayingPreview((p) => !p)}
                aria-label={playingPreview ? en.timeline.pauseBtn : en.timeline.playBtn}
                className="absolute bottom-3 right-3 w-9 h-9 rounded-full bg-surface-container-lowest/90 hover:bg-primary text-primary hover:text-on-primary border border-primary/40 flex items-center justify-center cursor-pointer transition-colors"
              >
                <span className="material-symbols-outlined text-[20px]">
                  {playingPreview ? 'pause' : 'play_arrow'}
                </span>
              </button>
            )}
          </div>

          <div className="space-y-1">
            <div className="flex justify-between font-label-code-sm text-[10.5px] text-on-surface-variant">
              <span>{m.resolutionLabel}</span>
              <span className="text-primary tabular-nums">{scrubPos}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={scrubPos}
              onChange={(e) => setScrubPos(Number(e.target.value))}
              className="w-full accent-primary cursor-pointer"
              aria-label={m.assetInspectorTitle}
            />
          </div>

          <div className="min-w-0">
            <h3 className="font-headline-sm text-on-surface truncate">{asset.name}</h3>
            <p className="font-label-code-sm text-[11px] text-on-surface-variant mt-0.5 truncate">
              {asset.codec} • {asset.sizeLabel}
            </p>
          </div>

          <div className="p-3 rounded-xl bg-surface-container border border-outline-variant/20 space-y-2 font-label-code-sm text-[11px]">
            <div className="flex justify-between gap-2">
              <span className="text-on-surface-variant">{m.sampleRateLabel}:</span>
              <span className="text-primary truncate">{asset.sampleRateOrBitdepth}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-on-surface-variant">{m.statusLabel}:</span>
              <span className="text-tertiary truncate">{asset.status}</span>
            </div>
            {asset.colorSpace && (
              <div className="flex justify-between gap-2">
                <span className="text-on-surface-variant">{m.colorSpaceLabel}:</span>
                <span className="text-secondary truncate">{asset.colorSpace}</span>
              </div>
            )}
            {asset.lutProfile && (
              <div className="flex justify-between gap-2">
                <span className="text-on-surface-variant">{m.lutProfileLabel}:</span>
                <span className="text-tertiary truncate">{asset.lutProfile}</span>
              </div>
            )}
            {asset.tags && asset.tags.length > 0 && (
              <div className="pt-1.5 border-t border-outline-variant/15 space-y-1.5">
                <span className="text-on-surface-variant block">{m.aiTagsLabel}:</span>
                <div className="flex flex-wrap gap-1.5">
                  {asset.tags.map((tag) => (
                    <span
                      key={tag}
                      className="px-2 py-0.5 rounded-md bg-primary/10 border border-primary/25 text-primary text-[10px] font-medium"
                    >
                      #{tag}
                    </span>
                  ))}
                </div>
              </div>
            )}
            {asset.aiAnalysisSummary && (
              <p className="text-[10.5px] text-on-surface-variant leading-relaxed pt-1 border-t border-outline-variant/15">
                {asset.aiAnalysisSummary}
              </p>
            )}
            <div className="flex items-center justify-between gap-2 pt-1 border-t border-outline-variant/15">
              <span className="text-on-surface-variant truncate">
                {m.md5Label}: <span className="text-on-surface">{asset.md5}</span>
              </span>
              <button
                type="button"
                onClick={() => onCopyChecksum(asset.md5)}
                className="px-2 py-0.5 rounded bg-surface-container-high text-primary text-[10px] shrink-0 cursor-pointer"
              >
                {c.copy}
              </button>
            </div>
          </div>

          {onAnalyzeAsset && (
            <Button
              variant="secondary"
              size="sm"
              fullWidth
              loading={analyzing}
              leftIcon="auto_awesome"
              onClick={() => onAnalyzeAsset(asset.id)}
            >
              {analyzing ? m.aiAnalyzingBtn : m.aiAnalyzeBtn}
            </Button>
          )}

          <div className="grid grid-cols-2 gap-2">
            <label className="py-2 rounded-xl bg-surface-container-high hover:bg-surface-container-highest text-on-surface font-medium text-[12px] text-center cursor-pointer flex items-center justify-center gap-1.5">
              <span className="material-symbols-outlined text-[16px]">swap_horiz</span>
              <span className="truncate">{replaceLabel}</span>
              <input type="file" onChange={handleReplace} className="hidden" />
            </label>
            <Button
              variant="softDanger"
              size="sm"
              leftIcon="delete"
              onClick={() => onDeleteAsset(asset.id)}
            >
              {removeLabel}
            </Button>
          </div>

          <Button
            variant="softPrimary"
            size="md"
            fullWidth
            onClick={onNavigateTimeline}
          >
            {m.sendToTimeline} →
          </Button>
        </div>
      ) : (
        <EmptyState
          icon="perm_media"
          title={m.noAssetSelected}
          description={m.noAssetSelectedDesc}
          className="border-0 rounded-none bg-transparent p-8"
        />
      )}
    </aside>
  );
}
