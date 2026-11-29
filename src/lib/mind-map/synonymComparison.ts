import { VocabularyWord } from '@/types/vocabulary';
import { extractMindMapLookupTerms } from './lookup';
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
const MAX_CACHED_COMPARISONS = 80;
const memoryComparisonCache = new Map<string, SynonymComparisonData>();

function cleanText(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/\s+/g, ' ').trim();
}

function getComparisonCacheKey(mainWord: string, synonymWord: string): string {
  return `${mainWord.trim().toLowerCase()}::${synonymWord.trim().toLowerCase()}`;
}

function formatFormalityVi(level: VocabularyWord['deepMeaning']['formalityLevel']): string {
  switch (level) {
    case 'formal':
      return 'Trang trọng (Formal)';
    case 'informal':
      return 'Thân mật / Đời thường (Informal)';
    default:
      return 'Trung tính (Neutral)';
  }
}

function formatConnotationVi(connotation: VocabularyWord['deepMeaning']['connotation']): string {
  switch (connotation) {
    case 'positive':
      return 'Tích cực';
    case 'negative':
      return 'Tiêu cực';
    default:
      return 'Trung tính';
  }
}

function formatWordNuanceSummary(word: VocabularyWord): string {
  const parts = [
    word.deepMeaning.emotionalTone,
    `Mức độ: ${formatFormalityVi(word.deepMeaning.formalityLevel)}`,
    `Hàm ý: ${formatConnotationVi(word.deepMeaning.connotation)}`,
  ].filter(Boolean);
  return parts.join(' • ');
}

function formatWordUsageSummary(word: VocabularyWord): string {
  const parts: string[] = [];
  if (word.nativeMindset.whenToUse) {
    parts.push(`Khi nên dùng: ${word.nativeMindset.whenToUse}`);
  }
  if (word.nativeMindset.whenNotToUse) {
    parts.push(`Tránh dùng khi: ${word.nativeMindset.whenNotToUse}`);
  }
  if (word.examples?.collocations?.length > 0) {
    parts.push(`Collocations: ${word.examples.collocations.slice(0, 3).join(', ')}`);
  }
  return parts.join(' ');
}

function formatWordSpatialTemporal(word: VocabularyWord): string {
  const parts: string[] = [];
  if (word.deepMeaning.spatialContext) {
    parts.push(`Không gian: ${word.deepMeaning.spatialContext}`);
  }
  if (word.deepMeaning.temporalContext) {
    parts.push(`Thời gian: ${word.deepMeaning.temporalContext}`);
  }
  return parts.join(' ');
}

function formatWordNativeMindset(word: VocabularyWord): string {
  const parts: string[] = [];
  if (word.nativeMindset.howNativesThink) {
    parts.push(word.nativeMindset.howNativesThink);
  }
  if (word.nativeMindset.mentalImage) {
    parts.push(`Hình ảnh liên tưởng: ${word.nativeMindset.mentalImage}`);
  }
  return parts.join(' ');
}

/**
 * Resolves the main word node to compare against when a user selects a synonym node.
 * Returns null for non-synonym nodes or structural graphs (category/root/progress maps).
 */
export function resolveSynonymComparisonTarget(
  node: MindMapNode | null,
  graph: MindMapGraph | null
): SynonymComparisonTarget | null {
  if (!node || !graph || node.type !== 'synonym') return null;

  const isWordGraph =
    graph.centerNodeId.startsWith('word:') || graph.centerNodeId.startsWith('custom:');
  if (!isWordGraph) return null;

  const synonymEdges = graph.edges.filter(
    (e) => e.type === 'synonym' && (e.source === node.id || e.target === node.id)
  );
  if (synonymEdges.length === 0) return null;

  const centerEdge = synonymEdges.find(
    (e) => e.source === graph.centerNodeId || e.target === graph.centerNodeId
  );
  const chosenEdge = centerEdge ?? synonymEdges[0];
  const partnerNodeId =
    chosenEdge.source === node.id ? chosenEdge.target : chosenEdge.source;
  const mainNode = graph.nodes.find((n) => n.id === partnerNodeId);
  if (!mainNode || mainNode.id === node.id) return null;

  const mainWord =
    extractMindMapLookupTerms(mainNode.label, mainNode.type)[0] || mainNode.label.trim();
  const synonymWord =
    extractMindMapLookupTerms(node.label, node.type)[0] || node.label.trim();

  if (!mainWord || !synonymWord || mainWord.toLowerCase() === synonymWord.toLowerCase()) {
    return null;
  }

  return {
    mainNode,
    mainWord,
    synonymWord,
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
    cleanText(mainConceptFallback) ||
    `Từ chính "${mainWordText}" trong sơ đồ tư duy.`;
  const synDef =
    synonymWordObj?.deepMeaning.coreConcept ||
    cleanText(synonymNoteFallback) ||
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
  const main = cleanText(rec.main) || fallbackAxis.main;
  const synonym = cleanText(rec.synonym) || fallbackAxis.synonym;
  const difference = cleanText(rec.difference) || fallbackAxis.difference;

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
    keyDifference: cleanText(raw.keyDifference) || fallback.keyDifference,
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
  const key = getComparisonCacheKey(mainWord, synonymWord);
  const inMem = memoryComparisonCache.get(key);
  if (inMem) return inMem;

  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(CACHE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, SynonymComparisonData>;
    const hit = parsed[key];
    if (hit && hit.basicDefinition && hit.nativeMindset) {
      memoryComparisonCache.set(key, hit);
      return hit;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

export function saveCachedSynonymComparison(data: SynonymComparisonData): void {
  const key = getComparisonCacheKey(data.mainWord, data.synonymWord);
  memoryComparisonCache.set(key, data);

  if (typeof window === 'undefined') return;
  try {
    const raw = localStorage.getItem(CACHE_STORAGE_KEY);
    const parsed: Record<string, SynonymComparisonData> = raw ? JSON.parse(raw) : {};
    parsed[key] = data;

    const entries = Object.entries(parsed);
    if (entries.length > MAX_CACHED_COMPARISONS) {
      entries.sort((a, b) =>
        (b[1]?.generatedAt || '').localeCompare(a[1]?.generatedAt || '')
      );
      const trimmed = Object.fromEntries(entries.slice(0, MAX_CACHED_COMPARISONS));
      localStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify(trimmed));
      return;
    }

    localStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify(parsed));
  } catch {
    // ignore storage quota errors
  }
}
