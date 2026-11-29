import { describe, it } from 'node:test';
import assert from 'node:assert';
import { getRootFamilies, findRootFamily } from '../../data/mind-map/rootFamilies.ts';
import { allVocabularyWords } from '../../data/vocabulary/index.ts';
import { buildRootFamilyGraph } from '../mind-map/graphBuilder.ts';

function makeWord(overrides) {
  return {
    id: overrides.id || overrides.word,
    word: overrides.word,
    partOfSpeech: ['noun'],
    category: overrides.category || 'finance',
    level: 'essential',
    toeicFrequency: overrides.toeicFrequency ?? 7,
    pronunciation: { ipa: '/test/', stressPattern: '', syllableBreakdown: '', commonMistakes: '' },
    etymology: {
      origin: overrides.origin || 'Latin',
      rootWord: overrides.rootWord || '',
      rootMeaning: overrides.rootMeaning || '',
      evolution: '',
    },
    deepMeaning: { coreConcept: '', connotation: 'neutral', emotionalTone: '', formalityLevel: 'formal', spatialContext: '', temporalContext: '' },
    nativeMindset: { howNativesThink: '', mentalImage: '', culturalContext: '', whenToUse: '', whenNotToUse: '' },
    examples: { business: [], daily: [], conversation: [], collocations: [] },
    synonyms: [],
    antonyms: [],
    relatedWords: [],
    wordFamily: {},
    toeicContext: { part5Example: '', part7Context: '', commonTraps: '' },
    ...overrides,
  };
}

describe('Root Family matching and graph building', () => {
  it('does not falsely group market under sign or part', () => {
    const families = getRootFamilies(allVocabularyWords);
    const wordMap = new Map(allVocabularyWords.map((w) => [w.id, w]));

    const signFamily = findRootFamily('sign', allVocabularyWords);
    assert.ok(signFamily);
    const signWords = signFamily.words.map((id) => wordMap.get(id)?.word.toLowerCase());
    assert.ok(!signWords.includes('market'), 'market must not be grouped under sign');
    assert.ok(signWords.includes('designate'));
    assert.ok(signWords.includes('signature stamp'));
    assert.ok(signWords.includes('resign'));

    const partFamily = findRootFamily('part', allVocabularyWords);
    assert.ok(partFamily);
    const partWords = partFamily.words.map((id) => wordMap.get(id)?.word.toLowerCase());
    assert.ok(!partWords.includes('market'), 'market must not be grouped under part');

    const marketIds = new Set(
      allVocabularyWords.filter((w) => w.word.toLowerCase() === 'market').map((w) => w.id)
    );
    const matchingMarketFamilies = families.filter((f) =>
      f.words.some((id) => marketIds.has(id))
    );
    assert.deepStrictEqual(matchingMarketFamilies, []);
  });

  it('avoids English-gloss false positives across act/tract/log/vid/spect', () => {
    const wordMap = new Map(allVocabularyWords.map((w) => [w.id, w]));

    const actWords = findRootFamily('act / ag', allVocabularyWords)?.words.map((id) =>
      wordMap.get(id)?.word.toLowerCase()
    );
    assert.ok(!actWords?.includes('calculation'));
    assert.ok(!actWords?.includes('investor'));
    assert.ok(!actWords?.includes('moderator'));
    assert.ok(actWords?.includes('agenda'));

    const tractWords = findRootFamily('tract', allVocabularyWords)?.words.map((id) =>
      wordMap.get(id)?.word.toLowerCase()
    );
    assert.ok(!tractWords?.includes('production'));
    assert.ok(!tractWords?.includes('videoconference'));
    assert.ok(tractWords?.includes('contract'));

    const logWords = findRootFamily('log', allVocabularyWords)?.words.map((id) =>
      wordMap.get(id)?.word.toLowerCase()
    );
    assert.ok(!logWords?.includes('backlog'));
    assert.ok(logWords?.includes('logistics'));

    const vidWords = findRootFamily('vid / vis', allVocabularyWords)?.words.map((id) =>
      wordMap.get(id)?.word.toLowerCase()
    );
    assert.ok(!vidWords?.includes('file divider'));
    assert.ok(vidWords?.includes('supervise'));

    const spectWords = findRootFamily('spect / spic', allVocabularyWords)?.words.map((id) =>
      wordMap.get(id)?.word.toLowerCase()
    );
    assert.ok(!spectWords?.includes('lead magnet'));
    assert.ok(spectWords?.includes('prospectus'));
  });

  it('deduplicates identical words across categories and skips redundant exact-root families', () => {
    const sample = [
      makeWord({ id: 'w1', word: 'benchmark', rootWord: 'bench + mark', rootMeaning: 'surveyor mark' }),
      makeWord({ id: 'w2', word: 'benchmark', category: 'technology', rootWord: 'bench + mark', rootMeaning: 'surveyor mark' }),
      makeWord({ id: 'w3', word: 'audit', rootWord: 'audire', rootMeaning: 'to hear' }),
      makeWord({ id: 'w4', word: 'auditor', rootWord: 'audire', rootMeaning: 'one who hears' }),
    ];

    const families = getRootFamilies(sample);
    assert.strictEqual(families.length, 1);
    assert.strictEqual(families[0].root, 'aud');
    assert.strictEqual(families[0].words.length, 2);
  });

  it('matches slash-separated stem keys in findRootFamily and builds valid RootFamily graphs', () => {
    const family = findRootFamily('duc', allVocabularyWords);
    assert.ok(family);
    assert.strictEqual(family.root, 'duc / duct');

    const graph = buildRootFamilyGraph(family, allVocabularyWords, {});
    assert.strictEqual(graph.centerNodeId, 'root:duc / duct');
    assert.ok(graph.nodes.length > 1 && graph.nodes.length <= 33);

    const emptyGraph = buildRootFamilyGraph(undefined, allVocabularyWords, {});
    assert.deepStrictEqual(emptyGraph.nodes, []);
    assert.deepStrictEqual(emptyGraph.edges, []);
  });
});
