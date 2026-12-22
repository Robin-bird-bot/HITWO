/**
 * The end screen's change chips (47-opportunities-and-new-challenges.md,
 * section 1.1): what each hiker really lost or gained, as chips after
 * PASSED or FAILED. A row wraps to a second line when it must; past two
 * lines, the last chip reads "+N MORE" and tapping the row lists them all.
 */
import type { Change } from '../../engine/changes';
import { conditionWords, counted } from '../../minigames/prizes/prizes';
import { tierLabel, type ItemPrize, type MinigameResult, type Win } from '../../minigames/types';

/** The chips' room on a line (scene px), and a pixel-font letter's width at their size. */
export const CHIP_ROOM = 88;
const LETTER = 2.3;
const ICON = 7.5;
const GAP = 3;

/** An item prize's chip words (the engine rolls the item itself). */
const ITEM_CHIP: Readonly<Record<ItemPrize, string>> = {
  any: 'ITEM',
  tier3: 'TIER III ITEM',
  shelter: 'SHELTER',
  gear: 'GEAR',
  trailMix: 'TRAIL MIX',
  ofTier: 'ITEM',
  tierUp: 'ITEM',
};

/** A `tierUp` item's chip says its tier when the game knows it: "TIER III ITEM". */
const itemChip = (i: ItemPrize, w: Win | undefined): string =>
  i === 'tierUp' && w?.itemTier ? `TIER ${tierLabel(w.itemTier)} ITEM` : ITEM_CHIP[i];

/**
 * A game's own winnings as chips, for the testing tab's end screen (a run
 * shows what really happened instead): what an opportunity's hiker won, or
 * what a challenge's hiker found. They wrap like a run's chips, so a long
 * haul no longer runs off the edge (48-hikers-games-and-gallery.md, 6.8).
 */
export function winChanges(w: Win | undefined, found: readonly string[] = []): Change[] {
  const out: Change[] = [];
  // Each resource once: what was won less what was paid (Snake Slots' spins).
  const net = new Map(counted([...(w?.resources ?? []), ...found]));
  for (const [id, n] of counted(w?.paid ?? [])) net.set(id, (net.get(id) ?? 0) - n);
  for (const [id, n] of net) {
    if (n)
      out.push({ kind: 'resource', key: `r:${id}`, text: id.toUpperCase(), count: n, gain: n > 0 });
  }
  for (const stat of ['energy', 'appetite', 'morale'] as const) {
    const n = w?.[stat] ?? 0;
    if (n)
      out.push({ kind: 'stat', key: `s:${stat}`, text: stat.toUpperCase(), count: n, gain: n > 0 });
  }
  if (w?.caps) out.push({ kind: 'caps', key: 'caps', text: 'CAPS', count: w.caps, gain: true });
  (w?.items ?? []).forEach((i, k) =>
    out.push({ kind: 'item', key: `i:${i}:${k}`, text: itemChip(i, w), count: 1, gain: true }),
  );
  for (const c of w?.conditions ?? [])
    out.push({ kind: 'condition', key: `c:${c.id}`, text: conditionWords(c), gain: true });
  if (w?.xp) out.push({ kind: 'xp', key: 'xp', text: 'XP', count: w.xp, gain: true });
  return out;
}

/** Every hiker's winnings as chips, when the game has any (an opportunity, or a challenge's finds). */
export function resultChanges(
  r: MinigameResult,
  order: readonly string[],
): Record<string, Change[]> | undefined {
  if (!r.wins && !r.found) return undefined;
  return Object.fromEntries(order.map((id) => [id, winChanges(r.wins?.[id], r.found?.[id])]));
}

/** "−3", "+2". */
export const signed = (n: number): string => (n > 0 ? `+${n}` : `−${Math.abs(n)}`);

/** Does this chip show the green icon (a resource or a stat)? */
export const hasIcon = (c: Change): boolean => c.kind === 'resource' || c.kind === 'stat';

/** The chip's words after any icon: "−3", "BLEEDING 2 PHASES", "TRAIL MIX −1", "+20 XP". */
export function chipText(c: Change): string {
  if (hasIcon(c)) return signed(c.count ?? 0);
  if (c.kind === 'xp') return `${signed(c.count ?? 0)} XP`;
  if (c.kind === 'caps') return `${signed(c.count ?? 0)} ${c.text}`;
  if (c.kind === 'item' || c.kind === 'uses') return `${c.text} ${signed(c.count ?? 0)}`;
  return c.text;
}

/** About how wide a chip is (scene px). */
export const chipWidth = (c: Change): number =>
  (hasIcon(c) ? ICON : 0) + chipText(c).length * LETTER;

/**
 * Which chips fit in two lines: the rest become "+N MORE" (which takes the
 * last place). `lines` is how many lines the row needs.
 */
export function fitChips(
  changes: readonly Change[],
  room = CHIP_ROOM,
): { shown: Change[]; more: number; lines: 1 | 2 } {
  let line = 1;
  let x = 0;
  const shown: Change[] = [];
  for (let i = 0; i < changes.length; i++) {
    const c = changes[i]!;
    const w = chipWidth(c);
    const next = x === 0 ? w : x + GAP + w;
    if (next <= room) {
      x = next;
      shown.push(c);
      continue;
    }
    if (line === 1) {
      line = 2;
      x = w;
      shown.push(c);
      continue;
    }
    // Past two lines: "+N MORE" takes the last place.
    const moreWord = `+${changes.length - shown.length} MORE`;
    while (shown.length && x + GAP + moreWord.length * LETTER > room) {
      const dropped = shown.pop()!;
      x -= GAP + chipWidth(dropped);
    }
    return { shown, more: changes.length - shown.length, lines: 2 };
  }
  return { shown, more: 0, lines: line as 1 | 2 };
}
