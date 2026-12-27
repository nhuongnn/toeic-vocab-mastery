import React from 'react';
import { SyncProgress } from '@/components/dev-english/SyncProgress';

export default function DevEnglishLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SyncProgress />
      {children}
    </>
  );
}
