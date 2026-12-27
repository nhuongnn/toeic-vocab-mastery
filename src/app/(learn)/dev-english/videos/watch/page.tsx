import type { Metadata } from 'next';
import { Suspense } from 'react';
import { VideoStudy } from '@/components/dev-english/video/VideoStudy';

export const metadata: Metadata = { title: 'Xem video • Tiếng Anh cho dev' };

export default function DevEnglishVideoPage() {
  return (
    <Suspense fallback={<div className="min-h-[70vh]" aria-busy="true" />}>
      <VideoStudy />
    </Suspense>
  );
}
