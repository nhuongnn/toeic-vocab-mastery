import { useRef, useState } from 'react';
import { Pager } from './Pager';

/** Entries on one page of the lists without pictures. */
const ROWS_PER_PAGE = 10;

/** The page each list was on, kept until the page is reloaded, so coming back from a video or an episode shows the same one. */
const lastPages: Record<string, number> = {};

/** `list` names the list in lastPages. `topRef` goes on the element to scroll to when the page is turned. */
export function usePage(list: string) {
  const [page, setPage] = useState(lastPages[list] ?? 1);
  const topRef = useRef<HTMLDivElement>(null);
  const turnTo = (next: number) => {
    lastPages[list] = next;
    setPage(next);
    topRef.current?.scrollIntoView({ block: 'start' });
  };
  return { page, turnTo, topRef };
}

/** The same for a list that is here as a whole. */
export function useRows<T>(list: string, all: T[]) {
  const { page: asked, turnTo, topRef } = usePage(list);
  // Removing an entry can empty the last page.
  const page = Math.min(asked, Math.max(1, Math.ceil(all.length / ROWS_PER_PAGE)));
  return {
    rows: all.slice((page - 1) * ROWS_PER_PAGE, page * ROWS_PER_PAGE),
    topRef,
    pager: <Pager page={page} total={all.length} perPage={ROWS_PER_PAGE} onChange={turnTo} />,
  };
}
