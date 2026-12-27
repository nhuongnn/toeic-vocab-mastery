/** Reads a Range header with one range. null: send everything. 'invalid': outside the file. */
export function parseRange(header: string | null, size: number): { first: number; last: number } | null | 'invalid' {
  const match = header?.match(/^bytes=(\d*)-(\d*)$/);
  if (!match || (!match[1] && !match[2])) return null;
  const [, from, to] = match;
  const first = from ? Number(from) : Math.max(0, size - Number(to));
  const last = from && to ? Math.min(Number(to), size - 1) : size - 1;
  return first > last || first >= size ? 'invalid' : { first, last };
}
