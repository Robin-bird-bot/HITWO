/**
 * The illustrated map's numbers (Phase 10.5; docs/UPDATE-2026-11-21-phase-10.5-illustrated-map.md).
 * Every [bracketed] number in the update is a first guess: TODO(wyatt).
 *
 * The update writes them in the prototype's units, where rows are 134 apart
 * (docs/design/illustrated-map/reference/). Our rows are 152 stage pixels
 * apart (Classic's ROW_STEP), so `u(n)` turns a prototype number into ours.
 */

/** Prototype units to our world pixels: Classic's rows (152) over the prototype's (134). */
export const UNIT = 152 / 134;
export const u = (n: number): number => n * UNIT;

export const MAP_STYLE = {
  /** Settings → Map style, per device. TODO(wyatt): [first guess] Illustrated by default. */
  defaultStyle: 'illustrated' as 'classic' | 'illustrated',

  /** Tiles moved a little off the grid. TODO(wyatt): ±[24] x, ±[16] y, size ×[0.90–1.07]. */
  jitter: { x: 24, y: 16, scaleMin: 0.9, scaleMax: 1.07 },

  /**
   * Winding paths (`wind()` in topo_layout.py): a1 = [0.5–1] × amp, a2 =
   * [0.2–0.6] × amp; amp [24] between rows and [16] within one. TODO(wyatt).
   */
  wind: { a1: [0.5, 1], a2: [0.2, 0.6], ampBetweenRows: 24, ampInRow: 16, samples: 40 },

  land: {
    /** The land reaches this far past the trail tree on every side. TODO(wyatt): [300]. */
    margin: 300,
    /**
     * Prototype units per field cell. The update asks for 1 (2 on phones),
     * but at 1 a section took 2.2 s on Wyatt's laptop, over the [1.5 s]
     * budget, so it's 2 (3 on phones). The painted details (trees, water,
     * contours) are drawn sharp either way; only the color fields are coarser.
     * TODO(wyatt): back to 1 if a faster laptop or a leaner generator allows.
     */
    cell: 2,
    phoneCell: 3,
    /** fbm noise scales. TODO(wyatt): [260], [90], [30]. */
    noise: [260, 90, 30],
    /** Light cut into 4 flat tones at these quantiles. TODO(wyatt): [12%, 42%, 84%]. */
    toneQuantiles: [0.12, 0.42, 0.84],
    /** Higher land tinted toward the haze color. TODO(wyatt): [10%]. */
    haze: 0.1,
    /** Contour levels, every 5th heavier, at this opacity. TODO(wyatt): about [26], [30%]. */
    contours: 26,
    contourEvery: 5,
    contourAlpha: 0.3,
    /**
     * Tree crowns: this share are conifers. TODO(wyatt): [42%]. The autumn
     * share ([16%] for the Meadow) is each biome's `autumnShare` in
     * public/assets/map/palettes.json.
     */
    conifers: 0.42,
    /** The sketch's tree symbols, of all the trees. TODO(wyatt): about [28%]. */
    sketchTrees: 0.28,
    /**
     * The Meadow's land rules (41-phase-12d.md, section 5): forest above
     * `forestAt` and rock above `rockAt` (lower means more), and the trees'
     * size and spacing (units). Each palette's `land` in
     * public/assets/map/palettes.json overrides any of them, with `conifers`
     * and `lakes` (kettle lakes): the Boreal Forest's conifers [0.8], forestAt
     * [0.2], rockAt [0.68], crownScale [0.92], crownStep [10], lakes [4]; the
     * Alpine's [1.0], [0.5], [0.42], [0.62], [12].
     * TODO(wyatt): [0.32], [0.62], [1], [11], and the palettes' numbers.
     */
    forestAt: 0.32,
    rockAt: 0.62,
    crownScale: 1,
    crownStep: 11,
    /**
     * Kettle lakes (the Boreal Forest): at least `fromTile` units from any
     * tile, `fromPath` from any path or other pond; `radius` units across the
     * long way, `squash` the short way; `tries` attempts in all.
     * TODO(wyatt): [110], [40]; the patch's [24–44], [0.55–0.85], [80].
     */
    kettle: {
      fromTile: 110,
      fromPath: 40,
      radius: [24, 44] as const,
      squash: [0.55, 0.85] as const,
      tries: 80,
    },
    /** The Alpine's snow line: how ragged its edge is (share of the fine noise). TODO(wyatt): [0.06]. */
    snowEdge: 0.06,
    /**
     * The Oregon Coast's ocean (43-phase-12f.md, section 5): its middle sits
     * `fromTile` units west of the westmost tile plus its own half-width,
     * `width` of the land wide and `tall` of it tall; `edge` above 1 pushes
     * its shore out, smooth. TODO(wyatt): [120], [0.9], [1.6], [1.45].
     */
    ocean: { fromTile: 120, width: 0.9, tall: 1.6, edge: 1.45 },
    /** The Painted Hills' bands: how much the fine noise bends them. TODO(wyatt): [0.3]. */
    stripeWobble: 0.3,
  },

  /** Stamps scattered on the painted land (public/assets/map/stamps/). TODO(wyatt): all bracketed. */
  stamps: {
    /** Side-on trees and bushes along forest edges: one per this many units of edge. */
    edgeEvery: 40,
    /** Trees and peaks about this tall; small things this tall. */
    tall: 26,
    small: 14,
    /** Deer in the largest meadow. */
    deer: [1, 2] as const,
    /** A waterfall where the river drops more than this over 40 units. */
    waterfallDrop: 0.12,
    waterfallOver: 40,
  },

  /** Painted as you explore. TODO(wyatt): radius [150], fade [70], pooling [16%], [1.2 s]. */
  reveal: { radius: 150, fade: 70, rim: 0.16, growSeconds: 1.2 },

  /** Paths (gen11.py → path_svg). TODO(wyatt): every bracketed number. */
  paths: {
    track: { color: '#F4EDDA', opacity: 0.42, width: 8 },
    pavedTrack: { opacity: 0.8, width: 10 },
    gray: '#77736A',
    dash: [10, 7] as const,
    width: 3.6,
    pavedWidth: 4.2,
    dotGap: 8.5,
    dotWidth: 5.6,
    walkedWider: 0.15,
    outline: { color: '#1D2220', opacity: 0.5, extra: 2.6 },
    /**
     * The Marshland's boardwalks (43-phase-12f.md, section 7), widths in units
     * and dashes as [on, off]. TODO(wyatt): the colors and widths below.
     */
    boardwalk: {
      shadow: '#0E0905',
      shadowOpacity: 0.38,
      shadowWidth: 22,
      post: '#21150B',
      postWidth: 19.5,
      postDash: [2.2, 15.8] as const,
      bed: '#2B1B0E',
      bedWidth: 14.5,
      plank: '#563820',
      plankWidth: 12,
      plankDash: [4.4, 1.5] as const,
      grain: '#6E4A2B',
      grainWidth: 6.5,
      grainDash: [2.6, 3.3] as const,
      nail: '#3A2514',
      nailDash: [2.9, 3] as const,
      walkedWidth: 2.6,
    },
  },

  /** Tiles, the dark glass look (gen11.py → tile_svg). TODO(wyatt): the bracketed numbers. */
  tiles: {
    fill: '#0F1A16',
    opacity: 0.5,
    visitedOpacity: 0.36,
    edge: '#F7F1E4',
    edgeWidth: 2.2,
    paper: '#EEE5CB',
    paperOpacity: 0.45,
    pencil: '#5E5648',
  },

  /**
   * Water that moves (43-phase-12f.md, section 7), in prototype units unless
   * it says cells or seconds. TODO(wyatt): every bracketed number.
   * - Glints: [5 × 1.4] flecks, [70] for a lake the size of Lake Country's
   *   (`refLakeArea`, mine), fewer on small ponds; each flashes on its own clock.
   * - Ripples: [16–38] long, drifting east at [14] a second, [×2] in the wind.
   * - The shore: dashes [14] on, [10] off, creeping [18] a second, breathing
   *   [55–80%] over [4.8 s].
   * - The Oregon Coast's waves: `BALANCE.ui.coastWaves` (spec 55, section 1).
   * - The Marshland's still ponds: [half] the glints and ripples, no lapping.
   * - Light: half of everything. Mine: `openCells`, the caps, `fps`.
   * - A lake tile: a kayak past [24] from the shore (8 here: with the
   *   patch's lakes no tile centre is ever more than about 17 from a shore,
   *   so 24 never showed one), bobbing [±2.2] over
   *   [2.9 s] and rocking [±0.08] rad; waist-deep nearer, the waterline
   *   rising and falling [1.5], two rings every [2.2 s]; [0.4 s] fades; the
   *   tile's glass tinted the water's color at [25%].
   */
  water: {
    stillShare: 0.5,
    lightShare: 0.5,
    openCells: 2,
    refLakeArea: 22000,
    glints: { perLake: 70, max: 160, w: 5, h: 1.4, speed: 1.6 },
    ripples: { perLake: 26, max: 70, length: [16, 38] as const, drift: 14, wind: 2 },
    shore: {
      minPoints: 6,
      dash: [14, 10] as const,
      creep: 18,
      breathe: [0.55, 0.8] as const,
      cycle: 4.8,
      width: 2.4,
    },
    kayakFromShore: 8,
    ride: {
      bob: 2.2,
      bobCycle: 2.9,
      rock: 0.08,
      waterline: 1.5,
      ringCycle: 2.2,
      fade: 0.4,
      tint: 0.25,
    },
    fps: 30,
    /**
     * With Lighter effects on (68-hike-lag-and-crashes.md, section 3), the
     * canvas redraws this many times a second instead of `fps`.
     */
    lighterFps: 15, // TODO(wyatt): [15], spec 68 §3 (and [30] for `fps`)
  },

  /**
   * The map's weather canvas (41-phase-12d.md, section 6; 68-hike-lag-and-
   * crashes.md, section 3): it redraws at most `fps` times a second, and
   * `lighterFps` with Lighter effects on. It stops while a window, the
   * reveal or a pop-up covers the map.
   */
  weather: {
    fps: 30, // TODO(wyatt): [30], spec 68 §3
    lighterFps: 15, // TODO(wyatt): [15], spec 68 §3
    /** The longest step the particles take at once (s): a slower frame takes several. */
    maxStepSec: 0.05,
    /** After a long gap (a hidden tab, a pause), at most this much time passes (s). */
    maxGapSec: 0.25,
  },

  /** Place names. TODO(wyatt): sizes [14–17] px; woods over [6] tiles' area, meadows over [4]. */
  labels: {
    sizeMin: 14,
    sizeMax: 17,
    water: '#1F5E6E',
    high: '#5A3F66',
    land: '#2A4A3A',
    halo: '#F4EDDA',
    woodsTiles: 6,
    meadowTiles: 4,
    /** The Oregon Coast's ocean label (43-phase-12f.md, section 6). Mine: [22] px. */
    oceanSize: 22,
  },

  /**
   * Generation time. TODO(wyatt): under [1.5 s] on a laptop; Classic after
   * [15 s], while the land keeps drawing (97-co-op-changes.md, section 1).
   * A longer section waits longer (56-custom-black-diamond-and-shop.md,
   * section 11.5): the give-up is × max(1, middle rows ÷ `giveUpRows` [7]),
   * so Black Diamond's 21-row trail gets 3 times as long.
   */
  budget: { seconds: 1.5, giveUpSeconds: 15, giveUpRows: 7 },
  /**
   * Land for maps beside the hike's: the trail recap and the booklet (80,
   * section 1.5). At most this many are held at once. TODO(wyatt): [4].
   */
  sideLand: { keep: 4 },
  /**
   * The booklet's trail (81-booklet-second-edition.md, section 6): its land's
   * scale, times the device's own. TODO(wyatt): [0.6].
   */
  booklet: { landScale: 0.6 },

  /** Night and weather grades on the land (section 9). TODO(wyatt): the bracketed numbers. */
  grade: {
    night: {
      lum: [0.36, 0.44, 0.72],
      lumScale: 0.8,
      rgb: [0.22, 0.3, 0.42],
      add: [0.03, 0.04, 0.11],
    },
    glow: { color: [0.55, 0.32, 0.12], radius: 60 },
    rain: { color: 0.78, gray: 0.22, tint: [0.9, 0.95, 1.02], darken: 0.04 },
    snow: { above: 0.45, ramp: 0.2 },
    heat: { color: [1.06, 0.98, 0.86], add: [0.04, 0.02, 0] },
  },

  /**
   * The map edge (Phase 10.6, MapEdge.jpg, reference/topo_edge.py): the land
   * printed on a cream paper sheet lying on a wood table. The sheet stays
   * straight (not rotated), so tiles don't move.
   * TODO(wyatt): margin [40], border lines [12] and [18] in, shadow blur [14]
   * offset [10, 14] at [55%]; the tear, fold and line numbers are first guesses.
   */
  sheet: {
    margin: 40,
    borders: [12, 18],
    line: '#5E5648',
    lineWidths: [2, 1],
    tear: 2.5,
    shadow: { blur: 14, x: 10, y: 14, alpha: 0.55 },
    fold: { width: 6, alpha: 0.06 },
  },

  /** The wood table behind the sheet (topo_edge.py → wood()). TODO(wyatt): first guesses. */
  table: { plank: 118, color: '#8A5B3B', vignette: 0.35 },

  /**
   * The camera on the illustrated map (Phase 10.6; 68-hike-lag-and-crashes.md,
   * sections 2 and 4). Zooming out stops once the whole sheet fits with this
   * share of table around it (TODO(wyatt): [8%]).
   */
  camera: {
    fitMargin: 0.08,
    /**
     * Panning stops when the sheet's edge is this many stage pixels inside the
     * view's edge, on every side (the view: the map's open area).
     */
    edgePx: 80, // TODO(wyatt): [80], spec 68 §4
    /**
     * The Classic map on a computer: how far below the trailhead's middle it
     * goes on (world px), so the action wheel fits there, clear of the
     * next-step button and the map tools.
     */
    classicBelow: 400, // TODO(wyatt): [400], spec 91 §8
    /** How far the zoom goes in Phone mode (a computer stops at ZOOM.max, 1.5). */
    phoneMaxZoom: 3, // TODO(wyatt): [3], spec 68 §4
    /**
     * A pan or pinch moves the map at once; the game screen hears of it when the
     * gesture ends, and of a wheel or the zoom buttons at most this often (ms).
     */
    commitMs: 150, // TODO(wyatt): [150], spec 68 §2
  },

  /**
   * The map's corner pieces (map-corners update): the section box bottom
   * left and the compass top right, this far in from the land's corners.
   * TODO(wyatt): inset [20], box [170 × 74], compass [80].
   */
  corners: { inset: 20, box: { w: 170, h: 74 }, compass: 80 },

  /** The route view (section 11). TODO(wyatt): tiles [25%] fill and [35%] edge, unwalked [25%]. */
  routes: { tileFill: 0.25, tileEdge: 0.35, unwalked: 0.25 },
};

/** The field cell size for this device: coarser on phones. */
export const cellFor = (phone: boolean): number =>
  phone ? MAP_STYLE.land.phoneCell : MAP_STYLE.land.cell;
