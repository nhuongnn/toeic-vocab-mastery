import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Trash2 } from 'lucide-react';
import { deleteSaved, keepSaved, listSaved, type SavedRow } from '@/lib/dev-english/blog/saved';
import { localArticles, type StoredArticle } from '@/lib/dev-english/blog/store';
import { IconButton, SmallButton } from '../video/controls';
import { formatDate, getReadHref } from './links';
import { useRemoteArticles } from './useRemoteArticles';

/** The articles the learner chose to keep, of all blogs. */
export function SavedArticles() {
  const remote = useRemoteArticles();
  const [list, setList] = useState<{ rows: SavedRow[]; isComplete: boolean } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [undo, setUndo] = useState<StoredArticle | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (remote === undefined) return;
    let isGone = false;
    void listSaved(localArticles, remote).then((found) => !isGone && setList(found));
    return () => {
      isGone = true;
    };
  }, [remote, attempt]);

  if (!list || remote === undefined) return <div className="min-h-96" role="status" aria-label="Đang tải bài đã lưu" aria-busy="true" />;

  const remove = async (id: string) => {
    setBusy(true);
    setError(null);
    setUndo(null);
    try {
      setUndo((await deleteSaved(id, localArticles, remote)) ?? null);
      setList((current) => current && { ...current, rows: current.rows.filter((row) => row.id !== id) });
    } catch {
      setError('Mất kết nối với tài khoản. Bài chưa được xoá.');
    }
    setBusy(false);
  };
  const restore = async (entry: StoredArticle) => {
    setBusy(true);
    const { isLocal, isSent } = await keepSaved(entry, localArticles, remote);
    if (isLocal || isSent) setUndo(null);
    else setError('Chưa khôi phục được bài. Thử lại nhé.');
    setAttempt((count) => count + 1);
    setBusy(false);
  };

  return (
    <div className="space-y-4">
      {!remote && list.rows.length > 0 && <p className="text-sm text-slate-400">Bạn chưa đăng nhập nên bài chỉ được lưu trên trình duyệt này.</p>}
      {!list.isComplete && (
        <div className="flex flex-wrap items-center gap-3">
          <p role="alert" className="text-sm text-slate-300">Chưa đồng bộ được với tài khoản. Danh sách có thể thiếu bài.</p>
          <SmallButton onClick={() => setAttempt(attempt + 1)}>Thử lại</SmallButton>
        </div>
      )}
      {undo && (
        <p role="status" className="text-sm text-slate-300">
          Đã xoá “{undo.article.title}”.{' '}
          <button
            type="button"
            disabled={busy}
            onClick={() => void restore(undo)}
            className="font-medium text-indigo-400 underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500"
          >
            Hoàn tác
          </button>
        </p>
      )}
      {error && <p role="alert" className="text-sm text-rose-400">{error}</p>}
      {list.rows.length === 0 && <p className="text-sm text-slate-400">Chưa có bài nào. Mở một bài rồi bấm nút Lưu.</p>}
      <ul className="divide-y divide-slate-800">
        {list.rows.map(({ id, blogId, title, site, savedAt }) => (
          <li key={id} className="flex items-start gap-2 py-4 first:pt-0">
            <div className="min-w-0 flex-1 space-y-1">
              <Link
                href={getReadHref(id, blogId)}
                lang="en"
                className="text-base font-semibold leading-snug text-slate-100 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500"
              >
                {title}
              </Link>
              <p className="text-sm tabular-nums text-slate-500">{[site, `lưu ngày ${formatDate(savedAt)}`].filter(Boolean).join(' · ')}</p>
            </div>
            <IconButton label={`Xoá bài đã lưu ${title}`} title="Xoá bài, cùng bản dịch, tóm tắt và hỏi đáp" disabled={busy} onClick={() => void remove(id)}>
              <Trash2 aria-hidden="true" className="h-4 w-4" />
            </IconButton>
          </li>
        ))}
      </ul>
    </div>
  );
}
