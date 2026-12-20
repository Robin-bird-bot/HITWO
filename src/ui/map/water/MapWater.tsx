/**
 * The water layer (43-phase-12f.md, section 7): a canvas over the painted
 * land and under the paths, tiles and tokens, the size of the view and placed
 * in the world like the map's weather, drawing in world pixels.
 *
 * It follows the map weather setting: Full, half the amounts on Light, and
 * nothing on Off or under reduced motion. It runs at a steady [30] frames a
 * second ([15] with Lighter effects on: 68-hike-lag-and-crashes.md, section
 * 3), and pauses while a window, the reveal or a pop-up covers the map, or
 * the page is hidden, keeping its last frame.
 *
 * It follows the live camera (68, section 2): each frame it draws, it reads
 * the camera store and moves the canvas to match, so the water stays on the
 * land while the map pans between its frames. On the phone stage it skips its
 * frames while a gesture moves the map, and starts again [300] ms after
 * (74-stamps-daily-and-pass-and-play.md, section 5.2).
 */
import { useEffect, useLayoutEffect, useRef } from 'react';
import { BALANCE } from '../../../config/balance';
import { useLighter } from '../../app/device';
import { useMapBox, usePhoneStage } from '../../stage/StageContext';
import { canvasFps, frameCap } from '../canvasFrames';
import { coverSize, placeCover, stageCover, type CameraStore } from '../cameraStore';
import { stageToWorld, type Bounds, type Camera } from '../mapLayout';
import type { WaterModel } from './model';
import { CoastPainter, paintWater, type RevealSource } from './paint';
import styles from '../MapView.module.css';

export interface MapWaterProps {
  model: WaterModel;
  level: 'full' | 'light' | 'off';
  reduced: boolean;
  /** Wind weather: the ripples drift faster. */
  wind: boolean;
  /** A window, the reveal or a pop-up covers the map: hold still. */
  paused?: boolean;
  /** The land's reveal mask: the Oregon Coast's waves show only where the map is painted. */
  reveal?: RevealSource;
  /** The live camera, and the map's bounds (their view). */
  store: CameraStore;
  bounds?: Bounds | undefined;
}

export function MapWater({
  model,
  level,
  reduced,
  wind,
  paused = false,
  reveal,
  store,
  bounds,
}: MapWaterProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  // The whole window on the phone stage, the stage on a computer (70-phone-hike.md, section 2).
  const box = useMapBox();
  const size = coverSize(box);
  const phoneStage = usePhoneStage();
  const latest = useRef({ model, level, wind, reveal, bounds, box, phoneStage });
  // The camera the canvas was last drawn for: it stays placed for that one until the next frame.
  const drawn = useRef<Camera | null>(null);
  useLayoutEffect(() => {
    latest.current = { model, level, wind, reveal, bounds, box, phoneStage };
    placeCover(ref.current, drawn.current ?? store.get(), bounds, box);
  });
  const off = level === 'off' || reduced;
  const fps = canvasFps('water', useLighter());

  useEffect(() => {
    if (off || paused) return;
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const coast = new CoastPainter();
    const start = performance.now();
    const cap = frameCap(fps);
    let frame = 0;
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      if (document.hidden || !cap.due(now)) return;
      // Still while the map moves on the phone stage, keeping its last frame.
      if (latest.current.phoneStage && store.moving(now, BALANCE.phone.hike.waterResumeMs)) return;
      const { model: m, level: lv, wind: wd, reveal: rv, bounds: b, box: x } = latest.current;
      const { width: W, height: H } = coverSize(x);
      const cam = store.get();
      const at = stageToWorld(cam, { x: x.left, y: x.top }, b);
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
      placeCover(canvas, cam, b, x);
      drawn.current = cam;
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [off, paused, model, store, fps]);

  if (off) return null;
  return (
    <canvas
      ref={ref}
      className={styles.mapWater}
      width={size.width}
      height={size.height}
      aria-hidden="true"
      style={stageCover(store.get(), bounds, box)}
    />
  );
}
