/**
 * Opportunities (81-booklet-second-edition.md, section 7, `opportunity`):
 * Challenges' demo with a real opportunity card, and a practice round of
 * Hiker Dice.
 */
import { CardRound } from './CardRound';
import { DEMO_OPPORTUNITY } from './demoState';
import type { DemoProps } from './index';

export function OpportunityDemo({ phone }: DemoProps) {
  return (
    <CardRound
      phone={phone}
      cardId={DEMO_OPPORTUNITY}
      down="Opportunity cards lie face down until a hiker lands on them."
      up="an opportunity. Play a round, just for practice."
    />
  );
}
