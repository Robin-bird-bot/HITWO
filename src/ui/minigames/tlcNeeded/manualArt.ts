/**
 * The Repair Manual's pictures (docs/design/98-game-text.md, section 6): its
 * right page for each part, drawn in scene units on the fine canvas.
 */
import { g, RED } from '../../../minigames/greens';
import {
  CODE,
  wireCountsFor,
  type PageId,
  type WireCount,
} from '../../../minigames/tlcNeeded/manual';
import {
  COLUMNS,
  HEADING_IDS,
  HEADINGS,
  SQUIGGLES,
  type Wire,
} from '../../../minigames/tlcNeeded/parts';
import type { Tier } from '../../../minigames/types';
import { blob, line, px, type Paint } from '../coopGames/pixelCanvas';
import type { Rect } from './board';
import { drawBezel, drawCell, drawScope, wireSample, words } from './boardArt';
import { drawSign } from './signs';

/** A page, in scene units. */
export const PAGE = { w: 146, h: 198 } as const;

// ── Wires ──────────────────────────────────────────────────────────────────

const PICTURED: Readonly<Record<WireCount, readonly Wire[]>> = {
  3: ['pale', 'red', 'dark'],
  4: ['red', 'striped', 'pale', 'dark'],
  5: ['dark', 'pale', 'red', 'striped', 'pale'],
  6: ['striped', 'red', 'dark', 'pale', 'red', 'dark'],
};
/** Each list's picture, from 3 wires down: clicking one opens its list. */
export function wirePictures(tier: Tier): { n: WireCount; r: Rect }[] {
  const counts = wireCountsFor(tier);
  const gap = counts.length > 3 ? 3 : 8;
  let y = 17;
  return counts.map((n) => {
    const r = { x: 8, y, w: 130, h: n * 5 + 5 };
    y += r.h + gap;
    return { n, r };
  });
}
function wires(c: Paint, tier: Tier, open: WireCount): void {
  for (const { n, r } of wirePictures(tier)) {
    const on = n === open;
    px(c, r.x, r.y, r.w, r.h, on ? g(1) : g(6));
    px(c, r.x + 1, r.y + 1, r.w - 2, r.h - 2, on ? g(8) : g(9));
    PICTURED[n].forEach((w, i) => {
      const y = r.y + 4 + i * 5;
      wireSample(c, w, r.x + 9, y, 62);
      px(c, r.x + 5, y - 1, 4, 4, g(1));
      px(c, r.x + 71, y - 1, 4, 4, g(1));
    });
    words(c, `${n} WIRES`, r.x + 102, r.y + r.h / 2 + 0.5, 7.5, on ? g(1) : g(4));
  }
}

// ── Keys ───────────────────────────────────────────────────────────────────

/** Where each sign is, for its name when it's pointed at. */
export const signAt = (column: number, row: number) => ({
  x: 9 + column * 21.6,
  y: 21 + row * 23.4,
});
function keys(c: Paint): void {
  COLUMNS.forEach((signs, i) => {
    const { x, y } = signAt(i, 0);
    px(c, x - 1, y - 4, 20, 167, g(7));
    px(c, x, y - 3, 18, 165, i % 2 ? g(9) : g(8));
    signs.forEach((s, k) => drawSign(c, s, x + 1, signAt(i, k).y));
  });
}

// ── The rest ───────────────────────────────────────────────────────────────

function power(c: Paint): void {
  c.save();
  c.scale(2, 2);
  drawCell(c, { x: 17, y: 30, w: 15, h: 44 }, true, null);
  drawCell(c, { x: 42, y: 30, w: 15, h: 44 }, false, null);
  c.restore();
}

function north(c: Paint): void {
  const [x, y, r] = [73, 100, 36];
  drawBezel(c, x, y, r, null);
  for (const h of HEADING_IDS) {
    const a = ((HEADINGS[h] - 90) * Math.PI) / 180;
    const [tx, ty] = [x + Math.cos(a) * (r + 17), y + Math.sin(a) * (r + 15)];
    words(c, h, tx, ty - 4, 9, g(1));
    words(c, `${HEADINGS[h]}°`, tx + 1, ty + 5, 7, g(4));
  }
}

function dial(c: Paint): void {
  SQUIGGLES.forEach((n, i) => {
    const [x, y] = [7 + (i % 2) * 70, 17 + Math.floor(i / 2) * 29.5];
    drawScope(c, { x, y, w: 62, h: 19 }, i);
    words(c, (n / 100).toFixed(2), x + 31, y + 24, 7.5, g(1));
  });
}

function light(c: Paint): void {
  const rows = 9;
  Object.entries(CODE).forEach(([letter, marks], i) => {
    const [x, y] = [7 + Math.floor(i / rows) * 45, 21 + (i % rows) * 14.5];
    words(c, letter, x + 3, y, 9, g(1));
    let at = x + 10;
    for (const m of marks) {
      const w = m === '-' ? 7 : 3;
      px(c, at, y - 2, w, 3, g(1));
      at += w + 2;
    }
  });
}

function crank(c: Paint): void {
  c.save();
  c.scale(2, 2);
  px(c, 16, 20, 12, 58, g(1));
  px(c, 17, 21, 10, 56, g(2));
  px(c, 18, 36, 8, 40, g(9));
  px(c, 34, 46, 6, 9, g(1));
  px(c, 34, 47, 6, 7, g(6));
  line(c, 44, 48, 57, 38, g(1), 5);
  line(c, 45, 49, 58, 39, g(7), 3);
  blob(c, 46, 50, 5, 5, { o: g(1), f: g(5) });
  blob(c, 59, 40, 5, 5, { o: g(1), f: g(8), s: g(6) });
  // Round it goes.
  for (const [x, y] of [
    [38, 34],
    [42, 31],
    [47, 29],
  ] as const)
    px(c, x, y, 2, 2, g(4));
  px(c, 51, 27, 2, 5, g(4));
  px(c, 53, 28, 2, 3, g(4));
  c.restore();
}

function front(c: Paint): void {
  // A TrailMate, closed and well.
  px(c, 40, 36, 66, 118, g(1));
  px(c, 42, 38, 62, 114, g(6));
  px(c, 42, 38, 62, 2, g(8));
  px(c, 88, 24, 8, 14, g(1));
  px(c, 90, 26, 4, 12, g(5));
  px(c, 48, 46, 50, 56, g(1));
  px(c, 50, 48, 46, 52, g(8));
  for (let x = 0; x < 46; x++) {
    const h = 16 + Math.round(Math.sin(x / 7) * 5 + Math.sin(x / 3) * 2);
    px(c, 50 + x, 100 - h, 1, h, g(5));
  }
  blob(c, 82, 60, 5, 5, { o: g(9), f: g(9) });
  drawSign(c, 'tent', 56, 82);
  blob(c, 73, 124, 11, 11, { o: g(1), f: g(4) });
  px(c, 71, 115, 5, 19, g(8));
  px(c, 64, 122, 19, 5, g(8));
  for (const x of [51, 87]) {
    px(c, x, 142, 9, 5, g(1));
    px(c, x + 1, 143, 7, 3, x > 60 ? RED : g(8));
  }
}

/** A page's picture. */
export function drawPicture(c: Paint, page: PageId, tier: Tier, open: WireCount): void {
  c.clearRect(0, 0, PAGE.w, PAGE.h);
  if (page === 'wires') wires(c, tier, open);
  else if (page === 'keys') keys(c);
  else if (page === 'power') power(c);
  else if (page === 'north') north(c);
  else if (page === 'dial') dial(c);
  else if (page === 'light') light(c);
  else if (page === 'crank') crank(c);
  else front(c);
}
