import { NextResponse } from 'next/server';
import { BlogError } from './safe-fetch';

/** Answers a failed read. The page offers to paste the article when the site is closed to programs. */
export function answerFailure(err: unknown, message: string): NextResponse {
  console.warn('[Dev English] Blog failed:', err instanceof Error ? err.message : err);
  const blocked = err instanceof BlogError && err.reason === 'blocked';
  return NextResponse.json(
    { error: blocked ? 'Trang này đang từ chối máy chủ đọc bài, thường chỉ trong ít phút.' : message, blocked },
    { status: err instanceof BlogError && err.reason === 'missing' ? 404 : 502 }
  );
}
