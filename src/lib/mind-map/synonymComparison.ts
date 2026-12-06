import { VocabularyWord } from '@/types/vocabulary';
import {
  buildLocalWordComparison,
  getCachedWordComparison,
  normalizeWordComparisonPayload,
  RawWordComparisonPayload,
  resolveWordComparisonTarget,
  saveCachedWordComparison,
  WordComparisonAxis,
  WordComparisonData,
} from './wordComparison';
import { MindMapGraph, MindMapNode } from './types';

export interface SynonymComparisonAxis {
  main: string;
  synonym: string;
  difference?: string;
}

export interface SynonymComparisonData {
  mainWord: string;
  synonymWord: string;
  keyDifference: string;
  basicDefinition: SynonymComparisonAxis;
  nativeMindset: SynonymComparisonAxis;
  spatialTemporal: SynonymComparisonAxis;
  nuance: SynonymComparisonAxis;
  usageContext: SynonymComparisonAxis;
  provider?: 'gemini' | 'cloudflare' | 'vocabulary-data' | 'fallback';
  model?: string;
  generatedAt: string;
}

export interface SynonymComparisonTarget {
  mainNode: MindMapNode;
  mainWord: string;
  synonymWord: string;
}

export type RawSynonymComparisonPayload = RawWordComparisonPayload;

function toSynonymAxis(axis: WordComparisonAxis): SynonymComparisonAxis {
  return {
    main: axis.main,
    synonym: axis.target,
    ...(axis.difference ? { difference: axis.difference } : {}),
  };
}

function toWordAxis(axis: SynonymComparisonAxis): WordComparisonAxis {
  return {
    main: axis.main,
    target: axis.synonym,
    ...(axis.difference ? { difference: axis.difference } : {}),
  };
}

export function toSynonymComparisonData(data: WordComparisonData): SynonymComparisonData {
  return {
    mainWord: data.mainWord,
    synonymWord: data.targetWord,
    keyDifference: data.keyDifference,
    basicDefinition: toSynonymAxis(data.basicDefinition),
    nativeMindset: toSynonymAxis(data.nativeMindset),
    spatialTemporal: toSynonymAxis(data.spatialTemporal),
    nuance: toSynonymAxis(data.nuance),
    usageContext: toSynonymAxis(data.usageContext),
    provider: data.provider,
    ...(data.model ? { model: data.model } : {}),
    generatedAt: data.generatedAt,
  };
}

function fromSynonymComparisonData(data: SynonymComparisonData): WordComparisonData {
  return {
    kind: 'synonym',
    mainWord: data.mainWord,
    targetWord: data.synonymWord,
    keyDifference: data.keyDifference,
    basicDefinition: toWordAxis(data.basicDefinition),
    nativeMindset: toWordAxis(data.nativeMindset),
    spatialTemporal: toWordAxis(data.spatialTemporal),
    nuance: toWordAxis(data.nuance),
    usageContext: toWordAxis(data.usageContext),
    provider: data.provider,
    ...(data.model ? { model: data.model } : {}),
    generatedAt: data.generatedAt,
  };
}

/**
 * Resolves the main word node to compare against when a user selects a synonym node.
 * Returns null for non-synonym nodes or structural graphs (category/root/progress maps).
 */
export function resolveSynonymComparisonTarget(
  node: MindMapNode | null,
  graph: MindMapGraph | null
): SynonymComparisonTarget | null {
  const resolved = resolveWordComparisonTarget(node, graph, 'synonym');
  if (!resolved) return null;
  return {
    mainNode: resolved.mainNode,
    mainWord: resolved.mainWord,
    synonymWord: resolved.targetWord,
  };
}

/**
 * Builds an instant local comparison using built-in VocabularyWord metadata when available.
 */
export function buildLocalSynonymComparison(params: {
  mainWordText: string;
  synonymWordText: string;
  mainWordObj?: VocabularyWord;
  synonymWordObj?: VocabularyWord;
  mainConceptFallback?: string;
  synonymNoteFallback?: string;
}): SynonymComparisonData {
  return toSynonymComparisonData(
    buildLocalWordComparison({
      kind: 'synonym',
      mainWordText: params.mainWordText,
      targetWordText: params.synonymWordText,
      mainWordObj: params.mainWordObj,
      targetWordObj: params.synonymWordObj,
      mainConceptFallback: params.mainConceptFallback,
      targetNoteFallback: params.synonymNoteFallback,
    })
  );
}

/**
 * Normalizes AI/server comparison JSON into a guaranteed-safe SynonymComparisonData object.
 */
export function normalizeSynonymComparisonPayload(
  raw: RawSynonymComparisonPayload,
  options: {
    mainWord: string;
    synonymWord: string;
    fallback: SynonymComparisonData;
    provider: 'gemini' | 'cloudflare' | 'vocabulary-data' | 'fallback';
    model?: string;
  }
): SynonymComparisonData {
  return toSynonymComparisonData(
    normalizeWordComparisonPayload(raw, {
      kind: 'synonym',
      mainWord: options.mainWord,
      targetWord: options.synonymWord,
      fallback: fromSynonymComparisonData(options.fallback),
      provider: options.provider,
      model: options.model,
    })
  );
}

export function getCachedSynonymComparison(
  mainWord: string,
  synonymWord: string
): SynonymComparisonData | null {
  const hit = getCachedWordComparison('synonym', mainWord, synonymWord);
  return hit ? toSynonymComparisonData(hit) : null;
}

export function saveCachedSynonymComparison(data: SynonymComparisonData): void {
  saveCachedWordComparison(fromSynonymComparisonData(data));
}
