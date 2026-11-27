import React, { useState } from 'react';
import { StudioImage } from '../components/StudioImage';
import { useStudio } from '../context/StudioContext';
import { STUDIO_IMAGES } from '../data/studioMockData';
import type { MediaAsset, MediaCategory } from '../types/studio';

const CATEGORIES: MediaCategory[] = [
  'All',
  'Audio Stems',
  'Video Plates',
  'Image Keyframes',
  '3D / Depth',
];

export function MediaImportView() {
  const {
    mediaAssets,
    addMediaAsset,
    fixTranscodeAsset,
    deleteMediaAsset,
    setScreen,
    pushToast,
  } = useStudio();

  const [viewMode, setViewMode] = useState<'table' | 'bento'>('table');
  const [category, setCategory] = useState<MediaCategory>('All');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string>(mediaAssets[0]?.id || '');
  const [scrubPos, setScrubPos] = useState(34);
  const [playingPreview, setPlayingPreview] = useState(false);

  const filtered = mediaAssets.filter((a) => {
    if (category !== 'All' && a.category !== category) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        a.name.toLowerCase().includes(q) ||
        a.codec.toLowerCase().includes(q) ||
        a.category.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const inspectedAsset: MediaAsset | undefined =
    mediaAssets.find((a) => a.id === selectedId) || filtered[0] || mediaAssets[0];

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    Array.from(files).forEach((file) => {
      const ext = file.name.split('.').pop()?.toLowerCase() || '';
      const isAudio = ['wav', 'flac', 'mp3', 'aiff', 'm4a'].includes(ext);
      const isImage = ['png', 'jpg', 'jpeg', 'webp', 'tif'].includes(ext);
      const isDepth = ['exr', 'obj', 'usdz', 'fbx'].includes(ext);

      const cat: MediaAsset['category'] = isAudio
        ? 'Audio Stems'
        : isImage
          ? 'Image Keyframes'
          : isDepth
            ? '3D / Depth'
            : 'Video Plates';

      addMediaAsset({
        name: file.name,
        category: cat,
        codec: isAudio
          ? 'PCM 24-bit / 96kHz'
          : isImage
            ? '16-bit RGBA'
            : 'ProRes 422 HQ',
        durationOrRes: isAudio ? '03:18.00' : '3840 × 1606 • 23.976p',
        sampleRateOrBitdepth: isAudio ? '96 kHz • -12.0 LUFS' : 'ACEScct 16-bit',
        sizeLabel: `${Math.max(1.2, file.size / (1024 * 1024)).toFixed(1)} MB`,
        status: 'Synced',
        thumbnail: isAudio ? undefined : STUDIO_IMAGES.mediaKeyframe,
        waveform: isAudio
          ? [32, 68, 84, 54, 90, 72, 46, 82, 95, 64, 50, 76, 88, 60, 44, 70]
          : undefined,
        md5: Math.random().toString(16).slice(2, 18) + 'a8f1c902',
      });
    });
    e.target.value = '';
  };

  const copyMd5 = () => {
    if (!inspectedAsset) return;
    navigator.clipboard?.writeText(inspectedAsset.md5).catch(() => {});
    pushToast('MD5 Checksum Copied', inspectedAsset.md5, 'info');
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-[1440px] mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="font-label-caps text-[10px] text-primary mb-1">
            Ingest Pipeline & Asset Bin
          </div>
          <h1 className="font-headline-lg text-on-surface">
            Media Import & Telemetry Pool
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() =>
              pushToast(
                'Watch Folder Mounted',
                'Syncing /Volumes/Alexura_RAID/Ingest every 5s',
                'info'
              )
            }
            className="px-3.5 py-2 rounded-xl bg-surface-container-low hover:bg-surface-container border border-outline-variant/25 text-[12.5px] font-medium text-on-surface flex items-center gap-1.5 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[17px] text-secondary">
              folder_managed
            </span>
            <span>Mount Watch Folder</span>
          </button>

          <label className="px-4 py-2 rounded-xl bg-primary hover:bg-primary-container text-on-primary font-headline-sm text-[13px] flex items-center gap-1.5 cursor-pointer shadow-[0_0_20px_rgba(171,199,255,0.25)]">
            <span className="material-symbols-outlined text-[18px]">upload_file</span>
            <span>Ingest Media</span>
            <input
              type="file"
              multiple
              onChange={handleFileUpload}
              className="hidden"
            />
          </label>
        </div>
      </div>

      {/* Filter & View Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-outline-variant/20 pb-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3 py-1.5 rounded-lg text-[12.5px] font-medium cursor-pointer transition-colors ${
                category === cat
                  ? 'bg-primary/15 text-primary border border-primary/35'
                  : 'bg-surface-container-low text-on-surface-variant hover:text-on-surface border border-transparent'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-surface-container-low border border-outline-variant/30 focus-within:border-primary">
            <span className="material-symbols-outlined text-[17px] text-on-surface-variant">
              search
            </span>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter assets..."
              className="bg-transparent text-[12.5px] text-on-surface focus:outline-none w-40"
            />
          </div>

          <div className="flex items-center p-0.5 rounded-xl bg-surface-container-low border border-outline-variant/25">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`p-1.5 rounded-lg cursor-pointer ${
                viewMode === 'table'
                  ? 'bg-surface-container-high text-primary'
                  : 'text-on-surface-variant'
              }`}
              title="Table View"
            >
              <span className="material-symbols-outlined text-[18px]">table_rows</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('bento')}
              className={`p-1.5 rounded-lg cursor-pointer ${
                viewMode === 'bento'
                  ? 'bg-surface-container-high text-primary'
                  : 'text-on-surface-variant'
              }`}
              title="Bento Grid View"
            >
              <span className="material-symbols-outlined text-[18px]">grid_view</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Split: Asset List + Sticky Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-8 space-y-4">
          {viewMode === 'table' ? (
            <div className="rounded-2xl bg-surface-container-low border border-outline-variant/25 overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-outline-variant/20 bg-surface-container font-label-caps text-[10px] text-on-surface-variant">
                    <th className="p-3.5">Asset / Stem</th>
                    <th className="p-3.5">Codec & Spec</th>
                    <th className="p-3.5">Telemetry</th>
                    <th className="p-3.5">Status</th>
                    <th className="p-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant/15 text-[12.5px]">
                  {filtered.map((asset) => {
                    const selected = inspectedAsset?.id === asset.id;
                    return (
                      <tr
                        key={asset.id}
                        onClick={() => setSelectedId(asset.id)}
                        className={`cursor-pointer transition-colors ${
                          selected
                            ? 'bg-primary/10'
                            : 'hover:bg-surface-container/60'
                        }`}
                      >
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
                                {asset.category} • {asset.sizeLabel}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="p-3.5">
                          <div className="text-on-surface">{asset.codec}</div>
                          <div className="font-label-code-sm text-[10.5px] text-on-surface-variant">
                            {asset.durationOrRes}
                          </div>
                        </td>
                        <td className="p-3.5 font-label-code-sm text-[11px] text-primary">
                          {asset.sampleRateOrBitdepth}
                        </td>
                        <td className="p-3.5">
                          {asset.status === 'Error' ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-error-container/35 text-error font-label-code-sm text-[10px] font-semibold">
                              VFR Error
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-tertiary/15 text-tertiary font-label-code-sm text-[10px] font-semibold">
                              {asset.status}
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
                              Conform 23.976p
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => deleteMediaAsset(asset.id)}
                            className="p-1.5 rounded-lg hover:bg-error-container/30 text-on-surface-variant hover:text-error cursor-pointer"
                            title="Unlink asset"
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
                return (
                  <div
                    key={asset.id}
                    onClick={() => setSelectedId(asset.id)}
                    className={`p-4 rounded-2xl bg-surface-container-low border cursor-pointer transition-all space-y-3 ${
                      selected
                        ? 'border-primary shadow-[0_0_0_1px_rgba(171,199,255,0.4)]'
                        : 'border-outline-variant/25 hover:border-primary/40'
                    }`}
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
                      <div className="min-w-0">
                        <div className="font-headline-sm text-[13.5px] text-on-surface truncate">
                          {asset.name}
                        </div>
                        <div className="font-label-code-sm text-[11px] text-on-surface-variant">
                          {asset.codec} • {asset.sizeLabel}
                        </div>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded font-label-code-sm text-[10px] font-semibold ${
                          asset.status === 'Error'
                            ? 'bg-error-container/35 text-error'
                            : 'bg-tertiary/15 text-tertiary'
                        }`}
                      >
                        {asset.status}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Quick Dropzone */}
          <label className="block p-5 rounded-2xl border-2 border-dashed border-outline-variant/35 hover:border-primary/50 bg-surface-container-low/60 text-center cursor-pointer transition-colors">
            <span className="material-symbols-outlined text-[28px] text-primary">
              cloud_upload
            </span>
            <div className="font-body-medium text-on-surface mt-1">
              Click to ingest ProRes plates, OpenEXR depth passes, or 24-bit WAV stems
            </div>
            <div className="font-label-code-sm text-[11px] text-on-surface-variant mt-0.5">
              Automatic MD5 verification • ACEScct color space tagging
            </div>
            <input
              type="file"
              multiple
              onChange={handleFileUpload}
              className="hidden"
            />
          </label>
        </div>

        {/* Right Sticky Asset Inspector */}
        <aside className="xl:col-span-4 xl:sticky xl:top-20 rounded-2xl bg-surface-container-low border border-outline-variant/25 overflow-hidden">
          <div className="px-4 py-3 bg-surface-container border-b border-outline-variant/20 flex items-center justify-between">
            <span className="font-label-caps text-[10.5px] text-primary">
              Asset Telemetry Inspector
            </span>
            <span className="font-label-code-sm text-[10.5px] text-on-surface-variant">
              {inspectedAsset?.category || 'NONE'}
            </span>
          </div>

          {inspectedAsset ? (
            <div className="p-4 space-y-4">
              {/* Preview Media */}
              <div className="aspect-video rounded-xl overflow-hidden bg-surface-container-lowest border border-outline-variant/20 relative flex items-center justify-center">
                {inspectedAsset.category === 'Audio Stems' ? (
                  <div className="w-full h-full p-4 flex flex-col justify-between bg-gradient-to-br from-surface-container-lowest to-surface-container">
                    <div className="flex items-center justify-between font-label-code-sm text-[10.5px] text-tertiary">
                      <span>{inspectedAsset.bpm || 128} BPM</span>
                      <span>{inspectedAsset.lufs || '-11.4 LUFS'}</span>
                    </div>
                    <div className="flex items-end gap-1 h-20">
                      {(inspectedAsset.waveform || [45, 80, 62, 92, 70, 50, 88]).map(
                        (h, idx) => (
                          <div
                            key={idx}
                            className={`flex-1 rounded-sm ${
                              playingPreview && idx % 2 === 0
                                ? 'bg-tertiary'
                                : 'bg-primary'
                            }`}
                            style={{ height: `${h}%` }}
                          />
                        )
                      )}
                    </div>
                  </div>
                ) : (
                  <StudioImage
                    src={
                      inspectedAsset.thumbnail || STUDIO_IMAGES.mediaInspectorPlate
                    }
                    alt={inspectedAsset.name}
                    className="w-full h-full object-cover"
                    fallbackLabel={inspectedAsset.name}
                  />
                )}
                <button
                  type="button"
                  onClick={() => setPlayingPreview((p) => !p)}
                  className="absolute bottom-3 right-3 w-9 h-9 rounded-full bg-surface-container-lowest/90 hover:bg-primary text-primary hover:text-on-primary border border-primary/40 flex items-center justify-center cursor-pointer transition-colors"
                >
                  <span className="material-symbols-outlined text-[20px]">
                    {playingPreview ? 'pause' : 'play_arrow'}
                  </span>
                </button>
              </div>

              {/* Scrubber */}
              <div className="space-y-1">
                <div className="flex justify-between font-label-code-sm text-[10.5px] text-on-surface-variant">
                  <span>PLAYHEAD SCRUB</span>
                  <span className="text-primary tabular-nums">{scrubPos}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={scrubPos}
                  onChange={(e) => setScrubPos(Number(e.target.value))}
                  className="w-full accent-primary cursor-pointer"
                />
              </div>

              {inspectedAsset.errorNote && (
                <div className="p-3 rounded-xl bg-error-container/25 border border-error/40 space-y-2">
                  <div className="font-body-sm text-error font-medium">
                    {inspectedAsset.errorNote}
                  </div>
                  <button
                    type="button"
                    onClick={() => fixTranscodeAsset(inspectedAsset.id)}
                    className="w-full py-1.5 rounded-lg bg-error text-on-error text-[12px] font-semibold cursor-pointer"
                  >
                    Conform Frame Rate to 23.976 FPS
                  </button>
                </div>
              )}

              {/* Metadata Grid */}
              <div className="p-3 rounded-xl bg-surface-container border border-outline-variant/20 space-y-2 font-label-code-sm text-[11px]">
                <div className="flex justify-between gap-2">
                  <span className="text-on-surface-variant">Filename:</span>
                  <span className="text-on-surface truncate">
                    {inspectedAsset.name}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-on-surface-variant">Codec:</span>
                  <span className="text-primary">{inspectedAsset.codec}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-on-surface-variant">Spec:</span>
                  <span className="text-on-surface">
                    {inspectedAsset.durationOrRes}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-on-surface-variant">MD5 Hash:</span>
                  <button
                    type="button"
                    onClick={copyMd5}
                    className="text-tertiary hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <span>{inspectedAsset.md5.slice(0, 12)}...</span>
                    <span className="material-symbols-outlined text-[13px]">
                      content_copy
                    </span>
                  </button>
                </div>
              </div>

              {/* Neural Actions */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() =>
                    pushToast(
                      'Neural Pass Queued',
                      `Extracting ${inspectedAsset.category === 'Audio Stems' ? '4-channel stems' : 'Z-depth & optical flow'} for ${inspectedAsset.name}`,
                      'success'
                    )
                  }
                  className="py-2 px-3 rounded-xl bg-surface-container-high hover:bg-surface-container-highest text-secondary text-[12px] font-medium cursor-pointer"
                >
                  {inspectedAsset.category === 'Audio Stems'
                    ? 'Extract 4 Stems'
                    : 'Run Depth Pass'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    pushToast(
                      'Sent to Active Timeline',
                      `${inspectedAsset.name} placed on Track V2/A1`,
                      'success'
                    );
                    setScreen('timeline');
                  }}
                  className="py-2 px-3 rounded-xl bg-primary text-on-primary hover:bg-primary-container text-[12px] font-semibold cursor-pointer"
                >
                  Send to Timeline
                </button>
              </div>
            </div>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
