import type { Metadata } from 'next';
import { VideosHome } from '@/components/dev-english/video/VideosHome';

export const metadata: Metadata = { title: 'Video cho dev • Tiếng Anh cho dev' };

export default function DevEnglishVideosPage() {
  return <VideosHome />;
}
