import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  buildLocalRootFamilyInsight,
  normalizeRootFamilyPayload,
  resolveRootFamilyTarget,
} from '../mind-map/rootFamilyInsight.ts';
import { buildRootFamilyGraph, buildWordExplorerGraph } from '../mind-map/graphBuilder.ts';
import { findRootFamily } from '../../data/mind-map/rootFamilies.ts';
import { allVocabularyWords } from '../../data/vocabulary/index.ts';

describe('Root Family Insight logic', () => {
  it('resolves RootFamilyTarget only for Root Family center nodes', () => {
    const family = findRootFamily('fac / fact / fect', allVocabularyWords);
    assert.ok(family);
    const graph = buildRootFamilyGraph(family, allVocabularyWords, {});
    const centerNode = graph.nodes.find((n) => n.id === graph.centerNodeId) || null;
    const childNode = graph.nodes.find((n) => n.type === 'root-group') || null;

    const target = resolveRootFamilyTarget(centerNode, graph);
    assert.ok(target);
    assert.strictEqual(target.rootKey, 'fac / fact / fect');
    assert.strictEqual(target.origin, 'Latin');
    assert.ok(target.memberNodeWordIds.length > 0);

    assert.strictEqual(resolveRootFamilyTarget(childNode, graph), null);

    const explorerGraph = buildWordExplorerGraph(allVocabularyWords[0], allVocabularyWords, {});
    const explorerCenter = explorerGraph.nodes.find((n) => n.id === explorerGraph.centerNodeId) || null;
    assert.strictEqual(resolveRootFamilyTarget(explorerCenter, explorerGraph), null);
  });

  it('builds rich curated local insight for fac / fact / fect with matched member examples', () => {
    const family = findRootFamily('fac / fact / fect', allVocabularyWords);
    assert.ok(family);
    const wordMap = new Map(allVocabularyWords.map((w) => [w.id, w]));
    const memberWords = family.words
      .map((id) => wordMap.get(id))
      .filter(Boolean);

    const insight = buildLocalRootFamilyInsight({
      rootKey: family.root,
      rootLabel: `${family.root}-`,
      origin: family.origin,
      rootMeaning: family.rootMeaning,
      memberWords,
    });

    assert.ok(insight.coreMentalModel.includes('facere'));
    assert.ok(insight.nativeMindset.length > 30);
    assert.ok(insight.coreFacets.length >= 3);
    assert.ok(insight.learningTip.length > 20);
    const allExamples = insight.coreFacets.flatMap((f) => f.examples.map((e) => e.toLowerCase()));
    assert.ok(allExamples.length > 0);
  });

  it('synthesizes native mindset and facets for non-curated exact root families', () => {
    const family = findRootFamily('administrare', allVocabularyWords);
    assert.ok(family);
    const wordMap = new Map(allVocabularyWords.map((w) => [w.id, w]));
    const memberWords = family.words
      .map((id) => wordMap.get(id))
      .filter(Boolean);

    const insight = buildLocalRootFamilyInsight({
      rootKey: family.root,
      rootLabel: `${family.root}-`,
      origin: family.origin,
      rootMeaning: family.rootMeaning,
      memberWords,
    });

    assert.ok(insight.coreMentalModel.includes('administrare'));
    assert.ok(insight.nativeMindset.length > 20);
    assert.ok(insight.coreFacets.length >= 1);
    assert.strictEqual(insight.provider, 'vocabulary-data');
  });

  it('normalizes AI payload and falls back safely on missing fields', () => {
    const fallback = buildLocalRootFamilyInsight({
      rootKey: 'port',
      rootLabel: 'port-',
      origin: 'Latin',
      rootMeaning: 'to carry, bring',
      memberWords: [],
      fallbackLabels: ['export', 'import', 'report'],
    });

    const normalized = normalizeRootFamilyPayload(
      {
        coreMentalModel: '  Tư duy dịch chuyển xuyên ranh giới. ',
        coreFacets: [
          {
            title: 'Xuất nhập khẩu',
            patternHint: 'ex- / im- + port',
            explanation: 'Mang ra ngoài hoặc mang vào trong.',
            examples: ['export', 'import'],
          },
          { title: '', explanation: 'invalid entry' },
        ],
      },
      { fallback, provider: 'gemini', model: 'gemini-2.5-flash' }
    );

    assert.strictEqual(normalized.coreMentalModel, 'Tư duy dịch chuyển xuyên ranh giới.');
    assert.strictEqual(normalized.nativeMindset, fallback.nativeMindset);
    assert.strictEqual(normalized.coreFacets.length, 1);
    assert.strictEqual(normalized.coreFacets[0].title, 'Xuất nhập khẩu');
    assert.strictEqual(normalized.provider, 'gemini');
    assert.strictEqual(normalized.model, 'gemini-2.5-flash');
  });
});
