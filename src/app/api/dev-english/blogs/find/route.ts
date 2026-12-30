import { NextResponse, type NextRequest } from 'next/server';
import { answerFailure } from '@/lib/dev-english/blog/errors';
import { findBlog } from '@/lib/dev-english/blog/server';

const MAX_INPUT = 300;

/** Finds out how to read the blog at an address. */
export async function GET(request: NextRequest) {
  const input = (request.nextUrl.searchParams.get('q') ?? '').slice(0, MAX_INPUT);
  const missing = 'Không tìm thấy danh sách bài ở địa chỉ này. Thử dán link RSS của blog.';
  try {
    const blog = await findBlog(input);
    return blog ? NextResponse.json(blog) : NextResponse.json({ error: missing }, { status: 404 });
  } catch (err) {
    return answerFailure(err, 'Chưa mở được trang này. Kiểm tra lại link, hoặc thử lại sau ít phút.');
  }
}
