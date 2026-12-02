export type ShortcutActionId =
  | 'transport-togglePlay'
  | 'transport-stepBackward'
  | 'transport-stepForward'
  | 'transport-stepBackwardLarge'
  | 'transport-stepForwardLarge'
  | 'transport-jumpStart'
  | 'transport-jumpEnd'
  | 'transport-toggleLoop'
  | 'timeline-addMarker'
  | 'timeline-prevMarker'
  | 'timeline-nextMarker'
  | 'studio-openShortcuts'
  | 'studio-openRenderQueue';

export type ShortcutCategory = 'transport' | 'timeline' | 'navigation';

export interface ShortcutKeyCombo {
  key: string;
  metaOrCtrl?: boolean;
  shiftKey?: boolean;
  altKey?: boolean;
}

export interface StudioShortcut {
  id: ShortcutActionId;
  category: ShortcutCategory;
  key: string;
  metaOrCtrl?: boolean;
  shiftKey?: boolean;
  altKey?: boolean;
  allowRepeat?: boolean;
  enabled: boolean;
  customizable: boolean;
}

export type ShortcutOverridesMap = Partial<
  Record<
    ShortcutActionId,
    Partial<Pick<StudioShortcut, 'key' | 'metaOrCtrl' | 'shiftKey' | 'altKey' | 'enabled'>>
  >
>;

export interface ShortcutHudEvent {
  id: string;
  actionId: ShortcutActionId;
  combo: string;
  label: string;
  detail?: string;
}
