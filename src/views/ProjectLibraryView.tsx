import { useEffect, useRef, useState } from 'react';
import { StudioImage } from '../components/StudioImage';
import { useStudio } from '../context/StudioContext';
import type { StudioProject } from '../types/studio';

type FilterTab =
  | 'All'
  | 'In Production'
  | 'Completed Masters'
  | 'Archived'
  | '4K HDR'
  | 'Social Formats';

type SortKey = 'recent' | 'name' | 'size' | 'bpm';

export function ProjectLibraryView() {
  const {
    projects,
    setActiveProjectId,
    setScreen,
    duplicateProject,
    archiveProject,
    restoreProject,
    deleteProjectPermanently,
    keepProjectActive,
    batchArchiveProjects,
    batchDeleteProjects,
  } = useStudio();

  const [search, setSearch] = useState('');
  const [filterTab, setFilterTab] = useState<FilterTab>('All');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [sortBy, setSortBy] = useState<SortKey>('recent');
  const [sortMenuOpen, setSortMenuOpen] = useState(false);
  const [openCardMenuId, setOpenCardMenuId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Modal targets
  const [archiveTarget, setArchiveTarget] = useState<StudioProject | null>(null);
  const [archiveReason, setArchiveReason] = useState(
    'Post-delivery cold vault archival'
  );
  const [deleteTarget, setDeleteTarget] = useState<StudioProject | null>(null);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [restoreTarget, setRestoreTarget] = useState<StudioProject | null>(null);

  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA'
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const archivedProjects = projects.filter((p) => p.status === 'Archived');
  const archivedTotalGb = archivedProjects.reduce((acc, p) => acc + p.sizeGb, 0);

  const filtered = projects
    .filter((p) => {
      if (search.trim()) {
        const q = search.toLowerCase();
        const hit =
          p.title.toLowerCase().includes(q) ||
          p.guid.toLowerCase().includes(q) ||
          p.audioTrack.toLowerCase().includes(q) ||
          p.paradigm.toLowerCase().includes(q);
        if (!hit) return false;
      }
      if (filterTab === 'In Production') {
        return p.status === 'Active' || p.status === 'Rendering';
      }
      if (filterTab === 'Completed Masters') return p.status === 'Completed';
      if (filterTab === 'Archived') return p.status === 'Archived';
      if (filterTab === '4K HDR') {
        return p.formatTag === '4K HDR' || p.formatTag === 'Dolby Vision' || p.formatTag === 'Anamorphic';
      }
      if (filterTab === 'Social Formats') return p.formatTag === 'Social Vertical';
      return true;
    })
    .sort((a, b) => {
      if (sortBy === 'name') return a.title.localeCompare(b.title);
      if (sortBy === 'size') return b.sizeGb - a.sizeGb;
      if (sortBy === 'bpm') return b.bpm - a.bpm;
      return 0;
    });

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const tabs: { id: FilterTab; count?: number }[] = [
    { id: 'All', count: projects.length },
    {
      id: 'In Production',
      count: projects.filter((p) => p.status === 'Active' || p.status === 'Rendering')
        .length,
    },
    {
      id: 'Completed Masters',
      count: projects.filter((p) => p.status === 'Completed').length,
    },
    { id: 'Archived', count: archivedProjects.length },
    { id: '4K HDR' },
    { id: 'Social Formats' },
  ];

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-[1440px] mx-auto space-y-6 pb-24">
      {/* Header & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="font-label-caps text-[10px] text-primary mb-1">
            Studio Repository & Cold Storage Vault
          </div>
          <h1 className="font-headline-lg text-on-surface">Project Library</h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Search with / Shortcut */}
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-surface-container-low border border-outline-variant/30 focus-within:border-primary w-full sm:w-64">
            <span className="material-symbols-outlined text-[18px] text-on-surface-variant">
              search
            </span>
            <input
              ref={searchInputRef}
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search title, GUID, stem..."
              className="w-full bg-transparent text-[13px] text-on-surface focus:outline-none"
            />
            <kbd className="px-1.5 py-0.5 rounded bg-surface-container-high font-label-code-sm text-[10px] text-on-surface-variant">
              /
            </kbd>
          </div>

          {/* Sort Popover */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setSortMenuOpen((o) => !o)}
              className="px-3 py-2 rounded-xl bg-surface-container-low hover:bg-surface-container border border-outline-variant/25 text-[12.5px] text-on-surface flex items-center gap-1.5 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[17px] text-primary">
                sort
              </span>
              <span>Sort</span>
            </button>
            {sortMenuOpen && (
              <div className="absolute right-0 mt-2 w-48 rounded-xl bg-surface-container-high border border-outline-variant/35 shadow-xl p-1.5 z-40">
                {[
                  { id: 'recent' as SortKey, label: 'Recently Modified' },
                  { id: 'name' as SortKey, label: 'Project Name (A–Z)' },
                  { id: 'size' as SortKey, label: 'Storage Size (GB)' },
                  { id: 'bpm' as SortKey, label: 'Tempo (BPM)' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setSortBy(opt.id);
                      setSortMenuOpen(false);
                    }}
                    className={`w-full text-left px-3 py-1.5 rounded-lg text-[12.5px] cursor-pointer ${
                      sortBy === opt.id
                        ? 'bg-primary/15 text-primary'
                        : 'text-on-surface hover:bg-surface-container'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* View Mode Switcher */}
          <div className="flex items-center p-0.5 rounded-xl bg-surface-container-low border border-outline-variant/25">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`p-1.5 rounded-lg cursor-pointer ${
                viewMode === 'grid'
                  ? 'bg-surface-container-high text-primary'
                  : 'text-on-surface-variant'
              }`}
              aria-label="Grid view"
            >
              <span className="material-symbols-outlined text-[18px]">grid_view</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`p-1.5 rounded-lg cursor-pointer ${
                viewMode === 'list'
                  ? 'bg-surface-container-high text-primary'
                  : 'text-on-surface-variant'
              }`}
              aria-label="List view"
            >
              <span className="material-symbols-outlined text-[18px]">view_list</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setScreen('new-project')}
            className="px-4 py-2 rounded-xl bg-primary hover:bg-primary-container text-on-primary font-headline-sm text-[13px] flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[18px]">add</span>
            <span>New Project</span>
          </button>
        </div>
      </div>

      {/* Category Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-outline-variant/20 pb-3">
        {tabs.map((tab) => {
          const active = filterTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterTab(tab.id)}
              className={`px-3 py-1.5 rounded-lg font-body-medium text-[12.5px] flex items-center gap-1.5 cursor-pointer transition-colors ${
                active
                  ? 'bg-primary/15 text-primary border border-primary/35'
                  : 'bg-surface-container-low text-on-surface-variant hover:text-on-surface border border-transparent'
              }`}
            >
              <span>{tab.id}</span>
              {tab.count !== undefined && (
                <span className="px-1.5 py-0.5 rounded bg-surface-container-highest font-label-code-sm text-[10px] tabular-nums">
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Obsidian Cold Storage Vault Banner */}
      {archivedProjects.length > 0 && (filterTab === 'All' || filterTab === 'Archived') && (
        <div className="p-4 rounded-xl bg-gradient-to-r from-surface-container-low via-surface-container to-surface-container-low border border-secondary/35 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-secondary/15 border border-secondary/40 flex items-center justify-center text-secondary shrink-0">
              <span className="material-symbols-outlined text-[22px]">
                inventory_2
              </span>
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-headline-sm text-on-surface">
                  Obsidian Cold Storage Vault
                </span>
                <span className="px-2 py-0.5 rounded bg-secondary/15 text-secondary font-label-code-sm text-[10px]">
                  GLACIER S3-DEEP • SHA-256 SEALED
                </span>
              </div>
              <p className="font-body-sm text-on-surface-variant mt-0.5">
                {archivedProjects.length} archived productions ({archivedTotalGb.toFixed(1)} GB compressed) stored offline. Restore any master back to active NVMe scratch in seconds.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              setFilterTab(filterTab === 'Archived' ? 'All' : 'Archived')
            }
            className="px-3.5 py-2 rounded-xl bg-secondary/15 hover:bg-secondary/25 border border-secondary/40 text-secondary font-body-medium text-[12.5px] shrink-0 cursor-pointer transition-colors"
          >
            {filterTab === 'Archived'
              ? 'Show All Productions'
              : `Inspect Vault (${archivedProjects.length})`}
          </button>
        </div>
      )}

      {/* Empty State */}
      {filtered.length === 0 ? (
        <div className="p-12 rounded-2xl bg-surface-container-low border border-outline-variant/20 text-center space-y-3">
          <span className="material-symbols-outlined text-[40px] text-on-surface-variant">
            folder_off
          </span>
          <h3 className="font-headline-md text-on-surface">
            No matching projects found
          </h3>
          <p className="font-body-sm text-on-surface-variant">
            Adjust your filter tab or clear the search query to inspect studio timelines.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setFilterTab('All');
            }}
            className="px-4 py-2 rounded-xl bg-primary text-on-primary text-[13px] font-semibold cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : viewMode === 'grid' ? (
        /* Grid Cards */
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filtered.map((proj) => {
            const isArchived = proj.status === 'Archived';
            const isSelected = selectedIds.includes(proj.id);
            const lowArchiveDays =
              !isArchived &&
              proj.autoArchiveDaysRemaining !== undefined &&
              proj.autoArchiveDaysRemaining <= 7;

            return (
              <article
                key={proj.id}
                className={`rounded-2xl bg-surface-container-low border overflow-hidden transition-all flex flex-col relative ${
                  isSelected
                    ? 'border-primary shadow-[0_0_0_1px_rgba(171,199,255,0.4)]'
                    : isArchived
                      ? 'border-secondary/30 opacity-90'
                      : 'border-outline-variant/25 hover:border-primary/40'
                }`}
              >
                {/* Thumbnail Header */}
                <div className="aspect-video relative overflow-hidden bg-surface-container-lowest">
                  <StudioImage
                    src={proj.thumbnail}
                    alt={proj.title}
                    className={`w-full h-full object-cover ${
                      isArchived ? 'grayscale-[45%] contrast-90' : ''
                    }`}
                    fallbackLabel={proj.title}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-surface-container-lowest/90 via-transparent to-surface-container-lowest/45" />

                  {/* Checkbox + Status Badges */}
                  <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleSelect(proj.id)}
                        className="w-4 h-4 accent-primary rounded cursor-pointer"
                        aria-label={`Select ${proj.title}`}
                      />
                      <span
                        className={`px-2 py-0.5 rounded font-label-code-sm text-[10px] font-semibold backdrop-blur-md border ${
                          isArchived
                            ? 'bg-secondary-container/70 text-secondary border-secondary/40'
                            : proj.status === 'Rendering'
                              ? 'bg-primary/20 text-primary border-primary/40'
                              : proj.status === 'Completed'
                                ? 'bg-tertiary/20 text-tertiary border-tertiary/40'
                                : 'bg-surface-container-lowest/80 text-on-surface border-outline-variant/30'
                        }`}
                      >
                        {proj.status.toUpperCase()}
                      </span>
                    </div>

                    {/* Context Menu Button */}
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() =>
                          setOpenCardMenuId(
                            openCardMenuId === proj.id ? null : proj.id
                          )
                        }
                        className="p-1.5 rounded-lg bg-surface-container-lowest/85 hover:bg-surface-container-high text-on-surface backdrop-blur-md cursor-pointer"
                        aria-label={`Actions for ${proj.title}`}
                      >
                        <span className="material-symbols-outlined text-[18px]">
                          more_vert
                        </span>
                      </button>

                      {openCardMenuId === proj.id && (
                        <div className="absolute right-0 mt-1.5 w-52 rounded-xl bg-surface-container-high border border-outline-variant/40 shadow-2xl p-1.5 z-30 space-y-0.5 text-[12.5px]">
                          {!isArchived ? (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setActiveProjectId(proj.id);
                                  setScreen('copilot');
                                }}
                                className="w-full text-left px-3 py-1.5 rounded-lg hover:bg-surface-container text-on-surface flex items-center gap-2 cursor-pointer"
                              >
                                <span className="material-symbols-outlined text-[16px] text-primary">
                                  auto_awesome
                                </span>
                                <span>Open AI Copilot</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setActiveProjectId(proj.id);
                                  setScreen('timeline');
                                }}
                                className="w-full text-left px-3 py-1.5 rounded-lg hover:bg-surface-container text-on-surface flex items-center gap-2 cursor-pointer"
                              >
                                <span className="material-symbols-outlined text-[16px] text-tertiary">
                                  view_timeline
                                </span>
                                <span>Open Timeline</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  duplicateProject(proj.id);
                                  setOpenCardMenuId(null);
                                }}
                                className="w-full text-left px-3 py-1.5 rounded-lg hover:bg-surface-container text-on-surface flex items-center gap-2 cursor-pointer"
                              >
                                <span className="material-symbols-outlined text-[16px]">
                                  content_copy
                                </span>
                                <span>Duplicate Project</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  keepProjectActive(proj.id);
                                  setOpenCardMenuId(null);
                                }}
                                className="w-full text-left px-3 py-1.5 rounded-lg hover:bg-surface-container text-tertiary flex items-center gap-2 cursor-pointer"
                              >
                                <span className="material-symbols-outlined text-[16px]">
                                  update
                                </span>
                                <span>Keep Active (+30d)</span>
                              </button>
                              <div className="border-t border-outline-variant/20 my-1" />
                              <button
                                type="button"
                                onClick={() => {
                                  setArchiveTarget(proj);
                                  setOpenCardMenuId(null);
                                }}
                                className="w-full text-left px-3 py-1.5 rounded-lg hover:bg-surface-container text-secondary flex items-center gap-2 cursor-pointer"
                              >
                                <span className="material-symbols-outlined text-[16px]">
                                  archive
                                </span>
                                <span>Archive to Vault</span>
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setRestoreTarget(proj);
                                setOpenCardMenuId(null);
                              }}
                              className="w-full text-left px-3 py-1.5 rounded-lg hover:bg-surface-container text-tertiary flex items-center gap-2 cursor-pointer"
                            >
                              <span className="material-symbols-outlined text-[16px]">
                                unarchive
                              </span>
                              <span>Restore from Vault</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => {
                              setDeleteTarget(proj);
                              setDeleteConfirmText('');
                              setOpenCardMenuId(null);
                            }}
                            className="w-full text-left px-3 py-1.5 rounded-lg hover:bg-error-container/30 text-error flex items-center gap-2 cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-[16px]">
                              delete_forever
                            </span>
                            <span>Delete Permanently</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Bottom Thumbnail Specs */}
                  <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between font-label-code-sm text-[10.5px] text-on-surface">
                    <span>
                      {proj.aspectRatio} • {proj.formatTag}
                    </span>
                    <span className="tabular-nums">
                      {proj.sizeGb.toFixed(1)} GB
                    </span>
                  </div>
                </div>

                {/* Card Body */}
                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-headline-sm text-on-surface truncate">
                        {proj.title}
                      </h3>
                      <span className="font-label-code-sm text-[10px] text-on-surface-variant shrink-0">
                        {proj.updatedAt}
                      </span>
                    </div>
                    <div className="font-label-code-sm text-[11px] text-on-surface-variant mt-1 truncate">
                      {proj.guid} • {proj.bpm} BPM • {proj.duration}
                    </div>
                  </div>

                  {/* Auto-Archive Warning OR Archived Metadata */}
                  {lowArchiveDays && (
                    <div className="p-2.5 rounded-lg bg-error-container/25 border border-error/30 flex items-center justify-between gap-2">
                      <span className="font-label-code-sm text-[10.5px] text-error">
                        Auto-Archive in {proj.autoArchiveDaysRemaining}d
                      </span>
                      <button
                        type="button"
                        onClick={() => keepProjectActive(proj.id)}
                        className="px-2 py-1 rounded bg-surface-container-high hover:bg-surface-container-highest text-tertiary font-label-code-sm text-[10px] font-semibold cursor-pointer"
                      >
                        Keep Active
                      </button>
                    </div>
                  )}

                  {isArchived && (
                    <div className="p-2.5 rounded-lg bg-secondary/10 border border-secondary/30 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-label-code-sm text-[10px] text-secondary font-semibold truncate">
                          {proj.coldVaultTier || 'Obsidian Glacier S3-Deep'}
                        </div>
                        <div className="font-body-sm text-[11px] text-on-surface-variant truncate">
                          {proj.archiveReason}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setRestoreTarget(proj)}
                        className="px-2.5 py-1 rounded-lg bg-tertiary text-on-tertiary font-label-code-sm text-[10.5px] font-bold shrink-0 cursor-pointer"
                      >
                        Restore
                      </button>
                    </div>
                  )}

                  {/* Footer Actions */}
                  <div className="flex items-center justify-between pt-2 border-t border-outline-variant/15 gap-2">
                    {!isArchived ? (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveProjectId(proj.id);
                            setScreen('copilot');
                          }}
                          className="flex-1 py-1.5 px-3 rounded-lg bg-primary/15 hover:bg-primary/25 text-primary text-[12px] font-medium cursor-pointer transition-colors"
                        >
                          Open Studio
                        </button>
                        <button
                          type="button"
                          onClick={() => setArchiveTarget(proj)}
                          className="py-1.5 px-3 rounded-lg bg-surface-container hover:bg-surface-container-high text-on-surface-variant hover:text-on-surface text-[12px] cursor-pointer"
                        >
                          Archive
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => setRestoreTarget(proj)}
                          className="flex-1 py-1.5 px-3 rounded-lg bg-tertiary/15 hover:bg-tertiary/25 text-tertiary text-[12px] font-medium cursor-pointer"
                        >
                          Restore to Active NVMe
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setDeleteTarget(proj);
                            setDeleteConfirmText('');
                          }}
                          className="py-1.5 px-3 rounded-lg bg-error-container/25 hover:bg-error-container/40 text-error text-[12px] cursor-pointer"
                        >
                          Purge
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        /* List Table View */
        <div className="rounded-2xl bg-surface-container-low border border-outline-variant/25 overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-outline-variant/20 font-label-caps text-[10px] text-on-surface-variant bg-surface-container">
                <th className="p-3.5 w-10">Sel</th>
                <th className="p-3.5">Production</th>
                <th className="p-3.5">Format</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5">Size</th>
                <th className="p-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/15 text-[13px]">
              {filtered.map((proj) => (
                <tr key={proj.id} className="hover:bg-surface-container/60">
                  <td className="p-3.5">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(proj.id)}
                      onChange={() => toggleSelect(proj.id)}
                      className="accent-primary"
                    />
                  </td>
                  <td className="p-3.5">
                    <div className="font-semibold text-on-surface">{proj.title}</div>
                    <div className="font-label-code-sm text-[11px] text-on-surface-variant">
                      {proj.guid} • {proj.audioTrack}
                    </div>
                  </td>
                  <td className="p-3.5 font-label-code-sm text-[11.5px]">
                    {proj.formatTag} ({proj.aspectRatio})
                  </td>
                  <td className="p-3.5 font-label-code-sm text-[11.5px] text-primary">
                    {proj.status}
                  </td>
                  <td className="p-3.5 font-label-code-sm tabular-nums text-[12px]">
                    {proj.sizeGb.toFixed(1)} GB
                  </td>
                  <td className="p-3.5 text-right space-x-2 whitespace-nowrap">
                    {proj.status === 'Archived' ? (
                      <button
                        type="button"
                        onClick={() => setRestoreTarget(proj)}
                        className="px-3 py-1 rounded-lg bg-tertiary/15 text-tertiary text-[12px] font-medium cursor-pointer"
                      >
                        Restore
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setActiveProjectId(proj.id);
                          setScreen('copilot');
                        }}
                        className="px-3 py-1 rounded-lg bg-primary/15 text-primary text-[12px] font-medium cursor-pointer"
                      >
                        Open
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setDeleteTarget(proj);
                        setDeleteConfirmText('');
                      }}
                      className="px-3 py-1 rounded-lg bg-error-container/25 text-error text-[12px] cursor-pointer"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Batch Selection Footer Dock */}
      {selectedIds.length > 0 && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-40 px-5 py-3 rounded-2xl bg-surface-container-highest border border-primary/40 shadow-[0_16px_48px_rgba(0,0,0,0.8)] flex flex-wrap items-center gap-3">
          <span className="font-label-code-sm text-[12px] text-primary font-semibold">
            {selectedIds.length} Selected
          </span>
          <button
            type="button"
            onClick={() => {
              batchArchiveProjects(selectedIds);
              setSelectedIds([]);
            }}
            className="px-3 py-1.5 rounded-lg bg-secondary/20 hover:bg-secondary/30 text-secondary text-[12px] font-medium cursor-pointer"
          >
            Archive to Vault
          </button>
          <button
            type="button"
            onClick={() => {
              batchDeleteProjects(selectedIds);
              setSelectedIds([]);
            }}
            className="px-3 py-1.5 rounded-lg bg-error-container/40 hover:bg-error-container/60 text-error text-[12px] font-medium cursor-pointer"
          >
            Purge Selected
          </button>
          <button
            type="button"
            onClick={() => setSelectedIds([])}
            className="px-2.5 py-1.5 rounded-lg bg-surface-container text-on-surface-variant text-[12px] cursor-pointer"
          >
            Clear
          </button>
        </div>
      )}

      {/* Archive Modal */}
      {archiveTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-surface-container-lowest/85 backdrop-blur-md p-4">
          <div className="w-full max-w-md rounded-2xl bg-surface-container-low border border-secondary/40 shadow-2xl overflow-hidden">
            <div className="p-5 border-b border-outline-variant/20 flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-secondary/15 text-secondary flex items-center justify-center">
                <span className="material-symbols-outlined">archive</span>
              </div>
              <div>
                <h2 className="font-headline-sm text-on-surface">
                  Archive to Obsidian Cold Vault
                </h2>
                <p className="font-label-code-sm text-[11px] text-secondary">
                  {archiveTarget.guid} • {archiveTarget.sizeGb.toFixed(1)} GB Reclaimed
                </p>
              </div>
            </div>
            <div className="p-5 space-y-4">
              <p className="font-body-sm text-on-surface-variant">
                Moving <strong className="text-on-surface">{archiveTarget.title}</strong> to Obsidian Glacier S3-Deep frees local NVMe scratch while preserving lossless stems, ACEScct LUTs, and timeline keyframes.
              </p>
              <div className="space-y-1.5">
                <label className="font-label-caps text-[10px] text-on-surface-variant">
                  Archival Audit Note
                </label>
                <input
                  type="text"
                  value={archiveReason}
                  onChange={(e) => setArchiveReason(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-surface-container border border-outline-variant/30 text-[13px] text-on-surface focus:outline-none focus:border-secondary"
                />
              </div>
            </div>
            <div className="px-5 py-3.5 bg-surface-container border-t border-outline-variant/20 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setArchiveTarget(null)}
                className="px-4 py-2 rounded-lg bg-surface-container-high text-on-surface-variant text-[13px] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  archiveProject(archiveTarget.id, archiveReason);
                  setArchiveTarget(null);
                }}
                className="px-4 py-2 rounded-lg bg-secondary text-on-secondary font-semibold text-[13px] cursor-pointer"
              >
                Confirm Cold Archive
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Permanent Deletion Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-surface-container-lowest/85 backdrop-blur-md p-4">
          <div className="w-full max-w-md rounded-2xl bg-surface-container-low border border-error/45 shadow-2xl overflow-hidden">
            <div className="p-5 border-b border-outline-variant/20 flex items-center gap-3 bg-error-container/15">
              <div className="w-10 h-10 rounded-xl bg-error-container text-error flex items-center justify-center">
                <span className="material-symbols-outlined">delete_forever</span>
              </div>
              <div>
                <h2 className="font-headline-sm text-error">
                  Permanent Project Purge
                </h2>
                <p className="font-label-code-sm text-[11px] text-on-surface-variant">
                  Irreversible NVMe & Vault Erasure
                </p>
              </div>
            </div>
            <div className="p-5 space-y-4">
              <p className="font-body-sm text-on-surface-variant">
                This permanently destroys{' '}
                <strong className="text-on-surface">{deleteTarget.title}</strong> (
                {deleteTarget.sizeGb.toFixed(1)} GB), including generated renders, stems, and timeline history.
              </p>
              <div className="space-y-1.5">
                <label className="font-label-caps text-[10px] text-error">
                  Type DELETE to unlock purge
                </label>
                <input
                  type="text"
                  value={deleteConfirmText}
                  onChange={(e) => setDeleteConfirmText(e.target.value)}
                  placeholder="DELETE"
                  className="w-full px-3 py-2 rounded-lg bg-surface-container border border-error/40 font-label-code-sm text-[13px] text-on-surface focus:outline-none focus:border-error"
                />
              </div>
            </div>
            <div className="px-5 py-3.5 bg-surface-container border-t border-outline-variant/20 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-lg bg-surface-container-high text-on-surface-variant text-[13px] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleteConfirmText.trim() !== 'DELETE'}
                onClick={() => {
                  deleteProjectPermanently(deleteTarget.id);
                  setDeleteTarget(null);
                }}
                className="px-4 py-2 rounded-lg bg-error text-on-error font-semibold text-[13px] disabled:opacity-40 cursor-pointer"
              >
                Purge Permanently
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Restore Modal */}
      {restoreTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-surface-container-lowest/85 backdrop-blur-md p-4">
          <div className="w-full max-w-md rounded-2xl bg-surface-container-low border border-tertiary/45 shadow-2xl overflow-hidden">
            <div className="p-5 border-b border-outline-variant/20 flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-tertiary/15 text-tertiary flex items-center justify-center">
                <span className="material-symbols-outlined">unarchive</span>
              </div>
              <div>
                <h2 className="font-headline-sm text-on-surface">
                  Restore from Obsidian Vault
                </h2>
                <p className="font-label-code-sm text-[11px] text-tertiary">
                  SHA-256 Checksum Verified • {restoreTarget.sizeGb.toFixed(1)} GB
                </p>
              </div>
            </div>
            <div className="p-5 space-y-3">
              <p className="font-body-sm text-on-surface-variant">
                Rehydrate <strong className="text-on-surface">{restoreTarget.title}</strong> onto active local NVMe scratch (<span className="text-tertiary font-mono">1.8 TB free</span>) and reset its 30-day inactivity counter.
              </p>
              <div className="p-3 rounded-lg bg-surface-container font-label-code-sm text-[11px] space-y-1">
                <div className="flex justify-between">
                  <span className="text-on-surface-variant">Source Tier:</span>
                  <span className="text-secondary">{restoreTarget.coldVaultTier || 'Glacier S3'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-on-surface-variant">Master Audio:</span>
                  <span className="text-primary">{restoreTarget.audioTrack}</span>
                </div>
              </div>
            </div>
            <div className="px-5 py-3.5 bg-surface-container border-t border-outline-variant/20 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRestoreTarget(null)}
                className="px-4 py-2 rounded-lg bg-surface-container-high text-on-surface-variant text-[13px] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  restoreProject(restoreTarget.id);
                  setRestoreTarget(null);
                  setFilterTab('All');
                }}
                className="px-4 py-2 rounded-lg bg-tertiary text-on-tertiary font-semibold text-[13px] cursor-pointer"
              >
                Restore to Active Studio
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
