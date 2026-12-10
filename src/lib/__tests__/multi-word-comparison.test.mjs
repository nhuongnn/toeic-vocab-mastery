import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  buildLocalMultiWordComparison,
  getCachedMultiWordComparison,
  isComparableMindMapNode,
  normalizeMultiWordComparisonPayload,
  resolveComparableNodesSelection,
  saveCachedMultiWordComparison,
  toggleMultiSelectedNodeIds,
} from '../mind-map/multiWordComparison.ts';

function makeNode(overrides) {
  return {
    id: 'node-1',
    label: 'word',
    type: 'synonym',
    x: 0,
    y: 0,
    radius: 22,
    color: '#34d399',
    opacity: 1,
    isHovered: false,
    isSelected: false,
    isDragging: false,
    vx: 0,
    vy: 0,
    ...overrides,
  };
}

function makeSampleVocabWord(overrides) {
  return {
    id: 'w1',
    word: 'approve',
    partOfSpeech: ['verb'],
    category: 'office-admin',
    level: 'essential',
    toeicFrequency: 92,
    pronunciation: { ipa: '/əˈpruːv/', syllableBreakdown: 'ap-PROVE', stressPattern: '2nd' },
    etymology: { origin: 'Latin', rootWord: 'approbare', rootMeaning: 'regard as good', evolution: 'evolved' },
    deepMeaning: {
      coreConcept: 'Officially agree to or accept as satisfactory.',
      spatialContext: 'Granting green light forward.',
      temporalContext: 'Decision point before execution.',
      emotionalTone: 'Supportive and decisive.',
      formalityLevel: 'formal',
      connotation: 'positive',
    },
    nativeMindset: {
      howNativesThink: 'Giving official stamp of validation.',
      mentalImage: 'Stamping a contract APPROVED.',
      whenToUse: 'Official decisions, budgets, proposals.',
      whenNotToUse: 'Informal casual agreement only.',
    },
    examples: { daily: [], business: [], conversation: [], collocations: ['approve a budget'] },
    wordFamily: {},
    visual: { imageKeyword: 'stamp', imageDescription: 'stamp' },
    toeicContext: { commonParts: [5, 7] },
    synonyms: ['authorize', 'endorse'],
    antonyms: ['reject'],
    relatedWords: [],
    ...overrides,
  };
}

describe('Multi-Word Comparison helpers', () => {
  it('identifies comparable vocabulary nodes and excludes structural nodes', () => {
    assert.strictEqual(isComparableMindMapNode(makeNode({ id: 'word:approve', label: 'approve', type: 'center' })), true);
    assert.strictEqual(isComparableMindMapNode(makeNode({ id: 'custom:1', label: 'mitigate', type: 'center' })), true);
    assert.strictEqual(isComparableMindMapNode(makeNode({ id: 'synonym:authorize', label: 'authorize', type: 'synonym' })), true);
    assert.strictEqual(isComparableMindMapNode(makeNode({ id: 'antonym:reject', label: 'reject', type: 'antonym' })), true);
    assert.strictEqual(isComparableMindMapNode(makeNode({ id: 'family:approval', label: 'approval', type: 'family' })), true);
    assert.strictEqual(isComparableMindMapNode(makeNode({ id: 'collocation:approve budget', label: 'approve a budget', type: 'collocation' })), true);

    assert.strictEqual(isComparableMindMapNode(makeNode({ id: 'category:office-admin', label: 'Office & Admin', type: 'center' })), false);
    assert.strictEqual(isComparableMindMapNode(makeNode({ id: 'root:port', label: 'port-', type: 'center' })), false);
    assert.strictEqual(isComparableMindMapNode(makeNode({ id: 'progress:center', label: 'My Vocabulary', type: 'center' })), false);
    assert.strictEqual(isComparableMindMapNode(makeNode({ id: 'group:office:essential', label: 'Essential (12)', type: 'category-group' })), false);
    assert.strictEqual(isComparableMindMapNode(makeNode({ id: 'progress:mastered', label: 'Mastered (5)', type: 'progress-group' })), false);
  });

  it('handles Ctrl+Click multi-select transitions from comparable and structural centers', () => {
    const wordCenter = makeNode({ id: 'word:approve', label: 'approve', type: 'center' });
    const syn1 = makeNode({ id: 'synonym:authorize', label: 'authorize', type: 'synonym' });
    const syn2 = makeNode({ id: 'synonym:endorse', label: 'endorse (support publicly)', type: 'synonym' });
    const ant = makeNode({ id: 'antonym:reject', label: 'reject', type: 'antonym' });

    const wordGraph = {
      nodes: [wordCenter, syn1, syn2, ant],
      edges: [],
      centerNodeId: wordCenter.id,
    };

    // Seeds from active comparable center node when starting Ctrl+Click
    const first = toggleMultiSelectedNodeIds({
      currentIds: [],
      clickedNodeId: syn1.id,
      graph: wordGraph,
      fallbackActiveId: wordCenter.id,
    });
    assert.deepStrictEqual(first.nextIds, [wordCenter.id, syn1.id]);
    assert.strictEqual(first.limitReached, false);

    // Adds a 3rd node
    const second = toggleMultiSelectedNodeIds({
      currentIds: first.nextIds,
      clickedNodeId: syn2.id,
      graph: wordGraph,
      fallbackActiveId: syn1.id,
    });
    assert.deepStrictEqual(second.nextIds, [wordCenter.id, syn1.id, syn2.id]);

    // Toggles off an already selected node
    const third = toggleMultiSelectedNodeIds({
      currentIds: second.nextIds,
      clickedNodeId: wordCenter.id,
      graph: wordGraph,
      fallbackActiveId: syn2.id,
    });
    assert.deepStrictEqual(third.nextIds, [syn1.id, syn2.id]);

    // Enforces maxCount
    const capped = toggleMultiSelectedNodeIds({
      currentIds: [wordCenter.id, syn1.id],
      clickedNodeId: ant.id,
      graph: wordGraph,
      maxCount: 2,
    });
    assert.strictEqual(capped.limitReached, true);
    assert.deepStrictEqual(capped.nextIds, [wordCenter.id, syn1.id]);

    // Does NOT seed from structural category center
    const catCenter = makeNode({ id: 'category:office-admin', label: 'Office', type: 'center' });
    const catGroup = makeNode({ id: 'group:office:essential', label: 'Essential', type: 'category-group' });
    const catWord = makeNode({ id: 'word:budget', label: 'budget', type: 'related' });
    const catGraph = {
      nodes: [catCenter, catGroup, catWord],
      edges: [],
      centerNodeId: catCenter.id,
    };

    const catSelect = toggleMultiSelectedNodeIds({
      currentIds: [],
      clickedNodeId: catWord.id,
      graph: catGraph,
      fallbackActiveId: catCenter.id,
    });
    assert.deepStrictEqual(catSelect.nextIds, [catWord.id]);

    const ignoredGroup = toggleMultiSelectedNodeIds({
      currentIds: catSelect.nextIds,
      clickedNodeId: catGroup.id,
      graph: catGraph,
    });
    assert.strictEqual(ignoredGroup.ignoredNonComparable, true);
    assert.deepStrictEqual(ignoredGroup.nextIds, [catWord.id]);

    // Cleans parenthetical terms when resolving selection
    const resolved = resolveComparableNodesSelection([syn1, syn2]);
    assert.deepStrictEqual(
      resolved.map((r) => r.word),
      ['authorize', 'endorse']
    );
  });

  it('builds local multi-word comparison across all 5 dimensions', () => {
    const w1 = makeSampleVocabWord({ id: 'w1', word: 'approve' });
    const w2 = makeSampleVocabWord({
      id: 'w2',
      word: 'authorize',
      deepMeaning: {
        coreConcept: 'Give official permission or legal power to act.',
        spatialContext: 'Top-down delegation of authority.',
        temporalContext: 'Before action starts.',
        emotionalTone: 'Authoritative and procedural.',
        formalityLevel: 'formal',
        connotation: 'neutral',
      },
      nativeMindset: {
        howNativesThink: 'Granting legal/official power.',
        mentalImage: 'Signing an authorization letter.',
        whenToUse: 'Permissions, access, official spending.',
        whenNotToUse: 'Personal approval.',
      },
      examples: { daily: [], business: [], conversation: [], collocations: ['authorize payment'] },
    });
    const w3 = makeSampleVocabWord({
      id: 'w3',
      word: 'reject',
      deepMeaning: {
        coreConcept: 'Refuse to accept or consider.',
        spatialContext: 'Pushing away from acceptance.',
        temporalContext: 'Immediate refusal.',
        emotionalTone: 'Firm and dismissive.',
        formalityLevel: 'neutral',
        connotation: 'negative',
      },
      nativeMindset: {
        howNativesThink: 'Turning back what fails standards.',
        mentalImage: 'Stamping REJECTED.',
        whenToUse: 'Declining applications.',
        whenNotToUse: 'Soft hesitation.',
      },
      examples: { daily: [], business: [], conversation: [], collocations: ['reject a proposal'] },
    });

    const data = buildLocalMultiWordComparison([
      { word: 'approve', wordObj: w1 },
      { word: 'authorize', wordObj: w2 },
      { word: 'reject', wordObj: w3 },
    ]);

    assert.strictEqual(data.provider, 'vocabulary-data');
    assert.deepStrictEqual(data.words, ['approve', 'authorize', 'reject']);
    assert.strictEqual(data.basicDefinition.items.length, 3);
    assert.ok(data.basicDefinition.items[0].content.includes('Officially agree'));
    assert.ok(data.basicDefinition.items[1].content.includes('official permission'));
    assert.ok(data.basicDefinition.items[2].content.includes('Refuse to accept'));
    assert.ok(data.nuance.difference.includes('Hàm ý khác nhau'));
    assert.ok(data.usageContext.items[1].content.includes('authorize payment'));
  });

  it('normalizes AI payloads flexibly and supports order-independent caching', () => {
    const fallback = buildLocalMultiWordComparison([
      { word: 'approve', note: 'Chấp thuận' },
      { word: 'authorize', note: 'Ủy quyền' },
      { word: 'endorse', note: 'Tán thành công khai' },
    ]);

    const normalized = normalizeMultiWordComparisonPayload(
      {
        keyDifference: 'approve là đồng ý, authorize là trao quyền, endorse là ủng hộ công khai.',
        basicDefinition: {
          items: {
            Approve: 'Chấp thuận đề xuất.',
            authorize: 'Cấp quyền chính thức.',
          },
          difference: 'Khác nhau ở mức độ trao quyền.',
        },
        nativeMindset: {
          items: [
            { word: 'endorse', content: 'Ký tên hậu thuẫn phía sau.' },
          ],
        },
      },
      {
        words: ['approve', 'authorize', 'endorse'],
        fallback,
        provider: 'gemini',
        model: 'gemini-2.5-flash',
      }
    );

    assert.strictEqual(normalized.provider, 'gemini');
    assert.strictEqual(normalized.basicDefinition.items[0].content, 'Chấp thuận đề xuất.');
    assert.strictEqual(normalized.basicDefinition.items[1].content, 'Cấp quyền chính thức.');
    // Missing 'endorse' falls back safely
    assert.strictEqual(normalized.basicDefinition.items[2].content, fallback.basicDefinition.items[2].content);
    assert.strictEqual(normalized.nativeMindset.items[2].content, 'Ký tên hậu thuẫn phía sau.');

    saveCachedMultiWordComparison(normalized);
    // Reordered query hits cache and returns items in requested order
    const cachedReordered = getCachedMultiWordComparison(['endorse', 'approve', 'authorize']);
    assert.ok(cachedReordered);
    assert.deepStrictEqual(cachedReordered.words, ['endorse', 'approve', 'authorize']);
    assert.strictEqual(cachedReordered.basicDefinition.items[0].word, 'endorse');
    assert.strictEqual(cachedReordered.basicDefinition.items[1].word, 'approve');
    assert.strictEqual(cachedReordered.basicDefinition.items[1].content, 'Chấp thuận đề xuất.');
  });
});
