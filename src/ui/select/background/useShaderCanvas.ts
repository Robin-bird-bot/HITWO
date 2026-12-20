/**
 * Draws a shader on a canvas behind a screen (backgroundGl.ts): the pointer
 * leans it and it drifts when the pointer is away; it pauses in a hidden tab
 * or while something covers it (`cover.ts`), runs at [30] frames a second
 * with Lighter effects on, and redraws when its size changes. `data-state`
 * on the canvas says what it's doing: running, still (reduced motion) or
 * fallback (no WebGL2).
 *
 * Hiker select's swirl and the Trading Post's rays both use it. The spec
 * must keep its identity between renders (useMemo), or it starts again.
 */
import { useEffect, type RefObject } from 'react';
import { BALANCE } from '../../../config/balance';
import { lighter } from '../../app/device';
import { startShader, type BackgroundEnv, type ShaderSpec } from './backgroundGl';
import { backgroundCovered, onBackgroundCover } from './cover';
import { fromScreen, fromScreenBox } from '../../app/fromScreen';

export const browserEnv = (reducedMotion: boolean): BackgroundEnv => ({
  reducedMotion,
  pixelRatio: () => window.devicePixelRatio || 1,
  requestFrame: (draw) => requestAnimationFrame(draw),
  cancelFrame: (id) => cancelAnimationFrame(id),
  hidden: () => document.visibilityState === 'hidden',
  covered: backgroundCovered,
  fps: () => (lighter() ? BALANCE.phone.lighter.fps : null),
});

export function useShaderCanvas(
  ref: RefObject<HTMLCanvasElement>,
  spec: ShaderSpec,
  reducedMotion: boolean,
): void {
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const bg = startShader(canvas, browserEnv(reducedMotion), spec);
    canvas.dataset.state = !bg ? 'fallback' : reducedMotion ? 'still' : 'running';
    if (!bg) return;

    // Its box on the screen, measured on the first move after a resize, not on every move (71, section 4).
    let kept: ReturnType<typeof fromScreenBox> | null = null;
    const onMove = (e: PointerEvent) => {
      const r = (kept ??= fromScreenBox(canvas.getBoundingClientRect()));
      if (!r.width || !r.height) return;
      const p = fromScreen(e.clientX, e.clientY);
      bg.point({ x: (p.x - r.left) / r.width, y: 1 - (p.y - r.top) / r.height });
    };
    // Off the window, or a finger lifted: the bend drifts again.
    const onAway = () => bg.point(null);
    const onUp = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') bg.point(null);
    };
    const root = document.documentElement;
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('blur', onAway);
    root.addEventListener('pointerleave', onAway);
    document.addEventListener('visibilitychange', bg.refresh);
    const offCover = onBackgroundCover(bg.refresh);
    const resize = new ResizeObserver((entries) => {
      const e = entries[entries.length - 1];
      kept = null;
      if (e) bg.resize(e.contentRect.width, e.contentRect.height);
      else bg.refresh();
    });
    resize.observe(canvas);
    const moved = () => {
      kept = null;
    };
    window.addEventListener('resize', moved);
    return () => {
      offCover();
      bg.stop();
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('blur', onAway);
      window.removeEventListener('resize', moved);
      root.removeEventListener('pointerleave', onAway);
      document.removeEventListener('visibilitychange', bg.refresh);
      resize.disconnect();
    };
  }, [ref, spec, reducedMotion]);
}
