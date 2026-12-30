import { DOMParser, parseHTML } from 'linkedom';
import type { BlogPost } from '@/types/dev-english';
import { cleanUrl, getPageKey } from './blogs';

export interface FoundPost extends BlogPost {
  /** The article itself, when the feed carries it. */
  html: string;
}

export interface PostList {
  name: string;
  posts: FoundPost[];
}

const MAX_POSTS = 100;
const EXCERPT = 220;

export const parsePage = (html: string) => parseHTML(html).document as unknown as Document;

const squeeze = (text: string | null | undefined) => (text ?? '').replace(/\s+/g, ' ').trim();

function toIso(text: string | null | undefined): string {
  const date = squeeze(text);
  if (!date) return '';
  // A day without a time would be read in the time zone of the server.
  const time = Date.parse(/\d:\d|T\d|^\d{4}-/.test(date) ? date : `${date} UTC`);
  return Number.isNaN(time) ? '' : new Date(time).toISOString();
}

function toExcerpt(html: string): string {
  if (!html) return '';
  const { document } = parseHTML(`<html><body>${html}</body></html>`);
  document.querySelectorAll('script,style,figure,h1,h2,h3').forEach((element) => element.remove());
  const text = squeeze(document.body.textContent);
  return text.length > EXCERPT ? `${text.slice(0, text.lastIndexOf(' ', EXCERPT))}…` : text;
}

/** Newest first. Posts without a date keep their order at the end. */
function sortPosts(posts: FoundPost[]): FoundPost[] {
  const seen = new Set<string>();
  return posts
    .filter(({ url }) => !seen.has(getPageKey(url)) && seen.add(getPageKey(url)))
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
    .slice(0, MAX_POSTS);
}

export const isFeed = (text: string) => /^\s*(<\?xml[^>]*>\s*)?(<!--[\s\S]*?-->\s*|<\?[^>]*>\s*)*<(rss|feed|rdf:RDF)[\s>]/i.test(text.replace(/^\ufeff/, ''));

/** Reads RSS and Atom. */
export function parseFeed(xml: string, base: string, category = ''): PostList {
  const document = new DOMParser().parseFromString(xml.replace(/^\ufeff/, ''), 'text/xml') as unknown as Document;
  const pick = (element: Element, ...names: string[]) => {
    for (const name of names) {
      const found = [...element.children].find((child) => child.nodeName.toLowerCase() === name);
      if (found?.textContent?.trim()) return found.textContent;
    }
    return '';
  };
  const channel = document.querySelector('channel') ?? document.documentElement;
  const posts = [...document.querySelectorAll('item, entry')].flatMap((item): FoundPost[] => {
    const children = [...item.children];
    if (category && !children.some((child) => child.nodeName.toLowerCase() === 'category' && squeeze(child.textContent) === category)) return [];
    const links = children.filter((child) => child.nodeName.toLowerCase() === 'link');
    const link = links.find((one) => (one.getAttribute('rel') ?? 'alternate') === 'alternate') ?? links[0];
    const address = link?.getAttribute('href') || squeeze(link?.textContent) || squeeze(pick(item, 'guid'));
    const url = resolveUrl(address, base);
    const title = squeeze(parsePlain(pick(item, 'title')));
    if (!url || !title) return [];
    const html = pick(item, 'content:encoded', 'content', 'description', 'summary');
    return [{
      url,
      title,
      publishedAt: toIso(pick(item, 'pubdate', 'published', 'dc:date', 'updated')),
      excerpt: toExcerpt(pick(item, 'description', 'summary') || html),
      html,
    }];
  });
  return { name: squeeze(pick(channel, 'title')), posts: sortPosts(posts) };
}

/** Titles hold entities such as &amp; twice encoded now and then. */
const parsePlain = (text: string) => (/&[#\w]+;/.test(text) ? (parseHTML(`<p>${text.replace(/</g, '&lt;')}</p>`).document.querySelector('p')?.textContent ?? text) : text);

function resolveUrl(address: string | null | undefined, base: string): string | null {
  if (!address) return null;
  try {
    return cleanUrl(new URL(address, base).href);
  } catch {
    return null;
  }
}

/** The feeds a page names, those of comments left out. */
export function findFeedLinks(document: Document, base: string): string[] {
  return [...document.querySelectorAll('link[rel~="alternate"]')]
    .filter((link) => /rss|atom/.test(link.getAttribute('type') ?? ''))
    .filter((link) => !/comments/i.test(`${link.getAttribute('title')} ${link.getAttribute('href')}`))
    .flatMap((link) => resolveUrl(link.getAttribute('href'), base) ?? []);
}

const HEADINGS = 'h1,h2,h3,h4,h5,h6';
const DATE = /(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.? \d{1,2},? \d{4}\b|\b\d{4}-\d{2}-\d{2}\b/;

/** A link this long is a title. Those of topics and authors are shorter. */
const TITLE_LETTERS = 20;

/** Reads a page that lists posts, for blogs without a feed: links to posts, with a date close by. */
export function parseListing(document: Document, base: string): PostList {
  const byHeading = readPosts(document, base, (link) => link.closest(HEADINGS) ?? link.querySelector(HEADINGS));
  const posts =
    byHeading.length >= 3 ? byHeading : readPosts(document, base, (link) => (squeeze(link.textContent).length >= TITLE_LETTERS ? link : null));
  const name = document.querySelector('meta[property="og:site_name"]')?.getAttribute('content') ?? document.querySelector('title')?.textContent;
  return { name: squeeze(name), posts: sortPosts(posts) };
}

function readPosts(document: Document, base: string, findTitle: (link: Element) => Element | null): FoundPost[] {
  const host = new URL(base).hostname.replace(/^www\./, '');
  const links = [...document.querySelectorAll('a[href]')].flatMap((link) => {
    const title = findTitle(link);
    const url = resolveUrl(link.getAttribute('href'), base);
    if (!title || !url || !new URL(url).hostname.endsWith(host) || getPageKey(url) === getPageKey(base)) return [];
    return [{ link, title: squeeze(title.textContent), url }];
  });
  // How many different posts each box on the page holds.
  const held = new Map<Element, Set<string>>();
  for (const { link, url } of links) {
    for (let box: Element | null = link; box; box = box.parentElement) held.set(box, (held.get(box) ?? new Set()).add(url));
  }
  return links.flatMap(({ link, title, url }): FoundPost[] => {
    // The biggest box that holds this post and no other one.
    let box = link;
    while (box.parentElement && held.get(box.parentElement)?.size === 1) box = box.parentElement;
    const time = box.querySelector('time');
    const publishedAt = toIso(time?.getAttribute('datetime')) || toIso(time?.textContent) || toIso(box.textContent?.match(DATE)?.[0]);
    if (!title || !publishedAt) return [];
    const summary = [...box.querySelectorAll('p')].map((text) => squeeze(text.textContent)).find((text) => text.length > 40 && text !== title);
    return [{ url, title, publishedAt, excerpt: summary?.slice(0, EXCERPT) ?? '', html: '' }];
  });
}
