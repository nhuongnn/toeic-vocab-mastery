import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  buildLocalWordComparison,
  getCachedWordComparison,
  normalizeWordComparisonPayload,
  resolveAntonymComparisonTarget,
  saveCachedWordComparison,
} from '../mind-map/wordComparison.ts';

function makeNode(overrides) {
  return {
    id: 'node-1',
    label: 'word',
    type: 'antonym',
    x: 0,
    y: 0,
    radius: 22,
    color: '#f87171',
    opacity: 1,
    isHovered: false,
    isSelected: false,
    isDragging: false,
    vx: 0,
    vy: 0,
    ...overrides,
  };
}

describe('Antonym Comparison helpers', () => {
  it('resolves main word target for antonym nodes in word-explorer and custom graphs', () => {
    const center = makeNode({ id: 'word:collaborate', label: 'collaborate', type: 'center' });
    const ant = makeNode({ id: 'antonym:compete', label: 'compete', type: 'antonym' });
    const syn = makeNode({ id: 'synonym:cooperate', label: 'cooperate', type: 'synonym' });

    const graph = {
      nodes: [center, ant, syn],
      edges: [
        { id: 'e1', source: center.id, target: ant.id, type: 'antonym', weight: 1, color: '#f8717180', opacity: 0.85 },
        { id: 'e2', source: center.id, target: syn.id, type: 'synonym', weight: 1, color: '#34d39980', opacity: 0.85 },
      ],
      centerNodeId: center.id,
    };

    const resolved = resolveAntonymComparisonTarget(ant, graph);
    assert.ok(resolved);
    assert.strictEqual(resolved.kind, 'antonym');
    assert.strictEqual(resolved.mainWord, 'collaborate');
    assert.strictEqual(resolved.targetWord, 'compete');
    assert.strictEqual(resolveAntonymComparisonTarget(syn, graph), null);
    assert.strictEqual(resolveAntonymComparisonTarget(center, graph), null);
  });

  it('excludes structural graphs (category-map, progress-map, root-family)', () => {
    const catCenter = makeNode({ id: 'category:office-admin', label: 'Office', type: 'center' });
    const antNode = makeNode({ id: 'antonym:fail', label: 'fail', type: 'antonym' });
    const catGraph = {
      nodes: [catCenter, antNode],
      edges: [
        { id: 'e1', source: catCenter.id, target: antNode.id, type: 'antonym', weight: 1, color: '#f8717180', opacity: 0.85 },
      ],
      centerNodeId: catCenter.id,
    };

    assert.strictEqual(resolveAntonymComparisonTarget(antNode, catGraph), null);
  });

  it('resolves clean terms when antonym label has parenthetical notes and custom center', () => {
    const center = makeNode({ id: 'custom:1', label: 'mitigate', type: 'center' });
    const ant = makeNode({
      id: 'antonym:aggravate',
      label: 'aggravate (make worse)',
      type: 'antonym',
    });
    const graph = {
      nodes: [center, ant],
      edges: [
        { id: 'e1', source: center.id, target: ant.id, type: 'antonym', weight: 1, color: '#f8717180', opacity: 0.85 },
      ],
      centerNodeId: center.id,
    };

    const resolved = resolveAntonymComparisonTarget(ant, graph);
    assert.ok(resolved);
    assert.strictEqual(resolved.mainWord, 'mitigate');
    assert.strictEqual(resolved.targetWord, 'aggravate');
  });

  it('builds local antonym comparison across all 5 dimensions with connotation contrast', () => {
    const mainWordObj = {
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
      synonyms: ['authorize'],
      antonyms: ['reject'],
      relatedWords: [],
    };

    const antonymWordObj = {
      ...mainWordObj,
      id: 'w2',
      word: 'reject',
      deepMeaning: {
        coreConcept: 'Refuse to accept, consider, or submit to.',
        spatialContext: 'Pushing back away from acceptance.',
        temporalContext: 'Immediate refusal stopping progress.',
        emotionalTone: 'Firm and dismissive.',
        formalityLevel: 'neutral',
        connotation: 'negative',
      },
      nativeMindset: {
        howNativesThink: 'Throwing back what does not meet standards.',
        mentalImage: 'Stamping REJECTED and sliding paper back.',
        whenToUse: 'Turning down proposals or applications.',
        whenNotToUse: 'Polite soft deferral.',
      },
      examples: { daily: [], business: [], conversation: [], collocations: ['reject an offer'] },
    };

    const result = buildLocalWordComparison({
      kind: 'antonym',
      mainWordText: 'approve',
      targetWordText: 'reject',
      mainWordObj,
      targetWordObj: antonymWordObj,
    });

    assert.strictEqual(result.kind, 'antonym');
    assert.strictEqual(result.provider, 'vocabulary-data');
    assert.ok(result.keyDifference.includes('từ trái nghĩa'));
    assert.ok(result.basicDefinition.main.includes('Officially agree'));
    assert.ok(result.basicDefinition.target.includes('Refuse to accept'));
    assert.ok(result.basicDefinition.difference.includes('đối lập'));
    assert.ok(result.nuance.difference.includes('Trang trọng'));
    assert.ok(result.nuance.difference.includes('Hàm ý trái chiều'));
    assert.ok(result.usageContext.target.includes('reject an offer'));
  });

  it('normalizes partial AI payloads safely including antonym axis key fallback', () => {
    const fallback = buildLocalWordComparison({
      kind: 'antonym',
      mainWordText: 'mitigate',
      targetWordText: 'aggravate',
      mainConceptFallback: 'Giảm nhẹ rủi ro',
      targetNoteFallback: 'Làm trầm trọng thêm',
    });

    const normalized = normalizeWordComparisonPayload(
      {
        keyDifference: 'mitigate giảm mức độ nghiêm trọng, aggravate làm tình hình xấu đi.',
        basicDefinition: {
          main: 'Giảm nhẹ rủi ro hoặc tác động xấu.',
          antonym: 'Làm vấn đề trở nên nghiêm trọng hơn.',
        },
        nuance: {
          main: 'Trang trọng, tích cực trong quản trị rủi ro.',
        },
      },
      {
        kind: 'antonym',
        mainWord: 'mitigate',
        targetWord: 'aggravate',
        fallback,
        provider: 'gemini',
        model: 'gemini-flash-lite-latest',
      }
    );

    assert.strictEqual(normalized.kind, 'antonym');
    assert.strictEqual(normalized.provider, 'gemini');
    assert.strictEqual(normalized.basicDefinition.target, 'Làm vấn đề trở nên nghiêm trọng hơn.');
    assert.strictEqual(normalized.nuance.target, fallback.nuance.target);
    assert.strictEqual(normalized.spatialTemporal.main, fallback.spatialTemporal.main);
  });

  it('keeps antonym and synonym caches isolated for the same word pair', () => {
    const antData = buildLocalWordComparison({
      kind: 'antonym',
      mainWordText: 'increase',
      targetWordText: 'decrease',
    });
    saveCachedWordComparison(antData);

    const antHit = getCachedWordComparison('antonym', 'increase', 'decrease');
    const synHit = getCachedWordComparison('synonym', 'increase', 'decrease');

    assert.ok(antHit);
    assert.strictEqual(antHit.kind, 'antonym');
    assert.strictEqual(synHit, null);
  });
});
