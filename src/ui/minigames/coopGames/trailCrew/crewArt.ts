/**
 * Trail Crew's pictures (89-co-op-games.md, sections 5 and 12; mock-up
 * 89-crew.png): 16 pixels a tile, in the LCD greens. Only the hikers and
 * their gates have another color.
 */
import {
  isBrush,
  type Block,
  type CrewState,
  type CrewTool,
} from '../../../../minigames/coopGames/trailCrew/logic';
import { g } from '../../../../minigames/greens';
import { mixHex } from '../../../../minigames/hikerColor';
import { type PixelColors } from '../../shell/pixelSprites';
import { blob, layer, line, paintArt, px, stamp, type Paint } from '../pixelCanvas';

/** Pixels a tile. */
export const TILE = 16;
const SHADE = 'rgba(17, 26, 16, 0.35)';

/** The brush and the trail: they never change, so they're drawn once. Past the arena it's all brush. */
export function trailLayer(s: CrewState, w: number, h: number, ox: number, oy: number): Paint {
  const c = layer(w, h);
  const wall = (x: number, y: number) => isBrush(s, x, y);
  const [x0, y0] = [-Math.ceil(ox / TILE), -Math.ceil(oy / TILE)];
  for (let y = y0; y * TILE + oy < h; y++)
    for (let x = x0; x * TILE + ox < w; x++) {
      const X = x * TILE + ox;
      const Y = y * TILE + oy;
      if (wall(x, y)) brush(c, wall, x, y, X, Y);
      else {
        px(c, X, Y, TILE, TILE, g(7));
        for (let k = 0; k < 6; k++) {
          const n = (x * 31 + y * 57 + k * 43) % 97;
          px(c, X + (n % 15), Y + ((n * 7 + k * 5) % 15), k % 3 ? 1 : 2, 1, g(k % 5 < 3 ? 6 : 8));
        }
        if (wall(x, y - 1)) px(c, X, Y, TILE, 3, g(6));
      }
    }
  return c;
}

/** A leafy top, and a dark face over the trail below it. */
function brush(
  c: Paint,
  wall: (x: number, y: number) => boolean,
  x: number,
  y: number,
  X: number,
  Y: number,
): void {
  const front = !wall(x, y + 1);
  px(c, X, Y, TILE, TILE, g(3));
  const n = Math.abs(x * 5 + y * 3) + 1;
  for (let k = 0; k < 7; k++) {
    const lx = (n + k * 9) % 13;
    const ly = (Math.abs(y) * 7 + k * 5) % (front ? 9 : 14);
    px(c, X + 1 + lx, Y + 1 + ly, 2, 1, g(4));
    px(c, X + 2 + lx, Y + ly, 1, 1, g(4));
  }
  if (front) {
    px(c, X, Y + 10, TILE, 6, g(2));
    px(c, X, Y + 10, TILE, 1, g(4));
    for (let k = 1; k < TILE; k += 3) px(c, X + k, Y + 12, 1, 3, g(1));
    px(c, X, Y + 15, TILE, 1, g(1));
  }
  if (!wall(x - 1, y)) px(c, X, Y, 1, TILE, g(1));
  if (!wall(x + 1, y)) px(c, X + TILE - 1, Y, 1, TILE, g(1));
  if (!wall(x, y - 1)) px(c, X, Y, TILE, 1, g(1));
}

/** A tool, 13 × 13. */
export function drawTool(c: Paint, tool: CrewTool, x: number, y: number): void {
  stamp(c, `crew-${tool}`, 13, 13, x, y, (t) => {
    if (tool === 'axe') {
      line(t, 2, 10, 8, 4, g(1), 2);
      line(t, 3, 10, 8, 5, g(6));
      px(t, 7, 1, 5, 5, g(1));
      px(t, 8, 2, 3, 3, g(9));
    } else if (tool === 'pickaxe') {
      line(t, 3, 11, 7, 4, g(1), 2);
      line(t, 3, 11, 7, 5, g(6));
      line(t, 2, 4, 11, 2, g(1), 2);
      line(t, 3, 3, 10, 2, g(9));
    } else if (tool === 'bucket') {
      px(t, 2, 4, 9, 7, g(1));
      px(t, 3, 5, 7, 5, g(6));
      px(t, 3, 5, 7, 1, g(9));
      px(t, 4, 1, 5, 1, g(1));
      px(t, 3, 2, 1, 2, g(1));
      px(t, 9, 2, 1, 2, g(1));
    } else {
      blob(t, 7, 7, 3, 3, { o: g(1), f: g(9), s: g(8) });
      px(t, 1, 6, 5, 3, g(1));
      px(t, 2, 7, 4, 1, g(9));
      line(t, 9, 4, 11, 1, g(1));
    }
  });
}

/** A cut stump with the tool lying on it. */
export function drawStump(c: Paint, tool: CrewTool, x: number, y: number): void {
  stamp(c, 'crew-stump', TILE, TILE, x, y, (t) => {
    px(t, 2, 14, 13, 1, SHADE);
    blob(t, 8, 10, 6, 4, { o: g(1), f: g(5), s: g(4), h: g(6) });
    blob(t, 8, 9, 4, 2, { o: g(4), f: g(7) });
  });
  drawTool(c, tool, x + 2, y - 2);
}

function drawLog(c: Paint, across: boolean, x: number, y: number): void {
  if (across)
    stamp(c, 'crew-log-across', 18, 11, x - 1, y + 4, (t) => {
      px(t, 0, 0, 18, 9, g(1));
      px(t, 1, 9, 16, 1, SHADE);
      px(t, 1, 1, 16, 7, g(4));
      px(t, 1, 2, 13, 1, g(5));
      px(t, 3, 4, 11, 1, g(3));
      px(t, 1, 6, 13, 1, g(3));
      blob(t, 15, 4, 2, 3, { o: g(1), f: g(8), s: g(6) });
      px(t, 15, 4, 1, 1, g(5));
    });
  else
    stamp(c, 'crew-log-up', 11, 18, x + 4, y - 1, (t) => {
      px(t, 0, 0, 9, 18, g(1));
      px(t, 1, 1, 7, 16, g(4));
      px(t, 2, 1, 1, 13, g(5));
      px(t, 4, 3, 1, 11, g(3));
      px(t, 6, 1, 1, 13, g(3));
      blob(t, 4, 15, 3, 2, { o: g(1), f: g(8), s: g(6) });
      px(t, 4, 15, 1, 1, g(5));
    });
}
function drawRock(c: Paint, hits: number, small: boolean, x: number, y: number): void {
  const [rx, ry] = small ? [5, 4] : [7, 6];
  stamp(c, `crew-rock-${hits}-${small}`, TILE, TILE, x, small ? y - 1 : y, (t) => {
    if (!small) px(t, 2, 13, 13, 2, SHADE);
    blob(t, 8, 8, rx, ry, { o: g(1), f: g(6), s: g(5), h: g(8) });
    px(t, small ? 6 : 5, small ? 6 : 5, 2, 1, g(9));
    if (hits > 0) {
      line(t, 8, 3, 6, 7, g(1));
      line(t, 6, 7, 9, 9, g(1));
    }
    if (hits > 1) {
      line(t, 9, 9, 8, 13, g(1));
      line(t, 9, 9, 13, 7, g(1));
    }
  });
}
function drawPuddle(c: Paint, hits: number, x: number, y: number): void {
  stamp(c, `crew-puddle-${hits}`, TILE, TILE, x, y, (t) => {
    const less = Math.min(hits, 2) * 2;
    blob(t, 8, 9, 7 - less, 5 - less / 2, { o: g(4), f: g(5), s: g(4) });
    px(t, 5, 8, 4 - less / 2, 1, g(8));
    if (!less) px(t, 9, 11, 3, 1, g(7));
  });
}

const CRITTERS: readonly (readonly string[])[] = [
  // A raccoon.
  [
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
  ],
  // A rabbit.
  [
    '..KK..KK....',
    '..KWK.KWK...',
    '..KWK.KWK...',
    '..KWKKKWK...',
    '..KWWWWWK...',
    '.KWKWWKWWK..',
    '.KWWWWWWWK..',
    '..KWWKWWK...',
    '..KHHHHHHKK.',
    '.KHHHHHHHWWK',
    '.KHHKKHHHWWK',
    '..KK..KKKKK.',
  ],
];
const CRITTER_COLORS: PixelColors = { K: g(1), H: g(4), W: g(8) };
export const drawCritter = (c: Paint, kind: number, x: number, y: number): void =>
  stamp(c, `crew-critter-${kind % 2}`, 12, 12, x + 2, y + 2, (t) =>
    paintArt(t, CRITTERS[kind % 2]!, CRITTER_COLORS, 0, 0),
  );

/** A gate tied with a ribbon in its hiker's color. Open, only its posts are left. */
export function drawGate(
  c: Paint,
  color: string,
  open: boolean,
  across: boolean,
  x: number,
  y: number,
): void {
  const posts = across ? [1, 13] : [-1, 11];
  if (open) {
    for (const p of posts)
      if (across) px(c, x + p - 1, y + 2, 3, 13, g(1));
      else px(c, x + 6, y + p, 4, 6, g(1));
    return;
  }
  if (across) {
    for (let k = 0; k < 4; k++) {
      px(c, x + 1 + k * 4, y + 1, 3, 14, g(1));
      px(c, x + 2 + k * 4, y + 2, 1, 12, g(6));
    }
    px(c, x, y + 4, TILE, 2, g(1));
    px(c, x, y + 10, TILE, 2, g(1));
  } else {
    // Seen from its end: the rails run up the screen.
    px(c, x + 4, y - 1, 9, TILE + 2, g(1));
    for (let k = 0; k < 4; k++) px(c, x + 5, y + 1 + k * 4, 7, 2, g(6));
  }
  px(c, x + 3, y + 4, 10, 8, g(1));
  px(c, x + 4, y + 5, 8, 6, color);
  px(c, x + 4, y + 5, 8, 1, mixHex(color, '#ffffff', 0.35));
  px(c, x + 7, y + 5, 2, 6, mixHex(color, '#000000', 0.25));
}

/** What's in the way here, everything still on it. `kind` picks the critter. */
export function drawBlock(
  c: Paint,
  b: Block,
  kind: number,
  walls: boolean,
  color: string,
  x: number,
  y: number,
): void {
  const [top, under] = b.layers;
  const across = walls || b.across;
  if (top === 'gate') drawGate(c, color, false, across, x, y);
  else if (top === 'critter') drawCritter(c, kind, x, y);
  else if (top === 'puddle') {
    drawPuddle(c, under ? 0 : b.hits, x, y);
    if (under) drawRock(c, 0, true, x, y);
  } else if (top === 'rock') drawRock(c, b.hits, false, x, y);
  else {
    if (under) drawRock(c, 0, false, x, y);
    drawLog(c, across, x, under ? y - 4 : y);
  }
}
