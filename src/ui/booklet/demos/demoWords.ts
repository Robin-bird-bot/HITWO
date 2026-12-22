/** Small words and numbers the booklet demos share (81-booklet-second-edition.md, section 7). */
import { BALANCE } from '../../../config/balance';
import { emptyChance, type GameState } from '../../../engine';
import { isExhausted, isFamished, isFatigued, isHungry } from '../../../engine/thresholds';
import { demoHiker } from './demoState';

/** "+0.8", "−1.2" or "0", with a real minus sign. */
export const signed = (n: number): string => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '0');

/** A chance as "1 in N", or "2 in 5" where no 1 in N is near it. */
export function oneIn(chance: number): string {
  if (chance <= 0) return 'none';
  const n = 1 / chance;
  // Between 1 in 2 and 1 in 3 a whole N is too far off: 2 in 5.
  if (n > 2.2 && n < 2.8) return '2 in 5';
  return `1 in ${Math.round(n)}`;
}

/** The Abundance bar's names, by level (Claude's call: the names and where they start). */
const ABUNDANCE_NAMES: readonly { from: number; name: string }[] = [
  { from: 16, name: 'Plenty' },
  { from: 11, name: 'Good' },
  { from: 6, name: 'Thinning' },
  { from: 1, name: 'Scarce' },
  { from: 0, name: 'Picked clean' },
];

/** "Good: about 1 card in 7 comes up Empty." */
export function abundanceLine(level: number): string {
  const name = ABUNDANCE_NAMES.find((n) => level >= n.from)!.name;
  const [of, cards] = oneIn(emptyChance(Math.min(level, BALANCE.abundance.max))).split(' in ');
  return of === '1'
    ? `${name}: about 1 card in ${cards} comes up Empty.`
    : `${name}: about ${of} cards in ${cards} come up Empty.`;
}

const TE = BALANCE.thresholdEffects;

/** What his bars do to him now, from the engine's own checks (section 7's words). */
export function barLines(state: GameState): { name: string; text: string }[] {
  const h = demoHiker(state, 'wyatt');
  const lines = [
    ...(isExhausted(h)
      ? [{ name: 'Exhausted', text: 'he can only sleep.' }]
      : isFatigued(h)
        ? [
            {
              name: 'Fatigued',
              text: `scavenging deals ${TE.fatigued.scavengeGreyed} cards greyed.`,
            },
          ]
        : []),
    ...(isFamished(h)
      ? [{ name: 'Famished', text: 'he can’t move or scavenge.' }]
      : isHungry(h)
        ? [{ name: 'Hungry', text: `−${TE.hungry.luck} Luck.` }]
        : []),
  ];
  return lines.length ? lines : [{ name: 'Fine', text: '' }];
}

/** The points Morale adds to a night event finding him, or none. */
export const nightPoints = (morale: number): number =>
  Math.round(
    (BALANCE.nightEvents.chance.lowMorale.find((l) => morale <= l.atMost)?.add ?? 0) * 100,
  );
