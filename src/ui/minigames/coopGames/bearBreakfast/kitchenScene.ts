/** Bear Breakfast's picture each frame (98-new-games.md, section 7): the whole kitchen on one screen, the same for everyone. */
import { BALANCE } from '../../../../config/balance';
import { DISHES } from '../../../../minigames/coopGames/bearBreakfast/food';
import {
  facing,
  isGrumpy,
  kitchenOf,
  panLook,
  working,
  type BreakfastState,
  type Thing,
} from '../../../../minigames/coopGames/bearBreakfast/logic';
import { COUNTER_Y } from '../../../../minigames/coopGames/bearBreakfast/kitchen';
import { placeNow, type Spot } from '../../../../minigames/coopGames/walk';
import { g, RED } from '../../../../minigames/greens';
import { drawHiker, drawYou } from '../hikerArt';
import { blob, px, type Paint } from '../pixelCanvas';
import { drawBear, drawFood, drawPan, drawPlate, TILE } from './kitchenArt';

const BB = BALANCE.coopGames.bearBreakfast;

/** The whole screen: the HUD covers the brush along the top, and the names the brush along the bottom. */
export const VIEW = { w: 320, h: 240 };

/** The box a bear's order is in: to the right of its head, below its patience. */
export function bubbleOf(s: BreakfastState, table: number): { x: number; y: number; w: number } {
  const { x } = kitchenOf(s).seats[table]!;
  const dish = s.tables[table]!.bear?.dish;
  return { x: x * TILE + 15, y: 27, w: (dish ? DISHES[dish].foods.length : 1) * 12 + 6 };
}
/** A pan's middle on the scene. */
export const panAt = (s: BreakfastState, station: number): Spot => {
  const t = kitchenOf(s).stations[station]!.tiles[0]!;
  return { x: t.x * TILE + TILE, y: t.y * TILE + 17 };
};

export interface KitchenPicture {
  game: BreakfastState;
  me: number;
  colorOf(place: number): string;
  calm: boolean;
}

export function drawKitchen(c: Paint, p: KitchenPicture): void {
  const { game: s, me, calm } = p;
  const k = kitchenOf(s);
  c.imageSmoothingEnabled = false;
  c.clearRect(0, 0, VIEW.w, VIEW.h);
  s.tables.forEach((_, i) => drawTable(c, s, i, calm));

  // The serving spot: a cloth on the counter, and its sign standing behind it.
  const spot = k.stations[s.serve]!.tiles[0]!;
  const [sx, sy] = [spot.x * TILE, COUNTER_Y * TILE];
  px(c, sx + 7, sy - 4, 2, 8, g(1));
  px(c, sx, sy + 3, TILE, 9, g(1));
  px(c, sx + 1, sy + 4, TILE - 2, 7, g(8));
  for (let n = 0; n < 4; n++) px(c, sx + 2 + n * 4, sy + 10, 1, 1, g(3));

  k.stations.forEach((at, i) => {
    const [x, y] = [at.tiles[0]!.x * TILE, at.tiles[0]!.y * TILE];
    const on = s.on[i]!;
    if (at.kind === 'rack') {
      for (let n = 0; n < s.rack; n++) {
        px(c, x + 3 + n * 4, y + 3, 3, 10, g(9));
        px(c, x + 5 + n * 4, y + 3, 1, 10, g(7));
      }
    } else if (at.kind === 'wash') {
      for (let n = 0; n < s.dirty; n++) drawPlate(c, x + 8, y + 10 - n * 2, [], true);
      // The clean ones are set on the bank beside it.
      for (let n = 0; n < s.clean; n++) drawPlate(c, x + 24, y + 10 - n * 2, []);
      if (s.work[i]) bar(c, x, y - 4, s.work[i]! / BB.washSec);
    } else if (at.kind === 'pan') drawFire(c, s, i, calm);
    else if (on) {
      drawThing(c, on, x + 8, y + (at.kind === 'stump' ? 8 : 7));
      if (s.work[i]) bar(c, x, y - 5, s.work[i]! / BB.chopSec);
    }
  });

  const order = [...s.cooks.keys()].sort((a, b) => Number(a === me) - Number(b === me));
  for (const i of order) {
    const cook = s.cooks[i]!;
    const at = placeNow(cook);
    const [x, y] = [Math.round(at.x * TILE) + 2, Math.round(at.y * TILE) + 2];
    const busy = working(s, i) >= 0;
    const dip = busy && !calm && Math.floor(s.time / 0.13) % 2 ? 1 : 0;
    drawHiker(c, x, y + dip, p.colorOf(i));
    if (cook.has) drawThing(c, cook.has, x + 6, y - 4);
  }
  const mine = s.cooks[me]!;
  const at = placeNow(mine);
  const up = mine.has ? (mine.has.k === 'plate' && !mine.has.foods.length ? 7 : 12) : 0;
  drawYou(c, Math.round(at.x * TILE) + 2, Math.round(at.y * TILE) + 1 - up, p.colorOf(me));

  if (s.end) return;
  const i = facing(s, me);
  if (i >= 0) corners(c, k.stations[i]!.tiles, p.colorOf(me));
}

function drawThing(c: Paint, t: Thing, x: number, y: number): void {
  if (t.k === 'food') drawFood(c, t.food, x - 5, y - 6);
  else drawPlate(c, x, y, t.foods, t.dirty);
}

/** How far along some work is. */
function bar(c: Paint, x: number, y: number, part: number): void {
  px(c, x + 1, y, 14, 4, g(1));
  px(c, x + 2, y + 1, Math.round(12 * Math.min(1, part)), 2, g(9));
}

/** A fire, its pan, and a ring round it that fills as it cooks. */
function drawFire(c: Paint, s: BreakfastState, i: number, calm: boolean): void {
  const { x, y } = panAt(s, i);
  const look = panLook(s, i);
  drawPan(c, x, y, calm ? 0 : Math.floor(s.time / 0.14) % 2);
  const on = s.on[i];
  if (on?.k !== 'food') return;
  drawFood(c, on.food, x - 5, y - 9);
  const part = look === 'cooking' ? s.work[i]! / BB.cookSec : 1;
  const dots = 32;
  // Done, it's all lit; as it smokes it goes dark again, a dot at a time.
  const gone =
    look === 'smoking' ? (s.work[i]! - BB.cookSec - BB.smokeSec) / (BB.burnSec - BB.smokeSec) : 0;
  for (let n = 0; n < dots; n++) {
    const a = (n / dots) * Math.PI * 2 - Math.PI / 2;
    const lit = look !== 'burnt' && n < dots * part && n >= dots * gone;
    px(c, x + Math.cos(a) * 18 - 1, y + Math.sin(a) * 14 - 1, 2, 2, lit ? g(9) : g(2));
  }
  if (look === 'smoking' || look === 'burnt')
    for (let n = 0; n < 3; n++) {
      const age = calm ? n / 3 : (s.time * 0.7 + n / 3) % 1;
      const r = 2 + Math.round(age * 3);
      const f = look === 'burnt' ? g(2) : g(3);
      blob(c, x - 3 + n * 4, Math.round(y - 13 - age * 18), r, r, { o: f, f });
    }
}

/** A bear at its table: its order, how patient it still is, and how it left. */
function drawTable(c: Paint, s: BreakfastState, i: number, calm: boolean): void {
  const t = s.tables[i]!;
  const seat = kitchenOf(s).seats[i]!;
  const [x, y] = [seat.x * TILE, seat.y * TILE];
  const fur = 3 + (i % 2);
  if (!t.bear) {
    const age = t.gone ? s.time - t.gone.at : 9;
    if (t.gone?.fed && age < BB.fedSec) {
      drawBear(c, x, y - (calm ? 0 : Math.floor(age / 0.16) % 2 ? 1 : 0), fur, 'happy');
      drawPlate(c, x + 8, y + 21, DISHES[t.gone.dish].foods);
    } else if (t.gone && !t.gone.fed && age < 1) {
      // It stomps off, up into the trees.
      const far = calm ? 0 : Math.round(age * 14);
      drawBear(c, x + (calm ? 0 : Math.floor(age / 0.12) % 2 ? 1 : -1), y - far, fur, 'grumpy');
    }
    return;
  }
  const grumpy = isGrumpy(t.bear);
  const since = s.time - t.bear.since;
  const shake =
    grumpy && !calm && !s.end && s.time % 1.2 < 0.24 ? (Math.floor(s.time / 0.06) % 2 ? 1 : -1) : 0;
  // It comes up from behind the table as it sits down.
  const rise = calm ? 0 : Math.max(0, Math.round((1 - since / 0.25) * 6));
  drawBear(c, x + shake, y + rise, fur, grumpy ? 'grumpy' : 'waiting');
  const b = bubbleOf(s, i);
  px(c, b.x, b.y, b.w, 16, g(1));
  px(c, b.x + 1, b.y + 1, b.w - 2, 14, g(9));
  px(c, b.x + 3, b.y + 16, 3, 2, g(1));
  px(c, b.x + 4, b.y + 15, 1, 2, g(9));
  DISHES[t.bear.dish].foods.forEach((f, n) => drawFood(c, f, b.x + 4 + n * 12, b.y + 3));
  px(c, b.x, b.y - 5, b.w, 4, g(1));
  const w = Math.max(1, Math.round((b.w - 2) * (t.bear.left / t.bear.of)));
  px(c, b.x + 1, b.y - 4, w, 2, grumpy ? RED : g(8));
}

/** Marks round what this player's hiker would pick up, put down on or work at. */
function corners(c: Paint, tiles: readonly Spot[], color: string): void {
  const [x0, y0] = [Math.min(...tiles.map((t) => t.x)), Math.min(...tiles.map((t) => t.y))];
  const [x1, y1] = [Math.max(...tiles.map((t) => t.x)), Math.max(...tiles.map((t) => t.y))];
  const [l, t] = [x0 * TILE - 1, y0 * TILE - 1];
  const [r, b] = [(x1 + 1) * TILE, (y1 + 1) * TILE];
  for (const cx of [l, r])
    for (const cy of [t, b]) {
      px(c, cx === l ? cx : cx - 3, cy, 4, 1, color);
      px(c, cx, cy === t ? cy : cy - 3, 1, 4, color);
    }
}
