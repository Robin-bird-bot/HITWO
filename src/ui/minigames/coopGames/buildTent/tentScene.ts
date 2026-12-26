/**
 * Build-a-Tent's picture each frame (89-co-op-games.md, sections 4.1 and
 * 4.5): the part of the maze around this player's own hiker, and the dark.
 *
 * The dark is each screen's own, worked out from where everyone is: what a
 * lantern lights (hedges stop it) is seen, and stays dimly. The flashlight
 * goes over hedges and shows their outlines, and the tent's pieces while it's
 * on them (97-co-op-changes.md, section 8). Never a button or a path.
 */
import { BALANCE } from '../../../../config/balance';
import { gateOpen, isLight, type TentState } from '../../../../minigames/coopGames/buildTent/logic';
import { isPath } from '../../../../minigames/coopGames/grid';
import { type TentMap } from '../../../../minigames/coopGames/buildTent/maze';
import { placeNow, STEP, type Spot } from '../../../../minigames/coopGames/walk';
import { g } from '../../../../minigames/greens';
import { drawHiker } from '../hikerArt';
import { px, type Paint } from '../pixelCanvas';
import {
  drawFire,
  drawGlow,
  drawGate,
  drawRaccoon,
  drawTag,
  drawTent,
  drawThing,
  drawThingOutline,
  TILE,
} from './tentArt';

const BT = BALANCE.coopGames.buildTent;

/** The maze's part of the scene: under the HUD, over the pieces bar. */
export const VIEW = { x: 0, y: 21, w: 320, h: 190 };

/** Room over the top row for what a hiker there holds over their head. */
const HEADROOM = 9;

/** The view's top left in the maze, in pixels: around this hiker, and never past the maze's edges. */
export function cameraOn(m: Pick<TentMap, 'w' | 'h'>, at: Spot): Spot {
  const along = (p: number, size: number, view: number, least: number) =>
    size <= view
      ? Math.round((size - view) / 2)
      : Math.round(Math.max(least, Math.min(size - view, p * TILE + TILE / 2 - view / 2)));
  return {
    x: along(at.x, m.w * TILE, VIEW.w, 0),
    y: along(at.y, m.h * TILE, VIEW.h, -HEADROOM),
  };
}
/** A point on the scene as a place in the maze, in tiles (a tile's middle is at .5). */
export const tileAt = (cam: Spot, p: Spot): Spot => ({
  x: (p.x - VIEW.x + cam.x) / TILE,
  y: (p.y - VIEW.y + cam.y) / TILE,
});

/** Which tiles a lantern lights: everything within reach that no hedge hides (and the hedges themselves). */
export function litFrom(m: TentMap, at: Spot, reach: number = BT.lantern.sees): Set<number> {
  const lit = new Set<number>();
  const rays = 28;
  const bit = 0.2;
  for (let r = 0; r < rays; r++) {
    const a = (r / rays) * Math.PI * 2;
    let x = at.x + 0.5;
    let y = at.y + 0.5;
    lit.add(Math.floor(y) * m.w + Math.floor(x));
    for (let k = 0; k < reach / bit; k++) {
      x += Math.cos(a) * bit;
      y += Math.sin(a) * bit;
      const [tx, ty] = [Math.floor(x), Math.floor(y)];
      if (tx < 0 || ty < 0 || tx >= m.w || ty >= m.h) break;
      lit.add(ty * m.w + tx);
      if (!isPath(m, tx, ty)) break;
    }
  }
  return lit;
}

/** Camp and the hedges round it: the fire lights them. */
function litCamp(m: TentMap): Set<number> {
  const lit = new Set<number>();
  for (let y = m.camp.y - 3; y <= m.camp.y + 3; y++)
    for (let x = m.camp.x - 3; x <= m.camp.x + 3; x++) lit.add(y * m.w + x);
  return lit;
}

/** How brightly a beam from `from` at angle `a` lights this tile (0–1). */
export function beamOn(from: Spot, a: number, x: number, y: number): number {
  const dx = x + 0.5 - from.x;
  const dy = y + 0.5 - from.y;
  const far = Math.hypot(dx, dy);
  if (far > BT.beam.far || far < 0.5) return 0;
  const off = Math.atan2(dy, dx) - a;
  const turn = Math.abs(Math.atan2(Math.sin(off), Math.cos(off)));
  return turn > BT.beam.half ? 0 : (1 - far / BT.beam.far) * (1 - turn / BT.beam.half);
}

/** Where a walker's flashlight is, and the way it points (null: they aren't holding one). */
export function beamOf(s: TentState, place: number): { from: Spot; a: number } | null {
  const w = s.walkers[place]!;
  if (!isLight(s, w.holds)) return null;
  const at = placeNow(w);
  const from = { x: at.x + 0.5, y: at.y + 0.5 };
  const [fx, fy] = STEP[w.face]!;
  const to = w.aim ?? { x: from.x + fx, y: from.y + fy };
  return { from, a: Math.atan2(to.y - from.y, to.x - from.x) };
}

/** The pieces lying in a flashlight's beam right now, by their place in `things`. */
export function piecesInBeam(s: TentState): number[] {
  const beams = s.walkers.flatMap((_, i) => beamOf(s, i) ?? []);
  return s.things.flatMap((t, i) =>
    t.at === 'ground' &&
    t.kind !== 'flashlight' &&
    beams.some((b) => beamOn(b.from, b.a, t.x, t.y) > 0)
      ? [i]
      : [],
  );
}

/** What this screen remembers: the tiles seen, and when (game seconds). */
export type Seen = Map<number, number>;
/** The pieces a beam has shown, by their place in `things`: where each lay, and when it last was (game seconds). */
export type Spotted = Map<number, Spot & { at: number }>;

/**
 * The beams' pieces this frame: the ones they're on, and the ones they've
 * left that still show as outlines. `spotted` is kept up to date. A piece
 * that's been picked up since has no outline.
 */
export function spotPieces(s: TentState, spotted: Spotted): { lit: number[]; outlines: number[] } {
  const lit = piecesInBeam(s);
  for (const i of lit) spotted.set(i, { x: s.things[i]!.x, y: s.things[i]!.y, at: s.time });
  for (const [i, p] of spotted) {
    const t = s.things[i]!;
    const gone = t.at !== 'ground' || t.x !== p.x || t.y !== p.y;
    if (gone || s.time - p.at >= BT.beam.pieceSec) spotted.delete(i);
  }
  return { lit, outlines: [...spotted.keys()].filter((i) => !lit.includes(i)) };
}

export interface TentPicture {
  game: TentState;
  /** The view's top left in the maze (pixels). */
  cam: Spot;
  /** This player's place: their hiker's on top, with the arrow. */
  me: number;
  colorOf(place: number): string;
  seen: Seen;
  spotted: Spotted;
  /** The hedges and paths, and a spare layer as big as the view for the dark. */
  maze: Paint;
  dark: Paint;
  /** No bobbing or flickering. */
  calm: boolean;
  /** Out of time: the lights come up, and what's still out there is marked. */
  answer: boolean;
}

export function drawTentScene(c: Paint, p: TentPicture): void {
  const { game: s, cam, me } = p;
  const m = s.map;
  const { width, height } = c.canvas;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.imageSmoothingEnabled = false;
  px(c, 0, 0, width, height, g(0));
  c.translate(-cam.x, -cam.y);
  c.drawImage(p.maze.canvas, 0, 0);

  const cx = m.camp.x * TILE + TILE / 2;
  const cy = m.camp.y * TILE + TILE / 2;
  drawTent(c, cx, cy - 7, s.things);
  drawFire(c, cx + 19, cy + 17, p.calm ? 0 : Math.floor(s.time / 0.16) % 2);
  for (const gate of m.gates) drawGate(c, gate, gateOpen(s, gate));
  const lying = (t: TentState['things'][number], draw = drawThing) => {
    const bob = p.calm ? 0 : Math.floor(s.time / 0.4 + t.x) % 2;
    draw(c, t.kind, t.x * TILE + 1, t.y * TILE + 1 - bob);
  };
  for (const t of s.things) if (t.at === 'ground') lying(t);

  const dark = BT.tiers[s.tier].dark && !p.answer;
  const lights = dark
    ? s.walkers.map((w) => ({ at: placeNow(w), lit: litFrom(m, placeNow(w)) }))
    : [];
  const camp = dark ? litCamp(m) : null;
  if (s.raccoon) {
    const r = placeNow(s.raccoon);
    const on = Math.round(r.y) * m.w + Math.round(r.x);
    // In the dark it shows only in someone's light.
    if (!dark || camp!.has(on) || lights.some((l) => l.lit.has(on)))
      drawRaccoon(c, r.x * TILE, r.y * TILE);
  }
  const order = [...s.walkers.keys()].sort((a, b) => Number(a === me) - Number(b === me));
  for (const i of order) {
    const at = placeNow(s.walkers[i]!);
    drawHiker(c, Math.round(at.x * TILE), Math.round(at.y * TILE), p.colorOf(i));
  }
  if (p.answer)
    for (const t of s.things) {
      if (t.at !== 'ground' || t.kind === 'flashlight') continue;
      c.strokeStyle = g(9);
      c.lineWidth = 2;
      c.strokeRect(t.x * TILE - 3, t.y * TILE - 3, TILE + 6, TILE + 6);
    }
  if (dark) {
    drawDark(p, lights, camp!);
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(p.dark.canvas, 0, 0);
    c.translate(-cam.x, -cam.y);
    for (const i of s.walkers.keys()) drawBeam(c, s, i);
    const { lit, outlines } = spotPieces(s, p.spotted);
    for (const i of outlines) lying(s.things[i]!, drawThingOutline);
    for (const i of lit) {
      const t = s.things[i]!;
      drawGlow(c, t.x * TILE + TILE / 2, t.y * TILE + TILE / 2);
      lying(t);
    }
  }
  for (const i of order) {
    const w = s.walkers[i]!;
    const at = placeNow(w);
    const holds = w.holds === null ? null : s.things[w.holds]!.kind;
    drawTag(c, Math.round(at.x * TILE), Math.round(at.y * TILE), p.colorOf(i), holds, i === me);
  }
}

function drawDark(
  p: TentPicture,
  lights: readonly { at: Spot; lit: Set<number> }[],
  camp: Set<number>,
): void {
  const { game: s, cam, seen, dark: d } = p;
  const m = s.map;
  for (const lit of [camp, ...lights.map((l) => l.lit)]) for (const k of lit) seen.set(k, s.time);
  d.setTransform(1, 0, 0, 1, 0, 0);
  d.globalCompositeOperation = 'source-over';
  d.clearRect(0, 0, d.canvas.width, d.canvas.height);
  px(d, 0, 0, d.canvas.width, d.canvas.height, g(0));
  d.globalCompositeOperation = 'destination-out';
  d.translate(-cam.x, -cam.y);
  const tile = (k: number) => d.fillRect((k % m.w) * TILE, Math.floor(k / m.w) * TILE, TILE, TILE);
  const fades = BT.tiers[s.tier].forgets;
  for (const [k, when] of seen) {
    const left = fades ? 1 - (s.time - when) / BT.fadeSec : 1;
    if (left <= 0) seen.delete(k);
    else {
      d.fillStyle = `rgba(0, 0, 0, ${BT.seen * left})`;
      tile(k);
    }
  }
  const glow = (at: Spot, r: number, lit: Set<number>) => {
    const [x, y] = [(at.x + 0.5) * TILE, (at.y + 0.5) * TILE];
    const soft = d.createRadialGradient(x, y, 0, x, y, r * TILE);
    soft.addColorStop(0, 'rgba(0, 0, 0, 1)');
    soft.addColorStop(0.6, 'rgba(0, 0, 0, 0.9)');
    soft.addColorStop(1, 'rgba(0, 0, 0, 0)');
    d.fillStyle = soft;
    for (const k of lit) tile(k);
  };
  glow(m.camp, BT.campLight, camp);
  for (const l of lights) glow(l.at, BT.lantern.light, l.lit);
}

/** The flashlight: a faint beam over the hedges, and their outlines. */
function drawBeam(c: Paint, s: TentState, place: number): void {
  const beam = beamOf(s, place);
  if (!beam) return;
  const { from, a } = beam;
  const far = BT.beam.far;
  const m = s.map;
  const wall = (x: number, y: number) => !isPath(m, x, y);
  for (let y = Math.max(0, Math.floor(from.y - far)); y <= Math.min(m.h - 1, from.y + far); y++)
    for (let x = Math.max(0, Math.floor(from.x - far)); x <= Math.min(m.w - 1, from.x + far); x++) {
      const k = beamOn(from, a, x, y);
      if (!k) continue;
      const X = x * TILE;
      const Y = y * TILE;
      px(c, X, Y, TILE, TILE, `rgba(211, 223, 175, ${0.05 + 0.08 * k})`);
      if (!wall(x, y)) continue;
      const line = `rgba(160, 179, 125, ${0.25 + 0.6 * k})`;
      if (!wall(x - 1, y)) px(c, X, Y, 1, TILE, line);
      if (!wall(x + 1, y)) px(c, X + TILE - 1, Y, 1, TILE, line);
      if (!wall(x, y - 1)) px(c, X, Y, TILE, 1, line);
      if (!wall(x, y + 1)) px(c, X, Y + TILE - 1, TILE, 1, line);
    }
}
