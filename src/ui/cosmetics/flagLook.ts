/**
 * Flags as they fly (55-medium-fixes-caps-and-the-shop.md, section 18): a
 * design's cloth in colors, its wave, which flag a pass has on, and the
 * tiles that get one on the map.
 *
 * - **The summit:** the leader plants the equipped flag; Party Color is
 *   today's look at the new size.
 * - **The map:** with the switch on and a flag other than Party Color
 *   equipped (a bought one), a flag stands on every tile of this section
 *   where a challenge was beaten (the score's `beatenSeen`).
 * - **Moving flags** (56-custom-black-diamond-and-shop.md, sections 19.5 and
 *   20): Fiery, Tie Dye and Icy, and Party Color in an animated player color,
 *   move pixel by pixel (`clothAt`, drawn by `MovingFlag` and the summit's
 *   canvas); `clothOf` is their still look.
 */
import {
  DEFAULT_FLAG,
  FLAG_BY_ID,
  FLAG_PALETTE,
  isFlagId,
  PARTY_LETTER,
  PASS_LETTER,
  type FlagId,
} from '../../content/flags';
import { playerColor, type PlayerColorId } from '../../content/playerColors';
import type { GameState } from '../../engine';
import { passColorHex, type PassColor } from '../../store/passes';
import { equippedKey, type Styled } from './equip';
import { FLAG_ANIM, partyPixel, shinePixel } from './flagMotion';

/** A flag's cloth in colors: 8 rows of 12, top row first. */
export type Cloth = readonly (readonly string[])[];

/** The colors filled in when a flag is drawn: the party's (the leader's) and the pass's. */
export interface FlagColors {
  party: string;
  pass: string;
  /** The leader's player color (56, section 19.5): an animated one moves on Party Color. */
  partyId?: PlayerColorId | undefined;
}

/** A flag as it flies: its still cloth, and (a moving flag) its cloth at `t` seconds. */
export interface FlagLook {
  cloth: Cloth;
  at?: ((t: number) => Cloth) | undefined;
}

/**
 * A flag on a beaten tile (18.2): its pole's foot from the tile's center
 * (world pixels, at the tile's scale), at the tile's left side so the cloth
 * flies over the hex's top corner, clear of its icons; and the pole's height
 * in art pixels (68 px at 4 px each).
 */
export const MAP_FLAG = { foot: { dx: -52, dy: -8 }, pole: 17 } as const;

/** The wave's frames: each column bobs by a pixel, as today's flag did. */
export const WAVE_FRAMES = 3;
/** Frames a second. */
export const WAVE_FPS = 7;

/** How far column `x` is moved up or down (art pixels) in a frame of the wave. */
export const flagWave = (x: number, frame: number): number =>
  Math.round(Math.sin(x * 0.9 - frame * 2) * 0.8);

/** The cloth at `t`, or its still look (`t` null): each pixel from its letter. */
function paint(id: FlagId, colors: FlagColors, t: number | null): Cloth {
  const def = FLAG_BY_ID[id] ?? FLAG_BY_ID[DEFAULT_FLAG];
  const party = colors.partyId ? playerColor(colors.partyId) : undefined;
  const moving = party?.look ? party : undefined;
  return def.px.map((row, y) =>
    [...row].map((ch, x) => {
      if (ch === PARTY_LETTER) {
        if (!moving) return colors.party;
        if (t !== null && moving.shine) {
          const shine = shinePixel(x, y, t);
          if (shine) return shine;
        }
        return partyPixel(moving, x, y, t ?? 0, t === null);
      }
      if (ch === PASS_LETTER) return colors.pass;
      if (def.anim && t !== null) return FLAG_ANIM[def.anim](x, y, t, ch);
      return FLAG_PALETTE[ch] ?? colors.party;
    }),
  );
}

/** A design's cloth, with the party's and the pass's colors filled in: its still look. */
export function clothOf(id: FlagId, colors: FlagColors): Cloth {
  return paint(id, colors, null);
}

/**
 * Does this flag move (56, sections 19.5 and 20)? Fiery, Tie Dye and Icy do,
 * and a design with the party's color does in an animated player color.
 */
export function flagMoves(id: FlagId, colors: FlagColors): boolean {
  const def = FLAG_BY_ID[id] ?? FLAG_BY_ID[DEFAULT_FLAG];
  if (def.anim) return true;
  const party = colors.partyId ? playerColor(colors.partyId) : undefined;
  return !!party?.look && def.px.some((row) => row.includes(PARTY_LETTER));
}

/** A moving flag's cloth at `t` seconds (a still flag: its one look). */
export function clothAt(id: FlagId, colors: FlagColors, t: number): Cloth {
  return paint(id, colors, t);
}

/** A flag's look: still, and how it moves if it does. */
export function flagLookOf(id: FlagId, colors: FlagColors): FlagLook {
  return {
    cloth: clothOf(id, colors),
    ...(flagMoves(id, colors) ? { at: (t: number) => clothAt(id, colors, t) } : {}),
  };
}

/** What a canvas needs to draw a cloth. */
export interface PixelPen {
  fillStyle: string | CanvasGradient | CanvasPattern;
  fillRect(x: number, y: number, w: number, h: number): void;
}

/** Draws a cloth at (x, y), one art pixel a cell, in a frame of its wave. */
export function drawCloth(pen: PixelPen, cloth: Cloth, x: number, y: number, frame: number): void {
  cloth.forEach((row, yy) =>
    row.forEach((color, xx) => {
      pen.fillStyle = color;
      pen.fillRect(x + xx, y + yy + flagWave(xx, frame), 1, 1);
    }),
  );
}

/** The flag a pass has on: a bought one, or Party Color. */
export function equippedFlag(pass: Styled | null | undefined): FlagId {
  const key = equippedKey(pass, 'flag');
  return key && isFlagId(key) ? key : DEFAULT_FLAG;
}

/** The switch can be used: a flag other than Party Color is on. */
export const canPlantFlags = (pass: Styled | null | undefined): boolean =>
  equippedFlag(pass) !== DEFAULT_FLAG;

/** Flags go on beaten tiles: the switch is on and a bought flag is on (18.2). */
export const plantsFlags = (pass: Styled | null | undefined): boolean =>
  !!pass && pass.style.plantFlags && canPlantFlags(pass);

/** The tiles of this section where a challenge was beaten, in the order they were. */
export function beatenTiles(
  beatenSeen: readonly string[] | undefined,
  sectionIndex: number,
): string[] {
  const prefix = `${sectionIndex}:`;
  return (beatenSeen ?? [])
    .filter((key) => key.startsWith(prefix))
    .map((key) => key.slice(prefix.length))
    .filter((tileId) => !tileId.startsWith('?:'));
}

/** A pass's colors for its flag: the leader's color (and player color) and the pass's own. */
export const flagColors = (
  pass: { color: PassColor } | null | undefined,
  leader: string,
  leaderId?: PlayerColorId,
): FlagColors => ({
  party: leader,
  pass: pass ? passColorHex(pass.color) : leader,
  ...(leaderId ? { partyId: leaderId } : {}),
});

/** The flags on this section's map: where they stand and their look, or none. */
export function mapFlags(
  state: Pick<GameState, 'score' | 'sectionIndex'>,
  pass: (Styled & { color: PassColor }) | null | undefined,
  leader: string,
  leaderId?: PlayerColorId,
): ({ tiles: string[] } & FlagLook) | undefined {
  if (!plantsFlags(pass)) return undefined;
  const tiles = beatenTiles(state.score?.beatenSeen, state.sectionIndex);
  return { tiles, ...flagLookOf(equippedFlag(pass), flagColors(pass, leader, leaderId)) };
}
