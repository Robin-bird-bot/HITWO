/**
 * Sensing the bears' steps (57-minigame-changes.md, section 1.1): whether
 * they can be heard (the paw marks show when they can't), and where on the
 * screen's edge a mark goes.
 */
import { useMuted, useVolume } from '../../../audio/settings';
import { VIEW } from '../station/coords';

/** How far in from the view's edge the marks sit (scene units). */
const INSET = 7;

/** True while the steps can't be heard: the sound effects (or all sound) at 0, or muted. */
export function useStepsSilent(): boolean {
  const effects = useVolume('effects');
  const master = useVolume('master');
  const muted = useMuted();
  return muted || effects <= 0 || master <= 0;
}

/** Where a ray from a point inside the view, at an angle, meets the view's edge (inset). */
export function edgePoint(from: { x: number; y: number }, angle: number) {
  const x0 = VIEW.x + INSET;
  const y0 = VIEW.y + INSET;
  const x1 = VIEW.x + VIEW.w - INSET;
  const y1 = VIEW.y + VIEW.h - INSET;
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  const px = Math.min(x1, Math.max(x0, from.x));
  const py = Math.min(y1, Math.max(y0, from.y));
  const tx = dx > 0 ? (x1 - px) / dx : dx < 0 ? (x0 - px) / dx : Infinity;
  const ty = dy > 0 ? (y1 - py) / dy : dy < 0 ? (y0 - py) / dy : Infinity;
  const t = Math.min(tx, ty);
  return { x: px + dx * t, y: py + dy * t };
}
