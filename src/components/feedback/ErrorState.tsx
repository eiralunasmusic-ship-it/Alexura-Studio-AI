import { en } from '../../i18n/en';
import { Button } from '../buttons/Button';
import { cn } from '../../utils/cn';

export interface ErrorStateProps {
  title?: string;
  message: string;
  retryLabel?: string;
  dismissAriaLabel?: string;
  onRetry?: () => void;
  onDismiss?: () => void;
  className?: string;
}

export function ErrorState({
  title = en.media.validationErrorTitle,
  message,
  retryLabel = en.feedback.retryLabel,
  dismissAriaLabel = en.feedback.dismissErrorAria,
  onRetry,
  onDismiss,
  className,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className={cn(
        'p-4 rounded-xl bg-error-container/30 border border-error/45 flex items-start justify-between gap-3',
        className
      )}
    >
      <div className="flex items-start gap-2.5 min-w-0">
        <span className="material-symbols-outlined text-error text-[20px] shrink-0 mt-0.5" aria-hidden="true">
          error
        </span>
        <div className="space-y-1 min-w-0">
          <div className="font-headline-sm text-[13px] text-error">{title}</div>
          <p className="font-body-sm text-on-error-container">{message}</p>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {onRetry && (
          <Button variant="softDanger" size="xs" onClick={onRetry} leftIcon="refresh">
            {retryLabel}
          </Button>
        )}
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label={dismissAriaLabel}
            className="p-1 rounded hover:bg-error-container/40 text-error cursor-pointer"
          >
            <span className="material-symbols-outlined text-[16px]">close</span>
          </button>
        )}
      </div>
    </div>
  );
}
