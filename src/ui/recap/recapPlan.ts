/**
 * The trail recap's plan (80-trail-recap-icon-costs-and-tier-v.md, section
 * 1.3), worked out from a hike's trail record before anything is drawn:
 *
 * - **The stack:** each section's map as a card, the first at the bottom.
 * - **The steps:** every move with its time, the lines it walks and the ones
 *   it's the first to walk (those take the mover's color).
 * - **The clock:** out from where the hike ended, in to the first section,
 *   the moves section by section, and back out to the whole trail.
 * - **The camera and the tokens** at any time on that clock.
 *
 * Pure, so it's all tested without a screen. World px here are the map's own;
 * the camera's zoom turns them into stage px.
 */
import { BALANCE } from '../../config/balance';
import { areaDef } from '../../content/areas';
import { biome } from '../../content/biomes';
import {
  sectionOfRecord,
  type BiomeId,
  type HikerId,
  type LineId,
  type Phase,
  type Section,
  type TileId,
  type TrailMove,
  type TrailRecord,
  type TrailSection,
} from '../../engine';
import { HEX, type Point } from '../map/mapLayout';
import { mapGeometry, type MapGeometry } from '../map/illustrated/geometry';
import { landRect } from '../map/illustrated/land/model';
import type { MapStyle } from '../map/mapStyleSetting';

const R = BALANCE.ui.recap;

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** One section's map in the stack. */
export interface RecapCard {
  rec: TrailSection;
  /** The section to draw, at its end: tiles visited or not, lines and their first walkers. */
  section: Section;
  /** `BIOME 1 · MEADOW`. */
  label: string;
  /** `Days 6–10`. */
  days: string;
  geo: Readonly<Record<MapStyle, MapGeometry>>;
  /** Where the section's own (0, 0) is in the stack. */
  dx: number;
  dy: number;
  /** Its card in the stack: the land's rectangle. */
  box: Box;
}

/** One line of a move, and which way it's walked. */
export interface RecapLeg {
  line: LineId;
  /** From the line's b to its a. */
  back: boolean;
}

export interface RecapStep {
  card: number;
  move: TrailMove;
  /** When it starts, from the first move's start, and how long it takes (seconds). */
  at: number;
  dur: number;
  /** The lines it walks, in order. None when no line joins its tiles (off the trail). */
  legs: readonly RecapLeg[];
  /** The lines it's the first to walk: they take the mover's color. */
  first: readonly LineId[];
}

/** Where a hiker's token is: a tile of a card. */
export interface Place {
  card: number;
  tile: TileId;
}

export interface RecapPlan {
  cards: readonly RecapCard[];
  steps: readonly RecapStep[];
  /** The whole stack, every card in it. */
  box: Box;
  /** The moves' time, first to last, glides between sections included (seconds). */
  replay: number;
  /** Each hiker's place before each step, and after the last (`steps.length`). */
  places: readonly Readonly<Record<HikerId, Place>>[];
  /** Each hiker's place as each card's moves begin (nobody who left before it). */
  starts: readonly Readonly<Record<HikerId, Place>>[];
  /** Each card's first walkers: the step that walks a line first, or -1 (walked before the record). */
  walked: readonly Readonly<Record<LineId, { by: HikerId; step: number }>>[];
  /** How many moves each hiker led. */
  led: Readonly<Record<HikerId, number>>;
  /** Where the hike ended, in the stack. */
  end: Point;
}

/** A hiker the recap follows (a hike's, or a past hike's). */
export interface RecapHiker {
  id: HikerId;
  name: string;
  color: string;
  colorId?: string | undefined;
  /** They left the hike before its end. */
  left?: boolean | undefined;
}

/** A section's label (section 1.3). `biomes`: how many the run has; past them are Endless's loops. */
export function recapLabel(rec: TrailSection, biomes: number): string {
  if (rec.index >= biomes) {
    const area = rec.bands?.length === 1 ? areaDef(2).caps : biome(rec.biome).name.toUpperCase();
    return `LOOP ${rec.index - biomes + 1} · ${area}`;
  }
  // Black Diamond's one long section is the whole trail.
  if (biomes === 1 && rec.bands) return 'BLACK DIAMOND · THE NIGHTMARE LANDS';
  return `BIOME ${rec.index + 1} · ${biome(rec.biome).name.toUpperCase()}`;
}

const daysLine = (from: number, to: number): string =>
  to <= from ? `Day ${from}` : `Days ${from}–${to}`;

/** `3 biomes · 14 days`. */
export const recapWords = (biomes: number, days: number): string =>
  `${biomes} biome${biomes === 1 ? '' : 's'} · ${days} day${days === 1 ? '' : 's'}`;

/** The button on the score and in Past Hikes (section 1.2). */
export const RECAP_BUTTON = 'TRAIL RECAP';

/** `led 14 steps`. */
export const ledWords = (n: number): string => `led ${n} step${n === 1 ? '' : 's'}`;

/** The day chip: `DAY 3 · AFTERNOON`. */
export const dayWords = (day: number, phase: Phase): string =>
  `DAY ${day} · ${phase.toUpperCase()}`;

/** A hike with a record and at least one move has a recap. */
export const hasRecap = (trail: TrailRecord | undefined): trail is TrailRecord =>
  !!trail && trail.sections.length > 0 && trail.moves.length > 0;

/** The section's cards, stacked from the first at the bottom to the last at the top. */
function stackCards(
  trail: TrailRecord,
  { seed, biomes, day }: { seed: number; biomes: number; day: number },
): RecapCard[] {
  const cards: RecapCard[] = [];
  let bottom = 0;
  trail.sections.forEach((rec, i) => {
    const section = sectionOfRecord(rec);
    const at = { runSeed: seed, sectionIndex: rec.index };
    const geo = {
      classic: mapGeometry(section, { style: 'classic', ...at }),
      illustrated: mapGeometry(section, { style: 'illustrated', ...at }),
    };
    const land = landRect(Object.values(geo.illustrated.centers), HEX.h / 2);
    const box = { x: -land.width / 2, y: bottom - land.height, w: land.width, h: land.height };
    const next = trail.sections[i + 1];
    cards.push({
      rec,
      section,
      label: recapLabel(rec, biomes),
      days: daysLine(rec.day, next ? next.day - 1 : day),
      geo,
      dx: box.x - land.x0,
      dy: box.y - land.y0,
      box,
    });
    bottom = box.y - R.sectionGap;
  });
  return cards;
}

/** A move's lines, in order: its own line, or the ones on the way of a longer move. */
function legsOf(section: Section, move: TrailMove): RecapLeg[] {
  const legs: RecapLeg[] = [];
  let at = move.from;
  const lines = move.via
    ? move.via.map((id) => section.lines.find((l) => l.id === id))
    : [
        section.lines.find(
          (l) => (l.a === move.from && l.b === move.to) || (l.b === move.from && l.a === move.to),
        ),
      ];
  for (const l of lines) {
    if (!l || (l.a !== at && l.b !== at)) return [];
    legs.push({ line: l.id, back: l.b === at });
    at = l.b === at ? l.a : l.b;
  }
  return at === move.to ? legs : [];
}

/** How long each move takes: its share of the replay, inside the bounds. */
export const stepSeconds = (moves: number): number =>
  Math.max(R.stepSeconds.min, Math.min(R.stepSeconds.max, R.replaySeconds / Math.max(1, moves)));

export function recapPlan(
  trail: TrailRecord,
  hikers: readonly RecapHiker[],
  about: { seed: number; biomes: number; day: number },
): RecapPlan {
  const cards = stackCards(trail, about);
  const each = stepSeconds(trail.moves.length);
  const steps: RecapStep[] = [];
  const places: Record<HikerId, Place>[] = [];
  const starts: Record<HikerId, Place>[] = [];
  const walked: Record<LineId, { by: HikerId; step: number }>[] = [];
  const led: Record<HikerId, number> = Object.fromEntries(hikers.map((h) => [h.id, 0]));

  // The last section each hiker moved in: one who left the hike isn't drawn after it.
  const lastIn: Record<HikerId, number> = {};
  for (const m of trail.moves) for (const id of [m.by, ...(m.with ?? [])]) lastIn[id] = m.s;

  let at = 0;
  let now: Record<HikerId, Place> = {};
  cards.forEach((card, c) => {
    const { rec, section } = card;
    // Each section's first glide up to it takes its own time.
    if (c > 0) at += R.glideSeconds;
    const moves = trail.moves.filter((m) => m.s === rec.index);
    now = {};
    for (const h of hikers) {
      if (h.left && (lastIn[h.id] ?? -1) < rec.index) continue;
      // Everyone starts at the trailhead, or where the record first finds them.
      const seen = moves.find((m) => m.by === h.id || m.with?.includes(h.id));
      const tile = seen && c === 0 && section.tiles[seen.from] ? seen.from : section.trailheadId;
      now[h.id] = { card: c, tile };
    }
    starts.push({ ...now });
    const mine: Record<LineId, { by: HikerId; step: number }> = {};
    for (const move of moves) {
      // A tile the record doesn't have (a broken save): skipped.
      if (!section.tiles[move.from] || !section.tiles[move.to]) continue;
      const legs = legsOf(section, move);
      const first = legs.map((l) => l.line).filter((id) => !mine[id]);
      for (const id of first) mine[id] = { by: rec.walked?.[id] ?? move.by, step: steps.length };
      const group = [move.by, ...(move.with ?? [])];
      // They may have got to `from` another way (a Teleport, a challenge): the token jumps there.
      const before = { ...now };
      for (const id of group) if (before[id]) before[id] = { card: c, tile: move.from };
      places.push(before);
      steps.push({ card: c, move, at, dur: each, legs, first });
      now = { ...before };
      for (const id of group) if (now[id]) now[id] = { card: c, tile: move.to };
      led[move.by] = (led[move.by] ?? 0) + 1;
      at += each;
    }
    // Lines walked before the record started (an older save): colored from the start.
    for (const [id, by] of Object.entries(rec.walked ?? {})) mine[id] ??= { by, step: -1 };
    walked.push(mine);
  });
  places.push(now);

  const top = cards.at(-1)!.box;
  const low = cards[0]!.box;
  const wide = Math.max(...cards.map((c) => c.box.w));
  return {
    cards,
    steps,
    box: { x: -wide / 2, y: top.y, w: wide, h: low.y + low.h - top.y },
    replay: at,
    places,
    starts,
    walked,
    led,
    end: endOf(cards, steps),
  };
}

/** Where the hike ended: the last card's checkpoint if anyone reached it, else the last tile moved to. */
function endOf(cards: readonly RecapCard[], steps: readonly RecapStep[]): Point {
  const last = cards.at(-1)!;
  const { section } = last;
  const done = section.tiles[section.checkpointId]?.visited;
  const step = steps.findLast((s) => s.card === cards.length - 1);
  const tile = done ? section.checkpointId : (step?.move.to ?? section.trailheadId);
  return tilePoint(last, tile, 'illustrated');
}

/** A tile's middle, in the stack. */
export function tilePoint(card: RecapCard, tile: TileId, style: MapStyle): Point {
  const p = card.geo[style].centers[tile] ?? { x: 0, y: 0 };
  return { x: p.x + card.dx, y: p.y + card.dy };
}

/** A step's whole path in its section's own px: each line's points, the way they're walked. */
export function stepPath(card: RecapCard, step: RecapStep, style: MapStyle): Point[] {
  const geo = card.geo[style];
  const ends = [geo.centers[step.move.from], geo.centers[step.move.to]].filter(
    (p): p is Point => !!p,
  );
  if (!step.legs.length) return ends;
  return step.legs.flatMap((leg, i) => {
    const pts = [...(geo.paths[leg.line] ?? [])];
    if (leg.back) pts.reverse();
    return i ? pts.slice(1) : pts;
  });
}

/** The first `k` (0–1) of a path, by length: its points up to there, the last one on the spot. */
export function pathUpTo(pts: readonly Point[], k: number): Point[] {
  if (pts.length < 2) return [...pts];
  const lens = pts.slice(1).map((p, i) => Math.hypot(p.x - pts[i]!.x, p.y - pts[i]!.y));
  let left = Math.max(0, Math.min(1, k)) * lens.reduce((a, b) => a + b, 0);
  const out: Point[] = [pts[0]!];
  for (let i = 0; i < lens.length; i++) {
    const a = pts[i]!;
    const b = pts[i + 1]!;
    if (left < lens[i]!) {
      const t = lens[i] ? left / lens[i]! : 0;
      out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
      return out;
    }
    left -= lens[i]!;
    out.push(b);
  }
  return out;
}

/** The point `k` (0–1) of the way along a path. */
export const pathPoint = (pts: readonly Point[], k: number): Point =>
  pathUpTo(pts, k).at(-1) ?? { x: 0, y: 0 };

/** The step playing at a moment of the replay: the last one started, or -1 before the first. */
export function stepAt(plan: RecapPlan, t: number): number {
  let lo = 0;
  let hi = plan.steps.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (plan.steps[mid]!.at <= t) lo = mid + 1;
    else hi = mid;
  }
  return lo - 1;
}

// ── The clock ────────────────────────────────────────────────────────────────

export type RecapPart = 'out' | 'in' | 'replay' | 'back' | 'end';

export interface RecapClock {
  /** The zoom-out from where the hike ended, then a hold on the whole trail. */
  out: number;
  /** The camera starts in to the first section. */
  in: number;
  /** The first move. */
  replay: number;
  /** The last move is done (and a hold): the camera starts back out. */
  back: number;
  end: number;
}

export function recapClock(plan: RecapPlan): RecapClock {
  const out = R.zoomOutSeconds;
  const inAt = out + R.holdSeconds;
  const replay = inAt + R.easeSeconds;
  const back = replay + plan.replay + R.holdSeconds;
  return { out, in: inAt, replay, back, end: back + R.easeSeconds };
}

export const partAt = (clock: RecapClock, t: number): RecapPart =>
  t >= clock.end
    ? 'end'
    : t >= clock.back
      ? 'back'
      : t >= clock.replay
        ? 'replay'
        : t >= clock.in
          ? 'in'
          : 'out';

// ── The camera ───────────────────────────────────────────────────────────────

/** The stack point in the middle of the view, and the zoom. */
export interface Pose {
  x: number;
  y: number;
  zoom: number;
}

/** The screen's parts, in stage px: the whole view, and where the whole trail goes. */
export interface RecapView {
  view: Box;
  /** The whole trail at first, and at the end (beside or over the key). */
  whole: Box;
  end: Box;
  /** A section taller than this zoom allows is followed instead of shown whole. */
  minZoom: number;
}

const ease = (u: number) => {
  const k = Math.max(0, Math.min(1, u));
  return k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2;
};
const clamp = (v: number, a: number, b: number) =>
  a > b ? (a + b) / 2 : Math.max(a, Math.min(b, v));

/** A pose that fits a box of the stack inside a part of the view. */
export function fitPose(box: Box, into: Box, view: Box): Pose {
  const zoom = Math.min(into.w / box.w, into.h / box.h);
  return {
    zoom,
    x: box.x + box.w / 2 - (into.x + into.w / 2 - (view.x + view.w / 2)) / zoom,
    y: box.y + box.h / 2 - (into.y + into.h / 2 - (view.y + view.h / 2)) / zoom,
  };
}

/** From one pose to another: a zoom keeps its fixed point still, a glide eases straight across. */
export function between(a: Pose, b: Pose, u: number): Pose {
  const k = ease(u);
  if (k <= 0) return a;
  if (k >= 1) return b;
  const wa = 1 / a.zoom;
  const wb = 1 / b.zoom;
  const w = wa * (wb / wa) ** k;
  const s = Math.abs(wb - wa) / Math.max(wa, wb) > 0.02 ? (w - wa) / (wb - wa) : k;
  return { zoom: 1 / w, x: a.x + (b.x - a.x) * s, y: a.y + (b.y - a.y) * s };
}

/** How many moves each way the camera averages over when it follows a tall section. */
const FOLLOW = 5;

/** One section on screen: about 80% of its height, or nearer and following the hikers up a long one. */
export function sectionPose(plan: RecapPlan, card: number, focusY: number, v: RecapView): Pose {
  const { box } = plan.cards[card]!;
  const fit = Math.min((v.view.h * R.sectionZoom) / box.h, (v.view.w * 0.94) / box.w);
  const zoom = Math.max(fit, v.minZoom);
  if (zoom === fit) return { zoom, x: box.x + box.w / 2, y: box.y + box.h / 2 };
  // A long one: its own edges stay near the view's.
  const half = (v.view.h * R.sectionZoom) / 2 / zoom;
  return {
    zoom,
    x: box.x + box.w / 2,
    y: clamp(focusY, box.y + half, box.y + box.h - half),
  };
}

/** The height the camera follows at a move: the average of the moves around it in its section. */
function focusAt(plan: RecapPlan, i: number): number {
  const step = plan.steps[i]!;
  const near = plan.steps
    .slice(Math.max(0, i - FOLLOW), i + FOLLOW + 1)
    .filter((s) => s.card === step.card);
  const ys = near.map((s) => tilePoint(plan.cards[s.card]!, s.move.to, 'illustrated').y);
  return ys.reduce((a, b) => a + b, 0) / ys.length;
}

const trailheadY = (plan: RecapPlan, card: number): number => {
  const c = plan.cards[card]!;
  return tilePoint(c, c.section.trailheadId, 'illustrated').y;
};

/** The section on screen at a moment of the replay, and how far the glide up to it has got (0–1). */
export function sectionAt(plan: RecapPlan, t: number): { card: number; glide: number } {
  const at = arrivals(plan);
  let card = 0;
  for (let c = 1; c < at.length; c++) if (t >= at[c]! - R.glideSeconds) card = c;
  const glide = card === 0 ? 1 : Math.min(1, (t - (at[card]! - R.glideSeconds)) / R.glideSeconds);
  return { card, glide };
}

/** The camera while the moves play (`t` from the first move). */
function replayPose(plan: RecapPlan, t: number, v: RecapView): Pose {
  const { card, glide } = sectionAt(plan, t);
  const here = (c: number, at: number): Pose => {
    const i = stepAt(plan, at);
    const steps = plan.steps;
    const cur = steps[i];
    if (!cur || cur.card !== c) return sectionPose(plan, c, trailheadY(plan, c), v);
    // From the last move's height to this one's, over the move.
    const k = Math.min(1, (at - cur.at) / cur.dur);
    const prev = steps[i - 1];
    const a = prev && prev.card === c ? focusAt(plan, i - 1) : trailheadY(plan, c);
    return sectionPose(plan, c, a + (focusAt(plan, i) - a) * k, v);
  };
  if (glide < 1) {
    const start = arrivals(plan)[card]!;
    return between(here(card - 1, start - R.glideSeconds), here(card, start - 1e-6), glide);
  }
  return here(card, t);
}

/** When the camera reaches each section: its first move's time (or its place in the clock). */
export function arrivals(plan: RecapPlan): number[] {
  const known = arrivalCache.get(plan);
  if (known) return known;
  const out: number[] = [];
  let at = 0;
  plan.cards.forEach((_, c) => {
    if (c > 0) at += R.glideSeconds;
    out.push(at);
    for (const s of plan.steps) if (s.card === c) at += s.dur;
  });
  arrivalCache.set(plan, out);
  return out;
}
const arrivalCache = new WeakMap<RecapPlan, number[]>();

/** The camera at a time on the recap's clock. */
export function poseAt(plan: RecapPlan, clock: RecapClock, t: number, v: RecapView): Pose {
  const whole = fitPose(plan.box, v.whole, v.view);
  const part = partAt(clock, t);
  if (part === 'out') {
    return between({ ...plan.end, zoom: 1 }, whole, t / clock.out);
  }
  if (part === 'in') {
    return between(whole, replayPose(plan, 0, v), (t - clock.in) / (clock.replay - clock.in));
  }
  if (part === 'replay') return replayPose(plan, Math.min(t - clock.replay, plan.replay), v);
  const end = fitPose(plan.box, v.end, v.view);
  if (part === 'end') return end;
  return between(
    replayPose(plan, plan.replay, v),
    end,
    (t - clock.back) / (clock.end - clock.back),
  );
}

/** A stack point on the stage. */
export const toStage = (pose: Pose, p: Point, view: Box): Point => ({
  x: view.x + view.w / 2 + (p.x - pose.x) * pose.zoom,
  y: view.y + view.h / 2 + (p.y - pose.y) * pose.zoom,
});

/** The biomes a record names, for tests and the title. */
export const biomesIn = (trail: TrailRecord): BiomeId[] => trail.sections.map((s) => s.biome);
