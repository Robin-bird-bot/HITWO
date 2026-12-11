/**
 * Black Diamond's areas on screen (56-custom-black-diamond-and-shop.md,
 * sections 11.3 and 11.4): the palette bands, the lines and their signs, the
 * corner box's line and the area reached. Only on the Nightmare Lands' one
 * long trail (`hasAreaLooks`); an older three-biome try shows none.
 */
import { areaDef } from '../../content/areas';
import { areaLines, areaTier, biomeStage, hasAreaLooks } from '../../engine/areas';
import { onLoop, type GameState } from '../../engine';
import { ROMAN } from '../levels/howHard';
import type { PaletteBand } from './illustrated/land/model';

const roman = (n: number) => ROMAN[n] ?? String(n);

/** The map's palette bands: the Ashes from the trailhead, then each area from its line. */
export function paletteBandsFor(state: GameState): PaletteBand[] | undefined {
  if (!hasAreaLooks(state)) return undefined;
  // Endless's loops are all The Blaze (56, section 15.2).
  if (onLoop(state)) return [{ fromRow: 0, palette: areaDef(biomeStage(state)).palette }];
  return [
    { fromRow: 0, palette: areaDef(0).palette },
    ...areaLines(state).map((l) => ({ fromRow: l.row, palette: areaDef(l.area).palette })),
  ];
}

/** An area's sign: `AREA 2 · THE EMBERS · TIER IV`. */
export const areaSign = (state: GameState, area: number): string =>
  `AREA ${area + 1} · ${areaDef(area).caps} · TIER ${roman(areaTier(state, area))}`;

/** The lines to draw across the map, with their signs (the trailhead's row has the first area's). */
export function areaMarks(state: GameState): { row: number; area: number; sign: string }[] {
  if (!hasAreaLooks(state) || onLoop(state)) return [];
  return [
    { row: 0, area: 0, sign: areaSign(state, 0) },
    ...areaLines(state).map((l) => ({ ...l, sign: areaSign(state, l.area) })),
  ];
}

/** The area the party has reached (0 to 2), when the hike has area looks. */
export const areaShown = (state: GameState): number | undefined =>
  hasAreaLooks(state) ? biomeStage(state) : undefined;

/** The banner when the first hiker reaches a new area. */
export const areaBanner = (area: number, tier: number) => ({
  title: `AREA ${area + 1} · ${areaDef(area).caps}`,
  line: `Every challenge from here is Tier ${roman(tier)}. The storm catches up to this line at dawn.`,
});

/** The map's corner box under `NIGHTMARE LANDS`: the area reached with its tier, or Endless's loop. */
export function areaCorner(state: GameState): string | undefined {
  if (state.endless) return `ENDLESS · LOOP ${state.endless.loop}`;
  const area = areaShown(state);
  return area === undefined ? undefined : areaSign(state, area);
}

/** By the day bar in Endless: the rows climbed so far and the pass's best (56, section 15.4). */
export const endlessRowsWords = (rows: number, best: number | null | undefined): string =>
  `${rows} ROWS · BEST ${best ?? '—'}`;

/** A banner's words, with the log event it's for. */
export interface BannerWords {
  id: number;
  title: string;
  line: string;
  /** Black Diamond's party injuries: a slot came back with it (59, section 3). */
  heal?: string;
}

/** The banner's second line when the party gets an injury slot back (59-60-game-text.md). */
export const PARTY_HEAL_LINE = 'The party heals: an injury slot is back.';

/**
 * The latest banner this hike: a new area (`AREA 2 · THE EMBERS`), or
 * Endless's next loop (`LOOP 2`, "The Blaze goes on."; 56, section 15.2).
 */
export function lastBanner(state: GameState): BannerWords | undefined {
  for (let i = state.log.length - 1; i >= 0; i--) {
    const e = state.log[i]!;
    // A party slot healed with it (written just after it).
    const heal = state.log[i + 1]?.kind === 'partyInjuryHealed' ? { heal: PARTY_HEAL_LINE } : {};
    if (e.kind === 'areaReached') return { id: e.id, ...areaBanner(e.area, e.tier), ...heal };
    if (e.kind === 'loopReached') return { id: e.id, ...loopBanner(e.loop), ...heal };
  }
  return undefined;
}

/** Endless's banner at the summit or a loop's end. */
export const loopBanner = (loop: number) => ({
  title: `LOOP ${loop}`,
  line: 'The Blaze goes on.',
});

/** The latest `areaReached` this section (the banner's), if any. */
export function lastAreaReached(
  state: GameState,
): { id: number; area: number; tier: number } | undefined {
  for (let i = state.log.length - 1; i >= 0; i--) {
    const e = state.log[i]!;
    if (e.kind === 'areaReached') return { id: e.id, area: e.area, tier: e.tier };
  }
  return undefined;
}
