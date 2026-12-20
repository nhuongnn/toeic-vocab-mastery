import type { GrammarDrill } from '@/types/dev-english';

type Row = [cueVi: string, sentence: string, blanks: string[][], whyVi: string];

export function drills(prefix: string, rows: Row[]): GrammarDrill[] {
  return rows.map(([cueVi, sentence, blanks, whyVi], index) => ({
    id: `${prefix}-${index + 1}`, cueVi, sentence, blanks, whyVi,
  }));
}
