import { EmptyState } from '../../components/feedback/EmptyState';
import { LoadingState } from '../../components/feedback/LoadingState';
import { en } from '../../i18n/en';
import type { ProjectStatus, StudioProject, SupportedLanguage } from '../../types/studio';
import { formatDecimal, formatMessage } from '../../utils/format';

export interface ProjectListLabels {
  loadingLabel?: string;
  selectProjectAria?: string;
  headers?: {
    sel: string;
    project: string;
    format: string;
    status: string;
    size: string;
    actions: string;
  };
  statusLabels?: Record<ProjectStatus, string>;
  openBtn?: string;
  restoreBtn?: string;
  renameBtn?: string;
  deleteBtn?: string;
}

export interface ProjectListProps {
  projects: StudioProject[];
  selectedIds: string[];
  loading?: boolean;
  emptyTitle: string;
  emptyBody: string;
  resetLabel: string;
  locale?: SupportedLanguage;
  labels?: ProjectListLabels;
  onResetFilters: () => void;
  onToggleSelect: (id: string) => void;
  onOpenCopilot: (id: string) => void;
  onRename: (project: StudioProject) => void;
  onRestore: (project: StudioProject) => void;
  onDelete: (project: StudioProject) => void;
}

export function ProjectList({
  projects,
  selectedIds,
  loading = false,
  emptyTitle,
  emptyBody,
  resetLabel,
  locale = 'en',
  labels,
  onResetFilters,
  onToggleSelect,
  onOpenCopilot,
  onRename,
  onRestore,
  onDelete,
}: ProjectListProps) {
  if (loading) {
    return (
      <LoadingState
        variant="skeleton"
        rows={4}
        label={labels?.loadingLabel || en.library.loadingListLabel}
      />
    );
  }

  if (projects.length === 0) {
    return (
      <EmptyState
        icon="folder_off"
        title={emptyTitle}
        description={emptyBody}
        actionLabel={resetLabel}
        onAction={onResetFilters}
      />
    );
  }

  const headers = labels?.headers || {
    sel: en.library.tableHeaders.sel,
    project: en.library.tableHeaders.project,
    format: en.library.tableHeaders.format,
    status: en.library.tableHeaders.status,
    size: en.library.tableHeaders.size,
    actions: en.library.tableHeaders.actions,
  };
  const statusLabels = labels?.statusLabels || en.common.statusLabels;

  return (
    <div className="rounded-2xl bg-surface-container-low border border-outline-variant/25 overflow-x-auto">
      <table className="w-full text-left border-collapse">
        <thead>
          <tr className="border-b border-outline-variant/20 font-label-caps text-[10px] text-on-surface-variant bg-surface-container">
            <th className="p-3.5 w-10">{headers.sel}</th>
            <th className="p-3.5">{headers.project}</th>
            <th className="p-3.5">{headers.format}</th>
            <th className="p-3.5">{headers.status}</th>
            <th className="p-3.5">{headers.size}</th>
            <th className="p-3.5 text-right">{headers.actions}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-outline-variant/15 text-[13px]">
          {projects.map((proj) => (
            <tr key={proj.id} className="hover:bg-surface-container/60">
              <td className="p-3.5">
                <input
                  type="checkbox"
                  checked={selectedIds.includes(proj.id)}
                  onChange={() => onToggleSelect(proj.id)}
                  aria-label={formatMessage(
                    labels?.selectProjectAria || en.library.selectProjectAria,
                    { title: proj.title }
                  )}
                  className="accent-primary cursor-pointer"
                />
              </td>
              <td className="p-3.5 min-w-[200px]">
                <div className="font-semibold text-on-surface truncate max-w-xs">{proj.title}</div>
                <div className="font-label-code-sm text-[11px] text-on-surface-variant truncate max-w-xs">
                  {proj.guid} • {proj.audioTrack}
                </div>
              </td>
              <td className="p-3.5 font-label-code-sm text-[11.5px] whitespace-nowrap">
                {proj.formatTag} ({proj.aspectRatio})
              </td>
              <td className="p-3.5 font-label-code-sm text-[11.5px] text-primary whitespace-nowrap">
                {statusLabels[proj.status] || proj.status}
              </td>
              <td className="p-3.5 font-label-code-sm tabular-nums text-[12px] whitespace-nowrap">
                {formatDecimal(proj.sizeGb, locale, 1)} GB
              </td>
              <td className="p-3.5 text-right space-x-2 whitespace-nowrap">
                {proj.status === 'Archived' ? (
                  <button
                    type="button"
                    onClick={() => onRestore(proj)}
                    className="px-3 py-1 rounded-lg bg-tertiary/15 text-tertiary text-[12px] font-medium cursor-pointer"
                  >
                    {labels?.restoreBtn || en.common.restore}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onOpenCopilot(proj.id)}
                    className="px-3 py-1 rounded-lg bg-primary/15 text-primary text-[12px] font-medium cursor-pointer"
                  >
                    {labels?.openBtn || en.library.openBtn}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onRename(proj)}
                  className="px-3 py-1 rounded-lg bg-surface-container-high text-on-surface text-[12px] cursor-pointer"
                >
                  {labels?.renameBtn || en.common.rename}
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(proj)}
                  className="px-3 py-1 rounded-lg bg-error-container/25 text-error text-[12px] cursor-pointer"
                >
                  {labels?.deleteBtn || en.common.delete}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
