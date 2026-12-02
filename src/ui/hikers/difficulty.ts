/**
 * The difficulty bands (Phase 10b): the hidden 1–10 rating in four bands,
 * each up to `max`. The hiker select's groups and the card's back use them.
 */
export interface DifficultyBand {
  label: 'EASY' | 'MEDIUM' | 'HARD' | 'EXPERT';
  color: string;
  max: number;
}

export const DIFFICULTY_BANDS: readonly DifficultyBand[] = [
  { label: 'EASY', color: '#4E9A5F', max: 3 },
  { label: 'MEDIUM', color: '#C9A227', max: 5 },
  { label: 'HARD', color: '#D9642E', max: 7 },
  { label: 'EXPERT', color: '#B23A48', max: 10 },
];

/** The band a rating falls in (anything past the last is EXPERT). */
export function bandOf(difficulty: number): DifficultyBand {
  return (
    DIFFICULTY_BANDS.find((b) => difficulty <= b.max) ??
    DIFFICULTY_BANDS[DIFFICULTY_BANDS.length - 1] ??
    DIFFICULTY_BANDS[0]!
  );
}
