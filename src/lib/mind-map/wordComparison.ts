import { VocabularyWord } from '@/types/vocabulary';
import {
  cleanInsightText,
  formatConnotationVi,
  formatFormalityVi,
  formatWordNativeMindset,
  formatWordNuanceSummary,
  formatWordSpatialTemporal,
  formatWordUsageSummary,
  getCachedMindMapInsight,
  resolveLinkedMainNode,
  saveCachedMindMapInsight,
} from './nodeInsightShared';
import { MindMapGraph, MindMapNode } from './types';

export type WordComparisonKind = 'synonym' | 'antonym';

export interface WordComparisonAxis {
  main: string;
  target: string;
  difference?: string;
}

export interface WordComparisonData {
  kind: WordComparisonKind;
  mainWord: string;
  targetWord: string;
  keyDifference: string;
  basicDefinition: WordComparisonAxis;
  nativeMindset: WordComparisonAxis;
  spatialTemporal: WordComparisonAxis;
  nuance: WordComparisonAxis;
  usageContext: WordComparisonAxis;
  provider?: 'gemini' | 'cloudflare' | 'vocabulary-data' | 'fallback';
  model?: string;
  generatedAt: string;
}

export interface WordComparisonTarget {
  kind: WordComparisonKind;
  mainNode: MindMapNode;
  mainWord: string;
  targetWord: string;
}

export interface RawWordComparisonPayload {
  keyDifference?: unknown;
  basicDefinition?: unknown;
  nativeMindset?: unknown;
  spatialTemporal?: unknown;
  nuance?: unknown;
  usageContext?: unknown;
}

const CACHE_STORAGE_KEYS: Record<WordComparisonKind, string> = {
  synonym: 'toeic_mindmap_synonym_compare_v1',
  antonym: 'toeic_mindmap_antonym_compare_v1',
};

const memoryCaches: Record<WordComparisonKind, Map<string, WordComparisonData>> = {
  synonym: new Map<string, WordComparisonData>(),
  antonym: new Map<string, WordComparisonData>(),
};

interface ComparisonKindCopy {
  relationLabel: string;
  targetDefPrefix: string;
  keyDiffFullPrefix: string;
  keyDiffQuickPrefix: string;
  basicDiffFull: (main: string, target: string) => string;
  usageFallback: (main: string) => string;
}

const KIND_COPY: Record<WordComparisonKind, ComparisonKindCopy> = {
  synonym: {
    relationLabel: 'từ đồng nghĩa',
    targetDefPrefix: 'Từ đồng nghĩa',
    keyDiffFullPrefix: 'Đối chiếu trực tiếp từ dữ liệu từ vựng chuyên sâu giữa',
    keyDiffQuickPrefix: 'So sánh nhanh giữa từ chính',
    basicDiffFull: (main, target) =>
      `"${main}" và "${target}" chia sẻ trường nghĩa tương đồng nhưng khác nhau về trọng tâm diễn đạt.`,
    usageFallback: (main) =>
      `Có thể thay thế "${main}" trong một số ngữ cảnh tương đồng; cần lưu ý collocation đi kèm.`,
  },
  antonym: {
    relationLabel: 'từ trái nghĩa',
    targetDefPrefix: 'Từ trái nghĩa',
    keyDiffFullPrefix: 'Đối chiếu trực tiếp từ dữ liệu từ vựng chuyên sâu giữa',
    keyDiffQuickPrefix: 'So sánh nhanh mức độ đối lập giữa từ chính',
    basicDiffFull: (main, target) =>
      `"${main}" và "${target}" nằm ở hai cực đối lập trên cùng trục nghĩa hoặc tình huống.`,
    usageFallback: (main) =>
      `Dùng để diễn đạt ý ngược lại với "${main}" trong ngữ cảnh tương ứng; cần lưu ý collocation và giới từ đi kèm.`,
  },
};

function hasAxisShape(value: unknown): boolean {
  if (!value || typeof value !== 'object') return false;
  const rec = value as Record<string, unknown>;
  return (
    typeof rec.main === 'string' &&
    (typeof rec.target === 'string' ||
      typeof rec.synonym === 'string' ||
      typeof rec.antonym === 'string')
  );
}

function normalizeStoredAxis(axis: unknown): WordComparisonAxis {
  const rec = (axis ?? {}) as Record<string, unknown>;
  return {
    main: cleanInsightText(rec.main),
    target: cleanInsightText(rec.target ?? rec.synonym ?? rec.antonym),
    ...(cleanInsightText(rec.difference)
      ? { difference: cleanInsightText(rec.difference) }
      : {}),
  };
}

function isValidStoredComparison(value: unknown): value is WordComparisonData {
  if (!value || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  return Boolean(
    hasAxisShape(v.basicDefinition) &&
      hasAxisShape(v.nativeMindset) &&
      hasAxisShape(v.spatialTemporal) &&
      hasAxisShape(v.nuance) &&
      hasAxisShape(v.usageContext)
  );
}

function adaptStoredComparison(
  raw: Record<string, unknown>,
  kind: WordComparisonKind
): WordComparisonData {
  const targetWord = cleanInsightText(
    raw.targetWord ?? raw.synonymWord ?? raw.antonymWord
  );
  return {
    kind: (raw.kind === 'synonym' || raw.kind === 'antonym' ? raw.kind : kind),
    mainWord: cleanInsightText(raw.mainWord),
    targetWord,
    keyDifference: cleanInsightText(raw.keyDifference),
    basicDefinition: normalizeStoredAxis(raw.basicDefinition),
    nativeMindset: normalizeStoredAxis(raw.nativeMindset),
    spatialTemporal: normalizeStoredAxis(raw.spatialTemporal),
    nuance: normalizeStoredAxis(raw.nuance),
    usageContext: normalizeStoredAxis(raw.usageContext),
    provider: raw.provider as WordComparisonData['provider'],
    ...(typeof raw.model === 'string' ? { model: raw.model } : {}),
    generatedAt:
      typeof raw.generatedAt === 'string' ? raw.generatedAt : new Date().toISOString(),
  };
}

/**
 * Resolves the main word node to compare against when a user selects a synonym or antonym node.
 * Returns null for structural graphs (category/root/progress maps) or mismatched node types.
 */
export function resolveWordComparisonTarget(
  node: MindMapNode | null,
  graph: MindMapGraph | null,
  kind: WordComparisonKind
): WordComparisonTarget | null {
  const resolved = resolveLinkedMainNode(node, graph, kind);
  if (!resolved) return null;
  return {
    kind,
    mainNode: resolved.mainNode,
    mainWord: resolved.mainWord,
    targetWord: resolved.targetWord,
  };
}

/**
 * Resolves the main word node for an antonym node in Word Explorer or Custom Vocab graphs.
 */
export function resolveAntonymComparisonTarget(
  node: MindMapNode | null,
  graph: MindMapGraph | null
): WordComparisonTarget | null {
  return resolveWordComparisonTarget(node, graph, 'antonym');
}

/**
 * Builds an instant local 5-dimension comparison using built-in VocabularyWord metadata.
 */
export function buildLocalWordComparison(params: {
  kind: WordComparisonKind;
  mainWordText: string;
  targetWordText: string;
  mainWordObj?: VocabularyWord;
  targetWordObj?: VocabularyWord;
  mainConceptFallback?: string;
  targetNoteFallback?: string;
}): WordComparisonData {
  const {
    kind,
    mainWordText,
    targetWordText,
    mainWordObj,
    targetWordObj,
    mainConceptFallback,
    targetNoteFallback,
  } = params;

  const copy = KIND_COPY[kind];

  const mainDef =
    mainWordObj?.deepMeaning.coreConcept ||
    cleanInsightText(mainConceptFallback) ||
    `Từ chính "${mainWordText}" trong sơ đồ tư duy.`;
  const targetDef =
    targetWordObj?.deepMeaning.coreConcept ||
    cleanInsightText(targetNoteFallback) ||
    `${copy.targetDefPrefix} "${targetWordText}" liên kết với "${mainWordText}".`;

  const mainMindset = mainWordObj
    ? formatWordNativeMindset(mainWordObj)
    : `Người bản xứ dùng "${mainWordText}" theo nghĩa cốt lõi trong ngữ cảnh công việc/giao tiếp tương ứng.`;
  const targetMindset = targetWordObj
    ? formatWordNativeMindset(targetWordObj)
    : `Chưa có dữ liệu tư duy bản xứ cục bộ cho "${targetWordText}".`;

  const mainSpatialTemporal = mainWordObj
    ? formatWordSpatialTemporal(mainWordObj)
    : `Phạm vi không gian và thời gian phụ thuộc trực tiếp vào ngữ cảnh của "${mainWordText}".`;
  const targetSpatialTemporal = targetWordObj
    ? formatWordSpatialTemporal(targetWordObj)
    : `Chưa có dữ liệu không gian & thời gian cục bộ cho "${targetWordText}".`;

  const mainNuance = mainWordObj
    ? formatWordNuanceSummary(mainWordObj)
    : `Sắc thái gắn với ngữ cảnh sử dụng thực tế của "${mainWordText}".`;
  const targetNuance = targetWordObj
    ? formatWordNuanceSummary(targetWordObj)
    : `Chưa có dữ liệu sắc thái cục bộ cho "${targetWordText}".`;

  const mainUsage = mainWordObj
    ? formatWordUsageSummary(mainWordObj)
    : `Thường dùng trong bối cảnh TOEIC/giao tiếp gắn với "${mainWordText}".`;
  const targetUsage = targetWordObj
    ? formatWordUsageSummary(targetWordObj)
    : copy.usageFallback(mainWordText);

  const bothHaveFullData = Boolean(mainWordObj && targetWordObj);
  const formalityDiff =
    mainWordObj && targetWordObj
      ? mainWordObj.deepMeaning.formalityLevel !== targetWordObj.deepMeaning.formalityLevel
        ? `"${mainWordText}" thiên về ${formatFormalityVi(mainWordObj.deepMeaning.formalityLevel)}, còn "${targetWordText}" thiên về ${formatFormalityVi(targetWordObj.deepMeaning.formalityLevel)}.`
        : `Cả hai từ đều ở mức độ ${formatFormalityVi(mainWordObj.deepMeaning.formalityLevel)}.`
      : undefined;

  const connotationDiff =
    kind === 'antonym' &&
    mainWordObj &&
    targetWordObj &&
    mainWordObj.deepMeaning.connotation !== targetWordObj.deepMeaning.connotation
      ? `Hàm ý trái chiều: "${mainWordText}" mang sắc thái ${formatConnotationVi(mainWordObj.deepMeaning.connotation).toLowerCase()}, trong khi "${targetWordText}" mang sắc thái ${formatConnotationVi(targetWordObj.deepMeaning.connotation).toLowerCase()}.`
      : undefined;

  const combinedNuanceDiff = [formalityDiff, connotationDiff].filter(Boolean).join(' ');

  return {
    kind,
    mainWord: mainWordText,
    targetWord: targetWordText,
    keyDifference: bothHaveFullData
      ? `${copy.keyDiffFullPrefix} "${mainWordText}" và ${copy.relationLabel} "${targetWordText}". ${formalityDiff ?? ''}`.trim()
      : `${copy.keyDiffQuickPrefix} "${mainWordText}" và ${copy.relationLabel} "${targetWordText}" dựa trên dữ liệu hiện có.`,
    basicDefinition: {
      main: mainDef,
      target: targetDef,
      ...(bothHaveFullData
        ? { difference: copy.basicDiffFull(mainWordText, targetWordText) }
        : {}),
    },
    nativeMindset: {
      main: mainMindset,
      target: targetMindset,
    },
    spatialTemporal: {
      main: mainSpatialTemporal,
      target: targetSpatialTemporal,
    },
    nuance: {
      main: mainNuance,
      target: targetNuance,
      ...(combinedNuanceDiff ? { difference: combinedNuanceDiff } : {}),
    },
    usageContext: {
      main: mainUsage,
      target: targetUsage,
    },
    provider: bothHaveFullData ? 'vocabulary-data' : 'fallback',
    generatedAt: new Date().toISOString(),
  };
}

function normalizeAxis(
  rawAxis: unknown,
  fallbackAxis: WordComparisonAxis
): WordComparisonAxis {
  if (!rawAxis || typeof rawAxis !== 'object') {
    return fallbackAxis;
  }
  const rec = rawAxis as Record<string, unknown>;
  const main = cleanInsightText(rec.main) || fallbackAxis.main;
  const target =
    cleanInsightText(rec.target ?? rec.synonym ?? rec.antonym) || fallbackAxis.target;
  const difference = cleanInsightText(rec.difference) || fallbackAxis.difference;

  return {
    main,
    target,
    ...(difference ? { difference } : {}),
  };
}

/**
 * Normalizes AI/server comparison JSON into a guaranteed-safe WordComparisonData object.
 */
export function normalizeWordComparisonPayload(
  raw: RawWordComparisonPayload,
  options: {
    kind: WordComparisonKind;
    mainWord: string;
    targetWord: string;
    fallback: WordComparisonData;
    provider: 'gemini' | 'cloudflare' | 'vocabulary-data' | 'fallback';
    model?: string;
  }
): WordComparisonData {
  const { fallback } = options;
  return {
    kind: options.kind,
    mainWord: options.mainWord,
    targetWord: options.targetWord,
    keyDifference: cleanInsightText(raw.keyDifference) || fallback.keyDifference,
    basicDefinition: normalizeAxis(raw.basicDefinition, fallback.basicDefinition),
    nativeMindset: normalizeAxis(raw.nativeMindset, fallback.nativeMindset),
    spatialTemporal: normalizeAxis(raw.spatialTemporal, fallback.spatialTemporal),
    nuance: normalizeAxis(raw.nuance, fallback.nuance),
    usageContext: normalizeAxis(raw.usageContext, fallback.usageContext),
    provider: options.provider,
    ...(options.model ? { model: options.model } : {}),
    generatedAt: new Date().toISOString(),
  };
}

export function getCachedWordComparison(
  kind: WordComparisonKind,
  mainWord: string,
  targetWord: string
): WordComparisonData | null {
  const hit = getCachedMindMapInsight(
    CACHE_STORAGE_KEYS[kind],
    memoryCaches[kind],
    mainWord,
    targetWord,
    isValidStoredComparison
  );
  if (!hit) return null;
  return adaptStoredComparison(hit as unknown as Record<string, unknown>, kind);
}

export function saveCachedWordComparison(data: WordComparisonData): void {
  saveCachedMindMapInsight(
    CACHE_STORAGE_KEYS[data.kind],
    memoryCaches[data.kind],
    data.mainWord,
    data.targetWord,
    data
  );
}
