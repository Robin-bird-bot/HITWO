/** The station's cells on the 320 × 240 scene, and back (47-opportunities-and-new-challenges.md, section 6.6). */
import { BALANCE } from '../../../config/balance';

const ST = BALANCE.minigames.station;

/** A position in cell units to scene units. */
export const sx = (x: number) => ST.left + x * ST.cell;
export const sy = (y: number) => ST.top + y * ST.cell;

/** A scene point to a position in cell units. */
export const toCell = (p: { x: number; y: number }) => ({
  x: (p.x - ST.left) / ST.cell,
  y: (p.y - ST.top) / ST.cell,
});
