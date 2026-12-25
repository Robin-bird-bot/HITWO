/**
 * Sort Resource (89-co-op-games.md, section 3), Wyatt's design. Every item on
 * the table goes in one player's bin, and the notes that say which are
 * spread across the players. Pure: every device plays the same table.
 *
 * - A player drops things into their own bins only, points at things, and
 *   uses their own tools. What a tool finds shows on every screen.
 * - A thing can go anywhere on the table (3.9), for everyone. Whoever drags
 *   it first has it until they let go: nobody else can take it meanwhile.
 * - A mistake costs time at Tiers I to III. At IV and V the third one ends it.
 * - Tier V: halfway, a radio message changes what one kind is. The old note
 *   is crossed out, and the new one is in another player's notes.
 * - Not sorted: where the rest goes shows for a moment before it's over.
 */
import { BALANCE } from '../../../config/balance';
import { pick, seedRng } from '../../../engine/rng';
import { numOr, prep } from '../../popups/common';
import type { MinigameSettings, Tier } from '../../types';
import type { CoopRules } from '../frame';
import { makeTable, solve, type Line, type Table } from './table';
import { NATURES, PLURAL, upperFirst, type Kind, type Tool } from './words';

const SR = BALANCE.coopGames.sortResource;

export interface SortState {
  table: Table;
  seed: number;
  /** By thing: who sorted it, and when. */
  sorted: readonly ({ by: number; at: number } | null)[];
  /** By thing: where it lies, and the how-manieth move put it there (the last is on top). */
  spots: readonly Spot[];
  /** By thing: who's dragging it, and where they have it. */
  carried: readonly ({ by: number; x: number; y: number } | null)[];
  /** By thing: what a tool just found, for everyone, from `at` until then. */
  shown: readonly ({ tool: Tool; by: number; at: number; until: number } | null)[];
  /** By place, then by their tools: when each is ready again. */
  ready: readonly (readonly number[])[];
  /** Rings round what players point at. */
  points: readonly { thing: number; by: number; until: number }[];
  /** The last mistake. */
  wrong: { thing: number; bin: string; by: number; at: number } | null;
  mistakes: number;
  /** When the radio changed a note, and which one it wrote. */
  radio: { at: number; line: number } | null;
  time: number;
  /** Time left, of `total` (s). */
  left: number;
  total: number;
  /** How it ended. Unsorted, the answers show until `over`. */
  end: { why: SortEnd; at: number } | null;
  over: boolean;
}

export type SortEnd = 'sorted' | 'time' | 'mistakes';

/** A spot on the table: 0 to 1 each way, the same on every screen. */
export interface Spot {
  x: number;
  y: number;
  /** 0: where it started. */
  move: number;
}

export type SortAct =
  | { k: 'drop'; thing: number; bin: string }
  | { k: 'point'; thing: number }
  /** Dragging it: the first of these picks it up, if nobody has it. */
  | { k: 'carry'; thing: number; x: number; y: number }
  /** Let go on the table: it stays there. */
  | { k: 'move'; thing: number; x: number; y: number }
  /** Let go anywhere else: it goes back to where it was. */
  | { k: 'letGo'; thing: number }
  | { k: 'use'; tool: Tool; thing: number };

/** The clock for a tier, with Prepare's seconds. */
export const sortSec = (tier: Tier, players: number, settings: MinigameSettings = {}): number =>
  numOr(settings, 'sec', SR.tiers[tier].sec + SR.perExtraPlayer.sec * (players - 2)) +
  prep(settings, 'prep.extraSec');

export function newSort(tier: Tier, players: number, seed: number, sec: number): SortState {
  const table = makeTable(tier, players, seed);
  return {
    table,
    seed,
    sorted: table.things.map(() => null),
    spots: table.things.map(({ x, y }) => ({ x, y, move: 0 })),
    carried: table.things.map(() => null),
    shown: table.things.map(() => null),
    ready: table.hands.map((h) => h.map(() => 0)),
    points: [],
    wrong: null,
    mistakes: 0,
    radio: null,
    time: 0,
    left: sec,
    total: sec,
    end: null,
    over: false,
  };
}

export const sortedCount = (s: SortState): number => s.sorted.filter(Boolean).length;
/** Mistakes that end it, or 0 when each costs time. */
export const mistakesAllowed = (s: SortState): number => SR.tiers[s.table.tier].mistakes;
export const passed = (s: SortState): boolean => s.end?.why === 'sorted';
/** What a tool finds, or null when nothing shows now. */
export const showing = (s: SortState, thing: number) => {
  const x = s.shown[thing];
  return x && x.until > s.time ? { ...x, yes: s.table.things[thing]!.shows[x.tool] } : null;
};
/** Someone else is dragging this thing: it's theirs until they let go. */
export const taken = (s: SortState, thing: number, place: number): boolean => {
  const by = s.carried[thing]?.by;
  return by !== undefined && by !== place;
};
/** How much longer a player's tool cools down (s). */
export const cooling = (s: SortState, place: number, tool: Tool): number =>
  Math.max(0, (s.ready[place]?.[s.table.hands[place]!.indexOf(tool)] ?? 0) - s.time);

const finish = (s: SortState, why: SortEnd): SortState => ({
  ...s,
  end: { why, at: s.time },
  over: why === 'sorted',
});

const setAt = <T>(all: readonly T[], i: number, v: T): T[] => all.map((x, k) => (k === i ? v : x));
/** On the table. */
const on = (x: number): number => Math.max(0, Math.min(1, x));

function act(s: SortState, a: SortAct, place: number): SortState {
  const thing = s.table.things[a.thing];
  if (s.end || !thing || s.sorted[a.thing]) return s;
  if (a.k === 'point') {
    const points = s.points.filter((p) => p.thing !== a.thing);
    return {
      ...s,
      points: [...points, { thing: a.thing, by: place, until: s.time + SR.pointSec }],
    };
  }
  if (a.k === 'use') {
    const i = s.table.hands[place]!.indexOf(a.tool);
    if (i < 0 || cooling(s, place, a.tool) > 0) return s;
    return {
      ...s,
      shown: setAt(s.shown, a.thing, {
        tool: a.tool,
        by: place,
        at: s.time,
        until: s.time + SR.toolShowSec,
      }),
      ready: setAt(s.ready, place, setAt(s.ready[place]!, i, s.time + SR.toolCoolSec)),
    };
  }
  // The rest is for whoever has it in hand.
  if (taken(s, a.thing, place)) return s;
  if (a.k === 'letGo') {
    return s.carried[a.thing] ? { ...s, carried: setAt(s.carried, a.thing, null) } : s;
  }
  if (a.k === 'carry' || a.k === 'move') {
    if (!Number.isFinite(a.x) || !Number.isFinite(a.y)) return s;
    const at = { x: on(a.x), y: on(a.y) };
    if (a.k === 'carry') return { ...s, carried: setAt(s.carried, a.thing, { by: place, ...at }) };
    const move = Math.max(...s.spots.map((x) => x.move)) + 1;
    return {
      ...s,
      carried: setAt(s.carried, a.thing, null),
      spots: setAt(s.spots, a.thing, { ...at, move }),
    };
  }
  return drop({ ...s, carried: setAt(s.carried, a.thing, null) }, a, place, s);
}

/** Dropped on a bin. One that isn't theirs does nothing (`was`), but the thing's let go. */
function drop(s: SortState, a: SortAct & { k: 'drop' }, place: number, was: SortState): SortState {
  const thing = s.table.things[a.thing]!;
  // Only into their own bins.
  if (s.table.bins.find((b) => b.label === a.bin)?.owner !== place) {
    return was.carried[a.thing] ? s : was;
  }
  if (thing.bin === a.bin) {
    const sorted = setAt(s.sorted, a.thing, { by: place, at: s.time });
    const next = { ...s, sorted };
    return sorted.every(Boolean) ? finish(next, 'sorted') : next;
  }
  const allowed = mistakesAllowed(s);
  const next: SortState = {
    ...s,
    mistakes: s.mistakes + 1,
    wrong: { thing: a.thing, bin: a.bin, by: place, at: s.time },
    left: allowed ? s.left : Math.max(0, s.left - SR.mistakeSec),
  };
  return allowed && next.mistakes >= allowed ? finish(next, 'mistakes') : next;
}

/** Tier V's message: one kind that's still about is something else now. */
export function radioCall(s: SortState): SortState {
  const { table } = s;
  const r = seedRng(s.seed + 99);
  const whole = (kind: Kind) =>
    table.lines.find(
      (l): l is Line & { type: 'is' } =>
        l.type === 'is' && !l.crossed && l.cond.kind === kind && !l.cond.tool,
    );
  const kinds = [
    ...new Set(table.things.filter((it) => !s.sorted[it.id]).map((it) => it.kind)),
  ].filter(whole);
  if (!kinds.length) return s;
  const kind = pick(r, kinds);
  const old = whole(kind)!;
  // Something else that leads somewhere.
  const others = NATURES.filter(
    (a) => a !== old.a && table.lines.some((l) => l.type === 'makes' && l.a === a),
  );
  if (!others.length) return s;
  const a = pick(r, others);
  const owner = pick(
    r,
    table.notes.map((_, p) => p).filter((p) => p !== old.owner),
  );
  const line: Line = {
    id: table.lines.length,
    owner,
    type: 'is',
    cond: { kind },
    a,
    radio: true,
    text: `RADIO: ${upperFirst(PLURAL[kind])} are ${a} now, not ${old.a}.`,
  };
  const lines: Line[] = [
    ...table.lines.map((l) => (l.id === old.id ? { ...l, crossed: true as const } : l)),
    line,
  ];
  return {
    ...s,
    radio: { at: s.time, line: line.id },
    table: {
      ...table,
      lines,
      notes: table.notes.map((n, p) => (p === owner ? [line.id, ...n] : n)),
      things: table.things.map((it) => {
        if (s.sorted[it.id]) return it;
        const { bin, why } = solve(it, lines);
        return { ...it, bin: bin ?? it.bin, why };
      }),
    },
  };
}

function step(s: SortState, dt: number): SortState {
  if (s.over) return s;
  const time = s.time + dt;
  if (s.end) return { ...s, time, over: time >= s.end.at + SR.answerSec };
  const left = Math.max(0, s.left - dt);
  let next: SortState = { ...s, time, left };
  if (s.points.some((p) => p.until <= time)) next.points = s.points.filter((p) => p.until > time);
  if (SR.tiers[s.table.tier].radio && !s.radio && left <= s.total * SR.radioAt)
    next = radioCall(next);
  return left <= 0 ? finish(next, 'time') : next;
}

export const SORT_RULES: CoopRules<SortState, SortAct> = {
  sec: 0.1,
  step,
  act,
  over: (s) => s.over,
};
