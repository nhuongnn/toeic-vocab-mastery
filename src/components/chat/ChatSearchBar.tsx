'use client';

import React from 'react';
import { Search, ChevronUp, ChevronDown, X } from 'lucide-react';
import { normalizeChatSearchQuery } from '@/lib/chat-search';

interface ChatSearchBarProps {
  isOpen: boolean;
  query: string;
  onQueryChange: (query: string) => void;
  activeMatchIndex: number;
  totalMatches: number;
  onPrev: () => void;
  onNext: () => void;
  onClose: () => void;
  inputRef?: React.RefObject<HTMLInputElement | null>;
  compact?: boolean;
}

/** Sticky in-conversation search toolbar with match counter and prev/next navigation. */
export function ChatSearchBar({
  isOpen,
  query,
  onQueryChange,
  activeMatchIndex,
  totalMatches,
  onPrev,
  onNext,
  onClose,
  inputRef,
  compact = false,
}: ChatSearchBarProps) {
  if (!isOpen) return null;

  const hasQuery = normalizeChatSearchQuery(query).length > 0;

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      onClose();
      return;
    }
    if (e.key === 'Enter' && totalMatches > 0) {
      e.preventDefault();
      if (e.shiftKey) {
        onPrev();
      } else {
        onNext();
      }
    }
  };

  return (
    <div
      className={`flex items-center gap-1.5 border-b border-slate-800 bg-slate-950/95 shrink-0 animate-in fade-in slide-in-from-top-1 duration-150 ${
        compact ? 'px-2.5 py-2' : 'px-3 sm:px-6 py-2'
      }`}
      onDoubleClick={(e) => e.stopPropagation()}
    >
      <div className="relative flex-1 min-w-0 flex items-center">
        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 pointer-events-none" />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={compact ? 'Tìm từ trong chat...' : 'Tìm kiếm từ trong cuộc hội thoại này...'}
          aria-label="Tìm kiếm từ trong cuộc hội thoại"
          autoFocus
          className="w-full bg-slate-900 border border-slate-700/80 focus:border-indigo-500 rounded-xl pl-8 pr-7 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none transition-colors"
        />
        {query && (
          <button
            type="button"
            onClick={() => {
              onQueryChange('');
              inputRef?.current?.focus();
            }}
            className="absolute right-2 p-0.5 rounded-md text-slate-400 hover:text-slate-200 transition-colors"
            title="Xóa từ khóa"
            aria-label="Xóa từ khóa"
          >
            <X className="w-3 h-3" />
          </button>
        )}
      </div>

      {hasQuery && (
        <span
          className={`px-2 py-1 rounded-lg text-[11px] font-semibold tabular-nums shrink-0 border ${
            totalMatches > 0
              ? 'bg-indigo-500/15 border-indigo-500/30 text-indigo-300'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
          }`}
          aria-live="polite"
        >
          {totalMatches > 0 ? `${activeMatchIndex + 1}/${totalMatches}` : '0 kết quả'}
        </span>
      )}

      <div className="flex items-center gap-0.5 shrink-0">
        <button
          type="button"
          onClick={onPrev}
          disabled={totalMatches === 0}
          className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 disabled:opacity-35 disabled:pointer-events-none transition-colors"
          title="Kết quả trước (Shift + Enter)"
          aria-label="Kết quả trước"
        >
          <ChevronUp className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={onNext}
          disabled={totalMatches === 0}
          className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 disabled:opacity-35 disabled:pointer-events-none transition-colors"
          title="Kết quả tiếp theo (Enter)"
          aria-label="Kết quả tiếp theo"
        >
          <ChevronDown className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors ml-0.5"
          title="Đóng tìm kiếm (Esc)"
          aria-label="Đóng tìm kiếm"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
