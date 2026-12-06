'use client';

import React from 'react';
import { VocabularyWord } from '@/types/vocabulary';
import { WordComparisonCard } from './WordComparisonCard';

interface SynonymComparisonCardProps {
  mainWord: string;
  synonymWord: string;
  mainWordObj?: VocabularyWord;
  synonymWordObj?: VocabularyWord;
  mainConceptFallback?: string;
  synonymNoteFallback?: string;
}

export function SynonymComparisonCard({
  mainWord,
  synonymWord,
  mainWordObj,
  synonymWordObj,
  mainConceptFallback,
  synonymNoteFallback,
}: SynonymComparisonCardProps) {
  return (
    <WordComparisonCard
      kind="synonym"
      mainWord={mainWord}
      targetWord={synonymWord}
      mainWordObj={mainWordObj}
      targetWordObj={synonymWordObj}
      mainConceptFallback={mainConceptFallback}
      targetNoteFallback={synonymNoteFallback}
    />
  );
}
