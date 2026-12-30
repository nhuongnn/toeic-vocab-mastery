import type { Metadata } from 'next';
import { BlogsHome } from '@/components/dev-english/blog/BlogsHome';

export const metadata: Metadata = { title: 'Blog kỹ thuật • Tiếng Anh cho dev' };

export default function DevEnglishBlogsPage() {
  return <BlogsHome />;
}
