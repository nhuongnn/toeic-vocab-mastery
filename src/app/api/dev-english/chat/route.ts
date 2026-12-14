import { NextResponse } from 'next/server';
import { getChatItems, getDevSession } from '@/data/dev-english';
import { generateContentCloudflare, isCloudflareChatConfigured } from '@/lib/ai/cloudflare-provider';
import { generateContentGemini, isGeminiConfigured } from '@/lib/ai/gemini-provider';
import { canUseProvider, checkUserAIQuota, recordUserAIUsage } from '@/lib/ai/system-ai-settings';
import {
  MAX_MESSAGE_LENGTH,
  buildChatPrompt,
  buildReplyOnlyPrompt,
  getScriptedReply,
  toAiHistory,
} from '@/lib/dev-english/chat-prompt';
import { mergeCorrections, type AiCorrection } from '@/lib/dev-english/corrections';
import { safeParseJsonObject } from '@/lib/roleplay/router';
import type { ChatTurnResponse, DevChatMessage } from '@/types/dev-english';

const MAX_MESSAGES = 80;
const GEMINI_TIMEOUT_MS = 20_000;

interface RequestBody {
  sessionId?: unknown;
  messages?: unknown;
  userId?: string;
  userEmail?: string;
  guestId?: string;
}

type ChatLine = Pick<DevChatMessage, 'from' | 'text'>;

function readMessages(value: unknown): ChatLine[] | null {
  if (!Array.isArray(value) || value.length === 0 || value.length > MAX_MESSAGES) return null;
  const lines: ChatLine[] = [];
  for (const entry of value) {
    const { from, text } = (entry ?? {}) as Partial<ChatLine>;
    if ((from !== 'me' && from !== 'partner') || typeof text !== 'string') return null;
    if (!text.trim() || text.length > MAX_MESSAGE_LENGTH * 2) return null;
    lines.push({ from, text: text.trim() });
  }
  const last = lines[lines.length - 1];
  return last.from === 'me' && last.text.length <= MAX_MESSAGE_LENGTH ? lines : null;
}

function withTimeout<T>(work: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`timed out after ${ms}ms`)), ms);
  });
  return Promise.race([work, timeout]).finally(() => clearTimeout(timer));
}

export async function POST(request: Request) {
  let body: RequestBody;
  try {
    body = (await request.json()) as RequestBody;
  } catch {
    return NextResponse.json({ error: 'Dữ liệu gửi lên không hợp lệ.' }, { status: 400 });
  }

  // The scenario is looked up here, so the browser can never supply its own prompt.
  const session = typeof body.sessionId === 'string' ? getDevSession(body.sessionId) : undefined;
  const messages = readMessages(body.messages);
  if (!session || !messages) {
    return NextResponse.json({ error: 'Buổi học hoặc tin nhắn không hợp lệ.' }, { status: 400 });
  }

  const { chat } = session;
  const message = messages[messages.length - 1].text;
  const turn = messages.filter((line) => line.from === 'me').length;
  const account = { userId: body.userId, userEmail: body.userEmail, guestId: body.guestId };

  const scripted = (noticeVi: string) =>
    NextResponse.json<ChatTurnResponse>({
      reply: getScriptedReply(chat, turn),
      correction: mergeCorrections(message, null),
      source: 'scripted',
      noticeVi,
    });

  const quota = await checkUserAIQuota(account);
  if (!quota.allowed) {
    return scripted(quota.reason ?? 'Đã hết lượt AI hôm nay.');
  }

  if (canUseProvider('gemini') && isGeminiConfigured()) {
    try {
      const raw = await withTimeout(
        generateContentGemini({
          contents: toAiHistory(messages).map(({ role, text }) => ({ role, parts: [{ text }] })),
          config: {
            systemInstruction: buildChatPrompt(chat, getChatItems(session), turn, message),
            temperature: 0.2,
            responseMimeType: 'application/json',
          },
        }),
        GEMINI_TIMEOUT_MS
      );
      const parsed = safeParseJsonObject<{ reply?: unknown; correction?: AiCorrection | null }>(raw);
      if (typeof parsed?.reply === 'string' && parsed.reply.trim()) {
        recordUserAIUsage({ ...account, provider: 'gemini' });
        return NextResponse.json<ChatTurnResponse>({
          reply: parsed.reply.trim(),
          correction: mergeCorrections(message, parsed.correction),
          source: 'ai',
        });
      }
    } catch (err) {
      console.warn('[Dev English] Gemini failed:', err instanceof Error ? err.message : err);
    }
  }

  if (canUseProvider('cloudflare') && isCloudflareChatConfigured()) {
    try {
      const reply = await generateContentCloudflare(
        toAiHistory(messages).map(({ role, text }) => ({ role: role === 'user' ? 'user' : 'assistant', content: text })),
        buildReplyOnlyPrompt(chat, turn),
        { maxTokens: 120, timeoutMs: 15_000 }
      );
      if (reply.trim()) {
        recordUserAIUsage({ ...account, provider: 'cloudflare' });
        return NextResponse.json<ChatTurnResponse>({
          reply: reply.trim().replace(/^["']|["']$/g, ''),
          correction: mergeCorrections(message, null),
          source: 'ai',
          noticeVi: 'Đang dùng AI dự phòng, nên lượt này chỉ bắt được các lỗi quen thuộc.',
        });
      }
    } catch (err) {
      console.warn('[Dev English] Cloudflare failed:', err instanceof Error ? err.message : err);
    }
  }

  return scripted('AI đang bận, nên cuộc chat chuyển sang kịch bản soạn sẵn. Các lỗi quen thuộc vẫn được kiểm tra.');
}
