/**
 * Cocoa Counter, rebuilt (docs/design/50-gallery-mode-fixes-and-new-looks.md,
 * section 6; the kitchen and its brewers are 52-gallery-dodge-biome-games-
 * and-muffin.md, section 7; one shift for the party, colored patrons, prizes
 * per hiker and the chef are 53-dec-7-fixes-games-and-dodge-weather.md,
 * section 18): an opportunity, a movement game in a ski-lodge cocoa bar.
 *
 * - **The room:** counters run left to right, from the door to the kitchen's
 *   rail. Patrons come in at the door and walk toward the rail, each wishing
 *   for one kind of cocoa, either of two, any, or several (50, section 6.4).
 * - **The kitchen:** the open floor right of the rail. WASD or the arrows
 *   walk the hiker anywhere in it ([70] units/s); on a phone a finger drags
 *   them. The brewers stand in its corners, 2 up top and 2 below: kind 1 top
 *   left, 2 top right, 3 bottom left, 4 bottom right, only the first `kinds`
 *   of them. The hiker walks around them.
 * - **E does everything,** by where the hiker stands: near a brewer with
 *   cocoa, take 1 mug onto the tray ([4] mugs, first in, first out); near a
 *   dry brewer, hold E to brew faster; at a counter's end, slide the tray's
 *   first mug.
 * - **Brewers** hold [5, 5, 4, 4, 3] mugs by tier and start a shift full
 *   (Claude's call). One that runs dry brews a full batch in [6] s, ×[3] as
 *   fast while E is held there; then it's full again.
 * - **One shift for the whole party** (53, section 18): [60] s, plus [20] s
 *   for each hiker after the first. The first hiker in line works it
 *   (Claude's call). Patrons keep coming all shift; at most [6] cold ones
 *   are in at once, plus [3] for each hiker after the first (Wyatt, Dec 7).
 * - **Patrons wear the hikers' colors** (a scarf and hat), dealt in shuffled
 *   rounds so each hiker gets as many as the others (within one).
 * - **Serving:** a mug slides down the counter. The first patron it reaches
 *   who wants that kind takes it. A patron served right (a "several" one
 *   once they have every mug) counts for the hiker in their color.
 * - **A miss:** a mug nobody takes falls off at the door end, or a patron
 *   reaches the rail still cold. [3] misses end the shift, plus [1] for each
 *   hiker after the first (Claude's call: one a [20] s of shift), and so does
 *   the clock.
 * - **Winnings per hiker,** by the patrons in their color served right, each
 *   step adding to the last: [2] a resource bundle and Morale; [4] Energy and
 *   [5] caps too; the top step (by tier, only in reach for a hiker on their
 *   own) an item a tier up, more resources and party XP.
 * - **The chef** (Tier IV and up) walks the kitchen between [4] spots round
 *   its middle and stands at each for [2–3] s. The hiker can't walk through
 *   him; walking to a point (a finger, the bot) goes around him. His spots
 *   keep clear of the brewers' fronts and the counters' ends, so he never
 *   blocks one completely. He waits rather than walk into the hiker.
 * - **Pass and play** (72-pass-and-play.md, sections 7.3 and 7.4): the shift
 *   is cut into the players' parts (`coop`). In a part the player's first
 *   hiker works it, only patrons in their color come in, and the café and
 *   its misses are as for a party of their hikers (Claude's call): running
 *   out of misses skips the rest of the part. A player's hikers share one
 *   color, so they count together (`teams`): the prize steps are the sum of
 *   their hikers' (each step × their hikers), and each of them wins the
 *   step they reach. At a part's end the patrons go (cold ones are no
 *   misses; the served were already counted) and so do the mugs on the
 *   counters, so only the next player's colors are in the café; the game
 *   stands still until the handoff's CONTINUE; the kitchen (the tray, the
 *   brewers, the chef) goes on as it was.
 * - **Online** (88-minigames-online.md, section 3): everyone works the one
 *   shift, all of it, each player with their first hiker, their own tray and
 *   their own E (`servers`). The brewers, the counters and the misses are
 *   shared, and patrons in every color come in, a little more often with
 *   more players. Hikers pass through each other; the chef waits for anyone
 *   in his way. A player's hikers count together, as in pass and play.
 *
 * Pure and seeded.
 */
import { BALANCE } from '../../config/balance';
import { int, nextFloat, seedRng, shuffle } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import { seatsIn } from '../online';
import type { SharedRules } from '../shared';
import type { MinigameResult, Tier, Win } from '../types';
import { addPrize, someResources, winsResult, type Prize } from '../prizes/prizes';
import { RESOURCES } from '../../content/resources';
import { cutPart, inPart, newRun, partIndexAt, teamsOf, type CoopRun, type Side } from '../coop';

const CC = BALANCE.minigames.cocoaCounter;
const PZ = BALANCE.minigames.prizes;
const ONLINE = BALANCE.online.minigames.cocoaCounter;

// ── The room, in scene units (320 × 240; the mock-ups' pixels) ─────────────

/**
 * The counters run from the door end (x = DOOR) to the kitchen's rail
 * (x = END). Claude's call: the mock-up's rail, rounded, so the kitchen has
 * room to walk.
 */
export const DOOR = 34;
export const END = 200;
/** A patron is this wide; they come in at x = ENTER (their left edge). */
export const PATRON_W = 24;
export const ENTER = 10;
/** A mug is this wide. It meets a patron this far in from their left edge. */
export const MUG_W = 7;
const MEET = 14;
/** The first counter's top and the last one's, the others evenly between. */
export const FIRST_Y = 74;
export const LAST_Y = 154;

/** The kitchen's floor, right of the rail (the room layer's checkered floor). */
export const KITCHEN = { left: END + 3, right: 320, top: 44, bottom: 196 } as const;
/** The hiker's feet stay this far from the kitchen's sides and the brewers (half their width). */
export const HIKER_HALF = 8;
/** How high and low the hiker's feet go: the wall's foot, and the play area's bottom. */
export const FEET = {
  left: KITCHEN.left + HIKER_HALF,
  right: KITCHEN.right - HIKER_HALF,
  top: 60,
  bottom: 192,
} as const;
/** The brewers' feet go this far past their tops and bottoms, so the hiker stands clear of them. */
const BREWER_FOOT = 2;
/** Where the hiker stands to use a brewer: this far out from its front. */
const FRONT = 4;
/**
 * Walking to a point, a hiker who gets less than this share of a step
 * nearer (pressed against the chef or a brewer, creeping along it) is stuck.
 */
const STUCK = 0.2;

/** A brewer's size (the layer's). */
export const BREWER_W = 29;
export const BREWER_H = 28;
/**
 * Each kind's brewer (its top-left), 2 up top and 2 below (section 7):
 * Classic top left, Marshmallow top right, Peppermint bottom left, Mint
 * bottom right.
 */
export const BREWER_AT: readonly { x: number; y: number }[] = [
  { x: 232, y: 46 },
  { x: 276, y: 46 },
  { x: 232, y: 167 },
  { x: 276, y: 167 },
];
/** Whether a kind's brewer is up top (its front faces down). */
export const upTop = (kind: number): boolean => kind < 2;

/** The kinds, in order (52, section 7): Classic, Marshmallow, Peppermint, Mint. */
export const KIND_COUNT = BREWER_AT.length;

/** A counter's top. */
export function counterY(i: number, counters: number): number {
  if (counters <= 1) return Math.round((FIRST_Y + LAST_Y) / 2);
  return Math.round(FIRST_Y + ((LAST_Y - FIRST_Y) * i) / (counters - 1));
}

// ── The chef (Tier IV and up) ──────────────────────────────────────────────

/** Half the chef's width (his sprite is 14 wide, like the hiker's body). */
export const CHEF_HALF = 7;
/** The hiker's feet stay this far above or below the chef's (his footprint's half depth). */
export const CHEF_DEPTH = 5;
/**
 * His spots sit evenly round this middle, this far out (from the top,
 * clockwise): between the brewers' rows and between their columns, so his
 * footprint never reaches a brewer's front or a counter's end (Claude's call).
 */
export const CHEF_MID = { x: 268, y: 120 } as const;
export const CHEF_R = { x: 29, y: 30 } as const;

/** The chef's spots: `n` of them round the kitchen's middle, the first at the top. */
export function chefSpots(n: number = CC.chef.spots): Point[] {
  const count = Math.max(1, Math.round(n));
  return Array.from({ length: count }, (_, k) => {
    const a = -Math.PI / 2 + (2 * Math.PI * k) / count;
    return {
      x: Math.round(CHEF_MID.x + CHEF_R.x * Math.cos(a)),
      y: Math.round(CHEF_MID.y + CHEF_R.y * Math.sin(a)),
    };
  });
}

/** The chef's spots, as balance sets them. */
export const CHEF_SPOTS: readonly Point[] = chefSpots();

/** Whether the chef comes at this tier. */
export const chefAt = (tier: Tier): boolean => tier >= CC.chef.fromTier;

// ── The party ──────────────────────────────────────────────────────────────

/** The shift's length for a party this big: [60] s, plus [20] s for each hiker after the first. */
export const shiftSecFor = (hikers: number): number =>
  CC.shiftSec + CC.shiftPerHikerSec * Math.max(0, hikers - 1);

/** The most cold patrons in at once: [6], plus [3] for each hiker after the first. */
export const atOnceFor = (hikers: number): number =>
  CC.atOnce + CC.atOncePerHiker * Math.max(0, hikers - 1);

/**
 * The most cold patrons at one counter: `perCounter`, or more when the
 * counters couldn't otherwise hold the party's most at once (a party of 4
 * at 3 counters needs 5 a counter for its 15).
 */
export const perCounterFor = (atOnce: number, counters: number): number =>
  Math.max(CC.perCounter, Math.ceil(atOnce / Math.max(1, counters)));

/** The misses that end the shift: [3], plus [1] for each hiker after the first. */
export const missesFor = (hikers: number): number =>
  CC.misses + CC.missesPerHiker * Math.max(0, hikers - 1);

/** The top prize's step at a tier (the patrons in a hiker's color served right). */
export const topAt = (tier: Tier): number => CC.prizes.top[tier];

/**
 * The prize steps a hiker has reached, 0 to 3. In pass and play a player's
 * `hikers` count together, so each step is the sum of theirs (72, section 7.4).
 */
export function stepFor(served: number, tier: Tier, hikers = 1): 0 | 1 | 2 | 3 {
  const k = Math.max(1, hikers);
  if (served >= topAt(tier) * k) return 3;
  if (served >= CC.prizes.at[1] * k) return 2;
  if (served >= CC.prizes.at[0] * k) return 1;
  return 0;
}

/** The top prize's item: a tier above the challenge's, Tier IV at most. */
export const itemTierFor = (tier: Tier): number =>
  Math.min(BALANCE.opportunities.itemTierMax, tier + 1);

/**
 * What a hiker's serving wins, each step adding to the last (53, section 18):
 * a resource bundle and Morale; then Energy and caps; then an item a tier up,
 * more resources and party XP. The resources come from `pool`.
 */
export function prizesFor(
  served: number,
  tier: Tier,
  rng: RngState,
  pool: readonly string[],
  hikers = 1,
): Prize[] {
  const step = stepFor(served, tier, hikers);
  const P = CC.prizes;
  const out: Prize[] = [];
  if (step >= 1) {
    out.push(
      { kind: 'resources', ids: someResources(rng, pool, PZ.resources[P.bundle][tier]) },
      { kind: 'stat', stat: 'morale', n: PZ.morale[tier] },
    );
  }
  if (step >= 2) {
    out.push(
      { kind: 'stat', stat: 'energy', n: PZ.stat.medium[tier] },
      { kind: 'caps', n: P.caps },
    );
  }
  if (step >= 3) {
    out.push(
      { kind: 'item', item: 'tierUp', tier: itemTierFor(tier) },
      { kind: 'resources', ids: someResources(rng, pool, PZ.resources[P.extra][tier]) },
      { kind: 'xp', n: P.xpPerTier * tier },
    );
  }
  return out;
}

/** What a hiker's serving wins, as a Win (`hikers`: counting together, in pass and play). */
export const winFor = (
  served: number,
  tier: Tier,
  rng: RngState,
  pool: readonly string[],
  hikers = 1,
): Win => prizesFor(served, tier, rng, pool, hikers).reduce(addPrize, {} as Win);

/**
 * The most patrons of one color that can come in during a shift: every
 * patron as early as the door allows (the first at `firstSec`, then one each
 * shortest wait), dealt evenly among the party. The top step is above this
 * for a party of 4, so four can't reach it; for three it's within this but
 * out of reach in practice (see `prizes` in balance.ts).
 */
export function colorMost(tier: Tier, hikers: number, sec = shiftSecFor(hikers)): number {
  const n = Math.max(1, hikers);
  // (A hair over, so a wait that divides the shift exactly still counts.)
  const waits = (sec - CC.firstSec) / CC.tiers[tier].every[0] + 1e-9;
  const all = sec < CC.firstSec ? 0 : 1 + Math.floor(waits);
  return Math.ceil(all / n);
}

// ── The state ──────────────────────────────────────────────────────────────

export type WishMode = 'one' | 'either' | 'any' | 'several';

/** One kind, either of two (A / B), any (?), or several (A + B, each once). */
export interface Wish {
  mode: WishMode;
  /** The kinds wished for (none for "any"). */
  kinds: readonly number[];
}

export interface Patron {
  id: number;
  counter: number;
  /** The left edge. */
  x: number;
  /** Which patron: a bunny, a fox or a skier. */
  look: number;
  /** The hiker whose color they wear (a scarf and hat): serving them counts for that hiker. */
  owner: string;
  wish: Wish;
  /** The kinds they've taken so far. */
  got: readonly number[];
  state: 'walk' | 'drink' | 'leave';
  t: number;
}

export interface Mug {
  id: number;
  counter: number;
  /** The left edge. */
  x: number;
  kind: number;
  /** Patrons it has already slid past (they didn't want it). */
  passed: readonly number[];
}

export interface Miss {
  counter: number;
  x: number;
  at: number;
  why: 'mug' | 'cold';
}

export interface Brewer {
  kind: number;
  fill: number;
  /** Once it's dry: how far the new batch is brewed, 0 to 1. */
  brew: number;
}

/**
 * A place where E does something: a brewer (its kind) or a counter's end
 * (its index). (x, y) is where the hiker's feet go to use it (the bot and a
 * finger walk there).
 */
export interface Spot {
  what: 'brewer' | 'counter';
  index: number;
  x: number;
  y: number;
}

/** What E would do now. */
export type EUse = 'take' | 'brew' | 'slide';

export interface Point {
  x: number;
  y: number;
}

/** The chef: his feet, the spot he's at or walking to, and how long he still stands there. */
export interface Chef {
  x: number;
  y: number;
  spot: number;
  /** Seconds he still stands at his spot (0: walking to the next). */
  wait: number;
  facing: -1 | 1;
}

/** Online: what's one player's own: their hiker in the kitchen, their tray and their E. */
export type Server = Pick<
  CocoaCounterState,
  'server' | 'x' | 'y' | 'dir' | 'goal' | 'via' | 'facing' | 'holding' | 'tray'
>;

export interface CocoaCounterState {
  tier: Tier;
  counters: number;
  kinds: number;
  /** Mugs a brewer holds. */
  holds: number;
  trayMax: number;
  /** The brewers' fronts, then the counters' ends. */
  spots: readonly Spot[];
  /** Every hiker, in line order: the patrons wear their colors. */
  order: readonly string[];
  /** The hiker who works the shift: the first in line. */
  server: string | undefined;
  /** The resources prizes come from. */
  pool: readonly string[];
  /** The shift's length, s. */
  shiftSec: number;
  /** The most cold patrons in at once. */
  atOnce: number;
  /** The misses that end the shift. */
  missesMax: number;
  /** The hiker's feet. */
  x: number;
  y: number;
  /** The way the held keys walk them, each −1, 0 or 1. */
  dir: { x: -1 | 0 | 1; y: -1 | 0 | 1 };
  /** Where a finger (or the bot) sent them, until they get there. */
  goal: Point | null;
  /** On the way to the goal: a corner past the chef first. */
  via: Point | null;
  /** The way they face. */
  facing: -1 | 1;
  /** E is down. */
  holding: boolean;
  /** By kind. */
  brewers: readonly Brewer[];
  /** Kinds, in the order they were taken: the first goes next. */
  tray: readonly number[];
  patrons: readonly Patron[];
  mugs: readonly Mug[];
  misses: readonly Miss[];
  /** Patrons served right, by the hiker whose color they wore. */
  served: Readonly<Record<string, number>>;
  /** The colors still to deal this round (indexes into `order`). */
  deck: readonly number[];
  /** The chef (Tier IV and up), or none. */
  chef: Chef | null;
  clock: number;
  nextIn: number;
  ids: number;
  shiftOver: boolean;
  endTime: number;
  wins: Record<string, Win>;
  time: number;
  over: boolean;
  /**
   * Pass and play (72, section 7.3): the players' parts of the shift (in
   * seconds gone, `shiftSec - clock`). A new part stands still until the
   * handoff's CONTINUE.
   */
  coop?: CoopRun;
  /** Pass and play (72, section 7.4): each hiker's team, keyed by their player's first hiker. */
  teams?: Readonly<Record<string, string>>;
  /**
   * Pass and play: the misses before this part (`missesMax` is the part's
   * own), and Extra Heart's misses on top of each part's.
   */
  partMisses?: { from: number; extra: number };
  rng: RngState;
  /** Online: each player's, by seat (the same fields above aren't used; see `viewOf`). */
  servers?: Readonly<Record<number, Server>>;
}

/** What's a player's own in a game seen as theirs (`viewOf`). */
const ownOf = (s: CocoaCounterState): Server => ({
  server: s.server,
  x: s.x,
  y: s.y,
  dir: s.dir,
  goal: s.goal,
  via: s.via,
  facing: s.facing,
  holding: s.holding,
  tray: s.tray,
});

/** The game as one player has it: online, with their hiker and their tray. */
export const viewOf = (s: CocoaCounterState, seat: number): CocoaCounterState =>
  s.servers?.[seat] ? { ...s, ...s.servers[seat] } : s;

/** What a player's own view came to, back in everyone's game. */
const putBack = (s: CocoaCounterState, seat: number, v: CocoaCounterState): CocoaCounterState => ({
  ...v,
  ...ownOf(s),
  servers: { ...s.servers, [seat]: ownOf(v) },
});

/** Everyone in the kitchen: the one hiker, or online each player's. */
export const viewsOf = (s: CocoaCounterState): CocoaCounterState[] =>
  s.servers ? Object.keys(s.servers).map((seat) => viewOf(s, Number(seat))) : [s];

/** Mugs a brewer holds at a tier. */
export const holdsAt = (tier: Tier): number => CC.holds[tier];

/** Every patron served right, in all colors. */
export const servedAll = (s: Pick<CocoaCounterState, 'served'>): number =>
  Object.values(s.served).reduce((a, b) => a + b, 0);

/** A hiker's team: their player's hikers in pass and play (72, section 7.4), else just them. */
export const teamOf = (s: Pick<CocoaCounterState, 'order' | 'teams'>, id: string): string[] =>
  s.teams ? s.order.filter((h) => s.teams![h] === s.teams![id]) : [id];

/** The patrons a hiker's team served right, all together. */
export const teamServed = (
  s: Pick<CocoaCounterState, 'order' | 'teams' | 'served'>,
  id: string,
): number => teamOf(s, id).reduce((n, h) => n + (s.served[h] ?? 0), 0);

/** The prize steps a hiker (with their team, in pass and play) has reached. */
export const stepOf = (
  s: Pick<CocoaCounterState, 'order' | 'teams' | 'served' | 'tier'>,
  id: string,
): 0 | 1 | 2 | 3 => stepFor(teamServed(s, id), s.tier, teamOf(s, id).length);

/** The misses so far (in pass and play, in this part). */
export const missesNow = (s: Pick<CocoaCounterState, 'misses' | 'partMisses'>): number =>
  s.misses.length - (s.partMisses?.from ?? 0);

/** The hikers in play: everyone, or in pass and play the part's player's. */
const playing = (s: Pick<CocoaCounterState, 'order' | 'coop'>): readonly string[] =>
  s.coop ? s.order.filter((id) => inPart(s.coop, id)) : s.order;

/** The brewers' fronts (the first `kinds`), then each counter's end. */
export function spotsFor(counters: number, kinds: number): Spot[] {
  const brewers = BREWER_AT.slice(0, kinds).map((b, index): Spot => ({
    what: 'brewer',
    index,
    x: b.x + Math.floor(BREWER_W / 2),
    y: upTop(index) ? b.y + BREWER_H + FRONT : b.y - FRONT,
  }));
  const ends = Array.from({ length: counters }, (_, index): Spot => ({
    what: 'counter',
    index,
    x: FEET.left,
    y: counterY(index, counters),
  }));
  return [...brewers, ...ends];
}

/** Where a shift starts: in front of the Classic brewer (top left). Claude's call. */
const startAt = (spots: readonly Spot[]): Point => {
  const p = spots.find((q) => q.what === 'brewer' && q.index === 0);
  return { x: p?.x ?? FEET.left, y: p?.y ?? FEET.top };
};

const freshBrewers = (kinds: number, holds: number): Brewer[] =>
  Array.from({ length: kinds }, (_, kind) => ({ kind, fill: holds, brew: 0 }));

/** How long the chef stands at a spot: [2–3] s. */
const standFor = (rng: RngState): number => {
  const [lo, hi] = CC.chef.standSec;
  return lo + nextFloat(rng) * (hi - lo);
};

export function newCocoaCounter(
  options: {
    tier: Tier;
    holds?: number;
    trayMax?: number;
    /** The shift's length (the Gallery's), s; the party's size sets it otherwise. */
    time?: number;
    /** The resources prizes come from (the biome's); all of them when not given. */
    pool?: readonly string[];
    /** Custom hikes' Extra Heart: more misses allowed. */
    extraLives?: number;
    /** Pass and play (72, section 7.3): each hiker's player; the shift is split between them. */
    coop?: Readonly<Record<string, Side>>;
    /** Online: each hiker's player's seat. */
    seats?: Readonly<Record<string, number>>;
  },
  order: readonly string[],
  seed: number,
): CocoaCounterState {
  const t = CC.tiers[options.tier];
  const kinds = Math.min(KIND_COUNT, t.kinds);
  const holds = Math.max(1, Math.round(options.holds ?? holdsAt(options.tier)));
  const spots = spotsFor(t.counters, kinds);
  const shiftSec = Math.max(1, options.time ?? shiftSecFor(order.length));
  const rng = seedRng(seed);
  const places = CHEF_SPOTS;
  let chef: Chef | null = null;
  if (chefAt(options.tier) && places.length) {
    const spot = int(rng, 0, places.length - 1);
    chef = { ...places[spot]!, spot, wait: standFor(rng), facing: -1 };
  }
  // Pass and play: the first part's player's hikers are in play.
  const run = options.coop ? newRun(options.coop, shiftSec, order) : undefined;
  const crew = playing({ order, coop: run });
  const extra = options.extraLives ?? 0;
  const s: CocoaCounterState = {
    tier: options.tier,
    counters: t.counters,
    kinds,
    holds,
    trayMax: Math.max(1, Math.round(options.trayMax ?? CC.trayMax)),
    spots,
    order,
    server: crew[0],
    pool: options.pool?.length ? options.pool : RESOURCES.map((r) => r.id),
    shiftSec,
    atOnce: atOnceFor(crew.length),
    missesMax: missesFor(crew.length) + extra,
    ...startAt(spots),
    dir: { x: 0, y: 0 },
    goal: null,
    via: null,
    facing: 1,
    holding: false,
    brewers: freshBrewers(kinds, holds),
    tray: [],
    patrons: [],
    mugs: [],
    misses: [],
    served: Object.fromEntries(order.map((id) => [id, 0])),
    deck: [],
    chef,
    clock: shiftSec,
    nextIn: CC.firstSec,
    ids: 0,
    shiftOver: false,
    endTime: 0,
    wins: {},
    time: 0,
    over: order.length === 0,
    ...(run && options.coop
      ? { coop: run, teams: teamsOf(order, options.coop), partMisses: { from: 0, extra } }
      : {}),
    rng,
  };
  const { seats } = options;
  if (!seats) return s;
  // Online: each player's first hiker, side by side from where a shift starts.
  const servers = Object.fromEntries(
    seatsIn(seats).map((seat, k) => [
      seat,
      { ...ownOf(s), server: order.find((id) => seats[id] === seat), x: s.x + k * ONLINE.apart },
    ]),
  );
  return { ...s, teams: teamsOf(order, seats), servers };
}

/**
 * Pass and play: part `at` starts. Its player's first hiker works the shift,
 * the café and its misses are as for a party of their hikers, the last
 * part's patrons go (walking, sipping or leaving: only this player's colors
 * may be in, and they leave slowly) with no misses, the mugs on the counters
 * go, and the game stands still for the handoff. The kitchen goes on as it
 * was.
 */
function startPart(s: CocoaCounterState, at: number): CocoaCounterState {
  if (!s.coop) return s;
  const coop: CoopRun = { ...s.coop, at, wait: true };
  const crew = playing({ order: s.order, coop });
  const extra = s.partMisses?.extra ?? 0;
  return {
    ...s,
    coop,
    server: crew[0] ?? s.server,
    atOnce: atOnceFor(crew.length),
    missesMax: missesFor(crew.length) + extra,
    partMisses: { from: s.misses.length, extra },
    patrons: [],
    mugs: [],
    deck: [],
    dir: { x: 0, y: 0 },
    goal: null,
    via: null,
    holding: false,
  };
}

/**
 * Pass and play: the part's player is out of misses, so the rest of their
 * part is skipped (the shift is that much shorter) and the next part
 * starts; in the last part, the shift is over.
 */
function partDone(s: CocoaCounterState): CocoaCounterState {
  const run = s.coop;
  if (!run || run.at >= run.parts.length - 1) return endShift(s);
  const { run: cut, by } = cutPart(run, s.shiftSec - s.clock);
  return startPart({ ...s, coop: cut, shiftSec: s.shiftSec - by, clock: s.clock - by }, run.at + 1);
}

// ── Where the hiker is ─────────────────────────────────────────────────────

/** The hiker can act: the shift is on (and, in pass and play, not waiting for the handoff). */
const active = (s: CocoaCounterState): boolean => !s.over && !s.shiftOver && !s.coop?.wait;

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** Whether feet at (x, y) would stand in one of the brewers there. */
export function inBrewer(x: number, y: number, kinds: number): boolean {
  return BREWER_AT.slice(0, kinds).some(
    (b) =>
      x > b.x - HIKER_HALF &&
      x < b.x + BREWER_W + HIKER_HALF &&
      y > b.y - BREWER_FOOT &&
      y < b.y + BREWER_H + BREWER_FOOT,
  );
}

/** Whether the hiker's feet at (x, y) would stand in the chef (with the chef's feet at `c`). */
export function inChef(x: number, y: number, c: Point | null): boolean {
  return !!c && Math.abs(x - c.x) < CHEF_HALF + HIKER_HALF && Math.abs(y - c.y) < CHEF_DEPTH;
}

/** Whether the hiker's feet can't stand at (x, y): a brewer or the chef is there. */
export const blocked = (s: Pick<CocoaCounterState, 'kinds' | 'chef'>, x: number, y: number) =>
  inBrewer(x, y, s.kinds) || inChef(x, y, s.chef);

/**
 * How far the hiker's feet are from a spot's brewer (to its box) or counter's
 * end (from the nearest the feet can stand to it, just inside the rail).
 */
function distanceTo(s: Pick<CocoaCounterState, 'x' | 'y' | 'counters'>, p: Spot): number {
  if (p.what === 'counter') return Math.hypot(s.x - FEET.left, s.y - counterY(p.index, s.counters));
  const b = BREWER_AT[p.index]!;
  const dx = Math.max(b.x - s.x, 0, s.x - (b.x + BREWER_W));
  const dy = Math.max(b.y - s.y, 0, s.y - (b.y + BREWER_H));
  return Math.hypot(dx, dy);
}

/** The spot feet at (x, y) are at: the nearest brewer or counter's end within [14] units, or −1. */
export function spotIndexAt(s: Pick<CocoaCounterState, 'x' | 'y' | 'counters' | 'spots'>): number {
  let best = -1;
  let gap = CC.reach + 1e-9;
  s.spots.forEach((p, k) => {
    const d = distanceTo(s, p);
    if (d < gap) {
      best = k;
      gap = d;
    }
  });
  return best;
}

export const spotAt = (s: CocoaCounterState): Spot | undefined => s.spots[spotIndexAt(s)];

/** What E would do where the hiker stands: take a mug, brew, slide a mug, or nothing. */
export function eDoes(s: CocoaCounterState): EUse | null {
  if (!active(s)) return null;
  const at = spotAt(s);
  if (!at) return null;
  if (at.what === 'counter') return s.tray.length > 0 ? 'slide' : null;
  const b = s.brewers[at.index];
  if (!b) return null;
  if (b.fill <= 0) return 'brew';
  return s.tray.length < s.trayMax ? 'take' : null;
}

/** The brewer being brewed faster now (E held at it while it's dry), or −1. */
export function boostedBrewer(s: CocoaCounterState): number {
  if (!s.holding || !active(s)) return -1;
  const at = spotAt(s);
  if (at?.what !== 'brewer') return -1;
  return (s.brewers[at.index]?.fill ?? 1) <= 0 ? at.index : -1;
}

// ── What the player does ───────────────────────────────────────────────────

/** The walking keys held: each way −1, 0 or 1 (both 0 when let go). */
export function move(s: CocoaCounterState, x: -1 | 0 | 1, y: -1 | 0 | 1): CocoaCounterState {
  if (!active(s)) return s;
  const walking = x !== 0 || y !== 0;
  if (s.dir.x === x && s.dir.y === y && (!walking || s.goal === null)) return s;
  return {
    ...s,
    dir: { x, y },
    goal: walking ? null : s.goal,
    via: walking ? null : s.via,
  };
}

/** Walk to a point and stop there (a finger on a phone, and the bot), around the chef. */
export function walkTo(s: CocoaCounterState, x: number, y: number): CocoaCounterState {
  if (!active(s)) return s;
  const goal = { x: clamp(x, FEET.left, FEET.right), y: clamp(y, FEET.top, FEET.bottom) };
  if (s.goal && s.goal.x === goal.x && s.goal.y === goal.y) return s;
  return { ...s, goal, via: null, dir: { x: 0, y: 0 } };
}

/** Walk to a spot (the bot). */
export function walkToSpot(s: CocoaCounterState, spot: number): CocoaCounterState {
  const p = s.spots[spot];
  return p ? walkTo(s, p.x, p.y) : s;
}

/**
 * E goes down: near a brewer with cocoa, take a mug (if the tray has room);
 * at a counter's end, slide the tray's first mug. Held at a dry brewer, it
 * brews faster until let go.
 */
export function press(s: CocoaCounterState): CocoaCounterState {
  if (!active(s)) return s;
  const out = s.holding ? s : { ...s, holding: true };
  const at = spotAt(s);
  if (!at) return out;
  if (at.what === 'brewer') {
    const b = s.brewers[at.index];
    if (!b || b.fill <= 0 || s.tray.length >= s.trayMax) return out;
    return {
      ...out,
      brewers: s.brewers.map((q) => (q.kind === b.kind ? { ...q, fill: q.fill - 1, brew: 0 } : q)),
      tray: [...s.tray, b.kind],
    };
  }
  const [kind, ...rest] = s.tray;
  if (kind === undefined) return out;
  return {
    ...out,
    tray: rest,
    ids: s.ids + 1,
    mugs: [...s.mugs, { id: s.ids, counter: at.index, x: END - MUG_W, kind, passed: [] }],
  };
}

/** E comes up. */
export const release = (s: CocoaCounterState): CocoaCounterState =>
  s.holding ? { ...s, holding: false } : s;

/**
 * A corner past the chef, for a hiker walking to `goal` who's run into him:
 * out of his way up or down when they're beside him, or left or right when
 * they're above or below him, on the side nearer the goal (the other side if
 * that one's a wall or a brewer). Null when neither is clear.
 */
export function detour(
  s: Pick<CocoaCounterState, 'x' | 'y' | 'kinds' | 'chef'>,
  goal: Point,
): Point | null {
  const c = s.chef;
  if (!c) return null;
  const beside = Math.abs(s.y - c.y) < CHEF_DEPTH;
  const out = beside ? CHEF_DEPTH + 1 : CHEF_HALF + HIKER_HALF + 1;
  const mid = beside ? c.y : c.x;
  const here = beside ? s.y : s.x;
  const want = beside ? goal.y : goal.x;
  const sides = [mid - out, mid + out].sort(
    (a, b) => Math.abs(a - want) + Math.abs(a - here) - (Math.abs(b - want) + Math.abs(b - here)),
  );
  for (const v of sides) {
    const p = beside ? { x: s.x, y: v } : { x: v, y: s.y };
    const inside = beside
      ? p.y >= FEET.top && p.y <= FEET.bottom
      : p.x >= FEET.left && p.x <= FEET.right;
    if (inside && !inBrewer(p.x, p.y, s.kinds)) return p;
  }
  return null;
}

/**
 * The hiker walks for `dt`: the held keys' way, or on toward the goal (by a
 * corner past the chef when he's in the way), sliding along whatever they
 * walk into.
 */
function walkStep(
  s: CocoaCounterState,
  dt: number,
): Pick<CocoaCounterState, 'x' | 'y' | 'goal' | 'via' | 'facing'> {
  const step = CC.walkSpeed * dt;
  const keys = s.dir.x !== 0 || s.dir.y !== 0;
  const target = keys ? null : (s.via ?? s.goal);
  let to: Point | null = null;
  if (keys) {
    const n = Math.hypot(s.dir.x, s.dir.y);
    to = { x: s.x + (s.dir.x / n) * step, y: s.y + (s.dir.y / n) * step };
  } else if (target) {
    const d = Math.hypot(target.x - s.x, target.y - s.y);
    to =
      d <= step
        ? target
        : { x: s.x + ((target.x - s.x) / d) * step, y: s.y + ((target.y - s.y) / d) * step };
  }
  if (!to) return { x: s.x, y: s.y, goal: s.goal, via: s.via, facing: s.facing };
  // Each way on its own, so they slide along a brewer (or the chef) they walk into.
  let { x, y } = s;
  const nx = clamp(to.x, FEET.left, FEET.right);
  if (!blocked(s, nx, y)) x = nx;
  const ny = clamp(to.y, FEET.top, FEET.bottom);
  if (!blocked(s, x, ny)) y = ny;
  let { goal, via } = s;
  const facing = x > s.x + 1e-6 ? 1 : x < s.x - 1e-6 ? -1 : s.facing;
  if (keys || !goal) return { x, y, goal, via, facing };
  if (via && x === via.x && y === via.y) via = null;
  else if (x === goal.x && y === goal.y) {
    goal = null;
    via = null;
  } else if (Math.hypot(x - s.x, y - s.y) < step * STUCK) {
    // Stuck (or only creeping along whatever's in the way). The chef in the
    // way (and not standing on the goal): go round him. Anything else (a
    // brewer, a wall): they stop.
    const chefInWay = inChef(nx, s.y, s.chef) || inChef(s.x, ny, s.chef);
    const around = chefInWay && !inChef(goal.x, goal.y, s.chef) ? detour(s, goal) : null;
    if (around && !(around.x === s.x && around.y === s.y)) via = around;
    else {
      goal = null;
      via = null;
    }
  }
  return { x, y, goal, via, facing };
}

/**
 * The chef stands his time at a spot, then walks to another (any but this
 * one); he waits rather than walk into a hiker.
 */
function chefStep(c: Chef, hikers: readonly Point[], dt: number, rng: RngState): Chef {
  const places = CHEF_SPOTS;
  if (c.wait > 0) {
    const wait = c.wait - dt;
    if (wait > 0) return { ...c, wait };
    if (places.length < 2) return { ...c, wait: standFor(rng) };
    const spot = (c.spot + 1 + int(rng, 0, places.length - 2)) % places.length;
    return { ...c, wait: 0, spot };
  }
  const to = places[c.spot] ?? c;
  const step = CC.chef.walkSpeed * dt;
  const d = Math.hypot(to.x - c.x, to.y - c.y);
  const p =
    d <= step ? to : { x: c.x + ((to.x - c.x) / d) * step, y: c.y + ((to.y - c.y) / d) * step };
  if (hikers.some((h) => inChef(h.x, h.y, p))) return c;
  const facing = p.x > c.x + 1e-6 ? 1 : p.x < c.x - 1e-6 ? -1 : c.facing;
  if (d <= step) return { ...c, x: to.x, y: to.y, wait: standFor(rng), facing };
  return { ...c, x: p.x, y: p.y, facing };
}

// ── Wishes ─────────────────────────────────────────────────────────────────

/** Whether a patron would take a mug of this kind now. */
export function wants(p: Patron, kind: number): boolean {
  if (p.state !== 'walk') return false;
  switch (p.wish.mode) {
    case 'any':
      return true;
    case 'several':
      return p.wish.kinds.includes(kind) && !p.got.includes(kind);
    default:
      return p.wish.kinds.includes(kind);
  }
}

/** The kinds a patron still waits for (a "several" patron's shrink as they're served). */
export const stillWants = (p: Patron): readonly number[] =>
  p.wish.mode === 'several' ? p.wish.kinds.filter((k) => !p.got.includes(k)) : p.wish.kinds;

/** A new patron's wish at this tier (section 6.4). */
function newWish(rng: RngState, tier: Tier, kinds: number): Wish {
  const t = CC.tiers[tier];
  const modes = (['one', 'either', 'any', 'several'] as const).filter(
    (m) => (t.wishes[m] ?? 0) > 0 && (m === 'one' || m === 'any' || kinds >= 2),
  );
  const total = modes.reduce((n, m) => n + (t.wishes[m] ?? 0), 0);
  let r = nextFloat(rng) * total;
  let mode: WishMode = modes[modes.length - 1] ?? 'one';
  for (const m of modes) {
    const w = t.wishes[m] ?? 0;
    if (r < w) {
      mode = m;
      break;
    }
    r -= w;
  }
  if (mode === 'any') return { mode, kinds: [] };
  const n =
    mode === 'one'
      ? 1
      : mode === 'either'
        ? 2
        : Math.min(kinds, int(rng, t.several[0], Math.max(t.several[0], t.several[1])));
  // Different kinds, in the order the bubble shows them.
  const left = Array.from({ length: kinds }, (_, k) => k);
  const chosen: number[] = [];
  for (let i = 0; i < n && left.length; i++)
    chosen.push(left.splice(int(rng, 0, left.length - 1), 1)[0]!);
  return { mode, kinds: chosen.sort((a, b) => a - b) };
}

/**
 * The next patron's color: dealt in shuffled rounds of every hiker's, so
 * each hiker gets as many as the others, within one.
 */
function dealColor(
  rng: RngState,
  deck: readonly number[],
  hikers: number,
): { who: number; deck: number[] } {
  const left = deck.length
    ? [...deck]
    : shuffle(
        rng,
        Array.from({ length: Math.max(1, hikers) }, (_, k) => k),
      );
  const who = left.shift() ?? 0;
  return { who, deck: left };
}

// ── The clock ──────────────────────────────────────────────────────────────

/**
 * The shift is over: each hiker wins by the patrons in their color served
 * right (in pass and play, each wins their team's step).
 */
function endShift(s: CocoaCounterState): CocoaCounterState {
  const still = { dir: { x: 0, y: 0 }, goal: null, via: null, holding: false } as const;
  const servers = Object.entries(s.servers ?? {}).map(([seat, o]) => [seat, { ...o, ...still }]);
  const rng: RngState = [...s.rng];
  const wins = Object.fromEntries(
    s.order.map((id) => [id, winFor(teamServed(s, id), s.tier, rng, s.pool, teamOf(s, id).length)]),
  );
  return {
    ...s,
    rng,
    wins,
    shiftOver: true,
    endTime: s.time,
    ...still,
    ...(s.servers ? { servers: Object.fromEntries(servers) as Record<number, Server> } : {}),
  };
}

/** Everyone in the kitchen walks. */
function walkAll(s: CocoaCounterState, dt: number): CocoaCounterState {
  if (!s.servers) return { ...s, ...walkStep(s, dt) };
  const servers = Object.fromEntries(
    Object.entries(s.servers).map(([seat, o]) => [seat, { ...o, ...walkStep({ ...s, ...o }, dt) }]),
  );
  return { ...s, servers };
}

/** How many times as often patrons come in: more with more players online. */
const oftener = (s: CocoaCounterState): number =>
  s.servers ? 1 + ONLINE.moreOften * (Object.keys(s.servers).length - 1) : 1;

export function tick(s0: CocoaCounterState, dt: number): CocoaCounterState {
  // Pass and play: still while the device passes.
  if (s0.over || s0.coop?.wait) return s0;
  const s: CocoaCounterState = { ...s0, time: s0.time + dt };
  if (s.shiftOver) return s.time - s.endTime >= CC.endSec ? { ...s, over: true } : s;
  const t = CC.tiers[s.tier];
  const rng: RngState = [...s.rng];
  const misses = [...s.misses];
  const served = { ...s.served };
  let { ids, nextIn, deck } = s;

  // The hiker walks; then the chef (who waits for them if they're in his way).
  const moved = walkAll(s, dt);
  const here = viewsOf(moved);
  const chef = moved.chef ? chefStep(moved.chef, here, dt, rng) : null;

  // Dry brewers brew a new batch, faster where E is held; done, they're full again.
  const boosted = here.map(boostedBrewer);
  const brewers = s.brewers.map((b) => {
    if (b.fill > 0) return b;
    const brew = b.brew + (dt / CC.batchSec) * (boosted.includes(b.kind) ? CC.heldTimes : 1);
    return brew >= 1 ? { ...b, fill: s.holds, brew: 0 } : { ...b, brew };
  });

  // Someone new comes in at the door, unless the café has its most cold patrons in.
  let patrons: Patron[] = s.patrons.map((p) => ({ ...p, t: p.t + dt }));
  nextIn -= dt;
  if (nextIn <= 0) {
    const cold = patrons.filter((p) => p.state === 'walk').length;
    const open =
      cold >= s.atOnce
        ? []
        : Array.from({ length: s.counters }, (_, c) => c).filter(
            (c) =>
              patrons.filter((p) => p.counter === c && p.state === 'walk').length <
                perCounterFor(s.atOnce, s.counters) &&
              !patrons.some((p) => p.counter === c && p.x < ENTER + PATRON_W + 2),
          );
    if (open.length) {
      const counter = open[int(rng, 0, open.length - 1)]!;
      const wish = newWish(rng, s.tier, s.kinds);
      const look = int(rng, 0, 2);
      // Pass and play: only the part's player's colors.
      const crew = playing(s);
      const dealt = dealColor(rng, deck, crew.length);
      deck = dealt.deck;
      patrons.push({
        id: ids++,
        counter,
        x: ENTER,
        look,
        owner: crew[dealt.who] ?? s.server ?? '',
        wish,
        got: [],
        state: 'walk',
        t: 0,
      });
    }
    nextIn = (t.every[0] + nextFloat(rng) * (t.every[1] - t.every[0])) / oftener(s);
  }

  // Patrons walk toward the rail; the served sip, then walk back out.
  patrons = patrons.flatMap((p) => {
    if (p.state === 'walk') {
      const x = p.x + t.walk * dt;
      if (x + PATRON_W >= END) {
        misses.push({ counter: p.counter, x: END - PATRON_W / 2, at: s.time, why: 'cold' });
        return [];
      }
      return [{ ...p, x }];
    }
    if (p.state === 'drink') return p.t >= CC.drinkSec ? [{ ...p, state: 'leave', t: 0 }] : [p];
    const x = p.x - CC.leaveSpeed * dt;
    return x < -PATRON_W ? [] : [{ ...p, x }];
  });

  // Mugs slide; the first patron each reaches who wants it takes it. A patron
  // served right (every mug, for "several") counts for their color's hiker.
  const mugs: Mug[] = [];
  for (const m0 of s.mugs) {
    const x = m0.x - CC.mugSpeed * dt;
    const passed = [...m0.passed];
    let taken = false;
    const met = patrons
      .filter(
        (p) =>
          p.counter === m0.counter &&
          p.state === 'walk' &&
          !passed.includes(p.id) &&
          x <= p.x + MEET,
      )
      .sort((a, b) => b.x - a.x);
    for (const p of met) {
      if (!wants(p, m0.kind)) {
        passed.push(p.id);
        continue;
      }
      const got = [...p.got, m0.kind];
      const warm = p.wish.mode !== 'several' || p.wish.kinds.every((k) => got.includes(k));
      patrons = patrons.map((q) =>
        q.id === p.id ? { ...q, got, ...(warm ? { state: 'drink' as const, t: 0 } : {}) } : q,
      );
      if (warm) served[p.owner] = (served[p.owner] ?? 0) + 1;
      taken = true;
      break;
    }
    if (taken) continue;
    if (x + MUG_W < DOOR) {
      misses.push({ counter: m0.counter, x: DOOR, at: s.time, why: 'mug' });
      continue;
    }
    mugs.push({ ...m0, x, passed });
  }

  const next: CocoaCounterState = {
    ...moved,
    chef,
    rng,
    brewers,
    patrons,
    mugs,
    misses,
    served,
    deck,
    ids,
    nextIn,
    clock: s.clock - dt,
  };
  const outOfMisses = missesNow(next) >= s.missesMax;
  // Pass and play: out of misses before the end skips the rest of the part.
  if (outOfMisses && next.coop && next.clock > 0) return partDone(next);
  if (outOfMisses || next.clock <= 0) return endShift(next);
  // Pass and play: a new part starts (and stands still for the handoff).
  if (next.coop) {
    const at = partIndexAt(next.coop.parts, next.shiftSec - next.clock);
    if (at > next.coop.at) return startPart(next, at);
  }
  return next;
}

export const result = (s: CocoaCounterState): MinigameResult => winsResult(s.order, s.wins);

/**
 * What a player does: E down or up; a quick press that only takes a mug, or
 * only slides one; a walk to a spot (its index) or a point; or the way their
 * keys walk them.
 */
export type CocoaAct =
  | 'press'
  | 'release'
  | 'take'
  | 'slide'
  | { to: number | Point }
  | { walk: readonly [-1 | 0 | 1, -1 | 0 | 1] };

/** Does something with the hiker of a game seen as theirs (`viewOf`). */
export function actAs(s: CocoaCounterState, a: CocoaAct): CocoaCounterState {
  if (a === 'press') return press(s);
  if (a === 'release') return release(s);
  if (a === 'take' || a === 'slide') return eDoes(s) === a ? release(press(s)) : s;
  if ('walk' in a) return move(s, a.walk[0], a.walk[1]);
  return typeof a.to === 'number' ? walkToSpot(s, a.to) : walkTo(s, a.to.x, a.to.y);
}

export const COCOA_COUNTER_RULES: SharedRules<CocoaCounterState, CocoaAct> = {
  sec: 1 / 120,
  step: tick,
  act(s, a, seat) {
    if (!s.servers) return actAs(s, a);
    if (!s.servers[seat]) return s;
    const v = viewOf(s, seat);
    const out = actAs(v, a);
    return out === v ? s : putBack(s, seat, out);
  },
  over: (s) => s.over,
};
