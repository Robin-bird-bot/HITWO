/**
 * Night on the map (36-phase-12b.md, section 4): a deep navy darkness over
 * the land, paths and tiles (under the tokens and all the UI), with soft
 * pools of light cut through it: each hiker's lantern and the campfire.
 * One canvas the size of the view, placed in the world so it sits between
 * the tiles and the tokens; it redraws when the map moves, and [12] times a
 * second for the flicker. Reduced motion: no flicker.
 */
import { useEffect, useLayoutEffect, useRef } from 'react';
import { BALANCE } from '../../config/balance';
import { useReducedMotion } from '../app/useReducedMotion';
import { STAGE_HEIGHT, STAGE_WIDTH } from '../stage/fitStage';
import { stageToWorld, worldToStage, type Camera } from './mapLayout';
import { flicker, type LightPool } from './nightPools';
import styles from './MapView.module.css';

const N = BALANCE.ui.overhaul.night;
const W = STAGE_WIDTH;
const H = STAGE_HEIGHT;

function paint(
  ctx: CanvasRenderingContext2D,
  pools: readonly LightPool[],
  cam: Camera,
  still: boolean,
): void {
  const t = performance.now() / 1000;
  ctx.globalCompositeOperation = 'source-over';
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = `rgba(7, 11, 28, ${N.darkness})`;
  ctx.fillRect(0, 0, W, H);
  const lit = pools.map((p, i) => {
    const s = worldToStage(cam, p);
    const r = Math.max(1, (p.r + (still ? 0 : flicker(t, i))) * cam.zoom);
    return { x: s.x, y: s.y, r, a: p.strength };
  });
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

export function NightLights({ pools, camera }: { pools: readonly LightPool[]; camera: Camera }) {
  const reduced = useReducedMotion();
  const ref = useRef<HTMLCanvasElement>(null);
  const live = useRef({ pools, camera, reduced });
  // Redrawn with the map, in the same frame, so the pools never lag behind it.
  useLayoutEffect(() => {
    live.current = { pools, camera, reduced };
    const ctx = ref.current?.getContext('2d');
    if (ctx) paint(ctx, pools, camera, reduced);
  }, [pools, camera, reduced]);
  // The flicker.
  useEffect(() => {
    if (reduced) return;
    const id = window.setInterval(() => {
      const ctx = ref.current?.getContext('2d');
      const { pools: p, camera: c } = live.current;
      if (ctx) paint(ctx, p, c, false);
    }, 1000 / N.fps);
    return () => window.clearInterval(id);
  }, [reduced]);
  // The view's top left, in the world: the canvas covers the view at any zoom.
  const at = stageToWorld(camera, { x: 0, y: 0 });
  return (
    <canvas
      ref={ref}
      className={styles.nightLights}
      width={W}
      height={H}
      aria-hidden="true"
      style={{ left: at.x, top: at.y, width: W / camera.zoom, height: H / camera.zoom }}
    />
  );
}
