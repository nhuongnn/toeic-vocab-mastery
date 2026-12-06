import { VocabularyWord } from '@/types/vocabulary';
import { extractMindMapLookupTerms } from './lookup';
import { MindMapGraph, MindMapNode, NodeType } from './types';

export interface LinkedMainNodeTarget {
  mainNode: MindMapNode;
  mainWord: string;
  targetWord: string;
}

export function cleanInsightText(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/\s+/g, ' ').trim();
}

export function formatFormalityVi(level: VocabularyWord['deepMeaning']['formalityLevel']): string {
  switch (level) {
    case 'formal':
      return 'Trang trọng (Formal)';
    case 'informal':
      return 'Thân mật / Đời thường (Informal)';
    default:
      return 'Trung tính (Neutral)';
  }
}

export function formatConnotationVi(connotation: VocabularyWord['deepMeaning']['connotation']): string {
  switch (connotation) {
    case 'positive':
      return 'Tích cực';
    case 'negative':
      return 'Tiêu cực';
    default:
      return 'Trung tính';
  }
}

export function formatWordNuanceSummary(word: VocabularyWord): string {
  return [
    word.deepMeaning.emotionalTone,
    `Mức độ: ${formatFormalityVi(word.deepMeaning.formalityLevel)}`,
    `Hàm ý: ${formatConnotationVi(word.deepMeaning.connotation)}`,
  ]
    .filter(Boolean)
    .join(' • ');
}

export function formatWordUsageSummary(word: VocabularyWord): string {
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

export function formatWordSpatialTemporal(word: VocabularyWord): string {
  const parts: string[] = [];
  if (word.deepMeaning.spatialContext) {
    parts.push(`Không gian: ${word.deepMeaning.spatialContext}`);
  }
  if (word.deepMeaning.temporalContext) {
    parts.push(`Thời gian: ${word.deepMeaning.temporalContext}`);
  }
  return parts.join(' ');
}

export function formatWordNativeMindset(word: VocabularyWord): string {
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
 * Resolves the connected main word node for a lexical branch node ('synonym', 'antonym', or 'related')
 * in Word Explorer or Custom Vocab Mind Map graphs.
 */
export function resolveLinkedMainNode(
  node: MindMapNode | null,
  graph: MindMapGraph | null,
  expectedType: Extract<NodeType, 'synonym' | 'antonym' | 'related'>
): LinkedMainNodeTarget | null {
  if (!node || !graph || node.type !== expectedType) return null;

  const isWordGraph =
    graph.centerNodeId.startsWith('word:') || graph.centerNodeId.startsWith('custom:');
  if (!isWordGraph) return null;

  const matchingEdges = graph.edges.filter(
    (e) => e.type === expectedType && (e.source === node.id || e.target === node.id)
  );
  if (matchingEdges.length === 0) return null;

  const centerEdge = matchingEdges.find(
    (e) => e.source === graph.centerNodeId || e.target === graph.centerNodeId
  );
  const chosenEdge = centerEdge ?? matchingEdges[0];
  const partnerNodeId =
    chosenEdge.source === node.id ? chosenEdge.target : chosenEdge.source;
  const mainNode = graph.nodes.find((n) => n.id === partnerNodeId);
  if (!mainNode || mainNode.id === node.id) return null;

  const mainWord =
    extractMindMapLookupTerms(mainNode.label, mainNode.type)[0] || mainNode.label.trim();
  const targetWord =
    extractMindMapLookupTerms(node.label, node.type)[0] || node.label.trim();

  if (!mainWord || !targetWord || mainWord.toLowerCase() === targetWord.toLowerCase()) {
    return null;
  }

  return {
    mainNode,
    mainWord,
    targetWord,
  };
}

export function getInsightCacheKey(mainWord: string, targetWord: string): string {
  return `${mainWord.trim().toLowerCase()}::${targetWord.trim().toLowerCase()}`;
}

export function getCachedMindMapInsight<T>(
  storageKey: string,
  memoryCache: Map<string, T>,
  mainWord: string,
  targetWord: string,
  validator: (value: unknown) => value is T
): T | null {
  const key = getInsightCacheKey(mainWord, targetWord);
  const inMem = memoryCache.get(key);
  if (inMem) return inMem;

  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const hit = parsed[key];
    if (validator(hit)) {
      memoryCache.set(key, hit);
      return hit;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

export function saveCachedMindMapInsight<T extends { generatedAt?: string }>(
  storageKey: string,
  memoryCache: Map<string, T>,
  mainWord: string,
  targetWord: string,
  data: T,
  maxEntries = 80
): void {
  const key = getInsightCacheKey(mainWord, targetWord);
  memoryCache.set(key, data);

  if (typeof window === 'undefined') return;
  try {
    const raw = localStorage.getItem(storageKey);
    const parsed: Record<string, T> = raw ? JSON.parse(raw) : {};
    parsed[key] = data;

    const entries = Object.entries(parsed);
    if (entries.length > maxEntries) {
      entries.sort((a, b) =>
        (b[1]?.generatedAt || '').localeCompare(a[1]?.generatedAt || '')
      );
      const trimmed = Object.fromEntries(entries.slice(0, maxEntries));
      localStorage.setItem(storageKey, JSON.stringify(trimmed));
      return;
    }

    localStorage.setItem(storageKey, JSON.stringify(parsed));
  } catch {
    // ignore storage quota errors
  }
}
