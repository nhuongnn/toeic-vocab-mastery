import { useCallback, useEffect, useRef, useState } from 'react';
import type { ArticleMessage, BlogArticle, StudyItem, Summary, TranslatedArticle } from '@/types/dev-english';
import { useAuth } from '@/contexts/AuthContext';
import { getGuestId } from '@/lib/ai/guest-id';
import { takeLines } from '@/lib/dev-english/blog/ai';
import { toText } from '@/lib/dev-english/blog/blocks';
import type { SpokenPart, VoiceOption } from '@/lib/dev-english/blog/speech';
import { toStudyText } from '@/lib/dev-english/blog/study';
import { isSavedFor, joinArticle, keepSaved, withoutSaved } from '@/lib/dev-english/blog/saved';
import { localArticles, readStored, storeArticle, type StoredArticle } from '@/lib/dev-english/blog/store';
import { useRemoteArticles } from './useRemoteArticles';

const OFFLINE = 'Mất kết nối. Thử lại nhé.';
/** Earlier turns are left out of the question. */
const MAX_SENT = 20;

type Load = { state: 'loading' } | { state: 'ready' } | { state: 'failed'; error: string; blocked: boolean };
type Job = { busy: boolean; error: string | null };
const IDLE: Job = { busy: false, error: null };

const getError = (err: unknown) => (err instanceof TypeError || !(err instanceof Error) ? OFFLINE : err.message);

/** What there is to translate, the title included. */
export const listTexts = ({ title, blocks }: BlogArticle) => [...new Set([title, ...blocks.flatMap((block) => (block.type === 'text' ? [block.md] : []))])];

/** One article with its translation, summary, English to learn and talk. All of it is kept in this browser, and in the account when saved. */
export function useArticle(id: string, blogId: string) {
  const { user } = useAuth();
  const remote = useRemoteArticles();
  const userId = user?.id;
  const [entry, setEntry] = useState<StoredArticle | null>(null);
  /** Answers can arrive while others are on their way: each one is added to the newest state. */
  const latest = useRef<StoredArticle | null>(null);
  const [load, setLoad] = useState<Load>({ state: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [translating, setTranslating] = useState(IDLE);
  const [summarizing, setSummarizing] = useState(IDLE);
  const [collecting, setCollecting] = useState(IDLE);
  const [asking, setAsking] = useState(IDLE);
  const [saving, setSaving] = useState(IDLE);
  /** Reading an article aloud takes many requests and counts as one AI turn. */
  const isVoiceCounted = useRef(false);

  const show = useCallback((next: StoredArticle) => {
    latest.current = next;
    setEntry(next);
  }, []);
  const change = useCallback(
    (update: (current: StoredArticle) => Partial<StoredArticle>) => {
      const current = latest.current;
      // The account does not have the change yet.
      if (current) show({ ...current, savedBy: current.savedBy === userId ? undefined : current.savedBy, ...update(current) });
    },
    [show, userId]
  );
  /** Keeps the newest state here, and in the account when the learner saved the article. */
  const save = useCallback(async () => {
    const entry = latest.current;
    if (!entry || entry.isTranslated) return { isLocal: false, isSent: false };
    if (!remote || !isSavedFor(entry, remote.userId)) return { isLocal: await storeArticle(entry), isSent: false };
    // First here: sending takes a while, and the page can be closed.
    await storeArticle(entry);
    const kept = await keepSaved(entry, { ...localArticles, put: async (sent) => {
      // Changed or no longer saved in the meantime: that state is kept by its own call.
      if (latest.current !== entry) return true;
      show(sent);
      return storeArticle(sent);
    } }, remote);
    return kept;
  }, [remote, show]);

  useEffect(() => {
    const controller = new AbortController();
    // Made from the database only: start again, as the blog may answer now.
    if (latest.current?.isTranslated) latest.current = null;
    void (async () => {
      const stored = latest.current ?? (await readStored(id));
      if (controller.signal.aborted) return;
      if (stored) {
        show(stored);
        setLoad({ state: 'ready' });
      }
      // Whether there is an account to look in is not known yet. This runs again when it is.
      if (remote === undefined) return;
      if (remote) {
        try {
          const theirs = await remote.read(id);
          if (controller.signal.aborted) return;
          const before = latest.current ?? undefined;
          const joined = joinArticle(before, theirs, remote.userId);
          if (joined && joined !== before) {
            show(joined);
            setLoad({ state: 'ready' });
          }
          // Sent only when the account lacks something.
          if (joined?.savedAt && !joined.savedBy) void save();
          else if (joined && joined !== before) void storeArticle(joined);
        } catch (err) {
          console.warn('[Dev English] Cannot read the saved article:', err instanceof Error ? err.message : err);
          if (controller.signal.aborted) return;
        }
      }
      // A saved article stays as it was saved, whatever the site does with it.
      const known = latest.current;
      if (known && (known.pastedAt || isSavedFor(known, remote?.userId))) return;
      try {
        if (!id.startsWith('https://')) throw new Error('Bài đã dán này không còn trong trình duyệt.');
        const res = await fetch(`/api/dev-english/blogs/article?${new URLSearchParams({ u: id, b: blogId })}`, { signal: controller.signal });
        const data = (await res.json().catch(() => ({}))) as BlogArticle & { translated?: TranslatedArticle; error?: string; blocked?: boolean };
        if (controller.signal.aborted) return;
        if (!res.ok) {
          if (!known) setLoad({ state: 'failed', error: data.error || 'Chưa đọc được bài viết.', blocked: data.blocked === true });
          return;
        }
        if (data.translated) {
          // What this browser has of the article is better: it has the original.
          if (latest.current) return;
          const { article, summary, study } = data.translated;
          // Each text stands for its own translation, so that all views work as usual.
          const translation = Object.fromEntries(listTexts(article).map((text) => [text, text]));
          show({ id, blogId, article, translation, summary, study, chat: [], isTranslated: true });
          setLoad({ state: 'ready' });
          return;
        }
        // Saved while the page was loading: keep it as it was saved.
        if (latest.current && isSavedFor(latest.current, remote?.userId)) return;
        // The same object when nothing changed, so that reading aloud is not interrupted.
        const isSame = JSON.stringify(latest.current?.article) === JSON.stringify(data);
        show({ translation: {}, chat: [], ...latest.current, id, blogId, article: isSame && latest.current ? latest.current.article : data });
        void storeArticle(latest.current as StoredArticle);
        setLoad({ state: 'ready' });
      } catch (err) {
        if (!controller.signal.aborted && !latest.current) setLoad({ state: 'failed', error: getError(err), blocked: false });
      }
    })();
    return () => controller.abort();
  }, [id, blogId, attempt, show, remote, save]);

  const send = async (path: string, body: object) => {
    const { id: url, blogId } = latest.current ?? {};
    const res = await fetch(`/api/dev-english/blogs/${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...body, url, blogId, userId: user?.id, userEmail: user?.email, guestId: user ? undefined : getGuestId() }),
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
    void save();
    setTranslating({ busy: false, error });
  };

  const summarize = async () => {
    const current = latest.current;
    if (!current || current.isTranslated || summarizing.busy) return;
    setSummarizing({ busy: true, error: null });
    let error: string | null = null;
    try {
      const res = await send('summary', { title: current.article.title, text: toText(current.article.blocks) });
      const summary = (await res.json()) as Summary;
      change(() => ({ summary }));
      void save();
    } catch (err) {
      error = getError(err);
    }
    setSummarizing({ busy: false, error });
  };

  /** Lists the English worth learning. */
  const collect = async () => {
    const current = latest.current;
    if (!current || current.isTranslated || collecting.busy) return;
    setCollecting({ busy: true, error: null });
    let error: string | null = null;
    try {
      const res = await send('study', { title: current.article.title, text: toStudyText(current.article.blocks) });
      const { items } = (await res.json()) as { items: StudyItem[] };
      change(() => ({ study: items }));
      void save();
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
    void save();
    setAsking({ busy: false, error });
    return Boolean(answer);
  };

  const isSaved = entry !== null && isSavedFor(entry, userId);
  /** Keeps the article for good, or stops keeping it. */
  const toggleSaved = async () => {
    const current = latest.current;
    if (!current || saving.busy || remote === undefined) return;
    setSaving({ busy: true, error: null });
    let error: string | null = null;
    if (isSaved) {
      // First here, so that an answer of the AI arriving now does not save the article again.
      show(withoutSaved(current));
      try {
        await remote?.remove(id);
        await save();
      } catch {
        if (latest.current) show({ ...latest.current, savedAt: current.savedAt, savedBy: undefined });
        error = 'Mất kết nối với tài khoản. Chưa bỏ lưu được bài.';
      }
    } else {
      // Asks the browser not to clear its storage when the disk is full.
      if (!remote) void navigator.storage?.persist?.().catch(() => undefined);
      show({ ...current, savedAt: new Date().toISOString(), savedBy: undefined });
      const { isLocal, isSent } = await save();
      if (!isLocal && !isSent) {
        if (latest.current) show(withoutSaved(latest.current));
        error = 'Chưa lưu được bài. Có thể trình duyệt đang ở cửa sổ ẩn danh.';
      } else if (remote && !isSent) error = 'Bài mới lưu trên trình duyệt này, chưa lên được tài khoản. App sẽ thử lại khi bạn mở lại bài.';
    }
    setSaving({ busy: false, error });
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
      if (latest.current?.isTranslated) setEntry(null);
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
    isSaved,
    saving,
    toggleSaved,
    getVoice,
    clearChat: () => {
      change(() => ({ chat: [] }));
      void save();
    },
  };
}

export type ArticleControls = ReturnType<typeof useArticle>;
