import { useEffect, useRef, useState } from 'react';
import { Button } from '../../components/buttons/Button';
import { ConfirmDialog } from '../../components/dialogs/ConfirmDialog';
import { PageHeader } from '../../components/layout/PageHeader';
import { useKeyboardShortcut } from '../../hooks/useKeyboardShortcut';
import { useStudio } from '../../hooks/useStudio';
import { formatMessage } from '../../i18n/translations';
import { validateRenameTitle } from '../../schemas/project.schema';
import type { StudioProject } from '../../types/studio';
import { formatDecimal, formatNumber } from '../../utils/format';
import { ProjectGrid } from './ProjectGrid';
import { ProjectList } from './ProjectList';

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
    loadingBootstrap,
    setActiveProjectId,
    setScreen,
    renameProject,
    duplicateProject,
    archiveProject,
    restoreProject,
    deleteProjectPermanently,
    keepProjectActive,
    batchArchiveProjects,
    batchDeleteProjects,
    pushToast,
    language,
    t,
  } = useStudio();

  const [search, setSearch] = useState('');
  const [filterTab, setFilterTab] = useState<FilterTab>('All');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [sortBy, setSortBy] = useState<SortKey>('recent');
  const [sortMenuOpen, setSortMenuOpen] = useState(false);
  const [openCardMenuId, setOpenCardMenuId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Modal targets
  const [renameTarget, setRenameTarget] = useState<StudioProject | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [renameError, setRenameError] = useState<string | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<StudioProject | null>(null);
  const [archiveReason, setArchiveReason] = useState(t.library.archiveAuditNoteDefault);
  const [deleteTarget, setDeleteTarget] = useState<StudioProject | null>(null);
  const [restoreTarget, setRestoreTarget] = useState<StudioProject | null>(null);
  const [batchDeleteOpen, setBatchDeleteOpen] = useState(false);

  useEffect(() => {
    setArchiveReason(t.library.archiveAuditNoteDefault);
  }, [t.library.archiveAuditNoteDefault]);

  useEffect(() => {
    setSelectedIds((prev) => prev.filter((id) => projects.some((p) => p.id === id)));
  }, [projects]);

  const sortContainerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!sortMenuOpen && !openCardMenuId) return;
    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (sortMenuOpen && sortContainerRef.current && !sortContainerRef.current.contains(target)) {
        setSortMenuOpen(false);
      }
      if (openCardMenuId && !(target as HTMLElement)?.closest?.('[data-card-menu-root]')) {
        setOpenCardMenuId(null);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSortMenuOpen(false);
        setOpenCardMenuId(null);
      }
    };
    document.addEventListener('mousedown', onMouseDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [sortMenuOpen, openCardMenuId]);

  useKeyboardShortcut({
    key: '/',
    ignoreInputs: true,
    onTrigger: (e) => {
      e.preventDefault();
      searchInputRef.current?.focus();
    },
  });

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
        return (
          p.formatTag === '4K HDR' ||
          p.formatTag === 'Dolby Vision' ||
          p.formatTag === 'Anamorphic'
        );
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

  const resetFilters = () => {
    setSearch('');
    setFilterTab('All');
  };

  const tabs: { id: FilterTab; label: string; count?: number }[] = [
    { id: 'All', label: t.library.filters.all, count: projects.length },
    {
      id: 'In Production',
      label: t.library.filters.active,
      count: projects.filter((p) => p.status === 'Active' || p.status === 'Rendering').length,
    },
    {
      id: 'Completed Masters',
      label: t.library.filters.completed,
      count: projects.filter((p) => p.status === 'Completed').length,
    },
    { id: 'Archived', label: t.library.filters.archived, count: archivedProjects.length },
    { id: '4K HDR', label: t.library.filters.hdr4k },
    { id: 'Social Formats', label: t.library.filters.social },
  ];

  const runSafely = async (action: () => Promise<unknown>) => {
    try {
      await action();
    } catch (err) {
      pushToast(
        err instanceof Error ? err.message : t.feedback.retryLabel,
        t.feedback.retryLabel,
        'error'
      );
    }
  };

  const handleConfirmRename = async () => {
    if (!renameTarget) return;
    const validation = validateRenameTitle(renameValue, t.validation);
    if (!validation.valid || !validation.data) {
      setRenameError(validation.errors.title || t.validation.titleLength);
      return;
    }
    setRenameError(null);
    try {
      await renameProject(renameTarget.id, validation.data);
      setRenameTarget(null);
    } catch (err) {
      setRenameError(err instanceof Error ? err.message : t.feedback.retryLabel);
    }
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-[1440px] mx-auto space-y-6 pb-24">
      <PageHeader
        eyebrow={t.library.eyebrow}
        title={t.library.title}
        actions={
          <>
            <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-surface-container-low border border-outline-variant/30 focus-within:border-primary w-full sm:w-64">
              <span className="material-symbols-outlined text-[18px] text-on-surface-variant shrink-0">
                search
              </span>
              <input
                ref={searchInputRef}
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t.library.searchPlaceholder}
                aria-label={t.library.searchPlaceholder}
                className="w-full bg-transparent text-[13px] text-on-surface focus:outline-none min-w-0"
              />
              <kbd className="px-1.5 py-0.5 rounded bg-surface-container-high font-label-code-sm text-[10px] text-on-surface-variant shrink-0">
                /
              </kbd>
            </div>

            <div ref={sortContainerRef} className="relative">
              <Button
                variant="outline"
                size="md"
                leftIcon="sort"
                onClick={() => setSortMenuOpen((o) => !o)}
              >
                {t.library.sort}
              </Button>
              {sortMenuOpen && (
                <div className="absolute right-0 mt-2 w-52 rounded-xl bg-surface-container-high border border-outline-variant/35 shadow-xl p-1.5 z-40">
                  {[
                    { id: 'recent' as SortKey, label: t.library.sortNewest },
                    { id: 'name' as SortKey, label: t.library.sortTitle },
                    { id: 'size' as SortKey, label: t.library.sortSize },
                    { id: 'bpm' as SortKey, label: t.library.sortBpm },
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

            <div className="flex items-center p-0.5 rounded-xl bg-surface-container-low border border-outline-variant/25">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`p-1.5 rounded-lg cursor-pointer ${
                  viewMode === 'grid'
                    ? 'bg-surface-container-high text-primary'
                    : 'text-on-surface-variant'
                }`}
                aria-label={t.library.gridModeLabel}
                aria-pressed={viewMode === 'grid'}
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
                aria-label={t.library.listModeLabel}
                aria-pressed={viewMode === 'list'}
              >
                <span className="material-symbols-outlined text-[18px]">view_list</span>
              </button>
            </div>

            <Button
              variant="primary"
              size="md"
              leftIcon="add"
              onClick={() => setScreen('new-project')}
            >
              {t.library.newProject}
            </Button>
          </>
        }
      />

      {/* Filter Tabs */}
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
              <span>{tab.label}</span>
              {tab.count !== undefined && (
                <span className="px-1.5 py-0.5 rounded bg-surface-container-highest font-label-code-sm text-[10px] tabular-nums">
                  {formatNumber(tab.count, language)}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Cold Vault Banner */}
      {archivedProjects.length > 0 && (filterTab === 'All' || filterTab === 'Archived') && (
        <div className="p-4 rounded-xl bg-gradient-to-r from-surface-container-low via-surface-container to-surface-container-low border border-secondary/35 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-secondary/15 border border-secondary/40 flex items-center justify-center text-secondary shrink-0">
              <span className="material-symbols-outlined text-[22px]">inventory_2</span>
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-headline-sm text-on-surface">
                  {t.library.vaultBannerTitle}
                </span>
                <span className="px-2 py-0.5 rounded bg-secondary/15 text-secondary font-label-code-sm text-[10px]">
                  {t.library.vaultEncryptedBadge}
                </span>
              </div>
              <p className="font-body-sm text-on-surface-variant mt-0.5">
                {formatMessage(t.library.vaultBannerBody, {
                  count: formatNumber(archivedProjects.length, language),
                  size: formatDecimal(archivedTotalGb, language, 1),
                })}
              </p>
            </div>
          </div>

          <Button
            variant="softSecondary"
            size="md"
            onClick={() => setFilterTab(filterTab === 'Archived' ? 'All' : 'Archived')}
          >
            {filterTab === 'Archived'
              ? t.library.showAllProductions
              : formatMessage(t.library.inspectVaultCount, {
                  count: formatNumber(archivedProjects.length, language),
                })}
          </Button>
        </div>
      )}

      {viewMode === 'grid' ? (
        <ProjectGrid
          projects={filtered}
          selectedIds={selectedIds}
          openMenuId={openCardMenuId}
          loading={loadingBootstrap}
          loadingLabel={t.library.loadingProjectsLabel}
          emptyTitle={t.library.emptyTitle}
          emptyBody={t.library.emptyBody}
          resetLabel={t.library.resetFilters}
          locale={language}
          cardLabels={{
            renameAction: t.library.renameAction,
            duplicateAction: t.library.duplicateAction,
            archiveAction: t.library.archiveAction,
            restoreAction: t.library.restoreAction,
            deleteAction: t.library.deleteAction,
            openCopilotAction: t.library.openCopilotAction,
            openTimelineAction: t.library.openTimelineAction,
            keepActive: t.library.keepActive,
            keepActive30d: t.library.keepActive30d,
            autoArchiveIn: t.library.autoArchiveIn,
            openStudioAction: t.library.openStudioAction,
            restoreNvmeAction: t.library.restoreNvmeAction,
            purgeAction: t.library.purgeAction,
            selectProjectAria: t.library.selectProjectAria,
            moreActionsAria: t.library.moreActionsAria,
            songLangShort: t.library.songLangShort,
            subLangShort: t.library.subLangShort,
            statusLabels: t.common.statusLabels,
          }}
          onResetFilters={resetFilters}
          onToggleSelect={toggleSelect}
          onToggleMenu={(id) =>
            setOpenCardMenuId((prev) => (prev === id ? null : id))
          }
          onOpenCopilot={(id) => {
            setActiveProjectId(id);
            setScreen('copilot');
          }}
          onOpenTimeline={(id) => {
            setActiveProjectId(id);
            setScreen('timeline');
          }}
          onRename={(proj) => {
            setRenameTarget(proj);
            setRenameValue(proj.title);
            setRenameError(null);
            setOpenCardMenuId(null);
          }}
          onDuplicate={(id) => {
            void runSafely(() => duplicateProject(id));
            setOpenCardMenuId(null);
          }}
          onKeepActive={(id) => {
            void runSafely(() => keepProjectActive(id));
            setOpenCardMenuId(null);
          }}
          onArchive={(proj) => {
            setArchiveTarget(proj);
            setOpenCardMenuId(null);
          }}
          onRestore={(proj) => {
            setRestoreTarget(proj);
            setOpenCardMenuId(null);
          }}
          onDelete={(proj) => {
            setDeleteTarget(proj);
            setOpenCardMenuId(null);
          }}
        />
      ) : (
        <ProjectList
          projects={filtered}
          selectedIds={selectedIds}
          loading={loadingBootstrap}
          emptyTitle={t.library.emptyTitle}
          emptyBody={t.library.emptyBody}
          resetLabel={t.library.resetFilters}
          locale={language}
          labels={{
            loadingLabel: t.library.loadingListLabel,
            selectProjectAria: t.library.selectProjectAria,
            headers: {
              sel: t.library.tableHeaders.sel,
              project: t.library.tableHeaders.project,
              format: t.library.tableHeaders.format,
              status: t.library.tableHeaders.status,
              size: t.library.tableHeaders.size,
              actions: t.library.tableHeaders.actions,
            },
            statusLabels: t.common.statusLabels,
            openBtn: t.library.openBtn,
            restoreBtn: t.common.restore,
            renameBtn: t.common.rename,
            deleteBtn: t.common.delete,
          }}
          onResetFilters={resetFilters}
          onToggleSelect={toggleSelect}
          onOpenCopilot={(id) => {
            setActiveProjectId(id);
            setScreen('copilot');
          }}
          onRename={(proj) => {
            setRenameTarget(proj);
            setRenameValue(proj.title);
            setRenameError(null);
          }}
          onRestore={(proj) => setRestoreTarget(proj)}
          onDelete={(proj) => setDeleteTarget(proj)}
        />
      )}

      {/* Batch Dock */}
      {selectedIds.length > 0 && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-40 px-5 py-3 rounded-2xl bg-surface-container-highest border border-primary/40 shadow-[0_16px_48px_rgba(0,0,0,0.8)] flex flex-wrap items-center gap-3">
          <span className="font-label-code-sm text-[12px] text-primary font-semibold">
            {formatMessage(t.library.cardSelectedCount, {
              count: formatNumber(selectedIds.length, language),
            })}
          </span>
          <Button
            variant="softSecondary"
            size="sm"
            onClick={() => {
              const ids = [...selectedIds];
              void runSafely(() => batchArchiveProjects(ids));
              setSelectedIds([]);
            }}
          >
            {t.library.batchArchive}
          </Button>
          <Button
            variant="softDanger"
            size="sm"
            onClick={() => setBatchDeleteOpen(true)}
          >
            {t.library.batchDelete}
          </Button>
          <Button variant="secondary" size="xs" onClick={() => setSelectedIds([])}>
            {t.library.clearSelection}
          </Button>
        </div>
      )}

      {/* Archive ConfirmDialog */}
      <ConfirmDialog
        open={archiveTarget !== null}
        title={t.library.confirmArchiveTitle}
        subtitle={
          archiveTarget
            ? formatMessage(t.library.confirmArchiveSubtitle, {
                guid: archiveTarget.guid,
                size: formatDecimal(archiveTarget.sizeGb, language, 1),
              })
            : undefined
        }
        description={
          archiveTarget &&
          formatMessage(t.library.confirmArchiveBody, {
            title: archiveTarget.title,
            guid: archiveTarget.guid,
          })
        }
        icon="archive"
        variant="secondary"
        confirmLabel={t.library.confirmArchiveBtn}
        cancelLabel={t.library.cancel}
        onCancel={() => setArchiveTarget(null)}
        onConfirm={() => {
          if (archiveTarget) {
            const id = archiveTarget.id;
            void runSafely(() => archiveProject(id, archiveReason));
          }
          setArchiveTarget(null);
        }}
      >
        <div className="space-y-1.5">
          <label
            htmlFor="archive-audit-note"
            className="block font-label-caps text-[10px] text-on-surface-variant"
          >
            {t.library.archiveAuditNoteLabel}
          </label>
          <input
            id="archive-audit-note"
            type="text"
            value={archiveReason}
            onChange={(e) => setArchiveReason(e.target.value)}
            className="w-full px-3 py-2 rounded-lg bg-surface-container border border-outline-variant/30 text-[13px] text-on-surface focus:outline-none focus:border-secondary"
          />
        </div>
      </ConfirmDialog>

      {/* Permanent Deletion ConfirmDialog */}
      <ConfirmDialog
        open={deleteTarget !== null}
        title={t.library.confirmDeleteTitle}
        subtitle={t.library.confirmDeleteSubtitle}
        description={
          deleteTarget &&
          formatMessage(t.library.confirmDeleteBody, {
            title: deleteTarget.title,
            size: formatDecimal(deleteTarget.sizeGb, language, 1),
            phrase: t.library.confirmDeletePhrase,
          })
        }
        icon="delete_forever"
        variant="danger"
        requireConfirmPhrase={t.library.confirmDeletePhrase}
        confirmPhraseLabel={t.library.confirmPhraseLabel}
        confirmLabel={t.library.confirmDeleteBtn}
        cancelLabel={t.library.cancel}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) {
            const id = deleteTarget.id;
            void runSafely(() => deleteProjectPermanently(id));
          }
          setDeleteTarget(null);
        }}
      />

      {/* Batch Permanent Deletion ConfirmDialog */}
      <ConfirmDialog
        open={batchDeleteOpen}
        title={t.library.confirmBatchDeleteTitle}
        subtitle={t.library.confirmDeleteSubtitle}
        description={formatMessage(t.library.confirmBatchDeleteBody, {
          count: formatNumber(selectedIds.length, language),
          phrase: t.library.confirmDeletePhrase,
        })}
        icon="delete_forever"
        variant="danger"
        requireConfirmPhrase={t.library.confirmDeletePhrase}
        confirmPhraseLabel={t.library.confirmPhraseLabel}
        confirmLabel={t.library.confirmDeleteBtn}
        cancelLabel={t.library.cancel}
        onCancel={() => setBatchDeleteOpen(false)}
        onConfirm={() => {
          const ids = [...selectedIds];
          setBatchDeleteOpen(false);
          setSelectedIds([]);
          void runSafely(() => batchDeleteProjects(ids));
        }}
      />

      {/* Restore ConfirmDialog */}
      <ConfirmDialog
        open={restoreTarget !== null}
        title={t.library.confirmRestoreTitle}
        subtitle={
          restoreTarget
            ? formatMessage(t.library.confirmRestoreSubtitle, {
                size: formatDecimal(restoreTarget.sizeGb, language, 1),
              })
            : undefined
        }
        description={
          restoreTarget &&
          formatMessage(t.library.confirmRestoreBody, {
            title: restoreTarget.title,
          })
        }
        icon="unarchive"
        variant="success"
        confirmLabel={t.library.confirmRestoreBtn}
        cancelLabel={t.library.cancel}
        onCancel={() => setRestoreTarget(null)}
        onConfirm={() => {
          if (restoreTarget) {
            const id = restoreTarget.id;
            void runSafely(() => restoreProject(id));
            setFilterTab('All');
          }
          setRestoreTarget(null);
        }}
      >
        {restoreTarget && (
          <div className="p-3 rounded-lg bg-surface-container font-label-code-sm text-[11px] space-y-1">
            <div className="flex justify-between gap-2">
              <span className="text-on-surface-variant">{t.library.restoreSourceTier}</span>
              <span className="text-secondary truncate">
                {restoreTarget.coldVaultTier || 'Glacier S3'}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-on-surface-variant">{t.library.restoreMasterAudio}</span>
              <span className="text-primary truncate">{restoreTarget.audioTrack}</span>
            </div>
          </div>
        )}
      </ConfirmDialog>

      {/* Rename ConfirmDialog */}
      <ConfirmDialog
        open={renameTarget !== null}
        title={t.library.renameTitle}
        subtitle={renameTarget?.guid}
        description={t.library.renameSubtitle}
        icon="edit"
        variant="primary"
        confirmLabel={t.library.saveRename}
        cancelLabel={t.library.cancel}
        onCancel={() => setRenameTarget(null)}
        onConfirm={() => void handleConfirmRename()}
      >
        <div className="space-y-1.5">
          <input
            type="text"
            value={renameValue}
            onChange={(e) => {
              setRenameValue(e.target.value);
              setRenameError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                void handleConfirmRename();
              }
            }}
            placeholder={t.library.renamePlaceholder}
            aria-label={t.library.renameTitle}
            autoFocus
            className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container border border-outline-variant/30 text-[13.5px] text-on-surface focus:outline-none focus:border-primary"
          />
          {renameError && (
            <p className="font-body-sm text-[11px] text-error">{renameError}</p>
          )}
        </div>
      </ConfirmDialog>
    </div>
  );
}
