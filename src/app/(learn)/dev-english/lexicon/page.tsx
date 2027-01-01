import type { Metadata } from 'next';
import { LexiconPage } from '@/components/dev-english/lexicon/LexiconPage';

export const metadata: Metadata = { title: 'Hay gặp trong video, blog • Tiếng Anh cho dev' };

export default function DevEnglishLexiconPage() {
  return <LexiconPage />;
}
