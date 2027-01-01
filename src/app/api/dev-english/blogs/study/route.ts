import { NextResponse } from 'next/server';
import type { StudyItem } from '@/types/dev-english';
import { generateContentGemini } from '@/lib/ai/gemini-provider';
import { readArticleText } from '@/lib/dev-english/blog/ai';
import { STUDY_PROMPT, openTurn } from '@/lib/dev-english/blog/ai-server';
import { isWhole } from '@/lib/dev-english/blog/shared';
import { readPlace, readShared, storeAiWork } from '@/lib/dev-english/blog/shared-db';
import { STUDY_LISTS, listRepeated, locateItems, readStudyItems, withExamples } from '@/lib/dev-english/blog/study';
import { safeParseJsonObject } from '@/lib/roleplay/router';

/** Seconds. */
export const maxDuration = 120;
const TIMEOUT_MS = 105_000;
const REQUEST_MS = 45_000;

const TEXT = { type: 'string' };
const LIST = {
  type: 'array',
  items: {
    type: 'object',
    // Written in this order: what is copied from the article comes before what is said about it.
    properties: { found: { type: 'array', items: TEXT }, title: TEXT, meaningVi: TEXT, useVi: TEXT },
    required: ['found', 'title', 'meaningVi', 'useVi'],
  },
};
const NAMES = Object.values(STUDY_LISTS);
const SCHEMA = { type: 'object', properties: Object.fromEntries(NAMES.map((name) => [name, LIST])), required: NAMES };

/** The words, phrases, sentence frames and grammar worth learning from an article: those in the database, or else a new choice, which is then kept there. */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const article = readArticleText(body);
  if (!article) return NextResponse.json({ error: 'Bài quá dài hoặc không có chữ để chọn.' }, { status: 400 });
  const place = readPlace(body);
  const shared = place && (await readShared(place.blogId, place.url));
  const isKnown = shared !== null && (await isWhole(shared, 'study', article.title, article.text));
  if (isKnown && shared.study) return NextResponse.json<{ items: StudyItem[] }>({ items: shared.study });
  const turn = await openTurn(body);
  if (turn instanceof NextResponse) return turn;
  try {
    const raw = await generateContentGemini({
      contents: [{ role: 'user', parts: [{ text: JSON.stringify({ ...article, repeated: listRepeated(article.text) }) }] }],
      config: {
        systemInstruction: STUDY_PROMPT,
        temperature: 0.2,
        responseMimeType: 'application/json',
        responseJsonSchema: SCHEMA,
        abortSignal: AbortSignal.any([request.signal, AbortSignal.timeout(TIMEOUT_MS)]),
        httpOptions: { timeout: REQUEST_MS },
      },
    });
    const items = withExamples(locateItems(readStudyItems(safeParseJsonObject(raw)), article.text));
    if (items.length === 0) throw new Error('nothing that is in the article');
    turn.done();
    if (place && isKnown) await storeAiWork(place.blogId, place.url, { study: items });
    return NextResponse.json<{ items: StudyItem[] }>({ items });
  } catch (err) {
    console.warn('[Dev English] Article study list failed:', err instanceof Error ? err.message : err);
    return NextResponse.json({ error: 'AI đang bận, chưa chọn được. Thử lại sau ít phút.' }, { status: 502 });
  }
}
