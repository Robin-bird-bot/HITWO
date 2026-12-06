/**
 * Coastal Cliff's pixel art (50-gallery-mode-fixes-and-new-looks.md,
 * section 10; mock-up `docs/mockups/dec6/coastal-cliff/running.png`, drawn by
 * `tools/art/dec6/cliffbike.py`'s `coastal_cliff`), in scene units. Wyatt's
 * rules stay (one cliff top, the goal zone at its edge, past it into the
 * sea), so the mock-up's coast is drawn around them: its far cliff is left out.
 *
 * - **The coast** (sky, clouds, the sun, sea stacks, the sea, gulls) is a PNG
 *   wider than the screen that pans at half the camera's speed.
 * - **The cliff** is a PNG the world's width (`worldWidth`), its edge at
 *   `edgeX`, panning with the camera; the rock is a sprite at `rockX`.
 * - **The speed gauge** is the mock-up's: a frame (PNG) and ten segments.
 * - **The jump key** is the mock-up's bubble with its ↑, a fixed ring and
 *   the closing ring.
 */
import { asset } from '../../../config/assets';
import { BALANCE } from '../../../config/balance';

const CC = BALANCE.minigames.coastalCliff;
const art = (f: string) => asset(`minigames/coastal-cliff/${f}`);

/** The coast behind the cliff: 640 wide, panning at `COAST_PARALLAX` of the camera. */
export const COAST = { href: art('coast.png'), w: 640, h: 200 } as const;
export const COAST_PARALLAX = 0.5;

/** The cliff: the world's width, from 8 above the ground (its grass) down. */
export const CLIFF = {
  href: art('cliff.png'),
  w: CC.worldWidth,
  h: 89,
  y: CC.groundY - 8,
} as const;

/** The rock: its left edge at `rockX`, its base on the ground. */
export const ROCK = { href: art('rock.png'), w: 19, h: 10, y: CC.groundY - 9 } as const;

/** The speed gauge's frame (the mock-up's), and its segments. */
export const GAUGE = { href: art('gauge.png'), x: 298, y: 36, w: 12, h: 70 } as const;
export const GAUGE_SEGMENTS = 10;

/** Segment `k` (0 at the bottom): its box. */
export const gaugeSegment = (k: number) => ({ x: 301, y: 100 - k * 6, w: 6, h: 4 });

/** How many segments are lit at a speed (0–1). */
export const litSegments = (speed: number): number =>
  Math.max(0, Math.min(GAUGE_SEGMENTS, Math.round(speed * GAUGE_SEGMENTS)));

/** Where the coast is drawn for a camera: half its pan, whole pixels. */
export const coastX = (cam: number): number => -Math.round(cam * COAST_PARALLAX);

/** The chunky hiker's (x, y) with their feet at (x, y) in the world: they stand on the grass. */
export const hikerAt = (x: number, y: number): { x: number; y: number } => ({
  x: Math.round(x) - 7,
  y: Math.round(y) - 32,
});

/** The mock-up's ↑ on the jump key (5 × 5). */
export const UP_ARROW: readonly string[] = ['..a..', '.aaa.', 'a.a.a', '..a..', '..a..'];

/** The jump key's middle over a hiker drawn at (x, y), and its rings: fixed, and closing from this far out. */
export const keyAt = (x: number, y: number) => ({ cx: x + 8, cy: y - 24 });
export const KEY_RING = { inner: 9, travel: 12 } as const;

/** A flag on the goal zone: a pennant 9 × 5 off its pole. */
export const PENNANT: readonly string[] = [
  'aaa......',
  'aaaaaa...',
  'aaaaaaaaa',
  'aaaaaa...',
  'aaa......',
];
