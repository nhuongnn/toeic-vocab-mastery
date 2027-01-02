import type { Episode } from '@/types/dev-english';
import { podcastShows, type PodcastShow } from '@/data/dev-english/podcasts';

/** "<show>/<episode>", such as "news/185". YouTube ids have no slash, so the two are never mixed up. */
const EPISODE_ID = /^([a-z]+)\/([a-z0-9][a-z0-9-]{0,80})$/i;
const MAX_EXCERPT = 220;
/** Where the sound itself is, behind the counters of listeners in the feed's link. Nothing else is ever fetched or played. */
const SOUND_FILE = /(?:download\.softskills\.audio|cdn\.changelog\.com)\/[^\s"?<>]+\.mp3/;

export const findShow = (id: string): PodcastShow | undefined => podcastShows.find((show) => show.id === id);

/** The show of an episode id. Undefined for a YouTube id or an unknown show. */
export function getShow(episodeId: string): PodcastShow | undefined {
  const match = episodeId.match(EPISODE_ID);
  return match ? findShow(match[1]) : undefined;
}

export const isEpisodeId = (id: string): boolean => getShow(id) !== undefined;

export const getListenHref = (id: string, seconds = 0): string =>
  `/dev-english/podcasts/listen?e=${id}${seconds > 0 ? `&t=${Math.floor(seconds)}` : ''}`;

/** The file of a Soft Skills Engineering episode, whose name is in the id. Null for other shows. */
export const getSoundFile = (id: string): string | null =>
  getShow(id)?.id === 'softskills' ? `https://download.softskills.audio/sse-${id.split('/')[1]}.mp3` : null;

/** What the page plays. Many files of Soft Skills Engineering have a changing bitrate, and need help to be in time with the captions. */
export const getPlayedUrl = ({ id, audioUrl }: Pick<Episode, 'id' | 'audioUrl'>): string =>
  getSoundFile(id) === audioUrl ? `/api/dev-english/podcasts/sound?e=${id}` : audioUrl;

const SOFT_SKILLS_PAGE = /^\/\d{4}\/\d{2}\/\d{2}\/episode-(\d+)/;

/** The episode in a link to its page or its sound file on one of the two sites. */
export function parseEpisodeLink(input: string): string | null {
  const text = input.trim();
  if (isEpisodeId(text)) return text;
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
  } catch {
    return null;
  }
  const file = url.href.match(/download\.softskills\.audio\/sse-([a-z0-9-]+)\.mp3/);
  if (file) return `softskills/${file[1]}`;
  const host = url.hostname.replace(/^www\./, '');
  if (host === 'softskills.audio') {
    const number = url.pathname.match(SOFT_SKILLS_PAGE)?.[1];
    return number ? `softskills/${number.padStart(3, '0')}` : null;
  }
  if (host !== 'changelog.com') return null;
  const [show, episode] = url.pathname.split('/').filter(Boolean);
  const id = `${show === 'interviews' ? 'podcast' : show}/${episode}`;
  return episode && show !== 'softskills' && isEpisodeId(id) ? id : null;
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

function decode(text: string): string {
  return text.replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (whole, hex: string, code: string, name: string) => {
    const point = hex ? parseInt(hex, 16) : Number(code);
    if (hex || code) return point > 0 && point <= 0x10ffff ? String.fromCodePoint(point) : whole;
    return ENTITIES[name] ?? whole;
  });
}

/** Descriptions are HTML written as text. */
function toExcerpt(description: string): string {
  const html = decode(description.replace(/^\s*<!\[CDATA\[|\]\]>\s*$/g, ''));
  const text = decode(html.replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^In this episode, Dave and Jamison answer (?:these questions|this question):\s*/i, '');
  return text.length > MAX_EXCERPT ? `${text.slice(0, MAX_EXCERPT).replace(/\s\S*$/, '')}…` : text;
}

/** Seconds from "25:46", "1:44:02" or "1546". */
function parseDuration(text: string): number {
  const total = text.split(':').reduce((sum, part) => sum * 60 + Number(part), 0);
  return Number.isFinite(total) ? Math.round(total) : 0;
}

/** The episodes of a show, newest first. Entries without a usable link or sound file are left out. */
export function parseEpisodes(xml: string, show: PodcastShow): Episode[] {
  const seen = new Set<string>();
  return xml
    .split(/<item[\s>]/)
    .slice(1)
    .flatMap((item): Episode[] => {
      const read = (pattern: RegExp) => item.match(pattern)?.[1]?.trim() ?? '';
      const file = read(/<enclosure[^>]*\surl="([^"]+)"/).match(SOUND_FILE)?.[0];
      const page = read(/<link>([^<]+)<\/link>/);
      const published = Date.parse(read(/<pubDate>([^<]+)<\/pubDate>/));
      if (!file || Number.isNaN(published)) return [];
      const audioUrl = `https://${file}`;
      const id = parseEpisodeLink(show.id === 'softskills' ? audioUrl : page);
      if (!id || getShow(id) !== show || seen.has(id)) return [];
      seen.add(id);
      return [
        {
          id,
          title: decode(read(/<title>([\s\S]*?)<\/title>/).replace(/^<!\[CDATA\[|\]\]>$/g, '')),
          show: show.name,
          publishedAt: new Date(published).toISOString(),
          duration: parseDuration(read(/<itunes:duration>([^<]+)<\/itunes:duration>/)),
          excerpt: toExcerpt(read(/<description>([\s\S]*?)<\/description>/)),
          url: /^https:\/\//.test(page) ? page : show.site,
          audioUrl,
        },
      ];
    })
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
}

/** Episodes whose title, number or description holds every word. */
export function searchEpisodes(episodes: Episode[], query: string): Episode[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return episodes;
  return episodes.filter(({ id, title, excerpt }) => {
    const text = `${id.replace('/', ' ')} ${title} ${excerpt}`.toLowerCase();
    return words.every((word) => text.includes(word));
  });
}
