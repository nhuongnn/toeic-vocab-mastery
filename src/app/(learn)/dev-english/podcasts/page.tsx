import type { Metadata } from 'next';
import { PodcastsHome } from '@/components/dev-english/podcast/PodcastsHome';

export const metadata: Metadata = { title: 'Podcast cho dev • Tiếng Anh cho dev' };

export default function DevEnglishPodcastsPage() {
  return <PodcastsHome />;
}
