import { describe, it } from 'node:test';
import assert from 'node:assert';
import { baseLexicon } from '../../data/dev-english/lexicon.ts';
import { isKnown, listCandidates, toEntries } from '../dev-english/lexicon/discover.ts';
import { pickPosts } from '../dev-english/lexicon/job.ts';
import { pickExamples, rankEntries } from '../dev-english/lexicon/rank.ts';
import { compileEntry, findUsage, fromArticle, getListVersion, fromLines, limitExamples } from '../dev-english/lexicon/usage.ts';

const byId = (id) => baseLexicon.find((entry) => entry.id === id);
const find = (id, text) => [...text.matchAll(compileEntry(byId(id).match))].map(([found]) => found);

describe('Dev English lexicon: the starting list', () => {
  it('has unique ids that can be used in a query, and texts for each entry', () => {
    assert.strictEqual(new Set(baseLexicon.map(({ id }) => id)).size, baseLexicon.length);
    for (const { id, title, meaningVi, useVi, match } of baseLexicon) {
      assert.match(id, /^[a-z0-9-]{3,120}$/);
      assert.ok(title && meaningVi && useVi, id);
      assert.ok(!compileEntry(match).test(''), id);
    }
  });

  it('finds other forms, and not what only looks the same', () => {
    assert.deepStrictEqual(find('phrase-lead-to', 'It led to a leak, which misled tools.'), ['led to']);
    assert.deepStrictEqual(find('pattern-without-v-ing', 'without string checks, without ever asking'), ['without ever asking']);
    assert.deepStrictEqual(find('pattern-as-adj-as', 'as you as we saw, just as good as new'), ['as good as']);
    assert.deepStrictEqual(find('pattern-it-takes-time-to-v', 'it takes a few minutes to build. It takes a path to a file'), ['it takes a few minutes to build']);
    assert.deepStrictEqual(find('grammar-once-clause', 'Until this week it ran. Once you deploy, wait.'), ['Once you deploy']);
  });
});

describe('Dev English lexicon: one source', () => {
  const entries = [byId('phrase-end-up'), byId('word-ensure')];

  it('counts every place and keeps the clearest sentence, as it was written', () => {
    const usage = findUsage(entries, [
      { text: 'we end up', start: 1 },
      { text: 'It’s slow, so we ended up with two caches for this.', start: 5 },
      { text: 'They end', start: 9 },
      { text: 'up here', start: 12 },
    ]);
    assert.deepStrictEqual(usage.counts, { 'phrase-end-up': 2 });
    assert.deepStrictEqual(usage.examples, { 'phrase-end-up': { before: 'It’s slow, so we ', target: 'ended up', after: ' with two caches for this.', start: 5 } });
  });

  it('joins caption lines into sentences, but not when the captions have no punctuation', () => {
    const lines = [['We ensure', 1], ['that it works.', 2], ['Next one.', 3]].map(([text, start]) => ({ text, start, end: start + 1 }));
    assert.deepStrictEqual(fromLines(lines), [{ text: 'We ensure that it works.', start: 1 }, { text: 'Next one.', start: 3 }]);
    assert.strictEqual(fromLines(lines.map((line) => ({ ...line, text: line.text.replace('.', '') }))).length, 3);
  });

  it('splits articles into sentences without a time', () => {
    const { examples } = findUsage(entries, fromArticle('First one here. We ensure that every request is answered in time. Last one.'));
    assert.deepStrictEqual(examples['word-ensure'], { before: 'We ', target: 'ensure', after: ' that every request is answered in time.' });
  });

  it('keeps few examples of an article and all its counts', () => {
    const ids = Array.from({ length: 40 }, (_, at) => `word-${at}`);
    const usage = { counts: Object.fromEntries(ids.map((id) => [id, 1])), examples: Object.fromEntries(ids.map((id) => [id, {}])) };
    const [one, two] = [limitExamples(usage, 'a'), limitExamples(usage, 'b')];
    assert.strictEqual(Object.keys(one.examples).length, 12);
    assert.strictEqual(Object.keys(one.counts).length, 40);
    assert.notDeepStrictEqual(Object.keys(one.examples), Object.keys(two.examples));
  });

  it('has another version only when what is looked for changes', () => {
    assert.strictEqual(getListVersion(entries), getListVersion([...entries].reverse().map((entry) => ({ ...entry, useVi: 'x' }))));
    assert.notStrictEqual(getListVersion(entries), getListVersion(entries.slice(1)));
  });
});

describe('Dev English lexicon: what is shown', () => {
  const entry = (id) => ({ id, kind: 'word', title: id, meaningVi: '', useVi: '', match: id });
  const source = (kind, author, ...ids) => ({ kind, author, counts: Object.fromEntries(ids.map((id) => [id, 9])) });

  it('leaves out what is rare or said by one person only', () => {
    const sources = [source('video', 'A', 'all', 'mine'), source('video', 'A', 'all', 'mine'), source('video', 'A', 'mine', 'rare'), source('blog', 'B', 'all', 'rare')];
    assert.deepStrictEqual(rankEntries(['mine', 'rare', 'all', 'none'].map(entry), sources).map(({ id, videos, blogs }) => [id, videos, blogs]), [['all', 2, 1]]);
  });

  it('shows new examples from different people, spoken and written', () => {
    const example = (kind, author, publishedAt) => ({ kind, author, publishedAt });
    const picked = pickExamples([...['1', '2', '3', '4'].map((day) => example('video', 'A', day)), example('video', 'B', '0'), example('blog', 'C', '9')]);
    assert.deepStrictEqual(picked.map(({ author, publishedAt }) => author + publishedAt), ['A4', 'C9', 'A3', 'B0']);
  });
});

describe('Dev English lexicon: new entries', () => {
  const said = ['we should double check the numbers', 'just double check it', 'you can end up here', 'double check the logs'];
  const sources = said.map((text, at) => ({ author: `author ${at}`, sentences: [{ text }, { text }] }));

  it('offers what comes back in several sources, once, and not what is in the list', () => {
    const offer = (offered = []) => listCandidates(sources, baseLexicon, new Set(offered), 50).map(({ text, sources: count }) => [text, count]);
    assert.deepStrictEqual(offer().filter(([text]) => text.includes(' ')), [['double check', 3]]);
    assert.ok(!offer(['double check']).some(([text]) => text === 'double check'));
    assert.ok(isKnown(baseLexicon, 'ended up with'));
    assert.ok(isKnown(baseLexicon, 'take a look'));
  });

  it('adds only entries that are new and can be found', () => {
    const item = (title, found, kind = 'phrase') => ({ kind, title, meaningVi: 'a', useVi: 'b', found });
    const added = toEntries([item('double check', ['double check', 'double-checked']), item('double check', ['double check']), item('end up', ['ended up']), item('empty', ['...']), item('Bị động', ['is run'], 'grammar')], baseLexicon);
    assert.deepStrictEqual(added.map(({ id }) => id), ['phrase-double-check']);
    assert.deepStrictEqual(findUsage(added, [{ text: 'I double-checked it.' }]).counts, { 'phrase-double-check': 1 });
  });
});

describe('Dev English lexicon: which articles are read', () => {
  const now = Date.parse('2027-01-10T00:00:00Z');
  const post = (blog_id, url, day) => ({ blog_id, url, title: url, published_at: `2027-01-0${day}T00:00:00Z`, study: null });
  const row = (url, more) => [`blog:${url}`, { source_id: `blog:${url}`, list_version: 'new', tries: 0, scanned_at: null, updated_at: '2027-01-08T00:00:00Z', ...more }];
  const pick = (posts, ...rows) => [...pickPosts(posts, new Map(rows), 'new', now)].map(([blog, queue]) => [blog, queue.map(({ url }) => url)]);

  it('reads new ones first, and old ones again when the list has grown, but not within a week', () => {
    const posts = [post('a', 'old', 1), post('a', 'fresh', 2), post('a', 'same', 3), post('a', 'never', 4)];
    const rows = [
      row('old', { scanned_at: '2027-01-02T00:00:00Z', list_version: 'before' }),
      row('fresh', { scanned_at: '2027-01-08T00:00:00Z', list_version: 'before' }),
      row('same', { scanned_at: '2027-01-02T00:00:00Z' }),
    ];
    assert.deepStrictEqual(pick(posts, ...rows), [['a', ['never', 'old']]]);
  });

  it('waits after a failure, gives up after five, and leaves that blog alone for a while', () => {
    const posts = [post('a', 'failed', 1), post('a', 'next', 2), post('b', 'hopeless', 3), post('b', 'later', 4)];
    assert.deepStrictEqual(pick(posts, row('failed', { tries: 1, updated_at: '2027-01-09T23:50:00Z' }), row('hopeless', { tries: 5 })), [['b', ['later']]]);
    assert.deepStrictEqual(pick(posts, row('failed', { tries: 1, updated_at: '2027-01-08T20:00:00Z' })), [['b', ['later', 'hopeless']], ['a', ['next', 'failed']]]);
  });
});
