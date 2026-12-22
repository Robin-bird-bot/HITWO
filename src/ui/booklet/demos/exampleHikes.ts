/** The Summit's two made-up hikes, and their score by the engine's own rules (81, section 7). */
import { DIFFICULTY, type DifficultyId } from '../../../config/difficulty';
import { scoreHike, type ScoreCard, type ScoreInputs } from '../../../engine/score';

interface Example {
  name: string;
  level: DifficultyId;
  biomes: number;
  trailRows: number;
  hike: ScoreInputs;
}

/** Two example hikes (Claude's call: their numbers), each a normal hike at its level. */
export type ExampleId = 'good' | 'rough';

export const EXAMPLES: Record<ExampleId, Example> = {
  good: {
    name: 'A GOOD HIKE',
    level: 'easy',
    biomes: 2,
    trailRows: 10,
    hike: {
      attempts: 33,
      passes: 28,
      faced: 8,
      capsGained: 21,
      crafted: 5,
      partyLevel: 5,
      days: 16,
      injuries: 4,
      abandoned: 0,
    },
  },
  rough: {
    name: 'A ROUGH HIKE',
    level: 'hard',
    biomes: 3,
    trailRows: 18,
    hike: {
      attempts: 46,
      passes: 30,
      faced: 15,
      capsGained: 17,
      crafted: 6,
      partyLevel: 7,
      days: 31,
      injuries: 9,
      abandoned: 1,
    },
  },
};

export function scoreCard(id: ExampleId): ScoreCard {
  const { hike, level, biomes, trailRows } = EXAMPLES[id];
  return scoreHike(hike, {
    trailRows,
    challengeShare: DIFFICULTY[level].challengeShare,
    biomes,
    partySize: 4,
    reachedSummit: true,
  });
}
