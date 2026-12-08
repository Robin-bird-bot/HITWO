/**
 * The water layer (43-phase-12f.md, section 7): a canvas over the painted
 * land and under the paths, tiles and tokens, the size of the view and placed
 * in the world like the map's weather, drawing in world pixels.
 *
 * It follows the map weather setting: Full, half the amounts on Light, and
 * nothing on Off or under reduced motion. It runs at a steady [30] frames a
 * second, and pauses while a window covers the map or the page is hidden.
 */
import { useEffect, useRef } from 'react';
import { MAP_STYLE } from '../../../config/mapStyle';
import { STAGE_HEIGHT, STAGE_WIDTH } from '../../stage/fitStage';
import { stageToWorld, type Camera } from '../mapLayout';
import type { WaterModel } from './model';
import { CoastPainter, paintWater, type RevealSource } from './paint';
import styles from '../MapView.module.css';

const W = STAGE_WIDTH;
const H = STAGE_HEIGHT;

export interface MapWaterProps {
  model: WaterModel;
  level: 'full' | 'light' | 'off';
  reduced: boolean;
  /** Wind weather: the ripples drift faster. */
  wind: boolean;
  /** A window covers the map: hold still. */
  paused?: boolean;
  /** The land's reveal mask: the Oregon Coast's waves show only where the map is painted. */
  reveal?: RevealSource;
  camera: Camera;
}

export function MapWater({
  model,
  level,
  reduced,
  wind,
  paused = false,
  reveal,
  camera,
}: MapWaterProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  const latest = useRef({ model, level, wind, camera, reveal });
  useEffect(() => {
    latest.current = { model, level, wind, camera, reveal };
  });
  const off = level === 'off' || reduced;

  useEffect(() => {
    if (off || paused) return;
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const coast = new CoastPainter();
    const start = performance.now();
    const step = 1000 / MAP_STYLE.water.fps;
    let last = 0;
    let frame = 0;
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      if (document.hidden || now - last < step) return;
      last = now;
      const { model: m, level: lv, wind: wd, camera: cam, reveal: rv } = latest.current;
      const at = stageToWorld(cam, { x: 0, y: 0 });
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.setTransform(cam.zoom, 0, 0, cam.zoom, -at.x * cam.zoom, -at.y * cam.zoom);
      paintWater(
        ctx,
        m,
        {
          t: (now - start) / 1000,
          light: lv === 'light',
          wind: wd,
          view: { x0: at.x, y0: at.y, x1: at.x + W / cam.zoom, y1: at.y + H / cam.zoom },
        },
        coast,
        rv,
      );
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [off, paused, model]);

  if (off) return null;
  const at = stageToWorld(camera, { x: 0, y: 0 });
  return (
    <canvas
      ref={ref}
      className={styles.mapWater}
      width={W}
      height={H}
      aria-hidden="true"
      style={{ left: at.x, top: at.y, width: W / camera.zoom, height: H / camera.zoom }}
    />
  );
}
