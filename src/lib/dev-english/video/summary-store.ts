import type { VideoSummary } from '@/types/dev-english';

/** Summaries seen in this browser. They are also shared through the database, unless the captions were pasted. */

const PREFIX = 'dev_english_summary:';

export function readStoredSummary(videoId: string): VideoSummary {
  try {
    const stored = JSON.parse(localStorage.getItem(PREFIX + videoId) ?? 'null') as VideoSummary | null;
    if (stored && typeof stored.parts === 'object') return stored;
  } catch {
    // Damaged or not allowed: it can be made again.
  }
  return { parts: {} };
}

export function storeSummary(videoId: string, summary: VideoSummary) {
  try {
    localStorage.setItem(PREFIX + videoId, JSON.stringify(summary));
  } catch (err) {
    console.warn('[Dev English] Không lưu được bản tóm tắt:', err);
  }
}

export function removeStoredSummary(videoId: string) {
  try {
    localStorage.removeItem(PREFIX + videoId);
  } catch {
    // Nothing was stored then.
  }
}
