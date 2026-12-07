/**
 * How Hard?'s trail map (54-difficulty-storm-and-food.md, section 5.3): three
 * trails from the trailhead to the summit, in map units (860 × 300), from
 * docs/mockups/dec7b/tools/trails.ts. Easy and Medium are drawn as smooth
 * curves; Hard as straight runs with tight round hairpins.
 */
export type MapTrailId = 'easy' | 'medium' | 'hard';
export type MapPoint = readonly [number, number];

export const MAP_SIZE = { width: 860, height: 300 } as const;

export const TRAILHEAD: MapPoint = [60, 246];
export const SUMMIT: MapPoint = [772, 98];

export const MAP_TRAILS: Readonly<Record<MapTrailId, readonly MapPoint[]>> = {
  easy: [
    [60, 246],
    [120, 266],
    [190, 262],
    [240, 236],
    [250, 196],
    [282, 168],
    [340, 164],
    [380, 190],
    [396, 236],
    [450, 262],
    [520, 258],
    [560, 224],
    [566, 180],
    [604, 150],
    [664, 150],
    [712, 176],
    [770, 196],
    [816, 170],
    [800, 134],
    [760, 120],
    [772, 98],
  ],
  medium: [
    [60, 246],
    [92, 216],
    [132, 226],
    [162, 196],
    [150, 160],
    [186, 128],
    [240, 122],
    [270, 154],
    [300, 196],
    [346, 204],
    [380, 172],
    [384, 128],
    [424, 100],
    [482, 104],
    [510, 140],
    [546, 170],
    [600, 160],
    [626, 124],
    [666, 110],
    [704, 128],
    [738, 116],
    [772, 98],
  ],
  hard: [
    [60, 246],
    [84, 230],
    [58, 218],
    [86, 204],
    [58, 190],
    [88, 176],
    [62, 162],
    [96, 148],
    [150, 104],
    [176, 76],
    [226, 70],
    [250, 104],
    [246, 150],
    [280, 190],
    [316, 214],
    [344, 204],
    [322, 190],
    [348, 176],
    [324, 162],
    [350, 148],
    [328, 134],
    [356, 120],
    [408, 92],
    [456, 72],
    [512, 78],
    [540, 112],
    [536, 150],
    [576, 176],
    [618, 160],
    [646, 144],
    [624, 132],
    [654, 120],
    [630, 108],
    [662, 98],
    [694, 104],
    [720, 90],
    [748, 98],
    [772, 98],
  ],
};

/** Drawn as smooth curves (Easy, Medium) or straight runs with round hairpins (Hard). */
export const SMOOTH: Readonly<Record<MapTrailId, boolean>> = {
  easy: true,
  medium: true,
  hard: false,
};

/** Where the map art's forest (Biome 2) begins, left to right. */
export const FOREST_FROM_X = 300;

/** Normal length starts where the trail enters Biome 2 for good: this point (its index). */
export const NORMAL_START: Readonly<Record<MapTrailId, number>> = { easy: 6, medium: 9, hard: 0 };

/** Where each trail's tag sits. */
export const TRAIL_TAGS: Readonly<Record<MapTrailId, MapPoint>> = {
  easy: [486, 262],
  medium: [452, 100],
  hard: [200, 70],
};

/** The area names along the bottom, centered on these points. */
export const MAP_AREAS: readonly { text: string; at: MapPoint }[] = [
  { text: 'MEADOW · BIOME 1', at: [190, 292] },
  { text: 'FOREST · BIOME 2', at: [560, 292] },
  { text: 'ALPINE · BIOME 3', at: [770, 292] },
];
