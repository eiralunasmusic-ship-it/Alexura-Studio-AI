import { useStudio } from '../../context/StudioContext';

export function ShortcutHudToast() {
  const { shortcutHudEvent } = useStudio();

  if (!shortcutHudEvent) return null;

  return (
    <div
      className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 pointer-events-none"
      role="status"
      aria-live="polite"
    >
      <div className="flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-surface-container-high/95 backdrop-blur-md border border-primary/40 shadow-[0_14px_36px_rgba(0,0,0,0.7)]">
        <kbd className="px-2 py-0.5 rounded bg-primary/20 border border-primary/40 font-label-code-sm text-[11px] text-primary font-semibold">
          {shortcutHudEvent.combo}
        </kbd>
        <span className="text-[12.5px] font-semibold text-on-surface whitespace-nowrap">
          {shortcutHudEvent.label}
        </span>
        {shortcutHudEvent.detail && (
          <span className="font-label-code-sm text-[11px] text-tertiary whitespace-nowrap">
            {shortcutHudEvent.detail}
          </span>
        )}
      </div>
    </div>
  );
}
