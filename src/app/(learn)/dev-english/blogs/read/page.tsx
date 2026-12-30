import type { Metadata } from 'next';
import { Suspense } from 'react';
import { ArticleReader } from '@/components/dev-english/blog/ArticleReader';

export const metadata: Metadata = { title: 'Đọc bài viết • Tiếng Anh cho dev' };

export default function DevEnglishArticlePage() {
  return (
    <Suspense fallback={<div className="min-h-[70vh]" aria-busy="true" />}>
      <ArticleReader />
    </Suspense>
  );
}
