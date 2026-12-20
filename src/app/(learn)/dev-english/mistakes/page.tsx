import type { Metadata } from 'next';
import { DevMistakes } from '@/components/dev-english/DevMistakes';

export const metadata: Metadata = { title: 'Lỗi hay gặp • Tiếng Anh cho dev' };

export default function DevEnglishMistakesPage() {
  return <DevMistakes />;
}
