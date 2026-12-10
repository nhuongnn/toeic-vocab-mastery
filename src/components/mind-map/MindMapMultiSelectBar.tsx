'use client';

import React from 'react';
import { ArrowLeftRight, X, AlertCircle } from 'lucide-react';
import { SelectedCompareNodeItem } from '@/hooks/useMindMapSelection';

interface MindMapMultiSelectBarProps {
  entries: SelectedCompareNodeItem[];
  notice?: string | null;
  onRemoveNode: (nodeId: string) => void;
  onClear: () => void;
}

export function MindMapMultiSelectBar({
  entries,
  notice,
  onRemoveNode,
  onClear,
}: MindMapMultiSelectBarProps) {
  if (entries.length === 0 && !notice) return null;

  return (
    <div className="pointer-events-none absolute top-3 left-3 right-3 z-20 flex flex-col items-start gap-2">
      {entries.length > 0 && (
        <div className="pointer-events-auto max-w-full flex flex-wrap items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900/95 backdrop-blur-md border border-indigo-500/35 shadow-xl text-xs">
          <span className="inline-flex items-center gap-1.5 font-bold text-indigo-300 mr-1">
            <ArrowLeftRight className="w-3.5 h-3.5 shrink-0" />
            <span>
              {entries.length >= 2
                ? `Đang so sánh ${entries.length} từ:`
                : 'Đã chọn 1 từ (Ctrl+Click thêm từ nữa để so sánh):'}
            </span>
          </span>

          {entries.map((entry, idx) => (
            <span
              key={entry.node.id}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-indigo-500/15 border border-indigo-500/30 text-indigo-200 font-semibold"
            >
              <span className="text-[10px] font-mono text-indigo-400">{idx + 1}.</span>
              <span className="max-w-[130px] truncate">{entry.word}</span>
              <button
                type="button"
                onClick={() => onRemoveNode(entry.node.id)}
                className="p-0.5 rounded hover:bg-indigo-500/30 text-indigo-300 hover:text-white transition-colors"
                title={`Bỏ chọn "${entry.word}"`}
                aria-label={`Bỏ chọn ${entry.word}`}
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          ))}

          <button
            type="button"
            onClick={onClear}
            className="ml-1 px-2 py-0.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-semibold text-slate-300 hover:text-white transition-colors"
          >
            Xóa chọn
          </button>
        </div>
      )}

      {notice && (
        <div className="pointer-events-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-950/90 border border-amber-500/35 text-amber-200 text-xs shadow-lg">
          <AlertCircle className="w-3.5 h-3.5 shrink-0 text-amber-400" />
          <span>{notice}</span>
        </div>
      )}
    </div>
  );
}
