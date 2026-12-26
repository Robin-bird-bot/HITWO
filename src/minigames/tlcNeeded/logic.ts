/**
 * TLC Needed (docs/design/98-new-games.md, section 6). The TrailMate's broken:
 * fix every part, with the Repair Manual, before its battery dies. Pure.
 *
 * - **Two devices:** one player has the TrailMate and another the manual, by
 *   where they are in the line. With three, two readers split the pages; with
 *   four, the fixers split the bays too.
 * - **One device:** one player has both, and a button switches between them.
 *   The switch takes [3] to [5] s, with the battery going, and nothing else
 *   can be done meanwhile.
 * - **Each action** is checked as it's made against the manual (`manual.ts`).
 */
import { BALANCE } from '../../config/balance';
import { int, seedRng } from '../../engine/rng';
import type { CoopRules } from '../coopGames/frame';
import { numOr, prep } from '../popups/common';
import type { MinigameSettings, Tier } from '../types';
import {
  cellsUp,
  freqText,
  headingOf,
  keysToPress,
  numberOf,
  stepOf,
  tabsFor,
  wireCountsFor,
  wireToCut,
  type PageId,
  type Tab,
  type WireCount,
} from './manual';
import {
  BAYS,
  DIAL,
  makeTrailMate,
  partOf,
  partsFor,
  WORDS,
  type Part,
  type PartId,
  type TrailMate,
} from './parts';

const TN = BALANCE.minigames.tlcNeeded;

/** Both, on one device; the TrailMate, or the manual, on two. */
export type Role = 'both' | 'fixer' | 'reader';

export interface TlcState extends TrailMate {
  tier: Tier;
  /** How many play it on their own devices: 1 is one device. */
  players: number;
  /** Seconds since it started. */
  time: number;
  /** The battery (s). */
  left: number;
  total: number;
  mistakes: number;
  /** The mistakes that end it. */
  most: number;
  /** The last mistake: which bay, when, and which one it was. */
  wrong: { bay: number; at: number; n: number } | null;
  /** Tier V's crank: the signal (0 to 1), and the places holding it. */
  crank: { signal: number; by: readonly number[] } | null;
  /** One device: what's in front of the player. */
  screen: 'trailmate' | 'manual';
  /** One device: on the way to the other, with this long to go (s). */
  switching: { to: 'trailmate' | 'manual'; left: number; sec: number } | null;
  /** The page each place has open (a reader's, or the one device's). */
  pages: readonly PageId[];
  /** The wires list each place has open. */
  counts: readonly WireCount[];
  /** What a reader's bot says, by place. */
  said: readonly (Said | null)[];
  end: { why: 'fixed' | 'battery' | 'mistakes'; at: number } | null;
  over: boolean;
}
export interface Said {
  bay: number;
  text: string;
  at: number;
}

export type TlcAct =
  | { k: 'cut'; bay: number; wire: number }
  | { k: 'press'; bay: number; key: number }
  | { k: 'flip'; bay: number; cell: number }
  /** The bezel to this many degrees, the dial to this step, the light's number to this. */
  | { k: 'turn'; bay: number; to: number }
  /** CHECK, SET, TUNE or SEND. */
  | { k: 'check'; bay: number }
  | { k: 'crank'; on: boolean }
  | { k: 'page'; to: PageId }
  | { k: 'count'; to: WireCount }
  | { k: 'switch' }
  /** A reader's bot tells the fixer what to do with this part. */
  | { k: 'say'; bay: number };

// ── Who does what ──────────────────────────────────────────────────────────

/** 2: fixer, reader. 3: fixer, reader, reader. 4: fixer, fixer, reader, reader. */
export const roleOf = (players: number, place: number): Role =>
  players < 2 ? 'both' : place < fixersOf(players) ? 'fixer' : 'reader';
const fixersOf = (players: number) => (players >= 4 ? 2 : 1);

const ALL: readonly number[] = Array.from({ length: BAYS.n }, (_, i) => i);
/** With two fixers: the left bays and the right ones. The middle's top is the left one's. */
const LEFT: readonly number[] = [0, 1, 3];
const RIGHT: readonly number[] = [2, 4, 5];

/** The bays a place fixes. */
export function baysOf(players: number, place: number): readonly number[] {
  if (roleOf(players, place) === 'reader') return [];
  return players >= 4 ? (place === 0 ? LEFT : RIGHT) : ALL;
}

/** The tabs a place's manual has: with two readers, half the parts each. */
export function tabsOf(tier: Tier, players: number, place: number): readonly Tab[] {
  const tabs = tabsFor(tier);
  const role = roleOf(players, place);
  if (role === 'fixer') return [];
  if (players < 3) return tabs;
  const half = Math.ceil(tabs.length / 2);
  return place === fixersOf(players) ? tabs.slice(0, half) : tabs.slice(half);
}
/** A page's number in the whole manual: the first page is 1. */
export const pageNumber = (tier: Tier, page: PageId): number =>
  page === 'front' ? 1 : tabsFor(tier).indexOf(page) + 2;
export const pageCount = (tier: Tier): number => tabsFor(tier).length + 1;

/** What each place does, for Line up. */
export const tlcJobs = (players: number): readonly string[] =>
  Array.from({ length: players }, (_, place) =>
    roleOf(players, place) === 'fixer' ? 'THE TRAILMATE' : 'THE MANUAL',
  );

/** Two devices, on one (the testing tab): bots play the others. */
export const twoDevices = (settings: MinigameSettings): boolean => Number(settings.devices) === 2;

export const tlcSec = (tier: Tier, players: number, settings: MinigameSettings = {}): number =>
  numOr(settings, 'sec', players < 2 ? TN.tiers[tier].aloneSec : TN.tiers[tier].sec) +
  prep(settings, 'prep.extraSec');
export const tlcMistakes = (tier: Tier, settings: MinigameSettings = {}): number =>
  TN.tiers[tier].mistakes + prep(settings, 'prep.fuse') * TN.fuse;
export const tlcParts = (tier: Tier, settings: MinigameSettings = {}): number =>
  Math.min(partsFor(tier).length, numOr(settings, 'parts', TN.tiers[tier].parts));

// ── A new one ──────────────────────────────────────────────────────────────

/** A TrailMate from the seed, where nothing's already right. */
export function brokenTrailMate(seed: number, tier: Tier, parts: number, players = 1): TrailMate {
  const rng = seedRng(seed);
  const tm = makeTrailMate(rng, tier, parts, players >= 4 ? [LEFT, RIGHT] : [ALL]);
  /** Anywhere but where it should be. */
  const off = (n: number, right: number) => (right + int(rng, 1, n - 1)) % n;
  for (const part of tm.bays) {
    if (part?.id === 'power') {
      const want = cellsUp(part, tm, tier);
      if (part.cells.every((c, i) => c.up === want[i])) {
        const c = part.cells[int(rng, 0, part.cells.length - 1)]!;
        c.up = !c.up;
      }
    }
    if (part?.id === 'north')
      part.at = off(360 / TN.turnDeg, headingOf(part, tm, tier) / TN.turnDeg) * TN.turnDeg;
    if (part?.id === 'dial') part.at = off(DIAL.steps, stepOf(part, tm, tier));
    if (part?.id === 'light') part.at = off(WORDS.length, numberOf(part, tm, tier) - 1) + 1;
  }
  return tm;
}

export function newTlc(
  tier: Tier,
  players: number,
  seed: number,
  settings: MinigameSettings = {},
): TlcState {
  const sec = tlcSec(tier, players, settings);
  const each = <T>(v: T): T[] => Array.from({ length: players }, () => v);
  return {
    ...brokenTrailMate(seed, tier, tlcParts(tier, settings), players),
    tier,
    players,
    time: 0,
    left: sec,
    total: sec,
    mistakes: 0,
    most: tlcMistakes(tier, settings),
    wrong: null,
    crank: tier >= 5 ? { signal: 1, by: [] } : null,
    screen: 'trailmate',
    switching: null,
    pages: each<PageId>('front'),
    counts: each<WireCount>(3),
    said: each<Said | null>(null),
    end: null,
    over: false,
  };
}

// ── What's right ───────────────────────────────────────────────────────────

/** Is this part as the manual says, ready for its CHECK, SET, TUNE or SEND? */
export function isRight(part: Part, tm: TrailMate, tier: Tier): boolean {
  switch (part.id) {
    case 'power':
      return cellsUp(part, tm, tier).every((up, i) => part.cells[i]!.up === up);
    case 'north':
      return part.at === headingOf(part, tm, tier);
    case 'dial':
      return part.at === stepOf(part, tm, tier);
    case 'light':
      return part.at === numberOf(part, tm, tier);
    default:
      return part.fixed;
  }
}

const NTH = ['FIRST', 'SECOND', 'THIRD', 'FOURTH', 'FIFTH', 'SIXTH'];
/** What a reader's bot says: `CUT THE SECOND WIRE` (98-game-text.md, 5.2). */
export function answerText(part: Part, tm: TrailMate, tier: Tier): string {
  switch (part.id) {
    case 'wires':
      return `CUT THE ${NTH[wireToCut(part, tm, tier)]} WIRE`;
    case 'keys':
      return `PRESS ${keysToPress(part, tm, tier)
        .map((k) => part.signs[k]!.toUpperCase())
        .join(', ')}`;
    case 'power':
      return `FLIP ${cellsUp(part, tm, tier)
        .flatMap((up, i) => (part.cells[i]!.up === up ? [] : [part.cells[i]!.letter]))
        .join(', ')}`;
    case 'north':
      return `TURN IT TO ${headingOf(part, tm, tier)}°`;
    case 'dial':
      return `TUNE ${freqText(stepOf(part, tm, tier))}`;
    case 'light':
      return `SEND ${numberOf(part, tm, tier)}`;
  }
}

export const passed = (s: TlcState): boolean => s.end?.why === 'fixed';
export const fixedCount = (s: Pick<TlcState, 'bays'>): number =>
  s.bays.filter((p) => p?.fixed).length;
export const partCount = (s: Pick<TlcState, 'bays'>): number => s.bays.filter(Boolean).length;
/** Is the signal gone, so the battery runs down faster? */
export const noSignal = (s: Pick<TlcState, 'crank'>): boolean => !!s.crank && s.crank.signal <= 0;

/** What this place can see and use now: `null` while one device switches. */
export function viewOf(s: TlcState, place: number): 'trailmate' | 'manual' | null {
  // It ends on the TrailMate, for everyone.
  if (s.end) return 'trailmate';
  const role = roleOf(s.players, place);
  if (role !== 'both') return role === 'fixer' ? 'trailmate' : 'manual';
  return s.switching ? null : s.screen;
}

// ── What players do ────────────────────────────────────────────────────────

const setPart = (s: TlcState, bay: number, part: Part): TlcState => {
  const next = { ...s, bays: s.bays.map((p, i) => (i === bay ? part : p)) };
  return next.bays.every((p) => !p || p.fixed) ? { ...next, end: ending(s, 'fixed') } : next;
};
const ending = (s: TlcState, why: NonNullable<TlcState['end']>['why']) => ({ why, at: s.time });

/** A wrong action: a mistake, and the part is left as `part` has it. */
function mistake(s: TlcState, bay: number, part: Part): TlcState {
  const mistakes = s.mistakes + 1;
  const next = {
    ...setPart(s, bay, part),
    mistakes,
    wrong: { bay, at: s.time, n: mistakes },
  };
  return mistakes >= s.most ? { ...next, end: ending(s, 'mistakes') } : next;
}

/** Something done to a part, or null when it can't be. */
function fix(s: TlcState, bay: number, part: Part, a: TlcAct): TlcState | null {
  const { tier } = s;
  switch (a.k) {
    case 'cut': {
      if (part.id !== 'wires' || !part.wires[a.wire] || part.cut.includes(a.wire)) return null;
      const next = { ...part, cut: [...part.cut, a.wire] };
      return a.wire === wireToCut(part, s, tier)
        ? setPart(s, bay, { ...next, fixed: true })
        : mistake(s, bay, next);
    }
    case 'press': {
      if (part.id !== 'keys' || !part.signs[a.key] || part.pressed.includes(a.key)) return null;
      if (a.key !== keysToPress(part, s, tier)[part.pressed.length])
        return mistake(s, bay, { ...part, pressed: [] });
      const pressed = [...part.pressed, a.key];
      return setPart(s, bay, { ...part, pressed, fixed: pressed.length === part.signs.length });
    }
    case 'flip': {
      if (part.id !== 'power' || !part.cells[a.cell]) return null;
      const cells = part.cells.map((c, i) => (i === a.cell ? { ...c, up: !c.up } : c));
      return setPart(s, bay, { ...part, cells });
    }
    case 'turn': {
      if (!Number.isInteger(a.to)) return null;
      if (part.id === 'north') {
        if (a.to % TN.turnDeg) return null;
        const at = ((a.to % 360) + 360) % 360;
        return at === part.at ? null : setPart(s, bay, { ...part, at });
      }
      const [least, most] =
        part.id === 'dial' ? [0, DIAL.steps - 1] : part.id === 'light' ? [1, WORDS.length] : [];
      if (
        least === undefined ||
        a.to < least ||
        a.to > most! ||
        a.to === (part as { at: number }).at
      )
        return null;
      return setPart(s, bay, { ...part, at: a.to } as Part);
    }
    case 'check':
      if (part.id === 'wires' || part.id === 'keys') return null;
      return isRight(part, s, tier)
        ? setPart(s, bay, { ...part, fixed: true })
        : mistake(s, bay, part);
    default:
      return null;
  }
}

const at = <T>(list: readonly T[], place: number, v: T): T[] =>
  list.map((x, i) => (i === place ? v : x));

export function act(s: TlcState, a: TlcAct, place: number): TlcState {
  if (s.end || place < 0 || place >= s.players) return s;
  const view = viewOf(s, place);
  if (a.k === 'switch') {
    if (roleOf(s.players, place) !== 'both' || s.switching) return s;
    const sec = TN.tiers[s.tier].switchSec;
    return {
      ...s,
      switching: { to: s.screen === 'manual' ? 'trailmate' : 'manual', left: sec, sec },
      // Nobody's hand is on the crank.
      crank: s.crank && { ...s.crank, by: [] },
    };
  }
  if (a.k === 'crank') {
    if (!s.crank || s.crank.by.includes(place) === a.on) return s;
    if (a.on && view !== 'trailmate') return s;
    const by = a.on ? [...s.crank.by, place] : s.crank.by.filter((p) => p !== place);
    return { ...s, crank: { ...s.crank, by } };
  }
  if (a.k === 'page' || a.k === 'count') {
    if (view !== 'manual') return s;
    const tabs = tabsOf(s.tier, s.players, place);
    if (a.k === 'page')
      return s.pages[place] === a.to || (a.to !== 'front' && !tabs.includes(a.to))
        ? s
        : { ...s, pages: at(s.pages, place, a.to) };
    return s.counts[place] === a.to || !wireCountsFor(s.tier).includes(a.to)
      ? s
      : { ...s, counts: at(s.counts, place, a.to) };
  }
  const part = s.bays[a.bay];
  if (!part || part.fixed) return s;
  if (a.k === 'say') {
    if (!tabsOf(s.tier, s.players, place).includes(part.id) || view !== 'manual') return s;
    const said = { bay: a.bay, text: answerText(part, s, s.tier), at: s.time };
    return { ...s, said: at(s.said, place, said) };
  }
  if (view !== 'trailmate' || !baysOf(s.players, place).includes(a.bay)) return s;
  return fix(s, a.bay, part, a) ?? s;
}

export function step(s: TlcState, dt: number): TlcState {
  if (s.over) return s;
  const time = s.time + dt;
  if (s.end) {
    const stays = s.end.why === 'fixed' ? TN.wonSec : TN.lostSec;
    return { ...s, time, over: time >= s.end.at + stays };
  }
  let { crank, switching, screen } = s;
  if (crank) {
    const { emptySec, fillSec } = TN.crank;
    const to = crank.signal + (crank.by.length ? dt / fillSec : -dt / emptySec);
    crank = { ...crank, signal: Math.max(0, Math.min(1, to)) };
  }
  if (switching) {
    const left = switching.left - dt;
    if (left > 1e-9) switching = { ...switching, left };
    else {
      screen = switching.to;
      switching = null;
    }
  }
  const left = Math.max(0, s.left - dt * (noSignal(s) ? TN.crank.drains : 1));
  const next = { ...s, time, left, crank, switching, screen };
  return left > 0 ? next : { ...next, end: { why: 'battery', at: time } };
}

export const TLC_RULES: CoopRules<TlcState, TlcAct> = {
  sec: 1 / 30,
  step,
  act,
  over: (s) => s.over,
};

// ── The blinking light ─────────────────────────────────────────────────────

/** A word's blinks: when each starts and ends (s), and how long it all takes. */
export function blinksOf(code: readonly string[]): { on: [number, number][]; total: number } {
  const B = TN.blink;
  const on: [number, number][] = [];
  let t = 0;
  code.forEach((letter, i) => {
    [...letter].forEach((mark, k) => {
      if (k) t += B.gap;
      const len = mark === '-' ? B.long : B.short;
      on.push([t, t + len]);
      t += len;
    });
    t += i < code.length - 1 ? B.letter : B.again;
  });
  return { on, total: t };
}

/** The parts still to fix in these bays, in the manual's order. */
export const unfixed = (s: Pick<TlcState, 'bays'>, bays: readonly number[]): number[] =>
  bays
    .filter((b) => s.bays[b] && !s.bays[b]!.fixed)
    .sort((a, b) => order(s.bays[a]!.id) - order(s.bays[b]!.id));
const ORDER: readonly PartId[] = ['wires', 'keys', 'power', 'north', 'dial', 'light'];
const order = (id: PartId) => ORDER.indexOf(id);
export { partOf };
