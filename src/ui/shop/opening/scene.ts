/**
 * Opening a pack, moment to moment (55-medium-fixes-caps-and-the-shop.md,
 * sections 14 and 14.1), ported from the Pack opening preview Wyatt played.
 * React draws the room, the pack and the cards; this moves them every frame
 * and plays the sounds:
 *
 * 1. **The pack** floats, tilted. A drag across [60] % of its tear line tears
 *    it (the tear's sound at [20] %); a click (or Enter) shakes it, then it
 *    tears itself along the line. The torn top flies off.
 * 2. **The build:** the choir for the best card's rarity swells while the
 *    rays grow from the pack's mouth, turning from the pack's color to the
 *    rarity's. A click skips it.
 * 3. **The climax:** the core flares, the shake peaks, the sparkle (Rare and
 *    up), Epic's wash or Legendary's flash; the cards fly up out of the pack
 *    [0.14] s apart, the camera rises to them, and the pack sinks away.
 * 4. **The cards** bob until turned (a flip, chimes, sparks) and chosen. A
 *    repeat pays as it turns (`turned`, 56-custom-black-diamond-and-shop.md,
 *    section 23); one paid before the pack was closed comes back already
 *    turned.
 * 5. **Taking:** the kept cards come to the middle, bigger; the rest fall.
 *
 * Under reduced motion nothing bobs, flies or tears: the cards fade in face
 * down where they float, and turn with a fade.
 *
 * Lighter effects (63-phone-patch.md, section 3): the dust and light canvases
 * are half size (scaled once here, so the drawing is the same), with half the
 * motes and sparks and two fewer ribbons. The sounds, steps and timing don't
 * change.
 */
import { sfx, type SoundHandle } from '../../../audio/engine';
import { BALANCE } from '../../../config/balance';
import type { Rarity } from '../../../content/hikerLocks';
import {
  burst,
  drawFlash,
  drawMotes,
  drawRays,
  drawSparks,
  makeMotes,
  moteCount,
  rank,
  rarityRgb,
  rayColor,
  rise,
  type Rgb,
  type Spark,
} from './rays';
import { fromScreen, fromScreenBox } from '../../app/fromScreen';

const O = BALANCE.ui.shop.opening;

/** The stage, and where things sit on it (stage px). */
export const STAGE = { w: 1600, h: 1000 };
const POUCH = 560 / 900;
export const PACK = {
  w: O.packW,
  h: Math.round(O.packW / POUCH),
  x: Math.round(800 - O.packW / 2),
  y: 175,
};
/**
 * The dust and light canvases' share of the stage: whole, or with Lighter
 * effects half (800 × 500, scaled up by CSS; 63-phone-patch.md, section 3).
 */
export const canvasScale = (lighter: boolean): number =>
  lighter ? BALANCE.phone.lighter.canvasScale : 1;

/** A dust or light canvas's size in its own pixels. */
export const canvasSize = (lighter: boolean): { w: number; h: number } => ({
  w: Math.round(STAGE.w * canvasScale(lighter)),
  h: Math.round(STAGE.h * canvasScale(lighter)),
});

/** The tear line, as a share of the pack's height: just under the crimp. */
export const TEAR = 0.086;
/** How far the camera rises to the cards. */
export const CAM_END = 600;
/** Where the cards float (their middle, on screen once the camera has risen). */
const CARDS_Y = 400;

/** A card's box: n in a row, centered. */
export function cardLayout(n: number): { x: number; y: number; w: number; h: number }[] {
  const w = n >= 5 ? 196 : 232;
  const h = w * 1.4;
  const gap = n >= 5 ? 44 : 64;
  const total = n * w + (n - 1) * gap;
  return Array.from({ length: n }, (_, i) => ({
    x: 800 - total / 2 + i * (w + gap),
    y: -CAM_END + CARDS_Y - h / 2,
    w,
    h,
  }));
}

/** A clip-path cut along `y` % with a zigzag: the torn top, or the rest. */
export function zigzag(top: boolean, y: number, n = 14, amp = 0.7): string {
  const pts: string[] = [];
  for (let i = 0; i <= n; i++) pts.push(`${(i / n) * 100}% ${y + (i % 2 ? amp : -amp)}%`);
  return top
    ? `polygon(0% 0%, 100% 0%, ${[...pts].reverse().join(', ')})`
    : `polygon(${pts.join(', ')}, 100% 100%, 0% 100%)`;
}

export type ScenePhase =
  'idle' | 'shake' | 'autorip' | 'rays' | 'fly' | 'turn' | 'choose' | 'take' | 'gone';

export interface SceneEls {
  room: HTMLElement;
  world: HTMLElement;
  dim: HTMLElement;
  dust: HTMLCanvasElement;
  fx: HTMLCanvasElement;
  pack: HTMLElement;
  lid: HTMLElement;
  halo: HTMLElement;
  line: HTMLElement;
  prog: HTMLElement;
  dot: HTMLElement;
}

export interface CardEls {
  box: HTMLElement;
  flip: HTMLElement;
  glow: HTMLElement | null;
}

/** What the rip drew: each card's rarity, in its place, and which are already turned (paid repeats). */
export interface RipInfo {
  rarities: Rarity[];
  turned?: readonly boolean[];
}

export interface SceneHooks {
  /** The pack tears: draw its cards (null when there's no one to give; the pack stays put). */
  rip(): RipInfo | null;
  phase(p: ScenePhase): void;
  /** A card's elements, once React has drawn them. */
  card(i: number): CardEls | null;
  /** A card turned over (a click or REVEAL ALL): a repeat pays now (56, section 23). */
  turned?(i: number): void;
}

interface Card {
  rarity: Rarity;
  L: { x: number; y: number; w: number; h: number };
  start: { x: number; y: number };
  launch: number;
  spin: number;
  wobble: number;
  flipT: number | null;
  /** Turned before the pack was closed: it comes back face up. */
  pre?: true;
  pos: { x: number; y: number };
  from?: { x: number; y: number };
  to?: { x: number; y: number; s: number };
  fall?: number;
}

const ease = (x: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
const easeIO = (x: number) => {
  const v = Math.min(1, Math.max(0, x));
  return v < 0.5 ? 4 * v * v * v : 1 - Math.pow(-2 * v + 2, 3) / 2;
};
const clock = () => performance.now() / 1000;

/** The rarity chimes as a card turns: Rare 1, Epic 2, Legendary 4. */
const CHIMES: Readonly<Record<Rarity, readonly string[]>> = {
  common: [],
  rare: ['card.reveal.uncommon'],
  epic: ['card.reveal.uncommon', 'card.reveal.rare'],
  legendary: [
    'card.reveal.uncommon',
    'card.reveal.rare',
    'card.reveal.veryRare',
    'card.reveal.legendary',
  ],
};

export class Scene {
  private readonly els: SceneEls;
  private readonly hooks: SceneHooks;
  private readonly packRgb: Rgb;
  private readonly reduced: boolean;
  private readonly lighter: boolean;
  private readonly fx: CanvasRenderingContext2D | null;
  private readonly dust: CanvasRenderingContext2D | null;
  private readonly motes: ReturnType<typeof makeMotes>;
  private raf = 0;
  private stopped = false;
  private last = clock();
  private t0 = clock();

  phase: ScenePhase = 'idle';
  private best: Rarity = 'common';
  private cards: Card[] = [];
  private turned = 0;
  private ripAt = 0;
  private launchAt = 0;
  private flyAt = 0;
  private camAt = 0;
  private camFrom = 0;
  private cam = 0;
  private shake = 0;
  private shakeAt = 0;
  private autoAt = 0;
  private flareAt = 0;
  private climaxed = false;
  private ripSound = false;
  private takeAt = 0;
  private burstDone = false;
  private packDy = 0;
  private sparks: Spark[] = [];
  private lid = { x: 0, y: 0, r: 0, vx: 0, vy: 0, vr: 0, on: false };
  private swipe: { min: number; max: number; nearTop: boolean; moved: boolean } | null = null;
  private choir: SoundHandle | null = null;

  constructor(
    els: SceneEls,
    hooks: SceneHooks,
    {
      packColor,
      reduced,
      lighter = false,
    }: { packColor: Rgb; reduced: boolean; lighter?: boolean },
  ) {
    this.els = els;
    this.hooks = hooks;
    this.packRgb = packColor;
    this.reduced = reduced;
    this.lighter = lighter;
    this.motes = makeMotes(moteCount(lighter));
    this.fx = els.fx.getContext('2d');
    this.dust = els.dust.getContext('2d');
    // Lighter: the canvases are smaller (PackRip sizes them); everything is still drawn in stage px.
    // Set, not multiplied: a second Scene on the same canvas (React's StrictMode builds it twice
    // in dev) must not scale it again.
    const k = canvasScale(lighter);
    this.fx?.setTransform(k, 0, 0, k, 0, 0);
    this.dust?.setTransform(k, 0, 0, k, 0, 0);
    els.room.addEventListener('pointerdown', this.down);
    els.room.addEventListener('pointermove', this.move);
    els.room.addEventListener('pointerup', this.up);
    els.room.addEventListener('pointercancel', this.up);
    this.raf = requestAnimationFrame(this.frame);
  }

  stop(): void {
    this.stopped = true;
    cancelAnimationFrame(this.raf);
    this.choir?.stop(O.skipFadeSec);
    this.choir = null;
    const r = this.els.room;
    r.removeEventListener('pointerdown', this.down);
    r.removeEventListener('pointermove', this.move);
    r.removeEventListener('pointerup', this.up);
    r.removeEventListener('pointercancel', this.up);
  }

  private setPhase(p: ScenePhase): void {
    this.phase = p;
    this.hooks.phase(p);
  }

  /** Stage px from a pointer. */
  private toStage(e: PointerEvent): { x: number; y: number } {
    const r = fromScreenBox(this.els.room.getBoundingClientRect());
    const k = r.width / STAGE.w || 1;
    const p = fromScreen(e.clientX, e.clientY);
    return { x: (p.x - r.left) / k, y: (p.y - r.top) / k };
  }

  private readonly down = (e: PointerEvent): void => {
    if (this.phase === 'idle') {
      const p = this.toStage(e);
      const onPack =
        p.x > PACK.x - 20 &&
        p.x < PACK.x + PACK.w + 20 &&
        p.y > PACK.y - 30 &&
        p.y < PACK.y + PACK.h;
      if (!onPack) return;
      this.swipe = { min: p.x, max: p.x, nearTop: p.y < PACK.y + PACK.h * 0.28, moved: false };
      sfx('shop.crinkle');
      try {
        this.els.room.setPointerCapture(e.pointerId);
      } catch {
        // A synthetic pointer: no capture.
      }
    } else if (this.phase === 'rays' || this.phase === 'fly') {
      this.skip();
    }
  };

  private readonly move = (e: PointerEvent): void => {
    const sw = this.swipe;
    if (this.phase !== 'idle' || !sw) return;
    const p = this.toStage(e);
    sw.min = Math.min(sw.min, p.x);
    sw.max = Math.max(sw.max, p.x);
    if (sw.max - sw.min > 12) sw.moved = true;
    if (!sw.nearTop || !sw.moved || this.reduced) return;
    const a = Math.max(PACK.x, sw.min);
    const b = Math.min(PACK.x + PACK.w, sw.max);
    this.els.prog.style.left = `${a}px`;
    this.els.prog.style.width = `${Math.max(0, b - a)}px`;
    // The tear's sound starts as the tear does, not when it finishes.
    if (!this.ripSound && b - a >= PACK.w * O.ripSoundShare) {
      this.ripSound = true;
      sfx('shop.rip');
    }
    if (b - a >= PACK.w * O.ripShare) {
      this.swipe = null;
      this.rip();
    }
  };

  private readonly up = (): void => {
    const sw = this.swipe;
    if (this.phase !== 'idle' || !sw) return;
    this.swipe = null;
    this.els.prog.style.width = '0px';
    if (!sw.moved || this.reduced) this.ripByKey();
    else this.ripSound = false;
  };

  /** A click or Enter: the pack shakes, then tears itself along the line. */
  ripByKey(): void {
    if (this.phase !== 'idle') return;
    if (this.reduced) {
      this.rip();
      return;
    }
    this.shakeAt = clock();
    this.setPhase('shake');
  }

  private rip(): void {
    const info = this.hooks.rip();
    if (!info) {
      this.setPhase('gone');
      return;
    }
    const now = clock();
    this.best = info.rarities.reduce<Rarity>((m, r) => (rank(r) > rank(m) ? r : m), 'common');
    this.cards = info.rarities.map((rarity, i) => ({
      rarity,
      L: { x: 0, y: 0, w: 0, h: 0 },
      start: { x: 0, y: 0 },
      launch: 0,
      spin: 0,
      wobble: Math.random() * Math.PI * 2,
      // A card turned before comes back face up (turned long ago).
      flipT: info.turned?.[i] ? now - 60 : null,
      ...(info.turned?.[i] ? { pre: true as const } : {}),
      pos: { x: 0, y: 0 },
    }));
    this.turned = this.cards.filter((c) => c.pre).length;
    this.ripAt = now;
    const { line, dot, prog } = this.els;
    line.style.opacity = '0';
    dot.style.opacity = '0';
    prog.style.opacity = '0';
    if (!this.ripSound) {
      this.ripSound = true;
      sfx('shop.rip');
    }
    // The choir for the best card swells to its climax, when the cards fly.
    this.choir = sfx(`shop.choir.${this.best}`, { rate: 1 });
    if (this.reduced) {
      this.els.pack.style.opacity = '0';
      this.els.halo.style.opacity = '0';
      this.launchAt = now;
      this.setPhase('rays');
      return;
    }
    Object.assign(this.lid, { on: true, vx: 220 + Math.random() * 80, vy: -620, vr: 260 });
    this.shake = O.build[this.best].shake * 0.3;
    this.launchAt = now + O.build[this.best].sec;
    this.setPhase('rays');
  }

  /** Straight to the floating cards (a click during the rays). */
  skip(): void {
    if (this.phase === 'rays') {
      this.choir?.stop(O.skipFadeSec);
      this.choir = null;
      this.ripAt -= 10;
      this.launch();
    }
    if (this.phase !== 'fly') return;
    const past = clock() - 5;
    for (const c of this.cards) c.launch = past;
    this.camAt = past;
  }

  private launch(): void {
    const now = clock();
    this.flyAt = now;
    const L = cardLayout(this.cards.length);
    const mouth = { x: PACK.x + PACK.w / 2, y: PACK.y + PACK.h * TEAR };
    this.camFrom = this.cam;
    this.camAt = now;
    if (!this.reduced) sfx('map.pan', { delay: 0.1 });
    this.cards.forEach((c, i) => {
      const l = L[i]!;
      c.L = l;
      c.start = { x: mouth.x - l.w / 2, y: mouth.y - l.h / 2 };
      c.launch = now + i * O.cardGapSec;
      c.spin = (Math.random() < 0.5 ? -1 : 1) * (14 + Math.random() * 10);
      c.pos = { x: l.x, y: l.y };
      if (this.reduced) return;
      const delay = i * O.cardGapSec;
      sfx('bike.whoosh', { delay, volume: 0.6 });
      sfx('card.deal', { delay: delay + 0.05, volume: 0.7 });
    });
    if (this.reduced) {
      this.cam = CAM_END;
      for (const c of this.cards) c.launch = now - 5;
    }
    this.setPhase('fly');
  }

  /** Turns card `i` over. */
  flip(i: number): void {
    const c = this.cards[i];
    if (!c || c.flipT !== null || this.phase !== 'turn') return;
    c.flipT = clock();
    sfx('card.flip');
    CHIMES[c.rarity].forEach((id, k) => sfx(id, { delay: 0.16 + k * 0.16, volume: 0.7 }));
    if (!this.reduced) {
      burst(this.sparks, c.pos.x + c.L.w / 2, c.pos.y + c.L.h / 2, c.rarity, 1, this.lighter);
      const s = O.build[c.rarity].shake;
      if (s) this.shake = Math.max(this.shake, s * 0.6);
    }
    const els = this.hooks.card(i);
    if (els && this.reduced) els.box.dataset.turned = '';
    setTimeout(() => {
      if (els) els.box.dataset.done = '';
    }, 260);
    this.hooks.turned?.(i);
    this.turned++;
    if (this.turned === this.cards.length)
      setTimeout(() => {
        if (!this.stopped) this.setPhase('choose');
      }, 700);
  }

  /** REVEAL ALL: the rest turn over, one after another. */
  revealAll(): void {
    let k = 0;
    this.cards.forEach((c, i) => {
      if (c.flipT !== null) return;
      setTimeout(() => {
        if (!this.stopped) this.flip(i);
      }, k++ * 260);
    });
  }

  /** The kept cards come to the middle, bigger; the rest fall away. */
  take(kept: readonly number[]): void {
    this.takeAt = clock();
    const n = kept.length;
    kept.forEach((i, k) => {
      const c = this.cards[i];
      if (!c) return;
      const w = c.L.w * 1.25;
      const h = c.L.h * 1.25;
      c.from = { ...c.pos };
      c.to = {
        x: 800 - (n * w + (n - 1) * 60) / 2 + k * (w + 60),
        y: -CAM_END + 560 - h / 2,
        s: 1.25,
      };
    });
    this.cards.forEach((c, i) => {
      if (!kept.includes(i)) c.fall = this.takeAt;
    });
    this.setPhase('take');
  }

  private readonly frame = (): void => {
    if (this.stopped) return;
    this.raf = requestAnimationFrame(this.frame);
    const T = clock();
    const dt = Math.min(0.05, T - this.last);
    this.last = T;
    const t = T - this.t0;
    const { world, dim, pack, line, prog, dot, lid, halo } = this.els;

    // The camera rises to the cards.
    if (this.camAt && !this.reduced)
      this.cam = this.camFrom + (CAM_END - this.camFrom) * easeIO((T - this.camAt) / 1.25);
    let sx = 0;
    let sy = 0;
    if (this.shake > 0.2) {
      sx = (Math.random() - 0.5) * this.shake * 2;
      sy = (Math.random() - 0.5) * this.shake * 2;
      this.shake *= 0.92;
    }
    world.style.transform = `translate(${sx}px, ${this.cam + sy}px)`;
    // The room: the Trading Post's background dimmed, a little brighter under the rays.
    const lit = BALANCE.ui.shop.background.openDim + (this.phase === 'rays' ? 0.12 : 0);
    dim.style.opacity = String(1 - lit);
    if (this.dust && !this.reduced) drawMotes(this.dust, this.motes, t, this.cam);

    // The pack.
    if (this.phase === 'idle' || this.phase === 'shake') {
      let bob = this.reduced ? 0 : Math.sin(t * 2.2) * 7;
      let rot = -3 + (this.reduced ? 0 : Math.sin(t * 1.3) * 1.2);
      if (this.phase === 'shake') {
        const k = (T - this.shakeAt) / 0.45;
        rot += Math.sin(k * 40) * 5 * (1 - k * 0.5);
        bob += Math.sin(k * 33) * 4;
        if (k >= 1) {
          this.autoAt = T;
          if (!this.ripSound) {
            this.ripSound = true;
            sfx('shop.rip');
          }
          this.setPhase('autorip');
        }
      }
      pack.style.transform = `translateY(${bob}px) rotate(${rot}deg)`;
      line.style.transform = prog.style.transform = `translateY(${bob}px)`;
      const k = (t * 0.6) % 1.4;
      dot.style.left = `${PACK.x + 20 + Math.min(1, k) * (PACK.w - 40)}px`;
      dot.style.top = `${PACK.y + PACK.h * TEAR + bob}px`;
      // The swipe hint sweeps until the player starts tearing.
      dot.style.opacity = k < 1 && !this.reduced && !this.swipe?.moved ? '0.9' : '0';
    }
    if (this.phase === 'autorip') {
      const k = (T - this.autoAt) / 0.28;
      prog.style.left = `${PACK.x}px`;
      prog.style.width = `${Math.min(1, k) * PACK.w}px`;
      dot.style.opacity = '0';
      if (k >= 1) this.rip();
    }
    if (this.lid.on) {
      const L = this.lid;
      L.vy += 1400 * dt;
      L.x += L.vx * dt;
      L.y += L.vy * dt;
      L.r += L.vr * dt;
      lid.style.transform = `translate(${L.x}px, ${L.y}px) rotate(${L.r}deg)`;
      lid.style.opacity = String(Math.max(0, 1 - (L.y + 200) / 900));
    }
    if (this.ripAt && !this.reduced) {
      // The pack jolts, then holds still under its rays; once the cards fly it sinks away.
      const k = T - this.ripAt;
      const jolt = Math.exp(-k * 7) * Math.sin(k * 40) * 6;
      const sink = this.flyAt ? Math.pow(Math.max(0, T - this.flyAt - 0.25), 1.6) * 70 : 0;
      this.packDy = jolt + sink;
      pack.style.transform = `translateY(${this.packDy}px) rotate(${-3 + jolt * 0.4}deg)`;
      halo.style.opacity = String(Math.max(0, 1 - k * 1.5));
    }

    // The light.
    const fx = this.fx;
    if (fx) {
      fx.clearRect(0, 0, STAGE.w, STAGE.h);
      if (this.ripAt && !this.reduced && this.phase !== 'take') {
        const k = T - this.ripAt;
        const sec = O.build[this.best].sec;
        if (!this.climaxed && k >= sec) {
          this.climaxed = true;
          this.flareAt = T;
          this.shake = Math.max(this.shake, O.build[this.best].shake * 1.3);
          if (this.best !== 'common') sfx('shop.sparkle', { volume: 0.8 + rank(this.best) * 0.1 });
        }
        if (this.phase === 'rays' && O.build[this.best].shake) {
          const b = Math.min(1, k / sec);
          this.shake = Math.max(this.shake, O.build[this.best].shake * 0.55 * b * b);
        }
        const color = rayColor(this.packRgb, rarityRgb(this.best), k, sec);
        const mouth = {
          x: PACK.x + PACK.w / 2 + sx,
          y: PACK.y + PACK.h * TEAR + this.cam + sy - 4 + this.packDy,
        };
        drawRays(fx, {
          t: k,
          ...mouth,
          best: this.best,
          color,
          fade: this.phase === 'rays' ? 1 : Math.max(0, 1 - (T - this.flyAt) / 0.9),
          flare: this.flareAt ? Math.exp(-(T - this.flareAt) * 3.5) : 0,
          lighter: this.lighter,
        });
        if (this.phase === 'rays' && Math.random() < 0.9)
          rise(this.sparks, mouth.x - sx, mouth.y - sy - this.cam, this.best, color, this.lighter);
        if (this.flareAt) drawFlash(fx, this.best, T - this.flareAt, STAGE.w, STAGE.h);
      }
      this.sparks = drawSparks(fx, this.sparks, dt, sx, this.cam + sy);
    }
    if (this.phase === 'rays' && T >= this.launchAt) this.launch();

    // The cards.
    let home = this.cards.length > 0;
    this.cards.forEach((c, i) => {
      const els = this.hooks.card(i);
      if (!els || !c.L.w) {
        home = false;
        return;
      }
      if (c.pre && els.box.dataset.done === undefined) {
        els.box.dataset.done = '';
        els.box.dataset.turned = '';
      }
      const k = (T - c.launch) / O.flySec;
      let x = c.L.x;
      let y = c.L.y;
      let rot = 0;
      let sc = 1;
      let opacity = 1;
      if (this.reduced) {
        opacity = 1;
      } else if (k < 1) {
        home = false;
        if (k < 0) {
          els.box.style.opacity = '0';
          return;
        }
        opacity = Math.min(1, k * 6);
        const e = ease(k);
        // Up out of the pack, over the top a little, and settle.
        const cx1 = c.start.x + (c.L.x - c.start.x) * 0.15;
        const cy1 = c.start.y - 520;
        x = (1 - e) * (1 - e) * c.start.x + 2 * (1 - e) * e * cx1 + e * e * c.L.x;
        y = (1 - e) * (1 - e) * c.start.y + 2 * (1 - e) * e * cy1 + e * e * c.L.y;
        rot = c.spin * (1 - e);
        sc = 0.35 + 0.65 * e;
      } else {
        const h = T - c.launch - O.flySec;
        const settle = Math.min(1, h * 2);
        y = c.L.y + Math.sin(h * 2.1 + c.wobble) * O.bobPx * settle;
        rot = Math.sin(h * 1.4 + c.wobble) * 1.4 * settle;
      }
      if (this.phase === 'take') {
        const q = easeIO((T - this.takeAt) / (this.reduced ? 0.01 : 0.7));
        if (c.to && c.from) {
          x = c.from.x + (c.to.x - c.from.x) * q;
          y = c.from.y + (c.to.y - c.from.y) * q;
          if (!this.reduced) y += Math.sin(T * 2 + c.wobble) * O.bobPx * q;
          sc = 1 + (c.to.s - 1) * q;
          rot = 0;
        } else if (c.fall !== undefined) {
          const f = T - c.fall;
          if (this.reduced) {
            opacity = Math.max(0, 1 - f * 3);
          } else {
            y = c.pos.y + f * f * 900;
            x = c.pos.x;
            rot = c.spin * f * 3;
            opacity = Math.max(0, 1 - f * 1.6);
          }
        }
      }
      if (this.phase !== 'take' || c.fall === undefined) c.pos = { x, y };
      if (c.flipT !== null && !this.reduced) {
        const f = Math.min(1, (T - c.flipT) / O.turnSec);
        sc *= 1 + Math.sin(f * Math.PI) * 0.1;
        els.flip.style.transform = `rotateY(${easeIO(f) * 180}deg)`;
      }
      els.box.style.opacity = String(opacity);
      els.box.style.transform = `translate(${x}px, ${y}px) rotate(${rot}deg) scale(${sc})`;
      const g = O.glow[c.rarity];
      if (els.glow && g) {
        const seen = O.glowBeforeTurn
          ? 1
          : c.flipT !== null
            ? Math.min(1, (T - c.flipT) / O.turnSec)
            : 0;
        const arrive = this.reduced ? 1 : Math.min(1, Math.max(0, (T - c.launch) / O.flySec));
        const pulse = this.reduced ? 0 : g.amp * Math.sin(T * g.speed + c.wobble);
        els.glow.style.opacity = String((g.a + pulse) * seen * arrive);
      }
    });
    if (this.phase === 'fly' && home && (this.reduced || T - this.camAt > 1.2)) {
      this.setPhase('turn');
      // Every card came back turned: straight on to choosing.
      if (this.turned === this.cards.length)
        setTimeout(() => {
          if (!this.stopped) this.setPhase('choose');
        }, 700);
    }
    if (this.phase === 'take' && !this.burstDone && T - this.takeAt > 0.65) {
      this.burstDone = true;
      if (!this.reduced)
        this.cards.forEach((c) => {
          if (c.to)
            burst(
              this.sparks,
              c.to.x + (c.L.w * 1.25) / 2,
              c.to.y + (c.L.h * 1.25) / 2,
              c.rarity,
              2,
              this.lighter,
            );
        });
    }
  };
}
