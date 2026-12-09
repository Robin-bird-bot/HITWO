/**
 * The Card Art tab's words (55-game-text.md, "Card Art"; 58-game-text.md,
 * "The Nightmare card"): the versions, the dots' key, the line under the
 * cards, and what buying one is called.
 */
import type { Foil } from '../../../store/passes';

/** The four versions, left to right: Standard (null), Golden, Prismatic, Nightmare. */
export const VERSIONS: readonly { foil: Foil | null; name: string }[] = [
  { foil: null, name: 'Standard' },
  { foil: 'gold', name: 'Golden' },
  { foil: 'prism', name: 'Prismatic' },
  { foil: 'nightmare', name: 'Nightmare' },
];

/** Under the faces: what the dots mean (the Nightmare dot is Claude's). */
export const DOTS_KEY = '● GOLDEN OWNED · ◆ PRISMATIC OWNED · ▲ NIGHTMARE OWNED';

/** A foil as the confirm and a screen reader say it. */
const FOIL_WORD: Readonly<Record<Foil, string>> = {
  gold: 'golden',
  prism: 'prismatic',
  nightmare: 'nightmare',
};

/** Under the cards. */
export const underCards = (name: string): string =>
  `The medallion shows the highest tier ${name} has reached on this pass. The postmark shows the month you got the card.`;

/** As the confirm says it: "Buy a golden card for Finn for 120 golden caps?" */
export const cardThing = (foil: Foil, name: string): string =>
  `a ${FOIL_WORD[foil]} card for ${name}`;

/** A face's label for a screen reader: the name, what's owned and the repeats. */
export function faceLabel(
  name: string,
  owned: readonly Foil[],
  repeats: number,
  most: number,
): string {
  const has = owned.map((f) => FOIL_WORD[f]);
  const art = has.length ? `, ${has.join(' and ')} owned` : '';
  return `${name}${art}, ${repeats} of ${most} repeats`;
}
