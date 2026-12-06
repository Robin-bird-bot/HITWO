/**
 * Hiker Dice (docs/design/49-tutorial-gallery-and-rewards.md, section 5): an
 * opportunity, Pig Dice for prizes.
 *
 * - **Six faces**, luckiest first: Item, ×2, Energy, Appetite, Resource,
 *   Morale. Each hiker's turn starts with a fresh die: the rightmost face red
 *   ([1] of them), and from the third hiker on, the rightmost prize face left
 *   purple.
 * - **ROLL:** the die tumbles, then lands. A prize goes into the hiker's pot:
 *   Energy, Appetite or Morale by the tier's amount, that many of one random
 *   resource, or an item of the card's tier (the engine rolls it). ×2 makes
 *   the next prize count double; two in a row make ×4, the most.
 * - **Every [2] rolls** (Prepare: one more) the rightmost prize face turns red.
 * - **Red:** the hiker's pot is lost and their turn ends. **Purple:** every
 *   hiker's winnings, banked or not, are lost, and the game ends for everyone.
 * - **STOP** banks the pot. It only shows after the first roll: everyone who
 *   plays rolls at least once. With no prize face left, only STOP is left
 *   (Claude's call: a roll then could only lose).
 * - Banked pots are handed out when the game ends.
 *
 * Pure and seeded.
 */
import { BALANCE } from '../../config/balance';
import { int, pick, seedRng } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import { addPrize, counted, winsResult, type Prize } from '../prizes/prizes';
import {
  allDone,
  current,
  endTurn,
  newTurns,
  playing,
  tickTurns,
  type Turns,
} from '../quick/turns';
import { prepNumber } from '../prepare';
import type { MinigameResult, MinigameSettings, Tier, Win } from '../types';

const HD = BALANCE.minigames.hikerDice;

export type Face = (typeof HD.faces)[number];
/** The faces, luckiest first: the row of boxes across the top. */
export const FACES: readonly Face[] = HD.faces;
/** A face that gives something (all but ×2). */
export type PrizeFace = Exclude<Face, 'double'>;
export type FaceState = 'prize' | 'red' | 'purple';
export type Phase = 'ready' | 'rolling' | 'landed' | 'bust' | 'kept' | 'wipe';

export interface HikerDiceOptions {
  tier: Tier;
  /** Red faces to start (RED FACES TO START): [1] unless set. */
  reds?: number;
  /** Rolls before another red, Prepare's included (ROLLS BEFORE ANOTHER RED): [2] unless set. */
  rollsPerRed?: number;
}

export interface HikerDiceState {
  tier: Tier;
  pool: readonly string[];
  turns: Turns;
  reds: number;
  rollsPerRed: number;
  /** Each face now, in FACES' order. */
  faces: FaceState[];
  /** Rolls this turn. */
  rolls: number;
  /** The face the die is landing on (while it tumbles) or landed on, by index. */
  face: number | null;
  phase: Phase;
  /** Seconds in this phase (only while a hiker plays, not during a hand-off). */
  phaseTime: number;
  /** The next prize counts this many times (×2, ×4). */
  multiplier: number;
  /** What the hiker playing now has won this turn (lost on a red). */
  pot: Win;
  /** Prizes in the pot (the bot counts them; ×2 isn't one). */
  prizes: number;
  /** The last prize that landed, for the screen. */
  last: Prize[] | null;
  /** Each hiker's banked winnings. */
  wins: Record<string, Win>;
  /** Hikers who rolled red. */
  bust: string[];
  /** Someone rolled purple: everyone's winnings are gone. */
  wiped: boolean;
  time: number;
  over: boolean;
  rng: RngState;
}

/** Turns the rightmost prize face to red or purple (if any is left). */
function turnRightmost(faces: FaceState[], to: 'red' | 'purple'): void {
  const i = faces.lastIndexOf('prize');
  if (i >= 0) faces[i] = to;
}

/** Whether the hiker at this place in line (0: the first) gets the purple face. */
export const hasPurple = (at: number): boolean => at + 1 >= HD.purple.fromHiker;

/** A fresh die: the rightmost `reds` faces red, then the purple face when `purple`. */
export function freshDie(reds: number, purple: boolean): FaceState[] {
  const faces: FaceState[] = FACES.map(() => 'prize');
  for (let k = 0; k < reds; k++) turnRightmost(faces, 'red');
  if (purple) turnRightmost(faces, 'purple');
  return faces;
}

/** Prepare's setting: more rolls before each red (the pop-up's card). */
export const PREP_ROLLS = 'prep.rolls';

const numIn = (s: MinigameSettings, id: string, auto: number): number =>
  typeof s[id] === 'number' ? (s[id] as number) : auto;

/** RED FACES TO START: the setting, or [1]. */
export const redsIn = (s: MinigameSettings): number => numIn(s, 'reds', HD.redsToStart);

/** ROLLS BEFORE ANOTHER RED: the setting, or [2], with Prepare's extra rolls. */
export const rollsPerRedIn = (s: MinigameSettings): number =>
  numIn(s, 'rollsPerRed', HD.rollsPerRed) + prepNumber(s, PREP_ROLLS);

export function newHikerDice(
  options: HikerDiceOptions,
  order: readonly string[],
  pool: readonly string[],
  seed: number,
): HikerDiceState {
  // At least two prize faces to start, so even a purple die leaves one.
  const reds = Math.max(0, Math.min(FACES.length - 2, Math.round(options.reds ?? HD.redsToStart)));
  const rollsPerRed = Math.max(1, Math.round(options.rollsPerRed ?? HD.rollsPerRed));
  return {
    tier: options.tier,
    pool,
    turns: newTurns(order),
    reds,
    rollsPerRed,
    faces: freshDie(reds, hasPurple(0)),
    rolls: 0,
    face: null,
    phase: 'ready',
    phaseTime: 0,
    multiplier: 1,
    pot: {},
    prizes: 0,
    last: null,
    wins: {},
    bust: [],
    wiped: false,
    time: 0,
    over: order.length === 0,
    rng: seedRng(seed),
  };
}

/** How many faces are red now. */
export const redFaces = (s: Pick<HikerDiceState, 'faces'>): number =>
  s.faces.filter((f) => f === 'red').length;

/** ROLL: at the start of a turn or after a prize, while a prize face is left. */
export const canRoll = (s: HikerDiceState): boolean =>
  !s.over &&
  playing(s.turns) &&
  (s.phase === 'ready' || s.phase === 'landed') &&
  s.faces.includes('prize');

/** STOP: only after a roll has landed (everyone who plays rolls at least once). */
export const canStop = (s: HikerDiceState): boolean =>
  !s.over && playing(s.turns) && s.phase === 'landed';

/** The prizes a face gives at a tier, `times` over (×2, ×4). */
export function prizesOf(
  face: PrizeFace,
  tier: Tier,
  times: number,
  rng: RngState,
  pool: readonly string[],
): Prize[] {
  const n = HD.amounts[tier] * times;
  switch (face) {
    case 'item':
      return Array.from({ length: times }, () => ({ kind: 'item', item: 'ofTier' }) as const);
    case 'resource': {
      const id = pick(rng, pool);
      return [{ kind: 'resources', ids: Array.from({ length: n }, () => id) }];
    }
    default:
      return [{ kind: 'stat', stat: face, n }];
  }
}

/** ROLL: the die starts to tumble; where it lands is rolled now. */
export function roll(s: HikerDiceState): HikerDiceState {
  if (!canRoll(s)) return s;
  const rng: RngState = [...s.rng];
  const face = int(rng, 0, FACES.length - 1);
  return { ...s, rng, face, phase: 'rolling', phaseTime: 0, last: null };
}

/** STOP: the pot is banked and the turn ends. */
export function stop(s: HikerDiceState): HikerDiceState {
  if (!canStop(s)) return s;
  const id = current(s.turns)!;
  return { ...s, wins: { ...s.wins, [id]: s.pot }, phase: 'kept', phaseTime: 0 };
}

/** The die lands: a prize, ×2, red or purple. */
function land(s: HikerDiceState): HikerDiceState {
  const i = s.face ?? 0;
  const state = s.faces[i];
  const lost = { pot: {}, prizes: 0, multiplier: 1, phaseTime: 0 };
  if (state === 'purple') return { ...s, ...lost, wins: {}, wiped: true, phase: 'wipe' };
  if (state === 'red') {
    return { ...s, ...lost, bust: [...s.bust, current(s.turns)!], phase: 'bust' };
  }
  const face = FACES[i]!;
  const rng: RngState = [...s.rng];
  let out: HikerDiceState;
  if (face === 'double') {
    out = { ...s, multiplier: Math.min(HD.maxMultiplier, s.multiplier * 2), last: null };
  } else {
    const won = prizesOf(face, s.tier, s.multiplier, rng, s.pool);
    out = {
      ...s,
      rng,
      pot: won.reduce(addPrize, s.pot),
      prizes: s.prizes + 1,
      multiplier: 1,
      last: won,
    };
  }
  const rolls = s.rolls + 1;
  const faces = [...s.faces];
  if (rolls % s.rollsPerRed === 0) turnRightmost(faces, 'red');
  return { ...out, rolls, faces, phase: 'landed', phaseTime: 0 };
}

/** The next hiker's turn with a fresh die, or the end. */
function nextTurn(s: HikerDiceState): HikerDiceState {
  const turns = endTurn(s.turns, true);
  if (allDone(turns)) return { ...s, turns, over: true };
  return {
    ...s,
    turns,
    faces: freshDie(s.reds, hasPurple(turns.at)),
    rolls: 0,
    face: null,
    phase: 'ready',
    phaseTime: 0,
    multiplier: 1,
    pot: {},
    prizes: 0,
    last: null,
  };
}

/** Everyone's turn is over (a wipe out). */
function finishAll(t: Turns): Turns {
  let out = t;
  while (!allDone(out)) out = endTurn(out, true);
  return out;
}

export function tick(s0: HikerDiceState, dt: number): HikerDiceState {
  if (s0.over) return s0;
  const turns = tickTurns(s0.turns, dt);
  const s = {
    ...s0,
    time: s0.time + dt,
    turns,
    phaseTime: playing(turns) ? s0.phaseTime + dt : s0.phaseTime,
  };
  if (!playing(s.turns)) return s;
  if (s.phase === 'rolling' && s.phaseTime >= HD.tumbleSec) return land(s);
  if ((s.phase === 'bust' || s.phase === 'kept') && s.phaseTime >= HD.afterSec) return nextTurn(s);
  if (s.phase === 'wipe' && s.phaseTime >= HD.afterSec) {
    return { ...s, turns: finishAll(s.turns), over: true };
  }
  return s;
}

/** Each hiker's banked winnings (none for anyone after a wipe out). */
export const result = (s: HikerDiceState): MinigameResult =>
  winsResult(s.turns.order, s.wiped ? {} : s.wins);

/** One icon in a pot: a face and how many (a resource also says which). */
export interface PotIcon {
  face: PrizeFace;
  n: number;
  resource?: string;
}

/** A pot as icons with counts, in the faces' order (each resource on its own). */
export function potIcons(w: Win | undefined): PotIcon[] {
  if (!w) return [];
  const out: PotIcon[] = [];
  if (w.items?.length) out.push({ face: 'item', n: w.items.length });
  if (w.energy) out.push({ face: 'energy', n: w.energy });
  if (w.appetite) out.push({ face: 'appetite', n: w.appetite });
  for (const [id, n] of counted(w.resources ?? [])) out.push({ face: 'resource', n, resource: id });
  if (w.morale) out.push({ face: 'morale', n: w.morale });
  return out;
}

/** The pot a hiker shows now: the one being played, or what they banked. */
export function potOf(s: HikerDiceState, id: string): Win | undefined {
  if (s.wiped) return undefined;
  if (!s.over && current(s.turns) === id) return s.pot;
  return s.wins[id];
}
