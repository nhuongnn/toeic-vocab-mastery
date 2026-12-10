import { VocabularyWord } from '@/types/vocabulary';
import { extractMindMapLookupTerms } from './lookup';
import {
  cleanInsightText,
  formatConnotationVi,
  formatFormalityVi,
  formatWordNativeMindset,
  formatWordNuanceSummary,
  formatWordSpatialTemporal,
  formatWordUsageSummary,
} from './nodeInsightShared';
import { MindMapGraph, MindMapNode, NodeType } from './types';

export const MIN_MULTI_COMPARE_WORDS = 2;
export const MAX_MULTI_COMPARE_WORDS = 6;

export interface MultiWordCompareEntry {
  word: string;
  wordId?: string;
  nodeType?: NodeType;
  note?: string;
  wordObj?: VocabularyWord;
}

export interface MultiWordComparisonItem {
  word: string;
  content: string;
}

export interface MultiWordComparisonAxis {
  items: MultiWordComparisonItem[];
  difference?: string;
}

export interface MultiWordComparisonData {
  words: string[];
  keyDifference: string;
  basicDefinition: MultiWordComparisonAxis;
  nativeMindset: MultiWordComparisonAxis;
  spatialTemporal: MultiWordComparisonAxis;
  nuance: MultiWordComparisonAxis;
  usageContext: MultiWordComparisonAxis;
  provider?: 'gemini' | 'cloudflare' | 'vocabulary-data' | 'fallback';
  model?: string;
  generatedAt: string;
}

export interface RawMultiWordComparisonPayload {
  keyDifference?: unknown;
  basicDefinition?: unknown;
  nativeMindset?: unknown;
  spatialTemporal?: unknown;
  nuance?: unknown;
  usageContext?: unknown;
}

const MULTI_CACHE_STORAGE_KEY = 'toeic_mindmap_multi_compare_v1';
const multiMemoryCache = new Map<string, MultiWordComparisonData>();

/**
 * Returns true if the Mind Map node represents a concrete word/phrase
 * that can participate in multi-node comparison (excludes structural group/header nodes).
 */
export function isComparableMindMapNode(node: MindMapNode | null | undefined): boolean {
  if (!node) return false;
  if (node.type === 'category-group' || node.type === 'progress-group') {
    return false;
  }
  if (
    node.type === 'center' &&
    (node.id.startsWith('category:') ||
      node.id.startsWith('root:') ||
      node.id === 'progress:center')
  ) {
    return false;
  }
  return Boolean(extractNodeCompareTerm(node));
}

/**
 * Extracts a clean display/lookup word from a Mind Map node.
 */
export function extractNodeCompareTerm(node: MindMapNode): string {
  const lookupTerms = extractMindMapLookupTerms(node.label, node.type);
  if (lookupTerms.length > 0) {
    return lookupTerms[0];
  }
  return node.label.replace(/\s+/g, ' ').trim();
}

/**
 * Filters, deduplicates (by node id and case-insensitive word term), and caps
 * selected nodes for multi-word comparison.
 */
export function resolveComparableNodesSelection(
  nodes: MindMapNode[],
  maxCount: number = MAX_MULTI_COMPARE_WORDS
): Array<{ node: MindMapNode; word: string }> {
  const seenNodeIds = new Set<string>();
  const seenWords = new Set<string>();
  const resolved: Array<{ node: MindMapNode; word: string }> = [];

  for (const node of nodes) {
    if (!isComparableMindMapNode(node)) continue;
    if (seenNodeIds.has(node.id)) continue;

    const word = extractNodeCompareTerm(node);
    const lowerWord = word.toLowerCase();
    if (!word || seenWords.has(lowerWord)) continue;

    seenNodeIds.add(node.id);
    seenWords.add(lowerWord);
    resolved.push({ node, word });

    if (resolved.length >= maxCount) break;
  }

  return resolved;
}

/**
 * Pure state transition helper for Ctrl+Click multi-node selection on a Mind Map graph.
 */
export function toggleMultiSelectedNodeIds(params: {
  currentIds: string[];
  clickedNodeId: string;
  graph: MindMapGraph | null;
  fallbackActiveId?: string | null;
  maxCount?: number;
}): { nextIds: string[]; limitReached: boolean; ignoredNonComparable: boolean } {
  const {
    currentIds,
    clickedNodeId,
    graph,
    fallbackActiveId,
    maxCount = MAX_MULTI_COMPARE_WORDS,
  } = params;

  if (!graph) {
    return { nextIds: currentIds, limitReached: false, ignoredNonComparable: false };
  }

  const nodeMap = new Map(graph.nodes.map((n) => [n.id, n]));
  const clickedNode = nodeMap.get(clickedNodeId);

  if (!isComparableMindMapNode(clickedNode)) {
    return { nextIds: currentIds, limitReached: false, ignoredNonComparable: true };
  }

  const seedIds =
    currentIds.length > 0
      ? currentIds
      : fallbackActiveId && isComparableMindMapNode(nodeMap.get(fallbackActiveId))
        ? [fallbackActiveId]
        : [];

  const validBaseIds: string[] = [];
  const seenIds = new Set<string>();
  const seenWords = new Set<string>();

  for (const id of seedIds) {
    const node = nodeMap.get(id);
    if (!isComparableMindMapNode(node) || !node) continue;
    const term = extractNodeCompareTerm(node).toLowerCase();
    if (seenIds.has(id) || seenWords.has(term)) continue;
    seenIds.add(id);
    seenWords.add(term);
    validBaseIds.push(id);
  }

  if (seenIds.has(clickedNodeId)) {
    return {
      nextIds: validBaseIds.filter((id) => id !== clickedNodeId),
      limitReached: false,
      ignoredNonComparable: false,
    };
  }

  const clickedTerm = extractNodeCompareTerm(clickedNode!).toLowerCase();
  if (seenWords.has(clickedTerm)) {
    return { nextIds: validBaseIds, limitReached: false, ignoredNonComparable: false };
  }

  if (validBaseIds.length >= maxCount) {
    return { nextIds: validBaseIds, limitReached: true, ignoredNonComparable: false };
  }

  return {
    nextIds: [...validBaseIds, clickedNodeId],
    limitReached: false,
    ignoredNonComparable: false,
  };
}

/**
 * Builds an instant local 5-dimension comparison across 2 or more selected words.
 */
export function buildLocalMultiWordComparison(
  entries: MultiWordCompareEntry[]
): MultiWordComparisonData {
  const cleanedEntries = entries
    .map((entry) => ({
      ...entry,
      word: cleanInsightText(entry.word),
    }))
    .filter((entry) => Boolean(entry.word));

  const words = cleanedEntries.map((e) => e.word);
  const allHaveFullData =
    cleanedEntries.length >= MIN_MULTI_COMPARE_WORDS &&
    cleanedEntries.every((e) => Boolean(e.wordObj));

  const basicItems: MultiWordComparisonItem[] = cleanedEntries.map((e) => ({
    word: e.word,
    content:
      e.wordObj?.deepMeaning.coreConcept ||
      cleanInsightText(e.note) ||
      `Từ "${e.word}" được chọn trên bản đồ tư duy.`,
  }));

  const mindsetItems: MultiWordComparisonItem[] = cleanedEntries.map((e) => ({
    word: e.word,
    content: e.wordObj
      ? formatWordNativeMindset(e.wordObj)
      : `Người bản xứ sử dụng "${e.word}" theo hình ảnh và ngữ cảnh đặc trưng của từ.`,
  }));

  const spatialItems: MultiWordComparisonItem[] = cleanedEntries.map((e) => ({
    word: e.word,
    content: e.wordObj
      ? formatWordSpatialTemporal(e.wordObj)
      : `Phạm vi không gian và chiều thời gian phụ thuộc vào ngữ cảnh cụ thể của "${e.word}".`,
  }));

  const nuanceItems: MultiWordComparisonItem[] = cleanedEntries.map((e) => ({
    word: e.word,
    content: e.wordObj
      ? formatWordNuanceSummary(e.wordObj)
      : `Sắc thái và mức độ trang trọng gắn với cách dùng thực tế của "${e.word}".`,
  }));

  const usageItems: MultiWordComparisonItem[] = cleanedEntries.map((e) => ({
    word: e.word,
    content: e.wordObj
      ? formatWordUsageSummary(e.wordObj)
      : `Thường gặp trong ngữ cảnh giao tiếp hoặc TOEIC liên quan đến "${e.word}".`,
  }));

  const entriesWithData = cleanedEntries.filter((e) => Boolean(e.wordObj));
  let nuanceDifference: string | undefined;
  if (entriesWithData.length >= 2) {
    const formalitySummary = entriesWithData
      .map((e) => `"${e.word}" (${formatFormalityVi(e.wordObj!.deepMeaning.formalityLevel)})`)
      .join(', ');
    const connotations = new Set(
      entriesWithData.map((e) => e.wordObj!.deepMeaning.connotation)
    );
    const connotationNote =
      connotations.size > 1
        ? ` Hàm ý khác nhau: ${entriesWithData
            .map(
              (e) =>
                `"${e.word}" mang sắc thái ${formatConnotationVi(
                  e.wordObj!.deepMeaning.connotation
                ).toLowerCase()}`
            )
            .join('; ')}.`
        : '';
    nuanceDifference = `Mức độ trang trọng: ${formalitySummary}.${connotationNote}`;
  }

  const wordListText = words.map((w) => `"${w}"`).join(', ');
  const keyDifference = allHaveFullData
    ? `Đối chiếu trực tiếp từ dữ liệu từ vựng chuyên sâu giữa ${words.length} từ (${wordListText}) về nghĩa cốt lõi, tư duy bản xứ và ngữ cảnh sử dụng.`
    : `So sánh nhanh giữa ${words.length} từ (${wordListText}) dựa trên dữ liệu từ vựng hiện có; nhấn làm mới để AI phân tích đối chiếu chuyên sâu hơn.`;

  const basicDifference = allHaveFullData
    ? `Các từ ${wordListText} có trọng tâm ý nghĩa riêng biệt dù có thể liên kết trong cùng mạng ngữ nghĩa.`
    : undefined;

  return {
    words,
    keyDifference,
    basicDefinition: {
      items: basicItems,
      ...(basicDifference ? { difference: basicDifference } : {}),
    },
    nativeMindset: { items: mindsetItems },
    spatialTemporal: { items: spatialItems },
    nuance: {
      items: nuanceItems,
      ...(nuanceDifference ? { difference: nuanceDifference } : {}),
    },
    usageContext: { items: usageItems },
    provider: allHaveFullData ? 'vocabulary-data' : 'fallback',
    generatedAt: new Date().toISOString(),
  };
}

function extractAxisContentMap(
  rawAxis: unknown
): { map: Map<string, string>; difference: string } {
  const map = new Map<string, string>();
  if (!rawAxis || typeof rawAxis !== 'object') {
    return { map, difference: '' };
  }

  const rec = rawAxis as Record<string, unknown>;
  const difference = cleanInsightText(rec.difference);

  const registerPair = (rawWord: unknown, rawContent: unknown) => {
    const wordKey = cleanInsightText(rawWord).toLowerCase();
    const content = cleanInsightText(rawContent);
    if (wordKey && content) {
      map.set(wordKey, content);
    }
  };

  if (Array.isArray(rec.items)) {
    for (const item of rec.items) {
      if (item && typeof item === 'object') {
        const entry = item as Record<string, unknown>;
        registerPair(entry.word, entry.content ?? entry.text ?? entry.analysis);
      }
    }
  } else if (rec.items && typeof rec.items === 'object') {
    for (const [k, v] of Object.entries(rec.items as Record<string, unknown>)) {
      registerPair(k, v);
    }
  }

  for (const dictKey of ['byWord', 'words']) {
    const dict = rec[dictKey];
    if (dict && typeof dict === 'object' && !Array.isArray(dict)) {
      for (const [k, v] of Object.entries(dict as Record<string, unknown>)) {
        registerPair(k, v);
      }
    }
  }

  return { map, difference };
}

function normalizeMultiAxis(
  rawAxis: unknown,
  words: string[],
  fallbackAxis: MultiWordComparisonAxis
): MultiWordComparisonAxis {
  const { map, difference } = extractAxisContentMap(rawAxis);
  const fallbackByLower = new Map(
    fallbackAxis.items.map((item) => [item.word.trim().toLowerCase(), item.content])
  );

  const items: MultiWordComparisonItem[] = words.map((word) => {
    const key = word.trim().toLowerCase();
    const content = map.get(key) || fallbackByLower.get(key) || '';
    return { word, content };
  });

  const finalDiff = difference || fallbackAxis.difference;
  return {
    items,
    ...(finalDiff ? { difference: finalDiff } : {}),
  };
}

/**
 * Normalizes AI/server multi-word comparison JSON into a guaranteed-safe MultiWordComparisonData object.
 */
export function normalizeMultiWordComparisonPayload(
  raw: RawMultiWordComparisonPayload,
  options: {
    words: string[];
    fallback: MultiWordComparisonData;
    provider: 'gemini' | 'cloudflare' | 'vocabulary-data' | 'fallback';
    model?: string;
  }
): MultiWordComparisonData {
  const { words, fallback } = options;
  return {
    words,
    keyDifference: cleanInsightText(raw.keyDifference) || fallback.keyDifference,
    basicDefinition: normalizeMultiAxis(raw.basicDefinition, words, fallback.basicDefinition),
    nativeMindset: normalizeMultiAxis(raw.nativeMindset, words, fallback.nativeMindset),
    spatialTemporal: normalizeMultiAxis(raw.spatialTemporal, words, fallback.spatialTemporal),
    nuance: normalizeMultiAxis(raw.nuance, words, fallback.nuance),
    usageContext: normalizeMultiAxis(raw.usageContext, words, fallback.usageContext),
    provider: options.provider,
    ...(options.model ? { model: options.model } : {}),
    generatedAt: new Date().toISOString(),
  };
}

function isValidAxis(value: unknown): boolean {
  if (!value || typeof value !== 'object') return false;
  const rec = value as Record<string, unknown>;
  return (
    Array.isArray(rec.items) &&
    rec.items.length >= MIN_MULTI_COMPARE_WORDS &&
    rec.items.every(
      (item) =>
        item &&
        typeof item === 'object' &&
        typeof (item as Record<string, unknown>).word === 'string' &&
        typeof (item as Record<string, unknown>).content === 'string'
    )
  );
}

function isValidStoredMultiComparison(value: unknown): value is MultiWordComparisonData {
  if (!value || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  return Boolean(
    Array.isArray(v.words) &&
      v.words.length >= MIN_MULTI_COMPARE_WORDS &&
      isValidAxis(v.basicDefinition) &&
      isValidAxis(v.nativeMindset) &&
      isValidAxis(v.spatialTemporal) &&
      isValidAxis(v.nuance) &&
      isValidAxis(v.usageContext)
  );
}

export function getMultiCompareCacheKey(words: string[]): string {
  return words
    .map((w) => w.trim().toLowerCase())
    .filter(Boolean)
    .sort()
    .join('::');
}

function reorderAxisToWords(
  axis: MultiWordComparisonAxis,
  words: string[]
): MultiWordComparisonAxis {
  const byLower = new Map(
    axis.items.map((item) => [item.word.trim().toLowerCase(), item.content])
  );
  return {
    items: words.map((w) => ({
      word: w,
      content: byLower.get(w.trim().toLowerCase()) ?? '',
    })),
    ...(axis.difference ? { difference: axis.difference } : {}),
  };
}

function reorderComparisonToWords(
  data: MultiWordComparisonData,
  words: string[]
): MultiWordComparisonData {
  return {
    ...data,
    words,
    basicDefinition: reorderAxisToWords(data.basicDefinition, words),
    nativeMindset: reorderAxisToWords(data.nativeMindset, words),
    spatialTemporal: reorderAxisToWords(data.spatialTemporal, words),
    nuance: reorderAxisToWords(data.nuance, words),
    usageContext: reorderAxisToWords(data.usageContext, words),
  };
}

export function getCachedMultiWordComparison(
  words: string[]
): MultiWordComparisonData | null {
  if (words.length < MIN_MULTI_COMPARE_WORDS) return null;
  const key = getMultiCompareCacheKey(words);
  const inMem = multiMemoryCache.get(key);
  if (inMem) {
    return reorderComparisonToWords(inMem, words);
  }

  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(MULTI_CACHE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const hit = parsed[key];
    if (isValidStoredMultiComparison(hit)) {
      multiMemoryCache.set(key, hit);
      return reorderComparisonToWords(hit, words);
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

export function saveCachedMultiWordComparison(data: MultiWordComparisonData): void {
  if (data.words.length < MIN_MULTI_COMPARE_WORDS) return;
  const key = getMultiCompareCacheKey(data.words);
  multiMemoryCache.set(key, data);

  if (typeof window === 'undefined') return;
  try {
    const raw = localStorage.getItem(MULTI_CACHE_STORAGE_KEY);
    const parsed: Record<string, MultiWordComparisonData> = raw ? JSON.parse(raw) : {};
    parsed[key] = data;

    const entries = Object.entries(parsed);
    if (entries.length > 50) {
      entries.sort((a, b) =>
        (b[1]?.generatedAt || '').localeCompare(a[1]?.generatedAt || '')
      );
      localStorage.setItem(
        MULTI_CACHE_STORAGE_KEY,
        JSON.stringify(Object.fromEntries(entries.slice(0, 50)))
      );
      return;
    }

    localStorage.setItem(MULTI_CACHE_STORAGE_KEY, JSON.stringify(parsed));
  } catch {
    // ignore storage quota errors
  }
}
