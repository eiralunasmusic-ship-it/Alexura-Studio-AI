import { useEffect } from 'react';

export interface KeyboardShortcutOptions {
  key: string;
  metaOrCtrl?: boolean;
  ignoreInputs?: boolean;
  onTrigger: (event: KeyboardEvent) => void;
}

export function useKeyboardShortcut({
  key,
  metaOrCtrl = false,
  ignoreInputs = false,
  onTrigger,
}: KeyboardShortcutOptions) {
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (ignoreInputs) {
        const tag = (event.target as HTMLElement | null)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
          return;
        }
      }
      if (metaOrCtrl && !(event.metaKey || event.ctrlKey)) {
        return;
      }
      if (event.key.toLowerCase() === key.toLowerCase()) {
        onTrigger(event);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [key, metaOrCtrl, ignoreInputs, onTrigger]);
}
