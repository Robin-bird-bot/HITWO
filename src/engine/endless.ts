/**
 * Endless: past Black Diamond's summit (56-custom-black-diamond-and-shop.md,
 * section 15).
 *
 * - **The choice:** a Black Diamond summit on the Nightmare Lands' trail
 *   waits (`summitChoice`) for KEEP GOING or END THE HIKE. The summit counts
 *   either way.
 * - **A loop:** one area of The Blaze. It's a new layout of the Nightmare
 *   Lands with `BALANCE.endless.loopRows` [7] middle rows and an end tile.
 *   Every tile is a Tier V challenge, smog comes each afternoon and night, and
 *   the storm moves [2] rows a morning. Each loop is a section of its own
 *   (`sectionIndex` goes up), past the trail's last biome.
 * - **Between loops:** the night is spent where the party is (the summit, or
 *   the last loop's end tile), with no station, shop or free night. The next
 *   morning everyone still hiking is on the new trailhead, and the storm waits
 *   a day behind it. Everything carries over, Abundance too.
 * - **The score:** rows keep counting. The summit is 22, each loop adds its
 *   rows and its end tile (`rowsBefore`), and in the loop the try ends in, the
 *   highest row reached counts too (`blackDiamondScore`).
 */
import { BALANCE } from '../config/balance';
import { injuryLimit } from '../config/difficulty';
import { AREAS } from '../content/areas';
import { placePool } from './challenges/pool';
import { isOnline } from './coop';
import { customTwist } from './custom';
import { fireBiomeStart } from './effects';
import { abandonHike } from './health';
import { dropSectionBoosts } from './items/boosts';
import { healPartyInjury } from './injuries';
import { pushEvent } from './log';
import { runBiomes } from './run';
import { blackDiamondScore, trailLength } from './score';
import { startBiomePopup } from './station/popup';
import { startStorm } from './storm';
import { generateSection } from './trail/generate';
import type { GameState } from './types';

const E = BALANCE.endless;

/** A hike that can keep going at its summit: Black Diamond on the Nightmare Lands' one trail. */
export const endlessOpen = (state: GameState): boolean =>
  // Endless isn't in pass and play for now (72, section 1). Online, it's a vote (87, section 4.7).
  (!state.coop || isOnline(state)) &&
  state.difficulty === 'blackDiamond' &&
  runBiomes(state).length === 1 &&
  runBiomes(state)[0] === 'nightmareLands';

/** The rows a finished loop adds: its middle rows and its end tile ([8]). */
export const loopRows = (): number => E.loopRows + 1;

/** On one of Endless's loops (not the trail to the summit, even while waiting there). */
export const onLoop = (state: Pick<GameState, 'endless' | 'sectionIndex'>): boolean =>
  !!state.endless && state.sectionIndex > 0;

/** The summit was reached: on the end board and the pass, whether or not the party kept going. */
export const summitReached = (state: Pick<GameState, 'summit' | 'endless'>): boolean =>
  !!state.summit || !!state.endless;

/**
 * The summit or a loop's end: everyone checked in stands on the end tile
 * again for the rest of the day and the night (out cold if their injuries
 * say so, as after a station's night). This section's storm is done.
 */
function waitHere(state: GameState, loop: number, rowsBefore: number): void {
  for (const h of state.hikers) {
    if (h.status !== 'checkedIn') continue;
    const out = h.injuries >= injuryLimit(state);
    h.status = out ? 'passedOut' : 'active';
    if (out) h.countdown = BALANCE.passOut.countdownNights;
    // Custom's One Life (56, section 9.7): out cold means out of the hike, here too.
    if (out && customTwist(state, 'oneLife')) abandonHike(state, h, 'oneLife');
  }
  delete state.storm;
  delete state.stormCatchUp;
  state.endless = { loop, rowsBefore, waiting: true };
  pushEvent(state, { kind: 'loopReached', loop });
  // Each new loop counts as a new area for the party's injuries (59, section 3; Claude's call).
  healPartyInjury(state);
}

export function validateKeepGoing(state: GameState): string | undefined {
  return state.summitChoice ? undefined : 'There’s no summit to go on from.';
}

/** KEEP GOING (56, section 15.1): Endless's first loop starts in the morning. */
export function applyKeepGoing(state: GameState): void {
  if (!state.summitChoice) return;
  delete state.summitChoice;
  // The Blaze from here on.
  state.stage = AREAS.length - 1;
  waitHere(state, 1, trailLength(state));
}

export function validateEndHike(state: GameState): string | undefined {
  if (state.summitChoice) return undefined;
  if (!state.endless || state.summit) return 'Only an Endless hike can be ended here.';
  return undefined;
}

/**
 * END THE HIKE (56, sections 15.1 and 15.3): at the summit, the end board as
 * before; in Endless, the try ends where the party is, and it pays.
 */
export function applyEndHike(state: GameState): void {
  const choice = !!state.summitChoice;
  delete state.summitChoice;
  state.summit = true;
  if (choice || !state.endless) {
    pushEvent(state, { kind: 'summit' });
    return;
  }
  pushEvent(state, {
    kind: 'endlessEnded',
    loop: state.endless.loop,
    rows: blackDiamondScore(state).climbed,
  });
}

/** Everyone still hiking reached a loop's end: the next loop starts in the morning. */
export function finishLoop(state: GameState): void {
  const e = state.endless;
  if (!e) return;
  waitHere(state, e.loop + 1, e.rowsBefore + loopRows());
}

/**
 * The night is over at the summit or a loop's end: a new layout of the
 * Nightmare Lands, everyone still hiking on its trailhead, and the storm
 * waiting behind it for a day. Before the morning starts (`startNewDay`).
 * Returns whether a loop started (the Merchant's pop-up follows the morning).
 */
export function startLoop(state: GameState): boolean {
  const e = state.endless;
  if (!e?.waiting) return false;
  state.endless = { loop: e.loop, rowsBefore: e.rowsBefore };
  // This section's pool cards go last in the next one's, as at a station.
  if (state.section.pool) state.lastPool = [...state.section.pool];
  state.sectionIndex += 1;
  state.section = generateSection(state.rng, {
    biome: state.section.biome,
    tier: state.section.tier,
    usedWonders: state.usedWonders ?? [],
    rows: E.loopRows,
    ...(state.difficulty ? { difficulty: state.difficulty } : {}),
  });
  const trailhead = state.section.tiles[state.section.trailheadId];
  if (trailhead) trailhead.visited = true;
  for (const h of state.hikers) {
    if (h.status !== 'active' && h.status !== 'passedOut') continue;
    h.tileId = state.section.trailheadId;
    delete h.cameFrom;
  }
  // What belonged to the last loop stays behind; Abundance carries over.
  dropSectionBoosts(state);
  state.usedCards = [];
  delete state.trials;
  delete state.challengeQueue;
  delete state.tacticalPicks;
  placePool(state);
  fireBiomeStart(state);
  startStorm(state, true);
  return true;
}

/** After the loop's first morning starts: its Merchant, if the layout has one. */
export const loopMorning = (state: GameState): void => startBiomePopup(state);
