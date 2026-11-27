import React, { useId } from 'react';
import { INPUT_BASE_CLASSES } from '../../styles/variants';
import { cn } from '../../utils/cn';

interface BaseFieldProps {
  label: string;
  error?: string;
  hint?: string;
  className?: string;
}

export interface TextFieldProps
  extends BaseFieldProps,
    Omit<React.InputHTMLAttributes<HTMLInputElement>, 'className'> {
  inputClassName?: string;
}

export function TextField({
  label,
  error,
  hint,
  className,
  inputClassName,
  id,
  ...rest
}: TextFieldProps) {
  const autoId = useId();
  const fieldId = id || autoId;
  return (
    <div className={cn('space-y-1.5', className)}>
      <label
        htmlFor={fieldId}
        className="block font-label-caps text-[10px] text-on-surface-variant"
      >
        {label}
      </label>
      <input
        id={fieldId}
        aria-invalid={error ? 'true' : undefined}
        className={cn(
          INPUT_BASE_CLASSES,
          error && 'border-error focus:border-error',
          inputClassName
        )}
        {...rest}
      />
      {error && <p className="font-body-sm text-[11px] text-error">{error}</p>}
      {!error && hint && (
        <p className="font-body-sm text-[11px] text-on-surface-variant">{hint}</p>
      )}
    </div>
  );
}

export interface TextAreaFieldProps
  extends BaseFieldProps,
    Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, 'className'> {
  textareaClassName?: string;
}

export function TextAreaField({
  label,
  error,
  hint,
  className,
  textareaClassName,
  id,
  ...rest
}: TextAreaFieldProps) {
  const autoId = useId();
  const fieldId = id || autoId;
  return (
    <div className={cn('space-y-1.5', className)}>
      <label
        htmlFor={fieldId}
        className="block font-label-caps text-[10px] text-on-surface-variant"
      >
        {label}
      </label>
      <textarea
        id={fieldId}
        aria-invalid={error ? 'true' : undefined}
        className={cn(
          INPUT_BASE_CLASSES,
          'resize-none',
          error && 'border-error focus:border-error',
          textareaClassName
        )}
        {...rest}
      />
      {error && <p className="font-body-sm text-[11px] text-error">{error}</p>}
      {!error && hint && (
        <p className="font-body-sm text-[11px] text-on-surface-variant">{hint}</p>
      )}
    </div>
  );
}

export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectFieldProps
  extends BaseFieldProps,
    Omit<React.SelectHTMLAttributes<HTMLSelectElement>, 'className'> {
  options: SelectOption[];
  selectClassName?: string;
}

export function SelectField({
  label,
  options,
  error,
  hint,
  className,
  selectClassName,
  id,
  ...rest
}: SelectFieldProps) {
  const autoId = useId();
  const fieldId = id || autoId;
  return (
    <div className={cn('space-y-1.5', className)}>
      <label
        htmlFor={fieldId}
        className="block font-label-caps text-[10px] text-on-surface-variant"
      >
        {label}
      </label>
      <select
        id={fieldId}
        className={cn(INPUT_BASE_CLASSES, selectClassName)}
        {...rest}
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
      {error && <p className="font-body-sm text-[11px] text-error">{error}</p>}
      {!error && hint && (
        <p className="font-body-sm text-[11px] text-on-surface-variant">{hint}</p>
      )}
    </div>
  );
}

export interface ToggleSwitchProps {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}

export function ToggleSwitch({
  label,
  description,
  checked,
  onChange,
  disabled = false,
}: ToggleSwitchProps) {
  const labelId = useId();
  return (
    <div className="flex items-center justify-between p-4 rounded-xl bg-surface-container border border-outline-variant/20 gap-4">
      <div>
        <div id={labelId} className="font-body-medium text-on-surface">
          {label}
        </div>
        {description && (
          <div className="font-body-sm text-on-surface-variant">{description}</div>
        )}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={labelId}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn(
          'w-11 h-6 rounded-full transition-colors relative cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60',
          checked ? 'bg-tertiary' : 'bg-surface-container-highest',
          disabled && 'opacity-50 cursor-not-allowed'
        )}
      >
        <span
          className={cn(
            'absolute top-0.5 w-5 h-5 rounded-full bg-surface-container-lowest transition-all',
            checked ? 'left-5.5' : 'left-0.5'
          )}
        />
      </button>
    </div>
  );
}
