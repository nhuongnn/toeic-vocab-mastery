import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  SRS_RATING_OPTIONS,
  WORD_DETAIL_SHORTCUT_HINTS,
  resolveWordDetailShortcut,
} from '../word-detail-shortcuts.ts';

function createBaseInput(overrides = {}) {
  return {
    key: '',
    code: '',
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    shiftKey: false,
    isComposing: false,
    keyCode: 0,
    defaultPrevented: false,
    isEditableTarget: false,
    isChatOpen: false,
    isAuthModalOpen: false,
    hasExternalOverlay: false,
    hasPrevWord: true,
    hasNextWord: true,
    ...overrides,
  };
}

describe('WordDetail Keyboard Shortcuts', () => {
  it('resolves pronunciation, mind map, and dictionary lookup shortcuts (case-insensitive)', () => {
    assert.deepStrictEqual(
      resolveWordDetailShortcut(createBaseInput({ key: 'p', code: 'KeyP' })),
      { type: 'pronounce' }
    );
    assert.deepStrictEqual(
      resolveWordDetailShortcut(createBaseInput({ key: 'P', code: 'KeyP' })),
      { type: 'pronounce' }
    );
    assert.deepStrictEqual(
      resolveWordDetailShortcut(createBaseInput({ key: 'm', code: 'KeyM' })),
      { type: 'mind_map' }
    );
    assert.deepStrictEqual(
      resolveWordDetailShortcut(createBaseInput({ key: 'c', code: 'KeyC' })),
      { type: 'dict_cambridge' }
    );
    assert.deepStrictEqual(
      resolveWordDetailShortcut(createBaseInput({ key: 'o', code: 'KeyO' })),
      { type: 'dict_oxford' }
    );
    assert.deepStrictEqual(
      resolveWordDetailShortcut(createBaseInput({ key: 'd', code: 'KeyD' })),
      { type: 'dict_default' }
    );
  });

  it('resolves Spaced Repetition Memory Rating keys 1-4 (top row and numpad)', () => {
    assert.deepStrictEqual(
      resolveWordDetailShortcut(createBaseInput({ key: '1', code: 'Digit1' })),
      { type: 'srs_rate', quality: 1, label: 'Again' }
    );
    assert.deepStrictEqual(
      resolveWordDetailShortcut(createBaseInput({ key: '2', code: 'Digit2' })),
      { type: 'srs_rate', quality: 3, label: 'Hard' }
    );
    assert.deepStrictEqual(
      resolveWordDetailShortcut(createBaseInput({ key: '3', code: 'Digit3' })),
      { type: 'srs_rate', quality: 4, label: 'Good' }
    );
    assert.deepStrictEqual(
      resolveWordDetailShortcut(createBaseInput({ key: '4', code: 'Digit4' })),
      { type: 'srs_rate', quality: 5, label: 'Easy' }
    );
    assert.deepStrictEqual(
      resolveWordDetailShortcut(createBaseInput({ key: '3', code: 'Numpad3' })),
      { type: 'srs_rate', quality: 4, label: 'Good' }
    );
    assert.deepStrictEqual(
      resolveWordDetailShortcut(createBaseInput({ key: '5', code: 'Digit5' })),
      { type: 'none' }
    );
  });

  it('resolves YouGlish play and video replay shortcuts', () => {
    assert.deepStrictEqual(
      resolveWordDetailShortcut(createBaseInput({ key: 'g', code: 'KeyG' })),
      { type: 'play_youglish' }
    );
    assert.deepStrictEqual(
      resolveWordDetailShortcut(createBaseInput({ key: 'G', code: 'KeyG' })),
      { type: 'play_youglish' }
    );
    assert.deepStrictEqual(
      resolveWordDetailShortcut(createBaseInput({ key: 'l', code: 'KeyL' })),
      { type: 'replay_video' }
    );
    assert.deepStrictEqual(
      resolveWordDetailShortcut(createBaseInput({ key: 'L', code: 'KeyL' })),
      { type: 'replay_video' }
    );
    assert.deepStrictEqual(resolveWordDetailShortcut(createBaseInput({ key: 'k', code: 'KeyK' })), { type: 'toggle_video_playback' });
    assert.deepStrictEqual(resolveWordDetailShortcut(createBaseInput({ key: 'K', code: 'KeyK' })), { type: 'toggle_video_playback' });
    assert.deepStrictEqual(resolveWordDetailShortcut(createBaseInput({ key: '[' })), { type: 'previous_video' });
    assert.deepStrictEqual(resolveWordDetailShortcut(createBaseInput({ key: ']' })), { type: 'next_video' });
    assert.deepStrictEqual(resolveWordDetailShortcut(createBaseInput({ key: 'f', code: 'KeyF' })), { type: 'fullscreen_video' });
    assert.deepStrictEqual(
      resolveWordDetailShortcut(createBaseInput({ key: 'g', ctrlKey: true })),
      { type: 'none' }
    );
    assert.deepStrictEqual(
      resolveWordDetailShortcut(createBaseInput({ key: 'l', isEditableTarget: true })),
      { type: 'none' }
    );
    assert.ok(
      WORD_DETAIL_SHORTCUT_HINTS.some(
        (hint) => hint.keys.includes('G') && hint.label.includes('YouGlish')
      )
    );
    assert.ok(
      WORD_DETAIL_SHORTCUT_HINTS.some(
        (hint) => hint.keys.includes('L') && hint.label.includes('Phát lại')
      )
    );
    assert.ok(
      WORD_DETAIL_SHORTCUT_HINTS.some(
        (hint) => hint.keys.includes('K') && hint.label.includes('Phát / tạm dừng')
      )
    );
  });

  it('resolves navigation shortcuts while respecting prev/next availability', () => {
    assert.deepStrictEqual(
      resolveWordDetailShortcut(createBaseInput({ key: 'Escape' })),
      { type: 'back' }
    );
    assert.deepStrictEqual(
      resolveWordDetailShortcut(createBaseInput({ key: 'ArrowRight' })),
      { type: 'next_word' }
    );
    assert.deepStrictEqual(
      resolveWordDetailShortcut(createBaseInput({ key: 'ArrowLeft' })),
      { type: 'prev_word' }
    );
    assert.deepStrictEqual(
      resolveWordDetailShortcut(
        createBaseInput({ key: 'ArrowRight', hasNextWord: false })
      ),
      { type: 'none' }
    );
    assert.deepStrictEqual(
      resolveWordDetailShortcut(
        createBaseInput({ key: 'ArrowLeft', hasPrevWord: false })
      ),
      { type: 'none' }
    );
  });

  it('ignores shortcuts when modifiers, IME composition, editable inputs, or overlays are active', () => {
    assert.deepStrictEqual(
      resolveWordDetailShortcut(createBaseInput({ key: 'c', ctrlKey: true })),
      { type: 'none' }
    );
    assert.deepStrictEqual(
      resolveWordDetailShortcut(createBaseInput({ key: 'p', metaKey: true })),
      { type: 'none' }
    );
    assert.deepStrictEqual(
      resolveWordDetailShortcut(createBaseInput({ key: 'm', altKey: true })),
      { type: 'none' }
    );
    assert.deepStrictEqual(
      resolveWordDetailShortcut(createBaseInput({ key: 'P', shiftKey: true })),
      { type: 'none' }
    );
    assert.deepStrictEqual(
      resolveWordDetailShortcut(createBaseInput({ key: 'p', isComposing: true })),
      { type: 'none' }
    );
    assert.deepStrictEqual(
      resolveWordDetailShortcut(createBaseInput({ key: '1', keyCode: 229 })),
      { type: 'none' }
    );
    assert.deepStrictEqual(
      resolveWordDetailShortcut(createBaseInput({ key: '2', defaultPrevented: true })),
      { type: 'none' }
    );
    assert.deepStrictEqual(
      resolveWordDetailShortcut(createBaseInput({ key: 'p', isEditableTarget: true })),
      { type: 'none' }
    );
    assert.deepStrictEqual(
      resolveWordDetailShortcut(createBaseInput({ key: 'm', isChatOpen: true })),
      { type: 'none' }
    );
    assert.deepStrictEqual(
      resolveWordDetailShortcut(createBaseInput({ key: 'o', isAuthModalOpen: true })),
      { type: 'none' }
    );
    assert.deepStrictEqual(
      resolveWordDetailShortcut(createBaseInput({ key: '1', hasExternalOverlay: true })),
      { type: 'none' }
    );
  });

  it('keeps SRS rating options and shortcut hints aligned', () => {
    assert.deepStrictEqual(
      SRS_RATING_OPTIONS.map((o) => [o.shortcutKey, o.quality, o.label]),
      [
        ['1', 1, 'Again'],
        ['2', 3, 'Hard'],
        ['3', 4, 'Good'],
        ['4', 5, 'Easy'],
      ]
    );
    assert.ok(WORD_DETAIL_SHORTCUT_HINTS.length >= 6);
  });
});
