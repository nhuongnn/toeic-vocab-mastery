import React, { useMemo } from 'react';
import { splitWords } from '@/lib/dev-english/video/notes';
import { findStress, type Stress } from '@/lib/dev-english/video/stress';

const LOOK: Record<Stress, string> = {
  weak: 'font-normal text-slate-400',
  content: 'font-semibold',
  focus: 'font-semibold text-indigo-400 underline decoration-2 underline-offset-4',
};

/** A sentence with the words to listen for standing out and the rest stepping back. */
export function StressedText({ text }: { text: string }) {
  const words = useMemo(() => {
    const stress = findStress(text);
    return splitWords(text).map((word, at) => ({ word, stress: stress[at] }));
  }, [text]);
  return words.map(({ word, stress }, at) => (
    <React.Fragment key={at}>
      {at > 0 && ' '}
      <span className={LOOK[stress]}>{word}</span>
    </React.Fragment>
  ));
}
