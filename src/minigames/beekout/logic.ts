/**
 * Beekout (docs/design/47-opportunities-and-new-challenges.md, section
 * 8.2): Breakout with a bee for the ball.
 *
 * - **The party shares one board, and each hiker is a life:** the hiker at
 *   the honey dipper plays until their bee drops past it; then they're
 *   stung (they fail) and the next hiker takes over, with the board as it is.
 * - **Blocks:** comb breaks in one hit; **honey** blocks drop a honey jar to
 *   catch with the dipper (a missed jar's block grows back); **bee** blocks
 *   let out another bee (when the last bee drops, the hiker's stung; extra
 *   bees that drop on their own don't count); **hard comb** (Tier IV) takes
 *   two hits.
 * - **Win:** every honey jar caught. Everyone not stung passes.
 *   **Lose:** everyone stung.
 * - Each hit off the dipper speeds the bee up a little. Where it hits the
 *   dipper sets the angle.
 *
 * Pure and seeded. Scene units (320 × 240), y down.
 */
import { BALANCE } from '../../config/balance';
import { nextFloat, seedRng, shuffle } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import {
  allDone,
  current,
  endTurn,
  newTurns,
  playing,
  quickResult,
  tickTurns,
  type Turns,
} from '../quick/turns';
import type { MinigameResult, Tier } from '../types';

const BK = BALANCE.minigames.beekout;
const F = BK.field;

export type BlockKind = 'comb' | 'honey' | 'bee' | 'hard';

export interface Block {
  x: number;
  y: number;
  kind: BlockKind;
  /** Hits left (2 for hard comb). 0: gone. */
  hits: number;
}

export interface Bee {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Waiting on the dipper to launch. */
  held: boolean;
}

export interface BeekoutState {
  tier: Tier;
  turns: Turns;
  blocks: Block[];
  bees: Bee[];
  jars: { x: number; y: number; block: number }[];
  regrow: { block: number; at: number }[];
  paddle: number;
  paddleW: number;
  /** Held keys: -1 left, 1 right. */
  dir: number;
  speed: number;
  hits: number;
  caught: number;
  /** When the held bee launches on its own. */
  launchAt: number;
  stung: string[];
  won: boolean;
  events: { at: number; kind: 'break' | 'jar' | 'miss' | 'sting' | 'bee'; x: number; y: number }[];
  time: number;
  over: boolean;
  rng: RngState;
}

const blockW = BK.block.w;
const blockH = BK.block.h;

function makeBlocks(tier: Tier, rng: RngState): Block[] {
  const t = BK.tiers[tier];
  const spots = Array.from({ length: t.rows * BK.cols }, (_, k) => k);
  const order = shuffle(rng, spots);
  const kinds = new Map<number, BlockKind>();
  order.slice(0, t.honey).forEach((k) => kinds.set(k, 'honey'));
  order.slice(t.honey, t.honey + t.bees).forEach((k) => kinds.set(k, 'bee'));
  order.slice(t.honey + t.bees, t.honey + t.bees + t.hard).forEach((k) => kinds.set(k, 'hard'));
  return spots.map((k) => {
    const kind = kinds.get(k) ?? 'comb';
    return {
      x: BK.block.left + (k % BK.cols) * (blockW + BK.block.gap),
      y: BK.block.top + Math.floor(k / BK.cols) * (blockH + BK.block.gap),
      kind,
      hits: kind === 'hard' ? 2 : 1,
    };
  });
}

const heldBee = (s: Pick<BeekoutState, 'paddle'>): Bee => ({
  x: s.paddle,
  y: BK.paddleY - BK.ballR - 1,
  vx: 0,
  vy: 0,
  held: true,
});

export function newBeekout(
  options: { tier: Tier },
  order: readonly string[],
  seed: number,
): BeekoutState {
  const rng = seedRng(seed);
  const t = BK.tiers[options.tier];
  const paddle = 160;
  return {
    tier: options.tier,
    turns: newTurns(order),
    blocks: makeBlocks(options.tier, rng),
    bees: [heldBee({ paddle })],
    jars: [],
    regrow: [],
    paddle,
    paddleW: t.paddle,
    dir: 0,
    speed: t.speed,
    hits: 0,
    caught: 0,
    launchAt: BK.launchSec,
    stung: [],
    won: false,
    events: [],
    time: 0,
    over: order.length === 0,
    rng,
  };
}

/** The honey left to collect: honey blocks standing, jars falling, and blocks growing back. */
export const honeyLeft = (s: BeekoutState): number =>
  s.blocks.filter((b) => b.kind === 'honey' && b.hits > 0).length + s.jars.length + s.regrow.length;

const clampPaddle = (s: BeekoutState, x: number) =>
  Math.max(F.left + s.paddleW / 2, Math.min(F.right - s.paddleW / 2, x));

/** The pointer: the dipper follows it. */
export const aim = (s: BeekoutState, x: number): BeekoutState =>
  s.over ? s : { ...s, paddle: clampPaddle(s, x) };

/** Held keys: -1 left, 1 right, 0 neither. */
export const steer = (s: BeekoutState, dir: number): BeekoutState => ({
  ...s,
  dir: Math.sign(dir),
});

/** Launches a bee waiting on the dipper. */
export function launch(s: BeekoutState): BeekoutState {
  if (s.over || !playing(s.turns) || !s.bees.some((b) => b.held)) return s;
  const rng: RngState = [...s.rng];
  const a = (nextFloat(rng) - 0.5) * 0.8;
  return {
    ...s,
    rng,
    bees: s.bees.map((b) =>
      b.held ? { ...b, held: false, vx: Math.sin(a) * s.speed, vy: -Math.cos(a) * s.speed } : b,
    ),
  };
}

/** One bee's step: walls, the dipper, the blocks. Returns the moved bee (null: dropped) and what it hit. */
function moveBee(s: BeekoutState, b: Bee, dt: number, hit: (k: number) => void): Bee | null {
  if (b.held) return { ...b, x: s.paddle, y: BK.paddleY - BK.ballR - 1 };
  const r = BK.ballR;
  let { x, y, vx, vy } = b;
  const px = x;
  const py = y;
  x += vx * dt;
  y += vy * dt;
  if (x < F.left + r) {
    x = F.left + r;
    vx = Math.abs(vx);
  }
  if (x > F.right - r) {
    x = F.right - r;
    vx = -Math.abs(vx);
  }
  if (y < F.top + r) {
    y = F.top + r;
    vy = Math.abs(vy);
  }
  // The dipper.
  if (
    vy > 0 &&
    py + r <= BK.paddleY &&
    y + r >= BK.paddleY &&
    Math.abs(x - s.paddle) <= s.paddleW / 2 + r
  ) {
    const off = Math.max(-1, Math.min(1, (x - s.paddle) / (s.paddleW / 2)));
    const speed = Math.min(
      BK.tiers[s.tier].speed * BK.fastest,
      Math.hypot(vx, vy) * (1 + BK.speedUp),
    );
    const angle = off * (Math.PI / 3);
    return {
      x,
      y: BK.paddleY - r,
      vx: Math.sin(angle) * speed,
      vy: -Math.cos(angle) * speed,
      held: false,
    };
  }
  if (y > F.bottom) return null;
  // The blocks: the first one it's in, bounced off the side it came through.
  for (let k = 0; k < s.blocks.length; k++) {
    const bl = s.blocks[k]!;
    if (bl.hits <= 0) continue;
    if (x + r < bl.x || x - r > bl.x + blockW || y + r < bl.y || y - r > bl.y + blockH) continue;
    const wasBeside = px + r <= bl.x || px - r >= bl.x + blockW;
    if (wasBeside) vx = -vx;
    else vy = -vy;
    hit(k);
    return { x: px, y: py, vx, vy, held: false };
  }
  return { x, y, vx, vy, held: false };
}

export function tick(s0: BeekoutState, dt: number): BeekoutState {
  if (s0.over) return s0;
  let s: BeekoutState = { ...s0, time: s0.time + dt, turns: tickTurns(s0.turns, dt) };
  if (!playing(s.turns)) return s;
  const rng: RngState = [...s.rng];
  if (s.dir) s = { ...s, paddle: clampPaddle(s, s.paddle + s.dir * BK.paddleSpeed * dt) };
  if (s.bees.some((b) => b.held) && s.time >= s.launchAt) s = launch(s);
  const blocks = s.blocks.map((b) => ({ ...b }));
  const events = s.events.filter((e) => s.time - e.at < 1);
  const jars = [...s.jars];
  const newBees: Bee[] = [];
  let hits = s.hits;
  const bees: Bee[] = [];
  for (const b of s.bees) {
    const moved = moveBee({ ...s, blocks }, b, dt, (k) => {
      const bl = blocks[k]!;
      bl.hits -= 1;
      if (bl.hits > 0) return;
      events.push({ at: s.time, kind: 'break', x: bl.x + blockW / 2, y: bl.y + blockH / 2 });
      if (bl.kind === 'honey') jars.push({ x: bl.x + blockW / 2, y: bl.y + blockH, block: k });
      if (bl.kind === 'bee') {
        const a = (nextFloat(rng) - 0.5) * 1.2;
        newBees.push({
          x: bl.x + blockW / 2,
          y: bl.y + blockH + 4,
          vx: Math.sin(a) * s.speed,
          vy: Math.cos(a) * s.speed,
          held: false,
        });
        events.push({ at: s.time, kind: 'bee', x: bl.x + blockW / 2, y: bl.y });
      }
    });
    if (moved && !b.held && moved.vy < 0 && b.vy > 0 && moved.y >= BK.paddleY - BK.ballR - 1)
      hits++;
    if (moved) bees.push(moved);
  }
  bees.push(...newBees);
  // Jars fall; the dipper catches them; a missed one's block grows back.
  let caught = s.caught;
  let regrow = s.regrow.filter((r) => {
    if (s.time - r.at < BK.regrowSec) return true;
    blocks[r.block] = { ...blocks[r.block]!, hits: 1 };
    return false;
  });
  const falling = [];
  for (const j of jars) {
    const y = j.y + BK.jarSpeed * dt;
    if (y >= BK.paddleY && j.y < BK.paddleY && Math.abs(j.x - s.paddle) <= s.paddleW / 2 + 4) {
      caught++;
      events.push({ at: s.time, kind: 'jar', x: j.x, y: BK.paddleY });
    } else if (y > F.bottom) {
      regrow = [...regrow, { block: j.block, at: s.time }];
      events.push({ at: s.time, kind: 'miss', x: j.x, y: F.bottom });
    } else falling.push({ ...j, y });
  }
  s = { ...s, rng, blocks, bees, jars: falling, regrow, hits, caught, events };
  if (honeyLeft(s) === 0) return win(s);
  // The last bee dropped: this hiker's stung, and the next one takes the dipper.
  if (!s.bees.length) {
    const id = current(s.turns)!;
    const turns = endTurn(s.turns, false);
    const out = {
      ...s,
      turns,
      stung: [...s.stung, id],
      events: [...s.events, { at: s.time, kind: 'sting' as const, x: s.paddle, y: BK.paddleY }],
    };
    if (allDone(turns)) return { ...out, over: true };
    return {
      ...out,
      bees: [heldBee(out)],
      launchAt: out.time + BK.launchSec + turns.handoff,
      dir: 0,
    };
  }
  return s;
}

/** All the honey's in: everyone not stung passes, the game's over. */
function win(s: BeekoutState): BeekoutState {
  const done = Object.fromEntries(s.turns.order.map((id) => [id, !s.stung.includes(id)]));
  return {
    ...s,
    won: true,
    over: true,
    turns: { ...s.turns, done, at: s.turns.order.length, handoff: 0 },
  };
}

/** Stung hikers fail (the card's stings); the rest pass if the honey's all in. */
export const result = (s: BeekoutState): MinigameResult =>
  quickResult(s.turns.order, (id) => s.won && !s.stung.includes(id));
