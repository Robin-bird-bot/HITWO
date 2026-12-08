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
import type { GameState } from '../../engine';
import { passColorHex, type PassColor } from '../../store/passes';
import { equippedKey, type Styled } from './equip';

/** A flag's cloth in colors: 8 rows of 12, top row first. */
export type Cloth = readonly (readonly string[])[];

/** The colors filled in when a flag is drawn: the party's (the leader's) and the pass's. */
export interface FlagColors {
  party: string;
  pass: string;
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

/** A design's cloth, with the party's and the pass's colors filled in. */
export function clothOf(id: FlagId, colors: FlagColors): Cloth {
  const def = FLAG_BY_ID[id] ?? FLAG_BY_ID[DEFAULT_FLAG];
  return def.px.map((row) =>
    [...row].map((ch) =>
      ch === PARTY_LETTER
        ? colors.party
        : ch === PASS_LETTER
          ? colors.pass
          : (FLAG_PALETTE[ch] ?? colors.party),
    ),
  );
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

/** A pass's colors for its flag: the leader's color and the pass's own. */
export const flagColors = (
  pass: { color: PassColor } | null | undefined,
  leader: string,
): FlagColors => ({ party: leader, pass: pass ? passColorHex(pass.color) : leader });

/** The flags on this section's map: where they stand and their cloth, or none. */
export function mapFlags(
  state: Pick<GameState, 'score' | 'sectionIndex'>,
  pass: (Styled & { color: PassColor }) | null | undefined,
  leader: string,
): { tiles: string[]; cloth: Cloth } | undefined {
  if (!plantsFlags(pass)) return undefined;
  const tiles = beatenTiles(state.score?.beatenSeen, state.sectionIndex);
  return { tiles, cloth: clothOf(equippedFlag(pass), flagColors(pass, leader)) };
}
