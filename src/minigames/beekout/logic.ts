/**
 * Honey Beekout (docs/design/47-opportunities-and-new-challenges.md,
 * section 8.2; the changes in 48-hikers-games-and-gallery.md, section 6.7):
 * Breakout with a bee for the ball.
 *
 * - **The party shares one board; each hiker has 3 chances.** Every bee that
 *   drops past the dipper (brick bees too) costs the hiker at the dipper 1
 *   Energy and a chance. At their third the next hiker takes over, with the
 *   board as it is; they're out (stung) and fail.
 * - **Swap bricks:** breaking one passes the dipper to the next hiker at
 *   once. The swapped-out hiker comes back later with the chances they had.
 * - **Bricks:** comb, **honey** (drops a jar to catch), **bee** (lets out a
 *   brick bee: slower, and it flies off after a few hits) and **swap**.
 *   Tougher toward the back: the back rows take 2 hits, then (from Tier III)
 *   3; darker the tougher.
 * - **The clock** is forgiving (60 s), and each jar caught adds 5 s.
 * - **A missed jar:** up to Tier II it turns another brick into a honey
 *   brick. From Tier III nothing grows back; the board has a few spare honey
 *   bricks (3 at III, 1 at IV, none at V), and the game is lost as soon as
 *   there aren't enough left.
 * - **Win:** the tier's honey jars caught; everyone with chances left
 *   passes. **Lose:** the clock runs out, the honey runs short, or everyone's
 *   stung: everyone fails.
 * - Each hit off the dipper speeds the bee up a little. Where it hits the
 *   dipper sets the angle.
 *
 * Pure and seeded. Scene units (320 × 240), y down.
 */
import { BALANCE } from '../../config/balance';
import { nextFloat, pick, seedRng, shuffle } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import { passFailResult } from '../lineup';
import type { MinigameResult, Pay, Tier } from '../types';

const BK = BALANCE.minigames.beekout;
const F = BK.field;
const HANDOFF = BALANCE.minigames.quick.handoffSec;

export type BlockKind = 'comb' | 'honey' | 'bee' | 'swap';

export interface Block {
  x: number;
  y: number;
  kind: BlockKind;
  /** Hits left (up to 3 toward the back). 0: gone. */
  hits: number;
}

export interface Bee {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Waiting on the dipper to launch. */
  held: boolean;
  /** Out of a bee brick: slower, and it flies off after `hitsLeft` more hits. */
  brick?: true;
  hitsLeft?: number;
}

/** Why the party lost. */
export type Loss = 'time' | 'honey' | 'stung';

export type BeekoutEventKind =
  'break' | 'jar' | 'miss' | 'sting' | 'out' | 'bee' | 'flyoff' | 'swap' | 'grow' | 'hit';

export interface BeekoutState {
  tier: Tier;
  /** The line order (for the result and the bottom bar). */
  order: readonly string[];
  /** Who plays: the first at the dipper, the rest waiting their turn (swapped-out hikers go last). */
  queue: string[];
  chances: Record<string, number>;
  /** Bees each hiker dropped (each cost `energyPerDrop`). */
  drops: Record<string, number>;
  /** Hikers with no chances left (stung). */
  out: string[];
  /** Seconds left of the hand-off after a hiker's out ("STUNG! MOM, YOUR TURN"). */
  handoff: number;
  blocks: Block[];
  bees: Bee[];
  jars: { x: number; y: number; block: number }[];
  paddle: number;
  paddleW: number;
  /** Held keys: -1 left, 1 right. */
  dir: number;
  speed: number;
  hits: number;
  caught: number;
  /** The honey jars to catch. */
  need: number;
  /** Seconds left on the clock. */
  clock: number;
  /** When the held bee launches on its own. */
  launchAt: number;
  won: boolean;
  lost: Loss | null;
  events: { at: number; kind: BeekoutEventKind; x: number; y: number }[];
  time: number;
  over: boolean;
  rng: RngState;
  /** Custom hikes' Extra Heart: chances more for each hiker. */
  extraChances?: number;
}

/** The chances each hiker starts with. */
export const chancesOf = (s: Pick<BeekoutState, 'extraChances'>): number =>
  BK.chances + (s.extraChances ?? 0);

const blockW = BK.block.w;
const blockH = BK.block.h;

/** Spare honey bricks on the board (none up to Tier II, where a missed jar grows back). */
export const leewayOf = (tier: Tier): number => (tier > BK.regrowUpTo ? (BK.leeway[tier] ?? 0) : 0);

/** A brick's hits by its row (0: the back): the tier's `three` rows of 3, then `two` rows of 2, then 1. */
export function toughness(tier: Tier, row: number): number {
  const t = BK.tiers[tier];
  return row < t.three ? 3 : row < t.three + t.two ? 2 : 1;
}

function makeBlocks(tier: Tier, rng: RngState): Block[] {
  const t = BK.tiers[tier];
  const spots = Array.from({ length: t.rows * BK.cols }, (_, k) => k);
  const order = shuffle(rng, spots);
  const kinds = new Map<number, BlockKind>();
  const honey = t.honey + leewayOf(tier);
  let at = 0;
  for (const [kind, n] of [
    ['honey', honey],
    ['bee', t.bees],
    ['swap', t.swaps],
  ] as const) {
    order.slice(at, at + n).forEach((k) => kinds.set(k, kind));
    at += n;
  }
  return spots.map((k) => ({
    x: BK.block.left + (k % BK.cols) * (blockW + BK.block.gap),
    y: BK.block.top + Math.floor(k / BK.cols) * (blockH + BK.block.gap),
    kind: kinds.get(k) ?? 'comb',
    hits: toughness(tier, Math.floor(k / BK.cols)),
  }));
}

const heldBee = (s: Pick<BeekoutState, 'paddle'>): Bee => ({
  x: s.paddle,
  y: BK.paddleY - BK.ballR - 1,
  vx: 0,
  vy: 0,
  held: true,
});

export function newBeekout(
  options: { tier: Tier; extraLives?: number },
  order: readonly string[],
  seed: number,
): BeekoutState {
  const rng = seedRng(seed);
  const t = BK.tiers[options.tier];
  const paddle = 160;
  return {
    tier: options.tier,
    order,
    queue: [...order],
    chances: Object.fromEntries(order.map((id) => [id, BK.chances + (options.extraLives ?? 0)])),
    ...(options.extraLives ? { extraChances: options.extraLives } : {}),
    drops: {},
    out: [],
    handoff: 0,
    blocks: makeBlocks(options.tier, rng),
    bees: [heldBee({ paddle })],
    jars: [],
    paddle,
    paddleW: t.paddle,
    dir: 0,
    speed: t.speed,
    hits: 0,
    caught: 0,
    need: t.honey,
    clock: BK.clockSec,
    launchAt: BK.launchSec,
    won: false,
    lost: null,
    events: [],
    time: 0,
    over: order.length === 0,
    rng,
  };
}

/** The hiker at the dipper. */
export const current = (s: BeekoutState): string | undefined => s.queue[0];

/** Whether the hiker at the dipper is playing (not over, not in a hand-off). */
export const playing = (s: BeekoutState): boolean => !s.over && s.handoff <= 0 && !!s.queue.length;

/** The honey jars still to catch. */
export const honeyLeft = (s: BeekoutState): number => Math.max(0, s.need - s.caught);

/** Honey still on its way: honey bricks standing and jars falling. */
const honeyOnBoard = (s: Pick<BeekoutState, 'blocks' | 'jars'>): number =>
  s.blocks.filter((b) => b.kind === 'honey' && b.hits > 0).length + s.jars.length;

/** The bottom bar's word: NOW, WAITING or STUNG, then PASSED or FAILED. */
export function beekoutWord(s: BeekoutState, id: string): string {
  if (s.over) return s.won && !s.out.includes(id) ? 'PASSED' : 'FAILED';
  if (s.out.includes(id)) return 'STUNG';
  return current(s) === id ? 'NOW' : 'WAITING';
}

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
  if (!playing(s) || !s.bees.some((b) => b.held)) return s;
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

/**
 * One bee's step: walls, the dipper, the blocks. Returns the moved bee
 * (null: dropped), and calls `hit` with a block it hit and `dipper` when it
 * bounced off the dipper.
 */
function moveBee(
  s: BeekoutState,
  b: Bee,
  dt: number,
  hit: (k: number) => void,
  dipper: () => void,
): Bee | null {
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
    // Brick bees keep their pace; the bee speeds up a little each time.
    const now = Math.hypot(vx, vy);
    const speed = b.brick
      ? now
      : Math.min(BK.tiers[s.tier].speed * BK.fastest, now * (1 + BK.speedUp));
    const angle = off * (Math.PI / 3);
    dipper();
    return {
      ...b,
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
    return { ...b, x: px, y: py, vx, vy, held: false };
  }
  return { ...b, x, y, vx, vy, held: false };
}

/** Ends the game: won, or lost (and why). */
function finish(s: BeekoutState, won: boolean, lost: Loss | null = null): BeekoutState {
  return { ...s, won, lost, over: true, handoff: 0, dir: 0 };
}

export function tick(s0: BeekoutState, dt: number): BeekoutState {
  if (s0.over) return s0;
  let s: BeekoutState = {
    ...s0,
    time: s0.time + dt,
    handoff: Math.max(0, s0.handoff - dt),
  };
  if (!playing(s)) return s;
  // The clock.
  const clock = s.clock - dt;
  if (clock <= 0) return finish({ ...s, clock: 0 }, false, 'time');
  s = { ...s, clock };
  const rng: RngState = [...s.rng];
  if (s.dir) s = { ...s, paddle: clampPaddle(s, s.paddle + s.dir * BK.paddleSpeed * dt) };
  if (s.bees.some((b) => b.held) && s.time >= s.launchAt) s = launch(s);
  const blocks = s.blocks.map((b) => ({ ...b }));
  const events = s.events.filter((e) => s.time - e.at < 1);
  const jars = [...s.jars];
  const newBees: Bee[] = [];
  let hits = s.hits;
  let drops = 0;
  let swap = false;
  const bees: Bee[] = [];
  for (const b of s.bees) {
    let used = 0;
    const moved = moveBee(
      { ...s, blocks },
      b,
      dt,
      (k) => {
        used++;
        const bl = blocks[k]!;
        bl.hits -= 1;
        if (bl.hits > 0) {
          events.push({ at: s.time, kind: 'hit', x: bl.x + blockW / 2, y: bl.y + blockH / 2 });
          return;
        }
        events.push({ at: s.time, kind: 'break', x: bl.x + blockW / 2, y: bl.y + blockH / 2 });
        if (bl.kind === 'honey') jars.push({ x: bl.x + blockW / 2, y: bl.y + blockH, block: k });
        if (bl.kind === 'swap') swap = true;
        if (bl.kind === 'bee') {
          const a = (nextFloat(rng) - 0.5) * 1.2;
          const v = s.speed * BK.brickBee.speed;
          newBees.push({
            x: bl.x + blockW / 2,
            y: bl.y + blockH + 4,
            vx: Math.sin(a) * v,
            vy: Math.cos(a) * v,
            held: false,
            brick: true,
            hitsLeft: BK.brickBee.hits,
          });
          events.push({ at: s.time, kind: 'bee', x: bl.x + blockW / 2, y: bl.y });
        }
      },
      () => {
        used++;
        hits++;
      },
    );
    if (!moved) {
      if (!b.held) drops++;
      continue;
    }
    // A brick bee flies off after a few hits.
    const left = moved.brick ? (moved.hitsLeft ?? 0) - used : undefined;
    if (left !== undefined && left <= 0) {
      events.push({ at: s.time, kind: 'flyoff', x: moved.x, y: moved.y });
      continue;
    }
    bees.push(left !== undefined ? { ...moved, hitsLeft: left } : moved);
  }
  bees.push(...newBees);
  // Jars fall; the dipper catches them (more time on the clock).
  let caught = s.caught;
  let clockNow = s.clock;
  const falling = [];
  for (const j of jars) {
    const y = j.y + BK.jarSpeed * dt;
    if (y >= BK.paddleY && j.y < BK.paddleY && Math.abs(j.x - s.paddle) <= s.paddleW / 2 + 4) {
      caught++;
      clockNow += BK.jarSec;
      events.push({ at: s.time, kind: 'jar', x: j.x, y: BK.paddleY });
    } else if (y > F.bottom) {
      events.push({ at: s.time, kind: 'miss', x: j.x, y: F.bottom });
      // Up to Tier II: another brick turns into a honey brick.
      if (s.tier <= BK.regrowUpTo) {
        const others = blocks
          .map((b, k) => ({ b, k }))
          .filter(({ b }) => b.hits > 0 && b.kind !== 'honey');
        const grow = others.length ? pick(rng, others) : undefined;
        if (grow) {
          blocks[grow.k] = { ...grow.b, kind: 'honey' };
          events.push({
            at: s.time,
            kind: 'grow',
            x: grow.b.x + blockW / 2,
            y: grow.b.y + blockH / 2,
          });
        }
      }
    } else falling.push({ ...j, y });
  }
  s = { ...s, rng, blocks, bees, jars: falling, hits, caught, clock: clockNow, events };
  if (s.caught >= s.need) return finish(s, true);
  if (s.caught + honeyOnBoard(s) < s.need) return finish(s, false, 'honey');

  // Each bee that dropped costs the hiker at the dipper a chance (and Energy).
  const id = current(s)!;
  if (drops > 0) {
    const chances = Math.max(0, (s.chances[id] ?? 0) - drops);
    const stung = { at: s.time, kind: 'sting' as const, x: s.paddle, y: BK.paddleY };
    s = {
      ...s,
      chances: { ...s.chances, [id]: chances },
      drops: { ...s.drops, [id]: (s.drops[id] ?? 0) + drops },
      events: [...s.events, stung],
    };
    if (chances <= 0) {
      // Out: the next hiker takes the dipper after a hand-off, with a fresh bee.
      const queue = s.queue.slice(1);
      const out = {
        ...s,
        queue,
        out: [...s.out, id],
        events: [...s.events, { at: s.time, kind: 'out' as const, x: s.paddle, y: BK.paddleY }],
        bees: [],
        dir: 0,
      };
      if (!queue.length) return finish(out, false, 'stung');
      return {
        ...out,
        handoff: HANDOFF,
        bees: [heldBee(out)],
        launchAt: out.time + BK.launchSec + HANDOFF,
      };
    }
  }
  // A swap brick: the next hiker takes the dipper at once; this one goes to the back.
  if (swap && s.queue.length > 1) {
    s = {
      ...s,
      queue: [...s.queue.slice(1), id],
      events: [...s.events, { at: s.time, kind: 'swap', x: s.paddle, y: BK.paddleY }],
    };
  }
  // No bees left: a new one waits on the dipper.
  if (!s.bees.length) s = { ...s, bees: [heldBee(s)], launchAt: s.time + BK.launchSec };
  return s;
}

/**
 * Everyone with chances left passes when the honey's in; else everyone
 * fails. Each hiker pays `energyPerDrop` for every bee they dropped, pass or
 * fail (the card keeps these).
 */
export function result(s: BeekoutState): MinigameResult {
  const pays: Record<string, Pay> = Object.fromEntries(
    s.order
      .filter((id) => (s.drops[id] ?? 0) > 0)
      .map((id) => [id, { energy: s.drops[id]! * BK.energyPerDrop }]),
  );
  return {
    ...passFailResult(s.order, (id) => s.won && !s.out.includes(id)),
    pays,
  };
}
