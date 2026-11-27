import { useStudio } from '../context/StudioContext';

export function ToastContainer() {
  const { toasts, dismissToast } = useStudio();

  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-5 right-5 z-[100] flex flex-col gap-2 max-w-sm w-full pointer-events-none"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const toneClasses =
          toast.tone === 'success'
            ? 'border-tertiary/50 text-tertiary'
            : toast.tone === 'warning'
              ? 'border-secondary/50 text-secondary'
              : toast.tone === 'error'
                ? 'border-error/50 text-error'
                : 'border-primary/40 text-primary';

        const iconName =
          toast.tone === 'success'
            ? 'check_circle'
            : toast.tone === 'warning'
              ? 'warning'
              : toast.tone === 'error'
                ? 'error'
                : 'notifications_active';

        return (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-start gap-3 px-4 py-3 rounded-lg bg-surface-container-high border shadow-[0_12px_32px_rgba(0,0,0,0.65)] backdrop-blur-md transition-all ${toneClasses}`}
          >
            <span className="material-symbols-outlined text-[20px] shrink-0 mt-0.5">
              {iconName}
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
              onClick={() => dismissToast(toast.id)}
              className="text-on-surface-variant hover:text-on-surface transition-colors cursor-pointer shrink-0"
              aria-label="Dismiss notification"
            >
              <span className="material-symbols-outlined text-[16px]">close</span>
            </button>
          </div>
        );
      })}
    </div>
  );
}
