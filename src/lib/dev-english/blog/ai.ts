import type { ArticleMessage, Summary } from '@/types/dev-english';

/** What the page sends to the AI routes and how the answers are read. Shared by both sides. */

export const MAX_ARTICLE_LETTERS = 200_000;
const MAX_TEXTS = 1500;
export const MAX_QUESTION = 2000;
const MAX_MESSAGES = 40;
/** The model leaves out rows or shortens them when it gets more than this at once. */
const CHUNK_LETTERS = 5000;
const CHUNK_TEXTS = 30;

const isText = (value: unknown): value is string => typeof value === 'string' && value.trim() !== '';
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

export function readTranslateRequest(body: unknown): { title: string; texts: string[] } | null {
  if (!isRecord(body) || !isText(body.title) || !Array.isArray(body.texts)) return null;
  const { texts } = body;
  if (texts.length === 0 || texts.length > MAX_TEXTS || !texts.every(isText)) return null;
  if (texts.reduce((sum, text) => sum + text.length, 0) > MAX_ARTICLE_LETTERS) return null;
  return { title: body.title.slice(0, 300), texts };
}

export function readArticleText(body: unknown): { title: string; text: string } | null {
  if (!isRecord(body) || !isText(body.title) || !isText(body.text) || body.text.length > MAX_ARTICLE_LETTERS) return null;
  return { title: body.title.slice(0, 300), text: body.text };
}

/** The talk so far. It ends with the question to answer. */
export function readMessages(body: unknown): ArticleMessage[] | null {
  const rows = isRecord(body) && Array.isArray(body.messages) ? body.messages : [];
  if (rows.length === 0 || rows.length > MAX_MESSAGES) return null;
  const messages: ArticleMessage[] = [];
  for (const row of rows) {
    if (!isRecord(row) || (row.role !== 'user' && row.role !== 'assistant') || !isText(row.content)) return null;
    if (row.content.length > (row.role === 'user' ? MAX_QUESTION : 20_000)) return null;
    messages.push({ role: row.role, content: row.content });
  }
  return messages.at(-1)?.role === 'user' ? messages : null;
}

/** Cuts the texts into runs of neighbours, as [from, to). */
export function splitChunks(texts: string[]): [number, number][] {
  const chunks: [number, number][] = [];
  let from = 0;
  let letters = 0;
  texts.forEach((text, at) => {
    if (at > from && (letters + text.length > CHUNK_LETTERS || at - from >= CHUNK_TEXTS)) {
      chunks.push([from, at]);
      from = at;
      letters = 0;
    }
    letters += text.length;
  });
  if (texts.length > from) chunks.push([from, texts.length]);
  return chunks;
}

/** The translations by their number, so that one left out does not shift the others. */
export function readChunkAnswer(value: unknown, size: number): Map<number, string> {
  const rows = isRecord(value) && Array.isArray(value.items) ? value.items : [];
  const found = new Map<number, string>();
  for (const row of rows) {
    if (!isRecord(row) || !isText(row.vi)) continue;
    const at = Number(row.id) - 1;
    if (Number.isInteger(at) && at >= 0 && at < size) found.set(at, row.vi.trim());
  }
  return found;
}

export function readSummary(value: unknown): Summary | null {
  return isRecord(value) && isText(value.en) && isText(value.vi) ? { en: value.en.trim(), vi: value.vi.trim() } : null;
}

/** Splits what has arrived into whole lines and the start of the next one. */
export function takeLines(text: string): { lines: string[]; rest: string } {
  const pieces = text.split('\n');
  return { rest: pieces.pop() ?? '', lines: pieces.filter(Boolean) };
}
