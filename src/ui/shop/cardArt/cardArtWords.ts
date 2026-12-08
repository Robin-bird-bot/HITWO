/**
 * The Card Art tab's words (55-game-text.md, "Card Art"): the versions, the
 * dots' key, the line under the cards, and what buying one is called.
 */
import type { Foil } from '../../../store/passes';

/** The three versions, left to right: Standard (null), Golden, Prismatic. */
export const VERSIONS: readonly { foil: Foil | null; name: string }[] = [
  { foil: null, name: 'Standard' },
  { foil: 'gold', name: 'Golden' },
  { foil: 'prism', name: 'Prismatic' },
];

/** Under the faces: what the dots mean. */
export const DOTS_KEY = '● GOLDEN OWNED · ◆ PRISMATIC OWNED';

/** Under the cards. */
export const underCards = (name: string): string =>
  `The medallion shows the highest tier ${name} has reached on this pass. The postmark shows the month you got the card.`;

/** As the confirm says it: "Buy a golden card for Finn for 120 golden caps?" */
export const cardThing = (foil: Foil, name: string): string =>
  `a ${foil === 'gold' ? 'golden' : 'prismatic'} card for ${name}`;

/** A face's label for a screen reader: the name, what's owned and the repeats. */
export function faceLabel(
  name: string,
  owned: readonly Foil[],
  repeats: number,
  most: number,
): string {
  const has = [owned.includes('gold') && 'golden', owned.includes('prism') && 'prismatic'].filter(
    Boolean,
  );
  const art = has.length ? `, ${has.join(' and ')} owned` : '';
  return `${name}${art}, ${repeats} of ${most} repeats`;
}
