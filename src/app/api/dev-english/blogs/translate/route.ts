import { NextResponse } from 'next/server';
import { generateContentGemini } from '@/lib/ai/gemini-provider';
import { readChunkAnswer, readTranslateRequest, splitChunks } from '@/lib/dev-english/blog/ai';
import { TRANSLATE_PROMPT, openTurn } from '@/lib/dev-english/blog/ai-server';
import { matchTexts } from '@/lib/dev-english/blog/shared';
import { readPlace, readShared, storeAiWork } from '@/lib/dev-english/blog/shared-db';
import { safeParseJsonObject } from '@/lib/roleplay/router';

/** Seconds. */
export const maxDuration = 180;
const TIMEOUT_MS = 165_000;
const REQUEST_MS = 25_000;
/** The free plan of Gemini takes 15 requests a minute. */
const AT_ONCE = 4;
const ATTEMPTS = 3;
const RETRY_AFTER_MS = 4000;
const MAX_CONTEXT = 600;

const SCHEMA = {
  type: 'object',
  properties: {
    items: {
      type: 'array',
      items: { type: 'object', properties: { id: { type: 'integer' }, vi: { type: 'string' } }, required: ['id', 'vi'] },
    },
  },
  required: ['items'],
};

/**
 * Translates the pieces of an article in one AI turn. Each piece is sent as a line {"at", "vi"} as soon as
 * it is ready, in any order. Those in the database come first and cost no turn, and new ones are kept there. Pieces that failed are left out, and the page can ask for them again.
 */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const asked = readTranslateRequest(body);
  if (!asked) return NextResponse.json({ error: 'Bài quá dài hoặc không có chữ để dịch.' }, { status: 400 });
  const { title, texts } = asked;
  const place = readPlace(body);
  const shared = place && (await readShared(place.blogId, place.url));
  const keys = shared && (await matchTexts(shared, title, texts));
  const isStored = (at: number) => Boolean(keys && shared?.translation[keys[at]]);
  const wanted = texts.flatMap((_, at) => (isStored(at) ? [] : [at]));
  const turn = wanted.length > 0 ? await openTurn(body) : null;
  // What is in the database is still sent when there are no turns left.
  if (turn instanceof NextResponse && wanted.length === texts.length) return turn;

  const gone = new AbortController();
  const signal = AbortSignal.any([gone.signal, request.signal, AbortSignal.timeout(TIMEOUT_MS)]);
  const waiting = turn instanceof NextResponse ? [] : splitChunks(wanted.map((at) => texts[at]));
  const made: Record<string, string> = {};

  const translate = async ([from, to]: [number, number], send: (at: number, vi: string) => void) => {
    let missing = Array.from({ length: to - from }, (_, index) => wanted[from + index]);
    for (let attempt = 0; attempt < ATTEMPTS && missing.length > 0 && !signal.aborted; attempt++) {
      if (attempt > 0) await new Promise((resolve) => setTimeout(resolve, RETRY_AFTER_MS));
      try {
        const items = missing.map((at, index) => ({ id: index + 1, text: texts[at] }));
        const raw = await generateContentGemini({
          contents: [{ role: 'user', parts: [{ text: JSON.stringify({ title, before: texts[wanted[from] - 1]?.slice(-MAX_CONTEXT) ?? '', items }) }] }],
          config: {
            systemInstruction: TRANSLATE_PROMPT,
            temperature: 0.3,
            responseMimeType: 'application/json',
            responseJsonSchema: SCHEMA,
            abortSignal: signal,
            httpOptions: { timeout: REQUEST_MS },
          },
        });
        const found = readChunkAnswer(safeParseJsonObject(raw), missing.length);
        found.forEach((vi, index) => send(missing[index], vi));
        missing = missing.filter((_, index) => !found.has(index));
      } catch (err) {
        console.warn('[Dev English] Translation failed:', err instanceof Error ? err.message : err);
      }
    }
  };

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let sent = 0;
      const send = (at: number, vi: string) => {
        if (keys) made[keys[at]] = vi;
        if (signal.aborted) return;
        if (sent === 0 && turn && !(turn instanceof NextResponse)) turn.done();
        sent++;
        controller.enqueue(encoder.encode(`${JSON.stringify({ at, vi })}\n`));
      };
      const work = async () => {
        for (let chunk = waiting.shift(); chunk && !signal.aborted; chunk = waiting.shift()) await translate(chunk, send);
      };
      texts.forEach((_, at) => {
        if (keys && isStored(at)) controller.enqueue(encoder.encode(`${JSON.stringify({ at, vi: shared?.translation[keys[at]] })}\n`));
      });
      await Promise.all(Array.from({ length: AT_ONCE }, work));
      if (place && Object.keys(made).length > 0) await storeAiWork(place.blogId, place.url, { translation: made });
      if (!gone.signal.aborted) controller.close();
    },
    cancel() {
      gone.abort();
    },
  });
  return new Response(stream, { headers: { 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-store' } });
}
