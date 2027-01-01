import { ChevronLeft, ChevronRight } from 'lucide-react';
import { IconButton } from '../video/controls';

/** Moves between the pages of a list. Nothing when there is only one. */
export function Pager({ page, total, perPage, disabled = false, onChange }: { page: number; total: number; perPage: number; disabled?: boolean; onChange: (page: number) => void }) {
  const pages = Math.ceil(total / perPage);
  if (pages <= 1) return null;
  return (
    <nav aria-label="Phân trang" className="flex items-center justify-center gap-2">
      <IconButton label="Trang trước" disabled={disabled || page <= 1} onClick={() => onChange(page - 1)}>
        <ChevronLeft aria-hidden="true" className="h-4 w-4" />
      </IconButton>
      <p aria-live="polite" className="text-sm tabular-nums text-slate-400">Trang {page}/{pages}</p>
      <IconButton label="Trang sau" disabled={disabled || page >= pages} onClick={() => onChange(page + 1)}>
        <ChevronRight aria-hidden="true" className="h-4 w-4" />
      </IconButton>
    </nav>
  );
}
