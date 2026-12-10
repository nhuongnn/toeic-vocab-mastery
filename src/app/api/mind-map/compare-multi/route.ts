import { handleMultiWordComparisonPost } from '@/lib/mind-map/serverComparisonHelper';

export async function POST(request: Request) {
  return handleMultiWordComparisonPost(request);
}
