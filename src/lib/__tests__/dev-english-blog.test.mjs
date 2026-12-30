import { describe, it } from 'node:test';
import assert from 'node:assert';
import { parseHTML } from 'linkedom';
import { engineeringBlogs } from '../../data/dev-english/blogs.ts';
import { addBlog, cleanUrl, findBuiltIn, getPageKey, listBlogs, removeBlog } from '../dev-english/blog/blogs.ts';
import { parsePlainText, toBlocks, toPlainText, toText } from '../dev-english/blog/blocks.ts';
import { findFeedLinks, isFeed, parseFeed, parseListing, parsePage } from '../dev-english/blog/feed.ts';
import { parseInline, parseMarkdown } from '../dev-english/blog/markdown.ts';
import { readArticle } from '../dev-english/blog/server.ts';
import { fetchPage, isPublicAddress } from '../dev-english/blog/safe-fetch.ts';
import { readChunkAnswer, readMessages, readTranslateRequest, splitChunks, takeLines } from '../dev-english/blog/ai.ts';
import { createEmptyProgress, isProgressEmpty, parseProgress } from '../dev-english/progress.ts';
import { syncProgress } from '../dev-english/sync.ts';

const BASE = 'https://blog.example.com/posts/one';
const blocksOf = (html) => toBlocks(parseHTML(`<html><body>${html}</body></html>`).document.body, BASE);
const at = (minute) => new Date(Date.UTC(2026, 11, 30, 8, minute));
const extra = { id: 'https://blog.cloudflare.com/rss/', name: 'Cloudflare', url: 'https://blog.cloudflare.com/' };

describe('Dev English blogs: the list', () => {
  it('starts with the six blogs, and adds and removes others', () => {
    const empty = createEmptyProgress();
    assert.deepStrictEqual(listBlogs(empty).shown.map(({ name }) => name), ['Netflix', 'Uber', 'Spotify', 'Grab', 'Anthropic', 'OpenAI']);
    const added = addBlog(empty, extra, at(1));
    assert.deepStrictEqual(listBlogs(added).shown.at(-1), extra);
    assert.ok(!isProgressEmpty(added));
    assert.deepStrictEqual(parseProgress(JSON.stringify(added)).blogs, added.blogs);
    assert.deepStrictEqual(removeBlog(added, extra.id, at(2)).blogs, {});
  });

  it('removes a built-in blog, also after saving, and brings it back', () => {
    const [netflix] = engineeringBlogs;
    const gone = parseProgress(JSON.stringify(removeBlog(createEmptyProgress(), netflix.id, at(1))));
    assert.ok(!listBlogs(gone).shown.some(({ id }) => id === netflix.id));
    assert.deepStrictEqual(listBlogs(gone).removed, [netflix]);
    assert.deepStrictEqual(addBlog(gone, netflix, at(2)).blogs, {});
  });

  it('knows a built-in blog by its address, and cleans links', () => {
    assert.strictEqual(findBuiltIn('uber.com/us/en/blog/engineering/')?.name, 'Uber');
    assert.strictEqual(findBuiltIn('https://openai.com/news/engineering')?.name, 'OpenAI');
    assert.strictEqual(findBuiltIn('https://example.com'), undefined);
    assert.strictEqual(cleanUrl('http://a.com/x?utm_source=b&id=2&source=rss----1#top'), 'https://a.com/x?id=2');
    for (const bad of ['', 'two words', 'javascript:alert(1)', 'file:///etc/passwd', 'localhost', 'https://me:pw@a.com']) assert.strictEqual(cleanUrl(bad), null, bad);
    assert.strictEqual(getPageKey('https://www.a.com/x/?a=1'), getPageKey('http://a.com/x'));
  });
});

describe('Dev English blogs: syncing with an app that does not know them', () => {
  it('keeps the blogs when the Android app saved without them, and still carries a removal over', async () => {
    let row = null;
    const remote = {
      readRevision: async () => row?.revision ?? null,
      read: async () => structuredClone(row),
      insert: async (data) => ((row = { revision: 1, data: structuredClone(data) }), true),
      replace: async (data, revision) => ((row = { revision: revision + 1, data: structuredClone(data) }), true),
    };
    const createBrowser = (progress) => {
      let base = null;
      const own = { progress, read: () => own.progress, update: (change) => (own.progress = change(own.progress)), readBase: () => base, writeBase: (next) => (base = structuredClone(next)) };
      return own;
    };
    const laptop = createBrowser(addBlog(createEmptyProgress(), extra, at(1)));
    await syncProgress('me', laptop, remote);
    delete row.data.blogs;
    row.revision++;
    await syncProgress('me', laptop, remote);
    assert.ok(laptop.progress.blogs[extra.id]);
    assert.ok(row.data.blogs[extra.id]);

    const other = createBrowser(createEmptyProgress());
    await syncProgress('me', other, remote);
    other.update((progress) => removeBlog(progress, extra.id, at(5)));
    // Only the blog was there, so something else has to remain for this not to look like lost data.
    other.update((progress) => removeBlog(progress, engineeringBlogs[0].id, at(6)));
    await syncProgress('me', other, remote);
    await syncProgress('me', laptop, remote);
    assert.deepStrictEqual(Object.keys(laptop.progress.blogs), [engineeringBlogs[0].id]);
  });
});

describe('Dev English blogs: reading feeds and lists', () => {
  const rss = `<?xml version="1.0"?><rss xmlns:content="http://purl.org/rss/1.0/modules/content/"><channel><title>Tech &amp; Co</title>
    <item><title><![CDATA[Older]]></title><link>https://blog.example.com/older?source=rss-1</link><pubDate>Fri, 27 Nov 2026 14:00:11 +0000</pubDate><category><![CDATA[Company]]></category><description>&lt;p&gt;Short &lt;b&gt;text&lt;/b&gt;&lt;/p&gt;</description></item>
    <item><title>Newer &amp;amp; better</title><link>https://blog.example.com/newer</link><pubDate>Thu, 10 Dec 2026 00:00:00 GMT</pubDate><category>Engineering</category><content:encoded><![CDATA[<h2>Hi</h2><p>Full</p>]]></content:encoded></item>
  </channel></rss>`;

  it('reads RSS, newest first, and can keep one category', () => {
    assert.ok(isFeed(rss) && !isFeed('<!doctype html><html></html>'));
    const { name, posts } = parseFeed(rss, BASE);
    assert.strictEqual(name, 'Tech & Co');
    assert.deepStrictEqual(posts.map(({ title }) => title), ['Newer & better', 'Older']);
    assert.strictEqual(posts[1].url, 'https://blog.example.com/older');
    assert.strictEqual(posts[1].excerpt, 'Short text');
    assert.strictEqual(posts[0].html, '<h2>Hi</h2><p>Full</p>');
    assert.deepStrictEqual(parseFeed(rss, BASE, 'Engineering').posts.map(({ url }) => url), ['https://blog.example.com/newer']);
  });

  it('reads Atom', () => {
    const atom = `<feed xmlns="http://www.w3.org/2005/Atom"><title>A</title><entry><title>One</title><link rel="edit" href="/edit"/><link href="/one"/><published>2026-12-01T10:00:00Z</published></entry></feed>`;
    const [post] = parseFeed(atom, 'https://a.com/atom.xml').posts;
    assert.deepStrictEqual([post.url, post.publishedAt], ['https://a.com/one', '2026-12-01T10:00:00.000Z']);
  });

  it('reads a page of posts with and without headings', () => {
    const card = (n, title) => `<div><a href="/eng/topic">AI</a><div>${title}</div><span>December ${n}, 2026</span></div>`;
    const plain = [3, 9, 5].map((n) => card(n, `<a href="/p${n}"></a><a href="/p${n}">A long enough title ${n}</a>`)).join('');
    const headed = [3, 9, 5].map((n) => card(n, `<h3><a href="/p${n}">Short ${n}</a></h3>`)).join('');
    for (const html of [plain, headed]) {
      const { posts } = parseListing(parsePage(`<html><body><nav><a href="/x">A menu entry that is long</a></nav>${html}</body></html>`), 'https://a.com/eng');
      assert.deepStrictEqual(posts.map(({ url }) => url), ['https://a.com/p9', 'https://a.com/p5', 'https://a.com/p3']);
      assert.strictEqual(posts[0].publishedAt, '2026-12-09T00:00:00.000Z');
    }
  });

  it('finds the feed a page names, not the one of comments', () => {
    const page = parsePage('<html><head><link rel="alternate" type="application/rss+xml" title="Comments Feed" href="/comments/feed"><link rel="alternate" type="application/rss+xml" href="/feed"></head></html>');
    assert.deepStrictEqual(findFeedLinks(page, 'https://a.com'), ['https://a.com/feed']);
  });
});

describe('Dev English blogs: articles', () => {
  it('turns HTML into Markdown, code and images', () => {
    const blocks = blocksOf(`<h1>Top</h1><p>Use <strong>a <a href="/x">shard</a></strong> and <code>get(a)</code>, 10<sup>2</sup>.</p>
      <ul><li>One<ul><li>Deep</li></ul></li><li><p>Two</p></li></ul>
      <pre><code><span>a</span>\n  b</code></pre><figure><img src="/i.png" alt="Graph"><figcaption>Fig</figcaption></figure>
      <img src="/stat" width="1" height="1"><img src="/icon.svg" alt=""><blockquote><p>Said</p></blockquote>
      <table><tr><th>A</th><th>B</th></tr><tr><td>1</td><td>2</td></tr></table><script>alert(1)</script>`);
    assert.deepStrictEqual(blocks, [
      { type: 'text', md: '## Top' },
      { type: 'text', md: 'Use **a [shard](https://blog.example.com/x)** and `get(a)`, 10^2.' },
      { type: 'text', md: '- One\n  - Deep\n- Two' },
      { type: 'code', code: 'a\n  b' },
      { type: 'image', src: 'https://blog.example.com/i.png', alt: 'Graph' },
      { type: 'text', md: '*Fig*' },
      { type: 'text', md: '> Said' },
      { type: 'text', md: '| A | B |\n| 1 | 2 |' },
    ]);
  });

  it('keeps the lines of highlighted code and drops their numbers', () => {
    const row = (n, text) => `<div><span>${n}</span><div>${text}</div></div>`;
    assert.deepStrictEqual(blocksOf(`<pre>${row(1, 'a/')}${row(2, '  b')}</pre>`), [{ type: 'code', code: 'a/\n  b' }]);
    assert.deepStrictEqual(blocksOf('<table><tr><td><pre>1\n2</pre></td><td><pre>x\ny</pre></td></tr></table>'), [{ type: 'code', code: 'x\ny' }]);
  });

  it('never makes a link or picture of an address that is not a web page', () => {
    assert.deepStrictEqual(blocksOf('<p><a href="javascript:alert(1)">x</a></p><img src="data:image/png;base64,AA">'), [{ type: 'text', md: 'x' }]);
  });

  it('gives a pasted article back as it was', () => {
    const blocks = [{ type: 'text', md: '## A' }, { type: 'text', md: '- a\n  - b' }, { type: 'code', code: 'x\n\n  y' }, { type: 'image', src: 'https://a.com/i.png', alt: 'I' }, { type: 'text', md: 'End' }];
    assert.deepStrictEqual(parsePlainText(toPlainText(blocks)), blocks);
    assert.match(toText(blocks), /\[Image: I\]/);
  });

  it('reads the article of a page, its title and date, without the menus', () => {
    const text = 'The cache was cold after every deploy, so the first requests went to the database and were slow. '.repeat(3);
    const page = `<html><head><title>Warm caches | Example</title><meta property="og:title" content="Warm caches | Example"><meta property="article:published_time" content="2026-12-01T00:00:00Z"></head>
      <body><nav><a href="/">Home</a></nav><article><h1>Warm caches</h1>${`<p>${text}</p>`.repeat(4)}</article><footer>Imprint</footer></body></html>`;
    const article = readArticle(page, BASE);
    assert.deepStrictEqual([article.title, article.publishedAt, article.blocks.length], ['Warm caches', '2026-12-01T00:00:00.000Z', 4]);
    assert.strictEqual(readArticle('<html><body><p>Enable JavaScript</p></body></html>', BASE), null);
  });
});

describe('Dev English blogs: Markdown on the page', () => {
  it('reads marks inside each other and leaves other stars alone', () => {
    assert.deepStrictEqual(parseInline('**a `b`** 2 * 3 * 4'), [
      { type: 'bold', children: [{ type: 'text', text: 'a ' }, { type: 'code', text: 'b' }] },
      { type: 'text', text: ' 2 * 3 * 4' },
    ]);
    assert.deepStrictEqual(parseInline('[x](https://a.com)'), [{ type: 'link', href: 'https://a.com', children: [{ type: 'text', text: 'x' }] }]);
    assert.deepStrictEqual(parseInline('[x](javascript:alert)'), [{ type: 'text', text: '[x](javascript:alert)' }]);
  });

  it('reads lists, tables and code that is not finished', () => {
    const [list, table, code] = parseMarkdown('1. a\n\n2. b\n   - c\n\n| A |\n|---|\n| 1 |\n```js\nx');
    assert.deepStrictEqual(list.items.map(({ sign, depth }) => [sign, depth]), [['1.', 0], ['2.', 0], ['•', 1]]);
    assert.deepStrictEqual(table.rows, [['A'], ['1']]);
    assert.deepStrictEqual(code, { type: 'code', text: 'x' });
  });
});

describe('Dev English blogs: the AI routes', () => {
  it('cuts long articles without losing a piece', () => {
    const texts = Array.from({ length: 70 }, (_, index) => 'x'.repeat(index % 7 === 0 ? 6000 : 300));
    const chunks = splitChunks(texts);
    assert.strictEqual(chunks[0][0], 0);
    assert.strictEqual(chunks.at(-1)[1], texts.length);
    chunks.slice(1).forEach(([from], index) => assert.strictEqual(from, chunks[index][1]));
  });

  it('matches translations by number', () => {
    const found = readChunkAnswer({ items: [{ id: 3, vi: 'ba' }, { id: 1, vi: ' một ' }, { id: 9, vi: 'x' }, { id: 2, vi: '' }] }, 3);
    assert.deepStrictEqual([...found], [[2, 'ba'], [0, 'một']]);
    assert.deepStrictEqual(takeLines('a\nb\nc'), { lines: ['a', 'b'], rest: 'c' });
  });

  it('refuses requests that are not usable', () => {
    assert.strictEqual(readTranslateRequest({ title: 'T', texts: [] }), null);
    assert.strictEqual(readTranslateRequest({ title: 'T', texts: ['x'.repeat(200_001)] }), null);
    assert.strictEqual(readMessages({ messages: [{ role: 'system', content: 'x' }] }), null);
    assert.strictEqual(readMessages({ messages: [{ role: 'user', content: 'a' }, { role: 'assistant', content: 'b' }] }), null);
    assert.strictEqual(readMessages({ messages: [{ role: 'user', content: 'a' }] }).length, 1);
  });

  it('never reads from the network the server is in', async () => {
    for (const address of ['127.0.0.1', '10.1.2.3', '172.20.0.1', '192.168.1.1', '169.254.169.254', '100.64.0.1', '::1', 'fd00::1', 'fe80::1', '::ffff:127.0.0.1', '2002:7f00:1::']) {
      assert.ok(!isPublicAddress(address), address);
    }
    assert.ok(isPublicAddress('8.8.8.8') && isPublicAddress('2606:4700::1111'));
    for (const url of ['https://127.0.0.1/', 'https://[::1]/', 'https://localhost/', 'https://0x7f000001/']) await assert.rejects(fetchPage(url), url);
  });
});
