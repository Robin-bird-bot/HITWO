/**
 * Bear Breakfast's pictures (docs/design/98-new-games.md, section 7; mock-up
 * 98-bear-breakfast.png): 16 pixels a tile, in the LCD greens. Only the
 * hikers have another color, and red is for a bear that's getting grumpy.
 */
import { cratesFor, type Food, type Raw } from '../../../../minigames/coopGames/bearBreakfast/food';
import { COUNTER_Y, type Kitchen } from '../../../../minigames/coopGames/bearBreakfast/kitchen';
import type { Tier } from '../../../../minigames/types';
import { g } from '../../../../minigames/greens';
import { blob, layer, line, paintArt, px, shape, stamp, type Paint } from '../pixelCanvas';

/** Pixels a tile. */
export const TILE = 16;
const SHADE = 'rgba(17, 26, 16, 0.35)';

// ── Food, 10 × 10 ──────────────────────────────────────────────────────────

const FISH = (c: Paint, body: string, shade: string) => {
  blob(c, 4, 5, 4, 2, { o: g(1), f: body, s: shade });
  px(c, 8, 3, 1, 5, g(1));
  px(c, 9, 2, 1, 2, g(1));
  px(c, 9, 7, 1, 2, g(1));
  px(c, 2, 4, 1, 1, g(1));
};
const SLICE = [
  '..KKKKKK..',
  '.KTTTTTTK.',
  'KTLLLLLLTK',
  'KTLLBBLLTK',
  '.KLLBBLLK.',
  '.KLLLLLLK.',
  '.KTTTTTTK.',
  '.KKKKKKKK.',
];
const FOOD: Readonly<Record<Food, (c: Paint) => void>> = {
  fish: (c) => FISH(c, g(8), g(6)),
  // Two fillets.
  cutFish: (c) => {
    blob(c, 3, 3, 3, 2, { o: g(1), f: g(9) });
    blob(c, 6, 7, 3, 2, { o: g(1), f: g(9) });
    px(c, 2, 3, 3, 1, g(7));
    px(c, 5, 7, 3, 1, g(7));
  },
  // A darker fish, with the grill's marks on it.
  cookedFish: (c) => {
    FISH(c, g(6), g(5));
    px(c, 4, 4, 1, 3, g(2));
    px(c, 6, 4, 1, 3, g(2));
  },
  berries: (c) => {
    for (const [x, y] of [
      [2, 6],
      [6, 6],
      [4, 3],
    ] as const)
      blob(c, x, y, 2, 2, { o: g(1), f: g(3), h: g(5) });
    px(c, 4, 0, 1, 2, g(1));
    px(c, 5, 0, 2, 1, g(6));
  },
  // The same bunch, sliced open.
  cutBerries: (c) => {
    for (const [x, y] of [
      [2, 6],
      [7, 6],
      [4, 2],
    ] as const) {
      blob(c, x, y, 2, 2, { o: g(1), f: g(8) });
      px(c, x, y, 1, 1, g(3));
    }
    px(c, 7, 1, 2, 1, g(5));
  },
  honey: (c) => {
    px(c, 1, 3, 8, 7, g(1));
    px(c, 2, 4, 6, 5, g(8));
    px(c, 2, 4, 6, 1, g(9));
    px(c, 2, 1, 6, 2, g(1));
    px(c, 3, 2, 4, 1, g(6));
    px(c, 4, 5, 2, 2, g(6));
  },
  // A loaf.
  bread: (c) => {
    blob(c, 5, 5, 5, 3, { o: g(1), f: g(7), s: g(6), h: g(8) });
    line(c, 3, 3, 2, 5, g(4));
    line(c, 6, 3, 5, 5, g(4));
  },
  // A slice, browned at the edges, with butter on it.
  toast: (c) => paintArt(c, SLICE, { K: g(1), T: g(4), L: g(7), B: g(9) }, 0, 1),
  egg: (c) => {
    shape(c, 1, 0, 8, 10, (u, v) => u * u + (v - 0.1) ** 2 * 0.9 < 0.9, g(9), g(1));
    px(c, 6, 6, 1, 2, g(7));
  },
  friedEgg: (c) => {
    blob(c, 5, 5, 4, 3, { o: g(1), f: g(9) });
    blob(c, 5, 5, 1, 1, { o: g(6), f: g(6) });
  },
  // A bowl of it.
  batter: (c) => {
    px(c, 0, 4, 10, 1, g(1));
    px(c, 1, 5, 8, 3, g(1));
    px(c, 2, 8, 6, 1, g(1));
    px(c, 2, 5, 6, 2, g(5));
    px(c, 1, 3, 8, 1, g(9));
    px(c, 3, 2, 4, 1, g(9));
    line(c, 7, 0, 5, 3, g(1));
  },
  pancakes: (c) => {
    blob(c, 5, 7, 5, 2, { o: g(1), f: g(6) });
    blob(c, 5, 5, 5, 2, { o: g(1), f: g(7) });
    px(c, 4, 2, 3, 2, g(9));
  },
  burnt: (c) => {
    blob(c, 5, 6, 4, 3, { o: g(0), f: g(1) });
    px(c, 3, 5, 2, 1, g(3));
    px(c, 6, 7, 1, 1, g(3));
  },
};
export function drawFood(c: Paint, food: Food, x: number, y: number): void {
  stamp(c, `bb-${food}`, 11, 11, x, y, (t) => FOOD[food](t));
}

/** A plate with what's on it, its middle at (x, y). */
export function drawPlate(
  c: Paint,
  x: number,
  y: number,
  foods: readonly Food[],
  dirty = false,
): void {
  stamp(c, dirty ? 'bb-dirty' : 'bb-plate', 15, 7, x - 7, y - 3, (t) => {
    blob(t, 7, 3, 7, 3, { o: g(1), f: dirty ? g(7) : g(9), s: dirty ? g(6) : g(8) });
    if (!dirty) return;
    px(t, 4, 2, 2, 1, g(3));
    px(t, 8, 3, 3, 1, g(3));
    px(t, 6, 4, 1, 1, g(3));
  });
  const wide = foods.length > 2 ? 5 : 4;
  foods.forEach((f, i) => {
    const off = (i - (foods.length - 1) / 2) * wide * 2;
    drawFood(c, f, x - 5 + off, y - 8 + (foods.length > 2 && i === 1 ? -2 : 0));
  });
}

// ── The kitchen, drawn once ────────────────────────────────────────────────

/** A log across a tile: the counter and the plating table. */
function log(c: Paint, x: number, y: number): void {
  px(c, x, y + 3, TILE, 10, g(1));
  px(c, x, y + 4, TILE, 8, g(4));
  px(c, x, y + 5, TILE, 1, g(6));
  px(c, x + 2, y + 8, TILE - 4, 1, g(3));
  px(c, x + 3, y + 12, 2, 3, g(1));
  px(c, x + TILE - 5, y + 12, 2, 3, g(1));
}

function crate(c: Paint, x: number, y: number, holds: Raw, open: boolean): void {
  px(c, x + 1, y + 1, TILE - 2, TILE - 2, g(1));
  px(c, x + 2, y + 2, TILE - 4, TILE - 4, g(open ? 5 : 4));
  px(c, x + 2, y + 2, TILE - 4, 1, g(open ? 7 : 5));
  if (open) {
    px(c, x + 2, y + 12, TILE - 4, 1, g(4));
    drawFood(c, holds, x + 3, y + 3);
    return;
  }
  // Nailed shut: nobody asks for it at this tier.
  px(c, x + 2, y + 6, TILE - 4, 1, g(2));
  px(c, x + 2, y + 10, TILE - 4, 1, g(2));
  line(c, x + 3, y + 3, x + 12, y + 12, g(2));
}

function brush(c: Paint, k: Kitchen, x: number, y: number): void {
  const wall = (i: number, j: number) => (k.rows[j]?.[i] ?? '#') === '#';
  const [X, Y] = [x * TILE, y * TILE];
  const front = !wall(x, y + 1);
  px(c, X, Y, TILE, TILE, g(3));
  for (let n = 0; n < 7; n++) {
    const lx = (x * 5 + n * 9 + y * 3) % 13;
    const ly = (y * 7 + n * 5) % (front ? 9 : 14);
    px(c, X + 1 + lx, Y + 1 + ly, 2, 1, g(4));
    px(c, X + 2 + lx, Y + ly, 1, 1, g(4));
  }
  if (front) {
    px(c, X, Y + 10, TILE, 6, g(2));
    px(c, X, Y + 10, TILE, 1, g(4));
    for (let n = 1; n < TILE; n += 3) px(c, X + n, Y + 12, 1, 3, g(1));
    px(c, X, Y + 15, TILE, 1, g(1));
  }
  if (!wall(x - 1, y)) px(c, X, Y, 1, TILE, g(1));
  if (!wall(x + 1, y)) px(c, X + TILE - 1, Y, 1, TILE, g(1));
  if (!wall(x, y - 1)) px(c, X, Y, TILE, 1, g(1));
}

/** What never changes: the ground, the brush, the creek and everything that stands there. */
export function kitchenLayer(k: Kitchen, tier: Tier): Paint {
  const c = layer(k.w * TILE, k.h * TILE);
  const open = cratesFor(tier);
  k.rows.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      const [X, Y] = [x * TILE, y * TILE];
      if (ch === '#') return;
      // Grass where the bears sit, packed dirt in the kitchen, and the creek.
      const water = ch === '~' || ch === 'W';
      const [ground, dark, pale] = water ? [4, 3, 6] : y < COUNTER_Y ? [6, 5, 7] : [5, 4, 6];
      px(c, X, Y, TILE, TILE, g(ground!));
      for (let n = 0; n < 7; n++) {
        const r = (x * 31 + y * 57 + n * 43) % 97;
        const [dx, dy] = [r % 14, (r * 7 + n * 5) % 15];
        if (water) {
          if (n < 3) px(c, X + (r % 11), Y + 3 + n * 5, 4, 1, g(pale!));
        } else px(c, X + dx, Y + dy, n % 3 ? 1 : 2, 1, g(n % 5 < 3 ? dark! : pale!));
      }
      if (k.rows[y - 1]?.[x] === '#') px(c, X, Y, TILE, 3, g(dark!));
    }),
  );
  k.rows.forEach((row, y) => [...row].forEach((ch, x) => ch === '#' && brush(c, k, x, y)));
  k.rows.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      const [X, Y] = [x * TILE, y * TILE];
      if (ch === 't') {
        px(c, X, Y + 4, TILE, 7, g(1));
        px(c, X, Y + 5, TILE, 5, g(4));
        px(c, X, Y + 5, TILE, 1, g(6));
        if (row[x - 1] !== 't') px(c, X + 1, Y + 11, 2, 4, g(1));
        if (row[x + 1] !== 't') px(c, X + TILE - 3, Y + 11, 2, 4, g(1));
      }
      if (ch === '=' || ch === 'T') log(c, X, Y);
      if (ch === 'S') {
        px(c, X + 2, Y + 13, 13, 2, SHADE);
        blob(c, X + 8, Y + 9, 7, 5, { o: g(1), f: g(5), s: g(4), h: g(6) });
        blob(c, X + 8, Y + 8, 5, 3, { o: g(4), f: g(8) });
      }
      // The tub at the washing spot.
      if (ch === 'W') {
        px(c, X + 1, Y + 3, TILE - 2, 12, g(1));
        px(c, X + 2, Y + 4, TILE - 4, 10, g(6));
        px(c, X + 3, Y + 5, TILE - 6, 5, g(8));
        px(c, X + 4, Y + 6, 4, 1, g(9));
      }
      if (ch === 'X') {
        px(c, X + 3, Y + 13, 11, 2, SHADE);
        px(c, X + 3, Y + 4, 10, 10, g(1));
        px(c, X + 4, Y + 6, 8, 7, g(3));
        px(c, X + 4, Y + 8, 8, 1, g(5));
        px(c, X + 4, Y + 5, 8, 1, g(0));
      }
    }),
  );
  for (const s of k.stations) {
    const [X, Y] = [s.tiles[0]!.x * TILE, s.tiles[0]!.y * TILE];
    if (s.kind === 'crate') crate(c, X, Y, s.holds!, open.has(s.holds!));
    if (s.kind === 'pan') hearth(c, X + TILE, Y + 18);
    if (s.kind === 'rack') {
      px(c, X + 2, Y + 14, 28, 2, SHADE);
      px(c, X + 1, Y + 2, 30, 12, g(1));
      px(c, X + 2, Y + 3, 28, 10, g(4));
    }
  }
  return c;
}

/** A fire's ring of stones, its middle at (x, y). */
function hearth(c: Paint, x: number, y: number): void {
  for (let n = 0; n < 10; n++) {
    const a = (n / 10) * Math.PI * 2;
    blob(c, Math.round(x + Math.cos(a) * 13), Math.round(y + Math.sin(a) * 9), 3, 3, {
      o: g(1),
      f: g(6),
      s: g(5),
    });
  }
  blob(c, x, y, 9, 5, { o: g(2), f: g(2) });
}

// ── What moves ─────────────────────────────────────────────────────────────

/** The flames round a pan (two pictures, `flick` 0 or 1), and the pan on its grate. */
export function drawPan(c: Paint, x: number, y: number, flick: number): void {
  stamp(c, `bb-fire-${flick}`, 30, 22, x - 15, y - 14, (t) => {
    // Embers under the pan, and tongues of flame that lick up past its sides.
    blob(t, 15, 16, 10, 4, { o: g(1), f: g(4) });
    for (let n = 0; n < 6; n++) px(t, 7 + n * 3, 17 + ((n + flick) % 2), 1, 1, g(n % 2 ? 9 : 7));
    for (const [mid, tall, lean] of [
      [5, 11 + flick * 3, -1],
      [9, 8 - flick * 2, 0],
      [21, 8 + flick * 2, 0],
      [25, 13 - flick * 3, 1],
    ] as const)
      for (let n = 0; n < tall; n++) {
        const half = n < tall * 0.3 ? 1 : n < tall * 0.8 ? 2 : 1;
        const at = mid + Math.round(lean * (1 - n / tall) * 2);
        px(t, at - half - 1, 17 - tall + n, half * 2 + 2, 1, g(1));
        px(t, at - half, 17 - tall + n, half * 2, 1, g(n > tall * 0.5 ? 9 : 7));
      }
  });
  stamp(c, 'bb-pan', 34, 16, x - 12, y - 12, (t) => {
    line(t, 21, 7, 31, 2, g(1), 2);
    blob(t, 12, 9, 10, 5, { o: g(1), f: g(2), h: g(4) });
  });
}

const BEAR = [
  '..KK........KK..',
  '.KHHK......KHHK.',
  '.KHHKKKKKKKKHHK.',
  '..KHHHHHHHHHHK..',
  '.KHHHHHHHHHHHHK.',
  '.KHHEEHHHHEEHHK.',
  '.KHHHHHHHHHHHHK.',
  '.KHHHHMMMMHHHHK.',
  '..KHHHMKKMHHHK..',
  '...KHHMMMMHHK...',
  '..KKHHHHHHHHKK..',
  '.KHHHHHHHHHHHHK.',
  'KHHHHHHHHHHHHHHK',
  'KHHHHHHHHHHHHHHK',
  '.KKKKKKKKKKKKKK.',
];
export type BearMood = 'waiting' | 'grumpy' | 'happy';
/** A bear at its table. Grumpy ones frown; happy ones close their eyes. */
export function drawBear(c: Paint, x: number, y: number, fur: number, mood: BearMood): void {
  paintArt(c, BEAR, { K: g(1), H: g(fur), M: g(7), E: mood === 'happy' ? g(fur) : g(1) }, x, y);
  if (mood === 'grumpy') {
    line(c, x + 3, y + 3, x + 6, y + 5, g(1));
    line(c, x + 12, y + 3, x + 9, y + 5, g(1));
    px(c, x + 6, y + 9, 4, 1, g(1));
  }
  if (mood === 'happy') {
    for (const ex of [4, 10]) {
      px(c, x + ex, y + 4, 2, 1, g(1));
      px(c, x + ex - 1, y + 5, 1, 1, g(1));
      px(c, x + ex + 2, y + 5, 1, 1, g(1));
    }
    px(c, x + 6, y + 9, 4, 1, g(9));
  }
}
