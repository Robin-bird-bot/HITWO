/**
 * Challenges (78-the-booklet.md, section 6.1, `challenge`): a real face-down
 * Tier I challenge card, turned over with the real reveal, then a practice
 * round of Trail Blazes.
 */
import { CardRound } from './CardRound';
import { DEMO_GAME } from './demoState';
import type { DemoProps } from './index';

export function ChallengeDemo({ phone }: DemoProps) {
  return (
    <CardRound
      phone={phone}
      cardId={DEMO_GAME}
      down="Challenge cards lie face down until a hiker lands on them."
      up="a Tier I challenge. Play a round, just for practice."
    />
  );
}
