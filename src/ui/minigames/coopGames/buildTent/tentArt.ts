/**
 * Build-a-Tent's pictures (89-co-op-games.md, sections 4 and 12), from
 * Wyatt's prototype (tent.js): 12 pixels a tile, in the LCD greens. The gates
 * and their buttons are red, blue and gold, and the hikers are in their own
 * colors: nothing else isn't green.
 */
import { BALANCE } from '../../../../config/balance';
import type { Gate, Piece, TentMap } from '../../../../minigames/coopGames/buildTent/maze';
import { isPath } from '../../../../minigames/coopGames/grid';
import { inCamp } from '../../../../minigames/coopGames/buildTent/maze';
import type { TentThing } from '../../../../minigames/coopGames/buildTent/logic';
import { g } from '../../../../minigames/greens';
import { mixHex } from '../../../../minigames/hikerColor';
import { type PixelColors } from '../../shell/pixelSprites';
import { drawYou } from '../hikerArt';
import { blob, layer, paintArt, px, type Paint } from '../pixelCanvas';

/** Pixels a tile. */
export const TILE = 12;
export const GATE_HEX: readonly string[] = ['#D0463B', '#4C7CC4', '#E3B43C'];

/** The things' greens. */
export const THING_COLORS: PixelColors = {
  K: g(1),
  B: g(4),
  b: g(3),
  T: g(7),
  t: g(5),
  G: g(5),
  g: g(3),
  R: g(8),
  r: g(6),
  M: g(9),
  m: g(6),
  Y: g(9),
  N: g(2),
};

export const THING_ART: Readonly<Record<Piece | 'flashlight', readonly string[]>> = {
  tarp: [
    '..........',
    '.KKKKKKKK.',
    '.KBBBBBBK.',
    '.KBbBBbBK.',
    '.KBBBBBBK.',
    '.KbBBbBBK.',
    '.KBBBBBBK.',
    '.KBBBBBBK.',
    '.KKKKKKKK.',
    '..........',
  ],
  poles: [
    '........K.',
    '.......KTK',
    '......KTK.',
    '.....KTK..',
    'K...KTK...',
    'KK.KTK....',
    '.KKTK.....',
    '.KTK......',
    'KTK.......',
    '.K........',
  ],
  stakes: [
    '..........',
    '.KK.KK.KK.',
    '.KM.KM.KM.',
    '.KM.KM.KM.',
    '.KM.KM.KM.',
    '.Km.Km.Km.',
    '..K..K..K.',
    '..K..K..K.',
    '..........',
    '..........',
  ],
  mallet: [
    '..........',
    '.KKKKKK...',
    '.KttttK...',
    '.KttttK...',
    '.KKKKKK...',
    '...KTK....',
    '...KTK....',
    '...KTK....',
    '...KTK....',
    '...KKK....',
  ],
  rope: [
    '..........',
    '..KKKKKK..',
    '.KRRRRRRK.',
    'KRrKKKKrRK',
    'KRK....KRK',
    'KRK....KRK',
    'KRrKKKKrRK',
    '.KRRRRRRK.',
    '..KKKKKKr.',
    '.......rr.',
  ],
  rainfly: [
    '....KK....',
    '...KGGK...',
    '..KGGgGK..',
    '..KGgGGK..',
    '.KGGGGgGK.',
    '.KGgGGGGK.',
    'KGGGGgGGGK',
    'KKKKKKKKKK',
    '..........',
    '..........',
  ],
  groundcloth: [
    '..........',
    '..........',
    'KKKKKKKKK.',
    'KtTTTTTTTK',
    'KTTTTTTTKt',
    'KtTTTTTTKt',
    'KKKKKKKKtK',
    '.KtttttttK',
    '..KKKKKKK.',
    '..........',
  ],
  flashlight: [
    '..........',
    '......KKK.',
    '.....KYYYK',
    'KKKKKKYYYK',
    'KNNNNKYYYK',
    'KNmNNKYYYK',
    'KKKKKKYYYK',
    '.....KYYYK',
    '......KKK.',
    '..........',
  ],
};

const RACCOON = [
  '............',
  '..K......K..',
  '.KHK....KHK.',
  '.KHHKKKKHHK.',
  '.KWWWWWWWWK.',
  '.KKKWWWWKKK.',
  '..KWWKKWWK..',
  '...KHHHHK...',
  '..KHHHHHHKKK',
  '..KHHHHHHKHK',
  '..KHKKKKHKKK',
  '...K....K...',
];
const RACCOON_COLORS: PixelColors = { K: g(1), H: g(4), W: g(8) };
const BLACK = '#000000';
const WHITE = '#ffffff';

/** The hedges, the paths and the camp's dirt: they never change, so they're drawn once. */
export function mazeLayer(m: TentMap): Paint {
  const c = layer(m.w * TILE, m.h * TILE);
  const wall = (x: number, y: number) => !isPath(m, x, y);
  for (let y = 0; y < m.h; y++)
    for (let x = 0; x < m.w; x++) {
      const X = x * TILE;
      const Y = y * TILE;
      if (wall(x, y)) hedge(c, m, x, y);
      else {
        const camp = inCamp(m, x, y);
        const odd = (x * 73 + y * 151) % 13;
        px(c, X, Y, TILE, TILE, g(camp ? 8 : 7));
        if (odd === 0) {
          // A flower.
          px(c, X + 4, Y + 5, 1, 3, g(9));
          px(c, X + 3, Y + 6, 3, 1, g(9));
          px(c, X + 4, Y + 6, 1, 1, g(5));
        } else if (odd === 3 || odd === 8) {
          // Grass.
          px(c, X + 7, Y + 3 + (odd % 4), 1, 2, g(6));
          px(c, X + 6, Y + 4 + (odd % 4), 3, 1, g(6));
        }
        if (wall(x, y - 1)) px(c, X, Y, TILE, 2, g(camp ? 7 : 6));
      }
    }
  const cx = m.camp.x * TILE + TILE / 2;
  const cy = m.camp.y * TILE + TILE / 2;
  px(c, cx - 26, cy - 22, 53, 38, g(6));
  for (let k = 0; k < 18; k++)
    px(c, cx - 24 + ((k * 13) % 48), cy - 19 + ((k * 7) % 34), 1, 1, g(5));
  return c;
}

function hedge(c: Paint, m: TentMap, x: number, y: number): void {
  const X = x * TILE;
  const Y = y * TILE;
  const front = isPath(m, x, y + 1);
  px(c, X, Y, TILE, TILE, g(3));
  for (let k = 0; k < 5; k++) {
    const lx = (x * 5 + k * 7 + y * 3) % 10;
    const ly = (y * 7 + k * 5) % (front ? 6 : 10);
    px(c, X + 1 + lx, Y + 1 + ly, 2, 1, g(4));
    px(c, X + 1 + lx, Y + ly, 1, 1, g(4));
  }
  if (front) {
    px(c, X, Y + 7, TILE, 5, g(2));
    px(c, X, Y + 7, TILE, 1, g(4));
    for (let k = 0; k < TILE; k += 3) px(c, X + k + (y % 2), Y + 9, 1, 2, g(1));
    px(c, X, Y + TILE - 1, TILE, 1, g(1));
  }
  if (isPath(m, x - 1, y)) px(c, X, Y, 1, TILE, g(1));
  if (isPath(m, x + 1, y)) px(c, X + TILE - 1, Y, 1, TILE, g(1));
  if (isPath(m, x, y - 1)) px(c, X, Y, TILE, 1, g(1));
}

/** The tent so far: dots where the rest of it goes. (x, y) is the middle of its bottom edge. */
export function drawTent(c: Paint, x: number, y: number, things: readonly TentThing[]): void {
  const has = (kind: Piece) => things.some((t) => t.kind === kind && t.at === 'tent');
  // Half as wide as it is, and how tall.
  const w = 16;
  const h = 13;
  for (let k = 0; k <= h; k += 2) {
    px(c, x - (w * k) / h, y - h + k, 1, 1, g(4));
    px(c, x + (w * k) / h, y - h + k, 1, 1, g(4));
  }
  for (let k = -w; k <= w; k += 2) px(c, x + k, y, 1, 1, g(4));
  if (has('groundcloth')) px(c, x - w - 3, y, w * 2 + 7, 3, g(4));
  if (has('tarp'))
    for (let k = 0; k <= h; k++) {
      const half = Math.round((w * k) / h);
      px(c, x - half, y - h + k, half * 2 + 1, 1, g(k ? 5 : 1));
      px(c, x - half, y - h + k, 1, 1, g(1));
      px(c, x + half, y - h + k, 1, 1, g(1));
      const door = Math.round((3 * (k - 5)) / (h - 5));
      if (k >= 5) px(c, x - door, y - h + k, door * 2 + 1, 1, g(2));
    }
  if (has('poles')) {
    px(c, x, y - h - 4, 1, 5, g(1));
    px(c, x - 1, y - h - 4, 1, 1, g(1));
    // The poles show till the tarp's over them.
    if (!has('tarp'))
      for (let k = 0; k <= h; k++) {
        px(c, x - (w * k) / h, y - h + k, 1, 1, g(1));
        px(c, x + (w * k) / h, y - h + k, 1, 1, g(1));
      }
  }
  if (has('rainfly'))
    for (let k = 0; k <= 6; k++) {
      const half = Math.round(((w - 2) * k) / 6);
      px(c, x - half, y - h + k, half * 2 + 1, 1, g(3));
    }
  if (has('rope'))
    for (let k = 0; k < 8; k++) {
      px(c, x - w - 2 - k * 0.6, y - h + 5 + k, 1, 1, g(9));
      px(c, x + w + 2 + k * 0.6, y - h + 5 + k, 1, 1, g(9));
    }
  if (has('stakes'))
    for (const k of [-w - 6, -w + 1, w - 1, w + 6]) {
      px(c, x + k, y + 1, 1, 3, g(1));
      px(c, x + k, y + 1, 1, 1, g(9));
    }
  if (has('mallet')) paintArt(c, THING_ART.mallet, THING_COLORS, x + w + 4, y - 3);
}

export function drawFire(c: Paint, x: number, y: number, flick: number): void {
  for (const [dx, dy] of [
    [-4, 0],
    [4, 0],
    [0, -3],
    [0, 3],
    [-3, -2],
    [3, 2],
    [-3, 2],
    [3, -2],
  ] as const)
    px(c, x + dx - 1, y + dy - 1, 2, 2, g(4));
  px(c, x - 2, y - 2 - flick, 4, 4, g(9));
  px(c, x - 1, y - 4, 2, 2 + flick, g(9));
  px(c, x - 1, y - 1, 2, 2, g(8));
}

/** A fence across the path, or its two posts while it's open; and its button, pressed while it's open. */
export function drawGate(c: Paint, gate: Gate, open: boolean): void {
  const color = GATE_HEX[gate.color]!;
  const dark = mixHex(color, BLACK, 0.4);
  const light = mixHex(color, WHITE, 0.35);
  const X = gate.x * TILE;
  const Y = gate.y * TILE;
  if (open) {
    px(c, X + 1, Y + 1, 2, 10, dark);
    px(c, X + 9, Y + 1, 2, 10, dark);
  } else {
    for (let k = 0; k < 4; k++) {
      px(c, X + 1 + k * 3, Y + 1, 2, 10, g(1));
      px(c, X + 1 + k * 3, Y + 2, 1, 8, color);
    }
    for (const dy of [3, 8]) {
      px(c, X, Y + dy, TILE, 2, g(1));
      px(c, X, Y + dy, TILE, 1, light);
    }
  }
  const bx = gate.bx * TILE;
  const by = gate.by * TILE;
  px(c, bx + 1, by + 2, 10, 9, g(1));
  px(c, bx + 2, by + 3, 8, 7, open ? dark : color);
  if (!open) {
    px(c, bx + 2, by + 3, 8, 1, light);
    px(c, bx + 2, by + 9, 8, 1, dark);
  }
}

export const drawThing = (c: Paint, kind: TentThing['kind'], x: number, y: number): void =>
  paintArt(c, THING_ART[kind], THING_COLORS, x, y);

/** The light a beam makes on a piece, so it reads in the dark as it does by a lantern. */
export function drawGlow(c: Paint, x: number, y: number): void {
  c.globalAlpha = BALANCE.coopGames.buildTent.beam.pieceGlow;
  blob(c, x, y, 8, 7, { o: g(6), f: g(7) });
  c.globalAlpha = 1;
}

/** Where a beam has just been: only the piece's edges, faintly. */
export function drawThingOutline(c: Paint, kind: TentThing['kind'], x: number, y: number): void {
  const rows = THING_ART[kind];
  const has = (i: number, j: number) => (rows[j]?.[i] ?? '.') !== '.';
  c.globalAlpha = BALANCE.coopGames.buildTent.beam.pieceFaint;
  rows.forEach((row, j) =>
    [...row].forEach((_, i) => {
      if (has(i, j) && !(has(i - 1, j) && has(i + 1, j) && has(i, j - 1) && has(i, j + 1)))
        px(c, x + i, y + j, 1, 1, g(8));
    }),
  );
  c.globalAlpha = 1;
}

/** A hiker at (x, y), their tile's top left. */
/** Over a hiker's head, never in the dark: what they hold, and an arrow over this player's own. */
export function drawTag(
  c: Paint,
  x: number,
  y: number,
  color: string,
  holds: TentThing['kind'] | null,
  you: boolean,
): void {
  const top = holds ? y - 13 : y;
  if (holds) {
    px(c, x, y - 13, 12, 12, g(1));
    px(c, x + 1, y - 12, 10, 10, g(7));
    drawThing(c, holds, x + 1, y - 12);
  }
  if (you) drawYou(c, x, top, color);
}

export const drawRaccoon = (c: Paint, x: number, y: number): void =>
  paintArt(c, RACCOON, RACCOON_COLORS, x, y);
