/**
 * A copy of the land as it is on screen, for a screen that draws over the map
 * (the Woods Monster's VHS screen: 84-woods-monster-entrance-gift-and-song.md,
 * section 2.4). The land's WebGL canvas doesn't keep its picture between
 * frames, so a copy draws it once and reads it in the same task.
 */
import { boxOf } from '../../app/fromScreen';

export interface LandSource {
  canvas: HTMLCanvasElement;
  draw(): void;
}

/** The lands on screen, the newest last. */
const sources: LandSource[] = [];

/** A land is up: returns what takes it away. */
export function addLandSource(source: LandSource): () => void {
  sources.push(source);
  return () => {
    const i = sources.indexOf(source);
    if (i >= 0) sources.splice(i, 1);
  };
}

/**
 * Draws the land into this context as it stands behind `over`, whose box the
 * context's canvas covers. False when there's no land on screen to copy.
 */
export function copyLand(
  ctx: CanvasRenderingContext2D,
  over: Element,
  width: number,
  height: number,
): boolean {
  const land = sources.at(-1);
  const to = boxOf(over);
  const from = land?.canvas.isConnected ? boxOf(land.canvas) : null;
  if (!land || !to || !from || !to.width || !to.height || !from.width) return false;
  const kx = width / to.width;
  const ky = height / to.height;
  try {
    land.draw();
    ctx.drawImage(
      land.canvas,
      (from.left - to.left) * kx,
      (from.top - to.top) * ky,
      from.width * kx,
      from.height * ky,
    );
  } catch {
    // The canvas was lost (a phone short of memory): the caller draws the biome's still.
    return false;
  }
  return true;
}
