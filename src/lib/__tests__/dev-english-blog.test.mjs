import { describe, it } from 'node:test';
import assert from 'node:assert';
import { parseHTML } from 'linkedom';
import { engineeringBlogs } from '../../data/dev-english/blogs.ts';
import { addBlog, cleanUrl, findBuiltIn, getPageKey, listBlogs, readBlogIds, removeBlog } from '../dev-english/blog/blogs.ts';
import { parsePlainText, toBlocks, toPlainText, toText } from '../dev-english/blog/blocks.ts';
import { findFeedLinks, isFeed, parseFeed, parseListing, parsePage } from '../dev-english/blog/feed.ts';
import { parseInline, parseMarkdown } from '../dev-english/blog/markdown.ts';
import { readArticle } from '../dev-english/blog/server.ts';
import { fetchPage, isPublicAddress } from '../dev-english/blog/safe-fetch.ts';
import { readChunkAnswer, readMessages, readTranslateRequest, splitChunks, takeLines } from '../dev-english/blog/ai.ts';
import { BYTES_PER_SECOND, createSlicer, toWav } from '../dev-english/blog/sound.ts';
import { TITLE, blockAt, VOICES, dropBefore, findBlock, findVoiceOption, listBlocks, readVoiceRequest, toParts, toSpoken } from '../dev-english/blog/speech.ts';
import { listRepeated, locateItems, readStudyItems, toStudyText } from '../dev-english/blog/study.ts';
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

  it('reads the blogs of a request and refuses a wrong one', () => {
    const ids = engineeringBlogs.map(({ id }) => id);
    assert.deepStrictEqual(readBlogIds([...ids, ids[0]]), ids);
    for (const wrong of [[], [''], ['http://a.com/feed'], ['https://a.com/"x'], [`https://a.com/${'x'.repeat(500)}`]]) assert.strictEqual(readBlogIds(wrong), null);
    assert.strictEqual(readBlogIds(Array.from({ length: 51 }, (_, at) => `https://a.com/${at}`)), null);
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

describe('Dev English blogs: reading aloud', () => {
  const text = (md) => ({ type: 'text', md });

  it('says the words only, with a pause after headings and list entries', () => {
    assert.strictEqual(toSpoken('## How it **works**'), 'How it works.');
    assert.strictEqual(toSpoken('See [the `docs`](https://a.com/x), then https://a.com/y now.^12'), 'See the docs, then now.');
    assert.strictEqual(toSpoken('- one\n- two!\n1. three'), 'one.\ntwo!\n1. three.');
    assert.strictEqual(toSpoken('| p99 | 40 ms |\n| --- | --- |'), 'p99, 40 ms.');
    assert.strictEqual(toSpoken('```\nconst a = 1;\n```'), '');
  });

  it('fills parts with whole blocks, skips code and pictures, and finds the way back to a block', () => {
    const blocks = [text('a'.repeat(1500)), { type: 'code', code: 'x' }, text('b'.repeat(1500)), { type: 'image', src: 'https://a.com/i.png', alt: '' }, text('c'.repeat(1500))];
    const parts = toParts({ title: 'Title', blocks, lang: 'en' });
    assert.deepStrictEqual(parts.map((part) => part.blocks.map(({ at }) => at)), [[TITLE, 0, 2], [4]]);
    assert.deepStrictEqual(listBlocks(parts), [TITLE, 0, 2, 4]);
    for (const at of [0, 2, 4]) {
      const { part, letter } = findBlock(parts, at);
      assert.strictEqual(blockAt(parts[part], letter), at);
      const rest = dropBefore(parts[part], letter);
      assert.deepStrictEqual(rest.blocks[0], { at, from: 0 });
      assert.ok(rest.text.startsWith({ 0: 'aaa', 2: 'bbb', 4: 'ccc' }[at]));
    }
    assert.strictEqual(findBlock(parts, 1).part, 0);
    assert.strictEqual(findBlock(parts, 3).part, 1);
    assert.strictEqual(findBlock(parts, 9), null);
  });

  it('cuts long text between sentences and loses nothing', () => {
    const long = Array.from({ length: 300 }, (_, at) => `Sentence ${at} takes 2.5 ms.`).join(' ');
    const parts = toParts({ title: '', blocks: [text(long), text('word '.repeat(2000))], lang: 'en' });
    assert.ok(parts.length > 3 && parts.every((part) => part.text.length <= 3500));
    assert.ok(parts[0].text.trim().endsWith('ms.'));
    assert.strictEqual(parts.map((part) => part.text).join(' ').replace(/\s+/g, ' ').trim(), `${long} ${'word '.repeat(2000).trim()}.`);
  });

  it('cuts sound at the pauses and keeps every sample, also when bytes arrive in odd numbers', async () => {
    // A tone with 0.4 s of silence every 3 s.
    const samples = new Int16Array(24_000 * 60).map((_, at) => (at % 72_000 > 62_400 ? 0 : Math.round(8000 * Math.sin(at / 8))));
    const bytes = new Uint8Array(samples.buffer);
    const slicer = createSlicer();
    const pieces = [];
    for (let from = 0; from < bytes.length; from += 9_999) pieces.push(...slicer.push(bytes.slice(from, from + 9_999)));
    const cuts = pieces.map((piece) => piece.length);
    pieces.push(...slicer.end());
    assert.deepStrictEqual(Buffer.concat(pieces), Buffer.from(bytes));
    let end = 0;
    for (const size of cuts) {
      end += size / 2;
      assert.ok(end % 72_000 > 62_400, `cut inside a tone at ${end / 24_000} s`);
    }
    assert.ok(cuts[0] < 6 * BYTES_PER_SECOND && Math.max(...cuts) <= 22 * BYTES_PER_SECOND);
    assert.strictEqual(toWav(pieces[0]).size, pieces[0].length + 44);
  });

  it('reads what is not translated yet in English, apart from the Vietnamese', () => {
    const parts = toParts({ title: 'T', blocks: [text('one'), text('two')], lang: 'vi', translation: { T: 'Tiêu đề', one: 'một' } });
    assert.deepStrictEqual(parts.map(({ lang, text: said }) => [lang, said]), [['vi', 'Tiêu đề.\n\nmột.'], ['en', 'two.']]);
  });

  it('offers each accent as a woman and a man, and falls back to the usual voice', () => {
    assert.deepStrictEqual(VOICES.vi.map(({ id }) => id), ['north-female', 'north-male', 'central-female', 'central-male', 'south-female', 'south-male']);
    assert.deepStrictEqual([...new Set(VOICES.en.map(({ code }) => code))], ['en-US', 'en-GB', 'en-AU', 'en-IN']);
    assert.strictEqual(findVoiceOption('vi', 'south-male').label, 'Miền Nam · Nam');
    // A voice of the other language does not count.
    assert.strictEqual(findVoiceOption('en', 'south-male').id, 'us-female');
    assert.strictEqual(readVoiceRequest({ lang: 'en', text: 'a', voice: 'in-male' }).voice.id, 'in-male');
  });

  it('checks what is sent to the voice', () => {
    assert.deepStrictEqual(readVoiceRequest({ lang: 'vi', text: ' chào ' }), { lang: 'vi', text: 'chào', voice: VOICES.vi[0], isContinued: false });
    for (const bad of [null, {}, { lang: 'fr', text: 'a' }, { lang: 'en', text: ' ' }, { lang: 'en', text: 'x'.repeat(4001) }]) assert.strictEqual(readVoiceRequest(bad), null);
  });
});

describe('Dev English blogs: the English to learn', () => {
  const item = (kind, title, ...found) => ({ kind, title, meaningVi: 'nghĩa', useVi: 'cách dùng', found });
  const text = toStudyText([
    { type: 'text', md: 'We **reduced** latency. It doesn’t scale, so we rolled\nout a fix.' },
    { type: 'code', code: 'reduce(reduce)' },
    { type: 'text', md: '- Reducing cost is not only cheap but also fast.\n- A map-reduce job.' },
  ]);

  it('counts whole words in the prose, in any form, and gives the real sentence', () => {
    const [reduce] = locateItems([item('word', 'reduce', 'reduce', 'reduced', 'reducing')], text);
    assert.deepStrictEqual(reduce.places, [
      { before: 'We ', target: 'reduced', after: ' latency.' },
      { before: '', target: 'Reducing', after: ' cost is not only cheap but also fast.' },
    ]);
  });

  it('finds phrases across line breaks, apostrophes and words in between', () => {
    const targets = (...found) => locateItems([item('phrase', 'x', ...found)], text).flatMap(({ places }) => places.map(({ target }) => target));
    assert.deepStrictEqual(targets("doesn't scale"), ['doesn’t scale']);
    assert.deepStrictEqual(targets('rolled', 'rolled out').map((each) => each.replace(/\s+/g, ' ')), ['rolled out']);
    assert.deepStrictEqual(targets('not only ... but also'), ['not only cheap but also']);
    assert.deepStrictEqual(targets('...', '(', ''), []);
  });

  it('drops what is not in the article, and words and grammar that do not come back', () => {
    const items = [item('phrase', 'at scale', 'at scale'), item('word', 'cheap', 'cheap'), item('grammar', 'Bị động', 'is not'), item('pattern', 'so + clause', 'so we')];
    assert.deepStrictEqual(locateItems(items, text).map(({ title }) => title), ['so + clause']);
  });

  it('lists the words that come back, forms together, the most frequent first', () => {
    assert.deepStrictEqual(listRepeated('Ensure this. Ensuring that we ship, ship, SHIP it re-ship once. Rely, relies. Approach approval.'), ['ship', 'ensure, ensuring', 'rely, relies']);
  });

  it('reads the answer of the AI row by row', () => {
    const { kind, ...row } = item('word', 'reduce', 'reduce');
    const long = 'a whole sentence of the article that says far too much to be one item';
    const words = [{ ...row, found: ['reduce', long, 3] }, row, null, { ...row, title: ' ' }, { ...row, title: 'b', found: 'b' }];
    assert.deepStrictEqual(readStudyItems({ words, idioms: [row], grammar: 'x' }), [{ kind, ...row }]);
    for (const bad of [null, {}, { words: 'x' }]) assert.deepStrictEqual(readStudyItems(bad), []);
  });
});
