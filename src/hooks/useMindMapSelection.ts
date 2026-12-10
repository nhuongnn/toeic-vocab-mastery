'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { MindMapGraph, MindMapNode } from '@/lib/mind-map/types';
import {
  MAX_MULTI_COMPARE_WORDS,
  MIN_MULTI_COMPARE_WORDS,
  resolveComparableNodesSelection,
  toggleMultiSelectedNodeIds,
} from '@/lib/mind-map/multiWordComparison';

export interface SelectedCompareNodeItem {
  node: MindMapNode;
  word: string;
}

export function useMindMapSelection(graph: MindMapGraph | null) {
  const [selectedNodeId, setSelectedNodeId] = useState<string | null | undefined>(undefined);
  const [multiSelectedNodeIds, setMultiSelectedNodeIds] = useState<string[]>([]);
  const [selectionNotice, setSelectionNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!selectionNotice) return;
    const timer = setTimeout(() => setSelectionNotice(null), 3200);
    return () => clearTimeout(timer);
  }, [selectionNotice]);

  const activeSelectedNodeId = useMemo(() => {
    if (multiSelectedNodeIds.length > 0) {
      return multiSelectedNodeIds[multiSelectedNodeIds.length - 1];
    }
    return selectedNodeId === undefined ? (graph?.centerNodeId ?? null) : selectedNodeId;
  }, [multiSelectedNodeIds, selectedNodeId, graph?.centerNodeId]);

  const multiSelectedEntries: SelectedCompareNodeItem[] = useMemo(() => {
    if (!graph || multiSelectedNodeIds.length === 0) return [];
    const nodeMap = new Map(graph.nodes.map((n) => [n.id, n]));
    const nodes = multiSelectedNodeIds
      .map((id) => nodeMap.get(id))
      .filter((n): n is MindMapNode => Boolean(n));
    return resolveComparableNodesSelection(nodes, MAX_MULTI_COMPARE_WORDS);
  }, [graph, multiSelectedNodeIds]);

  const isMultiComparing = multiSelectedEntries.length >= MIN_MULTI_COMPARE_WORDS;

  const canvasSelectedNodeIds = useMemo(() => {
    if (multiSelectedEntries.length > 0) {
      return multiSelectedEntries.map((entry) => entry.node.id);
    }
    return activeSelectedNodeId ? [activeSelectedNodeId] : [];
  }, [multiSelectedEntries, activeSelectedNodeId]);

  const handleSelectNode = useCallback(
    (nodeId: string | null, options?: { multiToggle?: boolean }) => {
      if (!options?.multiToggle) {
        setMultiSelectedNodeIds([]);
        setSelectionNotice(null);
        setSelectedNodeId(nodeId);
        return;
      }

      if (!nodeId) return;

      const result = toggleMultiSelectedNodeIds({
        currentIds: multiSelectedNodeIds,
        clickedNodeId: nodeId,
        graph,
        fallbackActiveId: activeSelectedNodeId,
        maxCount: MAX_MULTI_COMPARE_WORDS,
      });

      if (result.ignoredNonComparable) {
        setSelectionNotice('Chỉ có thể chọn các node từ vựng để so sánh.');
        return;
      }

      if (result.limitReached) {
        setSelectionNotice(
          `Tối đa chọn ${MAX_MULTI_COMPARE_WORDS} từ để so sánh cùng lúc.`
        );
        return;
      }

      setSelectionNotice(null);
      setMultiSelectedNodeIds(result.nextIds);
      if (result.nextIds.length === 0) {
        setSelectedNodeId(null);
      } else if (result.nextIds.length === 1) {
        setSelectedNodeId(result.nextIds[0]);
      }
    },
    [graph, multiSelectedNodeIds, activeSelectedNodeId]
  );

  const removeMultiNode = useCallback((nodeId: string) => {
    setSelectionNotice(null);
    setMultiSelectedNodeIds((prev) => {
      const next = prev.filter((id) => id !== nodeId);
      if (next.length === 0) {
        setSelectedNodeId(null);
      } else if (next.length === 1) {
        setSelectedNodeId(next[0]);
      }
      return next;
    });
  }, []);

  const clearMultiSelection = useCallback(() => {
    setMultiSelectedNodeIds([]);
    setSelectionNotice(null);
    setSelectedNodeId(null);
  }, []);

  const resetSelection = useCallback(() => {
    setSelectedNodeId(undefined);
    setMultiSelectedNodeIds([]);
    setSelectionNotice(null);
  }, []);

  return {
    selectedNodeId,
    setSelectedNodeId,
    activeSelectedNodeId,
    multiSelectedNodeIds,
    multiSelectedEntries,
    canvasSelectedNodeIds,
    isMultiComparing,
    selectionNotice,
    handleSelectNode,
    removeMultiNode,
    clearMultiSelection,
    resetSelection,
  };
}
