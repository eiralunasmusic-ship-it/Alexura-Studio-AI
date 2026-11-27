import { useEffect, useRef, useState } from 'react';
import { LANGUAGE_LABELS } from '../../i18n/types';
import type { SupportedLanguage } from '../../types/studio';
import { cn } from '../../utils/cn';

const LANGUAGES: SupportedLanguage[] = ['en', 'fr', 'zh-CN'];

export interface LanguageSwitcherProps {
  language: SupportedLanguage;
  onChange: (lang: SupportedLanguage) => void;
  variant?: 'dropdown' | 'segmented';
  label?: string;
  className?: string;
}

export function LanguageSwitcher({
  language,
  onChange,
  variant = 'dropdown',
  label = 'Interface Language',
  className,
}: LanguageSwitcherProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('mousedown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('mousedown', onPointerDown);
    };
  }, [open]);

  if (variant === 'segmented') {
    return (
      <div
        role="group"
        aria-label={label}
        className={cn(
          'inline-flex rounded-lg bg-surface-container-low border border-outline-variant/25 p-0.5',
          className
        )}
      >
        {LANGUAGES.map((lang) => (
          <button
            key={lang}
            type="button"
            onClick={() => onChange(lang)}
            aria-pressed={language === lang}
            className={cn(
              'px-2 py-1 rounded-md font-label-code-sm text-[10.5px] cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50',
              language === lang
                ? 'bg-primary text-on-primary font-bold'
                : 'text-on-surface-variant hover:text-on-surface'
            )}
          >
            {LANGUAGE_LABELS[lang].code}
          </button>
        ))}
      </div>
    );
  }

  return (
    <div ref={containerRef} className={cn('relative', className)}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={label}
        aria-expanded={open}
        aria-haspopup="listbox"
        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-surface-container hover:bg-surface-container-high border border-outline-variant/25 font-label-code-sm text-[11px] text-on-surface cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
      >
        <span className="material-symbols-outlined text-[15px] text-primary" aria-hidden="true">
          translate
        </span>
        <span>{LANGUAGE_LABELS[language].code}</span>
      </button>

      {open && (
        <div
          role="listbox"
          aria-label={label}
          className="absolute right-0 mt-2 w-40 rounded-xl bg-surface-container-high border border-outline-variant/35 shadow-2xl p-1.5 z-50 space-y-0.5"
        >
          {LANGUAGES.map((lang) => (
            <button
              key={lang}
              type="button"
              role="option"
              aria-selected={language === lang}
              onClick={() => {
                onChange(lang);
                setOpen(false);
              }}
              className={cn(
                'w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-[12px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50',
                language === lang
                  ? 'bg-primary/15 text-primary font-semibold'
                  : 'text-on-surface hover:bg-surface-container'
              )}
            >
              <span>{LANGUAGE_LABELS[lang].name}</span>
              <span className="font-label-code-sm text-[10px]">
                {LANGUAGE_LABELS[lang].code}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
