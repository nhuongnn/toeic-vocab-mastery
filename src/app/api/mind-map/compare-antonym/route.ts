import { handleWordComparisonPost } from '@/lib/mind-map/serverComparisonHelper';

export async function POST(request: Request) {
  return handleWordComparisonPost(request, 'antonym');
}
