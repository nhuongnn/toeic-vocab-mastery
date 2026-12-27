import type { Metadata } from 'next';
import { NotesPage } from '@/components/dev-english/video/NotesPage';

export const metadata: Metadata = { title: 'Sổ ghi từ video • Tiếng Anh cho dev' };

export default function DevEnglishNotesPage() {
  return <NotesPage />;
}
