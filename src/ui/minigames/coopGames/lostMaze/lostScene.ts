/**
 * Lost in the Maze's picture each frame (89-co-op-games.md, section 7.1):
 * the whole garden on one screen, turned this player's own way
 * (97-co-op-changes.md, section 9), under their own fog. It's clear round
 * them, thinner where they've walked, and everyone else shows only in their
 * own clear circle, or by a holler's rings. What's lost glows through it.
 */
import { BALANCE } from '../../../../config/balance';
import { outThere, sees, type LostState } from '../../../../minigames/coopGames/lostMaze/logic';
import { turnSpot, type Turn } from '../../../../minigames/coopGames/lostMaze/turns';
import { placeNow, type Spot } from '../../../../minigames/coopGames/walk';
import { g } from '../../../../minigames/greens';
import { mixHex } from '../../../../minigames/hikerColor';
import { drawHiker, drawYou } from '../hikerArt';
import { layer, px, type Paint } from '../pixelCanvas';
import {
  drawFind,
  drawFountain,
  drawGardener,
  drawLantern,
  drawSpray,
  gardenLayer,
} from './lostArt';

const LM = BALANCE.coopGames.lostMaze;

export const VIEW = { w: 320, h: 240 };
/** The middle of what's between the bar and the names. */
const MIDDLE = 124;

/** A tile's size: the whole garden fits. */
export const tileSize = (s: Pick<LostState, 'map'>): number =>
  Math.min(14, Math.floor(210 / s.map.h));
/** Where the garden's top left is. */
export function cornerOf(s: Pick<LostState, 'map'>): Spot {
  const T = tileSize(s);
  return {
    x: Math.round((VIEW.w - s.map.w * T) / 2),
    y: Math.round(MIDDLE - (s.map.h * T) / 2),
  };
}
/** The middle of a spot in the maze (in tiles) on a screen turned this way. */
export function onScene(s: Pick<LostState, 'map'>, spot: Spot, turn: Turn): Spot {
  const T = tileSize(s);
  const o = cornerOf(s);
  const p = turnSpot(s.map, spot, turn);
  return { x: Math.round(o.x + (p.x + 0.5) * T), y: Math.round(o.y + (p.y + 0.5) * T) };
}

/** Where the end's sign goes down the scene: over the fountain, or wherever it covers nobody. */
export function signAt(s: LostState, turn: Turn): number {
  const at = s.walkers.map((w) => onScene(s, placeNow(w), turn));
  const free = (y: number) =>
    at.every((p) => Math.abs(p.x - VIEW.w / 2) > 60 || p.y < y - 8 || p.y > y + 46);
  return [108, 34, 178].find(free) ?? 70;
}

export interface LostLayers {
  of: object;
  garden: Paint;
  fog: Paint;
  /** A clear circle, soft at its edge. */
  clear: Paint;
}
export function layersOf(s: LostState, turn: Turn): LostLayers {
  const T = tileSize(s);
  const t = LM.tiers[s.tier];
  const r = Math.round(t.sees * T);
  const clear = layer(2 * r + 1, 2 * r + 1);
  for (let y = -r; y <= r; y++)
    for (let x = -r; x <= r; x++) {
      const d = Math.sqrt(x * x + y * y);
      if (d > r) continue;
      // In steps, like the rest of the screen.
      const a = d < r * 0.74 ? 1 : Math.round((1 - (d - r * 0.74) / (r * 0.26)) * 4) / 4;
      px(clear, x + r, y + r, 1, 1, `rgba(0, 0, 0, ${a})`);
    }
  return {
    of: s.map,
    garden: gardenLayer(s.map, turn, VIEW, cornerOf(s), T, !!t.alike),
    fog: layer(VIEW.w, VIEW.h),
    clear,
  };
}

/** How dark it is (0 to 1): it starts once a third of the time is gone. */
export const duskOf = (s: LostState): number =>
  s.end?.won ? 0 : Math.max(0, Math.min(1, (1 - s.left / s.total - 0.3) / 0.7));

export interface LostPicture {
  game: LostState;
  me: number;
  colorOf(place: number): string;
  layers: LostLayers;
  calm: boolean;
}

export function drawLostScene(c: Paint, p: LostPicture): void {
  const { game: s, me, layers } = p;
  const t = LM.tiers[s.tier];
  const T = tileSize(s);
  const o = cornerOf(s);
  const dusk = duskOf(s);
  const turn = s.turns[me]!;
  const to = (spot: Spot) => onScene(s, spot, turn);
  const mine = to(placeNow(s.walkers[me]!));
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.imageSmoothingEnabled = false;
  c.drawImage(layers.garden.canvas, 0, 0);

  const draw = (i: number) => {
    const at = to(placeNow(s.walkers[i]!));
    drawHiker(c, at.x - 6, at.y - 8, p.colorOf(i));
    return at;
  };
  s.walkers.forEach((w, i) => {
    if (i !== me && (s.end || sees(s, me, placeNow(w), t.sees + 0.4))) draw(i);
  });
  const g1 = s.gardener && placeNow(s.gardener);
  const gAt = g1 && to(g1);
  if (gAt && (s.end || sees(s, me, g1, t.sees + 0.4))) drawGardener(c, gAt.x, gAt.y);

  if (!s.end) {
    const f = layers.fog;
    f.globalCompositeOperation = 'source-over';
    f.clearRect(0, 0, VIEW.w, VIEW.h);
    // Pale while it's light, and dark green by the end.
    const col = mixHex(mixHex(g(8), g(9), 0.5), g(3), Math.round(dusk * 12) / 14);
    f.globalAlpha = t.fog;
    px(f, 0, 0, VIEW.w, VIEW.h, col);
    f.globalCompositeOperation = 'destination-out';
    f.globalAlpha = 0.5;
    const { walked } = s.walkers[me]!;
    for (let y = 0; y < s.map.h; y++)
      for (let x = 0; x < s.map.w; x++)
        if (walked[y * s.map.w + x] === '1') {
          const at = turnSpot(s.map, { x, y }, turn);
          px(f, o.x + at.x * T, o.y + at.y * T, T, T, '#000000');
        }
    f.globalAlpha = 1;
    const r = layers.clear.canvas.width >> 1;
    f.drawImage(layers.clear.canvas, mine.x - r, mine.y - r);
    c.drawImage(f.canvas, 0, 0);
    // His lantern shows through the fog before he does.
    if (gAt && !sees(s, me, g1, t.sees) && sees(s, me, g1, LM.gardener.glow)) {
      drawLantern(c, gAt.x, gAt.y, p.calm || Math.floor(s.time * 4) % 2 === 0);
    }
  } else if (!s.end.won) px(c, 0, 0, VIEW.w, VIEW.h, 'rgba(17, 26, 16, 0.25)');

  // The fountain shows through any fog: everyone can steer by it.
  const f0 = to(s.map.fountain);
  if (!s.end && !sees(s, me, s.map.fountain, t.sees + 0.8)) {
    c.globalAlpha = 0.45;
    drawFountain(c, f0.x, f0.y, T);
    c.globalAlpha = 1;
  }
  drawSpray(c, f0.x, f0.y, s.time, p.calm);

  // What's still to find glows through the fog, on every screen.
  if (!s.end?.won)
    for (const f of s.finds) {
      if (!outThere(s, f)) continue;
      const at = to(f);
      drawFind(c, f.kind, at.x, at.y, f.of === null ? null : p.colorOf(f.of), s.time, p.calm);
    }

  // Hollers: rings from where each came, on everyone else's screen.
  s.walkers.forEach((w, i) => {
    const age = w.holler ? s.time - w.holler.at : Infinity;
    if (i !== me && !s.end && age < t.rings) rings(c, to(w.holler!), age, i);
  });
  const at = draw(me);
  drawYou(c, at.x - 6, at.y - 9, p.colorOf(me));

  function rings(on: Paint, from: Spot, age: number, place: number): void {
    const k = age / t.rings;
    on.globalAlpha = 1 - Math.floor(k * 6) / 7;
    const grow = p.calm ? 6 : k * 16;
    for (let ring = 0; ring < 3; ring++) {
      const rr = 8 + ring * 8 + grow;
      const n = Math.max(24, Math.round(rr * 2.6));
      for (let a = 0; a < n; a++) {
        if (a % 4 === 3) continue;
        const turn = (a / n) * Math.PI * 2;
        px(on, from.x + Math.cos(turn) * rr, from.y + Math.sin(turn) * rr, 2, 2, p.colorOf(place));
      }
    }
    on.globalAlpha = 1;
  }
}
