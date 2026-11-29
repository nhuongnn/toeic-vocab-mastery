import { VocabularyWord } from '@/types/vocabulary';
import {
  cleanInsightText,
  formatWordNativeMindset,
  formatWordNuanceSummary,
  formatWordSpatialTemporal,
  formatWordUsageSummary,
  getCachedMindMapInsight,
  resolveLinkedMainNode,
  saveCachedMindMapInsight,
} from './nodeInsightShared';
import { MindMapGraph, MindMapNode } from './types';

export interface RelatedWordAnalysisData {
  mainWord: string;
  relatedWord: string;
  relationshipToMain: string;
  basicDefinition: string;
  nativeMindset: string;
  nuance: string;
  spatialTemporal: string;
  usageContext: string;
  provider?: 'gemini' | 'cloudflare' | 'vocabulary-data' | 'fallback';
  model?: string;
  generatedAt: string;
}

export interface RelatedWordTarget {
  mainNode: MindMapNode;
  mainWord: string;
  relatedWord: string;
}

export interface RawRelatedWordPayload {
  relationshipToMain?: unknown;
  basicDefinition?: unknown;
  nativeMindset?: unknown;
  nuance?: unknown;
  spatialTemporal?: unknown;
  usageContext?: unknown;
}

const CACHE_STORAGE_KEY = 'toeic_mindmap_related_analysis_v1';
const memoryRelatedCache = new Map<string, RelatedWordAnalysisData>();

function isValidRelatedAnalysis(value: unknown): value is RelatedWordAnalysisData {
  if (!value || typeof value !== 'object') return false;
  const v = value as Partial<RelatedWordAnalysisData>;
  return Boolean(
    v.relationshipToMain &&
      v.basicDefinition &&
      v.nativeMindset &&
      v.nuance &&
      v.spatialTemporal &&
      v.usageContext
  );
}

/**
 * Resolves the connected main word node when a user selects a related-word node.
 * Returns null for category-map nodes (where 'related' is only used for styling) or non-related nodes.
 */
export function resolveRelatedWordTarget(
  node: MindMapNode | null,
  graph: MindMapGraph | null
): RelatedWordTarget | null {
  const resolved = resolveLinkedMainNode(node, graph, 'related');
  if (!resolved) return null;
  return {
    mainNode: resolved.mainNode,
    mainWord: resolved.mainWord,
    relatedWord: resolved.targetWord,
  };
}

/**
 * Builds an instant local analysis for a related word using built-in VocabularyWord metadata when available.
 */
export function buildLocalRelatedWordAnalysis(params: {
  mainWordText: string;
  relatedWordText: string;
  mainWordObj?: VocabularyWord;
  relatedWordObj?: VocabularyWord;
  mainConceptFallback?: string;
  relatedNoteFallback?: string;
}): RelatedWordAnalysisData {
  const {
    mainWordText,
    relatedWordText,
    mainWordObj,
    relatedWordObj,
    mainConceptFallback,
    relatedNoteFallback,
  } = params;

  const mainConceptHint =
    mainWordObj?.deepMeaning.coreConcept || cleanInsightText(mainConceptFallback);
  const relNote = cleanInsightText(relatedNoteFallback);

  const relationshipToMain = relatedWordObj
    ? `"${relatedWordText}" (${relatedWordObj.partOfSpeech.join('/')}) xuất hiện trong cùng trường nghĩa/bối cảnh với "${mainWordText}"${mainConceptHint ? ` (${mainConceptHint})` : ''}, đóng vai trò bổ trợ hoặc đồng hành trong tình huống giao tiếp thực tế.`
    : `"${relatedWordText}" là từ liên quan cùng chủ đề hoặc quy trình công việc với từ chính "${mainWordText}"${relNote ? ` (${relNote})` : ''}.`;

  const basicDefinition =
    relatedWordObj?.deepMeaning.coreConcept ||
    relNote ||
    `Khái niệm liên quan đến "${relatedWordText}" trong chủ đề của "${mainWordText}".`;

  const nativeMindset = relatedWordObj
    ? formatWordNativeMindset(relatedWordObj)
    : `Người bản xứ liên kết "${relatedWordText}" với bức tranh ngữ cảnh xung quanh "${mainWordText}".`;

  const nuance = relatedWordObj
    ? formatWordNuanceSummary(relatedWordObj)
    : `Sắc thái của "${relatedWordText}" phụ thuộc vào bối cảnh công việc/giao tiếp gắn với "${mainWordText}".`;

  const spatialTemporal = relatedWordObj
    ? formatWordSpatialTemporal(relatedWordObj)
    : `Không gian và thời gian sử dụng của "${relatedWordText}" gắn liền với chuỗi sự việc liên quan tới "${mainWordText}".`;

  const usageContext = relatedWordObj
    ? formatWordUsageSummary(relatedWordObj)
    : `Thường xuất hiện cùng "${mainWordText}" trong hội thoại, email hoặc tài liệu TOEIC cùng chủ đề.`;

  return {
    mainWord: mainWordText,
    relatedWord: relatedWordText,
    relationshipToMain,
    basicDefinition,
    nativeMindset,
    nuance,
    spatialTemporal,
    usageContext,
    provider: relatedWordObj ? 'vocabulary-data' : 'fallback',
    generatedAt: new Date().toISOString(),
  };
}

/**
 * Normalizes AI/server related-word JSON into a guaranteed-safe RelatedWordAnalysisData object.
 */
export function normalizeRelatedWordPayload(
  raw: RawRelatedWordPayload,
  options: {
    mainWord: string;
    relatedWord: string;
    fallback: RelatedWordAnalysisData;
    provider: 'gemini' | 'cloudflare' | 'vocabulary-data' | 'fallback';
    model?: string;
  }
): RelatedWordAnalysisData {
  const { fallback } = options;
  return {
    mainWord: options.mainWord,
    relatedWord: options.relatedWord,
    relationshipToMain:
      cleanInsightText(raw.relationshipToMain) || fallback.relationshipToMain,
    basicDefinition:
      cleanInsightText(raw.basicDefinition) || fallback.basicDefinition,
    nativeMindset: cleanInsightText(raw.nativeMindset) || fallback.nativeMindset,
    nuance: cleanInsightText(raw.nuance) || fallback.nuance,
    spatialTemporal:
      cleanInsightText(raw.spatialTemporal) || fallback.spatialTemporal,
    usageContext: cleanInsightText(raw.usageContext) || fallback.usageContext,
    provider: options.provider,
    ...(options.model ? { model: options.model } : {}),
    generatedAt: new Date().toISOString(),
  };
}

export function getCachedRelatedWordAnalysis(
  mainWord: string,
  relatedWord: string
): RelatedWordAnalysisData | null {
  return getCachedMindMapInsight(
    CACHE_STORAGE_KEY,
    memoryRelatedCache,
    mainWord,
    relatedWord,
    isValidRelatedAnalysis
  );
}

export function saveCachedRelatedWordAnalysis(data: RelatedWordAnalysisData): void {
  saveCachedMindMapInsight(
    CACHE_STORAGE_KEY,
    memoryRelatedCache,
    data.mainWord,
    data.relatedWord,
    data
  );
}
