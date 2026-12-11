/**
 * The menu's planning math (46-menu-and-trail-passes.md, section 4; the
 * prototype's `prep()`, `pos()` and `sceneAt()` in
 * docs/mockups/menu/prototype/mapmenu2.html): the camera on each map still,
 * the hikers' hops, which scene shows when, and the intro on the song's
 * beat. Pure, so it can be tested; `MenuMap.tsx` and `MenuScreen.tsx` read
 * it every frame.
 */
import { BALANCE } from '../../config/balance';
import type { BiomeId } from '../../engine';
import { backOut, outCubic, smooth, span } from '../who/whoTimeline';

const M = BALANCE.ui.menu;
const STAGE = { w: 1600, h: 1000 };

/** A map still's file (`public/assets/menu/maps/<biome>.json`): tile centers in image px. */
export interface MapMeta {
  biome: BiomeId;
  width: number;
  height: number;
  tileWidth: number;
  tiles: readonly (readonly [number, number])[];
}

export interface Scene {
  meta: MapMeta;
  /** Image px to stage px. */
  s: number;
  /** The map's left edge on the stage. */
  tx: number;
  /** The camera's top at the trailhead and at the top tile. */
  y0: number;
  y1: number;
  /** Seconds of climbing; 0 with reduced motion. */
  climb: number;
  /** The whole scene: the climb and the hold at the top (or 20 s, reduced). */
  dur: number;
  /** Each tile's neighbors. */
  neighbors: number[][];
  /** The trailhead (lowest tile) and the top tile. */
  start: number;
  top: number;
  reduced: boolean;
}

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)] ?? 0;
const dist = (a: readonly [number, number], b: readonly [number, number]) =>
  Math.hypot(a[0] - b[0], a[1] - b[1]);

/** Each tile's neighbors: the tiles within `neighborReach` × the median nearest-tile distance. */
export function neighborsOf(tiles: MapMeta['tiles']): number[][] {
  const nearest = tiles.map((a, k) =>
    Math.min(...tiles.filter((_, j) => j !== k).map((b) => dist(a, b))),
  );
  const reach = median(nearest) * M.neighborReach;
  return tiles.map((a, k) => tiles.flatMap((b, j) => (j !== k && dist(a, b) < reach ? [j] : [])));
}

/** A scene's camera (section 4.3): the map always covers the stage, so no table shows. */
export function prepScene(meta: MapMeta, { reduced = false }: { reduced?: boolean } = {}): Scene {
  const s = M.mapWidth / meta.width;
  const xs = meta.tiles.map((t) => t[0]);
  const tx = Math.min(0, Math.max(STAGE.w - s * meta.width, M.trailX - s * mean(xs)));
  const start = meta.tiles.reduce((m, t, k) => (t[1] > meta.tiles[m]![1] ? k : m), 0);
  const top = meta.tiles.reduce((m, t, k) => (t[1] < meta.tiles[m]![1] ? k : m), 0);
  const clamp = (y: number) => Math.min(0, Math.max(STAGE.h - s * meta.height, y));
  const y0 = clamp(M.startY - s * meta.tiles[start]![1]);
  const y1 = clamp(M.topY - s * meta.tiles[top]![1]);
  // The view climbs: the map moves down from y0 to y1.
  const climb = reduced ? 0 : (y1 - y0) / M.scrollSpeed;
  return {
    meta,
    s,
    tx,
    y0,
    y1,
    climb,
    dur: reduced ? M.reducedMotionScene : climb + M.holdAtTop,
    neighbors: neighborsOf(meta.tiles),
    start,
    top,
    reduced,
  };
}

/**
 * How the map sits on a wide window (63-phone-patch.md, section 7; Wyatt's
 * answer, Dec 11): stage px = `x + z × p` across and `y + z × p` down for a
 * point `p` of the scene as `prepScene` placed it.
 */
export interface MapView {
  x: number;
  y: number;
  z: number;
}

export const SAME_VIEW: MapView = { x: 0, y: 0, z: 1 };

/**
 * The map edge to edge (63-phone-patch.md, section 7). On a window wider
 * than the stage's shape, the map fills it: it slides so its left edge meets
 * the window's left edge (filling the left bar), then grows from there only
 * as much as it needs to reach the window's right edge too, never more
 * (about 3% on an iPhone 15). It grows about the stage's middle, so it still
 * covers the top and bottom. A window at or narrower than the stage's shape
 * keeps today's view.
 *
 * `win` is the window on the stage (`windowOnStage`), `map` the still's
 * left edge and width on the stage (the scene's `tx` and `s × width`).
 */
export function mapView(
  win: { left: number; right: number },
  map: { left: number; width: number },
): MapView {
  if (win.left >= 0 && win.right <= STAGE.w) return SAME_VIEW;
  // Where its left edge goes: the window's, unless it already reaches past it.
  const edge = Math.min(map.left, win.left);
  const z = Math.max(1, (win.right - edge) / map.width);
  return { x: edge - z * map.left, y: (STAGE.h / 2) * (1 - z), z };
}

/** A scene's still on the stage: its left edge and width. */
export const stillOnStage = (scene: Scene): { left: number; width: number } => ({
  left: scene.tx,
  width: scene.s * scene.meta.width,
});

/** A point of the scene where it shows on the stage, through the view. */
export const throughView = (v: MapView, p: { x: number; y: number }): { x: number; y: number } => ({
  x: v.x + v.z * p.x,
  y: v.y + v.z * p.y,
});

/** The camera's top at scene time `u`: a steady climb, then still. */
export const camY = (scene: Scene, u: number): number =>
  scene.climb <= 0
    ? scene.y0
    : scene.y0 + (scene.y1 - scene.y0) * Math.min(1, Math.max(0, u / scene.climb));

/** A tile's center on the stage at scene time `u`. */
export const tileOnStage = (scene: Scene, k: number, u: number): { x: number; y: number } => {
  const t = scene.meta.tiles[k]!;
  return { x: scene.tx + scene.s * t[0], y: camY(scene, u) + scene.s * t[1] };
};

/** A small seeded random (0–1): UI code, a seed per menu visit. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface Hop {
  /** Scene time the hop starts. */
  at: number;
  from: number;
  to: number;
}

/**
 * Each hiker's hops for a scene (section 4.4), planned when it starts. At
 * each decision every neighbor is scored (lowest wins): its distance on
 * screen from the hiker's target height 0.55 s from now, a random 0–170, +90
 * for the tile just left, +45 for a tile another hiker is on, and +400 under
 * the panel. Near its target, a hiker stays put now and then. On a wide
 * window, "on screen" is through the map's `view` (63, section 7), so the
 * panel still covers the tiles it really covers.
 */
export function planHops(scene: Scene, seed: number, view: MapView = SAME_VIEW): Hop[][] {
  const n = M.hikersPerScene;
  const hops: Hop[][] = Array.from({ length: n }, () => []);
  if (scene.reduced) return hops;
  const rand = seededRandom(seed);
  const at = Array.from({ length: n }, () => scene.start);
  const prev = Array.from({ length: n }, () => -1);
  const next: number[] = M.firstHops.slice(0, n);
  const screenY = (k: number, t: number) => throughView(view, tileOnStage(scene, k, t)).y;
  const underPanel = (k: number) => throughView(view, tileOnStage(scene, k, 0)).x < M.panelX;
  for (let t = 0; t < scene.dur + 4; t += 0.05) {
    for (let j = 0; j < n; j++) {
      if (t < next[j]!) continue;
      const want = M.targetY[j] ?? M.targetY[1];
      const here = screenY(at[j]!, t + M.hopTime);
      const options = scene.neighbors[at[j]!]!.map((k) => {
        let score = Math.abs(screenY(k, t + M.hopTime) - want) + rand() * M.scoreJitter;
        if (k === prev[j]) score += M.backtrackCost;
        if (at.some((a, o) => o !== j && a === k)) score += M.sharedTileCost;
        if (underPanel(k)) score += M.panelCost;
        return { k, score };
      });
      options.sort((a, b) => a.score - b.score);
      const stay = Math.abs(here - want) < M.stayNear && rand() < M.stayChance;
      const best = options[0];
      if (!stay && best) {
        hops[j]!.push({ at: t, from: at[j]!, to: best.k });
        prev[j] = at[j]!;
        at[j] = best.k;
      }
      next[j] = t + M.hopEvery[0] + rand() * (M.hopEvery[1] - M.hopEvery[0]);
    }
  }
  return hops;
}

export interface HikerPose {
  /** Where the hiker stands on the stage (the token's middle, before the lift). */
  x: number;
  y: number;
  /** How high in the air (stage px). */
  lift: number;
  /** Landing squash 0–1; −0.4 in the air (stretched). */
  squash: number;
}

/** Hiker `j` of a scene at scene time `u` (the prototype's `pos()`), on the stage. */
export function hikerAt(scene: Scene, hops: Hop[][], j: number, u: number): HikerPose {
  const off = M.standAt[j] ?? [0, 0];
  const list = hops[j] ?? [];
  let h: Hop | null = null;
  for (const x of list) {
    if (x.at <= u) h = x;
    else break;
  }
  const place = (k: number) => tileOnStage(scene, k, u);
  if (!h) {
    const p = place(scene.start);
    return { x: p.x + off[0], y: p.y + off[1], lift: 0, squash: 0 };
  }
  const ph = (u - h.at) / M.hopTime;
  const a = place(h.from);
  const b = place(h.to);
  if (ph >= 1) {
    // The landing squash lasts `landSquash` seconds.
    const land = Math.min(1, (u - h.at - M.hopTime) / M.landSquash);
    return { x: b.x + off[0], y: b.y + off[1], lift: 0, squash: Math.sin(Math.PI * land) };
  }
  const e = smooth(ph);
  return {
    x: a.x + (b.x - a.x) * e + off[0],
    y: a.y + (b.y - a.y) * e + off[1],
    lift: Math.sin(Math.PI * ph) * M.hopHeight,
    squash: -0.4,
  };
}

/** The token's face: stretched in the air (0.95, 1.056), squashed on landing. */
export const faceScale = (squash: number): [number, number] => [
  1 + 0.12 * squash,
  1 - 0.14 * squash,
];

export interface SceneAt {
  /** Which still is showing (in the `maps` order), and its scene time. */
  i: number;
  u: number;
  /** The next one, fading in on top, and its own time. */
  next: number;
  nextU: number;
  /** How far the next one has faded in (0–1). */
  fade: number;
  /** The scene's count since the menu opened (each gets its own hikers). */
  k: number;
  /** The biome tag's scene: it switches at the fade's midpoint. */
  tag: number;
  tagK: number;
}

/**
 * Which scene shows at menu time `v` (section 4.5): each lasts its `dur`,
 * and the next fades in on top over `crossfade` before it ends, looping
 * through the stills.
 */
export function sceneAt(v: number, durs: readonly number[], { reduced = false } = {}): SceneAt {
  const n = durs.length;
  let k = 0;
  let start = 0;
  for (let guard = 0; guard < 10_000; guard++) {
    const d = durs[k % n]!;
    if (v < start + d) break;
    start += d - M.crossfade;
    k++;
  }
  const d = durs[k % n]!;
  const u = v - start;
  const raw = span(u, d - M.crossfade, M.crossfade);
  const fade = reduced ? raw : smooth(raw);
  const i = k % n;
  const next = (k + 1) % n;
  return {
    i,
    u,
    next,
    nextU: u - (d - M.crossfade),
    fade,
    k,
    tag: fade > 0.5 ? next : i,
    tagK: fade > 0.5 ? k + 1 : k,
  };
}

/**
 * The hikers for each scene (section 4.4): 3 from the pass's hikers, no
 * repeats until all have shown; the first scene includes the favorite.
 */
export function dealHikers(
  pool: readonly string[],
  favorite: string,
  scenes: number,
  rand: () => number,
): string[][] {
  const per = Math.min(M.hikersPerScene, pool.length);
  const shuffle = (xs: string[]) => {
    for (let i = xs.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [xs[i], xs[j]] = [xs[j]!, xs[i]!];
    }
    return xs;
  };
  let deck = shuffle(pool.filter((id) => id !== favorite));
  if (pool.includes(favorite)) deck.unshift(favorite);
  const out: string[][] = [];
  for (let k = 0; k < scenes; k++) {
    const scene: string[] = [];
    while (scene.length < per) {
      if (!deck.length) deck = shuffle(pool.filter((id) => !scene.includes(id)));
      const id = deck.shift()!;
      if (!scene.includes(id)) scene.push(id);
    }
    out.push(scene);
  }
  return out;
}

// ------------------------------------------------------------- the intro

export interface Beat {
  bpm: number;
  firstBeat: number;
}

/** When beat `k` falls (s of the song). */
export const beatAt = (beat: Beat, k: number): number => beat.firstBeat + (k * 60) / beat.bpm;

export interface IntroFrame {
  /** The left shade's opacity. */
  shade: number;
  /** The title card: shown, its drop (px) and its pulse. */
  title: { show: boolean; y: number; scale: number };
  /** The kicker writing on (its width, 0–1). */
  kicker: number;
  /** "Woods" flashes red. */
  woods: boolean;
  /** Each button's slide (px, ≤ 0). */
  buttons: number[];
  /** The top-right chips' drop (px, ≤ 0). */
  chipsY: number;
  /** Everything is in place. */
  done: boolean;
}

/** When the intro is over (s of the song). */
export const introEnd = (beat: Beat): number => beatAt(beat, M.intro.chips) + M.intro.chipsDrop;

/**
 * The menu's entrance on the song's clock (section 4.7), at music time `m`.
 * Skipped (or reduced motion, or the menu coming back): everything in place.
 */
export function introAt(m: number, beat: Beat, count: number, skipped = false): IntroFrame {
  const I = M.intro;
  if (skipped) {
    return {
      shade: 1,
      title: { show: true, y: 0, scale: 1 },
      kicker: 1,
      woods: false,
      buttons: Array.from({ length: count }, () => 0),
      chipsY: 0,
      done: true,
    };
  }
  const at = (k: number) => beatAt(beat, k);
  const drop = span(m, at(I.title), I.titleDrop);
  const pulseAt = at(I.woods);
  const pulsing = m > pulseAt && m < pulseAt + I.pulse;
  return {
    shade: span(m, at(I.shade[0]), I.shade[1]),
    title: {
      show: m >= at(I.title),
      y: (1 - backOut(drop)) * -260 || 0,
      scale: pulsing ? 1.06 - 0.06 * span(m, pulseAt, I.pulse) : 1,
    },
    kicker: span(m, at(I.kicker), I.kickerWrite),
    woods: m >= pulseAt && m < pulseAt + I.woodsFlash,
    buttons: Array.from(
      { length: count },
      (_, i) =>
        (1 - outCubic(span(m, at(I.buttons) + i * I.buttonStagger, I.buttonTime))) * -700 || 0,
    ),
    chipsY: (1 - backOut(span(m, at(I.chips), I.chipsDrop))) * -140 || 0,
    done: m >= introEnd(beat),
  };
}
