import { NextResponse } from 'next/server';
import type { Summary } from '@/types/dev-english';
import { generateContentGemini } from '@/lib/ai/gemini-provider';
import { readArticleText, readSummary } from '@/lib/dev-english/blog/ai';
import { SUMMARY_PROMPT, openTurn } from '@/lib/dev-english/blog/ai-server';
import { isWhole } from '@/lib/dev-english/blog/shared';
import { readPlace, readShared, storeAiWork } from '@/lib/dev-english/blog/shared-db';
import { safeParseJsonObject } from '@/lib/roleplay/router';

/** Seconds. */
export const maxDuration = 120;
const TIMEOUT_MS = 105_000;
const REQUEST_MS = 45_000;

const SCHEMA = {
  type: 'object',
  properties: { en: { type: 'string' }, vi: { type: 'string' } },
  required: ['en', 'vi'],
};

/** The summary in the database, or else a new one, which is then kept there. */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const article = readArticleText(body);
  if (!article) return NextResponse.json({ error: 'Bài quá dài hoặc không có chữ để tóm tắt.' }, { status: 400 });
  const place = readPlace(body);
  const shared = place && (await readShared(place.blogId, place.url));
  const isKnown = shared !== null && (await isWhole(shared, 'text', article.title, article.text));
  if (isKnown && shared.summary) return NextResponse.json<Summary>(shared.summary);
  const turn = await openTurn(body);
  if (turn instanceof NextResponse) return turn;
  try {
    const raw = await generateContentGemini({
      contents: [{ role: 'user', parts: [{ text: JSON.stringify(article) }] }],
      config: {
        systemInstruction: SUMMARY_PROMPT,
        temperature: 0.3,
        responseMimeType: 'application/json',
        responseJsonSchema: SCHEMA,
        abortSignal: AbortSignal.any([request.signal, AbortSignal.timeout(TIMEOUT_MS)]),
        httpOptions: { timeout: REQUEST_MS },
      },
    });
    const summary = readSummary(safeParseJsonObject(raw));
    if (!summary) throw new Error('incomplete answer');
    turn.done();
    if (place && isKnown) await storeAiWork(place.blogId, place.url, { summary });
    return NextResponse.json<Summary>(summary);
  } catch (err) {
    console.warn('[Dev English] Article summary failed:', err instanceof Error ? err.message : err);
    return NextResponse.json({ error: 'AI đang bận, chưa tóm tắt được. Thử lại sau ít phút.' }, { status: 502 });
  }
}
