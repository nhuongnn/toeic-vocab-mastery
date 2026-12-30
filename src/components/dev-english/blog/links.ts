/** The date goes along, because many article pages do not say when they were published. */
export function getReadHref(id: string, blogId = '', publishedAt = ''): string {
  const params = new URLSearchParams({ u: id });
  if (blogId) params.set('b', blogId);
  if (publishedAt) params.set('d', publishedAt.slice(0, 10));
  return `/dev-english/blogs/read?${params}`;
}

export function formatDate(iso: string): string {
  const date = new Date(iso);
  return iso && !Number.isNaN(date.getTime()) ? date.toLocaleDateString('vi-VN') : '';
}
