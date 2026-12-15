/**
 * Weather on the map (41-phase-12d.md, section 6): one canvas the size of
 * the view, placed in the world like the night's darkness so it covers the
 * view at any zoom, while the particles move in screen space. By day it sits
 * over the land and paths, under the tiles; at night over the darkness
 * (dimmed), under the tokens. It fades in and out as the weather changes.
 * The loop runs only while there is weather to draw; under reduced motion it
 * draws once, with nothing moving. While the map pans, the canvas follows the
 * live camera on each frame (68, section 2), without a render.
 *
 * It redraws at most [30] times a second, [15] with Lighter effects on, and
 * stops while a window, the reveal or a pop-up covers the map, keeping its
 * last frame (68-hike-lag-and-crashes.md, section 3).
 */
import { BALANCE } from '../../../config/balance';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import type { WeatherId } from '../../../engine';
import { useLighter } from '../../app/device';
import { debugEnabled } from '../../debug/debugEnabled';
import { useMapBox } from '../../stage/StageContext';
import { canvasFps, frameCap, weatherRuns, weatherSteps } from '../canvasFrames';
import { coverSize, onCameraFrame, placeCover, stageCover, type CameraStore } from '../cameraStore';
import type { Bounds } from '../mapLayout';
import { WeatherPainter } from './draw';
import { WeatherSim, type WeatherLevel, type WeatherPalette } from './sim';
import styles from '../MapView.module.css';

export interface MapWeatherProps {
  kind: WeatherId;
  palette: WeatherPalette;
  level: WeatherLevel;
  night: boolean;
  reduced: boolean;
  /** A window, the reveal or a pop-up covers the map: hold still on the last frame. */
  paused?: boolean;
  /** The live camera, and the map's bounds (their view). */
  store: CameraStore;
  bounds?: Bounds | undefined;
  /** Testing and screenshots: start at full strength, with the dusting built up. */
  settled?: boolean;
}

export function MapWeather({
  kind,
  palette,
  level,
  night,
  reduced,
  paused = false,
  store,
  bounds,
  settled,
}: MapWeatherProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  // The whole window on the phone stage, the stage on a computer (70-phone-hike.md, section 2).
  const box = useMapBox();
  const size = coverSize(box);
  // Covering the view: after every render, and on each frame the map moves.
  const placed = useRef({ bounds, box });
  useLayoutEffect(() => {
    placed.current = { bounds, box };
    placeCover(ref.current, store.get(), bounds, box);
  });
  useLayoutEffect(
    () =>
      onCameraFrame(store, (cam) =>
        placeCover(ref.current, cam, placed.current.bounds, placed.current.box),
      ),
    [store],
  );
  const sim = useRef<WeatherSim | null>(null);
  const painter = useRef<WeatherPainter | null>(null);
  const frame = useRef(0);
  const last = useRef(0);
  // At most [30] frames a second, [15] with Lighter effects on.
  const fps = canvasFps('weather', useLighter());
  const cap = useMemo(() => frameCap(fps), [fps]);
  const live = useRef({ cap, paused });
  useLayoutEffect(() => {
    live.current = { cap, paused };
  });

  const draw = () => {
    const ctx = ref.current?.getContext('2d');
    const { width: W, height: H } = coverSize(placed.current.box);
    if (ctx && sim.current && painter.current) painter.current.draw(ctx, sim.current, W, H);
  };
  const stop = () => {
    cancelAnimationFrame(frame.current);
    frame.current = 0;
    last.current = 0;
  };
  const loop = (now: number) => {
    const s = sim.current;
    if (!s) return;
    if (!live.current.cap.due(now)) {
      frame.current = requestAnimationFrame(loop);
      return;
    }
    for (const dt of weatherSteps(last.current ? (now - last.current) / 1000 : 0)) s.step(dt);
    last.current = now;
    draw();
    if (!weatherRuns({ paused: live.current.paused, reduced: false, idle: s.idle })) {
      frame.current = 0;
      last.current = 0;
      return;
    }
    frame.current = requestAnimationFrame(loop);
  };

  // The box changed size (the phone turned): the weather fills the new one.
  useLayoutEffect(() => {
    sim.current?.resize(size.width, size.height);
    if (sim.current && !frame.current) draw();
  }, [size.width, size.height]);

  useLayoutEffect(() => {
    sim.current ??= new WeatherSim(size.width, size.height, Math.random);
    painter.current ??= new WeatherPainter(Math.random);
    const s = sim.current;
    s.set({ kind, level, palette, night, reduced });
    if (settled) s.settle();
    if (reduced) {
      stop();
      draw();
      return;
    }
    if (!frame.current && weatherRuns({ paused, reduced, idle: s.idle })) {
      frame.current = requestAnimationFrame(loop);
    }
    if (s.idle) draw();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, level, palette, night, reduced, settled]);

  // Covered: the loop stops on the frame it last drew; uncovered, it goes on.
  useLayoutEffect(() => {
    const s = sim.current;
    if (paused) stop();
    else if (s && !frame.current && weatherRuns({ paused, reduced, idle: s.idle })) {
      frame.current = requestAnimationFrame(loop);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paused]);

  useEffect(() => {
    // Testing (debug tools on): `__mapWeather.settle()` jumps to full strength with
    // the dusting built up, for screenshots and slow or hidden windows.
    const hook = debugEnabled()
      ? {
          settle: () => {
            sim.current?.settle();
            draw();
          },
        }
      : null;
    if (hook) (window as unknown as { __mapWeather?: typeof hook }).__mapWeather = hook;
    return () => {
      cancelAnimationFrame(frame.current);
      frame.current = 0;
      if (hook) delete (window as unknown as { __mapWeather?: typeof hook }).__mapWeather;
    };
  }, []);

  // The view's top left, in the world: the canvas covers the view at any zoom.
  return (
    <canvas
      ref={ref}
      className={styles.mapWeather}
      width={size.width}
      height={size.height}
      aria-hidden="true"
      data-night={night || undefined}
      style={{ ...stageCover(store.get(), bounds, box), backdropFilter: tone(kind, level) }}
    />
  );
}

/**
 * The map under the weather (42-phase-12e.md, section 8): greyer and darker
 * under rain, warmer under a heat wave. It eases in and out in CSS.
 */
function tone(kind: WeatherId, level: WeatherLevel): string {
  if (level === 'off') return 'none';
  const N = BALANCE.ui.mapWeather;
  if (kind === 'rain')
    return `saturate(${N.rain.overcast.saturate}) brightness(${N.rain.overcast.brightness})`;
  if (kind === 'heatwave') return `sepia(${N.heat.warm.sepia}) saturate(${N.heat.warm.saturate})`;
  return 'none';
}
