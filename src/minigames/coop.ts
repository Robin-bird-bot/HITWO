/**
 * Minigames in pass and play (72-pass-and-play.md, section 7): two players on
 * one device, each with their own hikers. Each game runs one of three ways
 * (`MinigameInfo.coop`):
 *
 * - **together:** both play side by side, as today; no split.
 * - **turns:** one hiker at a time, each player's hikers together, the
 *   current player's first (`coopOrder`); the device passes before the
 *   other player's first hiker.
 * - **time:** one control for the party, the game's length split by each
 *   player's share of the hikers (`timeParts`). Within a part only that
 *   player's hikers play; at its end the game waits for the handoff
 *   (`CoopRun`, `runAt`).
 *
 * Counts by color (section 7.4): a player's hikers share one color, so they
 * count together, and their goal is the sum of their hikers' (`teamsOf`,
 * `teamGoals`).
 *
 * Pure: no React, no DOM.
 */
import { BALANCE } from '../config/balance';

const B = BALANCE.coop;

/** A player: 0 (player 1) or 1 (player 2). */
export type Side = 0 | 1;

/** How a game runs in pass and play. */
export type CoopKind = 'together' | 'turns' | 'time';

export interface CoopSide {
  name: string;
  /** Their color's still shade. */
  color: string;
}

/** Who plays which hiker in a pass and play minigame. */
export interface CoopTeams {
  /** Each hiker's player. */
  owners: Readonly<Record<string, Side>>;
  /** The player whose turn it is: they play first. */
  first: Side;
  players: readonly [CoopSide, CoopSide];
}

/** A hiker's player (a hiker missing from `owners` is player 1's). */
export const sideOf = (owners: Readonly<Record<string, Side>>, id: string): Side => owners[id] ?? 0;

/**
 * The turns order (section 7.2): each player's hikers together, the first
 * player's first, and today's order within each (a player with no hikers
 * here is skipped).
 */
export function coopOrder(
  order: readonly string[],
  owners: Readonly<Record<string, Side>>,
  first: Side,
): string[] {
  const mine = order.filter((id) => sideOf(owners, id) === first);
  const theirs = order.filter((id) => sideOf(owners, id) !== first);
  return [...mine, ...theirs];
}

/** The players with a hiker in the game, in the order they play. */
export function sidesIn(order: readonly string[], owners: Readonly<Record<string, Side>>): Side[] {
  const out: Side[] = [];
  for (const id of order) {
    const s = sideOf(owners, id);
    if (!out.includes(s)) out.push(s);
  }
  return out;
}

/** A player's part of a `time` game, in the game's own measure (seconds, distance or chunks). */
export interface Part {
  side: Side;
  from: number;
  to: number;
}

/**
 * The parts of a `time` game (section 7.3): the game's length × each player's
 * share of the hikers, the player who plays first first. In seconds each part
 * rounds to [0.5] s and is at least [5] s (`round` and `min`, both 0 for
 * another measure). One player's hikers only: one part, no split.
 */
export function timeParts(
  total: number,
  order: readonly string[],
  owners: Readonly<Record<string, Side>>,
  opts: { round?: number; min?: number } = { round: B.partRoundSec, min: B.minPartSec },
): Part[] {
  const sides = sidesIn(order, owners);
  const len = Math.max(0, total);
  if (sides.length < 2) return [{ side: sides[0] ?? 0, from: 0, to: len }];
  const [a, b] = sides as [Side, Side];
  const share = order.filter((id) => sideOf(owners, id) === a).length / order.length;
  const round = opts.round ?? 0;
  const min = Math.min(opts.min ?? 0, len / 2);
  let cut = len * share;
  if (round > 0) cut = Math.round(cut / round) * round;
  cut = Math.max(min, Math.min(len - min, cut));
  return [
    { side: a, from: 0, to: cut },
    { side: b, from: cut, to: len },
  ];
}

/** The part a point in the game's measure falls in (the last part at or past the end). */
export function partIndexAt(parts: readonly Part[], x: number): number {
  for (let i = 0; i < parts.length; i++) if (x < parts[i]!.to) return i;
  return Math.max(0, parts.length - 1);
}

/** A `time` game's parts as it plays: which part it's in, and whether it waits for the handoff. */
export interface CoopRun {
  owners: Readonly<Record<string, Side>>;
  parts: readonly Part[];
  /** The part now (an index into `parts`). */
  at: number;
  /** A new part has started: the game stands still until the handoff's CONTINUE (`resumeRun`). */
  wait: boolean;
}

/** A game's run in seconds (or another measure), its parts from its hikers in play order. */
export function newRun(
  owners: Readonly<Record<string, Side>>,
  total: number,
  order: readonly string[],
  opts?: { round?: number; min?: number },
): CoopRun {
  return { owners, parts: timeParts(total, order, owners, opts), at: 0, wait: false };
}

/** The player whose part it is. */
export const sideNow = (run: CoopRun): Side => run.parts[run.at]?.side ?? 0;

/** The game reached `x` in its measure: a new part waits for the handoff. */
export function runAt(run: CoopRun, x: number): CoopRun {
  const at = partIndexAt(run.parts, x);
  return at > run.at ? { ...run, at, wait: true } : run;
}

/**
 * The part now ends early at `x` (its player has nobody left): the parts after
 * it move earlier, so the rest of it is skipped. `by`: how much shorter the
 * game is.
 */
export function cutPart(run: CoopRun, x: number): { run: CoopRun; by: number } {
  const now = run.parts[run.at];
  if (!now || x >= now.to) return { run, by: 0 };
  const by = now.to - x;
  const parts = run.parts.map((p, i) =>
    i < run.at ? p : i === run.at ? { ...p, to: x } : { ...p, from: p.from - by, to: p.to - by },
  );
  return { run: { ...run, parts }, by };
}

/** The handoff's CONTINUE (and its count-in) are done: the game goes on. */
export const resumeRun = (run: CoopRun): CoopRun => (run.wait ? { ...run, wait: false } : run);

/** Whether a hiker plays in the part now (everyone, without a run). */
export const inPart = (run: CoopRun | undefined, id: string): boolean =>
  !run || sideOf(run.owners, id) === sideNow(run);

/**
 * Who's in the part now, in line order, with the rest after them: a `time`
 * game's roster (the other player's hikers wait after, dimmed).
 */
export const partFirst = (run: CoopRun | undefined, order: readonly string[]): string[] =>
  run
    ? [...order.filter((id) => inPart(run, id)), ...order.filter((id) => !inPart(run, id))]
    : [...order];

/**
 * Counts by color (section 7.4): each hiker's team, keyed by their player's
 * first hiker in line order. Without pass and play every hiker is their own.
 * (Online, `owners` gives each hiker's player's seat.)
 */
export function teamsOf(
  order: readonly string[],
  owners?: Readonly<Record<string, number>>,
): Record<string, string> {
  if (!owners) return Object.fromEntries(order.map((id) => [id, id]));
  const lead: Record<number, string> = {};
  for (const id of order) lead[owners[id] ?? 0] ??= id;
  return Object.fromEntries(order.map((id) => [id, lead[owners[id] ?? 0]!]));
}

/** The team leads, in line order (one per player in pass and play). */
export const teamLeads = (teams: Readonly<Record<string, string>>, order: readonly string[]) =>
  order.filter((id) => teams[id] === id);

/** A team's goal: the sum of its hikers' goals (section 7.4). */
export function teamGoals(
  goals: Readonly<Record<string, number>>,
  teams: Readonly<Record<string, string>>,
): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [id, lead] of Object.entries(teams)) out[lead] = (out[lead] ?? 0) + (goals[id] ?? 0);
  return out;
}
