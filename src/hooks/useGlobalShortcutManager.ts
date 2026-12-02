import { useEffect, useRef } from 'react';
import { useStudio } from '../context/StudioContext';
import { isEditableElement, matchesShortcutCombo } from '../services/shortcuts/shortcutRegistry';

export function useGlobalShortcutManager() {
  const {
    shortcuts,
    shortcutsEnabled,
    shortcutsModalOpen,
    triggerShortcutAction,
  } = useStudio();

  const stateRef = useRef({
    shortcuts,
    shortcutsEnabled,
    shortcutsModalOpen,
    triggerShortcutAction,
  });

  useEffect(() => {
    stateRef.current = {
      shortcuts,
      shortcutsEnabled,
      shortcutsModalOpen,
      triggerShortcutAction,
    };
  });

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const {
        shortcuts: activeShortcuts,
        shortcutsEnabled: isEnabled,
        shortcutsModalOpen: isModalOpen,
        triggerShortcutAction: dispatchAction,
      } = stateRef.current;

      if (event.defaultPrevented || isModalOpen || !isEnabled) {
        return;
      }

      if (isEditableElement(event.target)) {
        return;
      }

      if (document.querySelector('[data-auth-screen="true"]')) {
        return;
      }

      const isPreviewSheetActive = Boolean(
        document.querySelector('[data-preview-sheet="true"]')
      );
      if (!isPreviewSheetActive) {
        const openDialogs = Array.from(document.querySelectorAll('[role="dialog"]'));
        if (openDialogs.length > 0) {
          return;
        }
      }

      if (
        event.target instanceof HTMLElement &&
        event.target.closest('[role="menu"], [role="listbox"]')
      ) {
        return;
      }

      const matched = activeShortcuts.find(
        (shortcut) => shortcut.enabled && matchesShortcutCombo(event, shortcut)
      );
      if (!matched) {
        return;
      }

      if (event.repeat && !matched.allowRepeat) {
        if (matched.key === ' ') {
          event.preventDefault();
        }
        return;
      }

      event.preventDefault();
      dispatchAction(matched.id);
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);
}
