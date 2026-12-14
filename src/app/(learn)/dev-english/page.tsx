import type { Metadata } from 'next';
import { DevEnglishHome } from '@/components/dev-english/DevEnglishHome';

export const metadata: Metadata = {
  title: 'Tiếng Anh cho dev • Nghe và chat',
  description: 'Nghe dev thật nói chuyện, học cụm từ hay dùng và chat với đồng nghiệp AI.',
};

export default function DevEnglishPage() {
  return <DevEnglishHome />;
}
