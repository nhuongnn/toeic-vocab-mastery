import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  buildLocalRelatedWordAnalysis,
  normalizeRelatedWordPayload,
  resolveRelatedWordTarget,
} from '../mind-map/relatedWordAnalysis.ts';

function makeNode(overrides) {
  return {
    id: 'node-1',
    label: 'word',
    type: 'related',
    x: 0,
    y: 0,
    radius: 22,
    color: '#fbbf24',
    opacity: 1,
    isHovered: false,
    isSelected: false,
    isDragging: false,
    vx: 0,
    vy: 0,
    ...overrides,
  };
}

describe('Related Word Analysis helpers', () => {
  it('resolves main word target for related nodes in word-explorer and custom graphs', () => {
    const center = makeNode({ id: 'word:collaborate', label: 'collaborate', type: 'center' });
    const rel = makeNode({ id: 'related:synergy', label: 'synergy', type: 'related' });
    const syn = makeNode({ id: 'synonym:cooperate', label: 'cooperate', type: 'synonym' });

    const graph = {
      nodes: [center, rel, syn],
      edges: [
        { id: 'e1', source: center.id, target: rel.id, type: 'related', weight: 1, color: '#fbbf2480', opacity: 0.85 },
        { id: 'e2', source: center.id, target: syn.id, type: 'synonym', weight: 1, color: '#34d39980', opacity: 0.85 },
      ],
      centerNodeId: center.id,
    };

    const resolved = resolveRelatedWordTarget(rel, graph);
    assert.ok(resolved);
    assert.strictEqual(resolved.mainWord, 'collaborate');
    assert.strictEqual(resolved.relatedWord, 'synergy');
    assert.strictEqual(resolveRelatedWordTarget(syn, graph), null);
    assert.strictEqual(resolveRelatedWordTarget(center, graph), null);
  });

  it('excludes category-map word nodes even though they use type related for styling', () => {
    const center = makeNode({ id: 'category:office-admin', label: 'Office & Admin', type: 'center' });
    const catWord = makeNode({ id: 'word:agenda', label: 'agenda', type: 'related' });
    const graph = {
      nodes: [center, catWord],
      edges: [
        { id: 'e1', source: 'group:office-admin:essential', target: catWord.id, type: 'category', weight: 1, color: '#c084fc80', opacity: 0.85 },
      ],
      centerNodeId: 'category:office-admin',
    };

    assert.strictEqual(resolveRelatedWordTarget(catWord, graph), null);
  });

  it('builds local related analysis across relationship and all 5 dimensions', () => {
    const relatedWordObj = {
      id: 'w-rel',
      word: 'synergy',
      partOfSpeech: ['noun'],
      category: 'office-admin',
      level: 'advanced',
      toeicFrequency: 72,
      pronunciation: { ipa: '/ˈsɪn.ər.dʒi/', syllableBreakdown: 'SYN-er-gy', stressPattern: '1st' },
      etymology: { origin: 'Greek', rootWord: 'synergia', rootMeaning: 'working together', evolution: 'evolved' },
      deepMeaning: {
        coreConcept: 'Combined effect greater than the sum of separate efforts.',
        spatialContext: 'Convergence of multiple units into unified output.',
        temporalContext: 'Emerges during and after joint execution.',
        emotionalTone: 'Strategic and inspiring.',
        formalityLevel: 'formal',
        connotation: 'positive',
      },
      nativeMindset: {
        howNativesThink: '1 + 1 = 3 outcome from teamwork.',
        mentalImage: 'Two gears producing extra power together.',
        whenToUse: 'Describing post-merger or cross-team efficiency.',
        whenNotToUse: 'Casual everyday chores.',
      },
      examples: { daily: [], business: [], conversation: [], collocations: ['create synergy'] },
      wordFamily: {},
      visual: { imageKeyword: 'synergy', imageDescription: 'synergy' },
      toeicContext: { commonParts: [7] },
      synonyms: [],
      antonyms: [],
      relatedWords: ['collaborate'],
    };

    const result = buildLocalRelatedWordAnalysis({
      mainWordText: 'collaborate',
      relatedWordText: 'synergy',
      relatedWordObj,
      mainConceptFallback: 'Work jointly toward a shared goal.',
    });

    assert.strictEqual(result.provider, 'vocabulary-data');
    assert.ok(result.relationshipToMain.includes('synergy'));
    assert.ok(result.relationshipToMain.includes('collaborate'));
    assert.ok(result.basicDefinition.includes('Combined effect'));
    assert.ok(result.nativeMindset.includes('1 + 1 = 3'));
    assert.ok(result.nuance.includes('Trang trọng'));
    assert.ok(result.spatialTemporal.includes('Convergence'));
    assert.ok(result.usageContext.includes('create synergy'));
  });

  it('normalizes partial AI payloads safely using local fallback values', () => {
    const fallback = buildLocalRelatedWordAnalysis({
      mainWordText: 'mitigate',
      relatedWordText: 'contingency',
      mainConceptFallback: 'Giảm nhẹ rủi ro',
      relatedNoteFallback: 'kế hoạch dự phòng',
    });

    const normalized = normalizeRelatedWordPayload(
      {
        relationshipToMain: 'contingency là phương án dự phòng giúp thực hiện việc mitigate rủi ro.',
        basicDefinition: 'Sự việc bất ngờ có thể xảy ra hoặc phương án dự phòng.',
      },
      {
        mainWord: 'mitigate',
        relatedWord: 'contingency',
        fallback,
        provider: 'gemini',
        model: 'gemini-flash-lite-latest',
      }
    );

    assert.strictEqual(normalized.provider, 'gemini');
    assert.strictEqual(
      normalized.relationshipToMain,
      'contingency là phương án dự phòng giúp thực hiện việc mitigate rủi ro.'
    );
    assert.strictEqual(normalized.nativeMindset, fallback.nativeMindset);
    assert.strictEqual(normalized.usageContext, fallback.usageContext);
  });
});
