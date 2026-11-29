import { RoleplayConversation } from '@/types/roleplay';
import {
  enforceConversationLimit,
  formatConversationTime,
} from '../conversation-history';

export const CHAT_ROOM_HISTORY_KEY = 'toeic_chat_room_history_v1';
export const MAX_CHAT_ROOM_CONVERSATIONS = 10;

export { formatConversationTime };

/**
 * Generate a unique ID for a chat room conversation session.
 */
export function generateConversationId(): string {
  const timestamp = Date.now();
  const randomStr = Math.random().toString(36).substring(2, 9);
  return `conv_${timestamp}_${randomStr}`;
}

function dispatchChatRoomHistoryUpdated(history: RoleplayConversation[]): void {
  window.dispatchEvent(
    new CustomEvent('chat-room-history-updated', { detail: history })
  );
}

/**
 * Retrieve chat room conversation history (all saved conversations + up to 10 most recent unsaved).
 */
export function getChatRoomHistory(): RoleplayConversation[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(CHAT_ROOM_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    return enforceConversationLimit(parsed, MAX_CHAT_ROOM_CONVERSATIONS);
  } catch (err) {
    console.error('Failed to load chat room history from localStorage:', err);
    return [];
  }
}

/**
 * Get a specific conversation by ID.
 */
export function getChatRoomConversationById(id: string): RoleplayConversation | null {
  const history = getChatRoomHistory();
  return history.find((conv) => conv.id === id) || null;
}

/**
 * Retrieve chat room conversations created today.
 */
export function getTodayConversations(): RoleplayConversation[] {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const day = now.getDate();

  return getChatRoomHistory().filter((conv) => {
    const date = new Date(conv.createdAt);
    return (
      date.getFullYear() === year &&
      date.getMonth() === month &&
      date.getDate() === day
    );
  });
}

/**
 * Save or update a conversation in history.
 * Preserves all saved (`isSaved`) conversations and caps unsaved conversations at 10 most recent.
 */
export function saveChatRoomConversation(
  conversation: RoleplayConversation
): RoleplayConversation[] {
  if (typeof window === 'undefined') return [];
  try {
    const existing = getChatRoomHistory();
    const prev = existing.find((item) => item.id === conversation.id);
    const nextConversation: RoleplayConversation = {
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
      MAX_CHAT_ROOM_CONVERSATIONS
    );

    localStorage.setItem(CHAT_ROOM_HISTORY_KEY, JSON.stringify(updated));
    dispatchChatRoomHistoryUpdated(updated);

    return updated;
  } catch (err) {
    console.error('Failed to save chat room conversation to localStorage:', err);
    return [];
  }
}

/**
 * Toggle or explicitly set the saved status of a chat room conversation.
 * Saved conversations are excluded from the 10-recent-conversation limit.
 */
export function toggleSaveChatRoomConversation(
  id: string,
  forceSaved?: boolean
): RoleplayConversation[] {
  if (typeof window === 'undefined') return [];
  try {
    const existing = getChatRoomHistory();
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

    const updated = enforceConversationLimit(mapped, MAX_CHAT_ROOM_CONVERSATIONS);
    localStorage.setItem(CHAT_ROOM_HISTORY_KEY, JSON.stringify(updated));
    dispatchChatRoomHistoryUpdated(updated);

    return updated;
  } catch (err) {
    console.error('Failed to toggle save state for chat room conversation:', err);
    return [];
  }
}

/**
 * Delete a specific conversation by ID.
 */
export function deleteChatRoomConversation(id: string): RoleplayConversation[] {
  if (typeof window === 'undefined') return [];
  try {
    const existing = getChatRoomHistory();
    const updated = existing.filter((item) => item.id !== id);

    localStorage.setItem(CHAT_ROOM_HISTORY_KEY, JSON.stringify(updated));
    dispatchChatRoomHistoryUpdated(updated);

    return updated;
  } catch (err) {
    console.error('Failed to delete chat room conversation from localStorage:', err);
    return [];
  }
}

/**
 * Rename a specific chat room conversation by ID.
 */
export function renameChatRoomConversation(
  id: string,
  newTitle: string
): RoleplayConversation[] {
  if (typeof window === 'undefined') return [];
  try {
    const trimmed = newTitle.trim();
    if (!trimmed) return getChatRoomHistory();

    const existing = getChatRoomHistory();
    const updated = existing.map((item) => {
      if (item.id === id) {
        return {
          ...item,
          title: trimmed,
        };
      }
      return item;
    });

    localStorage.setItem(CHAT_ROOM_HISTORY_KEY, JSON.stringify(updated));
    dispatchChatRoomHistoryUpdated(updated);

    return updated;
  } catch (err) {
    console.error('Failed to rename chat room conversation in localStorage:', err);
    return [];
  }
}

/**
 * Clear chat room conversations.
 * When `options.keepSaved` is true, preserves saved conversations and removes only unsaved ones.
 */
export function clearAllChatRoomHistory(options?: {
  keepSaved?: boolean;
}): RoleplayConversation[] {
  if (typeof window === 'undefined') return [];
  try {
    if (options?.keepSaved) {
      const remaining = getChatRoomHistory().filter((item) => Boolean(item.isSaved));
      localStorage.setItem(CHAT_ROOM_HISTORY_KEY, JSON.stringify(remaining));
      dispatchChatRoomHistoryUpdated(remaining);
      return remaining;
    }

    localStorage.removeItem(CHAT_ROOM_HISTORY_KEY);
    dispatchChatRoomHistoryUpdated([]);
    return [];
  } catch (err) {
    console.error('Failed to clear chat room history:', err);
    return [];
  }
}
