/**
 * Trail Gauntlet (docs/design/48-hikers-games-and-gallery.md, section 9.10):
 * a challenge, WarioWare on the trail. From Tier III.
 *
 * - **Quick little games in a row** ([5–7] by tier), each a few seconds
 *   ([4 s] at Tier I down to [2.8 s] at Tier V), a little quicker each time.
 *   A word says what to do (SWAT!, CATCH!, JUMP!…), then go.
 * - **The games:** swat the fly (its arrow, or tap it); catch the acorn in
 *   your hat; jump the log; duck the branch; stop the compass on N; mash to
 *   climb; pick the odd berry out; dodge the bee.
 * - **Lives** ([3, 3, 2, 2, 1] by tier): a lost game costs one. Finish the
 *   run with a life left: pass. One hiker at a time.
 *
 * Pure and seeded.
 */
import { BALANCE } from '../../config/balance';
import { int, nextFloat, seedRng, shuffle } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import {
  allDone,
  endTurn,
  newTurns,
  playing,
  quickResult,
  tickTurns,
  type Turns,
} from '../quick/turns';
import type { MinigameResult, Tier } from '../types';

const TG = BALANCE.minigames.trailGauntlet;

export type Kind = 'swat' | 'catch' | 'jump' | 'duck' | 'stop' | 'mash' | 'pick' | 'dodge';
export const KINDS: readonly Kind[] = [
  'swat',
  'catch',
  'jump',
  'duck',
  'stop',
  'mash',
  'pick',
  'dodge',
];
export const PROMPT: Readonly<Record<Kind, string>> = {
  swat: 'SWAT!',
  catch: 'CATCH!',
  jump: 'JUMP!',
  duck: 'DUCK!',
  stop: 'STOP ON N!',
  mash: 'MASH!',
  pick: 'PICK THE ODD ONE!',
  dodge: 'DODGE!',
};
export type Key = 'up' | 'down' | 'left' | 'right' | 'action';

export interface Micro {
  kind: Kind;
  sec: number;
  /** swat: the fly's spot (0 up, 1 right, 2 down, 3 left). pick: the odd berry (0–2). dodge: the bee's lane (0–2). */
  spot: number;
  /** catch: where the acorn falls. */
  x: number;
  /** When the log, branch or bee arrives (seconds into the game). */
  arrive: number;
  /** The compass needle's speed (degrees a second) and start. */
  spin: number;
  start: number;
  // The player's side.
  hat: number;
  lane: number;
  airUntil: number;
  presses: number;
  stopped: number | null;
}

export type Stage = 'prompt' | 'play' | 'result';

export interface GauntletState {
  tier: Tier;
  turns: Turns;
  order: Kind[];
  index: number;
  micro: Micro;
  stage: Stage;
  stageTime: number;
  won: boolean | null;
  lives: number;
  passed: Record<string, boolean>;
  time: number;
  over: boolean;
  rng: RngState;
}

function makeMicro(rng: RngState, kind: Kind, sec: number): Micro {
  return {
    kind,
    sec,
    spot: kind === 'swat' ? int(rng, 0, 3) : int(rng, 0, 2),
    x: 50 + nextFloat(rng) * 220,
    arrive: sec * (0.55 + nextFloat(rng) * 0.2),
    spin: 260 + nextFloat(rng) * 80,
    start: nextFloat(rng) * 360,
    hat: 160,
    lane: 1,
    airUntil: -9,
    presses: 0,
    stopped: null,
  };
}

function run(rng: RngState, tier: Tier): Kind[] {
  const n = TG.tiers[tier].games;
  const out: Kind[] = [];
  while (out.length < n) out.push(...shuffle(rng, KINDS));
  return out.slice(0, n);
}

const secAt = (tier: Tier, index: number) => TG.tiers[tier].sec * TG.quicker ** index;

export function newGauntlet(
  options: { tier: Tier },
  order: readonly string[],
  seed: number,
): GauntletState {
  const rng = seedRng(seed);
  const kinds = run(rng, options.tier);
  return {
    tier: options.tier,
    turns: newTurns(order),
    order: kinds,
    index: 0,
    micro: makeMicro(rng, kinds[0]!, secAt(options.tier, 0)),
    stage: 'prompt',
    stageTime: 0,
    won: null,
    lives: TG.tiers[options.tier].lives,
    passed: {},
    time: 0,
    over: order.length === 0,
    rng,
  };
}

/** The compass needle now (degrees, 0 = north). */
export const needle = (m: Micro, t: number): number => m.stopped ?? (m.start + m.spin * t) % 360;

function judge(s: GauntletState): boolean {
  const m = s.micro;
  const t = s.stageTime;
  switch (m.kind) {
    case 'swat':
    case 'pick':
      return m.presses > 0 && m.stopped === 1;
    case 'catch':
      return Math.abs(m.hat - m.x) < 18;
    case 'jump':
    case 'duck':
      return m.airUntil >= m.arrive && m.airUntil - 0.5 <= m.arrive;
    case 'stop': {
      if (m.stopped === null) return false;
      const off = Math.min(m.stopped % 360, 360 - (m.stopped % 360));
      return off <= 22;
    }
    case 'mash':
      return m.presses >= TG.mash[s.tier];
    case 'dodge':
      return m.lane !== m.spot || t < m.arrive;
  }
}

/** A key (or the matching tap). */
export function press(s: GauntletState, key: Key): GauntletState {
  if (s.over || !playing(s.turns) || s.stage !== 'play') return s;
  const m = { ...s.micro };
  const t = s.stageTime;
  switch (m.kind) {
    case 'swat': {
      if (m.presses) return s;
      const dirs: Key[] = ['up', 'right', 'down', 'left'];
      m.presses = 1;
      m.stopped = dirs[m.spot] === key ? 1 : 0;
      return { ...s, micro: m };
    }
    case 'pick': {
      if (m.presses) return s;
      const pos: Partial<Record<Key, number>> = { left: 0, down: 1, up: 1, action: 1, right: 2 };
      if (pos[key] === undefined) return s;
      m.presses = 1;
      m.stopped = pos[key] === m.spot ? 1 : 0;
      return { ...s, micro: m };
    }
    case 'catch':
      if (key === 'left') m.hat = Math.max(20, m.hat - 24);
      else if (key === 'right') m.hat = Math.min(300, m.hat + 24);
      else return s;
      return { ...s, micro: m };
    case 'jump':
      if ((key !== 'action' && key !== 'up') || t < m.airUntil) return s;
      return { ...s, micro: { ...m, airUntil: t + 0.5 } };
    case 'duck':
      if (key !== 'down' || t < m.airUntil) return s;
      return { ...s, micro: { ...m, airUntil: t + 0.5 } };
    case 'stop':
      if (key !== 'action' || m.stopped !== null) return s;
      return { ...s, micro: { ...m, stopped: needle(m, t) } };
    case 'mash':
      if (key !== 'action') return s;
      return { ...s, micro: { ...m, presses: m.presses + 1 } };
    case 'dodge':
      if (key === 'up') m.lane = Math.max(0, m.lane - 1);
      else if (key === 'down') m.lane = Math.min(2, m.lane + 1);
      else return s;
      return { ...s, micro: m };
  }
}

/** The hat follows the pointer (Catch!). */
export function hatTo(s: GauntletState, x: number): GauntletState {
  if (s.over || s.stage !== 'play' || s.micro.kind !== 'catch') return s;
  return { ...s, micro: { ...s.micro, hat: Math.max(20, Math.min(300, x)) } };
}

function nextTurn(s: GauntletState): GauntletState {
  const id = s.turns.order[s.turns.at]!;
  const turns = endTurn(s.turns, s.passed[id] ?? false);
  if (allDone(turns)) return { ...s, turns, over: true };
  const rng: RngState = [...s.rng];
  const kinds = run(rng, s.tier);
  return {
    ...s,
    rng,
    turns,
    order: kinds,
    index: 0,
    micro: makeMicro(rng, kinds[0]!, secAt(s.tier, 0)),
    stage: 'prompt',
    stageTime: 0,
    won: null,
    lives: TG.tiers[s.tier].lives,
  };
}

export function tick(s0: GauntletState, dt: number): GauntletState {
  if (s0.over) return s0;
  const s = { ...s0, time: s0.time + dt, turns: tickTurns(s0.turns, dt) };
  if (!playing(s.turns)) return s;
  const t = s.stageTime + dt;
  const id = s.turns.order[s.turns.at]!;
  if (s.stage === 'prompt')
    return t >= TG.promptSec ? { ...s, stage: 'play', stageTime: 0 } : { ...s, stageTime: t };
  if (s.stage === 'play') {
    const m = s.micro;
    // Some games are settled before the clock runs out.
    const early =
      (m.kind === 'mash' && m.presses >= TG.mash[s.tier]) ||
      ((m.kind === 'swat' || m.kind === 'pick') && m.presses > 0) ||
      (m.kind === 'stop' && m.stopped !== null) ||
      ((m.kind === 'jump' || m.kind === 'duck' || m.kind === 'dodge') && t >= m.arrive + 0.15);
    if (t < m.sec && !early) return { ...s, stageTime: t };
    const won = judge({ ...s, stageTime: t });
    const lives = won ? s.lives : s.lives - 1;
    return { ...s, stage: 'result', stageTime: 0, won, lives };
  }
  if (t < TG.resultSec) return { ...s, stageTime: t };
  if (s.lives <= 0) return nextTurn({ ...s, passed: { ...s.passed, [id]: false } });
  const index = s.index + 1;
  if (index >= s.order.length) return nextTurn({ ...s, passed: { ...s.passed, [id]: true } });
  const rng: RngState = [...s.rng];
  return {
    ...s,
    rng,
    index,
    micro: makeMicro(rng, s.order[index]!, secAt(s.tier, index)),
    stage: 'prompt',
    stageTime: 0,
    won: null,
  };
}

/** Which way a key the bot or a tap would press for the odd one, and so on. */
export const pickKey = (spot: number): Key => (['left', 'down', 'right'] as const)[spot]!;
export const swatKey = (spot: number): Key => (['up', 'right', 'down', 'left'] as const)[spot]!;

export const result = (s: GauntletState): MinigameResult =>
  quickResult(s.turns.order, (id) => s.passed[id] === true);
