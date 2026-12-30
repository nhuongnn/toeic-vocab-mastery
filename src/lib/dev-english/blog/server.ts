import { Readability } from '@mozilla/readability';
import type { BlogArticle } from '@/types/dev-english';
import { cleanUrl, getPageKey } from './blogs';
import { countLetters, toBlocks } from './blocks';
import { findFeedLinks, isFeed, parseFeed, parseListing, parsePage, type FoundPost, type PostList } from './feed';
import { BlogError, fetchPage } from './safe-fetch';

/** Where blogs without a named feed often keep it. */
const USUAL_FEEDS = ['feed', 'rss.xml', 'feed.xml', 'index.xml', 'atom.xml', 'rss'];
/** Less than this is a teaser or a "please enable JavaScript". */
const MIN_LETTERS = 600;
/** Captions add some text. More than this and the box holds other things as well. */
const MAX_EXTRA = 1.25;
/** Shorter texts, such as a name or a date, can be found all over a page. */
const MIN_KNOWN = 40;

async function readList(source: string): Promise<PostList> {
  const [address, category = ''] = source.split('#');
  const { url, body } = await fetchPage(address);
  return isFeed(body) ? parseFeed(body, url, decodeURIComponent(category)) : parseListing(parsePage(body), url);
}

/** Blogs turn away a server that asks too often, so a list is used again for a while, and longer when they do. */
const FRESH_MS = 15 * 60_000;
/** Pressing refresh again and again must not reach the blog each time. */
const REFRESH_MS = 60_000;
const MAX_KEPT = 40;
const kept = new Map<string, { at: number; list: PostList }>();

/**
 * The posts of a blog, newest first. `source` is the id of the blog: see data/dev-english/blogs.ts.
 * `refresh` asks the blog itself, and fails when it does not answer.
 */
export async function loadPosts(source: string, refresh = false): Promise<PostList> {
  const last = kept.get(source);
  if (last && Date.now() - last.at < (refresh ? REFRESH_MS : FRESH_MS)) return last.list;
  try {
    const list = await readList(source);
    if (list.posts.length === 0) throw new BlogError('missing', `no posts at ${source}`);
    kept.delete(source);
    kept.set(source, { at: Date.now(), list });
    if (kept.size > MAX_KEPT) kept.delete([...kept.keys()][0]);
    return list;
  } catch (err) {
    if (last && !refresh) return last.list;
    throw err;
  }
}

/** Finds where the posts of a blog can be read from, given the address of its page. */
export async function findBlog(input: string): Promise<{ id: string; name: string; url: string } | null> {
  const address = cleanUrl(input);
  if (!address) return null;
  const tryFeed = async (feed: string) => {
    const { url, body } = await fetchPage(feed);
    const list = isFeed(body) ? parseFeed(body, url) : null;
    if (!list?.posts.length) throw new Error('not a feed');
    return { id: feed, name: list.name.slice(0, 60) || new URL(address).hostname, url: address };
  };

  let page: Awaited<ReturnType<typeof fetchPage>> | null = null;
  let failure: unknown = null;
  try {
    page = await fetchPage(address);
  } catch (err) {
    // Some sites turn programs away from their pages and still offer the feed to them.
    failure = err;
  }
  if (page && isFeed(page.body)) {
    const list = parseFeed(page.body, page.url);
    const home = new URL(address).origin;
    return list.posts.length > 0 ? { id: address, name: list.name.slice(0, 60) || new URL(address).hostname, url: home } : null;
  }

  const { origin, pathname } = new URL(page?.url ?? address);
  const folder = `${origin}${pathname.replace(/\/+$/, '')}`;
  const document = page && parsePage(page.body);
  const named = document && page ? findFeedLinks(document, page.url).slice(0, 3) : [];
  // The page of one topic can name only the feed of the whole site and still have its own.
  const own = folder === origin ? [] : [`${folder}/feed`];
  for (const feed of named.length > 0 ? [...own, ...named] : []) {
    const found = await tryFeed(feed).catch(() => null);
    if (found) return found;
  }
  // A page that lists the posts of one topic says more than a feed of the whole site.
  const listed = document && page ? parseListing(document, page.url) : null;
  if (listed && listed.posts.length >= 3) return { id: address, name: listed.name.slice(0, 60) || new URL(address).hostname, url: address };

  const guesses = [...new Set([folder, origin])].flatMap((start) => USUAL_FEEDS.map((name) => `${start}/${name}`));
  const found = await Promise.any(guesses.map(tryFeed)).catch(() => null);
  if (!found && failure) throw failure;
  return found;
}

const getMeta = (document: Document, ...names: string[]) => {
  for (const name of names) {
    const value = document.querySelector(`meta[property="${name}"], meta[name="${name}"]`)?.getAttribute('content')?.trim();
    if (value) return value;
  }
  return '';
};

const toIso = (text: string | null | undefined) => {
  const time = Date.parse(text ?? '');
  return Number.isNaN(time) ? '' : new Date(time).toISOString();
};

/** "Title | Site" and "Title - Site" without the site. */
const cutSite = (title: string) => title.replace(/\s+[|\\\u2013\u2014]\s+[^|\\\u2013\u2014]{2,40}$/, '').trim();

/** Figures drawn by a script are not in the page. Their captions still say what they show. */
function keepCaptions(document: Document) {
  for (const figure of document.querySelectorAll('figure')) {
    const caption = figure.querySelector('figcaption')?.textContent?.replace(/\s+/g, ' ').trim();
    if (!caption || figure.querySelector('img,pre,code,table,blockquote')) continue;
    const [text, emphasis] = [document.createElement('p'), document.createElement('em')];
    emphasis.textContent = caption;
    text.append(emphasis);
    figure.replaceWith(text);
  }
}

const countFigures = (blocks: BlogArticle['blocks']) => blocks.filter(({ type }) => type !== 'text').length;

/** Readability drops boxes that hold only a picture. A box of the page with the same text and more pictures is better. */
function withFigures(blocks: BlogArticle['blocks'], boxes: BlogArticle['blocks'][]): BlogArticle['blocks'] {
  const letters = countLetters(blocks);
  const fits = (box: BlogArticle['blocks']) => countLetters(box) >= letters * 0.98 && countLetters(box) <= letters * MAX_EXTRA;
  const known = new Set(blocks.flatMap((block) => (block.type === 'text' && block.md.length >= MIN_KNOWN ? [block.md] : [])));
  const isKnown = (block: BlogArticle['blocks'][number]) => block.type === 'text' && known.has(block.md);
  // What stands before and after the text is the header of the page and links to other articles.
  const cut = boxes.map((box) => box.slice(Math.max(0, box.findIndex(isKnown)), box.findLastIndex(isKnown) + 1));
  return cut.find((box) => fits(box) && countFigures(box) > countFigures(blocks)) ?? blocks;
}

/** The article in a page, without its menus. Null when there is none. */
export function readArticle(html: string, url: string): BlogArticle | null {
  const document = parsePage(html);
  const site = getMeta(document, 'og:site_name') || new URL(url).hostname.replace(/^www\./, '');
  const heading = document.querySelector('h1')?.textContent?.replace(/\s+/g, ' ').trim();
  const named = getMeta(document, 'og:title') || document.title;
  // A heading can hold the words of an animation as well.
  const title = heading && named.includes(heading) ? heading : cutSite(named) || heading || url;
  const published = getMeta(document, 'article:published_time');
  keepCaptions(document);
  // Readability changes the page, so this comes first.
  const boxes = [...document.querySelectorAll('article, main')].map((box) => toBlocks(box, url));
  const parsed = new Readability(document).parse();
  if (!parsed?.content) return null;
  const blocks = dropTitle(withFigures(toBlocks(parsePage(`<html><body>${parsed.content}</body></html>`).body, url), boxes), title);
  if (countLetters(blocks) < MIN_LETTERS) return null;
  const author = parsed.byline?.replace(/\s+/g, ' ').trim() ?? '';
  return { url, title, site, author: author.length <= 120 && author !== site ? author : '', publishedAt: toIso(published || parsed.publishedTime), blocks };
}

function readPost(post: FoundPost, site: string): BlogArticle | null {
  const blocks = dropTitle(toBlocks(parsePage(`<html><body>${post.html}</body></html>`).body, post.url), post.title);
  if (countLetters(blocks) < MIN_LETTERS) return null;
  return { url: post.url, title: post.title, site, author: '', publishedAt: post.publishedAt, blocks };
}

const dropTitle = (blocks: BlogArticle['blocks'], title: string) => {
  const at = blocks.findIndex((block) => block.type === 'text');
  const first = blocks[at];
  return first?.type === 'text' && first.md.replace(/^#+ /, '') === title ? blocks.filter((_, index) => index !== at) : blocks;
};

/** Reads an article from its page, or from the feed of its blog when the page turns programs away. */
export async function loadArticle(input: string, source: string | null): Promise<BlogArticle> {
  const address = cleanUrl(input);
  if (!address) throw new BlogError('missing', 'not a link');
  let failure = new BlogError('missing', `no article at ${address}`);
  try {
    const { url, body } = await fetchPage(address);
    const article = readArticle(body, url);
    if (article) return article;
  } catch (err) {
    if (!(err instanceof BlogError)) throw err;
    failure = err;
  }
  if (source) {
    const list = await loadPosts(source).catch(() => null);
    const post = list?.posts.find(({ url }) => getPageKey(url) === getPageKey(address));
    const article = post && readPost(post, list?.name ?? '');
    if (article) return article;
  }
  throw failure;
}
