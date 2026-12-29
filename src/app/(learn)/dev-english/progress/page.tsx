import type { Metadata } from 'next';
import { DevProgress } from '@/components/dev-english/DevProgress';

export const metadata: Metadata = { title: 'Tiến độ và lộ trình • Tiếng Anh cho dev' };

export default function DevEnglishProgressPage() {
  return <DevProgress />;
}
