/**
 * Night on the map (36-phase-12b.md, section 4): a deep navy darkness over
 * the land, paths and tiles (under the tokens and all the UI), with soft
 * pools of light cut through it: a lantern on each tile with hikers and the
 * campfire, or (the Night light setting, 39-phase-12c.md #17) each hiker's
 * headlamp beam pointing at the mouse, or at the last tap on touch; Red
 * headlamps are the same in red.
 * One canvas the size of the view, placed in the world so it sits between
 * the tiles and the tokens; it redraws when the map moves (on each frame of a
 * pan, from the live camera: 68, section 2), and [12] times a second for the
 * flicker. Reduced motion: no flicker.
 */
import { useEffect, useLayoutEffect, useRef } from 'react';
import { BALANCE } from '../../config/balance';
import type { NightLight } from '../app/lookSettings';
import { useReducedMotion } from '../app/useReducedMotion';
import type { StageBox } from '../stage/fitStage';
import { useMapBox, useStage } from '../stage/StageContext';
import { coverSize, onCameraFrame, placeCover, stageCover, type CameraStore } from './cameraStore';
import { worldToStage, type Bounds, type Camera } from './mapLayout';
import { flicker, type LightPool } from './nightPools';
import styles from './MapView.module.css';
import { fromScreen } from '../app/fromScreen';

const N = BALANCE.ui.overhaul.night;

type Point = { x: number; y: number };

/** A headlamp's beam: a soft wedge from the token toward where it points. */
function beamPath(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, angle: number) {
  const half = ((N.beamDeg / 2) * Math.PI) / 180;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.arc(x, y, r, angle - half, angle + half);
  ctx.closePath();
}

function paint(
  ctx: CanvasRenderingContext2D,
  all: readonly LightPool[],
  cam: Camera,
  b: Bounds | undefined,
  still: boolean,
  aim: Point | null,
  look: NightLight,
  box: StageBox,
): void {
  const t = performance.now() / 1000;
  // The canvas covers the map's box: its top left is the box's (the stage's 0, 0 on a computer).
  const { width: W, height: H } = coverSize(box);
  ctx.setTransform(1, 0, 0, 1, -box.left, -box.top);
  ctx.globalCompositeOperation = 'source-over';
  ctx.clearRect(box.left, box.top, W, H);
  ctx.fillStyle = `rgba(7, 11, 28, ${N.darkness})`;
  ctx.fillRect(box.left, box.top, W, H);
  const pools = all.filter((p) => p.kind !== 'beam');
  const beams = all
    .filter((p) => p.kind === 'beam')
    .map((p) => {
      const s = worldToStage(cam, p, b);
      // Toward the pointer; up and to the right until there is one.
      const angle = aim ? Math.atan2(aim.y - s.y, aim.x - s.x) : -Math.PI / 4;
      return { x: s.x, y: s.y, r: p.r * cam.zoom, g: N.glowPx * cam.zoom, a: p.strength, angle };
    });
  const lit = pools.map((p, i) => {
    const s = worldToStage(cam, p, b);
    const r = Math.max(1, (p.r + (still ? 0 : flicker(t, i))) * cam.zoom);
    return { x: s.x, y: s.y, r, a: p.strength };
  });
  if (beams.length) {
    // The beams and a small glow on each token, cut out of the dark…
    ctx.globalCompositeOperation = 'destination-out';
    for (const b of beams) {
      const g = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r);
      g.addColorStop(0, `rgba(0, 0, 0, ${b.a})`);
      g.addColorStop(0.55, `rgba(0, 0, 0, ${0.75 * b.a})`);
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = g;
      beamPath(ctx, b.x, b.y, b.r, b.angle);
      ctx.fill();
      const glow = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.g);
      glow.addColorStop(0, `rgba(0, 0, 0, ${0.9 * b.a})`);
      glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.g, 0, Math.PI * 2);
      ctx.fill();
    }
    // …tinted cool white, or red.
    ctx.globalCompositeOperation = 'lighter';
    const rgb = look === 'red' ? '255, 50, 35' : '225, 235, 255';
    for (const b of beams) {
      const g = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r);
      g.addColorStop(0, `rgba(${rgb}, ${0.55 * b.a})`);
      g.addColorStop(1, `rgba(${rgb}, 0)`);
      ctx.fillStyle = g;
      beamPath(ctx, b.x, b.y, b.r, b.angle);
      ctx.fill();
    }
  }
  // The pools: soft holes in the dark…
  ctx.globalCompositeOperation = 'destination-out';
  for (const p of lit) {
    const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
    g.addColorStop(0, `rgba(0, 0, 0, ${p.a})`);
    g.addColorStop(0.45, `rgba(0, 0, 0, ${0.85 * p.a})`);
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  // …with a warm glow.
  ctx.globalCompositeOperation = 'lighter';
  for (const p of lit) {
    const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 0.9);
    g.addColorStop(0, `rgba(255, 160, 70, ${N.warmth * p.a})`);
    g.addColorStop(0.6, `rgba(255, 140, 50, ${0.4 * N.warmth * p.a})`);
    g.addColorStop(1, 'rgba(255, 130, 40, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function NightLights({
  pools,
  store,
  bounds,
  look = 'lanterns',
  paused = false,
}: {
  pools: readonly LightPool[];
  /** The live camera, and the map's bounds (their view). */
  store: CameraStore;
  bounds?: Bounds | undefined;
  look?: NightLight;
  /** Something covers the map: the headlamps don't follow the pointer (75-phone-memory-for-real.md, section 5). */
  paused?: boolean;
}) {
  const reduced = useReducedMotion();
  const fit = useStage();
  // The whole window on the phone stage, the stage on a computer (70-phone-hike.md, section 2).
  const box = useMapBox();
  const size = coverSize(box);
  const ref = useRef<HTMLCanvasElement>(null);
  /** Where the headlamps point, in stage pixels: the mouse, or the last tap. */
  const aim = useRef<Point | null>(null);
  const live = useRef({ pools, store, bounds, reduced, look, box, paused });
  // Placed over the view and drawn for the same camera, so the pools never lag behind the map.
  const draw = (still: boolean, at?: Camera) => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    const { pools: p, store: s, bounds: b, look: l, box: x } = live.current;
    const cam = at ?? s.get();
    placeCover(canvas ?? null, cam, b, x);
    if (ctx) paint(ctx, p, cam, b, still, aim.current, l, x);
  };
  // Redrawn with the map, in the same frame.
  useLayoutEffect(() => {
    live.current = { pools, store, bounds, reduced, look, box, paused };
    draw(reduced);
  });
  // A pan or pinch: redrawn on each frame the map moves, without a render.
  useLayoutEffect(() => onCameraFrame(store, (cam) => draw(live.current.reduced, cam)), [store]);
  // The flicker.
  useEffect(() => {
    if (reduced) return;
    const id = window.setInterval(() => draw(false), 1000 / N.fps);
    return () => window.clearInterval(id);
  }, [reduced]);
  // Headlamps follow the mouse; on touch, they point at the last tap.
  const headlamps = look !== 'lanterns';
  useEffect(() => {
    if (!headlamps) return;
    let frame = 0;
    const toStage = (e: PointerEvent) => {
      const p = fromScreen(e.clientX, e.clientY);
      return { x: (p.x - fit.left) / fit.scale, y: (p.y - fit.top) / fit.scale };
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType === 'touch' || live.current.paused) return;
      aim.current = toStage(e);
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => draw(live.current.reduced));
    };
    const tap = (e: PointerEvent) => {
      if (e.pointerType !== 'touch' || live.current.paused) return;
      aim.current = toStage(e);
      draw(live.current.reduced);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerdown', tap);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerdown', tap);
    };
  }, [headlamps, fit]);
  // The view's top left, in the world: the canvas covers the view at any zoom.
  return (
    <canvas
      ref={ref}
      className={styles.nightLights}
      width={size.width}
      height={size.height}
      aria-hidden="true"
      style={stageCover(store.get(), bounds, box)}
    />
  );
}
