/**
 * Pointer positions on a puzzle game's 320 × 240 scene (PixelScreen). Every
 * screen position goes through `fromScreen` first (63-phone-patch.md,
 * section 16), so a game played sideways anyway reads its touches the same.
 */
import { SCENE } from '../../minigames/screen';
import { fromScreen, fromScreenBox, type Point } from '../app/fromScreen';

/** A pointer position on the scene (scene units), from its place on the window (`clientX`, `clientY`). */
export function toScene(
  scene: HTMLElement | null,
  clientX: number,
  clientY: number,
): { x: number; y: number } {
  return sceneAt(scene, fromScreen(clientX, clientY));
}

/** A point already in the app's frame (from `fromScreen`), on the scene (scene units). */
export function sceneAt(scene: HTMLElement | null, p: Point): { x: number; y: number } {
  const r = scene ? fromScreenBox(scene.getBoundingClientRect()) : null;
  if (!r || !r.width || !r.height) return { x: -1, y: -1 };
  return {
    x: ((p.x - r.left) / r.width) * SCENE.width,
    y: ((p.y - r.top) / r.height) * SCENE.height,
  };
}

/** Scene units per screen px across the scene (1 when it isn't drawn). */
export function scenePerPx(scene: HTMLElement | null): number {
  const r = scene ? fromScreenBox(scene.getBoundingClientRect()) : null;
  return r && r.width ? SCENE.width / r.width : 1;
}
