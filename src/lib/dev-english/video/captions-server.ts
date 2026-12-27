import type { VideoLine, VideoTranscript } from '@/types/dev-english';
import { parseJson3 } from './transcript';
import { fetchCaptionsWithTool } from './library-server';

interface CaptionTrack {
  baseUrl: string;
  languageCode: string;
  kind?: string;
}

interface PlayerResponse {
  playabilityStatus?: { status?: string };
  videoDetails?: { title?: string; author?: string; lengthSeconds?: string };
  captions?: { playerCaptionsTracklistRenderer?: { captionTracks?: CaptionTrack[] } };
}

/** The website's own client asks for a proof token. The phone clients hand out caption links without one. */
const CLIENTS = [
  { clientName: 'IOS', clientVersion: '20.10.4' },
  { clientName: 'ANDROID', clientVersion: '20.10.38' },
];
const TIMEOUT_MS = 12_000;

/** Written captions beat recognised speech. */
export function pickEnglish<T extends { languageCode: string; kind?: string }>(tracks: T[]): T | undefined {
  const english = tracks.filter(({ languageCode }) => /^en\b/i.test(languageCode));
  return english.find(({ kind }) => kind !== 'asr') ?? english[0];
}

async function askPlayer(videoId: string, client: (typeof CLIENTS)[number]): Promise<PlayerResponse> {
  const res = await fetch('https://www.youtube.com/youtubei/v1/player?prettyPrint=false', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ context: { client: { ...client, hl: 'en' } }, videoId }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`player answered HTTP ${res.status}`);
  return (await res.json()) as PlayerResponse;
}

async function readTrack(track: CaptionTrack): Promise<VideoLine[]> {
  const url = new URL(track.baseUrl);
  if (url.protocol !== 'https:' || !/(^|\.)youtube\.com$/.test(url.hostname)) throw new Error('unexpected caption host');
  url.searchParams.set('fmt', 'json3');
  const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!res.ok) throw new Error(`captions answered HTTP ${res.status}`);
  return parseJson3(await res.json());
}

export async function fetchTitle(videoId: string): Promise<{ title: string; author: string } | null> {
  try {
    const link = encodeURIComponent(`https://www.youtube.com/watch?v=${videoId}`);
    const res = await fetch(`https://www.youtube.com/oembed?format=json&url=${link}`, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!res.ok) return null;
    const data = (await res.json()) as { title?: string; author_name?: string };
    return { title: data.title ?? '', author: data.author_name ?? '' };
  } catch {
    return null;
  }
}

/** Title and English captions. `lines` is empty when YouTube gives no captions; null when it gives nothing at all. */
export async function fetchTranscript(videoId: string): Promise<VideoTranscript | null> {
  let details: PlayerResponse['videoDetails'];
  for (const client of CLIENTS) {
    try {
      const player = await askPlayer(videoId, client);
      details ??= player.videoDetails;
      const track = pickEnglish(player.captions?.playerCaptionsTracklistRenderer?.captionTracks ?? []);
      if (!track) continue;
      const lines = await readTrack(track);
      if (lines.length === 0) continue;
      return {
        videoId,
        title: player.videoDetails?.title ?? '',
        author: player.videoDetails?.author ?? '',
        duration: Number(player.videoDetails?.lengthSeconds) || Math.ceil(lines[lines.length - 1].end),
        source: track.kind === 'asr' ? 'auto' : 'manual',
        lines,
      };
    } catch (err) {
      console.warn(`[Dev English] Captions through ${client.clientName} failed:`, err instanceof Error ? err.message : err);
    }
  }

  const info = details?.title ? { title: details.title, author: details.author ?? '' } : await fetchTitle(videoId);
  if (!info) return null;
  const spare = await fetchCaptionsWithTool(videoId);
  return {
    videoId,
    ...info,
    duration: Number(details?.lengthSeconds) || 0,
    source: spare?.source ?? 'auto',
    lines: spare?.lines ?? [],
  };
}
