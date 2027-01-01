import Link from 'next/link';
import type { BlogPost } from '@/types/dev-english';
import { formatDate, getReadHref } from './links';

export const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500';
export const TITLE = `text-base font-semibold leading-snug text-slate-100 hover:underline ${FOCUS}`;

/** A post in a list. `blogName` is for lists that hold the posts of several blogs. */
export function PostRow({ post, blogId, blogName }: { post: BlogPost; blogId: string; blogName?: string }) {
  const { url, title, publishedAt, excerpt } = post;
  const date = formatDate(publishedAt);
  return (
    <li className="space-y-1 py-4 first:pt-0">
      <Link href={getReadHref(url, blogId, publishedAt)} lang="en" className={TITLE}>{title}</Link>
      {excerpt && <p lang="en" className="line-clamp-2 text-sm leading-relaxed text-slate-400">{excerpt}</p>}
      {(blogName || date) && (
        <p className="text-sm tabular-nums text-slate-500">
          {blogName && <span className="font-medium text-slate-300">{blogName}</span>}
          {blogName && date && ', '}
          {date}
        </p>
      )}
    </li>
  );
}
