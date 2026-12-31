import { useCallback, useEffect, useRef, useState } from 'react';
import type { ArticleMessage, BlogArticle, StudyItem, Summary } from '@/types/dev-english';
import { useAuth } from '@/contexts/AuthContext';
import { getGuestId } from '@/lib/ai/guest-id';
import { takeLines } from '@/lib/dev-english/blog/ai';
import { toText } from '@/lib/dev-english/blog/blocks';
import type { SpokenPart, VoiceOption } from '@/lib/dev-english/blog/speech';
import { toStudyText } from '@/lib/dev-english/blog/study';
import { readStored, storeArticle, type StoredArticle } from '@/lib/dev-english/blog/store';

const OFFLINE = 'Mất kết nối. Thử lại nhé.';
/** Earlier turns are left out of the question. */
const MAX_SENT = 20;

type Load = { state: 'loading' } | { state: 'ready' } | { state: 'failed'; error: string; blocked: boolean };
type Job = { busy: boolean; error: string | null };
const IDLE: Job = { busy: false, error: null };

const getError = (err: unknown) => (err instanceof TypeError || !(err instanceof Error) ? OFFLINE : err.message);

/** What there is to translate, the title included. */
export const listTexts = ({ title, blocks }: BlogArticle) => [...new Set([title, ...blocks.flatMap((block) => (block.type === 'text' ? [block.md] : []))])];

/** One article with its translation, summary, English to learn and talk. All of it is kept in this browser. */
export function useArticle(id: string, blogId: string) {
  const { user } = useAuth();
  const [entry, setEntry] = useState<StoredArticle | null>(null);
  /** Answers can arrive while others are on their way: each one is added to the newest state. */
  const latest = useRef<StoredArticle | null>(null);
  const [load, setLoad] = useState<Load>({ state: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [translating, setTranslating] = useState(IDLE);
  const [summarizing, setSummarizing] = useState(IDLE);
  const [collecting, setCollecting] = useState(IDLE);
  const [asking, setAsking] = useState(IDLE);
  /** Reading an article aloud takes many requests and counts as one AI turn. */
  const isVoiceCounted = useRef(false);

  const show = useCallback((next: StoredArticle) => {
    latest.current = next;
    setEntry(next);
  }, []);
  const change = useCallback(
    (update: (current: StoredArticle) => Partial<StoredArticle>) => {
      if (latest.current) show({ ...latest.current, ...update(latest.current) });
    },
    [show]
  );
  const save = () => {
    if (latest.current) void storeArticle(latest.current);
  };

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      const stored = latest.current ?? (await readStored(id));
      if (controller.signal.aborted) return;
      if (stored) {
        show(stored);
        setLoad({ state: 'ready' });
        if (stored.pastedAt) return;
      }
      try {
        if (!id.startsWith('https://')) throw new Error('Bài đã dán này không còn trong trình duyệt.');
        const res = await fetch(`/api/dev-english/blogs/article?${new URLSearchParams({ u: id, b: blogId })}`, { signal: controller.signal });
        const data = (await res.json().catch(() => ({}))) as BlogArticle & { error?: string; blocked?: boolean };
        if (controller.signal.aborted) return;
        if (!res.ok) {
          if (!stored) setLoad({ state: 'failed', error: data.error || 'Chưa đọc được bài viết.', blocked: data.blocked === true });
          return;
        }
        // The same object when nothing changed, so that reading aloud is not interrupted.
        const isSame = JSON.stringify(latest.current?.article) === JSON.stringify(data);
        show({ translation: {}, chat: [], ...latest.current, id, blogId, article: isSame && latest.current ? latest.current.article : data });
        void storeArticle(latest.current as StoredArticle);
        setLoad({ state: 'ready' });
      } catch (err) {
        if (!controller.signal.aborted && !stored) setLoad({ state: 'failed', error: getError(err), blocked: false });
      }
    })();
    return () => controller.abort();
  }, [id, blogId, attempt, show]);

  const send = async (path: string, body: object) => {
    const res = await fetch(`/api/dev-english/blogs/${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...body, userId: user?.id, userEmail: user?.email, guestId: user ? undefined : getGuestId() }),
    });
    if (!res.ok) throw new Error(((await res.json().catch(() => ({}))) as { error?: string }).error || 'AI đang bận. Thử lại sau ít phút.');
    return res;
  };
  const read = async (res: Response, onText: (text: string) => void) => {
    const reader = res.body?.pipeThrough(new TextDecoderStream()).getReader();
    for (let chunk = await reader?.read(); chunk && !chunk.done; chunk = await reader?.read()) onText(chunk.value);
  };

  /** Translates what has no translation yet. */
  const translate = async () => {
    const current = latest.current;
    if (!current || translating.busy) return;
    const texts = listTexts(current.article).filter((text) => !current.translation[text]);
    if (texts.length === 0) return;
    setTranslating({ busy: true, error: null });
    let error: string | null = null;
    try {
      let rest = '';
      await read(await send('translate', { title: current.article.title, texts }), (text) => {
        const taken = takeLines(rest + text);
        rest = taken.rest;
        const found = taken.lines.map((line) => JSON.parse(line) as { at: number; vi: string });
        if (found.length > 0) {
          change(({ translation }) => ({ translation: { ...translation, ...Object.fromEntries(found.map(({ at, vi }) => [texts[at], vi])) } }));
        }
      });
      const left = texts.filter((text) => !latest.current?.translation[text]).length;
      if (left > 0) error = `AI chưa dịch xong, còn ${left} đoạn.`;
    } catch (err) {
      error = getError(err);
    }
    save();
    setTranslating({ busy: false, error });
  };

  const summarize = async () => {
    const current = latest.current;
    if (!current || summarizing.busy) return;
    setSummarizing({ busy: true, error: null });
    let error: string | null = null;
    try {
      const res = await send('summary', { title: current.article.title, text: toText(current.article.blocks) });
      const summary = (await res.json()) as Summary;
      change(() => ({ summary }));
      save();
    } catch (err) {
      error = getError(err);
    }
    setSummarizing({ busy: false, error });
  };

  /** Lists the English worth learning. */
  const collect = async () => {
    const current = latest.current;
    if (!current || collecting.busy) return;
    setCollecting({ busy: true, error: null });
    let error: string | null = null;
    try {
      const res = await send('study', { title: current.article.title, text: toStudyText(current.article.blocks) });
      const { items } = (await res.json()) as { items: StudyItem[] };
      change(() => ({ study: items }));
      save();
    } catch (err) {
      error = getError(err);
    }
    setCollecting({ busy: false, error });
  };

  /** False when there is no answer. The question is then taken back, to be sent again. */
  const ask = async (question: string): Promise<boolean> => {
    const current = latest.current;
    if (!current || asking.busy) return false;
    const before = current.chat;
    const talk: ArticleMessage[] = [...before, { role: 'user', content: question }];
    change(() => ({ chat: talk }));
    setAsking({ busy: true, error: null });
    let answer = '';
    let error: string | null = null;
    try {
      const { title, blocks } = current.article;
      await read(await send('ask', { title, text: toText(blocks), messages: talk.slice(-MAX_SENT) }), (text) => {
        answer += text;
        change(() => ({ chat: [...talk, { role: 'assistant', content: answer }] }));
      });
      if (!answer.trim()) throw new Error('AI chưa trả lời được. Thử hỏi lại.');
    } catch (err) {
      error = answer ? 'Câu trả lời bị ngắt giữa chừng.' : getError(err);
      if (!answer) change(() => ({ chat: before }));
    }
    save();
    setAsking({ busy: false, error });
    return Boolean(answer);
  };

  /** The sound of one part as it is being made. */
  const getVoice = async ({ lang, text }: SpokenPart, voice: VoiceOption): Promise<ReadableStream<Uint8Array>> => {
    const res = await send('voice', { lang, text, voice: voice.id, isContinued: isVoiceCounted.current });
    isVoiceCounted.current = true;
    if (!res.body) throw new Error('Giọng AI đang bận.');
    return res.body;
  };

  return {
    entry,
    load,
    retry: () => {
      setLoad({ state: 'loading' });
      setAttempt(attempt + 1);
    },
    translating,
    translate,
    summarizing,
    summarize,
    collecting,
    collect,
    asking,
    ask,
    getVoice,
    clearChat: () => {
      change(() => ({ chat: [] }));
      save();
    },
  };
}

export type ArticleControls = ReturnType<typeof useArticle>;
