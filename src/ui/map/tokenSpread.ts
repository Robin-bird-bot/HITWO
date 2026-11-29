/** Where tokens sit on a tile when several hikers share it (offsets from its middle). */
export const SPREAD: Record<number, [number, number][]> = {
  1: [[0, -8]],
  2: [
    [-22, -10],
    [24, -8],
  ],
  3: [
    [-24, -16],
    [24, -16],
    [0, 16],
  ],
  4: [
    [-22, -22],
    [22, -22],
    [-22, 16],
    [22, 16],
  ],
};

/** A token's offset on its tile: the `i`th of `count` hikers there. */
export function spreadAt(count: number, i: number): [number, number] {
  const spread = SPREAD[Math.min(count, 4)] ?? SPREAD[4] ?? [];
  return spread[i % spread.length] ?? [0, 0];
}
