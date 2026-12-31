import type { SpokenPart, VoiceOption } from './speech';

/** Sound of whole parts, kept in this browser so that listening again costs no request. */

const CACHE = 'dev-english-voice';
/** Up to 12 MB each. */
const MAX_KEPT = 25;

async function addressOf({ lang, text }: SpokenPart, voice: VoiceOption): Promise<string> {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${lang}:${voice.id}:${text}`));
  return `/dev-english-voice/${[...new Uint8Array(hash)].map((byte) => byte.toString(16).padStart(2, '0')).join('')}`;
}

/** Private windows and pages without https have no cache: nothing is found there. */
export async function findVoice(part: SpokenPart, voice: VoiceOption): Promise<Uint8Array | null> {
  try {
    const kept = await (await caches.open(CACHE)).match(await addressOf(part, voice));
    return kept ? new Uint8Array(await kept.arrayBuffer()) : null;
  } catch {
    return null;
  }
}

export async function keepVoice(part: SpokenPart, voice: VoiceOption, samples: Blob): Promise<void> {
  try {
    const cache = await caches.open(CACHE);
    await cache.put(await addressOf(part, voice), new Response(samples));
    const kept = await cache.keys();
    await Promise.all(kept.slice(0, Math.max(0, kept.length - MAX_KEPT)).map((oldest) => cache.delete(oldest)));
  } catch {
    // Still played, only not kept.
  }
}
