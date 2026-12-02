import { useEffect, useState } from 'react';
import { useStudio } from '../../context/StudioContext';
import { formatMessage } from '../../i18n/translations';
import {
  findShortcutConflict,
  formatShortcutCombo,
  normalizeShortcutKey,
} from '../../services/shortcuts/shortcutRegistry';
import type { ShortcutActionId, ShortcutCategory, ShortcutKeyCombo } from '../../types/shortcuts';
import { cn } from '../../utils/cn';

const CATEGORY_ORDER: ShortcutCategory[] = ['transport', 'timeline', 'navigation'];
const MODIFIER_ONLY_KEYS = new Set(['Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'Tab']);

export function KeyboardShortcutsModal() {
  const {
    shortcuts,
    shortcutsEnabled,
    setShortcutsEnabled,
    shortcutsModalOpen,
    setShortcutsModalOpen,
    updateShortcutBinding,
    resetShortcuts,
    triggerShortcutAction,
    pushToast,
    t,
  } = useStudio();

  const [listeningId, setListeningId] = useState<ShortcutActionId | null>(null);
  const [conflictText, setConflictText] = useState<string | null>(null);

  useEffect(() => {
    if (!shortcutsModalOpen) {
      setListeningId(null);
      setConflictText(null);
    }
  }, [shortcutsModalOpen]);

  useEffect(() => {
    if (!shortcutsModalOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (listeningId) {
        e.preventDefault();
        e.stopPropagation();

        if (e.key === 'Escape') {
          setListeningId(null);
          setConflictText(null);
          return;
        }

        if (MODIFIER_ONLY_KEYS.has(e.key)) {
          return;
        }

        const candidate: ShortcutKeyCombo = {
          key: normalizeShortcutKey(e.key),
          metaOrCtrl: e.metaKey || e.ctrlKey ? true : undefined,
          shiftKey: e.shiftKey ? true : undefined,
          altKey: e.altKey ? true : undefined,
        };

        const conflict = findShortcutConflict(shortcuts, listeningId, candidate);
        const comboText = formatShortcutCombo(candidate);

        if (conflict) {
          setConflictText(
            formatMessage(t.shortcuts.conflictWarning, {
              combo: comboText,
              action: t.shortcuts.actions[conflict.id].title,
            })
          );
          return;
        }

        updateShortcutBinding(listeningId, {
          key: candidate.key,
          metaOrCtrl: Boolean(candidate.metaOrCtrl),
          shiftKey: Boolean(candidate.shiftKey),
          altKey: Boolean(candidate.altKey),
          enabled: true,
        });

        const actionTitle = t.shortcuts.actions[listeningId].title;
        setListeningId(null);
        setConflictText(null);
        pushToast(
          t.shortcuts.reboundToastTitle,
          formatMessage(t.shortcuts.reboundToastSub, {
            title: actionTitle,
            combo: comboText,
          }),
          'success'
        );
        return;
      }

      if (e.key === 'Escape') {
        e.preventDefault();
        setShortcutsModalOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [
    shortcutsModalOpen,
    listeningId,
    shortcuts,
    updateShortcutBinding,
    setShortcutsModalOpen,
    pushToast,
    t,
  ]);

  if (!shortcutsModalOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-surface-container-lowest/85 backdrop-blur-md p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t.shortcuts.modalTitle}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          setShortcutsModalOpen(false);
        }
      }}
    >
      <div className="w-full max-w-2xl max-h-[88vh] flex flex-col rounded-xl bg-surface-container-low border border-outline-variant/35 shadow-[0_24px_60px_rgba(0,0,0,0.85)] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-outline-variant/20 bg-surface-container gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="material-symbols-outlined text-primary text-[22px] shrink-0">
              keyboard
            </span>
            <div className="min-w-0">
              <h2 className="font-headline-sm text-on-surface truncate">
                {t.shortcuts.modalTitle}
              </h2>
              <p className="font-label-code-sm text-[11px] text-on-surface-variant truncate">
                {t.shortcuts.modalSubtitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShortcutsModalOpen(false)}
            className="p-1.5 rounded-lg hover:bg-surface-container-high text-on-surface-variant hover:text-on-surface cursor-pointer shrink-0"
            aria-label={t.shortcuts.closeBtn}
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        {/* Global Enable Switch + Conflict Alert */}
        <div className="px-5 pt-4 pb-3 border-b border-outline-variant/15 space-y-3 shrink-0">
          <div className="flex items-center justify-between gap-3 p-3 rounded-lg bg-surface-container border border-outline-variant/20">
            <div className="min-w-0">
              <div className="font-body-medium text-on-surface">
                {t.shortcuts.globalToggleLabel}
              </div>
              <div className="font-body-sm text-on-surface-variant">
                {t.shortcuts.globalToggleDesc}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShortcutsEnabled(!shortcutsEnabled)}
              className={cn(
                'w-11 h-6 rounded-full transition-colors relative cursor-pointer shrink-0',
                shortcutsEnabled ? 'bg-tertiary' : 'bg-surface-container-highest'
              )}
              aria-pressed={shortcutsEnabled}
              aria-label={t.shortcuts.globalToggleLabel}
            >
              <span
                className={cn(
                  'absolute top-0.5 w-5 h-5 rounded-full bg-surface-container-lowest transition-transform',
                  shortcutsEnabled ? 'left-5.5' : 'left-0.5'
                )}
              />
            </button>
          </div>

          {conflictText && (
            <div
              role="alert"
              className="px-3 py-2 rounded-lg bg-error-container/25 border border-error/40 text-error text-[12px] flex items-center gap-2"
            >
              <span className="material-symbols-outlined text-[16px] shrink-0">warning</span>
              <span>{conflictText}</span>
            </div>
          )}
        </div>

        {/* Shortcut List */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {CATEGORY_ORDER.map((category) => {
            const categoryItems = shortcuts.filter((s) => s.category === category);
            if (categoryItems.length === 0) return null;

            return (
              <section key={category} className="space-y-2">
                <h3 className="font-label-caps text-[10.5px] text-primary tracking-wider">
                  {t.shortcuts.categories[category]}
                </h3>
                <div className="space-y-1.5">
                  {categoryItems.map((shortcut) => {
                    const copy = t.shortcuts.actions[shortcut.id];
                    const isListening = listeningId === shortcut.id;
                    const comboLabel = formatShortcutCombo(shortcut);

                    return (
                      <div
                        key={shortcut.id}
                        className={cn(
                          'flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg border transition-colors',
                          isListening
                            ? 'bg-primary/10 border-primary/50'
                            : shortcut.enabled && shortcutsEnabled
                            ? 'bg-surface-container border-outline-variant/20'
                            : 'bg-surface-container/50 border-outline-variant/10 opacity-65'
                        )}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="text-[13px] font-medium text-on-surface">
                              {copy.title}
                            </span>
                            <span
                              className={cn(
                                'px-1.5 py-0.5 rounded font-label-code-sm text-[9px]',
                                shortcut.enabled
                                  ? 'bg-tertiary/15 text-tertiary'
                                  : 'bg-surface-container-high text-on-surface-variant'
                              )}
                            >
                              {shortcut.enabled
                                ? t.shortcuts.activeBadge
                                : t.shortcuts.disabledBadge}
                            </span>
                          </div>
                          <p className="font-body-sm text-[11.5px] text-on-surface-variant">
                            {copy.desc}
                          </p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {isListening ? (
                            <>
                              <span className="px-2.5 py-1 rounded bg-primary/20 border border-primary/50 text-primary font-label-code-sm text-[11px] animate-pulse">
                                {t.shortcuts.listeningPrompt}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  setListeningId(null);
                                  setConflictText(null);
                                }}
                                className="px-2.5 py-1 rounded-lg bg-surface-container-high text-on-surface-variant hover:text-on-surface text-[11.5px] cursor-pointer"
                              >
                                {t.shortcuts.cancelRebindBtn}
                              </button>
                            </>
                          ) : (
                            <>
                              <kbd className="px-2.5 py-1 rounded-md bg-surface-container-lowest border border-outline-variant/35 font-label-code-sm text-[11.5px] text-on-surface min-w-[46px] text-center">
                                {comboLabel}
                              </kbd>
                              <button
                                type="button"
                                onClick={() => triggerShortcutAction(shortcut.id)}
                                className="px-2 py-1 rounded-md bg-surface-container-high hover:bg-tertiary/15 text-on-surface-variant hover:text-tertiary text-[11px] font-medium cursor-pointer transition-colors"
                              >
                                {t.shortcuts.testTriggerBtn}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setConflictText(null);
                                  setListeningId(shortcut.id);
                                }}
                                className="px-2 py-1 rounded-md bg-surface-container-high hover:bg-primary/15 text-on-surface-variant hover:text-primary text-[11px] font-medium cursor-pointer transition-colors"
                              >
                                {t.shortcuts.rebindBtn}
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  updateShortcutBinding(shortcut.id, {
                                    enabled: !shortcut.enabled,
                                  })
                                }
                                aria-pressed={shortcut.enabled}
                                aria-label={`${copy.title} (${
                                  shortcut.enabled
                                    ? t.shortcuts.activeBadge
                                    : t.shortcuts.disabledBadge
                                })`}
                                className={cn(
                                  'w-8 h-4.5 rounded-full transition-colors relative cursor-pointer shrink-0',
                                  shortcut.enabled ? 'bg-primary' : 'bg-surface-container-highest'
                                )}
                              >
                                <span
                                  className={cn(
                                    'absolute top-0.5 w-3.5 h-3.5 rounded-full bg-surface-container-lowest transition-transform',
                                    shortcut.enabled ? 'left-4' : 'left-0.5'
                                  )}
                                />
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 bg-surface-container border-t border-outline-variant/20 flex items-center justify-between gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              setListeningId(null);
              setConflictText(null);
              resetShortcuts();
            }}
            className="px-3.5 py-2 rounded-lg bg-surface-container-high hover:bg-surface-container-highest text-on-surface-variant hover:text-on-surface text-[12.5px] font-medium cursor-pointer"
          >
            {t.shortcuts.resetDefaultsBtn}
          </button>
          <button
            type="button"
            onClick={() => setShortcutsModalOpen(false)}
            className="px-4 py-2 rounded-lg bg-primary text-on-primary hover:bg-primary-container text-[13px] font-semibold cursor-pointer"
          >
            {t.shortcuts.closeBtn}
          </button>
        </div>
      </div>
    </div>
  );
}
