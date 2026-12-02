'use client';

import { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import {
  buildConversationSearchIndex,
  getNextMatchIndex,
  SearchableChatMessage,
} from '@/lib/chat-search';

interface UseChatSearchOptions {
  messages: SearchableChatMessage[];
  containerRef: React.RefObject<HTMLDivElement | null>;
  resetKey?: string | number | null;
}

/** Manage in-conversation word search state, match indexing, and scroll-to-match navigation. */
export function useChatSearch({
  messages,
  containerRef,
  resetKey,
}: UseChatSearchOptions) {
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchQuery, setSearchQueryState] = useState('');
  const [matchCursorState, setMatchCursorState] = useState<{
    resetKey: string | number | null | undefined;
    index: number;
  }>({ resetKey, index: 0 });
  const searchInputRef = useRef<HTMLInputElement>(null);

  const searchIndex = useMemo(
    () => buildConversationSearchIndex(messages, searchQuery),
    [messages, searchQuery]
  );

  const totalMatches = searchIndex.totalMatches;
  const rawActiveMatchIndex =
    matchCursorState.resetKey === resetKey ? matchCursorState.index : 0;
  const clampedActiveMatchIndex =
    totalMatches > 0 ? Math.min(rawActiveMatchIndex, totalMatches - 1) : 0;

  const focusSearchInput = useCallback(() => {
    requestAnimationFrame(() => {
      searchInputRef.current?.focus();
      searchInputRef.current?.select();
    });
  }, []);

  const openSearch = useCallback(() => {
    setIsSearchOpen(true);
    focusSearchInput();
  }, [focusSearchInput]);

  const closeSearch = useCallback(() => {
    setIsSearchOpen(false);
    setSearchQueryState('');
    setMatchCursorState({ resetKey, index: 0 });
  }, [resetKey]);

  const toggleSearch = useCallback(() => {
    if (isSearchOpen) {
      closeSearch();
    } else {
      openSearch();
    }
  }, [isSearchOpen, closeSearch, openSearch]);

  const setSearchQuery = useCallback(
    (nextQuery: string) => {
      setSearchQueryState(nextQuery);
      setMatchCursorState({ resetKey, index: 0 });
    },
    [resetKey]
  );

  const goToNextMatch = useCallback(() => {
    setMatchCursorState((prev) => {
      const current = prev.resetKey === resetKey ? prev.index : 0;
      return {
        resetKey,
        index: getNextMatchIndex(current, totalMatches, 'next'),
      };
    });
  }, [resetKey, totalMatches]);

  const goToPrevMatch = useCallback(() => {
    setMatchCursorState((prev) => {
      const current = prev.resetKey === resetKey ? prev.index : 0;
      return {
        resetKey,
        index: getNextMatchIndex(current, totalMatches, 'prev'),
      };
    });
  }, [resetKey, totalMatches]);

  const handleContainerKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        e.stopPropagation();
        openSearch();
      }
    },
    [openSearch]
  );

  // Scroll the active match highlight into view inside the messages container
  useEffect(() => {
    if (!isSearchOpen || !searchIndex.query || totalMatches === 0) return;

    const container = containerRef.current;
    if (!container) return;

    const target = container.querySelector<HTMLElement>(
      `[data-chat-search-idx="${clampedActiveMatchIndex}"]`
    );
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [
    isSearchOpen,
    searchIndex.query,
    totalMatches,
    clampedActiveMatchIndex,
    containerRef,
  ]);

  return {
    isSearchOpen,
    openSearch,
    closeSearch,
    toggleSearch,
    searchQuery,
    setSearchQuery,
    activeMatchIndex: clampedActiveMatchIndex,
    totalMatches,
    byMessageId: searchIndex.byMessageId,
    matchedMessageIds: searchIndex.matchedMessageIds,
    goToNextMatch,
    goToPrevMatch,
    searchInputRef,
    handleContainerKeyDown,
  };
}
