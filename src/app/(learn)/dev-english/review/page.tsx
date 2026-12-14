import type { Metadata } from 'next';
import { DevReview } from '@/components/dev-english/DevReview';

export const metadata: Metadata = { title: 'Ôn thẻ • Tiếng Anh cho dev' };

export default function DevEnglishReviewPage() {
  return <DevReview />;
}
