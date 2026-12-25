/** Small words and numbers the booklet demos share (81-booklet-second-edition.md, section 7). */
import { BALANCE } from '../../../config/balance';
import type { DifficultyId, HikeLength } from '../../../config/difficulty';
import { ITEMS } from '../../../content/items';
import { RESOURCE_BY_ID } from '../../../content/resources';
import { emptyChance, type GameState } from '../../../engine';
import { slotsFor } from '../../../engine/run';
import { isExhausted, isFamished, isFatigued, isHungry } from '../../../engine/thresholds';
import { bundleParts, type BundleSymbol, type ReelSymbol } from '../../../packing/logic';
import { levelFacts } from '../../levels/howHard';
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
              text: `scavenging deals ${TE.fatigued.scavengeGreyed} cards grayed.`,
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

/** How long a hike at this level is: "2 biomes of 7 tiles.", or Black Diamond's one long biome. */
export function hikeWords(level: DifficultyId, length: HikeLength): string {
  const { tiles, areas } = levelFacts(level);
  return areas
    ? `1 long biome of ${tiles} tiles, in ${areas.count} areas.`
    : `${slotsFor(length).length} biomes of ${tiles} tiles.`;
}

/** What a bundle holds: "2 Wood", "1 Stone", "1 cap". */
function bundleWords(b: BundleSymbol): string[] {
  const counts = new Map<string, number>();
  for (const p of bundleParts(b)) {
    const name = p === 'cap' ? 'cap' : (RESOURCE_BY_ID.get(p)?.name ?? p);
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return [...counts].map(([name, n]) => `${n} ${name}${name === 'cap' && n > 1 ? 's' : ''}`);
}

/** What the Resource Slots' reels landed on (`slots`): "You got Crutches, 1 Salt and 1 Grass." */
export function gotWords(landed: readonly ReelSymbol[]): string {
  const words = landed.flatMap((v) =>
    v.kind === 'bundle' ? bundleWords(v) : [ITEMS[v.itemId]?.name ?? ''],
  );
  const last = words.pop() ?? '';
  return `You got ${words.length ? `${words.join(', ')} and ` : ''}${last}.`;
}
