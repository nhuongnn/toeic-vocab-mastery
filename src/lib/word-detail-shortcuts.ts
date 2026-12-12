export type WordDetailShortcutAction =
  | { type: 'none' }
  | { type: 'back' }
  | { type: 'prev_word' }
  | { type: 'next_word' }
  | { type: 'pronounce' }
  | { type: 'translate_vi' }
  | { type: 'translate_mindset' }
  | { type: 'translate_sentences' }
  | { type: 'mind_map' }
  | { type: 'dict_cambridge' }
  | { type: 'dict_oxford' }
  | { type: 'dict_default' }
  | { type: 'content_tab'; tab: 'meaning' | 'mindset' | 'usage' | 'immersion' | 'toeic'; label: string }
  | { type: 'play_youglish' }
  | { type: 'replay_video' }
  | { type: 'toggle_video_playback' }
  | { type: 'previous_video' }
  | { type: 'next_video' }
  | { type: 'fullscreen_video' }
  | { type: 'srs_rate'; quality: 1 | 3 | 4 | 5; label: string };

export interface WordDetailShortcutInput {
  key: string;
  code?: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
  isComposing?: boolean;
  keyCode?: number;
  defaultPrevented?: boolean;
  isEditableTarget: boolean;
  isChatOpen: boolean;
  isAuthModalOpen: boolean;
  hasExternalOverlay: boolean;
  hasPrevWord: boolean;
  hasNextWord: boolean;
}

export interface SrsRatingOption {
  quality: 1 | 3 | 4 | 5;
  shortcutKey: '1' | '2' | '3' | '4';
  label: string;
  description: string;
  tone: 'rose' | 'amber' | 'indigo' | 'emerald';
}

export const SRS_RATING_OPTIONS: readonly SrsRatingOption[] = [
  {
    quality: 1,
    shortcutKey: '1',
    label: 'Again',
    description: '1 day review',
    tone: 'rose',
  },
  {
    quality: 3,
    shortcutKey: '2',
    label: 'Hard',
    description: 'Recalled with effort',
    tone: 'amber',
  },
  {
    quality: 4,
    shortcutKey: '3',
    label: 'Good',
    description: 'Hesitated slightly',
    tone: 'indigo',
  },
  {
    quality: 5,
    shortcutKey: '4',
    label: 'Easy',
    description: 'Instant recall',
    tone: 'emerald',
  },
] as const;

export interface WordDetailShortcutHint {
  keys: string[];
  label: string;
}

export const WORD_DETAIL_SHORTCUT_HINTS: readonly WordDetailShortcutHint[] = [
  { keys: ['P'], label: 'Phát âm' },
  { keys: ['Y'], label: 'Dịch How The Word Evolved sang tiếng Việt' },
  { keys: ['X'], label: 'Dịch Native Speaker Mindset sang tiếng Việt' },
  { keys: ['R'], label: 'Dịch/ẩn nhóm câu ví dụ đang chọn' },
  { keys: ['M'], label: 'Mind Map' },
  { keys: ['C'], label: 'Cambridge' },
  { keys: ['O'], label: 'Oxford' },
  { keys: ['D'], label: 'Từ điển mặc định' },
  { keys: ['N'], label: 'Nghĩa & phát âm' },
  { keys: ['T'], label: 'Tư duy bản xứ' },
  { keys: ['V'], label: 'Ví dụ & họ từ' },
  { keys: ['I'], label: 'Video' },
  { keys: ['G'], label: 'Phát video YouGlish' },
  { keys: ['L'], label: 'Phát lại video' },
  { keys: ['K'], label: 'Phát / tạm dừng video YouGlish' },
  { keys: ['[', ']'], label: 'Video trước / sau' },
  { keys: ['F'], label: 'Toàn màn hình video' },
  { keys: ['A'], label: 'TOEIC & AI' },
  { keys: ['1-4'], label: 'Đánh giá SRS' },
  { keys: ['←', '→'], label: 'Từ trước / sau' },
  { keys: ['Esc'], label: 'Quay lại' },
] as const;

/**
 * Resolves a keyboard event on the WordDetail screen into a single semantic action,
 * guarding against editable inputs, modifier keys, IME composition, and active overlays.
 */
export function resolveWordDetailShortcut(
  input: WordDetailShortcutInput
): WordDetailShortcutAction {
  if (
    input.defaultPrevented ||
    input.isComposing ||
    input.keyCode === 229 ||
    input.ctrlKey ||
    input.metaKey ||
    input.altKey ||
    input.isEditableTarget ||
    input.isChatOpen ||
    input.isAuthModalOpen ||
    input.hasExternalOverlay
  ) {
    return { type: 'none' };
  }

  if (input.shiftKey) {
    return { type: 'none' };
  }

  if (input.key === 'Escape') {
    return { type: 'back' };
  }

  if (input.key === 'ArrowRight') {
    return input.hasNextWord ? { type: 'next_word' } : { type: 'none' };
  }

  if (input.key === 'ArrowLeft') {
    return input.hasPrevWord ? { type: 'prev_word' } : { type: 'none' };
  }

  const lowerKey = input.key.toLowerCase();

  switch (lowerKey) {
    case 'p':
      return { type: 'pronounce' };
    case 'y':
      return { type: 'translate_vi' };
    case 'x':
      return { type: 'translate_mindset' };
    case 't':
      return { type: 'content_tab', tab: 'mindset', label: 'Tư duy bản xứ' };
    case 'r':
      return { type: 'translate_sentences' };
    case 'm':
      return { type: 'mind_map' };
    case 'c':
      return { type: 'dict_cambridge' };
    case 'o':
      return { type: 'dict_oxford' };
    case 'd':
      return { type: 'dict_default' };
    case 'n':
      return { type: 'content_tab', tab: 'meaning', label: 'Nghĩa & phát âm' };
    case 'v':
      return { type: 'content_tab', tab: 'usage', label: 'Ví dụ & họ từ' };
    case 'i':
      return { type: 'content_tab', tab: 'immersion', label: 'Video' };
    case 'g':
      return { type: 'play_youglish' };
    case 'l':
      return { type: 'replay_video' };
    case 'k':
      return { type: 'toggle_video_playback' };
    case '[':
      return { type: 'previous_video' };
    case ']':
      return { type: 'next_video' };
    case 'f':
      return { type: 'fullscreen_video' };
    case 'a':
      return { type: 'content_tab', tab: 'toeic', label: 'TOEIC & AI' };
  }

  const digit = resolveDigit1To4(input.key, input.code);
  if (digit !== null) {
    const matched = SRS_RATING_OPTIONS[digit - 1];
    if (matched) {
      return {
        type: 'srs_rate',
        quality: matched.quality,
        label: matched.label,
      };
    }
  }

  return { type: 'none' };
}

function resolveDigit1To4(key: string, code?: string): number | null {
  if (key >= '1' && key <= '4') {
    return parseInt(key, 10);
  }
  if (code && /^Digit([1-4])$/.test(code)) {
    return parseInt(code.replace('Digit', ''), 10);
  }
  if (code && /^Numpad([1-4])$/.test(code)) {
    return parseInt(code.replace('Numpad', ''), 10);
  }
  return null;
}
