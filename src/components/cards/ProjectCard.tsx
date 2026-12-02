import { StudioImage } from '../StudioImage';
import { en } from '../../i18n/en';
import { CARD_VARIANT_STYLES } from '../../styles/variants';
import type { ProjectStatus, StudioProject, SupportedLanguage } from '../../types/studio';
import { cn } from '../../utils/cn';
import { formatDecimal, formatLocalizedTimestamp, formatMessage } from '../../utils/format';

export interface ProjectCardLabels {
  renameAction: string;
  duplicateAction: string;
  archiveAction: string;
  restoreAction: string;
  deleteAction: string;
  openCopilotAction?: string;
  openTimelineAction?: string;
  keepActive?: string;
  keepActive30d?: string;
  autoArchiveIn?: string;
  openStudioAction?: string;
  restoreNvmeAction?: string;
  purgeAction?: string;
  selectProjectAria?: string;
  moreActionsAria?: string;
  songLangShort?: string;
  subLangShort?: string;
  statusLabels?: Record<ProjectStatus, string>;
}

export interface ProjectCardProps {
  project: StudioProject;
  selected: boolean;
  menuOpen: boolean;
  labels: ProjectCardLabels;
  locale?: SupportedLanguage;
  onToggleSelect: (id: string) => void;
  onToggleMenu: (id: string) => void;
  onOpenCopilot: (id: string) => void;
  onOpenTimeline: (id: string) => void;
  onRename: (project: StudioProject) => void;
  onDuplicate: (id: string) => void;
  onKeepActive: (id: string) => void;
  onArchive: (project: StudioProject) => void;
  onRestore: (project: StudioProject) => void;
  onDelete: (project: StudioProject) => void;
}

export function ProjectCard({
  project,
  selected,
  menuOpen,
  labels,
  locale = 'en',
  onToggleSelect,
  onToggleMenu,
  onOpenCopilot,
  onOpenTimeline,
  onRename,
  onDuplicate,
  onKeepActive,
  onArchive,
  onRestore,
  onDelete,
}: ProjectCardProps) {
  const isArchived = project.status === 'Archived';
  const lowArchiveDays =
    !isArchived &&
    project.autoArchiveDaysRemaining !== undefined &&
    project.autoArchiveDaysRemaining <= 7;

  const statusLabels = labels.statusLabels || en.common.statusLabels;
  const statusDisplay = statusLabels[project.status] || project.status;
  const autoArchiveText = formatMessage(
    labels.autoArchiveIn || en.library.autoArchiveIn,
    { days: project.autoArchiveDaysRemaining ?? 0 }
  );
  const selectAria = formatMessage(
    labels.selectProjectAria || en.library.selectProjectAria,
    { title: project.title }
  );
  const actionsAria = formatMessage(
    labels.moreActionsAria || en.library.moreActionsAria,
    { title: project.title }
  );
  const formattedUpdated = formatLocalizedTimestamp(
    project.updatedAt,
    locale,
    project.updatedAtIso
  );

  return (
    <article
      className={cn(
        'overflow-hidden transition-all flex flex-col relative',
        selected
          ? CARD_VARIANT_STYLES.selected
          : isArchived
            ? CARD_VARIANT_STYLES.muted
            : CARD_VARIANT_STYLES.interactive
      )}
    >
      {/* Thumbnail Header */}
      <div className="aspect-video relative overflow-hidden bg-surface-container-lowest">
        <StudioImage
          src={project.thumbnail}
          alt={project.title}
          className={cn(
            'w-full h-full object-cover',
            isArchived && 'grayscale-[45%] contrast-90'
          )}
          fallbackLabel={project.title}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-surface-container-lowest/90 via-transparent to-surface-container-lowest/45" />

        {/* Checkbox + Status */}
        <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <input
              type="checkbox"
              checked={selected}
              onChange={() => onToggleSelect(project.id)}
              className="w-4 h-4 accent-primary rounded cursor-pointer shrink-0"
              aria-label={selectAria}
            />
            <span
              className={cn(
                'px-2 py-0.5 rounded font-label-code-sm text-[10px] font-semibold backdrop-blur-md border truncate',
                isArchived
                  ? 'bg-secondary-container/70 text-secondary border-secondary/40'
                  : project.status === 'Rendering'
                    ? 'bg-primary/20 text-primary border-primary/40'
                    : project.status === 'Completed'
                      ? 'bg-tertiary/20 text-tertiary border-tertiary/40'
                      : 'bg-surface-container-lowest/80 text-on-surface border-outline-variant/30'
              )}
            >
              {statusDisplay}
            </span>
          </div>

          <div data-card-menu-root className="relative shrink-0">
            <button
              type="button"
              onClick={() => onToggleMenu(project.id)}
              className="p-1.5 rounded-lg bg-surface-container-lowest/85 hover:bg-surface-container-high text-on-surface backdrop-blur-md cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
              aria-label={actionsAria}
              aria-expanded={menuOpen}
            >
              <span className="material-symbols-outlined text-[18px]">more_vert</span>
            </button>

            {menuOpen && (
              <div
                role="menu"
                className="absolute right-0 mt-1.5 w-56 rounded-xl bg-surface-container-high border border-outline-variant/40 shadow-2xl p-1.5 z-30 space-y-0.5 text-[12.5px]"
              >
                {!isArchived ? (
                  <>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => onOpenCopilot(project.id)}
                      className="w-full text-left px-3 py-1.5 rounded-lg hover:bg-surface-container text-on-surface flex items-center gap-2 cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[16px] text-primary shrink-0">
                        auto_awesome
                      </span>
                      <span className="truncate">
                        {labels.openCopilotAction || en.library.openCopilotAction}
                      </span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => onOpenTimeline(project.id)}
                      className="w-full text-left px-3 py-1.5 rounded-lg hover:bg-surface-container text-on-surface flex items-center gap-2 cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[16px] text-tertiary shrink-0">
                        view_timeline
                      </span>
                      <span className="truncate">
                        {labels.openTimelineAction || en.library.openTimelineAction}
                      </span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => onRename(project)}
                      className="w-full text-left px-3 py-1.5 rounded-lg hover:bg-surface-container text-on-surface flex items-center gap-2 cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[16px] text-primary shrink-0">
                        edit
                      </span>
                      <span className="truncate">{labels.renameAction}</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => onDuplicate(project.id)}
                      className="w-full text-left px-3 py-1.5 rounded-lg hover:bg-surface-container text-on-surface flex items-center gap-2 cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[16px] shrink-0">
                        content_copy
                      </span>
                      <span className="truncate">{labels.duplicateAction}</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => onKeepActive(project.id)}
                      className="w-full text-left px-3 py-1.5 rounded-lg hover:bg-surface-container text-tertiary flex items-center gap-2 cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[16px] shrink-0">update</span>
                      <span className="truncate">
                        {labels.keepActive30d || en.library.keepActive30d}
                      </span>
                    </button>
                    <div className="border-t border-outline-variant/20 my-1" />
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => onArchive(project)}
                      className="w-full text-left px-3 py-1.5 rounded-lg hover:bg-surface-container text-secondary flex items-center gap-2 cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[16px] shrink-0">archive</span>
                      <span className="truncate">{labels.archiveAction}</span>
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => onRestore(project)}
                    className="w-full text-left px-3 py-1.5 rounded-lg hover:bg-surface-container text-tertiary flex items-center gap-2 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[16px] shrink-0">unarchive</span>
                    <span className="truncate">{labels.restoreAction}</span>
                  </button>
                )}

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => onDelete(project)}
                  className="w-full text-left px-3 py-1.5 rounded-lg hover:bg-error-container/30 text-error flex items-center gap-2 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[16px] shrink-0">
                    delete_forever
                  </span>
                  <span className="truncate">{labels.deleteAction}</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Bottom Thumbnail Specs */}
        <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between font-label-code-sm text-[10.5px] text-on-surface gap-2">
          <span className="truncate">
            {project.aspectRatio} • {project.formatTag}
          </span>
          <span className="tabular-nums shrink-0">
            {formatDecimal(project.sizeGb, locale, 1)} GB
          </span>
        </div>
      </div>

      {/* Card Body */}
      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-headline-sm text-on-surface truncate">
              {project.title}
            </h3>
            <span className="font-label-code-sm text-[10px] text-on-surface-variant shrink-0">
              {formattedUpdated}
            </span>
          </div>
          <div className="font-label-code-sm text-[11px] text-on-surface-variant mt-1 truncate">
            {project.guid} • {project.bpm} BPM • {project.duration}
          </div>
          <div className="flex flex-wrap items-center gap-1.5 mt-2 font-label-code-sm text-[10px] text-on-surface-variant">
            <span className="px-1.5 py-0.5 rounded bg-surface-container border border-outline-variant/20">
              {labels.songLangShort || en.library.songLangShort}: {project.song_language}
            </span>
            <span className="px-1.5 py-0.5 rounded bg-surface-container border border-outline-variant/20">
              {labels.subLangShort || en.library.subLangShort}: {project.output_subtitle_language}
            </span>
          </div>
        </div>

        {lowArchiveDays && (
          <div className="p-2.5 rounded-lg bg-error-container/25 border border-error/30 flex items-center justify-between gap-2">
            <span className="font-label-code-sm text-[10.5px] text-error truncate">
              {autoArchiveText}
            </span>
            <button
              type="button"
              onClick={() => onKeepActive(project.id)}
              className="px-2 py-1 rounded bg-surface-container-high hover:bg-surface-container-highest text-tertiary font-label-code-sm text-[10px] font-semibold cursor-pointer shrink-0"
            >
              {labels.keepActive || en.library.keepActive}
            </button>
          </div>
        )}

        {isArchived && (
          <div className="p-2.5 rounded-lg bg-secondary/10 border border-secondary/30 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="font-label-code-sm text-[10px] text-secondary font-semibold truncate">
                {project.coldVaultTier || 'Obsidian Glacier S3-Deep'}
              </div>
              <div className="font-body-sm text-[11px] text-on-surface-variant truncate">
                {project.archiveReason}
              </div>
            </div>
            <button
              type="button"
              onClick={() => onRestore(project)}
              className="px-2.5 py-1 rounded-lg bg-tertiary text-on-tertiary font-label-code-sm text-[10.5px] font-bold shrink-0 cursor-pointer"
            >
              {labels.restoreAction || en.common.restore}
            </button>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between pt-2 border-t border-outline-variant/15 gap-2">
          {!isArchived ? (
            <>
              <button
                type="button"
                onClick={() => onOpenCopilot(project.id)}
                className="flex-1 py-1.5 px-3 rounded-lg bg-primary/15 hover:bg-primary/25 text-primary text-[12px] font-medium cursor-pointer transition-colors truncate"
              >
                {labels.openStudioAction || en.library.openStudioAction}
              </button>
              <button
                type="button"
                onClick={() => onArchive(project)}
                className="py-1.5 px-3 rounded-lg bg-surface-container hover:bg-surface-container-high text-on-surface-variant hover:text-on-surface text-[12px] cursor-pointer shrink-0"
              >
                {labels.archiveAction}
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => onRestore(project)}
                className="flex-1 py-1.5 px-3 rounded-lg bg-tertiary/15 hover:bg-tertiary/25 text-tertiary text-[12px] font-medium cursor-pointer truncate"
              >
                {labels.restoreNvmeAction || en.library.restoreNvmeAction}
              </button>
              <button
                type="button"
                onClick={() => onDelete(project)}
                className="py-1.5 px-3 rounded-lg bg-error-container/25 hover:bg-error-container/40 text-error text-[12px] cursor-pointer shrink-0"
              >
                {labels.purgeAction || en.library.purgeAction}
              </button>
            </>
          )}
        </div>
      </div>
    </article>
  );
}
