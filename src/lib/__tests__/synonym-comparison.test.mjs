import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  buildLocalSynonymComparison,
  normalizeSynonymComparisonPayload,
  resolveSynonymComparisonTarget,
} from '../mind-map/synonymComparison.ts';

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

describe('Synonym Comparison helpers', () => {
  it('resolves main word target for synonym nodes in word-explorer and custom graphs', () => {
    const center = makeNode({ id: 'word:collaborate', label: 'collaborate', type: 'center' });
    const syn = makeNode({ id: 'synonym:cooperate', label: 'cooperate', type: 'synonym' });
    const ant = makeNode({ id: 'antonym:compete', label: 'compete', type: 'antonym' });

    const graph = {
      nodes: [center, syn, ant],
      edges: [
        { id: 'e1', source: center.id, target: syn.id, type: 'synonym', weight: 1, color: '#34d39980', opacity: 0.85 },
        { id: 'e2', source: center.id, target: ant.id, type: 'antonym', weight: 1, color: '#f8717180', opacity: 0.85 },
      ],
      centerNodeId: center.id,
    };

    const resolved = resolveSynonymComparisonTarget(syn, graph);
    assert.ok(resolved);
    assert.strictEqual(resolved.mainWord, 'collaborate');
    assert.strictEqual(resolved.synonymWord, 'cooperate');
    assert.strictEqual(resolveSynonymComparisonTarget(ant, graph), null);
    assert.strictEqual(resolveSynonymComparisonTarget(center, graph), null);
  });

  it('excludes progress-map mastered nodes even though they share the synonym color type', () => {
    const center = makeNode({ id: 'progress:center', label: 'My Vocabulary', type: 'center' });
    const mastered = makeNode({ id: 'word:agenda', label: 'agenda', type: 'synonym' });
    const graph = {
      nodes: [center, mastered],
      edges: [
        { id: 'e1', source: 'progress:mastered', target: mastered.id, type: 'progress', weight: 1, color: '#2dd4bf80', opacity: 0.85 },
      ],
      centerNodeId: 'progress:center',
    };

    assert.strictEqual(resolveSynonymComparisonTarget(mastered, graph), null);
  });

  it('resolves clean terms when synonym label has parenthetical notes and custom center', () => {
    const center = makeNode({ id: 'custom:1', label: 'mitigate', type: 'center' });
    const syn = makeNode({
      id: 'synonym:alleviate',
      label: 'alleviate (ease severity)',
      type: 'synonym',
    });
    const graph = {
      nodes: [center, syn],
      edges: [
        { id: 'e1', source: center.id, target: syn.id, type: 'synonym', weight: 1, color: '#34d39980', opacity: 0.85 },
      ],
      centerNodeId: center.id,
    };

    const resolved = resolveSynonymComparisonTarget(syn, graph);
    assert.ok(resolved);
    assert.strictEqual(resolved.mainWord, 'mitigate');
    assert.strictEqual(resolved.synonymWord, 'alleviate');
  });

  it('builds local comparison across all 5 dimensions from VocabularyWord objects', () => {
    const mainWordObj = {
      id: 'w1',
      word: 'collaborate',
      partOfSpeech: ['verb'],
      category: 'office-admin',
      level: 'intermediate',
      toeicFrequency: 85,
      pronunciation: { ipa: '/kəˈlæb.ə.reɪt/', syllableBreakdown: 'col-LAB-o-rate', stressPattern: '2nd' },
      etymology: { origin: 'Latin', rootWord: 'collaborare', rootMeaning: 'work together', evolution: 'evolved' },
      deepMeaning: {
        coreConcept: 'Work jointly with others toward a shared goal.',
        spatialContext: 'Convergence of people/teams.',
        temporalContext: 'Ongoing process over time.',
        emotionalTone: 'Positive and energizing.',
        formalityLevel: 'neutral',
        connotation: 'positive',
      },
      nativeMindset: {
        howNativesThink: 'Dynamic two-way exchange.',
        mentalImage: 'Two architects over one blueprint.',
        whenToUse: 'Equal partnership.',
        whenNotToUse: 'Strict hierarchy.',
      },
      examples: { daily: [], business: [], conversation: [], collocations: ['collaborate closely'] },
      wordFamily: {},
      visual: { imageKeyword: 'team', imageDescription: 'team' },
      toeicContext: { commonParts: [5] },
      synonyms: ['cooperate'],
      antonyms: ['compete'],
      relatedWords: [],
    };

    const synonymWordObj = {
      ...mainWordObj,
      id: 'w2',
      word: 'cooperate',
      deepMeaning: {
        coreConcept: 'Act together willingly or comply with a request.',
        spatialContext: 'Parallel alignment without friction.',
        temporalContext: 'Can be single compliance or continuous.',
        emotionalTone: 'Polite and agreeable.',
        formalityLevel: 'formal',
        connotation: 'positive',
      },
      nativeMindset: {
        howNativesThink: 'Willingness to assist without resistance.',
        mentalImage: 'Two gears turning smoothly.',
        whenToUse: 'Complying or coordinating smoothly.',
        whenNotToUse: 'Deep co-creation.',
      },
      examples: { daily: [], business: [], conversation: [], collocations: ['cooperate fully'] },
    };

    const result = buildLocalSynonymComparison({
      mainWordText: 'collaborate',
      synonymWordText: 'cooperate',
      mainWordObj,
      synonymWordObj,
    });

    assert.strictEqual(result.provider, 'vocabulary-data');
    assert.ok(result.basicDefinition.main.includes('Work jointly'));
    assert.ok(result.basicDefinition.synonym.includes('Act together'));
    assert.ok(result.nativeMindset.main.includes('Two architects'));
    assert.ok(result.spatialTemporal.synonym.includes('Parallel alignment'));
    assert.ok(result.nuance.difference.includes('Trang trọng'));
    assert.ok(result.usageContext.main.includes('collaborate closely'));
  });

  it('normalizes partial AI payloads safely using local fallback values', () => {
    const fallback = buildLocalSynonymComparison({
      mainWordText: 'mitigate',
      synonymWordText: 'alleviate',
      mainConceptFallback: 'Giảm nhẹ rủi ro',
      synonymNoteFallback: 'Làm dịu bớt',
    });

    const normalized = normalizeSynonymComparisonPayload(
      {
        keyDifference: 'mitigate thiên về giảm thiểu rủi ro/thiệt hại, alleviate thiên về làm dịu cơn đau/gánh nặng.',
        basicDefinition: {
          main: 'Giảm nhẹ mức độ nghiêm trọng của rủi ro.',
          synonym: 'Làm dịu bớt gánh nặng hoặc khó khăn.',
        },
        nuance: {
          main: 'Trang trọng, hay dùng trong báo cáo quản trị rủi ro.',
        },
      },
      {
        mainWord: 'mitigate',
        synonymWord: 'alleviate',
        fallback,
        provider: 'gemini',
        model: 'gemini-flash-lite-latest',
      }
    );

    assert.strictEqual(normalized.provider, 'gemini');
    assert.strictEqual(normalized.basicDefinition.main, 'Giảm nhẹ mức độ nghiêm trọng của rủi ro.');
    assert.strictEqual(normalized.nuance.synonym, fallback.nuance.synonym);
    assert.strictEqual(normalized.spatialTemporal.main, fallback.spatialTemporal.main);
  });
});
