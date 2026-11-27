import { StudioImage } from '../StudioImage';
import { CARD_VARIANT_STYLES } from '../../styles/variants';
import type { StudioProject } from '../../types/studio';
import { cn } from '../../utils/cn';

export interface ProjectCardLabels {
  renameAction: string;
  duplicateAction: string;
  archiveAction: string;
  restoreAction: string;
  deleteAction: string;
}

export interface ProjectCardProps {
  project: StudioProject;
  selected: boolean;
  menuOpen: boolean;
  labels: ProjectCardLabels;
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
          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={selected}
              onChange={() => onToggleSelect(project.id)}
              className="w-4 h-4 accent-primary rounded cursor-pointer"
              aria-label={`Select ${project.title}`}
            />
            <span
              className={cn(
                'px-2 py-0.5 rounded font-label-code-sm text-[10px] font-semibold backdrop-blur-md border',
                isArchived
                  ? 'bg-secondary-container/70 text-secondary border-secondary/40'
                  : project.status === 'Rendering'
                    ? 'bg-primary/20 text-primary border-primary/40'
                    : project.status === 'Completed'
                      ? 'bg-tertiary/20 text-tertiary border-tertiary/40'
                      : 'bg-surface-container-lowest/80 text-on-surface border-outline-variant/30'
              )}
            >
              {project.status.toUpperCase()}
            </span>
          </div>

          <div className="relative">
            <button
              type="button"
              onClick={() => onToggleMenu(project.id)}
              className="p-1.5 rounded-lg bg-surface-container-lowest/85 hover:bg-surface-container-high text-on-surface backdrop-blur-md cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
              aria-label={`Actions for ${project.title}`}
              aria-expanded={menuOpen}
            >
              <span className="material-symbols-outlined text-[18px]">more_vert</span>
            </button>

            {menuOpen && (
              <div
                role="menu"
                className="absolute right-0 mt-1.5 w-52 rounded-xl bg-surface-container-high border border-outline-variant/40 shadow-2xl p-1.5 z-30 space-y-0.5 text-[12.5px]"
              >
                {!isArchived ? (
                  <>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => onOpenCopilot(project.id)}
                      className="w-full text-left px-3 py-1.5 rounded-lg hover:bg-surface-container text-on-surface flex items-center gap-2 cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[16px] text-primary">
                        auto_awesome
                      </span>
                      <span>Open AI Copilot</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => onOpenTimeline(project.id)}
                      className="w-full text-left px-3 py-1.5 rounded-lg hover:bg-surface-container text-on-surface flex items-center gap-2 cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[16px] text-tertiary">
                        view_timeline
                      </span>
                      <span>Open Timeline</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => onRename(project)}
                      className="w-full text-left px-3 py-1.5 rounded-lg hover:bg-surface-container text-on-surface flex items-center gap-2 cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[16px] text-primary">
                        edit
                      </span>
                      <span>{labels.renameAction}</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => onDuplicate(project.id)}
                      className="w-full text-left px-3 py-1.5 rounded-lg hover:bg-surface-container text-on-surface flex items-center gap-2 cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[16px]">
                        content_copy
                      </span>
                      <span>{labels.duplicateAction}</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => onKeepActive(project.id)}
                      className="w-full text-left px-3 py-1.5 rounded-lg hover:bg-surface-container text-tertiary flex items-center gap-2 cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[16px]">update</span>
                      <span>Keep Active (+30d)</span>
                    </button>
                    <div className="border-t border-outline-variant/20 my-1" />
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => onArchive(project)}
                      className="w-full text-left px-3 py-1.5 rounded-lg hover:bg-surface-container text-secondary flex items-center gap-2 cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[16px]">archive</span>
                      <span>{labels.archiveAction}</span>
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => onRestore(project)}
                    className="w-full text-left px-3 py-1.5 rounded-lg hover:bg-surface-container text-tertiary flex items-center gap-2 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[16px]">unarchive</span>
                    <span>{labels.restoreAction}</span>
                  </button>
                )}

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => onDelete(project)}
                  className="w-full text-left px-3 py-1.5 rounded-lg hover:bg-error-container/30 text-error flex items-center gap-2 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[16px]">
                    delete_forever
                  </span>
                  <span>{labels.deleteAction}</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Bottom Thumbnail Specs */}
        <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between font-label-code-sm text-[10.5px] text-on-surface">
          <span>
            {project.aspectRatio} • {project.formatTag}
          </span>
          <span className="tabular-nums">{project.sizeGb.toFixed(1)} GB</span>
        </div>
      </div>

      {/* Card Body */}
      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
        <div>
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-headline-sm text-on-surface truncate">
              {project.title}
            </h3>
            <span className="font-label-code-sm text-[10px] text-on-surface-variant shrink-0">
              {project.updatedAt}
            </span>
          </div>
          <div className="font-label-code-sm text-[11px] text-on-surface-variant mt-1 truncate">
            {project.guid} • {project.bpm} BPM • {project.duration}
          </div>
        </div>

        {lowArchiveDays && (
          <div className="p-2.5 rounded-lg bg-error-container/25 border border-error/30 flex items-center justify-between gap-2">
            <span className="font-label-code-sm text-[10.5px] text-error">
              Auto-Archive in {project.autoArchiveDaysRemaining}d
            </span>
            <button
              type="button"
              onClick={() => onKeepActive(project.id)}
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
              Restore
            </button>
          </div>
        )}

        <div className="flex items-center justify-between pt-2 border-t border-outline-variant/15 gap-2">
          {!isArchived ? (
            <>
              <button
                type="button"
                onClick={() => onOpenCopilot(project.id)}
                className="flex-1 py-1.5 px-3 rounded-lg bg-primary/15 hover:bg-primary/25 text-primary text-[12px] font-medium cursor-pointer transition-colors"
              >
                Open Studio
              </button>
              <button
                type="button"
                onClick={() => onArchive(project)}
                className="py-1.5 px-3 rounded-lg bg-surface-container hover:bg-surface-container-high text-on-surface-variant hover:text-on-surface text-[12px] cursor-pointer"
              >
                Archive
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => onRestore(project)}
                className="flex-1 py-1.5 px-3 rounded-lg bg-tertiary/15 hover:bg-tertiary/25 text-tertiary text-[12px] font-medium cursor-pointer"
              >
                Restore to Active NVMe
              </button>
              <button
                type="button"
                onClick={() => onDelete(project)}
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
}
