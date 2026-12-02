import { useEffect, useRef } from 'react';
import {
  isEditableElement,
  matchesShortcutCombo,
} from '../services/shortcuts/shortcutRegistry';

export interface KeyboardShortcutOptions {
  key: string;
  metaOrCtrl?: boolean;
  shiftKey?: boolean;
  altKey?: boolean;
  ignoreInputs?: boolean;
  allowRepeat?: boolean;
  enabled?: boolean;
  onTrigger: (event: KeyboardEvent) => void;
}

export function useKeyboardShortcut({
  key,
  metaOrCtrl = false,
  shiftKey = false,
  altKey = false,
  ignoreInputs = false,
  allowRepeat = true,
  enabled = true,
  onTrigger,
}: KeyboardShortcutOptions) {
  const onTriggerRef = useRef(onTrigger);
  onTriggerRef.current = onTrigger;

  useEffect(() => {
    if (!enabled) return;
    const handler = (event: KeyboardEvent) => {
      if (!allowRepeat && event.repeat) return;
      if (ignoreInputs && isEditableElement(event.target)) {
        return;
      }
      if (
        matchesShortcutCombo(event, {
          key,
          metaOrCtrl,
          shiftKey,
          altKey,
        })
      ) {
        onTriggerRef.current(event);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [key, metaOrCtrl, shiftKey, altKey, ignoreInputs, allowRepeat, enabled]);
}
