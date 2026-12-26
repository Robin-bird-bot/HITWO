/**
 * Where everything is on TLC Needed's open TrailMate, in scene units
 * (320 × 240), and what a pointer is on. Pure.
 */
import { WORDS, type Part } from '../../../minigames/tlcNeeded/parts';
import { DIAL } from '../../../minigames/tlcNeeded/parts';
import type { TlcAct, TlcState } from '../../../minigames/tlcNeeded/logic';
import { BALANCE } from '../../../config/balance';
import type { Tier } from '../../../minigames/types';

const TURN = BALANCE.minigames.tlcNeeded.turnDeg;

export interface At {
  x: number;
  y: number;
}
export interface Rect extends At {
  w: number;
  h: number;
}

export const BODY = { y: 22, w: 284, h: 200 } as const;
/** Tier V has the crank on its right side. */
export const bodyX = (tier: Tier): number => (tier >= 5 ? 5 : 18);
export const BAY = { w: 88, h: 86, gap: 4 } as const;
/** A bay's top left. */
export const bayAt = (tier: Tier, bay: number): At => ({
  x: bodyX(tier) + 6 + (bay % 3) * (BAY.w + BAY.gap),
  y: 43 + Math.floor(bay / 3) * (BAY.h + BAY.gap),
});
/** The part of the TrailMate the bays are in: its home screen, or its snow. */
export const screenOf = (tier: Tier): Rect => ({ x: bodyX(tier) + 6, y: 43, w: 272, h: 176 });

/** The crank: its axle, how long its arm is, and all of it that can be held. */
export const CRANK = {
  x: 302,
  y: 132,
  arm: 11,
  meter: { x: 297, y: 46, w: 12, h: 54 },
  hold: { x: 288, y: 104, w: 32, h: 58 },
} as const;

// ── In a bay (from its top left) ───────────────────────────────────────────

/** The middle of a wire, from the top. */
export const wireY = (n: number, i: number): number => {
  const gap = Math.min(16, 60 / (n - 1));
  return Math.round(44 + (i - (n - 1) / 2) * gap);
};
export const keyBox = (i: number): Rect => ({
  x: 10 + (i % 2) * 33,
  y: 12 + Math.floor(i / 2) * 34,
  w: 30,
  h: 30,
});
export const cellBox = (n: number, i: number): Rect => ({
  x: Math.round(44 - (n * 18 - 3) / 2) + i * 18,
  y: 14,
  w: 15,
  h: 44,
});
export const BEZEL = { x: 33, y: 37, r: 26 } as const;
export const KNOB = { x: 27, y: 51, r: 11 } as const;
export const LAMP = { x: 27, y: 34, r: 14 } as const;
export const LESS: Rect = { x: 54, y: 46, w: 26, h: 15 };
export const MORE: Rect = { x: 54, y: 13, w: 26, h: 15 };
/** CHECK, SET, TUNE and SEND. */
export const BUTTON: Rect = { x: 45, y: 67, w: 37, h: 14 };
/** The number beside it. */
export const READOUT: Rect = { x: 6, y: 67, w: 36, h: 14 };

/** The dial's angle at a step (degrees from the top, clockwise). */
export const DIAL_SWEEP = 270;
export const dialAngle = (step: number): number =>
  -DIAL_SWEEP / 2 + (step * DIAL_SWEEP) / (DIAL.steps - 1);

// ── What a pointer is on ───────────────────────────────────────────────────

export type Spot =
  | { k: 'wire'; bay: number; i: number }
  | { k: 'key'; bay: number; i: number }
  | { k: 'cell'; bay: number; i: number }
  /** The bezel or the dial. */
  | { k: 'round'; bay: number }
  | { k: 'less' | 'more'; bay: number }
  | { k: 'button'; bay: number }
  | { k: 'crank' };

export const sameSpot = (a: Spot | null, b: Spot | null): boolean =>
  JSON.stringify(a) === JSON.stringify(b);

const inside = (p: At, r: Rect, by = 0) =>
  p.x >= r.x - by && p.x < r.x + r.w + by && p.y >= r.y - by && p.y < r.y + r.h + by;
const near = (p: At, c: At, r: number) => Math.hypot(p.x - c.x, p.y - c.y) <= r;

function inBay(part: Part, bay: number, p: At): Spot | null {
  if (part.fixed) return null;
  if (part.id === 'wires') {
    const n = part.wires.length;
    const left = part.wires.map((_, i) => i).filter((i) => !part.cut.includes(i));
    const best = left.reduce<number | null>(
      (a, i) => (a === null || Math.abs(wireY(n, i) - p.y) < Math.abs(wireY(n, a) - p.y) ? i : a),
      null,
    );
    // Half the gap to the next one, so a press between two never picks one that's far off.
    const reach = Math.min(8, 30 / (n - 1)) + 1;
    return best !== null && Math.abs(wireY(n, best) - p.y) <= reach
      ? { k: 'wire', bay, i: best }
      : null;
  }
  if (part.id === 'keys') {
    const i = part.signs.findIndex((_, k) => inside(p, keyBox(k), 1.5));
    return i < 0 || part.pressed.includes(i) ? null : { k: 'key', bay, i };
  }
  if (inside(p, BUTTON, 2)) return { k: 'button', bay };
  if (part.id === 'power') {
    const i = part.cells.findIndex((_, k) => inside(p, cellBox(part.cells.length, k), 1.5));
    return i < 0 ? null : { k: 'cell', bay, i };
  }
  if (part.id === 'north') return near(p, BEZEL, BEZEL.r + 3) ? { k: 'round', bay } : null;
  if (part.id === 'dial') return near(p, KNOB, KNOB.r + 7) ? { k: 'round', bay } : null;
  if (inside(p, LESS, 2)) return { k: 'less', bay };
  return inside(p, MORE, 2) ? { k: 'more', bay } : null;
}

/** What's at a point of the scene, in these bays. */
export function spotAt(s: TlcState, bays: readonly number[], p: At): Spot | null {
  if (s.crank && inside(p, CRANK.hold)) return { k: 'crank' };
  for (const bay of bays) {
    const b = bayAt(s.tier, bay);
    if (!inside(p, { ...b, w: BAY.w, h: BAY.h })) continue;
    const part = s.bays[bay];
    return part ? inBay(part, bay, { x: p.x - b.x, y: p.y - b.y }) : null;
  }
  return null;
}

/** Where the bezel or the dial goes with the pointer here. */
export function turnTo(s: TlcState, bay: number, p: At): number | null {
  const part = s.bays[bay];
  const b = bayAt(s.tier, bay);
  const c = part?.id === 'north' ? BEZEL : part?.id === 'dial' ? KNOB : null;
  if (!c) return null;
  const [dx, dy] = [p.x - b.x - c.x, p.y - b.y - c.y];
  // In the very middle it points nowhere.
  if (Math.hypot(dx, dy) < 3) return null;
  // Degrees from the top, clockwise: −180 to 180.
  const deg = (Math.atan2(dx, -dy) * 180) / Math.PI;
  if (part!.id === 'north') return (((Math.round(deg / TURN) * TURN) % 360) + 360) % 360;
  // Past either end it stays at the end it was nearer to, so it never jumps across.
  if (Math.abs(deg) > DIAL_SWEEP / 2)
    return (part as { at: number }).at * 2 < DIAL.steps ? 0 : DIAL.steps - 1;
  return Math.round(((deg + DIAL_SWEEP / 2) / DIAL_SWEEP) * (DIAL.steps - 1));
}

/** One step of the bezel, the dial or the light's number, or null at its end. */
export function nudge(s: TlcState, bay: number, by: -1 | 1): number | null {
  const part = s.bays[bay];
  if (!part || part.fixed) return null;
  if (part.id === 'north') return (part.at + by * TURN + 360) % 360;
  if (part.id !== 'dial' && part.id !== 'light') return null;
  const to = part.at + by;
  // The numbers go round: after 16 comes 1.
  if (part.id === 'light') return to < 1 ? WORDS.length : to > WORDS.length ? 1 : to;
  return to < 0 || to >= DIAL.steps ? null : to;
}

/** What letting go on a spot does. (The round ones are turned as they're dragged.) */
export function actOf(s: TlcState, spot: Spot): TlcAct | null {
  switch (spot.k) {
    case 'wire':
      return { k: 'cut', bay: spot.bay, wire: spot.i };
    case 'key':
      return { k: 'press', bay: spot.bay, key: spot.i };
    case 'cell':
      return { k: 'flip', bay: spot.bay, cell: spot.i };
    case 'button':
      return { k: 'check', bay: spot.bay };
    case 'less':
    case 'more': {
      const to = nudge(s, spot.bay, spot.k === 'less' ? -1 : 1);
      return to === null ? null : { k: 'turn', bay: spot.bay, to };
    }
    default:
      return null;
  }
}
