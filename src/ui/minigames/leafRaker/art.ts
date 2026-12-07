/**
 * Leaf Raker's art in code (mock-up `docs/mockups/dec6-evening/leaf-raker.png`,
 * from `tools/dec6b.py`): the lawn's specks, the tarp's stripes and its
 * edge, the rake (its handle, head and tines), the pointer's cross and the
 * wind's arrows, each as one SVG path per color. The leaves are Leaf
 * Search's (`../leafSearch/art`).
 */
import { int, nextFloat, seedRng } from '../../../engine/rng';
import { lineCells } from '../shell/pixelShapes';
import { pxPath, type Px } from '../shell/pixelPlacement';

/** The lawn's specks (the mock-up's: half lighter, half darker), seeded. */
export function lawnSpecks(seed: number): { light: string; dark: string; tufts: string } {
  const rng = seedRng(seed * 17 + 5);
  const light: Px[] = [];
  const dark: Px[] = [];
  for (let k = 0; k < 900; k++) {
    const p = { x: int(rng, 0, 319), y: int(rng, 20, 205) };
    (nextFloat(rng) < 0.5 ? light : dark).push(p);
  }
  // Little grass tufts (Claude's), so the lawn reads as grass.
  const tufts: Px[] = [];
  for (let k = 0; k < 40; k++) {
    const x = int(rng, 4, 314);
    const y = int(rng, 26, 200);
    tufts.push({ x, y: y - 2, h: 2 }, { x: x + 2, y: y - 3, h: 3 }, { x: x + 4, y: y - 2, h: 2 });
  }
  return { light: pxPath(light), dark: pxPath(dark), tufts: pxPath(tufts) };
}

/** The tarp (x, y, w, h): its stripes (every 6, the mock-up's) and the rolled edge along its top. */
export function tarpPaths(x: number, y: number, w: number, h: number) {
  const stripes: Px[] = [];
  for (let sx = x + 4; sx < x + w - 3; sx += 6) stripes.push({ x: sx, y: y + 4, w: 1, h: h - 8 });
  return {
    stripes: pxPath(stripes),
    roll: { x: x + 4, y: y - 4, w: w - 8, h: 10 },
  };
}

/** A dotted line round the inside of the tarp, `band` in: where leaves can blow off (Tier IV and V). */
export function edgeDots(x: number, y: number, w: number, h: number, band: number): string {
  const dots: Px[] = [];
  const l = x + band;
  const r = x + w - band;
  const t = y + band;
  const b = y + h - band;
  for (let px = l; px <= r; px += 3) dots.push({ x: px, y: t }, { x: px, y: b });
  for (let py = t + 3; py < b; py += 3) dots.push({ x: l, y: py }, { x: r, y: py });
  return pxPath(dots);
}

/**
 * The rake from the hand to the head's middle (both rounded to whole
 * units), the way it points (`nx`, `ny`): the handle, the head across it
 * (`half` each way) and five tines forward.
 */
export function rakePaths(
  hand: { x: number; y: number },
  head: { x: number; y: number },
  nx: number,
  ny: number,
  half: number,
): { handle: string; head: string; tines: string } {
  // Two units thick, as the mock-up's.
  const handle: Px[] = lineCells(hand.x, hand.y, head.x, head.y).map(([x, y]) => ({
    x,
    y,
    w: 2,
    h: 2,
  }));
  const tx = -ny;
  const ty = nx;
  const a = { x: Math.round(head.x - tx * half), y: Math.round(head.y - ty * half) };
  const b = { x: Math.round(head.x + tx * half), y: Math.round(head.y + ty * half) };
  const bar: Px[] = lineCells(a.x, a.y, b.x, b.y).map(([x, y]) => ({ x, y, w: 2, h: 2 }));
  const tines: Px[] = [];
  for (let k = 0; k < 5; k++) {
    const f = -half + (k * 2 * half) / 4;
    const sx = Math.round(head.x + tx * f + nx);
    const sy = Math.round(head.y + ty * f + ny);
    const ex = Math.round(head.x + tx * f + nx * 4);
    const ey = Math.round(head.y + ty * f + ny * 4);
    for (const [x, y] of lineCells(sx, sy, ex, ey)) tines.push({ x, y });
  }
  return { handle: pxPath(handle), head: pxPath(bar), tines: pxPath(tines) };
}

/** The pointer: the mock-up's little cross (7 × 7). */
export const CROSS = ['...a...', '...a...', '.......', 'aa.a.aa', '.......', '...a...', '...a...'];

/** The screen's middle, where the rake's way is taken from (Claude's: a faint ring, 5 × 5). */
export const MIDDLE_RING = ['.aaa.', 'a...a', 'a...a', 'a...a', '.aaa.'];

/**
 * A gust's arrows (the mock-up's: a shaft and a head), `angle` the way it
 * blows: six spread over the lawn, `run` units along their way (they wrap).
 */
export function windArrows(angle: number, run: number): string {
  const cx = Math.cos(angle);
  const cy = Math.sin(angle);
  const cells: Px[] = [];
  const spots = [
    [40, 60],
    [150, 50],
    [90, 110],
    [220, 130],
    [40, 170],
    [170, 175],
  ] as const;
  for (const [x0, y0] of spots) {
    // Along the way, wrapped round the lawn.
    const x = ((((x0 + cx * run) % 340) + 340) % 340) - 10;
    const y = ((((y0 - 24 + cy * run) % 176) + 176) % 176) + 24;
    const tip = { x: Math.round(x + cx * 11), y: Math.round(y + cy * 11) };
    const tail = { x: Math.round(x - cx * 11), y: Math.round(y - cy * 11) };
    for (const [px, py] of lineCells(tail.x, tail.y, tip.x, tip.y)) cells.push({ x: px, y: py });
    // The head: two short strokes back from the tip.
    for (const s of [1, -1]) {
      const bx = Math.round(tip.x - cx * 4 - cy * 3 * s);
      const by = Math.round(tip.y - cy * 4 + cx * 3 * s);
      for (const [px, py] of lineCells(bx, by, tip.x, tip.y)) cells.push({ x: px, y: py });
    }
  }
  return pxPath(cells);
}
