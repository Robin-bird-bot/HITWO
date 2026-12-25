/**
 * Floor Is Lava (docs/design/47-opportunities-and-new-challenges.md,
 * section 8.7): a platformer up the inside of a cinder cone while the lava
 * rises. A passing challenge, Lava Lands only.
 *
 * - **One hiker at a time** climbs; the lava starts below each one and
 *   rises at the tier's pace. After a hiker reaches the rim, the next climbs
 *   new ledges, with new bats (57-minigame-changes.md, section 6); after the
 *   lava catches one, the next climbs the same ledges, to learn from them.
 * - **Controls:** left and right, and jump. A jump pressed a moment early,
 *   or just after stepping off a ledge, still counts. Ledges are one-way:
 *   jump up through them, land on top.
 * - **Pass:** reach the rim. **Fail:** the lava catches you (go back, and
 *   Burning).
 * - **By tier:** a taller climb and faster lava; crumbling ledges (Tier
 *   II); sliding and spiked ledges (Tier III); lava bursts and erupting
 *   rocks (Tier IV); and the hot floor (Tier V): faster, and harder to stop.
 * - **Spiked ledges** (48-hikers-games-and-gallery.md, section 6.1): their
 *   spikes pop out and back in; touching them bounces the hiker up and off.
 * - **Erupting rocks:** slow rocks thrown up from the lava; a hit knocks the
 *   hiker a few hiker-widths away.
 * - **Rocks to throw** (52-gallery-dodge-biome-games-and-muffin.md, section
 *   6), from Tier II: E throws one on an arc through the pointer when it's
 *   in range ([140]), else as far as it goes toward it; unlimited, with a
 *   [0.8 s] cooldown. They fall away and never hurt the hiker.
 * - **Things to throw them at:** bats flap left and right at a set height
 *   (Tier II+), embers float up from the lava toward the hiker (III+), and
 *   crows dive from above toward the hiker (IV+). A rock hit takes 1 health;
 *   at 0 they poof away for good. Touching one knocks the hiker like an
 *   erupting rock, and costs nothing else.
 *
 * Pure and seeded. World units, y down: the rim is at 0, the base at
 * `height`.
 *
 * Online (88-minigames-online.md, section 3) a hiker from each player climbs
 * at once (`climbers`), over the same lava. They share the ledges (a ledge
 * one crumbles is gone for everyone), the bats, embers, crows and rocks, and
 * pass through each other. Embers and crows go for the nearest climber. Once
 * everyone has reached the rim or been caught, the lava starts over for each
 * player's next hiker: on new ledges if anyone made it, else the same ones.
 */
import { BALANCE } from '../../config/balance';
import { nextFloat, seedRng } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import { seatsIn } from '../online';
import { passingResult } from '../passing';
import { allDone, endTurn, newTurns, playing, tickTurns, type Turns } from '../quick/turns';
import type { SharedRules } from '../shared';
import type { MinigameResult, Tier } from '../types';

const FL = BALANCE.minigames.floorIsLava;
const ONLINE = BALANCE.online.minigames.floorIsLava;
/** After the rim or the lava, how it went shows this long (s). */
const STAGE_SEC = 1.4;

export interface Ledge {
  /** Its left end and top at rest, and its width. */
  x: number;
  y: number;
  w: number;
  crumbles: boolean;
  moves: boolean;
  /** Spikes that pop out and back in (Tier III and up). */
  spikes: boolean;
  phase: number;
}

/** A rock thrown up from the lava (Tier IV and up). */
export interface Rock {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

/** A rock the hiker threw (52, section 6). */
export interface Thrown {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** When it was thrown (turn time). */
  at: number;
}

export type FoeKind = 'bat' | 'ember' | 'crow';

/** A bat, an ember or a crow (52, section 6). */
export interface Foe {
  kind: FoeKind;
  x: number;
  y: number;
  /** A bat's speed across (units a second, its sign the way it's going). */
  vx: number;
  health: number;
  /** When a rock last hit it (turn time), for a flash. */
  hitAt: number;
  /** When it came (turn time): one that came after a touch isn't held by the rest. */
  bornAt?: number;
}

export type Stage = 'climb' | 'rim' | 'caught';

/** Online: what's one player's own: their hikers' turns, and the one climbing. */
export type Climber = Pick<
  FloorIsLavaState,
  | 'turns'
  | 'stage'
  | 'stageTime'
  | 'x'
  | 'y'
  | 'vx'
  | 'vy'
  | 'on'
  | 'airTime'
  | 'jumpAt'
  | 'dir'
  | 'knock'
  | 'throwAt'
  | 'touchedAt'
>;

export interface FloorIsLavaState {
  tier: Tier;
  turns: Turns;
  height: number;
  ledges: Ledge[];
  stage: Stage;
  stageTime: number;
  /** The hiker's feet (middle), speed, and the ledge they stand on (-1: in the air). */
  x: number;
  y: number;
  vx: number;
  vy: number;
  on: number;
  /** Since leaving the ground, and since jump was pressed (for the forgiving jump). */
  airTime: number;
  jumpAt: number;
  /** Held: -1 left, 1 right, 0 neither. */
  dir: number;
  lava: number;
  /** Ledges that have crumbled, and when each started to (turn time). */
  crumbling: Record<number, number>;
  /** Crumbled ledges that came back, and when (turn time), for the fade-in (50, section 4). */
  back: Record<number, number>;
  /** Lava bursts: where, and when they started (turn time). */
  bursts: { x: number; at: number }[];
  nextBurst: number;
  rocks: Rock[];
  nextRock: number;
  /**
   * Knocked by spikes or a rock: pushed sideways at `vx` until `until` (or
   * landing), with no control. Off spikes it ends once the hiker is clear
   * of the ledge (`clearX`), so they can steer onto one below. `at` and `by`:
   * the last knock, for the sound.
   */
  knock: {
    until: number;
    vx: number;
    at: number;
    by: 'spike' | 'rock' | 'foe';
    clearX?: number;
  } | null;
  /** Rocks the hiker threw, and when they can throw the next (turn time). */
  thrown: Thrown[];
  throwAt: number;
  /** Bats, embers and crows now; where the bats start each turn (the same for every hiker). */
  foes: Foe[];
  batsAt: Foe[];
  nextEmber: number;
  nextCrow: number;
  /** When a foe last touched the hiker (turn time). */
  touchedAt: number;
  /** Foes that poofed away: where, and when (turn time), for the screen. */
  poofs: { x: number; y: number; at: number }[];
  /** How many rocks have hit a foe (all game), for the sound. */
  hits: number;
  turnTime: number;
  outcomes: Record<string, 'rim' | 'caught'>;
  time: number;
  over: boolean;
  rng: RngState;
  /** Online: each player's climber, by seat (the same fields above aren't used; see `viewOf`). */
  climbers?: Readonly<Record<number, Climber>>;
}

/** What's a player's own in a game seen as theirs (`viewOf`). */
const ownOf = (s: FloorIsLavaState): Climber => ({
  turns: s.turns,
  stage: s.stage,
  stageTime: s.stageTime,
  x: s.x,
  y: s.y,
  vx: s.vx,
  vy: s.vy,
  on: s.on,
  airTime: s.airTime,
  jumpAt: s.jumpAt,
  dir: s.dir,
  knock: s.knock,
  throwAt: s.throwAt,
  touchedAt: s.touchedAt,
});

/** The game as one player has it: online, with their climber as the hiker. */
export const viewOf = (s: FloorIsLavaState, seat: number): FloorIsLavaState =>
  s.climbers?.[seat] ? { ...s, ...s.climbers[seat] } : s;

/** What a player's own view came to, back in everyone's game. */
const putBack = (s: FloorIsLavaState, seat: number, v: FloorIsLavaState): FloorIsLavaState => ({
  ...v,
  ...ownOf(s),
  climbers: { ...s.climbers, [seat]: ownOf(v) },
});

/** Online: the players with a hiker in this climb (at the rim or caught, too), in seat order. */
export const seatsUp = (s: FloorIsLavaState): number[] =>
  Object.keys(s.climbers ?? {})
    .map(Number)
    .filter((seat) => !allDone(s.climbers![seat]!.turns));

/** Online: the players whose hiker is still climbing. */
export const seatsClimbing = (s: FloorIsLavaState): number[] =>
  seatsUp(s).filter((seat) => s.climbers![seat]!.stage === 'climb');

const right = FL.left + FL.width;
const TH = FL.throwing;
const FO = FL.foes;

/** The bats for a climb: spread up its band, each at its own height, going one way or the other. */
function makeBats(tier: Tier, height: number, rng: RngState): Foe[] {
  const n = FO.tiers[tier].bats;
  const [lo, hi] = FO.bat.band;
  const slot = (hi - lo) / Math.max(1, n);
  return Array.from({ length: n }, (_, k) => {
    const f = lo + slot * (k + (1 - FO.bat.jitter) / 2 + nextFloat(rng) * FO.bat.jitter);
    return {
      kind: 'bat' as const,
      x: FL.left + FO.r + nextFloat(rng) * (FL.width - FO.r * 2),
      y: Math.round(height * (1 - f)),
      vx: (nextFloat(rng) < 0.5 ? -1 : 1) * FO.bat.speed,
      health: FO.tiers[tier].health,
      hitAt: -9,
    };
  });
}

/** Whether rocks can be thrown at this tier (from Tier II). */
export const throwsAt = (tier: Tier): boolean => tier >= TH.fromTier;

/** Whether the hiker can throw a rock now: the tier allows it, they're climbing, and it's cooled down. */
export const canThrow = (s: FloorIsLavaState): boolean =>
  throwsAt(s.tier) && !s.over && playing(s.turns) && s.stage === 'climb' && s.turnTime >= s.throwAt;

/** Where a throw leaves from: the hiker's hands. */
export const handOf = (s: Pick<FloorIsLavaState, 'x' | 'y'>): { x: number; y: number } => ({
  x: s.x,
  y: s.y - FL.hikerH,
});

/**
 * A throw toward a point: on an arc through it when it's within range, else
 * through the point as far as a throw goes toward it. With no point, up and
 * ahead the way the hiker faces. Returns the rock's speed and its flight
 * time to the aim.
 */
export function throwToward(
  s: Pick<FloorIsLavaState, 'x' | 'y' | 'vx'>,
  aim: { x: number; y: number } | null,
): { vx: number; vy: number; sec: number; aim: { x: number; y: number } } {
  const from = handOf(s);
  const ahead = s.vx < 0 ? -1 : 1;
  const want = aim ?? {
    x: from.x + ahead * TH.range * TH.noAim,
    y: from.y - TH.range * TH.noAim,
  };
  let dx = want.x - from.x;
  let dy = want.y - from.y;
  const dist = Math.hypot(dx, dy);
  if (dist > TH.range) {
    dx = (dx / dist) * TH.range;
    dy = (dy / dist) * TH.range;
  }
  const sec = Math.max(TH.minSec, Math.hypot(dx, dy) / TH.speed);
  return {
    vx: dx / sec,
    vy: dy / sec - (TH.gravity * sec) / 2,
    sec,
    aim: { x: from.x + dx, y: from.y + dy },
  };
}

/** E (or a tap): throw a rock toward the point (world units), if the hiker can. */
export function throwRock(
  s: FloorIsLavaState,
  aim: { x: number; y: number } | null,
): FloorIsLavaState {
  if (!canThrow(s)) return s;
  const from = handOf(s);
  const t = throwToward(s, aim);
  return {
    ...s,
    thrown: [...s.thrown, { x: from.x, y: from.y, vx: t.vx, vy: t.vy, at: s.turnTime }],
    throwAt: s.turnTime + TH.cooldownSec,
  };
}

/** A thrown rock's spot `sec` after it leaves the hands. */
export const thrownAt = (r: Thrown, sec: number): { x: number; y: number } => ({
  x: r.x + r.vx * sec,
  y: r.y + r.vy * sec + (TH.gravity * sec * sec) / 2,
});

type Chased = Pick<FloorIsLavaState, 'x' | 'y' | 'touchedAt'>;

/** Online: the climber a foe goes for, the nearest. */
function nearestTo(climbers: Readonly<Record<number, Climber>>, f: Foe): Chased | undefined {
  let best: Chased | undefined;
  let bestD = Infinity;
  for (const c of Object.values(climbers)) {
    const d = Math.hypot(c.x - f.x, c.y - FL.hikerH / 2 - f.y);
    if (c.stage !== 'climb' || allDone(c.turns) || d >= bestD) continue;
    best = c;
    bestD = d;
  }
  return best;
}

/** How a foe is moving now (units a second): bats across, embers and crows toward the hiker. */
export function foeVelocity(
  game: Chased & Pick<FloorIsLavaState, 'turnTime' | 'climbers'>,
  f: Foe,
): { vx: number; vy: number } {
  if (f.kind === 'bat') return { vx: f.vx, vy: 0 };
  const near = game.climbers ? nearestTo(game.climbers, f) : game;
  if (!near) return { vx: 0, vy: 0 };
  const s = { ...near, turnTime: game.turnTime };
  const resting = s.turnTime - s.touchedAt < FO.restSec && (f.bornAt ?? -Infinity) <= s.touchedAt;
  if (resting) return { vx: 0, vy: 0 };
  const speed = f.kind === 'ember' ? FO.ember.speed : FO.crow.speed;
  const dx = s.x - f.x;
  const dy = s.y - FL.hikerH / 2 - f.y;
  const d = Math.hypot(dx, dy);
  return d < 1 ? { vx: 0, vy: 0 } : { vx: (dx / d) * speed, vy: (dy / d) * speed };
}

function makeLedges(tier: Tier, height: number, rng: RngState): Ledge[] {
  const t = FL.tiers[tier];
  const span = (a: readonly [number, number]) => a[0] + nextFloat(rng) * (a[1] - a[0]);
  // The base: the whole floor.
  const out: Ledge[] = [
    { x: FL.left, y: height, w: FL.width, crumbles: false, moves: false, spikes: false, phase: 0 },
  ];
  let mid = FL.left + FL.width / 2;
  let y = height;
  const add = (top: number) => {
    const w = span(FL.ledge.w);
    mid = Math.max(
      FL.left + w / 2,
      Math.min(right - w / 2, mid + (nextFloat(rng) * 2 - 1) * FL.ledge.dx),
    );
    const special = nextFloat(rng);
    out.push({
      x: mid - w / 2,
      y: top,
      w,
      crumbles: special < t.crumble,
      moves: special >= t.crumble && special < t.crumble + t.moving,
      spikes: special >= t.crumble + t.moving && special < t.crumble + t.moving + t.spikes,
      phase: nextFloat(rng) * Math.PI * 2,
    });
  };
  for (;;) {
    const next = y - span(FL.ledge.gapY);
    if (next < FL.ledge.gapY[0]) break;
    add(next);
    y = next;
  }
  // The last step to the rim is never more than a jump.
  if (y > FL.ledge.gapY[1]) add(y / 2);
  // The rim.
  out.push({
    x: FL.left,
    y: 0,
    w: FL.width,
    crumbles: false,
    moves: false,
    spikes: false,
    phase: 0,
  });
  return out;
}

/** Where a spiked ledge is in its cycle, 0 to 1 (its own offset from `phase`). */
const spikeCycle = (l: Ledge, turnTime: number): number => {
  const p = turnTime / FL.spike.cycleSec + l.phase / (Math.PI * 2);
  return p - Math.floor(p);
};

/** Whether a spiked ledge's spikes are out (they bounce whoever touches them). */
export const spikesOut = (l: Ledge, turnTime: number): boolean =>
  l.spikes && spikeCycle(l, turnTime) < FL.spike.outShare;

/**
 * How far the spikes show, 0 to 1: all the way while out, their tips
 * (rising to a third) just before they pop, none otherwise.
 */
export function spikeHeight(l: Ledge, turnTime: number): number {
  if (!l.spikes) return 0;
  const c = spikeCycle(l, turnTime);
  if (c < FL.spike.outShare) return 1;
  const toPop = (1 - c) * FL.spike.cycleSec;
  return toPop < FL.spike.warnSec ? (1 - toPop / FL.spike.warnSec) / 3 : 0;
}

/** A ledge's left end now (moving ones slide back and forth). */
export function ledgeX(l: Ledge, turnTime: number): number {
  if (!l.moves) return l.x;
  const x = l.x + Math.sin((turnTime / FL.move.sec) * Math.PI * 2 + l.phase) * FL.move.amp;
  return Math.max(FL.left, Math.min(right - l.w, x));
}

/** Whether a ledge is still there (a crumbling one is gone once it's crumbled). */
export const ledgeThere = (s: FloorIsLavaState, k: number): boolean =>
  s.crumbling[k] === undefined || s.turnTime - s.crumbling[k]! < FL.crumbleSec;

function startTurn(s: FloorIsLavaState): FloorIsLavaState {
  return {
    ...s,
    stage: 'climb',
    stageTime: 0,
    x: FL.left + 24,
    y: s.height,
    vx: 0,
    vy: 0,
    on: 0,
    airTime: 0,
    jumpAt: -9,
    dir: 0,
    lava: s.height + FL.lavaStart,
    crumbling: {},
    back: {},
    bursts: [],
    nextBurst: 2,
    rocks: [],
    nextRock: FL.rocks.everySec[0],
    knock: null,
    turnTime: 0,
    thrown: [],
    throwAt: 0,
    foes: s.batsAt.map((b) => ({ ...b })),
    nextEmber: FO.tiers[s.tier].emberSec * FO.firstShare,
    nextCrow: FO.tiers[s.tier].crowSec * FO.firstShare,
    touchedAt: -9,
    poofs: [],
  };
}

/** Online: the lava starts over, with each player's next hiker side by side at the bottom. */
function startAll(s0: FloorIsLavaState): FloorIsLavaState {
  const s = startTurn(s0);
  const climbers = Object.fromEntries(
    Object.entries(s.climbers!).map(([seat, c], k) => [
      seat,
      { ...ownOf(s), turns: c.turns, x: s.x + k * ONLINE.apart },
    ]),
  );
  return { ...s, climbers };
}

export function newFloorIsLava(
  options: {
    tier: Tier;
    height?: number;
    /** Online: each hiker's player's seat. */
    seats?: Readonly<Record<string, number>>;
  },
  order: readonly string[],
  seed: number,
): FloorIsLavaState {
  const rng = seedRng(seed);
  const height = options.height ?? FL.tiers[options.tier].height;
  const ledges = makeLedges(options.tier, height, rng);
  const { seats } = options;
  const s = startTurn({
    tier: options.tier,
    turns: newTurns(order),
    height,
    ledges,
    batsAt: makeBats(options.tier, height, rng),
    thrown: [],
    throwAt: 0,
    foes: [],
    nextEmber: 0,
    nextCrow: 0,
    touchedAt: -9,
    poofs: [],
    hits: 0,
    stage: 'climb',
    stageTime: 0,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    on: 0,
    airTime: 0,
    jumpAt: -9,
    dir: 0,
    lava: 0,
    crumbling: {},
    back: {},
    bursts: [],
    nextBurst: 0,
    rocks: [],
    nextRock: 0,
    knock: null,
    turnTime: 0,
    outcomes: {},
    time: 0,
    over: order.length === 0,
    rng,
  });
  if (!seats) return s;
  const climbers = Object.fromEntries(
    seatsIn(seats).map((seat) => [
      seat,
      { ...ownOf(s), turns: newTurns(order.filter((id) => seats[id] === seat)) },
    ]),
  );
  return startAll({ ...s, climbers });
}

/** Holding left (-1), right (1) or neither (0). */
export const steer = (s: FloorIsLavaState, dir: number): FloorIsLavaState =>
  s.dir === dir ? s : { ...s, dir: Math.sign(dir) };

/** Jump pressed. */
export const jump = (s: FloorIsLavaState): FloorIsLavaState =>
  s.over || !playing(s.turns) || s.stage !== 'climb' ? s : { ...s, jumpAt: s.turnTime };

function finish(s: FloorIsLavaState, how: 'rim' | 'caught'): FloorIsLavaState {
  const id = s.turns.order[s.turns.at]!;
  return { ...s, stage: how, stageTime: 0, outcomes: { ...s.outcomes, [id]: how } };
}

export function tick(s0: FloorIsLavaState, dt: number): FloorIsLavaState {
  if (s0.over) return s0;
  if (s0.climbers) return tickAll(s0, dt);
  let s: FloorIsLavaState = { ...s0, time: s0.time + dt, turns: tickTurns(s0.turns, dt) };
  if (!playing(s.turns)) return s;
  if (s.stage !== 'climb') {
    const t = s.stageTime + dt;
    if (t < STAGE_SEC) return { ...s, stageTime: t };
    const turns = endTurn(s.turns, s.stage === 'rim');
    if (allDone(turns)) return { ...s, turns, over: true };
    if (s.stage === 'caught') return startTurn({ ...s, turns });
    // Reached the rim: new ledges and bats for the next hiker, from the game's RNG.
    return startTurn(newClimb({ ...s, turns }));
  }
  s = climb(rise(s, dt), dt);
  if (atRim(s)) return finish(s, 'rim');
  s = worldStep(s, dt);
  s = touchedByFoe(hitByRocks(s));
  return inLava(s) ? finish(s, 'caught') : s;
}

/** New ledges and bats, from the game's RNG. */
function newClimb(s: FloorIsLavaState): FloorIsLavaState {
  const rng: RngState = [...s.rng];
  const ledges = makeLedges(s.tier, s.height, rng);
  return { ...s, rng, ledges, batsAt: makeBats(s.tier, s.height, rng) };
}

/** Time passes, and the lava rises. */
const rise = (s: FloorIsLavaState, dt: number): FloorIsLavaState => ({
  ...s,
  turnTime: s.turnTime + dt,
  lava: s.lava - FL.tiers[s.tier].lava * dt,
});

const atRim = (s: FloorIsLavaState): boolean => s.on === s.ledges.length - 1;

/** The lava has the hiker, or a burst of it. */
const inLava = (s: FloorIsLavaState): boolean =>
  s.y >= s.lava - 1 ||
  s.bursts.some((b) => {
    const age = s.turnTime - b.at;
    if (age > FL.burst.sec) return false;
    const top = s.lava - Math.sin((age / FL.burst.sec) * Math.PI) * FL.burst.up;
    return Math.abs(b.x - s.x) < 7 && s.y >= top;
  });

/** Online: everyone still climbing moves, then the one lava and everything in it. */
function tickAll(s0: FloorIsLavaState, dt: number): FloorIsLavaState {
  const climbers = Object.fromEntries(
    Object.entries(s0.climbers!).map(([seat, c]) => [
      seat,
      {
        ...c,
        turns: tickTurns(c.turns, dt),
        ...(c.stage === 'climb' ? {} : { stageTime: c.stageTime + dt }),
      },
    ]),
  );
  let s: FloorIsLavaState = { ...s0, time: s0.time + dt, climbers };
  const up = seatsUp(s);
  if (up.some((seat) => !playing(climbers[seat]!.turns))) return s;
  if (!seatsClimbing(s).length)
    return up.every((seat) => climbers[seat]!.stageTime >= STAGE_SEC) ? nextClimb(s) : s;
  s = rise(s, dt);
  for (const seat of seatsClimbing(s)) {
    const others = seatsClimbing(s).filter((o) => o !== seat);
    const v = climb(
      viewOf(s, seat),
      dt,
      others.map((o) => s.climbers![o]!),
    );
    s = putBack(s, seat, atRim(v) ? finish(v, 'rim') : v);
  }
  s = worldStep(s, dt);
  for (const seat of seatsClimbing(s)) {
    const v = touchedByFoe(hitByRocks(viewOf(s, seat)));
    s = putBack(s, seat, inLava(v) ? finish(v, 'caught') : v);
  }
  return s;
}

/** Online: everyone's done with this climb: on to each player's next hiker, or it's over. */
function nextClimb(s: FloorIsLavaState): FloorIsLavaState {
  const up = seatsUp(s);
  const made = up.some((seat) => s.climbers![seat]!.stage === 'rim');
  const climbers = { ...s.climbers };
  for (const seat of up) {
    const c = climbers[seat]!;
    climbers[seat] = { ...c, turns: endTurn(c.turns, c.stage === 'rim') };
  }
  const next = { ...s, climbers };
  if (!seatsUp(next).length) return { ...next, over: true };
  return startAll(made ? newClimb(next) : next);
}

/** The hiker runs, jumps, falls and lands. `others`: online, who else is on the ledges. */
function climb(s: FloorIsLavaState, dt: number, others: readonly Climber[] = []): FloorIsLavaState {
  const tier = FL.tiers[s.tier];
  const { turnTime } = s;
  // Running: toward the held side; on the hot floor faster and slippier.
  const run = FL.run * (tier.hot ? FL.hot.run : 1);
  const accel = FL.accel * (tier.hot ? FL.hot.accel : 1);
  const want = s.dir * run;
  const dv = Math.max(-accel * dt, Math.min(accel * dt, want - s.vx));
  // Knocked: pushed, with no control, until it wears off.
  const k = s.knock;
  const clear = k?.clearX !== undefined && (k.vx > 0 ? s.x >= k.clearX : s.x <= k.clearX);
  let knock = k && turnTime < k.until && !clear ? k : null;
  let vx = knock ? knock.vx : s.vx + dv;
  // Jumping: from the ground, or just after leaving it.
  let vy = s.vy;
  let on = s.on;
  let airTime = on >= 0 ? 0 : s.airTime + dt;
  let jumpAt = s.jumpAt;
  if (!knock && turnTime - jumpAt <= FL.bufferSec && (on >= 0 || airTime <= FL.coyoteSec)) {
    vy = -FL.jumpV;
    on = -1;
    airTime = FL.coyoteSec + 1;
    jumpAt = -9;
  }
  // Standing on a ledge: carried by a moving one, dropped by a crumbled one.
  let x = s.x;
  const y = s.y;
  const crumbling = { ...s.crumbling };
  if (on >= 0) {
    const l = s.ledges[on]!;
    x += ledgeX(l, turnTime) - ledgeX(l, s.turnTime);
    if (l.crumbles && crumbling[on] === undefined) crumbling[on] = turnTime;
    const lx = ledgeX(l, turnTime);
    const gone = crumbling[on] !== undefined && turnTime - crumbling[on]! >= FL.crumbleSec;
    if (gone || x < lx - FL.hikerW / 2 || x > lx + l.w + FL.hikerW / 2) on = -1;
  }
  // A crumbled ledge comes back after a while, so falling below them can't
  // leave the climber stuck (Wyatt, Dec 6; 50, section 4). It waits until the
  // climber isn't in its spot, and it can crumble again.
  const back = { ...s.back };
  for (const key of Object.keys(crumbling)) {
    const k = Number(key);
    if (turnTime - crumbling[k]! < FL.crumbleSec + FL.crumbleBackSec || k === on) continue;
    const l = s.ledges[k]!;
    const lx = ledgeX(l, turnTime);
    const clearOf = (h: { x: number; y: number }) =>
      h.x + FL.hikerW / 2 <= lx ||
      h.x - FL.hikerW / 2 >= lx + l.w ||
      h.y <= l.y ||
      h.y - FL.hikerH >= l.y + FL.ledge.h;
    if (!clearOf({ x, y }) || others.some((o) => o.on === k || !clearOf(o))) continue;
    delete crumbling[k];
    back[k] = turnTime;
  }
  if (on < 0) vy += FL.gravity * dt;
  else vy = 0;
  const nx = Math.max(FL.left + FL.hikerW / 2, Math.min(right - FL.hikerW / 2, x + vx * dt));
  if (nx !== x + vx * dt) vx = 0;
  let ny = y + vy * dt;
  // Landing: coming down through a ledge's top.
  if (on < 0 && vy > 0) {
    for (let k = 0; k < s.ledges.length; k++) {
      const l = s.ledges[k]!;
      if (!ledgeThereAt(crumbling, k, turnTime)) continue;
      const lx = ledgeX(l, turnTime);
      if (y <= l.y && ny >= l.y && nx >= lx - FL.hikerW / 2 && nx <= lx + l.w + FL.hikerW / 2) {
        ny = l.y;
        vy = 0;
        on = k;
        // Landing ends a knock.
        if (knock) knock = null;
        break;
      }
    }
  }
  // Spikes out under the feet: bounced up and off, away from the ledge's middle.
  if (on >= 0 && spikesOut(s.ledges[on]!, turnTime)) {
    const l = s.ledges[on]!;
    const lx = ledgeX(l, turnTime);
    const mid = lx + l.w / 2;
    const away = nx === mid ? s.dir || 1 : Math.sign(nx - mid);
    const clearX = away > 0 ? lx + l.w + FL.hikerW / 2 + 1 : lx - FL.hikerW / 2 - 1;
    vy = -FL.spike.bounceV;
    on = -1;
    airTime = FL.coyoteSec + 1;
    vx = away * FL.spike.push;
    knock = { until: turnTime + FL.spike.sec, vx, at: turnTime, by: 'spike', clearX };
  }
  return { ...s, x: nx, y: ny, vx, vy, on, airTime, jumpAt, crumbling, back, knock };
}

/** Everything in the shaft but the hiker, one step. */
function worldStep(s0: FloorIsLavaState, dt: number): FloorIsLavaState {
  let s = s0;
  const tier = FL.tiers[s.tier];
  const { turnTime } = s;
  // Lava bursts (Tier IV and up).
  if (tier.bursts && turnTime >= s.nextBurst) {
    const rng: RngState = [...s.rng];
    const span = FL.burst.everySec;
    s = {
      ...s,
      rng,
      bursts: [
        ...s.bursts.filter((b) => turnTime - b.at < FL.burst.sec),
        { x: FL.left + nextFloat(rng) * FL.width, at: turnTime },
      ],
      nextBurst: turnTime + span[0] + nextFloat(rng) * (span[1] - span[0]),
    };
  }
  // Erupting rocks (Tier IV and up): thrown up slowly, falling back in.
  if (tier.rocks) s = rocksStep(s, dt, turnTime);
  // Rocks the hiker threw, and the bats, embers and crows (52, section 6).
  return foesStep(s, dt, turnTime);
}

function rocksStep(s0: FloorIsLavaState, dt: number, turnTime: number): FloorIsLavaState {
  const R = FL.rocks;
  let s = s0;
  if (turnTime >= s.nextRock) {
    const rng: RngState = [...s.rng];
    const rock: Rock = {
      x: FL.left + R.r + nextFloat(rng) * (FL.width - R.r * 2),
      y: s.lava,
      vx: (nextFloat(rng) * 2 - 1) * R.vx,
      vy: -(R.vy[0] + nextFloat(rng) * (R.vy[1] - R.vy[0])),
    };
    const span = R.everySec;
    s = {
      ...s,
      rng,
      rocks: [...s.rocks, rock],
      nextRock: turnTime + span[0] + nextFloat(rng) * (span[1] - span[0]),
    };
  }
  const rocks: Rock[] = [];
  for (const r0 of s.rocks) {
    let x = r0.x + r0.vx * dt;
    let rvx = r0.vx;
    if (x < FL.left + R.r || x > right - R.r) {
      rvx = -rvx;
      x = Math.max(FL.left + R.r, Math.min(right - R.r, x));
    }
    const r: Rock = { x, y: r0.y + r0.vy * dt, vx: rvx, vy: r0.vy + R.gravity * dt };
    // Back into the lava: gone.
    if (r.vy > 0 && r.y > s.lava + R.r) continue;
    rocks.push(r);
  }
  return { ...s, rocks };
}

/** A rock touching the hiker knocks them, and is gone. */
function hitByRocks(s: FloorIsLavaState): FloorIsLavaState {
  const hit = s.rocks.filter((r) => touches(s, r.x, r.y, FL.rocks.r));
  const last = hit.at(-1);
  if (!last) return s;
  const rocks = s.rocks.filter((r) => !hit.includes(r));
  return { ...s, rocks, ...knocked(s, last.x, last.vx, s.turnTime, 'rock') };
}

/** Whether something round (`r`) at (x, y) touches the hiker. */
const touches = (s: FloorIsLavaState, x: number, y: number, r: number): boolean =>
  Math.abs(x - s.x) < FL.hikerW / 2 + r && y > s.y - FL.hikerH - r && y < s.y + r;

/** Knocked a few widths away from something at `fromX` (an erupting rock's knock), with a hop. */
function knocked(
  s: FloorIsLavaState,
  fromX: number,
  fromVx: number,
  turnTime: number,
  by: 'rock' | 'foe',
): Pick<FloorIsLavaState, 'knock' | 'vx' | 'vy' | 'on' | 'airTime'> {
  const R = FL.rocks;
  const away = fromX === s.x ? Math.sign(fromVx) || 1 : Math.sign(s.x - fromX);
  const vx = (away * R.knock.dist) / R.knock.sec;
  return {
    vx,
    vy: -R.knock.hop,
    on: -1,
    airTime: FL.coyoteSec + 1,
    knock: { until: turnTime + R.knock.sec, vx, at: turnTime, by },
  };
}

/**
 * The thrown rocks and the foes, one step: rocks fly and fall away; a rock
 * that reaches a foe takes 1 health (at 0 it poofs); new embers and crows
 * come on their waits; foes move.
 */
function foesStep(s0: FloorIsLavaState, dt: number, turnTime: number): FloorIsLavaState {
  let s = s0;
  const ft = FO.tiers[s.tier];
  // New embers (from the lava) and crows (from the rim), each on its wait.
  if (ft.emberSec > 0 && turnTime >= s.nextEmber) {
    const rng: RngState = [...s.rng];
    const ember: Foe = {
      kind: 'ember',
      x: FL.left + FO.r + nextFloat(rng) * (FL.width - FO.r * 2),
      y: s.lava - FO.r,
      vx: 0,
      health: ft.health,
      hitAt: -9,
      bornAt: turnTime,
    };
    s = { ...s, rng, foes: [...s.foes, ember], nextEmber: s.nextEmber + ft.emberSec };
  }
  if (ft.crowSec > 0 && turnTime >= s.nextCrow) {
    const rng: RngState = [...s.rng];
    const crow: Foe = {
      kind: 'crow',
      x: FL.left + FO.r + nextFloat(rng) * (FL.width - FO.r * 2),
      y: FO.crow.top,
      vx: 0,
      health: ft.health,
      hitAt: -9,
      bornAt: turnTime,
    };
    s = { ...s, rng, foes: [...s.foes, crow], nextCrow: s.nextCrow + ft.crowSec };
  }
  // Foes move: bats back and forth between the walls; embers and crows toward the hiker.
  let foes = s.foes.map((f) => {
    const v = foeVelocity(s, f);
    let x = f.x + v.vx * dt;
    let vx = f.vx;
    if (f.kind === 'bat' && (x < FL.left + FO.r || x > right - FO.r)) {
      vx = -vx;
      x = Math.max(FL.left + FO.r, Math.min(right - FO.r, x));
    }
    return { ...f, x, y: f.y + v.vy * dt, vx };
  });
  // The lava takes any it reaches.
  foes = foes.filter((f) => f.y < s.lava);
  // Thrown rocks fly; a hit takes 1 health.
  const poofs = s.poofs.filter((p) => turnTime - p.at < FO.poofSec);
  const thrown: Thrown[] = [];
  let hits = s.hits;
  for (const r0 of s.thrown) {
    let r: Thrown = {
      ...r0,
      x: r0.x + r0.vx * dt,
      y: r0.y + r0.vy * dt + (TH.gravity * dt * dt) / 2,
      vy: r0.vy + TH.gravity * dt,
    };
    // A wall stops it, and it drops down the wall.
    if (r.x < FL.left + TH.r || r.x > right - TH.r)
      r = { ...r, x: Math.max(FL.left + TH.r, Math.min(right - TH.r, r.x)), vx: 0 };
    const gone = r.y > s.lava || turnTime - r.at > TH.fallSec;
    if (gone) continue;
    const k = foes.findIndex((f) => Math.hypot(f.x - r.x, f.y - r.y) <= FO.r + TH.r);
    if (k < 0) {
      thrown.push(r);
      continue;
    }
    const f = foes[k]!;
    hits += 1;
    if (f.health <= 1) {
      poofs.push({ x: f.x, y: f.y, at: turnTime });
      foes = foes.filter((_, i) => i !== k);
    } else
      foes = foes.map((g, i) => (i === k ? { ...g, health: g.health - 1, hitAt: turnTime } : g));
  }
  return { ...s, foes, thrown, poofs, hits };
}

/** A foe touching the hiker knocks them (not again until the foes have rested). */
function touchedByFoe(s: FloorIsLavaState): FloorIsLavaState {
  const { turnTime } = s;
  if (turnTime - s.touchedAt < FO.restSec) return s;
  const f = s.foes.find((g) => touches(s, g.x, g.y, FO.r));
  return f ? { ...s, ...knocked(s, f.x, f.vx, turnTime, 'foe'), touchedAt: turnTime } : s;
}

const ledgeThereAt = (crumbling: Record<number, number>, k: number, t: number): boolean =>
  crumbling[k] === undefined || t - crumbling[k]! < FL.crumbleSec;

/** Reached the rim: moves on. Caught: goes back (and Burning). */
export function result(s: FloorIsLavaState): MinigameResult {
  const order = s.turns.order;
  return passingResult(
    order,
    s.tier,
    order.filter((id) => s.outcomes[id] === 'rim'),
    {},
  );
}

/** What a player does: runs a way (or stops), jumps, or throws a rock toward a spot (up and ahead with none). */
export type LavaAction = { dir: number } | 'jump' | { throw: { x: number; y: number } | null };

const doIt = (s: FloorIsLavaState, a: LavaAction): FloorIsLavaState =>
  a === 'jump' ? jump(s) : 'throw' in a ? throwRock(s, a.throw) : steer(s, a.dir);

export const FLOOR_IS_LAVA_RULES: SharedRules<FloorIsLavaState, LavaAction> = {
  sec: 1 / 120,
  step: tick,
  act(s, a, seat) {
    if (!s.climbers) return doIt(s, a);
    if (!seatsUp(s).includes(seat)) return s;
    const v = viewOf(s, seat);
    const out = doIt(v, a);
    return out === v ? s : putBack(s, seat, out);
  },
  over: (s) => s.over,
};
