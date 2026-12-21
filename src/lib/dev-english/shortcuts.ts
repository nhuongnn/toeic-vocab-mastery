/** Keyboard shortcuts of the Dev English pages, kept apart from the DOM so the rules can be tested. */

/** Where the key was pressed. */
export type KeyTarget =
  /** A field the learner types into. Only a tap on Ctrl counts there. */
  | 'field'
  /** A button, link or summary, which reacts to Space and Enter by itself. */
  | 'control'
  /** Anything else on a Dev English page, the page itself included. */
  | 'page'
  /** Another part of the app, such as the menu or the AI chat window. */
  | 'outside';

export interface KeyPress {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
  repeat: boolean;
  isComposing: boolean;
  target: KeyTarget;
  /** The focused control was reached with the keyboard, so Enter is meant for it. */
  keyboardFocus: boolean;
  /** Text is selected: the number keys then belong to the translate menu. */
  hasSelection: boolean;
}

/**
 * Names the shortcut a key press asks for: 'listen' for Space, 'next' for Enter, the digit itself,
 * 'ArrowLeft', 'ArrowRight', or a lower case letter. A tap on Ctrl is told apart by createTapDetector.
 */
export function resolveShortcut(press: KeyPress): string | null {
  const { key, target } = press;
  if (target === 'outside' || target === 'field') return null;
  if (press.repeat || press.isComposing) return null;
  if (press.ctrlKey || press.metaKey || press.altKey || press.shiftKey) return null;
  // A focused button already reacts to Space by itself.
  if (key === ' ') return target === 'control' ? null : 'listen';
  // A button clicked with the mouse keeps the focus. Enter then still means the screen's next step.
  if (key === 'Enter') return target === 'control' && press.keyboardFocus ? null : 'next';
  if (/^[1-9]$/.test(key)) return press.hasSelection ? null : key;
  if (key === 'ArrowLeft' || key === 'ArrowRight') return key;
  if (/^[a-z]$/i.test(key)) return key.toLowerCase();
  return null;
}

/** Longest press of Ctrl that still counts as a tap. */
export const TAP_MS = 1000;

type TapKey = Pick<KeyboardEvent, 'key' | 'repeat' | 'shiftKey' | 'altKey' | 'metaKey'>;

/**
 * Tells a tap on Ctrl alone from Ctrl used with another key. It works while typing, which Space cannot,
 * so the learner can hear a sentence again without leaving the blank.
 */
export function createTapDetector(maxMs = TAP_MS) {
  let pressedAt: number | null = null;
  return {
    down({ key, repeat, shiftKey, altKey, metaKey }: TapKey, now: number) {
      if (key !== 'Control') pressedAt = null;
      else if (!repeat) pressedAt = shiftKey || altKey || metaKey ? null : now;
    },
    /** True when this key up ends a tap. */
    up({ key }: Pick<KeyboardEvent, 'key'>, now: number): boolean {
      if (key !== 'Control') return false;
      const tapped = pressedAt !== null && now - pressedAt <= maxMs;
      pressedAt = null;
      return tapped;
    },
    /** A click or a turn of the mouse wheel while Ctrl is down is not a tap. */
    cancel() {
      pressedAt = null;
    },
  };
}
