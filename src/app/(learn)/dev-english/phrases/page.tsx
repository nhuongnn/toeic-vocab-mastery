import type { Metadata } from 'next';
import { DevPhrases } from '@/components/dev-english/DevPhrases';

export const metadata: Metadata = { title: 'Tất cả cụm từ • Tiếng Anh cho dev' };

export default function DevEnglishPhrasesPage() {
  return <DevPhrases />;
}
