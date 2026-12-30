import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { countLetters, parsePlainText, toBlocks, toPlainText } from '@/lib/dev-english/blog/blocks';
import { cleanUrl } from '@/lib/dev-english/blog/blogs';
import { MAX_ARTICLE_LETTERS } from '@/lib/dev-english/blog/ai';
import { storeArticle } from '@/lib/dev-english/blog/store';
import { PrimaryButton, inputClass } from '../ui';
import { getReadHref } from './links';

const MIN_LETTERS = 200;

/** For sites that turn the server away: the learner copies the article from the page and reads it here. */
export function PasteArticle({ blogId, site, url = '', onSaved }: { blogId: string; site: string; url?: string; onSaved?: () => void }) {
  const router = useRouter();
  const [title, setTitle] = useState('');
  const [link, setLink] = useState(url);
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handlePaste = (event: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const html = event.clipboardData.getData('text/html');
    if (!html) return;
    const blocks = toBlocks(new DOMParser().parseFromString(html, 'text/html').body, cleanUrl(link) ?? '');
    if (countLetters(blocks) === 0) return;
    event.preventDefault();
    const { selectionStart, selectionEnd } = event.currentTarget;
    const first = blocks[0];
    if (!title && first.type === 'text' && first.md.startsWith('## ')) {
      setTitle(first.md.slice(3));
      blocks.shift();
    }
    setText(text.slice(0, selectionStart) + toPlainText(blocks) + text.slice(selectionEnd));
  };

  const save = async () => {
    const blocks = parsePlainText(text);
    const letters = countLetters(blocks);
    const address = link.trim() ? cleanUrl(link) : '';
    if (address === null) return setError('Link bài viết không đúng. Có thể bỏ trống ô này.');
    if (letters < MIN_LETTERS) return setError('Nội dung quá ngắn. Hãy chép cả bài.');
    if (letters > MAX_ARTICLE_LETTERS) return setError('Nội dung quá dài. Hãy chỉ chép phần bài viết.');
    const id = address || `pasted:${crypto.randomUUID()}`;
    const now = new Date().toISOString();
    const article = { url: address, title: title.trim(), author: '', site, publishedAt: '', blocks };
    if (!(await storeArticle({ id, blogId, article, pastedAt: now, translation: {}, chat: [] }))) {
      return setError('Trình duyệt không cho lưu bài, có thể do đang ở cửa sổ ẩn danh.');
    }
    onSaved?.();
    router.push(getReadHref(id, blogId));
  };

  return (
    <form
      className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900 p-4"
      onSubmit={(event) => {
        event.preventDefault();
        setError(null);
        void save();
      }}
    >
      <p className="text-sm leading-relaxed text-slate-300">Mở bài trên trang gốc, chọn và chép toàn bộ bài, rồi dán vào đây. Heading, code và ảnh được giữ lại.</p>
      <label className="block space-y-1 text-sm font-medium text-slate-200">
        Nội dung
        <textarea rows={8} value={text} onChange={(event) => setText(event.target.value)} onPaste={handlePaste} className={`${inputClass} font-normal`} />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block space-y-1 text-sm font-medium text-slate-200">
          Tiêu đề
          <input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={300} autoComplete="off" className={`${inputClass} font-normal`} />
        </label>
        <label className="block space-y-1 text-sm font-medium text-slate-200">
          Link bài (không bắt buộc)
          <input value={link} onChange={(event) => setLink(event.target.value)} inputMode="url" autoComplete="off" className={`${inputClass} font-normal`} />
        </label>
      </div>
      {error && <p role="alert" className="text-sm text-rose-400">{error}</p>}
      <PrimaryButton type="submit" disabled={!text.trim() || !title.trim()}>Đọc bài này</PrimaryButton>
    </form>
  );
}
