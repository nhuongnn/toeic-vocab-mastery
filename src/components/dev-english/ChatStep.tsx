'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Loader2, Send, Volume2 } from 'lucide-react';
import type { ChatTurnResponse, Correction, DevChatMessage, DevSession, SessionRecord } from '@/types/dev-english';
import { useAuth } from '@/contexts/AuthContext';
import { getChatItems } from '@/data/dev-english';
import { useSpeech } from '@/hooks/useSpeech';
import { getGuestId } from '@/lib/ai/guest-id';
import { MAX_MESSAGE_LENGTH, getScriptedReply } from '@/lib/dev-english/chat-prompt';
import { mergeCorrections } from '@/lib/dev-english/corrections';
import { getChatStats } from '@/lib/dev-english/progress';
import { checkDictation } from '@/lib/dev-english/text';
import { Choice, KeyHints, Panel, PrimaryButton, SecondaryButton, StepTitle, inputClass, keepFocus } from './ui';
import { useShortcuts } from './useShortcuts';

interface Props {
  session: DevSession;
  record: SessionRecord;
  onChange: (change: (record: SessionRecord) => Partial<SessionRecord>) => void;
  onDone: () => void;
}

/** Longer pauses mean the learner walked away, not that they were thinking. */
const MAX_REPLY_SECONDS = 300;
const MIN_TURNS_TO_STOP = 4;

function createMessage(from: DevChatMessage['from'], text: string, extra: Partial<DevChatMessage> = {}): DevChatMessage {
  return { id: crypto.randomUUID(), from, text, ...extra };
}

/** Mark the coworker's latest message as read, not only heard. */
function openLast(chat: DevChatMessage[]): DevChatMessage[] {
  const last = chat.findLastIndex((message) => message.from === 'partner');
  return chat.map((message, at) => (at === last ? { ...message, revealed: true } : message));
}

export function ChatStep({ session, record, onChange, onDone }: Props) {
  const { chat } = session;
  const { partner } = chat;
  const { user } = useAuth();
  const { speak, stop } = useSpeech();
  const [mode, setMode] = useState(chat.mode);
  const [text, setText] = useState('');
  const [waiting, setWaiting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const askedAt = useRef<number | null>(null);
  const listRef = useRef<HTMLOListElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);

  const items = getChatItems(session);
  const messages = record.chat;
  const myMessages = messages.filter((message) => message.from === 'me');
  const stats = getChatStats(messages, items);
  const ended = Boolean(record.chatEnded);
  const unanswered = messages[messages.length - 1]?.from === 'me' && !waiting && !ended;
  const reachedGoal = myMessages.length >= chat.goalTurns;
  const lastFromPartner = messages.findLast((message) => message.from === 'partner');

  useEffect(() => stop, [stop]);

  // Ctrl works while typing, so a voice message can be heard again halfway through the answer.
  useShortcuts({
    listen: lastFromPartner && (() => speak(lastFromPartner.text, partner.accent, 1)),
    next: messages.length === 0 && (() => receive(chat.scripted[0].partner)),
  });

  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
    formRef.current?.scrollIntoView({ block: 'nearest' });
    // Back to the message box once a reply is in, unless the learner moved on to something else.
    if (document.activeElement === document.body) textRef.current?.focus({ preventScroll: true });
  }, [messages.length, waiting]);

  const receive = (reply: string) => {
    onChange((current) => ({ chat: [...current.chat, createMessage('partner', reply)] }));
    askedAt.current = Date.now();
    if (mode === 'voice') speak(reply, partner.accent, 1);
  };

  const askForReply = async (history: DevChatMessage[]) => {
    const last = history[history.length - 1];
    const turn = history.filter((message) => message.from === 'me').length;
    let answer: ChatTurnResponse;
    setWaiting(true);
    setNotice(null);
    try {
      const res = await fetch('/api/dev-english/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: session.id,
          messages: history.map(({ from, text: body }) => ({ from, text: body })),
          userId: user?.id,
          userEmail: user?.email,
          guestId: user ? undefined : getGuestId(),
        }),
        signal: AbortSignal.timeout(60_000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      answer = (await res.json()) as ChatTurnResponse;
    } catch (err) {
      console.warn('[Dev English] Chat request failed:', err);
      answer = {
        reply: getScriptedReply(chat, turn),
        correction: mergeCorrections(last.text, null),
        source: 'scripted',
        noticeVi: 'Không kết nối được AI, nên lượt này dùng kịch bản soạn sẵn. Các lỗi quen thuộc vẫn được kiểm tra.',
      };
    }
    const { correction, noticeVi, reply } = answer;
    onChange((current) => ({
      chat: current.chat.map((message) => (message.id === last.id ? { ...message, correction } : message)),
    }));
    setNotice(noticeVi ?? null);
    receive(reply);
    setWaiting(false);
  };

  const send = () => {
    const body = text.trim();
    if (!body || waiting || unanswered) return;
    stop();
    const seconds = askedAt.current === null ? null : Math.round((Date.now() - askedAt.current) / 1000);
    const message = createMessage('me', body, {
      replySeconds: seconds !== null && seconds <= MAX_REPLY_SECONDS ? seconds : undefined,
    });
    const wasRead = chat.mode === 'voice' && mode === 'text';
    onChange((current) => ({ chat: [...(wasRead ? openLast(current.chat) : current.chat), message] }));
    setText('');
    void askForReply([...messages, message]);
  };

  const updateMessage = (id: string, change: Partial<DevChatMessage>) =>
    onChange((current) => ({ chat: current.chat.map((message) => (message.id === id ? { ...message, ...change } : message)) }));

  const switchMode = (next: typeof mode) => {
    if (next === mode) return;
    setMode(next);
    // Whichever way the switch goes, the message waiting for an answer is on screen as text at some point.
    const waitingForMe = messages[messages.length - 1]?.from === 'partner';
    if (chat.mode === 'voice' && waitingForMe) onChange((current) => ({ chat: openLast(current.chat) }));
  };

  const modeChoice = (
    <div className="flex flex-wrap gap-2">
      <Choice {...keepFocus} selected={mode === 'voice'} onClick={() => switchMode('voice')}>
        Nghe tin nhắn thoại
      </Choice>
      <Choice {...keepFocus} selected={mode === 'text'} onClick={() => switchMode('text')}>
        Đọc chữ
      </Choice>
    </div>
  );

  if (messages.length === 0) {
    return (
      <div className="space-y-5">
        <StepTitle title={`Chat với ${partner.name}`} note={partner.roleVi} />
        <Panel className="space-y-5">
          <p className="text-base leading-relaxed text-slate-200">{chat.briefVi}</p>
          <p className="text-sm leading-relaxed text-slate-400">
            Nhắn khoảng {chat.goalTurns} tin, ngắn như khi chat thật. Viết thường, bỏ dấu chấm hay viết tắt đều được.
            Chỗ sai ngữ pháp sẽ được sửa ngay dưới tin của bạn. Đừng dán code hoặc thông tin mật của công ty.
          </p>
          {modeChoice}
          <PrimaryButton onClick={() => receive(chat.scripted[0].partner)}>Bắt đầu chat</PrimaryButton>
          <KeyHints hints={[['Enter', 'bắt đầu chat']]} />
        </Panel>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <StepTitle title={`Chat với ${partner.name}`} note={partner.roleVi} />
        {!ended && modeChoice}
      </div>

      <details className="rounded-2xl border border-slate-800 bg-slate-900 p-4 text-sm">
        <summary className="cursor-pointer font-medium text-slate-200">
          Tình huống và gợi ý cụm từ (đã dùng {stats.usedItemIds.length}/{items.length})
        </summary>
        <p className="mt-3 leading-relaxed text-slate-300">{chat.briefVi}</p>
        <ul className="mt-3 grid gap-x-6 gap-y-1.5 sm:grid-cols-2">
          {items.map((item) => {
            const used = stats.usedItemIds.includes(item.id);
            return (
              <li key={item.id} className={used ? 'text-slate-500' : 'text-slate-200'}>
                <strong lang="en">{item.text}</strong>: {item.meaningVi}
                {used && ' (đã dùng)'}
              </li>
            );
          })}
        </ul>
      </details>

      <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900">
        <ol
          ref={listRef}
          aria-live="polite"
          aria-label="Tin nhắn"
          className="max-h-[45vh] min-h-56 space-y-4 overflow-y-auto overscroll-contain p-4 sm:p-5"
        >
          {messages.map((message) =>
            message.from === 'partner' ? (
              <li key={message.id} className="max-w-[85%] space-y-1">
                <p className="text-sm font-semibold text-slate-300">{partner.name}</p>
                {mode === 'voice' && !message.revealed && !ended ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <SecondaryButton {...keepFocus} onClick={() => speak(message.text, partner.accent, 1)}>
                      <Volume2 className="h-4 w-4" /> Nghe tin nhắn
                    </SecondaryButton>
                    <button
                      type="button"
                      {...keepFocus}
                      onClick={() => updateMessage(message.id, { revealed: true })}
                      className="min-h-11 px-2 text-sm text-slate-400 underline"
                    >
                      Hiện chữ
                    </button>
                  </div>
                ) : (
                  <div className="flex items-start gap-1">
                    <p className="rounded-2xl rounded-tl-sm bg-slate-800 px-4 py-2.5 text-base text-slate-100" lang="en">
                      {message.text}
                    </p>
                    <button
                      type="button"
                      {...keepFocus}
                      aria-label="Nghe tin nhắn"
                      onClick={() => speak(message.text, partner.accent, 1)}
                      className="shrink-0 rounded-lg p-2.5 text-slate-400 hover:text-indigo-400"
                    >
                      <Volume2 className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </li>
            ) : (
              <li key={message.id} className="ml-auto max-w-[85%] space-y-2">
                <p className="ml-auto w-fit whitespace-pre-wrap rounded-2xl rounded-tr-sm bg-indigo-600 px-4 py-2.5 text-base text-white" lang="en">
                  {message.text}
                </p>
                {message.correction && !message.dismissed && (
                  <CorrectionNote
                    original={message.text}
                    correction={message.correction}
                    onDismiss={ended ? undefined : () => updateMessage(message.id, { dismissed: true })}
                  />
                )}
              </li>
            )
          )}
          {waiting && (
            <li className="flex items-center gap-2 text-sm text-slate-400">
              <Loader2 className="h-4 w-4 animate-spin" /> {partner.name} đang nhập…
            </li>
          )}
          {unanswered && (
            <li className="text-right">
              <SecondaryButton onClick={() => void askForReply(messages)}>Gửi lại tin vừa rồi</SecondaryButton>
            </li>
          )}
        </ol>

        {notice && <p className="border-t border-slate-800 px-4 py-3 text-sm text-slate-400 sm:px-5">{notice}</p>}

        {!ended && (
          <form
            ref={formRef}
            className="flex scroll-mb-40 items-end gap-2 border-t border-slate-800 p-3 sm:p-4"
            onSubmit={(event) => {
              event.preventDefault();
              send();
            }}
          >
            <textarea
              ref={textRef}
              autoFocus
              aria-label="Tin nhắn của bạn"
              placeholder="Gõ tin nhắn bằng tiếng Anh"
              lang="en"
              spellCheck={false}
              autoCapitalize="off"
              rows={1}
              maxLength={MAX_MESSAGE_LENGTH}
              className={`${inputClass} max-h-32 resize-none [field-sizing:content]`}
              value={text}
              onChange={(event) => setText(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                  event.preventDefault();
                  send();
                }
              }}
            />
            <PrimaryButton type="submit" aria-label="Gửi" disabled={!text.trim() || waiting || unanswered} className="h-12 !px-4">
              <Send className="h-4 w-4" />
            </PrimaryButton>
          </form>
        )}
      </div>

      {!ended && (
        <KeyHints
          hints={[
            ['Enter', 'gửi'],
            ['Shift+Enter', 'xuống dòng'],
            ['Ctrl', `nghe lại tin mới nhất của ${partner.name}`],
          ]}
        />
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-400">
          {myMessages.length}/{chat.goalTurns} tin{reachedGoal && !ended && '. Đủ rồi, bạn có thể chốt buổi hoặc chat tiếp.'}
        </p>
        {ended || reachedGoal ? (
          <PrimaryButton
            disabled={waiting}
            onClick={() => {
              stop();
              onChange(() => ({ chatEnded: true }));
              onDone();
            }}
          >
            Sang phần chốt
          </PrimaryButton>
        ) : (
          myMessages.length >= MIN_TURNS_TO_STOP && (
            <SecondaryButton
              disabled={waiting}
              onClick={() => {
                stop();
                onChange(() => ({ chatEnded: true }));
                onDone();
              }}
            >
              Dừng chat tại đây
            </SecondaryButton>
          )
        )}
      </div>
    </div>
  );
}

export function CorrectionNote({
  original,
  correction,
  onDismiss,
}: {
  original: string;
  correction: Correction;
  onDismiss?: () => void;
}) {
  // Words of the corrected sentence that the learner did not type.
  const { words } = checkDictation(correction.fixed, original);
  return (
    <div className="space-y-1 rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm">
      <p className="text-base text-slate-200" lang="en">
        {words.map((word, index) => (
          <React.Fragment key={index}>
            {index > 0 && ' '}
            {word.ok ? word.text : <strong className="text-emerald-400">{word.text}</strong>}
          </React.Fragment>
        ))}
      </p>
      <p className="leading-relaxed text-slate-400">{correction.whyVi}</p>
      {correction.natural && (
        <p className="leading-relaxed text-slate-400">
          Dev bản xứ hay viết:{' '}
          <span className="text-slate-200" lang="en">
            {correction.natural}
          </span>
        </p>
      )}
      {onDismiss && (
        <button type="button" onClick={onDismiss} className="py-1 text-slate-500 underline">
          Câu của tôi đúng, bỏ chỗ sửa này
        </button>
      )}
    </div>
  );
}

