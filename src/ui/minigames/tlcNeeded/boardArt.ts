/**
 * TLC Needed's open TrailMate (docs/design/98-new-games.md, section 6.2;
 * mock-up 98-tlc-needed.png), drawn in scene units on a canvas four times
 * finer, so its words are sharp too. Each bay is drawn once and kept until
 * something on it changes.
 */
import { BALANCE } from '../../../config/balance';
import { g, RED } from '../../../minigames/greens';
import { blinksOf, noSignal, passed, type TlcState } from '../../../minigames/tlcNeeded/logic';
import { CODE, freqText } from '../../../minigames/tlcNeeded/manual';
import { DIAL, WORDS, type Part, type Wire } from '../../../minigames/tlcNeeded/parts';
import { blob, layer, line, px, type Paint } from '../coopGames/pixelCanvas';
import {
  BAY,
  bayAt,
  BEZEL,
  BODY,
  bodyX,
  BUTTON,
  cellBox,
  CRANK,
  dialAngle,
  keyBox,
  KNOB,
  LAMP,
  LESS,
  MORE,
  READOUT,
  screenOf,
  wireY,
  type Rect,
  type Spot,
} from './board';
import { drawSign, drawSquiggle } from './signs';

/** Canvas pixels a scene unit. */
export const FINE = 4;
export const VIEW = { w: 320, h: 240 } as const;

export function fineLayer(w: number, h: number): Paint {
  const c = layer(w * FINE, h * FINE);
  c.scale(FINE, FINE);
  return c;
}

// ── Words on the canvas ────────────────────────────────────────────────────

const FONT = 'EditUndo';
/** The pixel font has loaded: what's kept from before then is drawn again. */
export const fontReady = (): boolean =>
  typeof document === 'undefined' || !document.fonts || document.fonts.check(`10px ${FONT}`);

export function words(
  c: Paint,
  text: string,
  x: number,
  y: number,
  size: number,
  fill: string,
  align: CanvasTextAlign = 'center',
): void {
  c.font = `${size}px ${FONT}, monospace`;
  c.textAlign = align;
  c.textBaseline = 'middle';
  c.fillStyle = fill;
  c.fillText(text, x, y);
}

/** `FIXED`, `ONE CUT`, `MISTAKE 1 OF 3`: a small plate, its middle at (x, y). */
function tag(c: Paint, text: string, x: number, y: number, fill: string, ink: string): void {
  c.font = `5.6px ${FONT}, monospace`;
  const w = Math.ceil(c.measureText(text).width) + 7;
  px(c, x - w / 2 - 1, y - 5, w + 2, 10, g(1));
  px(c, x - w / 2, y - 4, w, 8, fill);
  words(c, text, x, y + 0.3, 5.6, ink);
}

// ── The parts ──────────────────────────────────────────────────────────────

export interface BoardLook {
  s: TlcState;
  place: number;
  /** The bays this player fixes: the others have their covers on. */
  mine: readonly number[];
  /** What the pointer's over, and what's held down. */
  over: Spot | null;
  held: Spot | null;
  /** The bays a reader's bot is talking about. */
  told: readonly number[];
  /** Reduced motion: no static and no shaking. */
  calm: boolean;
}

const WIRE: Readonly<Record<Wire, (i: number) => string>> = {
  red: () => RED,
  dark: () => g(2),
  pale: () => g(9),
  striped: (i) => (Math.floor(i / 5) % 2 ? g(2) : g(9)),
};

/** A length of wire: its outline, then its color. `sag` bends the end down. */
function drawWire(
  c: Paint,
  wire: Wire,
  x: number,
  y: number,
  w: number,
  opts: { bend: (i: number) => number; from?: number; thick?: number },
): void {
  const { bend, from = 0, thick = 2 } = opts;
  for (let i = 0; i < w; i++) px(c, x + i, y + bend(i) - 1, 1, thick + 2, g(1));
  for (let i = 0; i < w; i++) px(c, x + i, y + bend(i), 1, thick, WIRE[wire](from + i));
}
/** A sample of a wire, for the manual's pictures. */
export const wireSample = (c: Paint, wire: Wire, x: number, y: number, w: number): void =>
  drawWire(c, wire, x, y, w, { bend: () => 0 });

const lit = (spot: Spot | null, k: Spot['k'], bay: number, i?: number) =>
  !!spot && spot.k === k && 'bay' in spot && spot.bay === bay && (!('i' in spot) || spot.i === i);

/** A button to press: raised, pale under the pointer, and down while it's held. */
function button(
  c: Paint,
  r: Rect,
  text: string,
  o: { over: boolean; held: boolean; size?: number },
) {
  const down = o.held ? 1 : 0;
  px(c, r.x, r.y, r.w, r.h, g(1));
  px(c, r.x + 1, r.y + 1 + down, r.w - 2, r.h - 3, o.over || o.held ? g(9) : g(8));
  if (!down) px(c, r.x + 1, r.y + r.h - 3, r.w - 2, 2, g(6));
  words(c, text, r.x + r.w / 2, r.y + (r.h - 1) / 2 + down, o.size ?? 7, g(1));
}
function readout(c: Paint, r: Rect, text: string, size = 7.5) {
  px(c, r.x, r.y, r.w, r.h, g(1));
  px(c, r.x + 1, r.y + 1, r.w - 2, r.h - 2, g(2));
  words(c, text, r.x + r.w / 2, r.y + r.h / 2, size, g(9));
}

const polar = (x: number, y: number, r: number, deg: number) => {
  const a = ((deg - 90) * Math.PI) / 180;
  return [x + Math.cos(a) * r, y + Math.sin(a) * r] as const;
};

/** The compass's ring with its marks every 45°, N longest, and its pointer. */
export function drawBezel(
  c: Paint,
  x: number,
  y: number,
  r: number,
  at: number | null,
  hot = false,
): void {
  blob(c, x, y, r, r, { o: g(1), f: hot ? g(9) : g(8), s: hot ? g(8) : g(7) });
  blob(c, x, y, r - 7, r - 7, { o: g(5), f: g(9) });
  for (let d = 0; d < 360; d += 15) {
    const long = d % 45 === 0;
    const [ax, ay] = polar(x, y, r - 2, d);
    const [bx, by] = polar(x, y, r - (long ? 6 : 3), d);
    line(c, ax, ay, bx, by, g(1), 1);
  }
  words(c, 'N', x + 0.5, y - r + 12.5, 7, g(1));
  if (at === null) return;
  const [tx, ty] = polar(x, y, r - 3, at);
  const [bx, by] = polar(x, y, r - 14, at + 180);
  line(c, x, y, bx, by, g(1), 2);
  line(c, x, y, tx, ty, g(1), 3);
  line(c, x, y, tx, ty, RED, 2);
  blob(c, x, y, 3, 3, { o: g(1), f: g(6) });
}

/** A battery cell: a dark band and a nub at its + end. */
export function drawCell(c: Paint, r: Rect, up: boolean, letter: string | null, hot = false): void {
  const nub = 3;
  px(c, r.x + r.w / 2 - 3, up ? r.y - nub : r.y + r.h, 6, nub, g(1));
  px(c, r.x, r.y, r.w, r.h, g(1));
  px(c, r.x + 1, r.y + 1, r.w - 2, r.h - 2, hot ? g(9) : g(8));
  px(c, r.x + r.w - 3, r.y + 1, 2, r.h - 2, g(7));
  const band = 13;
  const y = up ? r.y + 1 : r.y + r.h - 1 - band;
  px(c, r.x + 1, y, r.w - 2, band, g(4));
  const [plus, minus] = [y + band / 2, up ? r.y + r.h - 7 : r.y + 7];
  const m = Math.floor(r.x + r.w / 2);
  px(c, m - 3, Math.round(plus) - 1, 7, 2, g(9));
  px(c, m - 1, Math.round(plus) - 4, 2, 8, g(9));
  px(c, m - 3, Math.round(minus) - 1, 6, 2, g(1));
  if (letter) words(c, letter, r.x + r.w / 2, r.y + r.h / 2 + (up ? 5 : -5), 10, g(1));
}

/** The dial's little screen and what's on it. */
export function drawScope(c: Paint, r: Rect, squiggle: number): void {
  px(c, r.x, r.y, r.w, r.h, g(1));
  px(c, r.x + 1, r.y + 1, r.w - 2, r.h - 2, g(2));
  for (let x = r.x + 8; x < r.x + r.w - 2; x += 8) px(c, x, r.y + 1, 1, r.h - 2, g(3));
  px(c, r.x + 1, r.y + r.h / 2, r.w - 2, 1, g(3));
  drawSquiggle(c, squiggle, { x: r.x + 4, y: r.y + 3, w: r.w - 8, h: r.h - 6 }, g(9));
}

/** The blinking light, on or off. */
export function drawLamp(c: Paint, x: number, y: number, r: number, on: boolean): void {
  blob(c, x, y, r, r, { o: g(1), f: g(3) });
  blob(c, x, y, r - 3, r - 3, on ? { o: g(8), f: g(9) } : { o: g(1), f: g(4), h: g(5) });
  for (let k = 0; on && k < 8; k++) {
    const [ax, ay] = polar(x, y, r + 3, k * 45);
    px(c, ax - 1, ay - 1, 2, 2, g(9));
  }
}

const HOW_MANY = ['', 'ONE', 'TWO', 'THREE', 'FOUR', 'FIVE'];

/** One part, from its bay's top left. */
function drawPart(c: Paint, part: Part, bay: number, look: BoardLook, lamp: boolean): void {
  const { over, held } = look;
  const at = 'at' in part ? part.at : 0;
  const press = (text: string) =>
    button(c, BUTTON, text, {
      over: lit(over, 'button', bay),
      held: lit(held, 'button', bay),
    });
  switch (part.id) {
    case 'wires': {
      const n = part.wires.length;
      part.wires.forEach((w, i) => {
        const y = wireY(n, i) - 1;
        const hot = lit(over, 'wire', bay, i) || lit(held, 'wire', bay, i);
        if (part.cut.includes(i)) {
          drawWire(c, w, 13, y, 21, { bend: (k) => Math.round((k / 21) ** 2 * 3) });
          drawWire(c, w, 54, y, 21, { bend: (k) => Math.round((1 - k / 21) ** 2 * 3), from: 41 });
        } else {
          if (hot) px(c, 12, y - 4, 64, 10, g(6));
          drawWire(c, w, 13, y, 62, { bend: (k) => Math.round(Math.sin(k / 7 + i * 1.7) * 1.2) });
          // Where it would be cut.
          if (hot) {
            px(c, 43, y - 5, 2, 3, g(9));
            px(c, 43, y + 4, 2, 3, g(9));
          }
        }
        for (const x of [7, 75]) {
          px(c, x, y - 2, 6, 6, g(1));
          px(c, x + 2, y, 2, 2, g(6));
        }
      });
      return;
    }
    case 'keys':
      part.signs.forEach((sign, i) => {
        const r = keyBox(i);
        const done = part.pressed.includes(i);
        const down = done || lit(held, 'key', bay, i) ? 2 : 0;
        px(c, r.x, r.y, r.w, r.h, g(1));
        px(
          c,
          r.x + 1,
          r.y + 1 + down,
          r.w - 2,
          r.h - 4,
          done ? g(6) : lit(over, 'key', bay, i) ? g(9) : g(8),
        );
        if (!down) px(c, r.x + 1, r.y + r.h - 3, r.w - 2, 2, g(6));
        drawSign(c, sign, r.x + 7, r.y + 6 + down);
        px(c, r.x + r.w - 5, r.y + 3 + down, 2, 2, done ? g(9) : g(5));
      });
      return;
    case 'power': {
      const n = part.cells.length;
      const [first, last] = [cellBox(n, 0), cellBox(n, n - 1)];
      px(c, first.x - 3, 9, last.x + last.w - first.x + 6, 54, g(1));
      px(c, first.x - 2, 10, last.x + last.w - first.x + 4, 52, g(3));
      part.cells.forEach((cell, i) => {
        const hot = lit(over, 'cell', bay, i) || lit(held, 'cell', bay, i);
        drawCell(c, cellBox(n, i), cell.up, cell.letter, hot);
      });
      button(c, { ...BUTTON, x: 24, w: 40 }, 'CHECK', {
        over: lit(over, 'button', bay),
        held: lit(held, 'button', bay),
      });
      return;
    }
    case 'north': {
      drawBezel(
        c,
        BEZEL.x,
        BEZEL.y,
        BEZEL.r,
        at,
        lit(over, 'round', bay) || lit(held, 'round', bay),
      );
      // The little sign, on its post.
      px(c, 71, 30, 3, 32, g(1));
      px(c, 61, 18, 23, 14, g(1));
      px(c, 62, 19, 21, 12, g(8));
      px(c, 62, 29, 21, 2, g(6));
      words(c, part.sign, 72.5, 25, 8, g(1));
      readout(c, READOUT, `${at}°`);
      press('SET');
      return;
    }
    case 'dial': {
      drawScope(c, { x: 6, y: 7, w: 67, h: 28 }, part.squiggle);
      const hot = lit(over, 'round', bay) || lit(held, 'round', bay);
      for (let i = 0; i < DIAL.steps; i++) {
        const [x, y] = polar(KNOB.x, KNOB.y, KNOB.r + 3, dialAngle(i));
        px(c, x - 0.5, y - 0.5, 1, 1, i === at ? g(9) : g(3));
      }
      blob(c, KNOB.x, KNOB.y, KNOB.r, KNOB.r, { o: g(1), f: hot ? g(8) : g(6), h: g(8), s: g(4) });
      const [ax, ay] = polar(KNOB.x, KNOB.y, KNOB.r - 2, dialAngle(at));
      const [bx, by] = polar(KNOB.x, KNOB.y, 3, dialAngle(at));
      line(c, bx - 0.5, by - 0.5, ax - 0.5, ay - 0.5, g(1), 2);
      readout(c, READOUT, freqText(at));
      press('TUNE');
      return;
    }
    case 'light': {
      drawLamp(c, LAMP.x, LAMP.y, LAMP.r, lamp);
      for (const [r, k, text] of [
        [MORE, 'more', '+'],
        [LESS, 'less', '−'],
      ] as const) {
        button(c, r, '', { over: lit(over, k, bay), held: lit(held, k, bay) });
        const down = lit(held, k, bay) ? 1 : 0;
        const [x, y] = [r.x + r.w / 2, r.y + 6 + down];
        px(c, x - 4, y - 1, 8, 2, g(1));
        if (text === '+') px(c, x - 1, y - 4, 2, 8, g(1));
      }
      readout(c, { x: LESS.x, y: 29, w: LESS.w, h: 16 }, String(at), 9);
      press('SEND');
    }
  }
}

/** A cover: no part here, or the other fixer's. */
function drawCover(c: Paint, theirs: boolean): void {
  px(c, 0, 0, BAY.w, BAY.h, g(1));
  px(c, 1, 1, BAY.w - 2, BAY.h - 2, g(4));
  px(c, 1, 1, BAY.w - 2, 1, g(6));
  for (const [x, y] of [
    [7, 7],
    [BAY.w - 8, 7],
    [7, BAY.h - 8],
    [BAY.w - 8, BAY.h - 8],
  ] as const)
    if (!theirs || x < 40 || y > 40) {
      blob(c, x, y, 2, 2, { o: g(1), f: g(6) });
      px(c, x - 1, y, 3, 1, g(1));
    }
  // Slits in a blank one; a plate with a grip on theirs.
  if (theirs) {
    px(c, 24, 34, 40, 18, g(1));
    px(c, 25, 35, 38, 16, g(3));
    for (let k = 0; k < 6; k++) px(c, 29 + k * 6, 38, 2, 10, g(5));
  } else for (let k = 0; k < 5; k++) px(c, 24, 27 + k * 8, 40, 2, g(2));
}

/** Everything in a bay, on a layer of its own. */
function drawBay(c: Paint, look: BoardLook, bay: number, lamp: boolean): void {
  const part = look.s.bays[bay] ?? null;
  const theirs = !!part && !look.mine.includes(bay);
  if (!part || theirs) drawCover(c, theirs);
  else {
    px(c, 0, 0, BAY.w, BAY.h, g(1));
    px(c, 1, 1, BAY.w - 2, BAY.h - 2, part.fixed ? g(6) : g(5));
    px(c, 1, 1, BAY.w - 2, 1, g(7));
    px(c, 1, BAY.h - 3, BAY.w - 2, 2, g(4));
    drawPart(c, part, bay, look, lamp);
  }
  if (part) blob(c, 81, 7, 3, 3, { o: g(1), f: part.fixed ? g(9) : g(2) });
}

/** The bays, each drawn again only when something on it changes. */
export type BayLayers = ({ key: string; c: Paint } | undefined)[];

const inBay = (spot: Spot | null, bay: number) =>
  spot && 'bay' in spot && spot.bay === bay ? spot : null;

/** Is the light on now, blinking its word? */
export function lampOn(part: Part, time: number): boolean {
  if (part.id !== 'light' || part.fixed) return false;
  const { on, total } = blinksOf([...WORDS[part.word]!].map((l) => CODE[l]!));
  // A moment before the first one.
  const t = (time - 0.6) % total;
  return time > 0.6 && on.some(([a, b]) => t >= a && t < b);
}

// ── The whole of it ────────────────────────────────────────────────────────

/** Planks: the camp table it's all on. */
export function drawTable(c: Paint): void {
  for (let y = 0; y < VIEW.h; y += 12) {
    px(c, 0, y, VIEW.w, 12, (y / 12) % 2 ? g(3) : g(2));
    px(c, 0, y + 11, VIEW.w, 1, g(1));
    for (let k = 0; k < 4; k++)
      px(c, ((k * 97 + y * 13) % 300) + 4, y + 4 + (k % 3) * 2, 14, 1, g(2));
    px(c, (y * 23) % 310, y, 1, 11, g(1));
  }
}

/** Its case and the board under the bays: the same all game, so it's kept. */
const cases = new Map<number, Paint>();
function caseOf(tier: TlcState['tier']): Paint {
  const x = bodyX(tier);
  let c = cases.get(x);
  if (c) return c;
  c = fineLayer(VIEW.w, VIEW.h);
  const { y, w, h } = BODY;
  px(c, x - 1, y + 2, w + 4, h + 1, g(1));
  px(c, x, y, w, h, g(1));
  px(c, x + 1, y + 1, w - 2, h - 2, g(4));
  px(c, x + 1, y + 1, w - 2, 1, g(6));
  px(c, x + 4, y + 19, w - 8, h - 23, g(3));
  // The board's little tracks.
  for (let k = 0; k < 46; k++) {
    const [tx, ty] = [x + 6 + ((k * 37) % (w - 26)), y + 21 + ((k * 53) % (h - 30))];
    px(c, tx, ty, 6 + (k % 4) * 3, 1, g(4));
    px(c, tx, ty, 1, 4, g(4));
  }
  cases.set(x, c);
  return c;
}

const clock = (sec: number) => {
  const s = Math.ceil(sec);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
export { clock as clockText };

/** The plate, the time and a light for each mistake. */
function drawStrip(c: Paint, s: TlcState): void {
  const x = bodyX(s.tier);
  const low = s.left <= BALANCE.minigames.tlcNeeded.lowSec || noSignal(s);
  px(c, x + 6, 25, 76, 14, g(1));
  px(c, x + 7, 26, 74, 12, g(8));
  px(c, x + 7, 26, 74, 1, g(9));
  words(c, `SN ${s.serial}`, x + 44, 32.4, 7.5, g(1));
  px(c, x + 112, 25, 60, 14, g(1));
  words(c, clock(s.left), x + 142, 32.4, 12, low && Math.floor(s.time * 2.5) % 2 ? RED : g(9));
  for (let i = 0; i < s.most; i++)
    blob(c, x + BODY.w - 14 - (s.most - 1 - i) * 13, 32, 4, 4, {
      o: g(1),
      f: i < s.mistakes ? RED : g(2),
      ...(i < s.mistakes ? {} : { h: g(4) }),
    });
}

function drawCrank(c: Paint, look: BoardLook): void {
  const { s, over } = look;
  if (!s.crank) return;
  const { signal } = s.crank;
  const m = CRANK.meter;
  // Bars of a signal over it, then the meter.
  [3, 5, 7].forEach((h, i) =>
    px(c, m.x + 1 + i * 4, m.y - 3 - h, 3, h, signal > 0.15 + i * 0.3 ? g(9) : g(4)),
  );
  px(c, m.x, m.y, m.w, m.h, g(1));
  px(c, m.x + 1, m.y + 1, m.w - 2, m.h - 2, g(2));
  const h = Math.round((m.h - 4) * signal);
  const low = signal < 0.25;
  px(c, m.x + 2, m.y + m.h - 2 - h, m.w - 4, h, low ? RED : g(9));
  if (signal <= 0 && Math.floor(s.time * 4) % 2) px(c, m.x + 1, m.y + 1, m.w - 2, m.h - 2, RED);
  // It winds as the signal comes back, and runs down with it.
  const [x, y] = polar(CRANK.x, CRANK.y, CRANK.arm, signal * 360 * 4);
  const hot = over?.k === 'crank' || s.crank.by.length > 0;
  px(c, bodyX(s.tier) + BODY.w - 1, CRANK.y - 4, 12, 9, g(1));
  px(c, bodyX(s.tier) + BODY.w, CRANK.y - 3, 11, 7, g(6));
  line(c, CRANK.x - 1, CRANK.y - 1, x - 1, y - 1, g(1), 5);
  line(c, CRANK.x, CRANK.y, x, y, g(7), 3);
  blob(c, CRANK.x + 1, CRANK.y + 1, 4, 4, { o: g(1), f: g(5) });
  blob(c, x + 1, y + 1, 4, 4, { o: g(1), f: hot ? g(9) : g(8), s: g(6) });
}

/** Static: noise made once, then drawn from somewhere else each time. */
let noise: Paint | null = null;
function drawStatic(c: Paint, r: Rect, time: number): void {
  if (!noise) {
    noise = layer(400, 300);
    let n = 7;
    for (let y = 0; y < 300; y += 2)
      for (let x = 0; x < 400; x += 2) {
        n = (n * 1103515245 + 12345) & 0x7fffffff;
        px(noise, x, y, 2, 2, g([0, 1, 3, 6, 8, 9][(n >> 12) % 6]!));
      }
  }
  const k = Math.floor(time * 18);
  c.imageSmoothingEnabled = false;
  c.drawImage(noise.canvas, ((k * 61) % 60) * 2, ((k * 37) % 60) * 2, r.w, r.h, r.x, r.y, r.w, r.h);
}

const TAG_SEC = 1.8;
const STATIC_SEC = 0.5;

/** The open TrailMate. `c` is `FINE` times the scene. */
export function drawBoard(c: Paint, look: BoardLook, bays: BayLayers): void {
  const { s, calm } = look;
  c.clearRect(0, 0, VIEW.w, VIEW.h);
  c.drawImage(caseOf(s.tier).canvas, 0, 0, VIEW.w, VIEW.h);
  drawStrip(c, s);
  drawCrank(c, look);
  if (s.end) {
    drawEnd(c, s, calm);
    return;
  }
  const font = fontReady();
  s.bays.forEach((part, bay) => {
    const { x, y } = bayAt(s.tier, bay);
    const lamp = !!part && lampOn(part, s.time);
    const key = JSON.stringify([
      part,
      lamp,
      inBay(look.over, bay),
      inBay(look.held, bay),
      look.mine.includes(bay),
      font,
    ]);
    let kept = bays[bay];
    if (kept?.key !== key) {
      const own = kept?.c ?? fineLayer(BAY.w, BAY.h);
      own.clearRect(0, 0, BAY.w, BAY.h);
      drawBay(own, look, bay, lamp);
      kept = bays[bay] = { key, c: own };
    }
    c.drawImage(kept.c.canvas, x, y, BAY.w, BAY.h);
  });
  // What's over them: a mistake, FIXED, and what a bot is talking about.
  s.bays.forEach((part, bay) => {
    if (!part) return;
    const { x, y } = bayAt(s.tier, bay);
    const since = s.wrong?.bay === bay ? s.time - s.wrong.at : Infinity;
    if (look.told.includes(bay)) frame(c, x, y, Math.floor(s.time * 3) % 2 ? g(9) : g(8));
    if (since < STATIC_SEC && !calm)
      drawStatic(c, { x: x + 2, y: y + 2, w: BAY.w - 4, h: BAY.h - 4 }, s.time);
    if (since < TAG_SEC) {
      frame(c, x, y, RED);
      tag(c, `MISTAKE ${s.wrong!.n} OF ${s.most}`, x + 44, y + 1, RED, g(9));
    }
    if (part.fixed) tag(c, 'FIXED', x + 44, y + BAY.h - 1, g(9), g(1));
    else if (part.id === 'wires' && part.cut.length)
      tag(c, `${HOW_MANY[part.cut.length]} CUT`, x + 44, y + BAY.h - 1, g(8), g(1));
  });
}
function frame(c: Paint, x: number, y: number, fill: string): void {
  px(c, x, y, BAY.w, 2, fill);
  px(c, x, y + BAY.h - 2, BAY.w, 2, fill);
  px(c, x, y, 2, BAY.h, fill);
  px(c, x + BAY.w - 2, y, 2, BAY.h, fill);
}

// ── How it ends ────────────────────────────────────────────────────────────

const APPS = ['peak', 'tent', 'paw', 'sun', 'fish', 'star'] as const;

function drawEnd(c: Paint, s: TlcState, calm: boolean): void {
  const r = screenOf(s.tier);
  const t = s.time - s.end!.at;
  px(c, r.x - 1, r.y - 1, r.w + 2, r.h + 2, g(1));
  if (!passed(s)) {
    if (calm) px(c, r.x, r.y, r.w, r.h, g(2));
    else drawStatic(c, r, s.time);
    return;
  }
  // Dark, a flicker, then on.
  if (!calm && (t < 0.4 || (t > 0.5 && t < 0.6))) return;
  px(c, r.x, r.y, r.w, r.h, g(8));
  // The hills behind it.
  for (let x = 0; x < r.w; x++) {
    const far = 62 + Math.sin(x / 31) * 15 + Math.sin(x / 11) * 4;
    const near = 92 + Math.sin(x / 47 + 2) * 12 + Math.sin(x / 9) * 2;
    px(c, r.x + x, r.y + far, 1, r.h - Math.round(far), g(7));
    px(c, r.x + x, r.y + near, 1, r.h - Math.round(near), g(6));
  }
  blob(c, r.x + 214, r.y + 38, 12, 12, { o: g(9), f: g(9) });
  // Its top bar: the time, a full signal and a good battery.
  px(c, r.x, r.y, r.w, 13, g(1));
  words(c, 'TRAILMATE 2', r.x + 5, r.y + 7, 6.5, g(9), 'left');
  [3, 5, 7, 9].forEach((h, i) => px(c, r.x + 226 + i * 4, r.y + 11 - h, 3, h, g(9)));
  px(c, r.x + 246, r.y + 3, 18, 8, g(9));
  px(c, r.x + 247, r.y + 4, 16, 6, g(1));
  px(c, r.x + 248, r.y + 5, 14, 4, g(9));
  px(c, r.x + 264, r.y + 5, 2, 4, g(9));
  APPS.forEach((sign, i) => {
    const [x, y] = [r.x + 16 + i * 41, r.y + 134];
    px(c, x + 1, y, 32, 34, g(1));
    px(c, x, y + 1, 34, 32, g(1));
    px(c, x + 2, y + 2, 30, 30, g(9));
    px(c, x + 2, y + 29, 30, 3, g(7));
    drawSign(c, sign, x + 9, y + 7);
  });
}

// ── The switch ─────────────────────────────────────────────────────────────

/** Its closed side: a flat back, four screws and its name. */
export function drawBack(c: Paint, tier: TlcState['tier']): void {
  const x = bodyX(tier);
  const { y, w, h } = BODY;
  c.clearRect(0, 0, VIEW.w, VIEW.h);
  px(c, x + 2, y, w - 4, h, g(1));
  px(c, x, y + 2, w, h - 4, g(1));
  px(c, x + 2, y + 2, w - 4, h - 4, g(3));
  px(c, x + 2, y + 2, w - 4, 2, g(5));
  px(c, x + 24, y + 22, w - 48, h - 44, g(2));
  px(c, x + 25, y + 23, w - 50, h - 46, g(3));
  for (let k = 0; k < 9; k++) px(c, x + w / 2 - 36, y + 128 + k * 5, 72, 2, g(2));
  for (const sx of [x + 12, x + w - 13])
    for (const sy of [y + 12, y + h - 13]) {
      blob(c, sx, sy, 4, 4, { o: g(1), f: g(6), h: g(7) });
      px(c, sx - 2, sy, 5, 1, g(1));
    }
  words(c, 'TRAILMATE 2', x + w / 2, y + 84, 15, g(6));
}

/** Two hands on its edges: a sleeve, a palm behind it and a thumb over it. */
export function drawHands(c: Paint): void {
  c.clearRect(0, 0, VIEW.w, VIEW.h);
  for (const side of [-1, 1] as const) {
    /** A block with its corners off, `x` out from the middle. */
    const lump = (x: number, y: number, w: number, h: number, fill: string, off = 2) => {
      for (let k = 0; k < h; k++) {
        // Round, like a pixel circle of that size.
        const near = Math.max(0, off - 0.5 - Math.min(k, h - 1 - k));
        const edge = Math.round(off - Math.sqrt(off ** 2 - near ** 2));
        const from = x + edge;
        const wide = w - edge * 2;
        px(c, side > 0 ? 160 + from : 160 - from - wide, y + k, wide, 1, fill);
      }
    };
    const part = (
      x: number,
      y: number,
      w: number,
      h: number,
      off: number,
      f: string,
      s: string,
    ) => {
      lump(x, y, w, h, g(1), off);
      lump(x + 1, y + 1, w - 2, h - 2, s, off);
      lump(x + 1, y + 1, w - 2, h - 5, f, off);
    };
    // The sleeve and its cuff.
    part(141, 176, 36, 72, 1, g(5), g(4));
    part(137, 170, 40, 13, 2, g(6), g(4));
    // The palm, off the edge, and the knuckles of the fingers under it.
    part(138, 122, 30, 54, 7, g(8), g(7));
    for (let k = 0; k < 3; k++) lump(154, 134 + k * 10, 11, 1, g(6), 0);
    // The thumb, over the edge.
    part(118, 137, 34, 15, 7, g(8), g(7));
    lump(121, 140, 8, 6, g(9), 3);
    lump(140, 139, 13, 9, g(8), 2);
  }
}
