import { AiTutorConversation } from './types';
import {
  enforceConversationLimit,
  formatConversationTime,
} from '../conversation-history';

export const MAX_AI_TUTOR_CONVERSATIONS = 10;

export { formatConversationTime };

/**
 * Returns the localStorage key scoped to the specific user.
 */
export function getAiTutorHistoryKey(userId: string): string {
  return `toeic_ai_tutor_history_${userId}`;
}

/**
 * Generate a unique ID for an AI tutor conversation session.
 */
export function generateTutorConversationId(): string {
  const timestamp = Date.now();
  const randomStr = Math.random().toString(36).substring(2, 9);
  return `tutor_conv_${timestamp}_${randomStr}`;
}

function dispatchAiTutorHistoryUpdated(
  userId: string,
  history: AiTutorConversation[]
): void {
  window.dispatchEvent(
    new CustomEvent('ai-tutor-history-updated', {
      detail: { userId, history },
    })
  );
}

/**
 * Retrieve AI tutor history for a specific user (all saved conversations + up to 10 most recent unsaved).
 * Strictly returns an empty array if user is not logged in (!userId).
 */
export function getAiTutorHistory(userId?: string | null): AiTutorConversation[] {
  if (typeof window === 'undefined' || !userId) return [];
  try {
    const raw = localStorage.getItem(getAiTutorHistoryKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    return enforceConversationLimit(parsed, MAX_AI_TUTOR_CONVERSATIONS);
  } catch (err) {
    console.error('Failed to load AI tutor history from localStorage:', err);
    return [];
  }
}

/**
 * Get a specific conversation by ID for a user.
 */
export function getAiTutorConversationById(
  userId: string | null | undefined,
  id: string
): AiTutorConversation | null {
  if (!userId) return null;
  const history = getAiTutorHistory(userId);
  return history.find((conv) => conv.id === id) || null;
}

/**
 * Save or update a conversation in history for a specific user.
 * STRICT: Does NOT save if user is not logged in (!userId).
 * Automatically preserves all saved (`isSaved`) conversations and caps unsaved ones at MAX_AI_TUTOR_CONVERSATIONS (10).
 */
export function saveAiTutorConversation(
  userId: string | null | undefined,
  conversation: AiTutorConversation
): AiTutorConversation[] {
  if (typeof window === 'undefined' || !userId) return [];
  try {
    const existing = getAiTutorHistory(userId);
    const prev = existing.find((item) => item.id === conversation.id);
    const nextConversation: AiTutorConversation = {
      ...conversation,
      ...(conversation.isSaved === undefined && prev?.isSaved !== undefined
        ? {
            isSaved: prev.isSaved,
            ...(prev.savedAt ? { savedAt: prev.savedAt } : {}),
            ...(prev.savedUpdatedAt ? { savedUpdatedAt: prev.savedUpdatedAt } : {}),
          }
        : {}),
    };

    const filtered = existing.filter((item) => item.id !== conversation.id);
    const updated = enforceConversationLimit(
      [nextConversation, ...filtered],
      MAX_AI_TUTOR_CONVERSATIONS
    );

    localStorage.setItem(getAiTutorHistoryKey(userId), JSON.stringify(updated));
    dispatchAiTutorHistoryUpdated(userId, updated);

    return updated;
  } catch (err) {
    console.error('Failed to save AI tutor conversation to localStorage:', err);
    return [];
  }
}

/**
 * Toggle or explicitly set the saved status of a conversation for a user.
 * Saved conversations are never counted toward the 10-recent-conversation limit.
 */
export function toggleSaveAiTutorConversation(
  userId: string | null | undefined,
  id: string,
  forceSaved?: boolean
): AiTutorConversation[] {
  if (typeof window === 'undefined' || !userId) return [];
  try {
    const existing = getAiTutorHistory(userId);
    let changed = false;
    const mapped = existing.map((item) => {
      if (item.id !== id) return item;
      changed = true;
      const nextSaved = typeof forceSaved === 'boolean' ? forceSaved : !item.isSaved;
      const now = Date.now();
      return {
        ...item,
        isSaved: nextSaved,
        savedAt: nextSaved ? item.savedAt || now : undefined,
        savedUpdatedAt: now,
      };
    });

    if (!changed) return existing;

    const updated = enforceConversationLimit(mapped, MAX_AI_TUTOR_CONVERSATIONS);
    localStorage.setItem(getAiTutorHistoryKey(userId), JSON.stringify(updated));
    dispatchAiTutorHistoryUpdated(userId, updated);

    return updated;
  } catch (err) {
    console.error('Failed to toggle save state for AI tutor conversation:', err);
    return [];
  }
}

/**
 * Rename a specific conversation by ID for a user.
 */
export function renameAiTutorConversation(
  userId: string | null | undefined,
  id: string,
  newTitle: string
): AiTutorConversation[] {
  if (typeof window === 'undefined' || !userId) return [];
  try {
    const trimmed = newTitle.trim();
    if (!trimmed) return getAiTutorHistory(userId);

    const existing = getAiTutorHistory(userId);
    const updated = existing.map((item) => {
      if (item.id === id) {
        return {
          ...item,
          title: trimmed,
        };
      }
      return item;
    });

    localStorage.setItem(getAiTutorHistoryKey(userId), JSON.stringify(updated));
    dispatchAiTutorHistoryUpdated(userId, updated);

    return updated;
  } catch (err) {
    console.error('Failed to rename AI tutor conversation in localStorage:', err);
    return [];
  }
}

/**
 * Delete a specific conversation by ID for a user.
 */
export function deleteAiTutorConversation(
  userId: string | null | undefined,
  id: string
): AiTutorConversation[] {
  if (typeof window === 'undefined' || !userId) return [];
  try {
    const existing = getAiTutorHistory(userId);
    const updated = existing.filter((item) => item.id !== id);

    localStorage.setItem(getAiTutorHistoryKey(userId), JSON.stringify(updated));
    dispatchAiTutorHistoryUpdated(userId, updated);

    return updated;
  } catch (err) {
    console.error('Failed to delete AI tutor conversation from localStorage:', err);
    return [];
  }
}

/**
 * Clear AI tutor conversations for a user.
 * When `options.keepSaved` is true, preserves saved conversations and removes only unsaved ones.
 */
export function clearAllAiTutorHistory(
  userId?: string | null,
  options?: { keepSaved?: boolean }
): AiTutorConversation[] {
  if (typeof window === 'undefined' || !userId) return [];
  try {
    if (options?.keepSaved) {
      const remaining = getAiTutorHistory(userId).filter((item) => Boolean(item.isSaved));
      localStorage.setItem(getAiTutorHistoryKey(userId), JSON.stringify(remaining));
      dispatchAiTutorHistoryUpdated(userId, remaining);
      return remaining;
    }

    localStorage.removeItem(getAiTutorHistoryKey(userId));
    dispatchAiTutorHistoryUpdated(userId, []);
    return [];
  } catch (err) {
    console.error('Failed to clear AI tutor history:', err);
    return [];
  }
}
