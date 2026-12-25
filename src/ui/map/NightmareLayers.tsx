/**
 * The Nightmare Lands on the map (56-custom-black-diamond-and-shop.md,
 * sections 11.3, 11.4 and 14):
 *
 * - **Area lines:** a bold dashed ember line across the map at the first row
 *   of each new area, above the land and under the tiles, with its sign at
 *   the left end (`AREA 2 · THE EMBERS · TIER IV`; the trailhead's row has
 *   the first area's).
 * - **Fire:** a layer over the painted land. The Blaze's burning stamps
 *   flicker, embers drift up from them, and the ground near them glows; the
 *   Embers have a few embers; the Ashes a little ash in the wind. Still under
 *   reduced motion.
 * - **Smog:** a drifting warm grey-brown haze over the map, thinning to
 *   clear around the clear tiles. It rolls in and lifts over [2] s.
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { BannerWords } from './areaLook';
import { asset } from '../../config/assets';
import { BALANCE } from '../../config/balance';
import type { Section } from '../../engine';
import { HEX, type Bounds, type Point } from './mapLayout';
import { usePlacer } from './illustrated/geometryContext';
import { maskAt, type MaskGrid } from './illustrated/land/mask';
import type { Stamp } from './illustrated/land/features';
import { bannerScale } from '../stage/popupScale';
import { usePhoneStage, useStageSize } from '../stage/StageContext';
import styles from './NightmareLayers.module.css';

const N = BALANCE.ui.nightmare;
/** How far past the map's edges the lines and the haze reach. */
const MARGIN = 2400;

/** Each row's mean height on the map, and the edge between a row and the one below it. */
function useRowEdges(section: Section) {
  const place = usePlacer(section);
  return useMemo(() => {
    const sums = new Map<number, { y: number; n: number }>();
    let minX = Infinity;
    for (const t of Object.values(section.tiles)) {
      const c = place.center(t);
      const s = sums.get(t.row) ?? { y: 0, n: 0 };
      sums.set(t.row, { y: s.y + c.y, n: s.n + 1 });
      minX = Math.min(minX, c.x);
    }
    const y = (r: number) => {
      const s = sums.get(r);
      return s ? s.y / s.n : undefined;
    };
    const y0 = y(0) ?? 0;
    const gap = Math.abs(y0 - (y(1) ?? y0 - HEX.h));
    const rowY = (r: number) => y(r) ?? y0 - gap * r;
    /** The edge just below row r (between r − 1 and r). */
    const below = (r: number) => (r <= 0 ? rowY(0) + gap / 2 : (rowY(r - 1) + rowY(r)) / 2);
    return { below, minX, gap };
  }, [section, place]);
}

export interface AreaMark {
  row: number;
  area: number;
  sign: string;
}

/**
 * The dashed ember lines at each new area (`part="lines"`, under the tiles),
 * or their signs (`part="signs"`, drawn after the storm so its TOMORROW line
 * never runs through a sign's words).
 */
export function AreaLines({
  section,
  bounds,
  marks,
  part,
  onSheet = false,
}: {
  section: Section;
  bounds: Bounds;
  marks: readonly AreaMark[];
  part: 'lines' | 'signs';
  /** The Illustrated map: the lines end at the sheet's edges, not out over the table. */
  onSheet?: boolean;
}) {
  const { below, minX } = useRowEdges(section);
  const margin = onSheet ? 0 : MARGIN;
  const left = bounds.minX - margin;
  const width = bounds.maxX - bounds.minX + margin * 2;
  return (
    <div
      className={part === 'signs' ? `${styles.areas} ${styles.areaSigns}` : styles.areas}
      style={{ left, width }}
      aria-hidden="true"
    >
      {marks.map((m) =>
        part === 'lines' ? (
          <div
            key={m.row}
            className={styles.areaLine}
            data-first={m.row === 0 || undefined}
            style={{ top: below(m.row) }}
          />
        ) : (
          <div key={m.row} className={styles.areaSignRow} style={{ top: below(m.row) }}>
            <span className={styles.areaSign} style={{ left: minX - left - HEX.w / 2 }}>
              {m.sign}
            </span>
          </div>
        ),
      )}
    </div>
  );
}

// ── Fire ─────────────────────────────────────────────────────────────────────

/** Stamps that burn in the Blaze (rock and peaks don't). */
const BURNS = new Set(['conifer', 'leafy-tree', 'autumn-tree', 'bush']);
/** Canvas pixels per world pixel: the fire is small, so half size is plenty. */
const RES = 0.5;

interface Source {
  x: number;
  y: number;
  h: number;
  area: number;
  /** Its own phase, so flames don't move together. */
  ph: number;
}

interface Ember {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  ash: boolean;
}

/** A small seeded random, so the same land picks the same burning stamps. */
function seeded(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export interface FireLand {
  x0: number;
  y0: number;
  width: number;
  height: number;
  stamps: readonly Stamp[];
}

/**
 * The moving fire over the land. `areaAt` says which area a world height is
 * in; `mask` (the land's paint) keeps the fire off paper that isn't painted.
 */
export function FireLayer({
  land,
  areaAt,
  mask,
  reduced,
  paused = false,
}: {
  land: FireLand;
  areaAt(y: number): number;
  mask?: { grid?: MaskGrid; version: number };
  reduced: boolean;
  /** Something covers the map: the fire holds its last frame (75-phone-memory-for-real.md, section 5). */
  paused?: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const sources = useMemo(() => {
    const rand = seeded(Math.round(land.x0 * 7 + land.y0 * 13 + land.stamps.length));
    const out: Source[] = [];
    for (const s of land.stamps) {
      if (!BURNS.has(s.kind)) continue;
      const area = areaAt(s.y);
      // Every burning stamp in the Blaze; a few in the Embers; none in the Ashes.
      const share = area >= 2 ? 1 : area === 1 ? N.embersShare : 0;
      if (rand() >= share) continue;
      out.push({ x: s.x, y: s.y - s.h * 0.55, h: s.h, area, ph: rand() * 6.28 });
    }
    return out.slice(0, N.maxSources);
  }, [land, areaAt]);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const rand = seeded(17);
    const embers: Ember[] = [];
    const painted = (x: number, y: number) => !mask?.grid || maskAt(mask.grid, x, y) > 0.5;
    let flick = 0;
    let lastFlick = -Infinity;
    const draw = (t: number) => {
      if (t - lastFlick >= N.flickerSec * 1000) {
        flick += 1;
        lastFlick = t;
      }
      ctx.setTransform(RES, 0, 0, RES, -land.x0 * RES, -land.y0 * RES);
      ctx.clearRect(land.x0, land.y0, land.width, land.height);
      const pulse = reduced ? 0.5 : 0.5 + 0.5 * Math.sin((t / 1000 / N.glowSec) * Math.PI * 2);
      for (const s of sources) {
        if (!painted(s.x, s.y)) continue;
        if (s.area >= 2) {
          // The ground glows near the fire.
          const r = s.h * 0.9;
          const g = ctx.createRadialGradient(s.x, s.y + s.h * 0.4, 0, s.x, s.y + s.h * 0.4, r);
          g.addColorStop(0, `rgba(255,120,40,${0.16 + 0.12 * pulse})`);
          g.addColorStop(1, 'rgba(255,120,40,0)');
          ctx.fillStyle = g;
          ctx.fillRect(s.x - r, s.y + s.h * 0.4 - r, r * 2, r * 2);
          // A flame, a little taller or shorter each flicker.
          const k = reduced ? 1 : 0.8 + 0.35 * Math.abs(Math.sin(flick * 1.7 + s.ph));
          flame(ctx, s.x, s.y, s.h * 0.32, s.h * 0.55 * k);
        } else {
          // The Embers: a stump's glow.
          ctx.fillStyle = `rgba(255,110,40,${0.35 + 0.3 * pulse})`;
          ctx.beginPath();
          ctx.arc(s.x, s.y + s.h * 0.4, Math.max(1.5, s.h * 0.06), 0, Math.PI * 2);
          ctx.fill();
        }
      }
      for (const e of embers) {
        const a = Math.max(0, Math.min(1, e.life / e.max)) * (e.ash ? 0.5 : 0.95);
        ctx.fillStyle = e.ash ? `rgba(196,190,186,${a})` : `rgba(255,${150 + 60 * a},70,${a})`;
        ctx.fillRect(e.x - 1, e.y - 1, e.ash ? 2.5 : 2, e.ash ? 2.5 : 2);
      }
    };
    if (reduced) {
      draw(0);
      return;
    }
    if (paused) return;
    let frame = 0;
    let last = 0;
    const loop = (t: number) => {
      const dt = Math.min(0.05, last ? (t - last) / 1000 : 0);
      last = t;
      // New embers from the fire, and ash in the wind over the Ashes.
      for (const s of sources) {
        const rate = s.area >= 2 ? N.blazeEmbersPerSec : N.embersPerSec;
        if (rand() < rate * dt && painted(s.x, s.y)) {
          embers.push({
            x: s.x + (rand() - 0.5) * s.h * 0.3,
            y: s.y - s.h * 0.3,
            vx: (rand() - 0.5) * 8,
            vy: -(14 + rand() * 18),
            life: 0,
            max: 1.6 + rand() * 1.6,
            ash: false,
          });
        }
      }
      if (rand() < N.ashPerSec * dt) {
        const x = land.x0 + rand() * land.width;
        const y = land.y0 + rand() * land.height;
        if (areaAt(y) === 0 && painted(x, y)) {
          embers.push({
            x,
            y,
            vx: 18 + rand() * 12,
            vy: 3 + rand() * 4,
            life: 0,
            max: 4 + rand() * 3,
            ash: true,
          });
        }
      }
      for (const e of embers) {
        e.life += dt;
        e.x += e.vx * dt;
        e.y += e.vy * dt;
      }
      for (let i = embers.length - 1; i >= 0; i--)
        if (embers[i]!.life >= embers[i]!.max) embers.splice(i, 1);
      if (embers.length > N.maxEmbers) embers.splice(0, embers.length - N.maxEmbers);
      draw(t);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [sources, land, reduced, mask, areaAt, paused]);

  return (
    <canvas
      ref={ref}
      className={styles.fire}
      width={Math.ceil(land.width * RES)}
      height={Math.ceil(land.height * RES)}
      style={{ left: land.x0, top: land.y0, width: land.width, height: land.height }}
      aria-hidden="true"
    />
  );
}

/** The fire for the map: which area a height is in, from the area lines. */
export function AreaFire({
  section,
  marks,
  land,
  mask,
  reduced,
  paused = false,
}: {
  section: Section;
  marks: readonly AreaMark[];
  land: FireLand;
  mask?: { grid?: MaskGrid; version: number };
  reduced: boolean;
  paused?: boolean;
}) {
  const { below } = useRowEdges(section);
  const edges = marks.filter((m) => m.row > 0).map((m) => ({ y: below(m.row), area: m.area }));
  const key = edges.map((e) => `${Math.round(e.y)}:${e.area}`).join(',');
  // Rows go up the map: above a line (a smaller y) is that line's area or later.
  const areaAt = useCallback(
    (y: number) => edges.reduce((a, e) => (y < e.y ? Math.max(a, e.area) : a), 0),
    // The lines' places say when it changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key],
  );
  return (
    <FireLayer
      land={land}
      areaAt={areaAt}
      reduced={reduced}
      paused={paused}
      {...(mask ? { mask } : {})}
    />
  );
}

/** A small flame: a teardrop of deep red, orange and a yellow heart. */
function flame(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  const layers: [string, number][] = [
    ['rgba(196,58,26,0.85)', 1],
    ['rgba(255,138,42,0.9)', 0.7],
    ['rgba(255,224,138,0.95)', 0.38],
  ];
  for (const [color, k] of layers) {
    const fw = w * k;
    const fh = h * k;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, y - fh);
    ctx.quadraticCurveTo(x + fw * 0.9, y - fh * 0.35, x + fw * 0.5, y);
    ctx.quadraticCurveTo(x, y + fw * 0.35, x - fw * 0.5, y);
    ctx.quadraticCurveTo(x - fw * 0.9, y - fh * 0.35, x, y - fh);
    ctx.fill();
  }
}

// ── Smog ─────────────────────────────────────────────────────────────────────

/** The haze's mask: opaque everywhere but feathered holes around the clear tiles. */
function holesMask(bounds: Bounds, holes: readonly Point[]): string | undefined {
  if (typeof document === 'undefined') return undefined;
  const scale = 1 / 8;
  const w = Math.max(1, Math.ceil((bounds.maxX - bounds.minX + MARGIN * 2) * scale));
  const h = Math.max(1, Math.ceil((bounds.maxY - bounds.minY + MARGIN * 2) * scale));
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) return undefined;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'destination-out';
  const r = (HEX.h / 2) * scale;
  const feather = (HEX.h / 3) * scale;
  for (const p of holes) {
    const x = (p.x - bounds.minX + MARGIN) * scale;
    const y = (p.y - bounds.minY + MARGIN) * scale;
    const g = ctx.createRadialGradient(x, y, r, x, y, r + feather);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r - feather, y - r - feather, (r + feather) * 2, (r + feather) * 2);
  }
  return c.toDataURL();
}

/**
 * The smog's haze. `on` rolls it in or lifts it ([2] s); `clear` are the
 * clear tiles, where it thins away; `cool` is the cooler grey for a biome
 * that isn't burned (Custom's twist).
 */
export function SmogLayer({
  bounds,
  clear,
  on,
  reduced,
  cool = false,
}: {
  bounds: Bounds;
  clear: readonly Point[];
  on: boolean;
  reduced: boolean;
  cool?: boolean;
}) {
  const key = clear.map((p) => `${Math.round(p.x)},${Math.round(p.y)}`).join(' ');
  // The holes move only when the clear tiles do (their places say so).
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const mask = useMemo(() => holesMask(bounds, clear), [key, bounds]);
  const left = bounds.minX - MARGIN;
  const top = bounds.minY - MARGIN;
  const width = bounds.maxX - bounds.minX + MARGIN * 2;
  const height = bounds.maxY - bounds.minY + MARGIN * 2;
  const masked = mask
    ? {
        maskImage: `url(${mask})`,
        WebkitMaskImage: `url(${mask})`,
        maskSize: '100% 100%',
        WebkitMaskSize: '100% 100%',
      }
    : {};
  return (
    <div
      className={styles.smog}
      data-on={on || undefined}
      data-cool={cool || undefined}
      data-still={reduced || undefined}
      style={{
        left,
        top,
        width,
        height,
        transitionDuration: reduced ? '0s' : `${N.smogFadeSec}s`,
        ...masked,
      }}
      aria-hidden="true"
    >
      <div
        className={styles.smogDrift}
        style={{
          backgroundImage: `url(${asset('map/storm/storm-field.png')})`,
          animationDuration: `${N.smogDriftSec}s`,
        }}
      />
    </div>
  );
}

/**
 * Going deeper (56, section 11.3): when the first hiker reaches a new area,
 * a banner over the map for [6] s. `event` is the latest `areaReached`
 * (its id, area and tier); one already there when the screen opens (a
 * reload) doesn't show again.
 */
export function AreaBanner({
  event,
  hold,
  top,
}: {
  /** A new area's or Endless's next loop's words (`lastBanner`). */
  event: BannerWords | undefined;
  hold: boolean;
  /** On the phone stage: its top, under the top row (70-phone-hike.md, section 3). */
  top?: number;
}) {
  const [seen, setSeen] = useState(() => event?.id ?? 0);
  const fresh = !!event && event.id > seen;
  useEffect(() => {
    if (!fresh || hold || !event) return;
    const timer = window.setTimeout(() => setSeen(event.id), N.bannerSec * 1000);
    return () => window.clearTimeout(timer);
  }, [fresh, hold, event]);
  // On the phone stage, wider than the stage less [32] px: scaled down to fit (70, section 3).
  const phone = usePhoneStage();
  const stage = useStageSize();
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const shown = fresh && !hold && !!event;
  useLayoutEffect(() => {
    const el = box.current;
    if (!phone || !shown || !el) return;
    setScale(bannerScale(el.offsetWidth, stage.width));
  }, [phone, shown, event, stage.width]);
  // On a phone it covers the wheel: a tap anywhere ends it sooner (and still does what it does).
  useEffect(() => {
    if (!phone || !shown || !event) return;
    const tap = () => setSeen(event.id);
    window.addEventListener('pointerdown', tap, true);
    return () => window.removeEventListener('pointerdown', tap, true);
  }, [phone, shown, event]);
  if (!fresh || hold || !event) return null;
  return (
    <div
      ref={box}
      className={styles.banner}
      data-phone={phone || undefined}
      role="status"
      {...(phone
        ? {
            style: {
              ...(top !== undefined ? { top } : {}),
              ...(scale < 1 ? { scale: `${scale}`, transformOrigin: '0 0' } : {}),
            },
          }
        : {})}
    >
      <div className={styles.bannerTitle}>{event.title}</div>
      <div className={styles.bannerLine}>{event.line}</div>
      {event.heal && <div className={styles.bannerHeal}>{event.heal}</div>}
    </div>
  );
}
