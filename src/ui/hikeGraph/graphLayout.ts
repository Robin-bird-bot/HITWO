/**
 * How the Hike Went's layout math (54-difficulty-storm-and-food.md, section
 * 9.2; 55-medium-fixes-caps-and-the-shop.md, section 6), pure so it can be
 * tested: the tabs and their line styles, each line's values, the phase
 * columns, the count axis, the lines from point to point, equal values
 * nudged apart, and names at the lines' ends. The results table is
 * `resultsTable.ts`.
 *
 * - **Columns:** three a day (M, A, N) from the history's first day. A phase
 *   with no row (the rest of a day spent at a ranger station) holds the
 *   value before it.
 * - **The axis:** one count axis from 0 to the largest value shown, in
 *   round steps.
 * - **A hiker who leaves:** their lines stop after the phase they left in.
 */
import { BALANCE } from '../../config/balance';
import { PHASES, type HikerId, type PhaseSnap } from '../../engine/types';
import { TAB_IDS, TAB_SHORT, type TabId } from './graphWords';

const G = BALANCE.hikeGraph;

/** What the end screens need for the hike graph: its history, and when the hike ended. */
export interface HikeGraph {
  history: readonly PhaseSnap[];
  /** ISO date and time, for the kicker. */
  ended: string;
}

/** A hiker on the graph and in the table: their name, color, and their line's ink. */
export interface GraphHiker {
  id: string;
  name: string;
  color: string;
  ink: string;
}

// ------------------------------------------------------------- tabs

export type LineStyle = 'solid' | 'dashed' | 'dotted' | 'dashDot';
export const LINE_STYLES: readonly LineStyle[] = ['solid', 'dashed', 'dotted', 'dashDot'];

/** Each style's SVG dash pattern (none for solid). */
export const DASHES: Readonly<Record<LineStyle, string | undefined>> = {
  solid: undefined,
  dashed: '7 6',
  dotted: '1 5',
  dashDot: '8 4 1 4',
};

/** An open tab and the line style it took. */
export interface OpenTab {
  id: TabId;
  style: LineStyle;
}

/** The window opens on RESOURCES HELD. */
export const FIRST_TABS: readonly OpenTab[] = [{ id: 'resources', style: 'solid' }];

/**
 * A tab clicked: an open one closes (the last one stays open, so the plot is
 * never empty); a closed one opens with the next free style, and opening one
 * past the limit [4] closes the oldest first.
 */
export function toggleTab(open: readonly OpenTab[], id: TabId, max: number = G.maxTabs): OpenTab[] {
  if (open.some((t) => t.id === id)) {
    return open.length > 1 ? open.filter((t) => t.id !== id) : [...open];
  }
  const cap = Math.max(1, Math.min(max, LINE_STYLES.length));
  const kept = open.slice(Math.max(0, open.length - cap + 1));
  const style = LINE_STYLES.find((s) => !kept.some((t) => t.style === s)) ?? 'solid';
  return [...kept, { id, style }];
}

/**
 * The style a tab's lines are drawn in: always solid when it's the only one
 * open (55, section 6); the styles only tell two or more apart.
 */
export const styleShown = (open: readonly OpenTab[], tab: OpenTab): LineStyle =>
  open.length === 1 ? 'solid' : tab.style;

/** Open tabs in the row's order (for the tooltip). */
export const inRowOrder = (open: readonly OpenTab[]): OpenTab[] =>
  [...open].sort((a, b) => TAB_IDS.indexOf(a.id) - TAB_IDS.indexOf(b.id));

// ------------------------------------------------------------- values

/** CAPS' one line belongs to the party. */
export const PARTY = 'party';

/** Who draws lines for a tab: the party for CAPS, else the hikers shown. */
export const ownersOf = (tab: TabId, hikers: readonly HikerId[]): string[] =>
  tab === 'caps' ? [PARTY] : [...hikers];

/** Whether each row still has this hiker: up to and including the phase they left in. */
export function presence(history: readonly PhaseSnap[], owner: string): boolean[] {
  if (owner === PARTY) return history.map(() => true);
  let gone = false;
  return history.map((snap) => {
    const h = snap.hikers[owner];
    if (gone || !h) return false;
    if (h.status === 'abandoned') gone = true;
    return true;
  });
}

/** One row's value for a tab and a line's owner, or null. */
export function valueAt(snap: PhaseSnap, tab: TabId, owner: string): number | null {
  if (tab === 'caps') return owner === PARTY ? snap.caps : null;
  const h = snap.hikers[owner];
  if (!h) return null;
  switch (tab) {
    case 'energy':
      return h.energy;
    case 'appetite':
      return h.appetite;
    case 'morale':
      return h.morale;
    case 'injuries':
      return h.injuries;
    case 'resources':
      return h.resources;
    case 'passed':
      return h.passed;
    case 'crafted':
      return h.crafted;
  }
}

/** A line's values, one a row: null where its hiker has left (or isn't there). */
export function seriesOf(
  history: readonly PhaseSnap[],
  tab: TabId,
  owner: string,
): (number | null)[] {
  const here = presence(history, owner);
  return history.map((snap, i) => (here[i] ? valueAt(snap, tab, owner) : null));
}

/** A line on the plot: a tab's values for one owner. */
export interface GraphLine {
  tab: TabId;
  style: LineStyle;
  owner: string;
  values: (number | null)[];
}

/** Every line to draw: each open tab (in the order opened) for each owner shown. */
export function linesOf(
  history: readonly PhaseSnap[],
  open: readonly OpenTab[],
  hikers: readonly HikerId[],
  hidden: ReadonlySet<string> = new Set(),
): GraphLine[] {
  return open.flatMap((t) =>
    ownersOf(t.id, hikers)
      .filter((o) => !hidden.has(o))
      .map((owner) => ({
        tab: t.id,
        style: styleShown(open, t),
        owner,
        values: seriesOf(history, t.id, owner),
      })),
  );
}

// ------------------------------------------------------------- columns

/** Each row's phase column, counted from the first row's day (three a day). */
export function slotsOf(history: readonly PhaseSnap[]): number[] {
  const first = history[0]?.day ?? 1;
  return history.map((s) => (s.day - first) * 3 + PHASES.indexOf(s.phase));
}

/** How many columns the plot has: up to the last row's phase. */
export const columnsOf = (slots: readonly number[]): number => (slots.at(-1) ?? 0) + 1;

/** The row a pointer over this column points at: the last row at or before it. */
export function rowAt(col: number, slots: readonly number[]): number {
  let at = 0;
  slots.forEach((s, i) => {
    if (s <= col) at = i;
  });
  return at;
}

/** Where a row's step runs: from its column to the next row's (or one column on). */
export function rowSpan(i: number, slots: readonly number[]): [number, number] {
  const from = slots[i] ?? 0;
  return [from, slots[i + 1] ?? from + 1];
}

/** Each day on the axis: its number and its columns that are on the plot. */
export function daysOf(
  history: readonly PhaseSnap[],
  columns: number,
): { day: number; cols: number[] }[] {
  const first = history[0]?.day ?? 1;
  const out: { day: number; cols: number[] }[] = [];
  for (let d = 0; d * 3 < columns; d++) {
    const cols = [0, 1, 2].map((k) => d * 3 + k).filter((c) => c < columns);
    out.push({ day: first + d, cols });
  }
  return out;
}

/** The night columns, shaded faintly. */
export const nightColumns = (columns: number): number[] =>
  Array.from({ length: columns }, (_, c) => c).filter((c) => c % 3 === 2);

/**
 * Where each new biome began: the first row in a later section (`BIOME {n}`).
 * Inside a section, where a new area began (`AREA {n}`: Black Diamond's
 * Embers and Blaze; 56-custom-black-diamond-and-shop.md, section 11.3). Only
 * after a row that had an area: an older three-biome try saved before areas
 * gets its stage when it's played on, and that isn't a new area.
 */
export function biomeMarks(
  history: readonly PhaseSnap[],
  slots: readonly number[],
): { col: number; biome: number; area?: true; loop?: true }[] {
  const out: { col: number; biome: number; area?: true; loop?: true }[] = [];
  history.forEach((s, i) => {
    const before = history[i - 1];
    if (!before) return;
    // Endless's loops (56, section 15): LOOP 1, LOOP 2…
    if (s.loop !== undefined && s.section > before.section) {
      out.push({ col: slots[i] ?? 0, biome: s.loop, loop: true });
    } else if (s.section > before.section) out.push({ col: slots[i] ?? 0, biome: s.section + 1 });
    else if (s.stage !== undefined && before.stage !== undefined && s.stage > before.stage)
      out.push({ col: slots[i] ?? 0, biome: s.stage + 1, area: true });
  });
  return out;
}

// ------------------------------------------------------------- the axis

/** One count axis from 0 to the largest value, in round steps (1, 2, 5, 10…), about 5 of them. */
export function axisOf(max: number): { top: number; step: number; ticks: number[] } {
  const m = Math.max(1, Math.ceil(max));
  const raw = m / 5;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = Math.max(1, [1, 2, 5, 10].map((k) => k * pow).find((s) => s >= raw) ?? 10 * pow);
  const top = Math.ceil(m / step) * step;
  const ticks: number[] = [];
  for (let t = 0; t <= top; t += step) ticks.push(t);
  return { top, step, ticks };
}

/** The largest value on any of these lines (0 when none). */
export const maxOf = (lines: readonly GraphLine[]): number =>
  Math.max(0, ...lines.flatMap((l) => l.values.filter((v): v is number => v !== null)));

/** The plot's box in the SVG, and its scales. */
export interface PlotFrame {
  left: number;
  top: number;
  width: number;
  height: number;
  columns: number;
  axisTop: number;
  /** A column's left edge. */
  x(col: number): number;
  /** A value's height. */
  y(v: number): number;
  /** A column's width. */
  colW: number;
}

export function plotFrame(
  box: { width: number; height: number; left: number; right: number; top: number; bottom: number },
  columns: number,
  axisTop: number,
): PlotFrame {
  const width = box.width - box.left - box.right;
  const height = box.height - box.top - box.bottom;
  const colW = width / Math.max(1, columns);
  return {
    left: box.left,
    top: box.top,
    width,
    height,
    columns,
    axisTop,
    colW,
    x: (col) => box.left + col * colW,
    y: (v) => box.top + height - (v / Math.max(1, axisTop)) * height,
  };
}

// ------------------------------------------------------------- lines

/**
 * Lines with equal values in a row sit [1.8] px apart, centred on the value,
 * so none hides another; a line alone at its value stays on it. The order
 * among equal lines is the lines' own, so they keep their places.
 */
export function nudges(
  values: readonly (readonly (number | null)[])[],
  gap: number = G.lineGapPx,
): number[][] {
  const out = values.map((v) => v.map(() => 0));
  const rows = Math.max(0, ...values.map((v) => v.length));
  for (let r = 0; r < rows; r++) {
    const groups = new Map<number, number[]>();
    values.forEach((v, line) => {
      const value = v[r];
      if (value === null || value === undefined) return;
      groups.set(value, [...(groups.get(value) ?? []), line]);
    });
    for (const lines of groups.values()) {
      if (lines.length < 2) continue;
      lines.forEach((line, k) => {
        out[line]![r] = (k - (lines.length - 1) / 2) * gap;
      });
    }
  }
  return out;
}

const r1 = (n: number) => Math.round(n * 10) / 10;

/** A row's point across: the middle of its phase's column. */
export const pointX = (frame: Pick<PlotFrame, 'x' | 'colW'>, col: number): number =>
  frame.x(col) + frame.colW / 2;

/**
 * A line drawn straight from point to point (55, section 6): each row's
 * value is a point in the middle of its phase's column. Gaps (a hiker who
 * left) lift the pen.
 */
export function linePath(
  values: readonly (number | null)[],
  offsets: readonly number[],
  slots: readonly number[],
  frame: Pick<PlotFrame, 'x' | 'y' | 'colW'>,
): string {
  let d = '';
  let down = false;
  values.forEach((v, i) => {
    if (v === null) {
      down = false;
      return;
    }
    const x = r1(pointX(frame, slots[i] ?? 0));
    const y = r1(frame.y(v) + (offsets[i] ?? 0));
    d += `${down ? 'L' : 'M'}${x},${y} `;
    down = true;
  });
  return d.trim();
}

/** Each point on a line, for its dots: where it sits, and its row. */
export function linePoints(
  values: readonly (number | null)[],
  offsets: readonly number[],
  slots: readonly number[],
  frame: Pick<PlotFrame, 'x' | 'y' | 'colW'>,
): { x: number; y: number; row: number }[] {
  return values.flatMap((v, i) =>
    v === null
      ? []
      : [{ x: r1(pointX(frame, slots[i] ?? 0)), y: r1(frame.y(v) + (offsets[i] ?? 0)), row: i }],
  );
}

/** Where a line ends: its last point's column and value, for its name. */
export function lineEnd(
  values: readonly (number | null)[],
  slots: readonly number[],
): { col: number; value: number; row: number } | null {
  for (let i = values.length - 1; i >= 0; i--) {
    const v = values[i];
    if (v !== null && v !== undefined) return { col: slots[i] ?? 0, value: v, row: i };
  }
  return null;
}

/**
 * Labels nudged apart: each at least `gap` from the next, as near its own
 * height as it can be, kept between `lo` and `hi`. In the given order.
 */
export function spreadLabels(ys: readonly number[], gap: number, lo: number, hi: number): number[] {
  const order = ys.map((y, i) => ({ y, i })).sort((a, b) => a.y - b.y || a.i - b.i);
  const placed = order.map((o) => o.y);
  for (let k = 0; k < placed.length; k++) {
    placed[k] = Math.max(placed[k]!, lo, k ? placed[k - 1]! + gap : -Infinity);
  }
  for (let k = placed.length - 1; k >= 0; k--) {
    placed[k] = Math.min(placed[k]!, hi, k < placed.length - 1 ? placed[k + 1]! - gap : Infinity);
  }
  const out = [...ys];
  order.forEach((o, k) => {
    out[o.i] = placed[k]!;
  });
  return out;
}

// ------------------------------------------------------------- the tooltip

/** The hikers with a row in the tooltip at this phase: ticked, and still on the hike. */
export function tipHikers<H extends { id: HikerId }>(
  history: readonly PhaseSnap[],
  hikers: readonly H[],
  hidden: ReadonlySet<string>,
  at: number,
): H[] {
  return hikers.filter((h) => !hidden.has(h.id) && presence(history, h.id)[at]);
}

/** `EN 6 · AP 5`: the open tabs' values for one hiker (CAPS is the party's). */
export function valuesLine(snap: PhaseSnap, open: readonly OpenTab[], owner: string): string {
  return inRowOrder(open)
    .filter((t) => (owner === PARTY) === (t.id === 'caps'))
    .map((t) => {
      const v = valueAt(snap, t.id, owner);
      return v === null ? null : `${TAB_SHORT[t.id]} ${v}`;
    })
    .filter((s): s is string => s !== null)
    .join(' · ');
}
