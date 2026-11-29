import { VocabularyWord } from '@/types/vocabulary';
import {
  cleanInsightText,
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

export interface RawSynonymComparisonPayload {
  keyDifference?: unknown;
  basicDefinition?: unknown;
  nativeMindset?: unknown;
  spatialTemporal?: unknown;
  nuance?: unknown;
  usageContext?: unknown;
}

const CACHE_STORAGE_KEY = 'toeic_mindmap_synonym_compare_v1';
const memoryComparisonCache = new Map<string, SynonymComparisonData>();

function isValidSynonymComparison(value: unknown): value is SynonymComparisonData {
  if (!value || typeof value !== 'object') return false;
  const v = value as Partial<SynonymComparisonData>;
  return Boolean(v.basicDefinition && v.nativeMindset && v.spatialTemporal && v.nuance && v.usageContext);
}

/**
 * Resolves the main word node to compare against when a user selects a synonym node.
 * Returns null for non-synonym nodes or structural graphs (category/root/progress maps).
 */
export function resolveSynonymComparisonTarget(
  node: MindMapNode | null,
  graph: MindMapGraph | null
): SynonymComparisonTarget | null {
  const resolved = resolveLinkedMainNode(node, graph, 'synonym');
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
  const {
    mainWordText,
    synonymWordText,
    mainWordObj,
    synonymWordObj,
    mainConceptFallback,
    synonymNoteFallback,
  } = params;

  const mainDef =
    mainWordObj?.deepMeaning.coreConcept ||
    cleanInsightText(mainConceptFallback) ||
    `Từ chính "${mainWordText}" trong sơ đồ tư duy.`;
  const synDef =
    synonymWordObj?.deepMeaning.coreConcept ||
    cleanInsightText(synonymNoteFallback) ||
    `Từ đồng nghĩa "${synonymWordText}" liên kết với "${mainWordText}".`;

  const mainMindset = mainWordObj
    ? formatWordNativeMindset(mainWordObj)
    : `Người bản xứ dùng "${mainWordText}" theo nghĩa cốt lõi trong ngữ cảnh công việc/giao tiếp tương ứng.`;
  const synMindset = synonymWordObj
    ? formatWordNativeMindset(synonymWordObj)
    : `Chưa có dữ liệu tư duy bản xứ cục bộ cho "${synonymWordText}".`;

  const mainSpatialTemporal = mainWordObj
    ? formatWordSpatialTemporal(mainWordObj)
    : `Phạm vi không gian và thời gian phụ thuộc trực tiếp vào ngữ cảnh của "${mainWordText}".`;
  const synSpatialTemporal = synonymWordObj
    ? formatWordSpatialTemporal(synonymWordObj)
    : `Chưa có dữ liệu không gian & thời gian cục bộ cho "${synonymWordText}".`;

  const mainNuance = mainWordObj
    ? formatWordNuanceSummary(mainWordObj)
    : `Sắc thái gắn với ngữ cảnh sử dụng thực tế của "${mainWordText}".`;
  const synNuance = synonymWordObj
    ? formatWordNuanceSummary(synonymWordObj)
    : `Chưa có dữ liệu sắc thái cục bộ cho "${synonymWordText}".`;

  const mainUsage = mainWordObj
    ? formatWordUsageSummary(mainWordObj)
    : `Thường dùng trong bối cảnh TOEIC/giao tiếp gắn với "${mainWordText}".`;
  const synUsage = synonymWordObj
    ? formatWordUsageSummary(synonymWordObj)
    : `Có thể thay thế "${mainWordText}" trong một số ngữ cảnh tương đồng; cần lưu ý collocation đi kèm.`;

  const bothHaveFullData = Boolean(mainWordObj && synonymWordObj);
  const formalityDiff =
    mainWordObj && synonymWordObj
      ? mainWordObj.deepMeaning.formalityLevel !== synonymWordObj.deepMeaning.formalityLevel
        ? `"${mainWordText}" thiên về ${formatFormalityVi(mainWordObj.deepMeaning.formalityLevel)}, còn "${synonymWordText}" thiên về ${formatFormalityVi(synonymWordObj.deepMeaning.formalityLevel)}.`
        : `Cả hai từ đều ở mức độ ${formatFormalityVi(mainWordObj.deepMeaning.formalityLevel)}.`
      : undefined;

  return {
    mainWord: mainWordText,
    synonymWord: synonymWordText,
    keyDifference: bothHaveFullData
      ? `Đối chiếu trực tiếp từ dữ liệu từ vựng chuyên sâu giữa "${mainWordText}" và "${synonymWordText}". ${formalityDiff ?? ''}`.trim()
      : `So sánh nhanh giữa từ chính "${mainWordText}" và từ đồng nghĩa "${synonymWordText}" dựa trên dữ liệu hiện có.`,
    basicDefinition: {
      main: mainDef,
      synonym: synDef,
      ...(bothHaveFullData
        ? {
            difference: `"${mainWordText}" và "${synonymWordText}" chia sẻ trường nghĩa tương đồng nhưng khác nhau về trọng tâm diễn đạt.`,
          }
        : {}),
    },
    nativeMindset: {
      main: mainMindset,
      synonym: synMindset,
    },
    spatialTemporal: {
      main: mainSpatialTemporal,
      synonym: synSpatialTemporal,
    },
    nuance: {
      main: mainNuance,
      synonym: synNuance,
      ...(formalityDiff ? { difference: formalityDiff } : {}),
    },
    usageContext: {
      main: mainUsage,
      synonym: synUsage,
    },
    provider: bothHaveFullData ? 'vocabulary-data' : 'fallback',
    generatedAt: new Date().toISOString(),
  };
}

function normalizeAxis(
  rawAxis: unknown,
  fallbackAxis: SynonymComparisonAxis
): SynonymComparisonAxis {
  if (!rawAxis || typeof rawAxis !== 'object') {
    return fallbackAxis;
  }
  const rec = rawAxis as Record<string, unknown>;
  const main = cleanInsightText(rec.main) || fallbackAxis.main;
  const synonym = cleanInsightText(rec.synonym) || fallbackAxis.synonym;
  const difference = cleanInsightText(rec.difference) || fallbackAxis.difference;

  return {
    main,
    synonym,
    ...(difference ? { difference } : {}),
  };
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
  const { fallback } = options;
  return {
    mainWord: options.mainWord,
    synonymWord: options.synonymWord,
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

export function getCachedSynonymComparison(
  mainWord: string,
  synonymWord: string
): SynonymComparisonData | null {
  return getCachedMindMapInsight(
    CACHE_STORAGE_KEY,
    memoryComparisonCache,
    mainWord,
    synonymWord,
    isValidSynonymComparison
  );
}

export function saveCachedSynonymComparison(data: SynonymComparisonData): void {
  saveCachedMindMapInsight(
    CACHE_STORAGE_KEY,
    memoryComparisonCache,
    data.mainWord,
    data.synonymWord,
    data
  );
}
