import type { Metadata } from 'next';
import { Suspense } from 'react';
import { PodcastStudy } from '@/components/dev-english/podcast/PodcastStudy';

export const metadata: Metadata = { title: 'Nghe podcast • Tiếng Anh cho dev' };

export default function DevEnglishPodcastPage() {
  return (
    <Suspense fallback={<div className="min-h-[70vh]" aria-busy="true" />}>
      <PodcastStudy />
    </Suspense>
  );
}
