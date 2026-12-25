/**
 * The hike's score (43-phase-12f.md, section 11), ported from the prototype's
 * `summit/score.js` with the same rules (the numbers are `BALANCE.score`).
 *
 * - **The tally** (`state.score`) counts challenges faced, each hiker's tries
 *   and passes, caps gained, items crafted and injuries as they happen.
 * - **Read at the end:** the party level, the day, and hikers abandoned.
 * - **The targets scale with the trail:** each is per trail row, the hike's
 *   middle rows over all its sections (Medium 3 × 5 = 15). A hike that ends
 *   early uses the rows the party crossed.
 * - **Seven rows**, each with points and a letter, then the overall grade: P
 *   when every row is P or better, P+ when one is P+ too, else a letter by
 *   the average, at most A+. A hike that ends early is always F: F− to F++.
 */
import { BALANCE } from '../config/balance';
import { difficultyOf } from '../config/difficulty';
import { lastSectionIndex, runBiomes } from './run';
import type { GameState, HikerId, HikerScore, ScoreTally } from './types';

const S = BALANCE.score;

export type Letter = 'P+' | 'P' | 'A+' | 'A' | 'B' | 'C' | 'D' | 'F';
export type FailLetter = 'F++' | 'F+' | 'F' | 'F−';

export interface ScoreInputs {
  attempts: number;
  passes: number;
  faced: number;
  capsGained: number;
  crafted: number;
  partyLevel: number;
  days: number;
  injuries: number;
  abandoned: number;
}

export interface ScoreOptions {
  /** The trail rows the targets scale with (rows crossed, on a hike that ended early). */
  trailRows: number;
  /** The difficulty's share of tiles that hold a challenge (Medium 0.5). */
  challengeShare: number;
  partySize: number;
  reachedSummit: boolean;
  /** The hike's biomes, for the caps ceiling (missing: 3). */
  biomes?: number;
  /** Added to the overall average at the summit (an Easy or Medium hike at full length). */
  bonus?: number;
}

export type RowId = 'challenges' | 'caps' | 'crafted' | 'level' | 'days' | 'injuries' | 'abandoned';

export interface ScoreRow {
  id: RowId;
  name: string;
  /** "41/48 ×1.9", "96 / 75", "−2". */
  shown: string;
  /** Points (100 is perfect), or null when the row doesn't count (Days on a hike that ended early). */
  pts: number | null;
  letter: Letter | null;
  /** A penalty row (injuries, hikers abandoned): its value shows in pale red. */
  penalty?: true;
}

export interface ScoreCard {
  rows: ScoreRow[];
  /** The counted rows' points, each at most 100, averaged (with the bonus). */
  average: number;
  overall: Letter | FailLetter;
  /** The full-length bonus added to the average (the board's FULL LENGTH +5). */
  bonus?: number;
}

/** A fresh tally, at the start of a hike. */
export const freshScore = (): ScoreTally => ({
  faced: 0,
  attempts: 0,
  passes: 0,
  capsGained: 0,
  crafted: 0,
  injuries: 0,
  seen: [],
  beaten: 0,
  beatenSeen: [],
  passedBy: {},
  craftedBy: {},
  by: {},
  counted: 0,
});

const tallyOf = (state: GameState): ScoreTally => (state.score ??= freshScore());

/** A hiker's own counts start at 0. */
export const freshHikerScore = (): HikerScore => ({
  attempts: 0,
  passes: 0,
  capsGained: 0,
  crafted: 0,
  injuries: 0,
});

/**
 * A hiker's own counts in pass and play (72-pass-and-play.md, section 8), or
 * null in single player (nothing is kept, so its saves don't change).
 */
function hikerTally(state: GameState, hikerId: HikerId | undefined): HikerScore | null {
  if (!state.coop || !hikerId) return null;
  const by = (tallyOf(state).byHiker ??= {});
  return (by[hikerId] ??= freshHikerScore());
}

/**
 * A hiker's try at the open challenge. The challenge itself counts as faced
 * once, however many hikers try it or how often. A pass counts for the
 * hiker too (the hike graph's running total, 54, section 9.1).
 */
export function scoreTry(state: GameState, passed: boolean, hikerId?: HikerId): void {
  const t = tallyOf(state);
  t.attempts += 1;
  if (passed) t.passes += 1;
  if (passed && hikerId) t.passedBy[hikerId] = (t.passedBy[hikerId] ?? 0) + 1;
  // Each hiker's tries, for the Perfection Tracker's strip (56, section 2.7).
  if (hikerId) t.triedBy = { ...t.triedBy, [hikerId]: (t.triedBy?.[hikerId] ?? 0) + 1 };
  // Pass and play: the try is the hiker's player's, retries included (72, section 7.4).
  const mine = hikerTally(state, hikerId);
  if (mine) {
    mine.attempts += 1;
    if (passed) mine.passes += 1;
  }
  const open = state.challenge;
  const key = open
    ? `${state.sectionIndex}:${open.tileId}`
    : `${state.sectionIndex}:?:${state.day}`;
  if (!t.seen.includes(key)) {
    t.seen.push(key);
    t.faced += 1;
  }
  // Beaten once, by the first hiker who passes it (54, section 7.1).
  if (passed && !t.beatenSeen.includes(key)) {
    t.beatenSeen.push(key);
    t.beaten += 1;
  }
}

/** An item crafted, by this hiker when known (the hike graph's running total). */
export function scoreCrafted(state: GameState, hikerId?: HikerId): void {
  const t = tallyOf(state);
  t.crafted += 1;
  if (hikerId) t.craftedBy[hikerId] = (t.craftedBy[hikerId] ?? 0) + 1;
  const mine = hikerTally(state, hikerId);
  if (mine) mine.crafted += 1;
}

/** An injury, to this hiker when known (pass and play counts it for their player). */
export function scoreInjury(state: GameState, hikerId?: HikerId): void {
  tallyOf(state).injuries += 1;
  const mine = hikerTally(state, hikerId);
  if (mine) mine.injuries += 1;
}

/**
 * Caps the party gained in one action (the purse's rise): spending never
 * lowers it. In pass and play, `by` says whose they were (72, section 8):
 * each hiker gets theirs, at most the rise, and the rest is shared.
 */
export function scoreCaps(
  state: GameState,
  gained: number,
  by: Readonly<Record<HikerId, number>> = {},
): void {
  if (gained <= 0) return;
  const t = tallyOf(state);
  t.capsGained += gained;
  if (!state.coop) return;
  let left = gained;
  for (const [id, n] of Object.entries(by)) {
    const take = Math.min(left, Math.max(0, n));
    const mine = hikerTally(state, id);
    if (!mine || take <= 0) continue;
    mine.capsGained += take;
    left -= take;
  }
  if (left > 0) t.sharedCaps = (t.sharedCaps ?? 0) + left;
}

/**
 * XP counted in co-op (92-co-op-shared-grade.md, section 3): every hiker's,
 * with what no hiker earned. It equals the party's XP, or the hike began
 * before XP was counted.
 */
export const countedXp = (t: Readonly<ScoreTally> | undefined): number =>
  Object.values(t?.byHiker ?? {}).reduce((n, h) => n + (h.xp ?? 0), t?.sharedXp ?? 0);

/**
 * XP the party's bar gained, `before` being its XP until then: this hiker's,
 * or nobody's. Not counted on a hike that began before XP was (its counts
 * would never add up to the party's).
 */
export function scoreXp(state: GameState, xp: number, before: number, hikerId?: HikerId): void {
  if (!state.coop || xp <= 0) return;
  const t = tallyOf(state);
  if (countedXp(t) !== before) return;
  const mine = hikerTally(state, hikerId);
  if (mine) mine.xp = (mine.xp ?? 0) + xp;
  else t.sharedXp = (t.sharedXp ?? 0) + xp;
}

/**
 * XP the party's bar lost: this hiker's first, then nobody's, then the
 * others' in party order, so the counts still add up.
 */
export function scoreXpLost(state: GameState, xp: number, before: number, hikerId: HikerId): void {
  if (!state.coop || xp <= 0) return;
  const t = tallyOf(state);
  if (countedXp(t) !== before) return;
  let left = xp;
  const from = (id: HikerId) => {
    const h = t.byHiker?.[id];
    const take = Math.min(left, h?.xp ?? 0);
    if (!h || take <= 0) return;
    h.xp = (h.xp ?? 0) - take;
    left -= take;
  };
  from(hikerId);
  const shared = Math.min(left, t.sharedXp ?? 0);
  if (shared > 0) t.sharedXp = (t.sharedXp ?? 0) - shared;
  left -= shared;
  for (const h of state.hikers) from(h.id);
}

function letterFor(pts: number): Letter {
  for (const [letter, at] of S.letters) if (pts >= at) return letter;
  return 'F';
}

/** A row where more is better: points from the value over its P target. */
function ratioRow(value: number, perfect: number, plus: number): { pts: number; letter: Letter } {
  const pts = (100 * value) / Math.max(perfect, 1e-9);
  const letter: Letter = value >= plus ? 'P+' : value >= perfect ? 'P' : letterFor(pts);
  return { pts, letter };
}

/** Each row's name. Days is "Days on the trail" on a hike that ended early. */
export function rowName(id: RowId, reachedSummit: boolean): string {
  switch (id) {
    case 'challenges':
      return 'Challenges passed';
    case 'caps':
      return 'Caps collected';
    case 'crafted':
      return 'Items crafted';
    case 'level':
      return 'Party level';
    case 'days':
      return reachedSummit ? 'Days' : 'Days on the trail';
    case 'injuries':
      return 'Injuries sustained';
    case 'abandoned':
      return 'Hikers abandoned';
  }
}

/** The score card for a tally (the prototype's `scoreHike`, the same rules and numbers). */
export function scoreHike(t: ScoreInputs, o: ScoreOptions): ScoreCard {
  const rows = Math.max(1, o.trailRows);
  const route = Math.max(1, o.challengeShare * rows);
  const out: ScoreRow[] = [];

  // Challenges passed: X/Y × Z.
  const rate = t.attempts ? t.passes / t.attempts : 0;
  const z = Math.min(S.challenges.zCap, t.faced / route);
  out.push({
    id: 'challenges',
    name: rowName('challenges', o.reachedSummit),
    shown: `${t.passes}/${t.attempts} ×${z.toFixed(1)}`,
    ...ratioRow(rate * z, S.challenges.perfect, S.challenges.plus),
  });

  // P at [1.8] a row, at most [25] on two biomes and [38] on three (55, section 5), counting the packing machine's caps.
  const capsMax = S.caps.max[o.biomes ?? 3] ?? S.caps.max[3] ?? Infinity;
  const capsP = Math.min(capsMax, Math.round(S.caps.perRow * rows));
  const capsPlus = Math.round(S.caps.plus * capsP);
  out.push({
    id: 'caps',
    name: rowName('caps', o.reachedSummit),
    shown: `${t.capsGained} / ${capsP}`,
    ...ratioRow(t.capsGained, capsP, capsPlus),
  });

  const craftP = Math.round(S.crafted.perfect * rows);
  // P+ stays at its multiple of P (55, section 5).
  const craftPlus = Math.round(S.crafted.plus * craftP);
  out.push({
    id: 'crafted',
    name: rowName('crafted', o.reachedSummit),
    shown: `${t.crafted} / ${craftP}`,
    ...ratioRow(t.crafted, craftP, craftPlus),
  });

  const levelP = Math.max(1, Math.round(S.level.perfect * rows));
  out.push({
    id: 'level',
    name: rowName('level', o.reachedSummit),
    shown: `${t.partyLevel} / ${levelP}`,
    ...ratioRow(t.partyLevel, levelP, levelP + S.level.plusExtra),
  });

  if (o.reachedSummit) {
    const daysP = Math.round(S.days.perfect * rows);
    const daysPlus = Math.round(S.days.plus * rows);
    const pts = (100 * daysP) / Math.max(1, t.days);
    out.push({
      id: 'days',
      name: rowName('days', true),
      shown: `${t.days} / ${daysP}`,
      pts,
      letter: t.days <= daysPlus ? 'P+' : t.days <= daysP ? 'P' : letterFor(pts),
    });
  } else {
    // A hike that ended early: how long it lasted, with no letter, not counted.
    out.push({
      id: 'days',
      name: rowName('days', false),
      shown: `${t.days}`,
      pts: null,
      letter: null,
    });
  }

  const perHiker = t.injuries / Math.max(1, o.partySize);
  const injury: Letter = S.injuries.find(([, most]) => perHiker <= most)?.[0] ?? 'F';
  out.push({
    id: 'injuries',
    name: rowName('injuries', o.reachedSummit),
    shown: t.injuries ? `−${t.injuries}` : '0',
    pts: S.letterPoints[injury],
    letter: injury,
    penalty: true,
  });

  const gone: Letter = S.abandoned[t.abandoned] ?? 'F';
  out.push({
    id: 'abandoned',
    name: rowName('abandoned', o.reachedSummit),
    shown: t.abandoned ? `−${t.abandoned}` : '0',
    pts: S.letterPoints[gone],
    letter: gone,
    penalty: true,
  });

  // The overall: the counted rows' points, each at most 100, averaged.
  const counted = out.filter((r): r is ScoreRow & { pts: number } => r.pts !== null);
  // Full length (54, section 3.2): added at the summit only; a hike that ended early
  // is scored on the rows it crossed (Claude's call).
  const bonus = o.reachedSummit ? (o.bonus ?? 0) : 0;
  const average =
    counted.reduce((sum, r) => sum + Math.min(100, r.pts), 0) / counted.length + bonus;
  let overall: Letter | FailLetter;
  if (!o.reachedSummit) {
    overall = S.failed.find(([, at]) => average >= at)?.[0] ?? 'F−';
  } else if (counted.every((r) => r.letter === 'P' || r.letter === 'P+')) {
    overall = counted.some((r) => r.letter === 'P+') ? 'P+' : 'P';
  } else {
    // Better than perfect somewhere can't make up for less than perfect elsewhere: A+ at most.
    overall = letterFor(average);
  }
  return { rows: out, average, overall, ...(bonus ? { bonus } : {}) };
}

/** A row's targets: what a P needs, and a P+ (Days: the day to be at the summit by). */
export interface RowTargets {
  p: number;
  plus: number;
}

/**
 * The targets `scoreHike` grades the rows against, at the summit (the
 * Perfection Tracker's "P at …", 56-custom-black-diamond-and-shop.md, section
 * 2.7). Injuries and hikers lost: the most there can be for each.
 */
export function scoreTargets(o: ScoreOptions): Record<RowId, RowTargets> {
  const rows = Math.max(1, o.trailRows);
  const capsMax = S.caps.max[o.biomes ?? 3] ?? S.caps.max[3] ?? Infinity;
  const capsP = Math.min(capsMax, Math.round(S.caps.perRow * rows));
  const craftP = Math.round(S.crafted.perfect * rows);
  const levelP = Math.max(1, Math.round(S.level.perfect * rows));
  const most = (letter: Letter) => S.injuries.find(([l]) => l === letter)?.[1] ?? 0;
  const party = Math.max(1, o.partySize);
  return {
    challenges: { p: S.challenges.perfect, plus: S.challenges.plus },
    caps: { p: capsP, plus: Math.round(S.caps.plus * capsP) },
    crafted: { p: craftP, plus: Math.round(S.crafted.plus * craftP) },
    level: { p: levelP, plus: levelP + S.level.plusExtra },
    days: { p: Math.round(S.days.perfect * rows), plus: Math.round(S.days.plus * rows) },
    injuries: { p: Math.floor(most('P') * party), plus: Math.floor(most('P+') * party) },
    abandoned: { p: 0, plus: 0 },
  };
}

/**
 * The trail rows a hike's targets scale with: every section's middle rows for
 * a hike that reached the summit; for one that ended early, the sections
 * finished plus the rows crossed in the one it ended in.
 */
export function trailRowsOf(state: GameState, reachedSummit: boolean): number {
  const perSection = state.sectionRows;
  const sections = lastSectionIndex(state) + 1;
  if (reachedSummit) return perSection * sections;
  const reached = Object.values(state.section.tiles)
    .filter((t) => t.visited)
    .reduce((most, t) => Math.max(most, t.row), 0);
  const here = Math.max(
    reached,
    ...state.hikers.map((h) => state.section.tiles[h.tileId]?.row ?? 0),
  );
  return perSection * state.sectionIndex + Math.min(perSection, here);
}

/**
 * The full-length bonus (54, section 3.2): an Easy or Medium hike (a level
 * with a normal length to pick) at full length. An old save counts as Medium
 * at full length. Never on a Custom hike (56-custom-black-diamond-and-shop.md,
 * section 9.2).
 */
export function fullLengthBonus(
  state: Pick<GameState, 'difficulty' | 'length' | 'custom'>,
): number {
  if (state.custom) return 0;
  const choosable = difficultyOf(state).lengths.includes('normal');
  return choosable && state.length === 'full' ? S.fullLengthBonus : 0;
}

/** The score's options for this hike: its rows, level, party, biomes and bonus. */
export function scoreOptions(
  state: GameState,
  trailRows: number,
  reachedSummit: boolean,
): ScoreOptions {
  const bonus = fullLengthBonus(state);
  return {
    trailRows,
    challengeShare: difficultyOf(state).challengeShare,
    partySize: state.hikers.length,
    reachedSummit,
    biomes: runBiomes(state).length,
    ...(bonus ? { bonus } : {}),
  };
}

/** What the hike's score reads from the state. */
export function scoreInputs(state: GameState): ScoreInputs {
  const t = state.score ?? freshScore();
  return {
    attempts: t.attempts,
    passes: t.passes,
    faced: t.faced,
    capsGained: t.capsGained,
    crafted: t.crafted,
    partyLevel: state.party?.level ?? 1,
    days: state.day,
    injuries: t.injuries,
    abandoned: state.hikers.filter((h) => h.status === 'abandoned').length,
  };
}

/** The hike's score card, as it stands (Summit Reached, or Hike Abandoned when it ended early). */
export function hikeScore(state: GameState): ScoreCard & { partial: boolean; trailRows: number } {
  const reachedSummit = !!state.summit;
  const trailRows = trailRowsOf(state, reachedSummit);
  const card = scoreHike(scoreInputs(state), scoreOptions(state, trailRows, reachedSummit));
  return { ...card, partial: !!state.score?.partial, trailRows };
}

// ------------------------------------------------------------- Black Diamond

/** Black Diamond's three counters (54, section 7.1). */
export interface BlackDiamondScore {
  /** Rows climbed: every finished biome's rows, plus the highest row reached in this one. */
  climbed: number;
  /** Challenges beaten, each once. */
  beaten: number;
  /** Items crafted. */
  crafted: number;
}

/** A biome's rows on this hike, from the trailhead to the checkpoint: its middle rows + 1. */
export const rowsPerBiome = (state: Pick<GameState, 'sectionRows'>): number =>
  state.sectionRows + 1;

/** The whole trail in rows: a summit (24 on Black Diamond). */
export const trailLength = (state: GameState): number =>
  rowsPerBiome(state) * (lastSectionIndex(state) + 1);

/**
 * How far up the trail the hike got (54, section 7.1): each finished biome's
 * rows, plus, in the biome it ended in, the highest row any hiker reached
 * (visited tiles, or where they stand). A summit is the whole trail.
 */
export function blackDiamondScore(state: GameState): BlackDiamondScore {
  const t = state.score ?? freshScore();
  const per = rowsPerBiome(state);
  let climbed: number;
  const endless = state.endless;
  if (endless) {
    // Endless (56, section 15.3): the rows before this loop, and the highest row reached in it.
    climbed =
      endless.rowsBefore +
      (endless.waiting || state.sectionIndex === 0
        ? 0
        : Math.min(BALANCE.endless.loopRows + 1, highestRow(state)));
  } else if (state.summit) {
    climbed = trailLength(state);
  } else {
    climbed = per * state.sectionIndex + Math.min(per, highestRow(state));
  }
  return { climbed, beaten: t.beaten ?? 0, crafted: t.crafted };
}

/** The highest row of this section any hiker reached: visited tiles, or where they stand. */
function highestRow(state: GameState): number {
  const visited = Object.values(state.section.tiles)
    .filter((tile) => tile.visited)
    .reduce((most, tile) => Math.max(most, tile.row), 0);
  return Math.max(visited, ...state.hikers.map((h) => state.section.tiles[h.tileId]?.row ?? 0));
}

/**
 * Which of two Black Diamond tries went better (54, section 7.4): more rows
 * climbed, then more challenges beaten, then more items crafted. Above 0
 * when `a` is better.
 */
export function compareBlackDiamond(a: BlackDiamondScore, b: BlackDiamondScore): number {
  return a.climbed - b.climbed || a.beaten - b.beaten || a.crafted - b.crafted;
}
