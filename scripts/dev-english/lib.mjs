import fs from 'node:fs';
import path from 'node:path';

const WHISPER_MODEL = '@cf/openai/whisper-large-v3-turbo';

export function loadEnv() {
  const envPath = path.resolve(process.cwd(), '.env.local');
  if (!fs.existsSync(envPath)) throw new Error('Không tìm thấy .env.local. Hãy chạy script từ thư mục gốc của dự án.');
  const env = {};
  for (const line of fs.readFileSync(envPath, 'utf-8').split('\n')) {
    const match = line.match(/^([^#=]+)=(.*)$/);
    if (match) env[match[1].trim()] = match[2].trim().replace(/^["']|["']$/g, '');
  }
  return env;
}

function cloudflareError(name, status, body) {
  if (status === 429) {
    return new Error('Đã hết hạn mức Cloudflare miễn phí hôm nay (10.000 neuron). Hạn mức được cấp lại lúc 07:00 sáng giờ Việt Nam.');
  }
  return new Error(`${name} HTTP ${status}: ${JSON.stringify(body?.errors ?? body)?.slice(0, 200)}`);
}

/** Send an audio buffer to Whisper on Cloudflare Workers AI. Returns { text, segments, vtt }. */
export async function transcribe(env, audio, options = {}) {
  const accountId = env.CLOUDFLARE_ACCOUNT_ID;
  const token = env.CLOUDFLARE_API_TOKEN;
  if (!accountId || !token) throw new Error('Thiếu CLOUDFLARE_ACCOUNT_ID hoặc CLOUDFLARE_API_TOKEN trong .env.local.');

  const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${WHISPER_MODEL}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      audio: Buffer.from(audio).toString('base64'),
      language: 'en',
      condition_on_previous_text: false,
      ...options,
    }),
    signal: AbortSignal.timeout(120_000),
  });
  const body = await res.json().catch(() => null);
  if (!res.ok || !body?.success) throw cloudflareError('Whisper', res.status, body);
  const result = body.result;
  return {
    text: (result.text ?? result.transcription_info?.text ?? '').trim(),
    segments: result.segments ?? result.transcription_info?.segments ?? [],
    vtt: result.vtt ?? '',
    raw: result,
  };
}

/** Lowercase words only, so punctuation and casing never affect a comparison. */
export function toWords(text) {
  return text.toLowerCase().replace(/’/g, "'").match(/[a-z0-9]+(?:'[a-z]+)*/g) ?? [];
}

/**
 * Second recogniser, used only to cross-check timings. Returns [{ word, start, end }].
 * Costs about 473 neurons per audio minute, ten times more than Whisper. The free daily
 * quota (10,000) is shared with the app's image and chat features.
 */
export async function transcribeNova(env, audio, contentType = 'audio/mpeg') {
  const url = `https://api.cloudflare.com/client/v4/accounts/${env.CLOUDFLARE_ACCOUNT_ID}/ai/run/@cf/deepgram/nova-3?language=en`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.CLOUDFLARE_API_TOKEN}`, 'Content-Type': contentType },
    body: audio,
    signal: AbortSignal.timeout(120_000),
  });
  const body = await res.json().catch(() => null);
  const best = (body?.result ?? body)?.results?.channels?.[0]?.alternatives?.[0];
  if (!best) throw cloudflareError('Nova-3', res.status, body);
  return best.words;
}
