'use client';

import React from 'react';
import { splitTextWithSearchMatches } from '@/lib/chat-search';

interface HighlightedTextProps {
  text: string;
  query?: string;
  startMatchIndex?: number;
  activeMatchIndex?: number;
  variant?: 'default' | 'on-primary';
}

/** Render plain text with case-insensitive search match highlights and deterministic match indices. */
export function HighlightedText({
  text,
  query = '',
  startMatchIndex = 0,
  activeMatchIndex = -1,
  variant = 'default',
}: HighlightedTextProps) {
  if (!text) return null;

  if (!query.trim()) {
    return <>{text}</>;
  }

  const { segments } = splitTextWithSearchMatches(text, query, startMatchIndex);

  return (
    <>
      {segments.map((segment, idx) => {
        if (!segment.isMatch) {
          return <React.Fragment key={idx}>{segment.text}</React.Fragment>;
        }

        const isActive = segment.matchIndex === activeMatchIndex;
        const highlightClass =
          variant === 'on-primary'
            ? isActive
              ? 'chat-search-highlight-on-primary-active'
              : 'chat-search-highlight-on-primary'
            : isActive
            ? 'chat-search-highlight-active'
            : 'chat-search-highlight';

        return (
          <mark
            key={`${idx}-${segment.matchIndex}`}
            data-chat-search-idx={segment.matchIndex}
            className={highlightClass}
          >
            {segment.text}
          </mark>
        );
      })}
    </>
  );
}
