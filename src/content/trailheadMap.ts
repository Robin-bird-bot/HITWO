/**
 * The Trailhead's clearing (87-online-co-op.md, section 2.3), in the pixels
 * of its 320 x 240 scene: where everything stands, from the prototype
 * (docs/mockups/dec24/coop-prototype/src/lobby.js). The rules are
 * net/trailhead.ts; the numbers are BALANCE.online.trailhead. Pure data.
 */
import type { ResourceId } from '../engine/types';

export const CLEARING = { w: 320, h: 240 } as const;

export type SpotId = 'fish' | 'bush' | 'tree' | 'rock' | 'ore' | 'tracks' | 'cooler';

/** A gathering spot: where it's searched from, where a bot stands for it, and what it gives by weight. */
export interface GatherSpot {
  id: SpotId;
  x: number;
  y: number;
  r: number;
  at: readonly [number, number];
  gives: readonly (readonly [ResourceId, number])[];
  /** Seconds E is held for a find (the woodpile, the ore vein). */
  hold?: number;
}

/** Weights and holds are the spec's. TODO(wyatt): all of them. */
export const SPOTS: readonly GatherSpot[] = [
  {
    id: 'fish',
    x: 258,
    y: 152,
    r: 12,
    at: [258, 151],
    gives: [
      ['fish', 4],
      ['clay', 2],
      ['shell', 2],
      ['seaweed', 2],
    ],
  },
  {
    // The prototype searched it 34 px above where it's drawn; here it's at the drawn bush (Claude's call).
    id: 'bush',
    x: 40,
    y: 94,
    r: 17,
    at: [46, 105],
    gives: [
      ['grass', 4],
      ['moss', 3],
      ['mushroom', 3],
    ],
  },
  { id: 'tree', x: 280, y: 138, r: 12, at: [272, 141], gives: [['wood', 1]], hold: 1 },
  {
    id: 'rock',
    x: 197,
    y: 49,
    r: 12,
    at: [197, 57],
    gives: [
      ['stone', 7],
      ['flint', 3],
    ],
  },
  {
    id: 'ore',
    x: 226,
    y: 45,
    r: 12,
    at: [226, 55],
    gives: [
      ['metal', 6],
      ['salt', 4],
    ],
    hold: 1.4,
  },
  {
    id: 'tracks',
    x: 78,
    y: 44,
    r: 13,
    at: [78, 50],
    gives: [
      ['fur', 5],
      ['bones', 5],
    ],
  },
  {
    id: 'cooler',
    x: 88,
    y: 210,
    r: 11,
    at: [88, 200],
    gives: [
      ['meat', 6],
      ['oil', 4],
    ],
  },
];

export const SPOT_BY_ID = Object.fromEntries(SPOTS.map((s) => [s.id, s])) as Readonly<
  Record<SpotId, GatherSpot>
>;

/** The trees all around, with a gap at the top for the trail and one at the bottom to walk in by: x, y, size. */
// prettier-ignore
export const TREES: readonly (readonly [number, number, number])[] = [
  [1.4, 13.4, 15.3],
  [-1, 234.3, 12.9],
  [18.6, 10.1, 13.5],
  [22, 235.7, 14.6],
  [41.5, 10.8, 14.2],
  [39.9, 236.6, 13.9],
  [58.8, 10.3, 12.4],
  [61.8, 234.9, 13.8],
  [82, 12, 12.1],
  [77.4, 234.2, 13.3],
  [98.4, 10.3, 15.7],
  [97.5, 236.1, 13.5],
  [120.8, 13.5, 12.8],
  [118.4, 235.9, 12.1],
  [200.7, 9.4, 12.5],
  [200.2, 236.9, 14.6],
  [220.7, 9.5, 14.7],
  [217.2, 237.4, 13.3],
  [239.2, 11.7, 12.8],
  [239.3, 237.9, 13.6],
  [258.2, 9.1, 12.4],
  [258.3, 234.8, 14.2],
  [282.4, 10.8, 14.7],
  [277.9, 237.8, 13.5],
  [299.6, 11.7, 14.9],
  [300, 235.2, 13.6],
  [317.8, 10.3, 15.5],
  [318.9, 237.9, 13],
  [8, 22.8, 14.4],
  [313.6, 17.6, 13.9],
  [6.9, 38.3, 13.6],
  [311, 42.6, 13.9],
  [6.7, 60.3, 12.4],
  [311, 59.3, 12.6],
  [7.8, 81.2, 12.7],
  [311.7, 78.2, 12.7],
  [7.3, 98.1, 12.1],
  [312.8, 102.9, 14.1],
  [9.1, 118.4, 14.1],
  [313.2, 117.8, 13.3],
  [7.4, 137.3, 12.1],
  [313.8, 139.1, 14.2],
  [9.9, 157.6, 14.8],
  [312.3, 161.7, 12.2],
  [8.7, 180.2, 13.2],
  [314, 180.5, 13.2],
  [9.4, 200.7, 12.3],
  [313.5, 198.5, 12.4],
  [6.1, 222.8, 12.8],
  [311, 219.6, 13.1],
  [30, 178, 10],
  [118, 214, 9],
  [292, 120, 9],
];

/** The campfire in the middle of camp, and the stumps around it to sit on. */
export const FIRE = { x: 160, y: 122, r: 14 } as const;
export const STUMPS: readonly (readonly [number, number])[] = [
  [191, 124],
  [177, 143],
  [143, 143],
  [129, 124],
  [143, 104],
  [177, 104],
];

/** The settings board. */
export const BOARD = { x: 262, y: 44, w: 44, h: 22 } as const;

/** A tent for each player, by spot. */
export const TENTS: readonly { x: number; y: number }[] = [
  { x: 100, y: 82 },
  { x: 218, y: 82 },
  { x: 100, y: 160 },
  { x: 222, y: 154 },
];

export const LAKE = { x: 254, y: 188, rx: 46, ry: 26 } as const;
export const DOCK = { x: 196, y: 176, w: 34, h: 8 } as const;
/** Where a cast line's bobber sits. */
export const BOBBER = { x: 262, y: 172 } as const;

/** The trailhead arch, and how far under it counts. */
export const ARCH = { x: 160, y: 30, half: 18, under: 44 } as const;

/** The pinecone pitch: two pairs of stumps (`dir`: the way out of the goal), and the middle. */
export const GOALS: readonly { x: number; y: number; h: number; dir: 1 | -1 }[] = [
  { x: 27, y: 110, h: 30, dir: 1 },
  { x: 91, y: 110, h: 30, dir: -1 },
];
export const PITCH_MIDDLE = { x: 59, y: 125 } as const;

/** The camp kitchen (a stove on a table, the cooler beside it) and the workbench. */
export const KITCHEN = { x: 60, y: 206, w: 24 } as const;
export const BENCH = { x: 110, y: 48, w: 26 } as const;

/** What else stops you: the spots' rocks and stumps (x, y, size). */
export const PROPS: readonly (readonly [number, number, number])[] = [
  [40, 92, 8],
  [197, 47, 5],
  [226, 43, 6],
  [281, 134, 3],
  [88, 210, 5],
  [246, 154, 3],
];

/** Where the host starts, where a player walks in from, and to about where. */
export const HOST_START = { x: 160, y: 200 } as const;
export const WALK_IN = { from: { x: 160, y: 250 }, to: { x: 160, y: 196 } } as const;
