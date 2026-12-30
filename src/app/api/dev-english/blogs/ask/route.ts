import { NextResponse } from 'next/server';
import { streamGemini } from '@/lib/ai/gemini-provider';
import { readArticleText, readMessages } from '@/lib/dev-english/blog/ai';
import { buildAskPrompt, openTurn } from '@/lib/dev-english/blog/ai-server';

/** Seconds. */
export const maxDuration = 90;
const TIMEOUT_MS = 80_000;

/** Answers a question about the article, as plain text that arrives while it is written. */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const [article, messages] = [readArticleText(body), readMessages(body)];
  if (!article || !messages) return NextResponse.json({ error: 'Câu hỏi hoặc bài viết không hợp lệ.' }, { status: 400 });
  const turn = await openTurn(body);
  if (turn instanceof NextResponse) return turn;

  const gone = new AbortController();
  const answer = streamGemini(messages, buildAskPrompt(article.title, article.text), {
    temperature: 0.3,
    stopWhenCut: true,
    abortSignal: AbortSignal.any([gone.signal, request.signal, AbortSignal.timeout(TIMEOUT_MS)]),
  });
  const failed = (err: unknown) => console.warn('[Dev English] Article question failed:', err instanceof Error ? err.message : err);
  let first: IteratorResult<string, void>;
  try {
    // Waiting for the first words lets a busy AI be told apart from an answer.
    first = await answer.next();
    if (first.done) throw new Error('empty answer');
  } catch (err) {
    failed(err);
    return NextResponse.json({ error: 'AI đang bận. Thử hỏi lại sau ít phút.' }, { status: 502 });
  }
  turn.done();

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(encoder.encode(first.value as string));
    },
    async pull(controller) {
      try {
        const { done, value } = await answer.next();
        if (done) controller.close();
        else controller.enqueue(encoder.encode(value));
      } catch (err) {
        failed(err);
        controller.error(err);
      }
    },
    cancel() {
      gone.abort();
    },
  });
  return new Response(stream, { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } });
}
