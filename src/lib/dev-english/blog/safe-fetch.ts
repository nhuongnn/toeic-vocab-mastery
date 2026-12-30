import { lookup } from 'node:dns';
import { request } from 'node:https';
import { BlockList, isIP, type LookupFunction } from 'node:net';
import { brotliDecompressSync, gunzipSync, inflateSync } from 'node:zlib';

/**
 * Reads a page whose address came from the learner. Such an address must not reach the network the
 * server is in, so every address a name leads to is checked right when the connection is made.
 */

const MAX_BYTES = 6_000_000;
const MAX_REDIRECTS = 5;
const TIMEOUT_MS = 15_000;

const closed = new BlockList();
for (const [address, bits] of [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12],
  ['192.0.0.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['224.0.0.0', 4], ['240.0.0.0', 4],
] as const) closed.addSubnet(address, bits, 'ipv4');
const open6 = new BlockList();
open6.addSubnet('2000::', 3, 'ipv6');
// These carry an IPv4 address inside.
for (const [address, bits] of [['2002::', 16], ['2001::', 32]] as const) closed.addSubnet(address, bits, 'ipv6');

export function isPublicAddress(address: string): boolean {
  const version = isIP(address);
  if (version === 4) return !closed.check(address, 'ipv4');
  return version === 6 && open6.check(address, 'ipv6') && !closed.check(address, 'ipv6');
}

const publicLookup: LookupFunction = (hostname, options, callback) => {
  lookup(hostname, { ...options, all: true }, (err, addresses) => {
    if (err) return callback(err, '', 4);
    if (addresses.length === 0 || !addresses.every(({ address }) => isPublicAddress(address))) {
      return callback(new Error(`${hostname} is not a public address`), '', 4);
    }
    if (options.all) callback(null, addresses);
    else callback(null, addresses[0].address, addresses[0].family);
  });
};

export class BlogError extends Error {
  /** "blocked": the site turns programs away. "missing": there is no such page. */
  constructor(readonly reason: 'blocked' | 'missing' | 'failed', message: string) {
    super(message);
  }
}

function decode(body: Buffer, encoding = ''): Buffer {
  const limit = { maxOutputLength: MAX_BYTES };
  if (encoding === 'gzip') return gunzipSync(body, limit);
  if (encoding === 'br') return brotliDecompressSync(body, limit);
  if (encoding === 'deflate') return inflateSync(body, limit);
  return body;
}

function get(url: URL, signal: AbortSignal): Promise<{ status: number; location?: string; body: string }> {
  return new Promise((resolve, reject) => {
    const host = url.hostname.replace(/^\[|\]$/g, '');
    // An address written as numbers is never looked up.
    if (url.protocol !== 'https:' || (isIP(host) && !isPublicAddress(host))) {
      return reject(new BlogError('failed', `${url.host} is not allowed`));
    }
    const req = request(
      url,
      {
        lookup: publicLookup,
        // The default of 250 ms gives up on hosts far away. The installed Node types do not know it yet.
        ...({ autoSelectFamilyAttemptTimeout: 1000 } as object),
        signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; EngineeringBlogReader/1.0)',
          Accept: 'text/html,application/xhtml+xml,application/rss+xml,application/atom+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'en',
          'Accept-Encoding': 'gzip, br, deflate',
        },
      },
      (res) => {
        const status = res.statusCode ?? 0;
        if (status >= 300 && status < 400 && res.headers.location) {
          res.destroy();
          return resolve({ status, location: res.headers.location, body: '' });
        }
        const chunks: Buffer[] = [];
        let size = 0;
        res.on('data', (chunk: Buffer) => {
          size += chunk.length;
          if (size > MAX_BYTES) res.destroy(new Error('the page is too big'));
          else chunks.push(chunk);
        });
        res.on('error', reject);
        res.on('end', () => {
          try {
            resolve({ status, body: decode(Buffer.concat(chunks), res.headers['content-encoding']).toString('utf8') });
          } catch (err) {
            reject(err);
          }
        });
      }
    );
    req.on('error', reject);
    req.end();
  });
}

/** The text of a page and the address it was found at. Throws a BlogError. */
export async function fetchPage(address: string): Promise<{ url: string; body: string }> {
  const signal = AbortSignal.timeout(TIMEOUT_MS);
  try {
    let url = new URL(address);
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      const { status, location, body } = await get(url, signal);
      if (location) {
        url = new URL(location, url);
        if (url.protocol === 'http:') url.protocol = 'https:';
        continue;
      }
      if ([401, 403, 406, 429].includes(status)) throw new BlogError('blocked', `${url.host} answered HTTP ${status}`);
      if (status === 404 || status === 410) throw new BlogError('missing', `${url.host} answered HTTP ${status}`);
      if (status !== 200) throw new BlogError('failed', `${url.host} answered HTTP ${status}`);
      return { url: url.href, body };
    }
    throw new BlogError('failed', 'too many redirects');
  } catch (err) {
    if (err instanceof BlogError) throw err;
    throw new BlogError('failed', err instanceof Error ? err.message || String((err as NodeJS.ErrnoException).code ?? err.name) : String(err));
  }
}
