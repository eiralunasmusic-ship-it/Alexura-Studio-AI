import { describe, expect, it } from 'vitest';
import {
  formatSmpteTimecode,
  getFrameNumberFromPct,
  parseDurationSeconds,
  parseFpsValue,
  stepPlayheadByFrames,
} from '../../utils/timecode';
import {
  DEFAULT_STUDIO_SHORTCUTS,
  findShortcutConflict,
  formatShortcutCombo,
  isEditableElement,
  matchesShortcutCombo,
  mergeShortcutsWithOverrides,
} from './shortcutRegistry';

describe('timecode & frame stepping utilities', () => {
  it('parses FPS and duration strings accurately', () => {
    expect(parseFpsValue('23.976')).toBe(24);
    expect(parseFpsValue('60 FPS')).toBe(60);
    expect(parseFpsValue(undefined)).toBe(24);

    expect(parseDurationSeconds('03:45')).toBe(225);
    expect(parseDurationSeconds('00:03:45:00')).toBe(225);
    expect(parseDurationSeconds('01:02:10')).toBe(3730);
  });

  it('formats SMPTE timecode and steps accurately by frames', () => {
    expect(formatSmpteTimecode(0, 225, 24)).toBe('00:00:00:00');
    expect(formatSmpteTimecode(100, 225, 24)).toBe('00:03:45:00');

    const startPct = 50;
    const startFrame = getFrameNumberFromPct(startPct, 225, 24).currentFrame;
    const nextPct = stepPlayheadByFrames(startPct, 1, 225, 24);
    expect(getFrameNumberFromPct(nextPct, 225, 24).currentFrame).toBe(startFrame + 1);

    const backTenPct = stepPlayheadByFrames(nextPct, -11, 225, 24);
    expect(getFrameNumberFromPct(backTenPct, 225, 24).currentFrame).toBe(startFrame - 10);
  });
});

describe('shortcutRegistry', () => {
  it('matches shortcut combos with modifier sensitivity and shift-implied symbols', () => {
    const play = DEFAULT_STUDIO_SHORTCUTS.find((s) => s.id === 'transport-togglePlay')!;
    expect(
      matchesShortcutCombo(
        { key: ' ', metaKey: false, ctrlKey: false, shiftKey: false, altKey: false },
        play
      )
    ).toBe(true);
    expect(
      matchesShortcutCombo(
        { key: ' ', metaKey: true, ctrlKey: false, shiftKey: false, altKey: false },
        play
      )
    ).toBe(false);

    const help = DEFAULT_STUDIO_SHORTCUTS.find((s) => s.id === 'studio-openShortcuts')!;
    expect(
      matchesShortcutCombo(
        { key: '?', metaKey: false, ctrlKey: false, shiftKey: true, altKey: false },
        help
      )
    ).toBe(true);
    expect(
      matchesShortcutCombo(
        { key: '?', metaKey: false, ctrlKey: false, shiftKey: false, altKey: false },
        help
      )
    ).toBe(true);
  });

  it('detects conflicts across enabled shortcuts and formats combos', () => {
    expect(formatShortcutCombo({ key: ' ' })).toBe('Space');
    expect(formatShortcutCombo({ key: 'ArrowRight', shiftKey: true })).toBe('⇧ + →');
    expect(formatShortcutCombo({ key: 'q', altKey: true, shiftKey: true })).toBe('⌥ + ⇧ + Q');

    const conflict = findShortcutConflict(DEFAULT_STUDIO_SHORTCUTS, 'timeline-addMarker', {
      key: ' ',
    });
    expect(conflict?.id).toBe('transport-togglePlay');

    const noConflict = findShortcutConflict(DEFAULT_STUDIO_SHORTCUTS, 'timeline-addMarker', {
      key: 'k',
      altKey: true,
    });
    expect(noConflict).toBeNull();
  });

  it('merges persisted overrides cleanly and detects editable DOM targets', () => {
    const merged = mergeShortcutsWithOverrides({
      'timeline-addMarker': { key: 'b', enabled: false },
    });
    const marker = merged.find((s) => s.id === 'timeline-addMarker');
    expect(marker?.key).toBe('b');
    expect(marker?.enabled).toBe(false);

    const input = document.createElement('input');
    const div = document.createElement('div');
    const editableDiv = document.createElement('div');
    editableDiv.setAttribute('contenteditable', 'true');
    Object.defineProperty(editableDiv, 'isContentEditable', { value: true });

    expect(isEditableElement(input)).toBe(true);
    expect(isEditableElement(editableDiv)).toBe(true);
    expect(isEditableElement(div)).toBe(false);
  });
});
