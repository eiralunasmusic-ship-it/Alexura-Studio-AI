import { useStudio } from '../../context/StudioContext';
import { formatMessage } from '../../i18n/translations';
import { TONE_BORDER_TEXT_STYLES } from '../../styles/variants';
import type { StatusTone } from '../../types/components';
import type { ToastNotification } from '../../types/studio';
import { cn } from '../../utils/cn';

const TOAST_ICONS: Record<StatusTone, string> = {
  success: 'check_circle',
  warning: 'warning',
  error: 'error',
  info: 'notifications_active',
};

export interface ToastProps {
  toast: ToastNotification;
  dismissAriaTemplate?: string;
  onDismiss: (id: string) => void;
}

export function Toast({
  toast,
  dismissAriaTemplate = 'Dismiss {title}',
  onDismiss,
}: ToastProps) {
  return (
    <div
      role="status"
      className={cn(
        'pointer-events-auto flex items-start gap-3 px-4 py-3 rounded-lg bg-surface-container-high border shadow-[0_12px_32px_rgba(0,0,0,0.65)] backdrop-blur-md transition-all',
        TONE_BORDER_TEXT_STYLES[toast.tone]
      )}
    >
      <span className="material-symbols-outlined text-[20px] shrink-0 mt-0.5" aria-hidden="true">
        {TOAST_ICONS[toast.tone]}
      </span>
      <div className="flex-1 min-w-0">
        <p className="font-headline-sm text-[13px] text-on-surface leading-tight">
          {toast.title}
        </p>
        {toast.subtitle && (
          <p className="font-body-sm text-[11px] text-on-surface-variant mt-0.5 leading-snug">
            {toast.subtitle}
          </p>
        )}
      </div>
      <button
        type="button"
        onClick={() => onDismiss(toast.id)}
        className="text-on-surface-variant hover:text-on-surface transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 rounded"
        aria-label={formatMessage(dismissAriaTemplate, { title: toast.title })}
      >
        <span className="material-symbols-outlined text-[16px]">close</span>
      </button>
    </div>
  );
}

export function ToastContainer() {
  const { toasts, dismissToast, t } = useStudio();

  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-5 right-5 z-[100] flex flex-col gap-2 max-w-sm w-full pointer-events-none"
      aria-live="polite"
    >
      {toasts.map((toast) => (
        <Toast
          key={toast.id}
          toast={toast}
          dismissAriaTemplate={t.feedback.dismissToastAria}
          onDismiss={dismissToast}
        />
      ))}
    </div>
  );
}
