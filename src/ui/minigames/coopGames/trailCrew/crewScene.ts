/** Trail Crew's picture each frame (89-co-op-games.md, section 5): the whole arena on one screen, the same for everyone. */
import { BALANCE } from '../../../../config/balance';
import {
  blockAt,
  isBrush,
  isClear,
  toolsFor,
  type Block,
  type CrewState,
} from '../../../../minigames/coopGames/trailCrew/logic';
import { placeNow, STEP, toward, type Spot } from '../../../../minigames/coopGames/walk';
import { g } from '../../../../minigames/greens';
import { drawHiker, drawYou } from '../hikerArt';
import { px, type Paint } from '../pixelCanvas';
import { drawBlock, drawGate, drawStump, drawTool, TILE } from './crewArt';

const TC = BALANCE.coopGames.trailCrew;

/** The whole screen. The HUD covers the brush along the top, and the names the brush along the bottom. */
export const VIEW = { w: 320, h: 240 };
/** The middle of what’s between them, low enough that nothing on the top row is hidden. */
const MIDDLE = 128;

/** Where the arena's top left is on the scene. */
export const cornerOf = (s: Pick<CrewState, 'w' | 'h'>): Spot => ({
  x: Math.round((VIEW.w - s.w * TILE) / 2),
  y: Math.round(MIDDLE - (s.h * TILE) / 2),
});
/** A tile's top left on the scene. */
export const tileOn = (s: Pick<CrewState, 'w' | 'h'>, p: Spot): Spot => {
  const o = cornerOf(s);
  return { x: o.x + p.x * TILE, y: o.y + p.y * TILE };
};

/** The block this hiker faces, standing still (-1: none). */
export function facedBlock(s: CrewState, place: number): number {
  const h = s.hikers[place]!;
  return h.t < 1 ? -1 : blockAt(s, toward(h, h.face));
}

export interface CrewPicture {
  game: CrewState;
  me: number;
  colorOf(place: number): string;
  trail: Paint;
  calm: boolean;
  /** Out of time: what's left is marked. */
  answer: boolean;
}

export function drawCrewScene(c: Paint, p: CrewPicture): void {
  const { game: s, me } = p;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.imageSmoothingEnabled = false;
  c.drawImage(p.trail.canvas, 0, 0);
  const o = cornerOf(s);
  c.translate(o.x, o.y);

  s.blocks.forEach((b, i) => {
    if (b.layers[0] === 'critter' && !(b.x === b.home.x && b.y === b.home.y)) drawHome(c, s, b);
    if (b.layers.length) return;
    if (b.owner !== null)
      drawGate(c, p.colorOf(b.owner), true, sides(s, b), b.x * TILE, b.y * TILE);
    if (!p.calm) drawPuff(c, b, s.time - b.at, i);
  });
  for (const t of s.stumps) drawStump(c, t.tool, t.x * TILE, t.y * TILE);
  s.blocks.forEach((b, i) => {
    if (!b.layers.length) return;
    const at = placeNow(b);
    // A hit shakes it; a critter hops as it runs.
    const age = s.time - b.at;
    const shake = !p.calm && age < 0.16 && b.t >= 1 ? (Math.floor(age / 0.04) % 2 ? 1 : -1) : 0;
    const hop = b.runs !== null && !p.calm ? Math.floor(s.time / 0.06) % 2 : 0;
    const color = b.owner === null ? g(4) : p.colorOf(b.owner);
    const [x, y] = [Math.round(at.x * TILE) + shake, Math.round(at.y * TILE) - hop];
    drawBlock(c, b, i, sides(s, b), color, x, y);
  });

  const order = [...s.hikers.keys()].sort((a, b) => Number(a === me) - Number(b === me));
  for (const i of order) {
    const h = s.hikers[i]!;
    const at = placeNow(h);
    const [x, y] = [Math.round(at.x * TILE) + 2, Math.round(at.y * TILE) + 2];
    drawHiker(c, x, y, p.colorOf(i));
    // The tool swings toward what they face.
    const age = s.time - h.swung;
    const swing = age < 0.2 && !p.calm ? (age < 0.1 ? 5 : 3) : 0;
    const [dx, dy] = STEP[h.face]!;
    drawTool(c, h.tool, x + 7 + dx * swing, y - 6 + (swing ? 4 : 0) + dy * swing);
  }
  const mine = s.hikers[me]!;
  const at = placeNow(mine);
  drawYou(c, Math.round(at.x * TILE) + 2, Math.round(at.y * TILE) + 1, p.colorOf(me));

  if (p.answer) {
    c.strokeStyle = g(9);
    c.lineWidth = 2;
    for (const b of s.blocks)
      if (!isClear(b)) c.strokeRect(b.x * TILE - 1, b.y * TILE - 1, TILE + 2, TILE + 2);
    return;
  }
  const faced = facedBlock(s, me);
  if (faced < 0) return;
  const b = s.blocks[faced]!;
  corners(c, b.x * TILE, b.y * TILE, p.colorOf(me));
  const needs = toolsFor(b);
  // What it takes, when it's not what they hold (or it takes two).
  if (needs.length && (needs[0] !== mine.tool || needs.length > 1)) {
    const w = needs.length * 14 + 2;
    const x = Math.max(0, Math.min(s.w * TILE - w, b.x * TILE + 8 - w / 2));
    const y = mine.face === 2 ? b.y * TILE + 18 : b.y * TILE - 18;
    px(c, x, y, w, 16, g(1));
    px(c, x + 1, y + 1, w - 2, 14, g(7));
    needs.forEach((tool, k) => drawTool(c, tool, x + 2 + k * 14, y + 2));
  }
}

/** Is it in a way with brush to its left and right? A log or a gate there lies across it. */
const sides = (s: CrewState, b: Block): boolean =>
  isBrush(s, b.home.x - 1, b.home.y) && isBrush(s, b.home.x + 1, b.home.y);

/** Marks round what this player's hiker faces. */
function corners(c: Paint, x: number, y: number, color: string): void {
  for (const [cx, dx] of [
    [x - 1, 1],
    [x + TILE, -1],
  ] as const)
    for (const [cy, dy] of [
      [y - 1, 1],
      [y + TILE, -1],
    ] as const) {
      px(c, dx > 0 ? cx : cx - 3, cy, 4, 1, color);
      px(c, cx, dy > 0 ? cy : cy - 3, 1, 4, color);
    }
}

/** A critter's empty spot: its prints, and at Tier V how long till it's back. */
function drawHome(c: Paint, s: CrewState, b: Block): void {
  const [x, y] = [b.home.x * TILE, b.home.y * TILE];
  for (const [dx, dy] of [
    [4, 9],
    [9, 6],
  ] as const) {
    px(c, x + dx, y + dy, 3, 2, g(5));
    px(c, x + dx - 1, y + dy - 2, 1, 1, g(5));
    px(c, x + dx + 1, y + dy - 2, 1, 1, g(5));
    px(c, x + dx + 3, y + dy - 2, 1, 1, g(5));
  }
  const back = TC.tiers[s.tier].critterBackSec;
  if (!back || b.off === null) return;
  const left = Math.max(0, 1 - (s.time - b.off) / back);
  px(c, x + 1, y + 13, 14, 3, g(1));
  px(c, x + 2, y + 14, Math.round(12 * left), 1, g(9));
}

/** Chips and leaves as something's cleared. */
function drawPuff(c: Paint, b: Block, age: number, n: number): void {
  if (age < 0 || age > 0.36) return;
  const [x, y] = [b.x * TILE + 8, b.y * TILE + 8];
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * Math.PI * 2 + n;
    const far = 4 + (age / 0.36) * (8 + (k % 3) * 3);
    const size = age < 0.2 ? 2 : 1;
    px(c, x + Math.cos(a) * far, y + Math.sin(a) * far * 0.8, size, size, g(k % 2 ? 4 : 9));
  }
}
