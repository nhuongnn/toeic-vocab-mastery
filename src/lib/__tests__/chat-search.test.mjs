import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  normalizeChatSearchQuery,
  countTextSearchMatches,
  splitTextWithSearchMatches,
  countMarkdownSearchMatches,
  buildConversationSearchIndex,
  getNextMatchIndex,
} from '../chat-search.ts';
import { extractMarkdownTextLeaves, parseMarkdownBlocks } from '../markdown-parser.ts';

describe('In-Conversation Chat Search Utilities', () => {
  it('normalizes search queries by trimming whitespace', () => {
    assert.strictEqual(normalizeChatSearchQuery('  contract  '), 'contract');
    assert.strictEqual(normalizeChatSearchQuery('   '), '');
  });

  it('counts non-overlapping case-insensitive matches accurately', () => {
    assert.strictEqual(countTextSearchMatches('Contract and CONTRACT', 'contract'), 2);
    assert.strictEqual(countTextSearchMatches('aaaa', 'aa'), 2);
    assert.strictEqual(countTextSearchMatches('hello world', '   '), 0);
    assert.strictEqual(countTextSearchMatches('', 'hello'), 0);
  });

  it('splits text into segments with sequential match indices', () => {
    const res = splitTextWithSearchMatches('Review the Contract before signing contract.', 'contract', 5);
    assert.strictEqual(res.matchCount, 2);
    assert.deepStrictEqual(res.segments, [
      { text: 'Review the ', isMatch: false, matchIndex: -1 },
      { text: 'Contract', isMatch: true, matchIndex: 5 },
      { text: ' before signing ', isMatch: false, matchIndex: -1 },
      { text: 'contract', isMatch: true, matchIndex: 6 },
      { text: '.', isMatch: false, matchIndex: -1 },
    ]);
  });

  it('extracts markdown leaves consistently with MarkdownMessage rendering', () => {
    const md = [
      '## Key Term: **Implement**',
      '',
      '> Example: We will `implement` the *plan*.',
      '',
      '- First implement step',
      '- Second step',
      '',
      '```ts',
      'const implementPlan = true;',
      '```',
    ].join('\n');

    const blocks = parseMarkdownBlocks(md);
    assert.strictEqual(blocks.length, 4);
    const leaves = extractMarkdownTextLeaves(md);
    assert.strictEqual(leaves.join(' | ').includes('Implement'), true);
    assert.strictEqual(countMarkdownSearchMatches(md, 'implement'), 4);
  });

  it('builds cumulative search index across plain, markdown, and translation fields', () => {
    const index = buildConversationSearchIndex(
      [
        { id: 'm1', content: 'Let us negotiate the deal.', isMarkdown: false },
        {
          id: 'm2',
          content: 'Sure! **Negotiate** carefully.\n- Never negotiate hastily.',
          translation: 'Chắc chắn rồi! Hãy negotiate cẩn thận.',
          isMarkdown: true,
        },
        { id: 'm3', content: 'Thanks!', isMarkdown: false },
      ],
      'negotiate'
    );

    assert.strictEqual(index.totalMatches, 4);
    assert.deepStrictEqual(index.matchedMessageIds, ['m1', 'm2']);
    assert.deepStrictEqual(index.byMessageId.m1, {
      contentStart: 0,
      contentCount: 1,
      translationStart: 1,
      translationCount: 0,
      totalInMessage: 1,
    });
    assert.deepStrictEqual(index.byMessageId.m2, {
      contentStart: 1,
      contentCount: 2,
      translationStart: 3,
      translationCount: 1,
      totalInMessage: 3,
    });
    assert.deepStrictEqual(index.byMessageId.m3, {
      contentStart: 4,
      contentCount: 0,
      translationStart: 4,
      translationCount: 0,
      totalInMessage: 0,
    });
  });

  it('wraps match navigation forward and backward cleanly', () => {
    assert.strictEqual(getNextMatchIndex(0, 3, 'next'), 1);
    assert.strictEqual(getNextMatchIndex(2, 3, 'next'), 0);
    assert.strictEqual(getNextMatchIndex(0, 3, 'prev'), 2);
    assert.strictEqual(getNextMatchIndex(1, 3, 'prev'), 0);
    assert.strictEqual(getNextMatchIndex(0, 0, 'next'), 0);
  });
});
