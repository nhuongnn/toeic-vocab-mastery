import type { Metadata } from 'next';
import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import { SessionPlayer } from '@/components/dev-english/SessionPlayer';
import { devSessions, getDevSession, getSessionLabel } from '@/data/dev-english';

interface Props {
  params: Promise<{ id: string }>;
}

export function generateStaticParams() {
  return devSessions.map(({ id }) => ({ id }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const session = getDevSession((await params).id);
  return { title: session ? `${getSessionLabel(session)}: ${session.titleVi} • Tiếng Anh cho dev` : 'Không tìm thấy buổi học' };
}

async function SessionContent({ params }: Props) {
  const { id } = await params;
  if (!getDevSession(id)) notFound();
  return <SessionPlayer key={id} sessionId={id} />;
}

export default function DevEnglishSessionPage({ params }: Props) {
  return (
    <Suspense fallback={<div className="min-h-[70vh]" aria-busy="true" />}>
      <SessionContent params={params} />
    </Suspense>
  );
}
