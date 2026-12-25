/**
 * The end screen every minigame shares (docs/design/16-challenge-end-screen.md):
 * what it says. CHALLENGE PASSED when at least one hiker passed, CHALLENGE
 * FAILED when nobody did; a row per hiker in line order with their result
 * and what they pay; and, for a passing challenge, a line about the tile.
 */
import { BALANCE } from '../config/balance';
import { stolenCounts } from './passing';
import { winText, wonAnything } from './prizes/prizes';
import type { MinigameResult, Pay } from './types';

const E = BALANCE.minigames.endScreen;

/** Whether the challenge was passed: at least one hiker passed. */
export const endPassed = (r: MinigameResult): boolean => r.safe.length > 0;

/** An opportunity game's result: what each hiker won, nobody failed (47, section 5.5). */
export const isOpportunity = (r: MinigameResult): boolean => !!r.wins;

/** A practice passed: as the challenge would, or, in an opportunity, if anyone would have won something. */
export const practicePassed = (r: MinigameResult): boolean =>
  r.wins ? Object.values(r.wins).some(wonAnything) : endPassed(r);

/** Whether this hiker's line in a practice says PASSED (94, section 2.3). */
export const practiceRowPassed = (r: MinigameResult, id: string): boolean =>
  r.wins ? wonAnything(r.wins[id]) : !r.hit.some((h) => h.hikerId === id);

/** "CHALLENGE PASSED" or "CHALLENGE FAILED"; for an opportunity, "WINNINGS!" or "NO LUCK". */
export function endTitle(r: MinigameResult): string {
  if (r.wins) return Object.values(r.wins).some(wonAnything) ? 'WINNINGS!' : 'NO LUCK';
  return endPassed(r) ? 'CHALLENGE PASSED' : 'CHALLENGE FAILED';
}

/**
 * What a hiker pays, as the game itself says it: "−1 RESOURCE, −1 WOOD,
 * BLEEDING". The testing tab only: in a run, the end screen shows what
 * really happened instead (`changesOf`, 47-opportunities-and-new-challenges.md,
 * section 1.1).
 */
export function costText(p: Pay | undefined): string {
  if (!p) return '';
  const parts: string[] = [];
  if (p.energy) parts.push(`−${p.energy} ENERGY`);
  if (p.appetite) parts.push(`−${p.appetite} APPETITE`);
  if (p.morale) parts.push(`−${p.morale} MORALE`);
  if (p.resources) parts.push(`−${p.resources} RESOURCE${p.resources === 1 ? '' : 'S'}`);
  for (const [name, n] of stolenCounts(p.stolen)) parts.push(`−${n} ${name.toUpperCase()}`);
  for (const c of p.conditions ?? []) parts.push(c.toUpperCase());
  if (p.flies) parts.push(`${p.flies} ${p.flies === 1 ? 'FLY' : 'FLIES'} GOT THROUGH`);
  return parts.join(', ');
}

export interface EndRow {
  id: string;
  passed: boolean;
  cost: string;
  /** An opportunity: what they won ("+2 WOOD, +1 ENERGY"), or NOTHING. */
  gain?: string;
}

/** One row per hiker, in line order: passed or failed, and what they pay (or, for an opportunity, won). */
export const endRows = (r: MinigameResult, order: readonly string[]): EndRow[] =>
  order.map((id) => ({
    id,
    passed: !r.hit.some((h) => h.hikerId === id),
    cost: costText(r.pays?.[id]),
    ...(r.wins ? { gain: wonAnything(r.wins[id]) ? winText(r.wins[id]) : 'NOTHING' } : {}),
  }));

/** What stands on the tile, for the tile line ("THE TREE"; "THE ANIMALS" take "STAY"). */
export interface TileThing {
  name: string;
  plural?: boolean;
}

/**
 * The line about the tile, for passing challenges only: "THE WAY IS CLEAR"
 * when it was cleared, "THE BEAR STAYS ON THE TILE" when nobody passed.
 */
export function tileLine(r: MinigameResult, thing: TileThing): string | null {
  if (!r.passing) return null;
  if (!r.passing.stays) return 'THE WAY IS CLEAR';
  return `THE ${thing.name.toUpperCase()} ${thing.plural ? 'STAY' : 'STAYS'} ON THE TILE`;
}

/** How the end screen comes in: red drips (failed), a clock wipe (passed), or a crossfade (reduced motion). */
export type EndTransition = 'drips' | 'wipe' | 'fade';

export const endTransition = (
  r: MinigameResult,
  reducedMotion: boolean,
  passed: boolean = endPassed(r),
): EndTransition => (reducedMotion ? 'fade' : passed ? 'wipe' : 'drips');

/** How long the transition takes, until the end screen is fully in. */
export const transitionSec = (tr: EndTransition): number =>
  tr === 'fade' ? E.fadeSec : tr === 'wipe' ? E.wipeSec : E.drips.coverSec + E.drips.wipeSec;

/** Whether a tap continues yet: only a moment after the screen is in, so a late tap from the game doesn't skip it. */
export const canContinue = (t: number, tr: EndTransition): boolean =>
  t >= transitionSec(tr) + E.inputAfterSec;

/** Whether the title shows now: it flashes for a moment once the screen is in (never with reduced motion). */
export function titleShown(t: number, tr: EndTransition): boolean {
  if (tr === 'fade') return true;
  const shown = t - transitionSec(tr);
  if (shown < 0 || shown >= E.flash.forSec) return true;
  return shown % (E.flash.onSec + E.flash.offSec) < E.flash.onSec;
}
