import React, { useEffect, useState } from 'react';
import { StudioImage } from '../../components/StudioImage';
import { Button } from '../../components/buttons/Button';
import { EmptyState } from '../../components/feedback/EmptyState';
import { LoadingState } from '../../components/feedback/LoadingState';
import { PageHeader } from '../../components/layout/PageHeader';
import { MediaPreview } from '../../components/media/MediaPreview';
import { MediaUploader, type MediaUploadTask } from '../../components/media/MediaUploader';
import { useStudio } from '../../hooks/useStudio';
import {
  CUSTOM_LUT_PROFILES,
  TRANSCODE_TARGET_CODECS,
  extractFileExtension,
  validateMediaFile,
} from '../../schemas/media.schema';
import type { MediaAsset, MediaCategory } from '../../types/studio';
import { cn } from '../../utils/cn';
import { formatMessage, formatNumber } from '../../utils/format';

const CATEGORIES: MediaCategory[] = [
  'All',
  'Audio Stems',
  'Video Plates',
  'Image Keyframes',
  '3D / Depth',
];

export function MediaImportView() {
  const {
    activeProject,
    mediaAssets,
    loadingBootstrap,
    uploadMediaFile,
    replaceMediaFile,
    analyzeMediaAsset,
    batchTranscodeMediaAssets,
    fixTranscodeAsset,
    deleteMediaAsset,
    resolveMediaUrl,
    setScreen,
    pushToast,
    language,
    t,
  } = useStudio();

  const [viewMode, setViewMode] = useState<'table' | 'bento'>('table');
  const [category, setCategory] = useState<MediaCategory>('All');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string>(mediaAssets[0]?.id || '');
  const [analyzingAssetId, setAnalyzingAssetId] = useState<string | null>(null);
  const [selectedVideoIds, setSelectedVideoIds] = useState<string[]>([]);
  const [lutPreset, setLutPreset] = useState<string>(CUSTOM_LUT_PROFILES[0]);
  const [customLutInput, setCustomLutInput] = useState<string>('');
  const [targetCodec, setTargetCodec] = useState<string>(TRANSCODE_TARGET_CODECS[0]);
  const [batchTranscoding, setBatchTranscoding] = useState(false);

  const [uploadTasks, setUploadTasks] = useState<MediaUploadTask[]>([]);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);

  useEffect(() => {
    if (mediaAssets.length === 0) {
      if (selectedId !== '') setSelectedId('');
      setSelectedVideoIds([]);
      return;
    }
    if (!mediaAssets.some((a) => a.id === selectedId)) {
      setSelectedId(mediaAssets[0].id);
    }
    const validVideoIdSet = new Set(
      mediaAssets.filter((a) => a.category === 'Video Plates').map((a) => a.id)
    );
    setSelectedVideoIds((prev) => prev.filter((id) => validVideoIdSet.has(id)));
  }, [mediaAssets, selectedId]);

  const filtered = mediaAssets.filter((a) => {
    if (category !== 'All' && a.category !== category) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        a.name.toLowerCase().includes(q) ||
        a.codec.toLowerCase().includes(q) ||
        a.category.toLowerCase().includes(q) ||
        (a.colorSpace ? a.colorSpace.toLowerCase().includes(q) : false) ||
        (a.tags ? a.tags.some((tag) => tag.toLowerCase().includes(q)) : false)
      );
    }
    return true;
  });

  const inspectedAsset: MediaAsset | undefined =
    mediaAssets.find((a) => a.id === selectedId) || filtered[0] || mediaAssets[0];

  const filteredVideoPlates = filtered.filter((a) => a.category === 'Video Plates');
  const selectedVideoSet = new Set(selectedVideoIds);
  const allFilteredVideosSelected =
    filteredVideoPlates.length > 0 &&
    filteredVideoPlates.every((a) => selectedVideoSet.has(a.id));
  const resolvedLutProfile =
    lutPreset === '__custom__' ? customLutInput.trim() : lutPreset;

  const toggleVideoSelection = (assetId: string) => {
    setSelectedVideoIds((prev) =>
      prev.includes(assetId) ? prev.filter((id) => id !== assetId) : [...prev, assetId]
    );
  };

  const toggleSelectAllVideos = () => {
    if (allFilteredVideosSelected) {
      const visibleVideoSet = new Set(filteredVideoPlates.map((v) => v.id));
      setSelectedVideoIds((prev) => prev.filter((id) => !visibleVideoSet.has(id)));
      return;
    }
    setSelectedVideoIds((prev) =>
      Array.from(new Set([...prev, ...filteredVideoPlates.map((v) => v.id)]))
    );
  };

  const handleBatchTranscode = async () => {
    if (selectedVideoIds.length === 0 || batchTranscoding) return;
    if (!resolvedLutProfile || resolvedLutProfile.length < 2 || !/^[a-zA-Z0-9._\-\s/]+$/.test(resolvedLutProfile)) {
      pushToast(
        t.media.batchTranscodeInvalidTitle,
        t.media.batchCustomLutPlaceholder,
        'error'
      );
      return;
    }

    const targets = mediaAssets.filter((a) => selectedVideoSet.has(a.id));
    const taskMap = new Map<string, string>();
    const createdTasks: MediaUploadTask[] = targets.map((asset) => {
      const taskId = `lut-${asset.id}-${Date.now()}`;
      taskMap.set(asset.id, taskId);
      return {
        id: taskId,
        fileName: `${asset.name} (${resolvedLutProfile})`,
        progress: 45,
        status: 'uploading',
      };
    });

    setBatchTranscoding(true);
    setUploadTasks((prev) => [...createdTasks, ...prev].slice(0, 6));

    try {
      const updated = await batchTranscodeMediaAssets({
        assetIds: selectedVideoIds,
        lutProfile: resolvedLutProfile,
        targetCodec,
        projectId: activeProject.id,
      });
      const batchTaskIds = new Set(taskMap.values());
      setUploadTasks((prev) =>
        prev.map((task) =>
          batchTaskIds.has(task.id) ? { ...task, progress: 100, status: 'done' } : task
        )
      );
      if (updated[0]) {
        setSelectedId(updated[0].id);
      }
      setSelectedVideoIds([]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : t.media.validationErrorTitle;
      const batchTaskIds = new Set(taskMap.values());
      setUploadTasks((prev) =>
        prev.map((task) =>
          batchTaskIds.has(task.id) ? { ...task, status: 'error', error: msg } : task
        )
      );
      setValidationErrors([msg]);
    } finally {
      setBatchTranscoding(false);
    }
  };

  const processFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    if (files.length === 0) return;

    const errors: string[] = [];
    for (const file of files) {
      const check = validateMediaFile(file, { messages: t.validation });
      if (!check.valid) {
        errors.push(
          check.error ||
            formatMessage(t.validation.mediaUnsupported, {
              name: file.name,
              ext: extractFileExtension(file.name) || 'unknown',
            })
        );
        continue;
      }

      const taskId = `up-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setUploadTasks((prev) => [
        { id: taskId, fileName: file.name, progress: 5, status: 'uploading' },
        ...prev.slice(0, 5),
      ]);

      try {
        const asset = await uploadMediaFile(file, activeProject.id, (pct) => {
          setUploadTasks((prev) =>
            prev.map((task) => (task.id === taskId ? { ...task, progress: pct } : task))
          );
        });
        setUploadTasks((prev) =>
          prev.map((task) =>
            task.id === taskId ? { ...task, progress: 100, status: 'done' } : task
          )
        );
        setSelectedId(asset.id);
      } catch (err) {
        const msg = err instanceof Error ? err.message : t.media.validationErrorTitle;
        setUploadTasks((prev) =>
          prev.map((task) =>
            task.id === taskId ? { ...task, status: 'error', error: msg } : task
          )
        );
        errors.push(`${file.name}: ${msg}`);
      }
    }

    setValidationErrors(errors);
  };

  const handleHeaderFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      void processFiles(e.target.files);
      e.target.value = '';
    }
  };

  const handleReplaceFile = async (assetId: string, file: File) => {
    const check = validateMediaFile(file, { messages: t.validation });
    if (!check.valid) {
      setValidationErrors([
        check.error ||
          formatMessage(t.validation.mediaUnsupported, {
            name: file.name,
            ext: extractFileExtension(file.name) || 'unknown',
          }),
      ]);
      return;
    }

    const taskId = `rep-${Date.now()}`;
    setUploadTasks((prev) => [
      { id: taskId, fileName: `${t.media.replaceFile} → ${file.name}`, progress: 5, status: 'uploading' },
      ...prev.slice(0, 5),
    ]);
    try {
      await replaceMediaFile(assetId, file, (pct) => {
        setUploadTasks((prev) =>
          prev.map((task) => (task.id === taskId ? { ...task, progress: pct } : task))
        );
      });
      setUploadTasks((prev) =>
        prev.map((task) =>
          task.id === taskId ? { ...task, progress: 100, status: 'done' } : task
        )
      );
      setValidationErrors([]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : t.media.validationErrorTitle;
      setUploadTasks((prev) =>
        prev.map((task) =>
          task.id === taskId ? { ...task, status: 'error', error: msg } : task
        )
      );
      setValidationErrors([msg]);
    }
  };

  const copyMd5 = (md5: string) => {
    navigator.clipboard?.writeText(md5).catch(() => {});
    pushToast(t.toasts.checksumCopiedTitle, md5, 'info');
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-[1440px] mx-auto space-y-6">
      <PageHeader
        eyebrow={t.media.eyebrow}
        title={t.media.title}
        actions={
          <>
            <Button
              variant="outline"
              size="md"
              leftIcon="folder_managed"
              onClick={() =>
                pushToast(
                  t.common.synced,
                  t.media.eyebrow,
                  'info'
                )
              }
            >
              {t.common.synced}
            </Button>

            <label className="px-4 py-2 rounded-xl bg-primary hover:bg-primary-container text-on-primary font-headline-sm text-[13px] flex items-center gap-1.5 cursor-pointer shadow-[0_0_20px_rgba(171,199,255,0.25)] whitespace-nowrap">
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                upload_file
              </span>
              <span>{t.media.ingestMedia}</span>
              <input
                type="file"
                multiple
                onChange={handleHeaderFileInput}
                className="hidden"
              />
            </label>
          </>
        }
      />

      <MediaUploader
        dropzoneTitle={t.media.dropzoneTitle}
        dropzoneSubtitle={t.media.dropzoneSubtitle}
        uploadProgressTitle={t.media.uploadProgressTitle}
        validationErrorTitle={t.media.validationErrorTitle}
        validationErrors={validationErrors}
        uploadTasks={uploadTasks}
        errorFallbackLabel={t.common.mediaStatuses.Error}
        onFilesSelected={(files) => void processFiles(files)}
        onClearErrors={() => setValidationErrors([])}
      />

      {/* Filter & View Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-outline-variant/20 pb-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={cn(
                'px-3 py-1.5 rounded-lg text-[12.5px] font-medium cursor-pointer transition-colors',
                category === cat
                  ? 'bg-primary/15 text-primary border border-primary/35'
                  : 'bg-surface-container-low text-on-surface-variant hover:text-on-surface border border-transparent'
              )}
            >
              {t.common.mediaCategories[cat]}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {filteredVideoPlates.length > 0 && (
            <button
              type="button"
              onClick={toggleSelectAllVideos}
              className="px-3 py-1.5 rounded-xl bg-surface-container-low hover:bg-surface-container-high border border-outline-variant/30 text-[12px] font-medium text-on-surface whitespace-nowrap shrink-0 cursor-pointer tabular-nums"
            >
              {allFilteredVideosSelected
                ? t.media.batchClearSelection
                : formatMessage(t.media.batchSelectAllVideos, {
                    count: formatNumber(filteredVideoPlates.length, language),
                  })}
            </button>
          )}
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-surface-container-low border border-outline-variant/30 focus-within:border-primary">
            <span className="material-symbols-outlined text-[17px] text-on-surface-variant" aria-hidden="true">
              search
            </span>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.media.searchPlaceholder}
              aria-label={t.media.searchPlaceholder}
              className="bg-transparent text-[12.5px] text-on-surface focus:outline-none w-44"
            />
          </div>

          <div className="flex items-center p-0.5 rounded-xl bg-surface-container-low border border-outline-variant/25">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={cn(
                'p-1.5 rounded-lg cursor-pointer',
                viewMode === 'table'
                  ? 'bg-surface-container-high text-primary'
                  : 'text-on-surface-variant'
              )}
              title={t.library.listModeLabel}
              aria-label={t.library.listModeLabel}
              aria-pressed={viewMode === 'table'}
            >
              <span className="material-symbols-outlined text-[18px]">table_rows</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('bento')}
              className={cn(
                'p-1.5 rounded-lg cursor-pointer',
                viewMode === 'bento'
                  ? 'bg-surface-container-high text-primary'
                  : 'text-on-surface-variant'
              )}
              title={t.library.gridModeLabel}
              aria-label={t.library.gridModeLabel}
              aria-pressed={viewMode === 'bento'}
            >
              <span className="material-symbols-outlined text-[18px]">grid_view</span>
            </button>
          </div>
        </div>
      </div>

      {/* Simultaneous Multi-Video Batch LUT Transcode Controls */}
      {selectedVideoIds.length > 0 && (
        <section
          aria-label={formatMessage(t.media.batchSelectedCount, {
            count: formatNumber(selectedVideoIds.length, language),
          })}
          className="p-4 rounded-2xl bg-surface-container-low border border-primary/35 flex flex-col lg:flex-row lg:items-end justify-between gap-3"
        >
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-label-code-sm text-[12px] text-primary font-semibold tabular-nums">
              {formatMessage(t.media.batchSelectedCount, {
                count: formatNumber(selectedVideoIds.length, language),
              })}
            </span>
            <button
              type="button"
              onClick={() => setSelectedVideoIds([])}
              className="px-2.5 py-1 rounded-lg bg-surface-container-high hover:bg-surface-container-highest text-[11.5px] text-on-surface-variant hover:text-on-surface whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.media.batchClearSelection}
            </button>
          </div>

          <div className="flex flex-wrap items-end gap-2.5">
            <label className="flex flex-col gap-1">
              <span className="font-label-caps text-[10px] text-on-surface-variant">
                {t.media.batchLutLabel}
              </span>
              <select
                value={lutPreset}
                onChange={(e) => setLutPreset(e.target.value)}
                aria-label={t.media.batchLutLabel}
                className="px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/30 text-[12px] text-on-surface focus:outline-none focus:border-primary"
              >
                {CUSTOM_LUT_PROFILES.map((lut) => (
                  <option key={lut} value={lut}>
                    {lut}
                  </option>
                ))}
                <option value="__custom__">{t.media.batchCustomLutOption}</option>
              </select>
            </label>

            {lutPreset === '__custom__' && (
              <div className="flex items-end gap-1.5">
                <label className="flex flex-col gap-1">
                  <span className="font-label-caps text-[10px] text-on-surface-variant">
                    .cube / .3dl
                  </span>
                  <input
                    type="text"
                    value={customLutInput}
                    onChange={(e) => setCustomLutInput(e.target.value)}
                    placeholder={t.media.batchCustomLutPlaceholder}
                    aria-label={t.media.batchCustomLutPlaceholder}
                    className="px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/30 text-[12px] text-on-surface focus:outline-none focus:border-primary w-56"
                  />
                </label>
                <label className="px-2.5 py-2 rounded-xl bg-surface-container-high hover:bg-surface-container-highest border border-outline-variant/30 text-[11.5px] text-on-surface whitespace-nowrap shrink-0 cursor-pointer">
                  <span>{t.media.batchLoadLutFile}</span>
                  <input
                    type="file"
                    accept=".cube,.3dl,.lut"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (file?.name) {
                        setCustomLutInput(file.name);
                      }
                    }}
                  />
                </label>
              </div>
            )}

            <label className="flex flex-col gap-1">
              <span className="font-label-caps text-[10px] text-on-surface-variant">
                {t.media.batchTargetCodecLabel}
              </span>
              <select
                value={targetCodec}
                onChange={(e) => setTargetCodec(e.target.value)}
                aria-label={t.media.batchTargetCodecLabel}
                className="px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/30 text-[12px] text-on-surface focus:outline-none focus:border-primary"
              >
                {TRANSCODE_TARGET_CODECS.map((codec) => (
                  <option key={codec} value={codec}>
                    {codec}
                  </option>
                ))}
              </select>
            </label>

            <Button
              variant="primary"
              size="md"
              loading={batchTranscoding}
              leftIcon="movie_filter"
              onClick={() => void handleBatchTranscode()}
              className="whitespace-nowrap shrink-0"
            >
              {batchTranscoding
                ? formatMessage(t.media.batchTranscodingBtn, {
                    count: formatNumber(selectedVideoIds.length, language),
                  })
                : formatMessage(t.media.batchTranscodeBtn, {
                    count: formatNumber(selectedVideoIds.length, language),
                  })}
            </Button>
          </div>
        </section>
      )}

      {/* Main Split: Asset List + Sticky Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-8 space-y-4">
          {loadingBootstrap ? (
            <LoadingState variant="skeleton" rows={4} label={t.common.loading} />
          ) : filtered.length === 0 ? (
            <EmptyState
              icon="perm_media"
              title={t.media.noAssets}
              description={t.media.noAssetsDesc}
              actionLabel={category !== 'All' || search.trim() ? t.library.resetFilters : undefined}
              onAction={
                category !== 'All' || search.trim()
                  ? () => {
                      setCategory('All');
                      setSearch('');
                    }
                  : undefined
              }
            />
          ) : viewMode === 'table' ? (
            <div className="rounded-2xl bg-surface-container-low border border-outline-variant/25 overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-outline-variant/20 bg-surface-container font-label-caps text-[10px] text-on-surface-variant">
                    <th className="p-3.5 w-10">
                      {filteredVideoPlates.length > 0 && (
                        <input
                          type="checkbox"
                          checked={allFilteredVideosSelected}
                          onChange={toggleSelectAllVideos}
                          aria-label={t.media.batchSelectVideos}
                          className="accent-primary rounded cursor-pointer"
                        />
                      )}
                    </th>
                    <th className="p-3.5">{t.media.tableHeaders.asset}</th>
                    <th className="p-3.5">{t.media.tableHeaders.spec}</th>
                    <th className="p-3.5">{t.media.sampleRateLabel}</th>
                    <th className="p-3.5">{t.media.tableHeaders.status}</th>
                    <th className="p-3.5 text-right">{t.media.tableHeaders.actions}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant/15 text-[12.5px]">
                  {filtered.map((asset) => {
                    const selected = inspectedAsset?.id === asset.id;
                    const isVideoPlate = asset.category === 'Video Plates';
                    const isChecked = selectedVideoSet.has(asset.id);
                    return (
                      <tr
                        key={asset.id}
                        onClick={() => setSelectedId(asset.id)}
                        className={cn(
                          'cursor-pointer transition-colors',
                          selected ? 'bg-primary/10' : 'hover:bg-surface-container/60'
                        )}
                      >
                        <td
                          className="p-3.5 w-10"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {isVideoPlate ? (
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => toggleVideoSelection(asset.id)}
                              aria-label={`${t.media.batchSelectVideos}: ${asset.name}`}
                              className="accent-primary rounded cursor-pointer"
                            />
                          ) : null}
                        </td>
                        <td className="p-3.5">
                          <div className="flex items-center gap-3">
                            {asset.thumbnail ? (
                              <StudioImage
                                src={asset.thumbnail}
                                alt={asset.name}
                                className="w-12 h-8 rounded object-cover shrink-0 border border-outline-variant/30"
                              />
                            ) : (
                              <div className="w-12 h-8 rounded bg-surface-container-high border border-outline-variant/30 flex items-end gap-0.5 p-1 shrink-0">
                                {(asset.waveform || [40, 80, 60, 90, 50])
                                  .slice(0, 6)
                                  .map((h, i) => (
                                    <span
                                      key={i}
                                      className="flex-1 bg-tertiary rounded-t-sm"
                                      style={{ height: `${h}%` }}
                                    />
                                  ))}
                              </div>
                            )}
                            <div className="min-w-0">
                              <div className="font-semibold text-on-surface truncate max-w-[210px]">
                                {asset.name}
                              </div>
                              <div className="font-label-code-sm text-[10.5px] text-on-surface-variant">
                                {t.common.mediaCategories[asset.category]} • {asset.sizeLabel}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="p-3.5">
                          <div className="text-on-surface">{asset.codec}</div>
                          <div className="font-label-code-sm text-[10.5px] text-on-surface-variant">
                            {asset.durationOrRes}
                            {asset.lutProfile ? ` • LUT: ${asset.lutProfile}` : ''}
                          </div>
                        </td>
                        <td className="p-3.5 font-label-code-sm text-[11px] text-primary">
                          {asset.sampleRateOrBitdepth}
                        </td>
                        <td className="p-3.5">
                          {asset.status === 'Error' ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-error-container/35 text-error font-label-code-sm text-[10px] font-semibold">
                              {t.common.mediaStatuses.Error}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-tertiary/15 text-tertiary font-label-code-sm text-[10px] font-semibold">
                              {t.common.mediaStatuses[asset.status]}
                            </span>
                          )}
                        </td>
                        <td
                          className="p-3.5 text-right whitespace-nowrap space-x-1.5"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {asset.status === 'Error' && (
                            <button
                              type="button"
                              onClick={() => fixTranscodeAsset(asset.id)}
                              className="px-2.5 py-1 rounded-lg bg-error text-on-error text-[11px] font-semibold cursor-pointer"
                            >
                              23.976p
                            </button>
                          )}
                          <label
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-surface-container-high hover:bg-surface-container-highest text-primary text-[11px] font-medium cursor-pointer"
                            title={t.media.replaceFile}
                          >
                            <span className="material-symbols-outlined text-[14px]">
                              swap_horiz
                            </span>
                            <span>{t.media.replaceFile}</span>
                            <input
                              type="file"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                e.target.value = '';
                                if (file) void handleReplaceFile(asset.id, file);
                              }}
                              className="hidden"
                            />
                          </label>
                          <button
                            type="button"
                            onClick={() => void deleteMediaAsset(asset.id)}
                            className="p-1.5 rounded-lg hover:bg-error-container/30 text-on-surface-variant hover:text-error cursor-pointer"
                            title={t.media.removeAsset}
                            aria-label={`${t.media.removeAsset} ${asset.name}`}
                          >
                            <span className="material-symbols-outlined text-[16px]">
                              delete
                            </span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {filtered.map((asset) => {
                const selected = inspectedAsset?.id === asset.id;
                const isVideoPlate = asset.category === 'Video Plates';
                const isChecked = selectedVideoSet.has(asset.id);
                return (
                  <div
                    key={asset.id}
                    onClick={() => setSelectedId(asset.id)}
                    className={cn(
                      'p-4 rounded-2xl bg-surface-container-low border cursor-pointer transition-all space-y-3',
                      selected
                        ? 'border-primary shadow-[0_0_0_1px_rgba(171,199,255,0.4)]'
                        : 'border-outline-variant/25 hover:border-primary/40'
                    )}
                  >
                    {asset.thumbnail ? (
                      <div className="aspect-video rounded-xl overflow-hidden bg-surface-container-lowest">
                        <StudioImage
                          src={asset.thumbnail}
                          alt={asset.name}
                          className="w-full h-full object-cover"
                        />
                      </div>
                    ) : (
                      <div className="h-24 rounded-xl bg-surface-container p-3 flex items-end gap-1">
                        {(asset.waveform || [40, 75, 90, 55, 80, 65]).map((h, i) => (
                          <div
                            key={i}
                            className="flex-1 rounded-sm bg-gradient-to-t from-primary to-tertiary"
                            style={{ height: `${h}%` }}
                          />
                        ))}
                      </div>
                    )}
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex items-start gap-2">
                        {isVideoPlate && (
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onClick={(e) => e.stopPropagation()}
                            onChange={() => toggleVideoSelection(asset.id)}
                            aria-label={`${t.media.batchSelectVideos}: ${asset.name}`}
                            className="mt-1 accent-primary rounded cursor-pointer shrink-0"
                          />
                        )}
                        <div className="min-w-0">
                          <div className="font-headline-sm text-[13.5px] text-on-surface truncate">
                            {asset.name}
                          </div>
                          <div className="font-label-code-sm text-[11px] text-on-surface-variant truncate">
                            {asset.codec} • {asset.sizeLabel}
                          </div>
                        </div>
                      </div>
                      <span
                        className={cn(
                          'px-2 py-0.5 rounded font-label-code-sm text-[10px] font-semibold shrink-0',
                          asset.status === 'Error'
                            ? 'bg-error-container/35 text-error'
                            : 'bg-tertiary/15 text-tertiary'
                        )}
                      >
                        {t.common.mediaStatuses[asset.status]}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <MediaPreview
          asset={inspectedAsset}
          resolveUrl={resolveMediaUrl}
          replaceLabel={t.media.replaceFile}
          removeLabel={t.media.removeAsset}
          locale={language}
          labels={t.media}
          commonLabels={{
            none: t.common.none,
            copy: t.common.copy,
            mediaCategories: t.common.mediaCategories,
          }}
          analyzing={Boolean(inspectedAsset && analyzingAssetId === inspectedAsset.id)}
          onCopyChecksum={copyMd5}
          onReplaceFile={(assetId, file) => void handleReplaceFile(assetId, file)}
          onDeleteAsset={(assetId) => void deleteMediaAsset(assetId)}
          onAnalyzeAsset={(assetId) => {
            setAnalyzingAssetId(assetId);
            void analyzeMediaAsset(assetId, { force: true }).finally(() => {
              setAnalyzingAssetId((curr) => (curr === assetId ? null : curr));
            });
          }}
          onNavigateTimeline={() => {
            if (inspectedAsset) {
              pushToast(
                t.media.sendToTimeline,
                `${inspectedAsset.name} • V2/A1`,
                'success'
              );
            }
            setScreen('timeline');
          }}
        />
      </div>
    </div>
  );
}
