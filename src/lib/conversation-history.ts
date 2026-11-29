export interface HistorableConversation {
  id: string;
  updatedAt?: number;
  isSaved?: boolean;
  savedAt?: number;
  savedUpdatedAt?: number;
}

/**
 * Enforce the recent-conversation limit ONLY on unsaved conversations.
 * Conversations with `isSaved === true` are preserved indefinitely and
 * are not counted toward `maxRecent`.
 */
export function enforceConversationLimit<T extends HistorableConversation>(
  conversations: T[],
  maxRecent: number
): T[] {
  if (!Array.isArray(conversations)) return [];

  const valid = conversations.filter((c) => Boolean(c && c.id));
  const saved = valid.filter((c) => Boolean(c.isSaved));
  const recent = valid
    .filter((c) => !c.isSaved)
    .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
    .slice(0, maxRecent);

  return [...saved, ...recent].sort(
    (a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)
  );
}

/**
 * Count saved and unsaved (recent) conversations separately.
 */
export function getConversationCounts<T extends { isSaved?: boolean }>(
  conversations: T[]
): { savedCount: number; recentCount: number; totalCount: number } {
  if (!Array.isArray(conversations)) {
    return { savedCount: 0, recentCount: 0, totalCount: 0 };
  }
  const savedCount = conversations.filter((c) => Boolean(c?.isSaved)).length;
  const recentCount = conversations.length - savedCount;
  return {
    savedCount,
    recentCount,
    totalCount: conversations.length,
  };
}

/**
 * Merge `isSaved` and `savedAt` state across two versions of the same conversation
 * (e.g., cross-device sync or localStorage merge).
 */
export function mergeConversationSavedState<
  T extends {
    isSaved?: boolean;
    savedAt?: number;
    savedUpdatedAt?: number;
    updatedAt?: number;
  }
>(
  existing: T,
  incoming: T,
  newer: T
): { isSaved?: boolean; savedAt?: number; savedUpdatedAt?: number } {
  if (existing.isSaved === true && incoming.isSaved === undefined) {
    return {
      isSaved: true,
      ...(existing.savedAt ? { savedAt: existing.savedAt } : {}),
      ...(existing.savedUpdatedAt ? { savedUpdatedAt: existing.savedUpdatedAt } : {}),
    };
  }
  if (incoming.isSaved === true && existing.isSaved === undefined) {
    return {
      isSaved: true,
      ...(incoming.savedAt ? { savedAt: incoming.savedAt } : {}),
      ...(incoming.savedUpdatedAt ? { savedUpdatedAt: incoming.savedUpdatedAt } : {}),
    };
  }
  if (existing.isSaved !== incoming.isSaved) {
    const incomingTimestamp =
      incoming.savedUpdatedAt || incoming.savedAt || incoming.updatedAt || 0;
    const existingTimestamp =
      existing.savedUpdatedAt || existing.savedAt || existing.updatedAt || 0;
    const picked = incomingTimestamp >= existingTimestamp ? incoming : existing;
    return {
      isSaved: picked.isSaved,
      ...(picked.isSaved && picked.savedAt ? { savedAt: picked.savedAt } : {}),
      ...(picked.savedUpdatedAt ? { savedUpdatedAt: picked.savedUpdatedAt } : {}),
    };
  }
  if (newer.isSaved) {
    const maxSavedAt = Math.max(existing.savedAt || 0, incoming.savedAt || 0);
    const maxSavedUpdatedAt = Math.max(
      existing.savedUpdatedAt || 0,
      incoming.savedUpdatedAt || 0
    );
    return {
      isSaved: true,
      ...(maxSavedAt > 0 ? { savedAt: maxSavedAt } : {}),
      ...(maxSavedUpdatedAt > 0 ? { savedUpdatedAt: maxSavedUpdatedAt } : {}),
    };
  }
  const maxSavedUpdatedAt = Math.max(
    existing.savedUpdatedAt || 0,
    incoming.savedUpdatedAt || 0
  );
  return {
    ...(newer.isSaved === false ? { isSaved: false } : {}),
    ...(maxSavedUpdatedAt > 0 ? { savedUpdatedAt: maxSavedUpdatedAt } : {}),
  };
}

/**
 * Format a timestamp into human-readable Vietnamese relative/absolute time.
 */
export function formatConversationTime(timestamp: number): string {
  if (!timestamp) return '';
  const now = Date.now();
  const diffSec = Math.floor((now - timestamp) / 1000);

  if (diffSec < 60) return 'Vừa xong';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} phút trước`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours} giờ trước`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays} ngày trước`;

  const date = new Date(timestamp);
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = date.getFullYear();

  return `${hours}:${minutes} ${day}/${month}/${year}`;
}
