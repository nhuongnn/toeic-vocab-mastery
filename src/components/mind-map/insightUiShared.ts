import React from 'react';
import {
  BookOpen,
  Brain,
  Clock,
  Sparkles,
  MessageSquareText,
} from 'lucide-react';

export type InsightAxisKey =
  | 'basicDefinition'
  | 'nativeMindset'
  | 'spatialTemporal'
  | 'nuance'
  | 'usageContext';

export const COMPARISON_AXIS_ORDER: InsightAxisKey[] = [
  'basicDefinition',
  'nativeMindset',
  'spatialTemporal',
  'nuance',
  'usageContext',
];

export interface InsightAxisConfig {
  key: InsightAxisKey;
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  accentClass: string;
  bgClass: string;
}

export const MIND_MAP_INSIGHT_AXES: Record<InsightAxisKey, InsightAxisConfig> = {
  basicDefinition: {
    key: 'basicDefinition',
    title: 'Định nghĩa cơ bản',
    icon: BookOpen,
    accentClass: 'text-indigo-400',
    bgClass: 'border-indigo-500/20 bg-indigo-500/5',
  },
  nativeMindset: {
    key: 'nativeMindset',
    title: 'Tư duy người bản xứ',
    icon: Brain,
    accentClass: 'text-purple-400',
    bgClass: 'border-purple-500/20 bg-purple-500/5',
  },
  spatialTemporal: {
    key: 'spatialTemporal',
    title: 'Không gian & Thời gian',
    icon: Clock,
    accentClass: 'text-cyan-400',
    bgClass: 'border-cyan-500/20 bg-cyan-500/5',
  },
  nuance: {
    key: 'nuance',
    title: 'Sắc thái',
    icon: Sparkles,
    accentClass: 'text-amber-400',
    bgClass: 'border-amber-500/20 bg-amber-500/5',
  },
  usageContext: {
    key: 'usageContext',
    title: 'Ngữ cảnh sử dụng',
    icon: MessageSquareText,
    accentClass: 'text-emerald-400',
    bgClass: 'border-emerald-500/20 bg-emerald-500/5',
  },
};

export function getInsightProviderLabel(
  provider?: 'gemini' | 'cloudflare' | 'vocabulary-data' | 'fallback'
): string | null {
  switch (provider) {
    case 'gemini':
      return 'Gemini AI';
    case 'cloudflare':
      return 'Cloudflare AI';
    case 'vocabulary-data':
      return 'Kho từ vựng';
    case 'fallback':
      return 'Từ điển cục bộ';
    default:
      return null;
  }
}
