import { describe, it } from 'node:test';
import assert from 'node:assert';
import { toText } from '../dev-english/blog/blocks.ts';
import { getKey, isWhole, matchTexts, toOutline, toTranslated } from '../dev-english/blog/shared.ts';
import { locateItems, toStudyText, withExamples } from '../dev-english/blog/study.ts';

const blocks = [
  { type: 'text', md: 'We rolled out the change.' },
  { type: 'code', code: 'run()' },
  { type: 'text', md: 'Then we rolled it back.' },
];
const article = { url: 'https://a.dev/1', title: 'A rollout', author: 'Ann', site: 'A', publishedAt: '', blocks };
const shared = async (more = {}) => ({ title: 'A rollout', publishedAt: '', outline: await toOutline(article), translation: {}, summary: null, study: null, ...more });

describe('Dev English blogs: what the database keeps', () => {
  it('holds none of the original text', async () => {
    const kept = JSON.stringify(await toOutline(article));
    for (const text of ['A rollout', 'rolled']) assert.ok(!kept.includes(text));
  });

  it('accepts only texts that are in the article', async () => {
    const row = await shared();
    assert.deepStrictEqual(await matchTexts(row, 'A rollout', [blocks[2].md, 'A rollout']), [await getKey(blocks[2].md), await getKey('A rollout')]);
    assert.strictEqual(await matchTexts(row, 'A rollout', [blocks[0].md, 'Something else']), null);
    assert.strictEqual(await matchTexts(row, 'Another title', [blocks[0].md]), null);
    assert.ok(await isWhole(row, 'text', 'A rollout', toText(blocks)));
    assert.ok(await isWhole(row, 'study', 'A rollout', toStudyText(blocks)));
    assert.ok(!(await isWhole(row, 'text', 'A rollout', `${toText(blocks)} More.`)));
  });

  it('shows the Vietnamese without the original, and says which pieces are missing', async () => {
    assert.strictEqual(toTranslated(article.url, await shared()), null);
    const translation = { [await getKey('A rollout')]: 'Một đợt rollout', [await getKey(blocks[0].md)]: 'Bọn mình đã rollout thay đổi.' };
    const { article: shown } = toTranslated(article.url, await shared({ translation }));
    assert.strictEqual(shown.title, 'Một đợt rollout');
    assert.deepStrictEqual(shown.blocks.slice(0, 2), [{ type: 'text', md: 'Bọn mình đã rollout thay đổi.' }, blocks[1]]);
    assert.match(shown.blocks[2].md, /chưa được dịch/);
    assert.deepStrictEqual(toTranslated(article.url, await shared({ summary: { en: 'a', vi: 'b' } })).article.blocks, []);
  });

  it('keeps a few example sentences with the English to learn', () => {
    const item = { kind: 'phrase', title: 'roll out', meaningVi: 'triển khai', useVi: '…', found: ['rolled'] };
    const [kept] = withExamples(locateItems([item], toStudyText(blocks)));
    assert.deepStrictEqual([kept.count, kept.examples[0]], [2, { before: 'We ', target: 'rolled', after: ' out the change.' }]);
  });
});
