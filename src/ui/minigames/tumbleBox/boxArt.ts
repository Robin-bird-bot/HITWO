/**
 * Tumble Box's picture (98-new-games.md, section 3; mock-up
 * 98-tumble-box.png): a wooden box on a table, seen from above, in the GPS
 * greens. The box is drawn flat, then leaned [6]° while things slide in it.
 */
import { BALANCE } from '../../../config/balance';
import { g, RED } from '../../../minigames/greens';
import { mixHex } from '../../../minigames/hikerColor';
import { DX, DY, isOpen, OUT, type Way } from '../../../minigames/tumbleBox/box';
import { slideSec, type TumbleBoxState } from '../../../minigames/tumbleBox/logic';
import { blob, layer, line, paintArt, px, type Paint } from '../coopGames/pixelCanvas';
import { SKIN } from '../shell/pixelSprites';

const TB = BALANCE.minigames.tumbleBox;
/** The wood round the squares, and the picture round that (room for nothing to be cut off). */
const RIM = 9;

/** A square's side, and the box's: its picture's middle is at (160, 123). */
export interface BoxFrame {
  T: number;
  side: number;
}
export const MID = { x: 160, y: 123 };
export function frameOf(n: number): BoxFrame {
  const T = Math.floor(164 / Math.max(1, n));
  return { T, side: n * T + RIM * 2 };
}
/** A square's middle, on the screen with the box flat. */
export const middleOf = (f: BoxFrame, n: number, x: number) => ({
  x: MID.x - f.side / 2 + RIM + ((x % n) + 0.5) * f.T,
  y: MID.y - f.side / 2 + RIM + (Math.floor(x / n) + 0.5) * f.T,
});

const BEAR = [
  '.KK........KK.',
  'KHHK.KKKK.KHHK',
  'KHMHKHHHHKHMHK',
  '.KHHHHHHHHHHK.',
  '.KHHHHHHHHHHK.',
  'KHHKKHHHHKKHHK',
  'KHHKKHHHHKKHHK',
  'KHHHHMMMMHHHHK',
  'KHHHMMKKMMHHHK',
  'KHHHMMKKMMHHHK',
  '.KHHHMMMMHHHK.',
  '.KKHHHHHHHHKK.',
  '..KKKKKKKKKK..',
];

/** A bigger hiker than the co-op games', arms out. */
const HIKER = [
  '....KKKKKK....',
  '...KHHHHHHK...',
  '...KHHHHHHK...',
  '.KKKKKKKKKKKK.',
  '...KSSSSSSK...',
  '...KSKSSKSK...',
  '...KSSSSSSK...',
  '.KKKKSSSSKKKK.',
  'KSCCCCCCCCCCSK',
  'KSCCCCCCCCCCSK',
  '.KKKCCCCCCKKK.',
  '...KDDDDDDK...',
  '...KPPPPPPK...',
  '...KPPKKPPK...',
  '...KBBKKBBK...',
  '...KKKK.KKKK..',
];
const [TALL, WIDE] = [16, 14];
function drawTumbler(c: Paint, x: number, y: number, color: string): void {
  paintArt(
    c,
    HIKER,
    {
      K: g(1),
      H: mixHex(color, '#000000', 0.35),
      C: color,
      D: mixHex(color, '#000000', 0.2),
      S: SKIN,
      P: g(3),
      B: g(1),
    },
    x,
    y,
  );
}

/** The table under it. */
export function tableLayer(): Paint {
  const c = layer(320, 240);
  for (let y = 0; y < 240; y += 12) {
    px(c, 0, y, 320, 12, (y / 12) % 2 ? g(3) : g(2));
    px(c, 0, y + 11, 320, 1, g(1));
    for (let k = 0; k < 4; k++) px(c, (k * 97 + y * 13) % 300, y + 3 + ((k * 5) % 7), 14, 1, g(1));
  }
  return c;
}

/** The box and what never moves in it. */
export function boxLayer({ room }: TumbleBoxState, f: BoxFrame): Paint {
  const { T, side } = f;
  const c = layer(side, side);
  px(c, 0, 0, side, side, g(1));
  px(c, 1, 1, side - 2, side - 2, g(4));
  px(c, 1, 1, side - 2, 1, g(6));
  for (let k = 4; k < side - 3; k += 5) {
    px(c, k, 2, 1, 5, g(3));
    px(c, k, side - 7, 1, 5, g(3));
    px(c, 2, k, 5, 1, g(3));
    px(c, side - 7, k, 5, 1, g(3));
  }
  for (const [x, y] of [
    [0, 0],
    [side - 13, 0],
    [0, side - 13],
    [side - 13, side - 13],
  ] as const) {
    px(c, x, y, 13, 13, g(1));
    px(c, x + 1, y + 1, 11, 11, g(8));
    px(c, x + 1, y + 1, 11, 1, g(9));
    px(c, x + (x ? 8 : 2), y + (y ? 8 : 2), 3, 3, g(5));
  }
  px(c, RIM - 1, RIM - 1, side - RIM * 2 + 2, side - RIM * 2 + 2, g(1));
  px(c, RIM, RIM, side - RIM * 2, side - RIM * 2, g(7));
  for (let x = 0; x < room.n * room.n; x++) {
    const X = RIM + (x % room.n) * T;
    const Y = RIM + Math.floor(x / room.n) * T;
    if (room.walls.includes(x)) {
      px(c, X, Y, T, T, g(3));
      px(c, X, Y, T, 2, g(5));
      px(c, X, Y + T - 3, T, 3, g(2));
      px(c, X + T - 1, Y, 1, T, g(2));
      px(c, X + 4, Y + 6, T - 9, 1, g(2));
      px(c, X + 6, Y + T - 7, T - 11, 1, g(2));
      continue;
    }
    // The floor's squares, just marked.
    px(c, X, Y, T, 1, g(6));
    px(c, X, Y, 1, T, g(6));
    if (room.thorns.includes(x)) drawThorns(c, X + (T >> 1), Y + (T >> 1), T);
  }
  return c;
}

function drawThorns(c: Paint, x: number, y: number, T: number): void {
  const r = (T >> 1) - 1;
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * Math.PI * 2 + 0.3;
    const far = r - (k % 2) * 2;
    line(c, x, y, x + Math.cos(a) * far, y + Math.sin(a) * far, g(0));
  }
  blob(c, x, y, r - 4, r - 5, { o: g(0), f: g(2), h: g(4) });
  for (const [dx, dy] of [
    [-3, -1],
    [0, 2],
    [2, -3],
    [4, 1],
    [-2, 3],
  ] as const)
    px(c, x + dx, y + dy, 1, 1, g(9));
}

function drawAcorn(c: Paint, x: number, y: number, T: number): void {
  const r = Math.max(5, Math.round(T * 0.27));
  blob(c, x, y + 2, r, r, { o: g(1), f: g(5), s: g(4), h: g(8) });
  px(c, x, y + r + 2, 1, 2, g(1));
  px(c, x - r, y - r + 1, r * 2 + 1, r - 1, g(1));
  px(c, x - r + 1, y - r + 2, r * 2 - 1, r - 3, g(3));
  for (let k = 0; k < r * 2 - 2; k += 2)
    px(c, x - r + 2 + k, y - r + 2 + ((k >> 1) % 2), 1, 1, g(6));
  px(c, x, y - r - 2, 1, 3, g(1));
}

function drawHatch(c: Paint, x: number, y: number, T: number, since: number | null): void {
  const k = T - 4;
  const [X, Y] = [x - (k >> 1), y - (k >> 1)];
  px(c, X, Y, k, k, g(1));
  if (since === null) {
    px(c, X + 1, Y + 1, k - 2, k - 2, g(9));
    px(c, X + 3, Y + 3, k - 6, k - 6, g(8));
    px(c, x - 2, y - 3, 4, 3, g(1));
    px(c, x - 1, y, 2, 4, g(1));
    return;
  }
  // Open: a hole with a ladder, its frame flashing at first.
  px(c, X + 1, Y + 1, k - 2, k - 2, since < 1.2 && Math.floor(since * 8) % 2 ? '#f4f8dc' : g(9));
  px(c, X + 2, Y + 2, k - 4, k - 4, g(0));
  px(c, x - 3, Y + 2, 1, k - 4, g(5));
  px(c, x + 2, Y + 2, 1, k - 4, g(5));
  for (let r = Y + 4; r < Y + k - 3; r += 3) px(c, x - 3, r, 6, 1, g(5));
}

function drawLedge(c: Paint, x: number, y: number, T: number): void {
  const [X, Y] = [x - (T >> 1), y - (T >> 1)];
  px(c, X + 1, Y + 1, T - 2, T - 2, g(1));
  px(c, X + 2, Y + 2, T - 4, T - 4, g(5));
  px(c, X + 2, Y + 2, T - 4, 1, g(8));
  line(c, X + 4, Y + 2, X + 7, y, g(1));
  line(c, X + 7, y, X + 4, Y + T - 3, g(1));
  line(c, X + T - 4, Y + 3, x + 2, y + 1, g(1));
  line(c, x + 2, y + 1, X + T - 5, Y + T - 3, g(1));
}

/** The ledge's bits, falling away. */
function drawRubble(c: Paint, x: number, y: number, T: number, p: number): void {
  const size = Math.round((1 - p) * 4);
  if (size < 1) return;
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2 + 0.4;
    const d = T * (0.18 + p * 0.3);
    px(c, x + Math.cos(a) * d - 1, y + Math.sin(a) * d - 1, size, size, g(k % 2 ? 1 : 3));
  }
}

function drawCrate(c: Paint, x: number, y: number, T: number): void {
  const k = T - 3;
  const [X, Y] = [x - (k >> 1), y - (k >> 1)];
  px(c, X, Y, k, k, g(1));
  px(c, X + 1, Y + 1, k - 2, k - 2, g(6));
  line(c, X + 3, Y + 3, X + k - 5, Y + k - 5, g(4), 2);
  line(c, X + k - 5, Y + 3, X + 3, Y + k - 5, g(4), 2);
  for (const [a, b, w, h] of [
    [1, 1, k - 2, 2],
    [1, k - 3, k - 2, 2],
    [1, 1, 2, k - 2],
    [k - 3, 1, 2, k - 2],
  ] as const)
    px(c, X + a, Y + b, w, h, g(5));
  px(c, X + 1, Y + 1, k - 2, 1, g(8));
}

function drawBear(c: Paint, x: number, y: number, mad: boolean): void {
  paintArt(c, BEAR, { K: g(1), H: g(4), M: g(7) }, x - 7, y - 6);
  if (!mad) return;
  px(c, x - 4, y - 1, 2, 1, RED);
  px(c, x + 2, y - 1, 2, 1, RED);
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (t: number) => 1 - (1 - t) ** 2;

/** How far it's leaned now, 0 to 1. */
export function leanOf(s: TumbleBoxState): number {
  if (!s.lean) return 0;
  const up = Math.min(1, (s.age - s.lean.at) / 0.1);
  const down = s.lean.till === null ? 0 : Math.min(1, (s.age - s.lean.till) / 0.2);
  return ease(Math.max(0, up)) * (1 - ease(Math.max(0, down)));
}

export interface BoxScene {
  game: TumbleBoxState;
  table: Paint;
  /** The box, and a layer as big to draw it on with what moves. */
  box: Paint;
  over: Paint;
  frame: BoxFrame;
  /** Each hiker's color, in line order. */
  colors: readonly string[];
  /** Less motion: it doesn't lean. */
  calm: boolean;
}

export function drawTumbleBox(
  c: Paint,
  { game: s, table, box, over, frame: f, colors, calm }: BoxScene,
) {
  const { T, side } = f;
  const { room } = s;
  const at = (x: number) => ({
    x: RIM + ((x % room.n) + 0.5) * T,
    y: RIM + (Math.floor(x / room.n) + 0.5) * T,
  });
  over.clearRect(0, 0, side, side);
  over.drawImage(box.canvas, 0, 0);
  const step = Math.min(1, (s.age - s.stepAt) / slideSec(s));
  // Acorns and ledges are there till something has reached them.
  const half = step < 0.5;
  const hatch = at(room.hatch);
  drawHatch(over, hatch.x, hatch.y, T, isOpen(s.box) ? s.age - (s.openedAt ?? 0) : null);
  room.ledges.forEach((x, i) => {
    const p = at(x);
    if (s.box.ledges[i]) drawLedge(over, p.x, p.y, T);
    else {
      const since = s.age - (s.fellAt[i] ?? -9);
      if (since < 0.1) drawLedge(over, p.x + (Math.floor(since * 60) % 2 ? 1 : -1), p.y, T);
      else if (since < 0.6) drawRubble(over, p.x, p.y, T, (since - 0.1) / 0.5);
    }
  });
  room.acorns.forEach((x, i) => {
    if (s.box.acorns[i] || (half && s.was.acorns[i])) drawAcorn(over, at(x).x, at(x).y - 1, T);
  });
  const way = s.lean?.way;
  const bump = s.oops ? Math.max(0, 1 - (s.age - s.oops.at) / 0.25) : 0;
  room.kinds.forEach((kind, i) => {
    const [from, to] = [s.was.at[i]!, s.box.at[i]!];
    const outAt = kind === 'hiker' ? (s.outAt[i] ?? null) : null;
    if (from === OUT && outAt === null) return;
    const a = at(from === OUT ? room.hatch : from);
    const b = at(to === OUT ? room.hatch : to);
    let x = Math.round(lerp(a.x, b.x, step));
    let y = Math.round(lerp(a.y, b.y, step));
    if (s.slide && way !== undefined && from !== to) {
      // Speed lines behind it.
      for (let k = -1; k <= 1; k++) {
        const [sx, sy] = [
          x - DX[way] * (T * 0.55 + (k + 1) * 2),
          y - DY[way] * (T * 0.55 + (k + 1) * 2),
        ];
        if (DX[way]) px(over, sx - 3, sy + k * 4, 6, 1, g(9));
        else px(over, sx + k * 4, sy - 3, 1, 6, g(9));
      }
    }
    if (s.oops && way !== undefined && s.oops.who === i) {
      x += Math.round(DX[way] * T * 0.35 * bump);
      y += Math.round(DY[way] * T * 0.35 * bump);
    }
    if (kind === 'crate') drawCrate(over, x, y, T);
    else if (kind === 'bear') drawBear(over, x, y, s.oops?.kind === 'bear');
    else {
      const drop = outAt === null ? 0 : (s.age - outAt - slideSec(s)) / TB.dropSec;
      if (drop >= 1) return;
      const shown = Math.ceil(TALL * (1 - Math.max(0, drop)));
      const top = y - TALL / 2;
      over.save();
      over.beginPath();
      over.rect(x - WIDE, top, WIDE * 2, TALL);
      over.clip();
      const shake = s.oops?.who === i && !calm ? Math.floor(s.age * 24) % 2 : 0;
      drawTumbler(over, x - WIDE / 2 + shake, top + (TALL - shown), colors[i] ?? g(8));
      over.restore();
    }
  });

  c.drawImage(table.canvas, 0, 0);
  const lean = calm ? 0 : leanOf(s);
  const [left, top] = [Math.round(MID.x - side / 2), Math.round(MID.y - side / 2)];
  c.save();
  c.fillStyle = 'rgba(17, 26, 16, 0.45)';
  c.fillRect(left + 3, top + 4, side, side);
  if (lean > 0.02 && way !== undefined) {
    c.imageSmoothingEnabled = false;
    c.translate(MID.x + DX[way] * 3 * lean, MID.y + DY[way] * 4 * lean);
    // Sideways it turns; up and down it's foreshortened, tipping away or toward.
    if (DX[way]) c.rotate((DX[way] * TB.leanDeg * lean * Math.PI) / 180);
    else c.scale(1, 1 - 0.05 * lean);
    c.drawImage(over.canvas, -Math.round(side / 2), -Math.round(side / 2));
  } else c.drawImage(over.canvas, left, top);
  c.restore();
}

/** The arrow beside the box while it's tilted, and where TILT goes under it. */
export function drawTilt(c: Paint, way: Way): void {
  const { x, y } = tiltAt(way);
  for (let k = 0; k < 8; k++) {
    const [w, d] = [(7 - k) * 2 + 1, k - 4];
    if (DX[way]) px(c, x + d * DX[way], y - (7 - k), 1, w, g(9));
    else px(c, x - (7 - k), y + d * DY[way], w, 1, g(9));
  }
}
export const tiltAt = (way: Way) => ({ x: way === 3 ? 20 : 300, y: 116 });
