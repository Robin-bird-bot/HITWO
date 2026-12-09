/**
 * Weather on the map (41-phase-12d.md, section 6), ported from the
 * prototype's weather.js: what's falling or blowing, where, and how strong.
 * No canvas here (that's `draw.ts`), so the rules can be tested; the random
 * numbers come from the caller (it's only a look, so `Math.random` in the game).
 *
 * - **Rain:** fine slanted streaks in two depths, and small rings opening on the land.
 * - **Snow:** soft flakes drifting and swaying, and a dusting that builds up.
 * - **Wind:** hand-drawn wind swirls and leaves tumbling across, in the biome's colors.
 * - **Heat wave:** faint heat lines rising (the shimmer is the land's own).
 *
 * The weather fades in and out; a new kind waits for the old one to fade out.
 * Light is half the particles; Off is none. Reduced motion keeps the tints and
 * the snow's dusting, with nothing moving.
 */
import { BALANCE } from '../../../config/balance';
import type { WeatherId } from '../../../engine';
import type { PaletteName } from '../illustrated/land/palette';

const N = BALANCE.ui.mapWeather;

export type WeatherLevel = 'full' | 'light' | 'off';
/** The map's palette: which leaves the wind blows. */
export type WeatherPalette = PaletteName;

const MEADOW_LEAVES = ['#6E9A5C', '#A6CB78', '#C47E47', '#E2AE6C', '#CDAA52'];
const BOREAL_LEAVES = ['#4C7A3C', '#6C9A48', '#94BB60', '#2F5B4D'];
const ALPINE_LEAVES = ['#F4F6FA', '#DCE3EF', '#3B5B56'];

/**
 * Leaves for the wind, per biome's palette: the Meadow's greens and autumn
 * colors, the Boreal Forest's greens, the Alpine's snow dust and needles, and
 * each new biome's (43-phase-12f.md, section 6).
 */
export const LEAVES: Readonly<Record<WeatherPalette, readonly string[]>> = {
  meadow: MEADOW_LEAVES,
  coast: BOREAL_LEAVES,
  desert: ['#B9B38A', '#9AA07A', '#D8C79A', '#8A7A5A'],
  lakes: MEADOW_LEAVES,
  boreal: BOREAL_LEAVES,
  marsh: ['#6E7A4A', '#8A9A5A', '#5A6A3A', '#A8A070'],
  painted: ['#C9763E', '#E2A35A', '#8A4A2A', '#D9B070'],
  hardwoods: ['#C2412D', '#E07B2E', '#E8B23A', '#9A3A22', '#D9932E'],
  alpine: ALPINE_LEAVES,
  lava: ['#3A3438', '#6A5E54', '#9A8C7C', '#2F4A36'],
  glacier: ALPINE_LEAVES,
  // The Nightmare Lands (56, section 11.4): ash, then ash with embers, then embers.
  'nightmare-ash': ['#6A6664', '#8C8784', '#B5B0AC', '#3E3A38'],
  'nightmare-ember': ['#6A6664', '#8C8784', '#FF7A2A', '#3E3A38'],
  'nightmare-blaze': ['#FF8A2A', '#FFB347', '#E0461C', '#8C8784'],
};

export type PartKind = 'rain' | 'ring' | 'snow' | 'swirl' | 'leaf' | 'heatline';

export interface Part {
  k: PartKind;
  x: number;
  y: number;
  /** Speed (px/s). */
  v: number;
  /** Rain: streak length; swirl: line length; heat line: height. */
  len: number;
  /** Opacity (before the fade and the night). */
  a: number;
  /** Rain: stroke width; snow and leaf: size; ring: radius. */
  s: number;
  /** A phase for swaying and waving. */
  ph: number;
  /** Ring and heat line: age and lifetime (s). */
  life: number;
  max: number;
  /** Leaf: drift down, rotation, spin and color; swirl: whether it curls. */
  vy: number;
  rot: number;
  spin: number;
  c: string;
  curl: boolean;
}

export interface WeatherInput {
  kind: WeatherId;
  level: WeatherLevel;
  palette: WeatherPalette;
  night: boolean;
  reduced: boolean;
}

/** How many of each particle the weather wants at full strength. */
export function wanted(
  kind: WeatherId,
  level: WeatherLevel,
  reduced: boolean,
): Record<PartKind, number> {
  const out: Record<PartKind, number> = {
    rain: 0,
    ring: 0,
    snow: 0,
    swirl: 0,
    leaf: 0,
    heatline: 0,
  };
  if (level === 'off' || reduced) return out;
  const n = (x: number) => Math.round(x * (level === 'light' ? N.light : 1));
  if (kind === 'rain') {
    out.rain = n(N.rain.drops);
    out.ring = n(N.rain.rings);
  }
  if (kind === 'snow') out.snow = n(N.snow.flakes);
  if (kind === 'wind') {
    out.swirl = n(N.wind.swirls);
    out.leaf = n(N.wind.leaves);
  }
  if (kind === 'heatwave') out.heatline = n(N.heat.lines);
  return out;
}

/** The particles' opacity: dimmed at night (41, section 6). */
export const particleDim = (night: boolean): number => (night ? N.night : 1);

/** The heat shimmer, in land pixels: Full only, never under reduced motion. */
export const shimmerFor = (kind: WeatherId, level: WeatherLevel, reduced: boolean): number =>
  kind === 'heatwave' && level === 'full' && !reduced ? N.heat.shimmerPx : 0;

export class WeatherSim {
  /** The weather asked for. */
  input: WeatherInput = {
    kind: 'clear',
    level: 'full',
    palette: 'meadow',
    night: false,
    reduced: false,
  };
  /** The weather drawn now (it changes once the old one has faded out). */
  shown: WeatherId = 'clear';
  /** 0–1: how strong it is (the fade). */
  amt = 0;
  /** 0–1: the snow's dusting. */
  dust = 0;
  /** Seconds since it started, for swaying. */
  t = 0;
  parts: Part[] = [];
  private W: number;
  private H: number;
  private readonly rnd: () => number;

  constructor(width: number, height: number, random: () => number) {
    this.W = width;
    this.H = height;
    this.rnd = random;
  }

  private between(a: number, b: number): number {
    return a + this.rnd() * (b - a);
  }

  /** The fade's target: 1 while the weather shown is the one asked for. */
  get target(): number {
    const { kind, level } = this.input;
    return level === 'off' || kind === 'clear' || kind !== this.shown ? 0 : 1;
  }

  /** Nothing to draw and nothing coming: the loop can stop. */
  get idle(): boolean {
    return this.amt <= 0 && this.target === 0 && this.dust <= 0 && this.input.kind === this.shown;
  }

  set(input: WeatherInput): void {
    this.input = input;
    if (input.reduced) {
      // Nothing moves: straight to the new weather, with the dusting built up.
      this.shown = input.kind;
      this.amt = this.target;
      this.dust = this.shown === 'snow' && this.amt > 0 ? 1 : 0;
    } else if (this.shown !== input.kind && this.amt < 0.02) {
      this.shown = input.kind;
      this.parts = [];
    }
    this.refill();
  }

  resize(width: number, height: number): void {
    this.W = width;
    this.H = height;
    this.refill();
  }

  /** Testing and screenshots: straight to full strength, the dusting built up. */
  settle(): void {
    this.shown = this.input.kind;
    this.amt = this.target;
    this.dust = this.shown === 'snow' && this.amt > 0 ? 1 : 0;
    this.parts = [];
    this.refill();
  }

  /** Tops up or trims each kind of particle to what the weather wants. */
  private refill(): void {
    const want = wanted(this.shown, this.input.level, this.input.reduced);
    const have: Partial<Record<PartKind, number>> = {};
    this.parts = this.parts.filter((p) => {
      have[p.k] = (have[p.k] ?? 0) + 1;
      return (have[p.k] ?? 0) <= want[p.k];
    });
    for (const k of Object.keys(want) as PartKind[]) {
      for (let i = have[k] ?? 0; i < want[k]; i++) this.parts.push(this.spawn(k, true));
    }
  }

  /** A new particle: anywhere on screen (`anywhere`), or coming in from its edge. */
  spawn(k: PartKind, anywhere: boolean): Part {
    const { W, H } = this;
    const r = (a: number, b: number) => this.between(a, b);
    const base: Part = {
      k,
      x: 0,
      y: 0,
      v: 0,
      len: 0,
      a: 1,
      s: 1,
      ph: r(0, 6.28),
      life: 0,
      max: 1,
      vy: 0,
      rot: 0,
      spin: 0,
      c: '',
      curl: false,
    };
    switch (k) {
      case 'rain': {
        const far = this.rnd() < 0.45;
        return {
          ...base,
          x: r(-200, W),
          y: anywhere ? r(-40, H) : r(-60, -10),
          v: r(N.rain.speed[0], N.rain.speed[1]) * (far ? 0.7 : 1),
          len: r(N.rain.len[0], N.rain.len[1]) * (far ? 0.6 : 1),
          a: far ? r(0.2, 0.3) : r(0.34, 0.52),
          s: far ? 1 : 1.6,
        };
      }
      case 'ring':
        return { ...base, x: r(0, W), y: r(0, H), max: r(0.8, 1.4), s: r(6, 12) };
      case 'snow': {
        const s = r(N.snow.size[0], N.snow.size[1]);
        return {
          ...base,
          x: r(0, W),
          y: anywhere ? r(-10, H) : r(-30, -5),
          s,
          v: r(N.snow.speed[0], N.snow.speed[1]) * (0.6 + s / 4),
          a: r(0.65, 1),
        };
      }
      case 'swirl':
        return {
          ...base,
          x: anywhere ? r(-300, W) : r(-500, -200),
          y: r(40, H - 40),
          v: r(N.wind.speed[0], N.wind.speed[1]),
          len: r(150, 260),
          curl: this.rnd() < 0.6,
          s: r(6, 14),
        };
      case 'leaf': {
        const colors = LEAVES[this.input.palette];
        return {
          ...base,
          x: anywhere ? r(0, W) : r(-80, -10),
          y: r(0, H),
          v: r(N.wind.speed[0], N.wind.speed[1]) * r(0.8, 1.15),
          vy: r(-30, 50),
          rot: r(0, 6.28),
          spin: r(-7, 7),
          s: r(5, 9),
          c: colors[Math.floor(this.rnd() * colors.length)] ?? colors[0] ?? '#6E9A5C',
        };
      }
      case 'heatline':
        return { ...base, x: r(0, W), y: r(H * 0.2, H), len: r(60, 140), max: r(2.5, 4.5) };
    }
  }

  /** Moves everything on by `dt` seconds: the fade, the dusting and the particles. */
  step(dt: number): void {
    const { W, H } = this;
    this.t += dt;
    const target = this.target;
    this.amt +=
      Math.sign(target - this.amt) * Math.min(Math.abs(target - this.amt), dt / N.fadeSec);
    if (this.amt < 0.02 && this.input.kind !== this.shown) {
      this.shown = this.input.kind;
      this.parts = [];
      this.refill();
    }
    this.dust =
      this.shown === 'snow' && target > 0
        ? Math.min(1, this.dust + dt / N.snow.dustSec)
        : Math.max(0, this.dust - dt / N.snow.meltSec);
    for (let i = 0; i < this.parts.length; i++) {
      const p = this.parts[i]!;
      switch (p.k) {
        case 'rain':
          p.y += p.v * dt;
          p.x += p.v * N.rain.slant * dt;
          if (p.y > H + 30) this.parts[i] = this.spawn('rain', false);
          break;
        case 'ring':
          p.life += dt;
          if (p.life > p.max) this.parts[i] = this.spawn('ring', true);
          break;
        case 'snow':
          p.y += p.v * dt;
          p.x += Math.sin(this.t * 0.9 + p.ph) * N.snow.sway * dt + 8 * dt;
          if (p.y > H + 10) this.parts[i] = this.spawn('snow', false);
          else if (p.x > W + 10) p.x -= W + 20;
          break;
        case 'swirl':
          p.x += p.v * dt;
          if (p.x - p.len > W + 40) this.parts[i] = this.spawn('swirl', false);
          break;
        case 'leaf':
          p.x += p.v * dt;
          p.y += (p.vy + Math.sin(this.t * 3 + p.ph) * 40) * dt;
          p.rot += p.spin * dt;
          if (p.x > W + 20 || p.y > H + 20 || p.y < -20) this.parts[i] = this.spawn('leaf', false);
          break;
        case 'heatline':
          p.life += dt;
          p.y -= 14 * dt;
          if (p.life > p.max) this.parts[i] = this.spawn('heatline', true);
          break;
      }
    }
  }
}
