/**
 * Shadow Puppets' picture (97-co-op-changes.md, section 6; mock-up
 * 97-shadow-stacked.png), in the LCD greens: the tent wall lit by a lantern,
 * the shape to make as a faint outline, and everyone's shadows over each
 * other on it, as one dark green shape.
 */
import {
  ownSpots,
  shownNow,
  targetNow,
  WALL,
  wallOf,
  type ShadowState,
  type Target,
} from '../../../../minigames/coopGames/shadowPuppets/logic';
import { g, RED } from '../../../../minigames/greens';
import { drawHiker, drawYou } from '../hikerArt';
import { layer, line, px, type Paint } from '../pixelCanvas';

export const VIEW = { w: 320, h: 240 };
/** The wall's foot, and the lantern in the middle of it. */
const FOOT = 150;
const LANTERN = 160;
/** The MAKE THIS card: its picture, as big as on the wall, under its words. */
export const CARD = { x: 24, y: 24, w: 80, h: 89, head: 9 };
/** Where they stand, from the lantern, by how many there are. */
const STANDS: Record<number, readonly number[]> = {
  2: [-28, 28],
  3: [-48, -28, 28],
  4: [-48, -28, 28, 48],
};

/** The tent wall, lit from its foot, and the ground under it. */
export function tentWall(): Paint {
  const c = layer(VIEW.w, VIEW.h);
  px(c, 0, 0, VIEW.w, VIEW.h, g(2));
  for (let y = 0; y < FOOT; y++)
    for (let x = 16; x < 304; x++) {
      const d = Math.sqrt(((x - 160) / 1.6) ** 2 + (y - FOOT) ** 2);
      const k =
        (x + y) % 2 && Math.abs(d - 104) < 2 ? 8 : d < 104 ? 9 : d < 134 ? 8 : d < 164 ? 7 : 6;
      px(c, x, y, 1, 1, g(k));
    }
  for (let k = 0; k < 9; k++) px(c, 40 + k * 30, 0, 1, FOOT, 'rgba(82, 101, 63, 0.25)');
  for (const k of [-1, 0, 1]) {
    line(c, 16 + k, FOOT, 58 + k, 0, g(1));
    line(c, 304 + k, FOOT, 262 + k, 0, g(1));
  }
  px(c, 0, FOOT, VIEW.w, VIEW.h - FOOT, g(1));
  return c;
}

const cell = (x: number, y: number): number => y * 1024 + x;
/** Each pixel of a shape, and whether it's on its edge. */
function each(all: ReadonlySet<number>, draw: (x: number, y: number, edge: boolean) => void): void {
  for (const k of all) {
    const [x, y] = [k % 1024, Math.floor(k / 1024)];
    draw(
      x,
      y,
      !(
        all.has(cell(x - 1, y)) &&
        all.has(cell(x + 1, y)) &&
        all.has(cell(x, y - 1)) &&
        all.has(cell(x, y + 1))
      ),
    );
  }
}

/** The wall's shapes: drawn once, and again when a hand changes. */
function shapesLayer(s: ShadowState): Paint {
  const c = layer(VIEW.w, FOOT);
  const t = targetNow(s);
  const lit = s.litAt !== null;
  each(wallOf(t, t.parts), (x, y, edge) => {
    if (edge ? (x + y) % 3 : (x + y) % 4 === 0) px(c, x, y, 1, 1, g(edge ? 4 : 7));
  });
  // Out of time, the answer: the shape, outlined in red.
  const lost = !!s.end && !s.end.won;
  each(wallOf(t, lost ? t.parts : shownNow(s)), (x, y, edge) =>
    px(c, x, y, 1, 1, lost ? (edge ? RED : g(4)) : lit ? g(edge ? 1 : 9) : g(edge ? 0 : 2)),
  );
  return c;
}

/** The shape to make, solid. */
export function cardLayer(t: Target): Paint {
  const { w } = CARD;
  const h = CARD.h - CARD.head;
  const c = layer(w, h);
  each(wallOf(t, t.parts), (x, y, edge) =>
    px(c, x - WALL.x + w / 2, y - WALL.y + h / 2, 1, 1, g(edge ? 0 : 2)),
  );
  return c;
}

/** What's drawn once and kept until it changes. */
export interface ShadowLayers {
  wall: Paint;
  shapes: { of: string; paint: Paint } | null;
  card: { of: Target; paint: Paint } | null;
}
export const newLayers = (): ShadowLayers => ({ wall: tentWall(), shapes: null, card: null });

export interface ShadowPicture {
  game: ShadowState;
  me: number;
  colorOf(place: number): string;
  layers: ShadowLayers;
  calm: boolean;
}
export function drawShadowScene(c: Paint, { game: s, me, colorOf, layers, calm }: ShadowPicture) {
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.imageSmoothingEnabled = false;
  c.drawImage(layers.wall.canvas, 0, 0);
  const t = targetNow(s);
  const lit = s.litAt === null ? null : s.time - s.litAt;

  if (lit !== null) {
    // The lantern dims, and the shape they've made shines.
    px(c, 16, 0, 288, FOOT, `rgba(17, 26, 16, ${Math.min(0.55, lit * 3)})`);
    const near = calm ? 14 : 8 + Math.min(1, lit / 0.5) * 14;
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      const [dx, dy] = [Math.cos(a), Math.sin(a)];
      const from = t.r + near;
      line(
        c,
        WALL.x + dx * from,
        WALL.y + dy * from,
        WALL.x + dx * (from + 8),
        WALL.y + dy * (from + 8),
        g(9),
      );
    }
  }
  const of = `${s.round} ${lit !== null} ${!!s.end} ${JSON.stringify(s.hands)}`;
  if (layers.shapes?.of !== of) layers.shapes = { of, paint: shapesLayer(s) };
  c.drawImage(layers.shapes.paint.canvas, 0, 0);
  // A dot where the middle of each hand goes, when they aren't all the same.
  if (lit === null && !s.end && ownSpots(s.tier, s.players)) {
    c.globalAlpha = 0.85;
    for (const o of t.spots) px(c, o.x - 1, o.y - 1, 2, 2, colorOf(o.place));
    c.globalAlpha = 1;
  }

  if (layers.card?.of !== t) layers.card = { of: t, paint: cardLayer(t) };
  px(c, CARD.x - 2, CARD.y - 2, CARD.w + 4, CARD.h + 4, g(1));
  px(c, CARD.x, CARD.y + CARD.head, CARD.w, CARD.h - CARD.head, g(9));
  c.drawImage(layers.card.paint.canvas, CARD.x, CARD.y + CARD.head);

  // The lantern, flickering a little.
  const flick = calm ? 0 : Math.floor(s.time * 5) % 3 ? 0 : 1;
  px(c, LANTERN - 6, FOOT - 15, 12, 14, g(1));
  px(c, LANTERN - 4, FOOT - 13, 8, 10, g(flick ? 8 : 9));
  px(c, LANTERN - 2, FOOT - 18, 4, 3, g(1));

  STANDS[s.players]?.forEach((off, place) => {
    const x = LANTERN + off;
    drawHiker(c, x - 6, FOOT - 11, colorOf(place));
    if (place === me && !s.end) drawYou(c, x - 6, FOOT - 13, colorOf(place));
  });
}
