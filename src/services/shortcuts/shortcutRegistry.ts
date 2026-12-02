import type {
  ShortcutActionId,
  ShortcutKeyCombo,
  ShortcutOverridesMap,
  StudioShortcut,
} from '../../types/shortcuts';

export const SHORTCUTS_STORAGE_KEY = 'alexura_shortcuts_v1';
export const SHORTCUTS_ENABLED_KEY = 'alexura_shortcuts_enabled_v1';

export const DEFAULT_STUDIO_SHORTCUTS: StudioShortcut[] = [
  {
    id: 'transport-togglePlay',
    category: 'transport',
    key: ' ',
    allowRepeat: false,
    enabled: true,
    customizable: true,
  },
  {
    id: 'transport-stepBackward',
    category: 'transport',
    key: 'ArrowLeft',
    allowRepeat: true,
    enabled: true,
    customizable: true,
  },
  {
    id: 'transport-stepForward',
    category: 'transport',
    key: 'ArrowRight',
    allowRepeat: true,
    enabled: true,
    customizable: true,
  },
  {
    id: 'transport-stepBackwardLarge',
    category: 'transport',
    key: 'ArrowLeft',
    shiftKey: true,
    allowRepeat: true,
    enabled: true,
    customizable: true,
  },
  {
    id: 'transport-stepForwardLarge',
    category: 'transport',
    key: 'ArrowRight',
    shiftKey: true,
    allowRepeat: true,
    enabled: true,
    customizable: true,
  },
  {
    id: 'transport-jumpStart',
    category: 'transport',
    key: 'Home',
    allowRepeat: false,
    enabled: true,
    customizable: true,
  },
  {
    id: 'transport-jumpEnd',
    category: 'transport',
    key: 'End',
    allowRepeat: false,
    enabled: true,
    customizable: true,
  },
  {
    id: 'transport-toggleLoop',
    category: 'transport',
    key: 'l',
    allowRepeat: false,
    enabled: true,
    customizable: true,
  },
  {
    id: 'timeline-addMarker',
    category: 'timeline',
    key: 'm',
    allowRepeat: false,
    enabled: true,
    customizable: true,
  },
  {
    id: 'timeline-prevMarker',
    category: 'timeline',
    key: '[',
    allowRepeat: false,
    enabled: true,
    customizable: true,
  },
  {
    id: 'timeline-nextMarker',
    category: 'timeline',
    key: ']',
    allowRepeat: false,
    enabled: true,
    customizable: true,
  },
  {
    id: 'studio-openRenderQueue',
    category: 'navigation',
    key: 'q',
    altKey: true,
    shiftKey: true,
    allowRepeat: false,
    enabled: true,
    customizable: true,
  },
  {
    id: 'studio-openShortcuts',
    category: 'navigation',
    key: '?',
    shiftKey: true,
    allowRepeat: false,
    enabled: true,
    customizable: true,
  },
];

export function normalizeShortcutKey(rawKey: string): string {
  if (rawKey === ' ' || rawKey === 'Spacebar' || rawKey.toLowerCase() === 'space') {
    return ' ';
  }
  if (rawKey.length === 1) {
    return rawKey.toLowerCase();
  }
  return rawKey;
}

export function isShiftImpliedCharacter(key: string): boolean {
  return ['?', '!', '@', '#', '$', '%', '^', '&', '*', '(', ')', '_', '+', '{', '}', '|', ':', '"', '<', '>'].includes(
    key
  );
}

export function matchesShortcutCombo(
  event: Pick<KeyboardEvent, 'key' | 'metaKey' | 'ctrlKey' | 'shiftKey' | 'altKey'>,
  combo: ShortcutKeyCombo
): boolean {
  const expectedKey = normalizeShortcutKey(combo.key);
  const eventKey = normalizeShortcutKey(event.key);
  if (expectedKey !== eventKey) return false;

  const expectMetaOrCtrl = Boolean(combo.metaOrCtrl);
  const hasMetaOrCtrl = Boolean(event.metaKey || event.ctrlKey);
  if (expectMetaOrCtrl !== hasMetaOrCtrl) return false;

  const expectAlt = Boolean(combo.altKey);
  if (expectAlt !== Boolean(event.altKey)) return false;

  const expectShift = Boolean(combo.shiftKey);
  // Keys like '?' inherently require Shift on most layouts, so treat shiftKey match flexibly when implied
  if (!isShiftImpliedCharacter(expectedKey) && expectShift !== Boolean(event.shiftKey)) {
    return false;
  }

  return true;
}

export function formatShortcutCombo(combo: ShortcutKeyCombo): string {
  const parts: string[] = [];
  if (combo.metaOrCtrl) parts.push('⌘/Ctrl');
  if (combo.altKey) parts.push('⌥');
  if (combo.shiftKey && !isShiftImpliedCharacter(combo.key)) parts.push('⇧');

  const k = combo.key;
  let label = k;
  if (k === ' ') label = 'Space';
  else if (k === 'ArrowLeft') label = '←';
  else if (k === 'ArrowRight') label = '→';
  else if (k === 'ArrowUp') label = '↑';
  else if (k === 'ArrowDown') label = '↓';
  else if (k === 'Escape') label = 'Esc';
  else if (k.length === 1) label = k.toUpperCase();

  parts.push(label);
  return parts.join(' + ');
}

export function comboSignature(combo: ShortcutKeyCombo): string {
  const k = normalizeShortcutKey(combo.key);
  const shiftFlag = isShiftImpliedCharacter(k) ? false : Boolean(combo.shiftKey);
  return `${combo.metaOrCtrl ? 'M' : ''}${combo.altKey ? 'A' : ''}${shiftFlag ? 'S' : ''}:${k}`;
}

export function findShortcutConflict(
  shortcuts: StudioShortcut[],
  targetId: ShortcutActionId,
  candidate: ShortcutKeyCombo
): StudioShortcut | null {
  const sig = comboSignature(candidate);
  return (
    shortcuts.find(
      (s) => s.id !== targetId && s.enabled && comboSignature(s) === sig
    ) || null
  );
}

export function loadShortcutOverrides(): ShortcutOverridesMap {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(SHORTCUTS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as ShortcutOverridesMap) : {};
  } catch {
    return {};
  }
}

export function persistShortcutOverrides(overrides: ShortcutOverridesMap): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SHORTCUTS_STORAGE_KEY, JSON.stringify(overrides));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadShortcutsEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const raw = window.localStorage.getItem(SHORTCUTS_ENABLED_KEY);
    return raw === null ? true : raw === 'true';
  } catch {
    return true;
  }
}

export function persistShortcutsEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SHORTCUTS_ENABLED_KEY, String(enabled));
  } catch {
    // Ignore storage quota errors
  }
}

export function mergeShortcutsWithOverrides(
  overrides: ShortcutOverridesMap
): StudioShortcut[] {
  return DEFAULT_STUDIO_SHORTCUTS.map((base) => {
    const patch = overrides[base.id];
    if (!patch) return { ...base };
    return {
      ...base,
      key: typeof patch.key === 'string' && patch.key.length > 0 ? patch.key : base.key,
      metaOrCtrl: patch.metaOrCtrl ?? base.metaOrCtrl,
      shiftKey: patch.shiftKey ?? base.shiftKey,
      altKey: patch.altKey ?? base.altKey,
      enabled: patch.enabled ?? base.enabled,
    };
  });
}

export function isEditableElement(target: EventTarget | null): boolean {
  if (!target || !(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (target.isContentEditable) return true;
  return Boolean(target.closest('[contenteditable="true"]'));
}
