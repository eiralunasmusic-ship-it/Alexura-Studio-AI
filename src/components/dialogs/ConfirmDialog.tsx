import React, { useEffect, useState } from 'react';
import { Button } from '../buttons/Button';
import type { ConfirmDialogVariant } from '../../types/components';
import { cn } from '../../utils/cn';

export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  subtitle?: string;
  description: React.ReactNode;
  icon?: string;
  variant?: ConfirmDialogVariant;
  confirmLabel?: string;
  cancelLabel?: string;
  requireConfirmPhrase?: string;
  confirmPhraseLabel?: string;
  loading?: boolean;
  children?: React.ReactNode;
  onConfirm: () => void;
  onCancel: () => void;
}

const VARIANT_CONFIG: Record<
  ConfirmDialogVariant,
  { border: string; headerBg: string; iconBox: string; titleColor: string; buttonVariant: 'primary' | 'secondary' | 'softSecondary' | 'success' | 'danger' }
> = {
  primary: {
    border: 'border-primary/40',
    headerBg: '',
    iconBox: 'bg-primary/15 text-primary',
    titleColor: 'text-on-surface',
    buttonVariant: 'primary',
  },
  secondary: {
    border: 'border-secondary/40',
    headerBg: '',
    iconBox: 'bg-secondary/15 text-secondary',
    titleColor: 'text-on-surface',
    buttonVariant: 'softSecondary',
  },
  success: {
    border: 'border-tertiary/45',
    headerBg: '',
    iconBox: 'bg-tertiary/15 text-tertiary',
    titleColor: 'text-on-surface',
    buttonVariant: 'success',
  },
  danger: {
    border: 'border-error/45',
    headerBg: 'bg-error-container/15',
    iconBox: 'bg-error-container text-error',
    titleColor: 'text-error',
    buttonVariant: 'danger',
  },
};

export function ConfirmDialog({
  open,
  title,
  subtitle,
  description,
  icon = 'help',
  variant = 'primary',
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  requireConfirmPhrase,
  confirmPhraseLabel,
  loading = false,
  children,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const [typedPhrase, setTypedPhrase] = useState('');

  useEffect(() => {
    if (!open) {
      setTypedPhrase('');
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onCancel]);

  if (!open) return null;

  const cfg = VARIANT_CONFIG[variant];
  const confirmDisabled =
    loading ||
    (requireConfirmPhrase ? typedPhrase.trim() !== requireConfirmPhrase : false);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-surface-container-lowest/85 backdrop-blur-md p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className={cn(
          'w-full max-w-md rounded-2xl bg-surface-container-low border shadow-2xl overflow-hidden',
          cfg.border
        )}
      >
        <div className={cn('p-5 border-b border-outline-variant/20 flex items-center gap-3', cfg.headerBg)}>
          <div className={cn('w-10 h-10 rounded-xl flex items-center justify-center shrink-0', cfg.iconBox)}>
            <span className="material-symbols-outlined">{icon}</span>
          </div>
          <div className="min-w-0">
            <h2 className={cn('font-headline-sm', cfg.titleColor)}>{title}</h2>
            {subtitle && (
              <p className="font-label-code-sm text-[11px] text-on-surface-variant truncate">
                {subtitle}
              </p>
            )}
          </div>
        </div>

        <div className="p-5 space-y-4">
          <div className="font-body-sm text-on-surface-variant">{description}</div>

          {children}

          {requireConfirmPhrase && (
            <div className="space-y-1.5">
              <label
                htmlFor="confirm-dialog-phrase"
                className="block font-label-caps text-[10px] text-error"
              >
                {confirmPhraseLabel || `Type ${requireConfirmPhrase} to confirm`}
              </label>
              <input
                id="confirm-dialog-phrase"
                type="text"
                value={typedPhrase}
                onChange={(e) => setTypedPhrase(e.target.value)}
                placeholder={requireConfirmPhrase}
                className="w-full px-3 py-2 rounded-lg bg-surface-container border border-error/40 font-label-code-sm text-[13px] text-on-surface focus:outline-none focus:border-error"
              />
            </div>
          )}
        </div>

        <div className="px-5 py-3.5 bg-surface-container border-t border-outline-variant/20 flex justify-end gap-2">
          <Button variant="secondary" size="sm" onClick={onCancel} disabled={loading}>
            {cancelLabel}
          </Button>
          <Button
            variant={cfg.buttonVariant}
            size="sm"
            loading={loading}
            disabled={confirmDisabled}
            onClick={onConfirm}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
