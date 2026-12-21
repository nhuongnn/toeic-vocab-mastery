'use client';

import { useEffect, useEffectEvent } from 'react';
import { createTapDetector, resolveShortcut, type KeyTarget } from '@/lib/dev-english/shortcuts';

/**
 * What each key does on the current screen, by the name resolveShortcut gives it.
 * 'listen' is Space and a tap on Ctrl, 'next' is Enter. A missing or false entry leaves the key to the browser.
 */
export type Shortcuts = Partial<Record<string, (() => void) | false | null | undefined>>;

/** Put on the outer element of a page: keys pressed while the focus is elsewhere, such as the menu, are left alone. */
export const SHORTCUT_SCOPE = { 'data-dev-english': '' } as const;

/** Whether the element that has the focus got it from the keyboard, as :focus-visible would say for a button. */
let keyboardFocus = false;
let lastInputWasKeyboard = false;
if (typeof window !== 'undefined') {
  // Kept for the whole visit: an autoFocus button takes the focus before the effects of its screen run.
  window.addEventListener('keydown', () => (lastInputWasKeyboard = true), true);
  window.addEventListener('pointerdown', () => (lastInputWasKeyboard = false), true);
  window.addEventListener('focusin', () => (keyboardFocus = lastInputWasKeyboard), true);
}

function getTarget(target: EventTarget | null): KeyTarget {
  if (!(target instanceof HTMLElement) || target === document.body) return 'page';
  if (!target.closest('[data-dev-english]')) return 'outside';
  if (target instanceof HTMLInputElement) return target.readOnly ? 'page' : 'field';
  if (target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement || target.isContentEditable) return 'field';
  return target.closest('button, a, summary') ? 'control' : 'page';
}

/** Keys of one screen. Screens shown at the same time must not claim the same key. */
export function useShortcuts(shortcuts: Shortcuts) {
  const run = useEffectEvent((name: string, event: KeyboardEvent) => {
    const action = shortcuts[name];
    if (!action) return;
    event.preventDefault();
    action();
  });

  useEffect(() => {
    const tap = createTapDetector();
    const onKeyDown = (event: KeyboardEvent) => {
      tap.down(event, event.timeStamp);
      if (event.defaultPrevented) return;
      const name = resolveShortcut({
        key: event.key,
        ctrlKey: event.ctrlKey,
        metaKey: event.metaKey,
        altKey: event.altKey,
        shiftKey: event.shiftKey,
        repeat: event.repeat,
        isComposing: event.isComposing,
        target: getTarget(event.target),
        keyboardFocus,
        hasSelection: Boolean(window.getSelection()?.toString().trim()),
      });
      if (name) run(name, event);
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if (tap.up(event, event.timeStamp) && getTarget(event.target) !== 'outside') run('listen', event);
    };
    const cancel = () => tap.cancel();
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('pointerdown', cancel);
    window.addEventListener('wheel', cancel, { passive: true });
    window.addEventListener('blur', cancel);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('pointerdown', cancel);
      window.removeEventListener('wheel', cancel);
      window.removeEventListener('blur', cancel);
    };
  }, []);
}
