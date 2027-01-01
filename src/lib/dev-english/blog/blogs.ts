import type { DevEnglishProgress, FollowedBlog } from '@/types/dev-english';
import { engineeringBlogs, type EngineeringBlog } from '@/data/dev-english/blogs';

export const MAX_ADDED_BLOGS = 30;
export const POSTS_PER_PAGE = 10;
/** One list can show the posts of this many blogs. Above the built-in and added ones together, since undoing a deletion can go over the limit. */
const MAX_LISTED_BLOGS = 50;
const MAX_ID = 500;

/** An https address without what only tracks the reader. Null when it is not one. */
export function cleanUrl(input: string): string | null {
  const text = input.trim();
  if (!text || /\s/.test(text)) return null;
  let url: URL;
  try {
    url = new URL(/^[a-z][a-z\d+.-]*:/i.test(text) ? text : `https://${text}`);
  } catch {
    return null;
  }
  if (url.protocol === 'http:') url.protocol = 'https:';
  if (url.protocol !== 'https:' || !url.hostname.includes('.') || url.username || url.password) return null;
  url.hash = '';
  for (const key of [...url.searchParams.keys()]) {
    if (/^utm_/i.test(key) || (key === 'source' && url.searchParams.get(key)?.startsWith('rss'))) url.searchParams.delete(key);
  }
  return url.href;
}

/** Equal for two links to the same page. */
export const getPageKey = (url: string) => url.replace(/^https?:\/\/(www\.)?/, '').replace(/[?#].*$/, '').replace(/\/+$/, '').toLowerCase();

/** The ids of blogs in a request. Null when one is wrong, or there are none or too many. */
export function readBlogIds(values: string[]): string[] | null {
  const ids = [...new Set(values)];
  const isFine = (id: string) => id.length <= MAX_ID && /^https:\/\/[^\s"\\]+$/.test(id);
  return ids.length > 0 && ids.length <= MAX_LISTED_BLOGS && ids.every(isFine) ? ids : null;
}

const isBuiltIn = (id: string) => engineeringBlogs.some((blog) => blog.id === id);

export function findBuiltIn(input: string): EngineeringBlog | undefined {
  const url = cleanUrl(input);
  return url ? engineeringBlogs.find((blog) => [blog.url, blog.id].some((own) => getPageKey(own) === getPageKey(url))) : undefined;
}

export function listBlogs({ blogs }: Pick<DevEnglishProgress, 'blogs'>) {
  const added = Object.entries(blogs)
    .filter(([id]) => !isBuiltIn(id))
    .sort(([, a], [, b]) => a.addedAt.localeCompare(b.addedAt))
    .map(([id, { name, url }]): EngineeringBlog => ({ id, name, url }));
  return {
    shown: [...engineeringBlogs.filter(({ id }) => !blogs[id]?.removed), ...added],
    added,
    removed: engineeringBlogs.filter(({ id }) => blogs[id]?.removed),
  };
}

/** Also brings back a built-in blog that was removed. */
export function addBlog(progress: DevEnglishProgress, { id, name, url }: EngineeringBlog, now: Date = new Date()): DevEnglishProgress {
  const addedAt = now.toISOString();
  if (isBuiltIn(id)) return progress.blogs[id] ? without(progress, id, addedAt) : progress;
  return { ...progress, blogs: { ...progress.blogs, [id]: { name, url, addedAt } }, updatedAt: addedAt };
}

/** A built-in blog cannot leave the list in the code, so an entry marks it as removed. */
export function removeBlog(progress: DevEnglishProgress, id: string, now: Date = new Date()): DevEnglishProgress {
  const builtIn = engineeringBlogs.find((blog) => blog.id === id);
  if (!builtIn) return without(progress, id, now.toISOString());
  const mark: FollowedBlog = { name: builtIn.name, url: builtIn.url, addedAt: now.toISOString(), removed: true };
  return { ...progress, blogs: { ...progress.blogs, [id]: mark }, updatedAt: mark.addedAt };
}

function without(progress: DevEnglishProgress, id: string, updatedAt: string): DevEnglishProgress {
  const blogs = { ...progress.blogs };
  delete blogs[id];
  return { ...progress, blogs, updatedAt };
}
