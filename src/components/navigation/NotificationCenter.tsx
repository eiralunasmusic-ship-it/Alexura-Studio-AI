import { formatMessage } from '../../i18n/translations';
import type { Notification, ScreenId, SupportedLanguage } from '../../types/studio';
import { cn } from '../../utils/cn';
import { formatLocalizedTimestamp } from '../../utils/format';

export interface NotificationCenterProps {
  open: boolean;
  notifications: Notification[];
  unreadCount: number;
  titleLabel: string;
  unreadLabel: string;
  markAllReadLabel: string;
  emptyLabel: string;
  locale?: SupportedLanguage;
  dismissAriaTemplate?: string;
  categoryLabels?: Record<string, string>;
  onToggle: () => void;
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
  onDismiss: (id: string) => void;
  onNavigate?: (screen: ScreenId) => void;
}

export function NotificationCenter({
  open,
  notifications,
  unreadCount,
  titleLabel,
  unreadLabel,
  markAllReadLabel,
  emptyLabel,
  locale = 'en',
  dismissAriaTemplate = 'Dismiss {title}',
  onToggle,
  onMarkRead,
  onMarkAllRead,
  onDismiss,
  onNavigate,
}: NotificationCenterProps) {
  return (
    <div className="relative">
      <button
        type="button"
        onClick={onToggle}
        aria-label={titleLabel}
        aria-expanded={open}
        className="relative p-2 rounded-lg bg-surface-container hover:bg-surface-container-high border border-outline-variant/20 text-on-surface-variant hover:text-on-surface cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
      >
        <span className="material-symbols-outlined text-[19px]" aria-hidden="true">
          notifications
        </span>
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-secondary text-on-secondary font-label-code-sm text-[9px] font-bold flex items-center justify-center tabular-nums">
            {unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="region"
          aria-label={titleLabel}
          className="absolute right-0 mt-2 w-80 sm:w-96 rounded-xl bg-surface-container-high border border-outline-variant/35 shadow-[0_16px_40px_rgba(0,0,0,0.75)] p-3 z-50 space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-outline-variant/20">
            <span className="font-label-caps text-[10px] text-on-surface-variant truncate">
              {titleLabel} ({unreadCount} {unreadLabel})
            </span>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={onMarkAllRead}
                className="font-label-code-sm text-[10.5px] text-primary hover:underline cursor-pointer shrink-0"
              >
                {markAllReadLabel}
              </button>
            )}
          </div>

          {notifications.length === 0 ? (
            <div className="py-4 text-center text-[12px] text-on-surface-variant">
              {emptyLabel}
            </div>
          ) : (
            <div className="max-h-72 overflow-y-auto space-y-1.5 text-[12px]">
              {notifications.map((n) => (
                <div
                  key={n.id}
                  className={cn(
                    'p-2.5 rounded-lg border transition-colors flex items-start justify-between gap-2',
                    n.read
                      ? 'bg-surface-container/60 border-transparent opacity-75'
                      : 'bg-surface-container border-primary/25'
                  )}
                >
                  <button
                    type="button"
                    onClick={() => {
                      onMarkRead(n.id);
                      if (n.targetScreen && onNavigate) {
                        onNavigate(n.targetScreen);
                      }
                    }}
                    className="text-left flex-1 min-w-0 cursor-pointer"
                  >
                    <div
                      className={cn(
                        'font-medium truncate',
                        n.severity === 'error'
                          ? 'text-error'
                          : n.severity === 'warning'
                            ? 'text-secondary'
                            : n.severity === 'success'
                              ? 'text-tertiary'
                              : 'text-on-surface'
                      )}
                    >
                      {n.title}
                    </div>
                    <div className="text-on-surface-variant text-[11px] mt-0.5 break-words">
                      {n.message}
                    </div>
                    <div className="font-label-code-sm text-[9.5px] text-on-surface-variant/75 mt-1">
                      {formatLocalizedTimestamp(n.createdAt, locale)}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDismiss(n.id)}
                    className="p-1 rounded hover:bg-surface-container-highest text-on-surface-variant hover:text-on-surface cursor-pointer shrink-0"
                    aria-label={formatMessage(dismissAriaTemplate, { title: n.title })}
                  >
                    <span className="material-symbols-outlined text-[14px]">close</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
