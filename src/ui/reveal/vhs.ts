/**
 * The Woods Monster's VHS screen (84-woods-monster-entrance-gift-and-song.md,
 * section 2.4): the map as it was when he came, blurred, greyed and tinted,
 * in thin slices that wobble, with grain and a band rolling down it. The
 * scan lines and the dark rim are CSS over it.
 *
 * It's drawn at half the stage's size. No canvas filters, which Safari doesn't
 * have: the blur is the copy shrunk and stretched back, the grey a
 * `saturation` fill, and the contrast the copy laid over itself.
 */
import { BALANCE } from '../../config/balance';
import { rgbOf } from '../map/illustrated/land/palette';

const L = BALANCE.ui.cardReveal.monster.vhsLook;
const GRAIN = { w: 320, h: 200 };

function canvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}

/** The fuzzy copy of what's behind him: `paint` draws the map into it, sharp. */
export function vhsCopy(
  w: number,
  h: number,
  paint: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  lite: boolean,
): HTMLCanvasElement {
  const soft = canvas(w, h);
  const ctx = soft.getContext('2d');
  if (!ctx) return soft;
  paint(ctx, soft.width, soft.height);
  if (!lite) {
    // About [3] stage px of blur: shrunk that much, then stretched back smooth.
    const by = Math.max(1.5, L.blurPx * 2 * L.scale);
    const small = canvas(w / by, h / by);
    const s = small.getContext('2d');
    if (s) {
      s.imageSmoothingQuality = 'high';
      s.drawImage(soft, 0, 0, small.width, small.height);
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(small, 0, 0, soft.width, soft.height);
    }
  }
  ctx.globalCompositeOperation = 'saturation';
  ctx.globalAlpha = L.grey;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, soft.width, soft.height);
  ctx.globalCompositeOperation = 'overlay';
  ctx.globalAlpha = 0.25;
  ctx.drawImage(soft, 0, 0);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  return soft;
}

/** Fresh noise in this canvas, tinted a touch by `warm`. */
function noise(c: HTMLCanvasElement, warm = 1): void {
  const ctx = c.getContext('2d');
  if (!ctx) return;
  const img = ctx.createImageData(c.width, c.height);
  const px = new Uint32Array(img.data.buffer);
  for (let i = 0; i < px.length; i++) {
    const n = (Math.random() * 256) | 0;
    const m = (n * warm) | 0;
    px[i] = 0xff000000 | (m << 16) | (m << 8) | n;
  }
  ctx.putImageData(img, 0, 0);
}

export interface Vhs {
  /** Draws the screen at time `t`, with this much glitch. */
  draw(t: number, burst: number): void;
}

export function createVhs(
  screen: HTMLCanvasElement,
  copy: HTMLCanvasElement,
  tint: string,
  { band, moving }: { band: boolean; moving: boolean },
): Vhs {
  const ctx = screen.getContext('2d');
  const grain = canvas(GRAIN.w, GRAIN.h);
  noise(grain);
  let grainAt = 0;
  const [r, g, b] = rgbOf(tint);
  return {
    draw(t, burst) {
      if (!ctx) return;
      const { width: w, height: h } = screen;
      const k = L.scale;
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      ctx.drawImage(copy, 0, 0, w, h);
      // From above the screen to below it, and round again.
      const bandH = L.band.px * k;
      const bandY = ((t * L.band.pxPerSec * k) % (h + bandH * 3)) - bandH * 1.5;
      if (moving || burst > 0) {
        const slice = L.slicePx * k;
        for (let y = 0; y < h; y += slice) {
          let dx = Math.sin((y / k) * 0.021 + t * 3.1) * 2 + (Math.random() - 0.5) * 2;
          if (band && y > bandY && y < bandY + bandH)
            dx += 14 * Math.sin(((y - bandY) / k) * 0.07) + (Math.random() - 0.5) * 10;
          if (burst > 0) dx += (Math.random() - 0.5) * 90 * burst;
          ctx.drawImage(copy, 0, y, w, slice, dx * k, y, w, slice);
        }
      }
      ctx.globalCompositeOperation = 'multiply';
      ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
      ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = `rgba(0, 0, 0, ${L.dark})`;
      ctx.fillRect(0, 0, w, h);
      if (moving && t - grainAt >= 1 / L.grainFps) {
        grainAt = t;
        noise(grain);
      }
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = Math.min(1, L.grain + 0.3 * burst);
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(grain, 0, 0, w, h);
      if (band) {
        // The band is brighter and noisier, with a bright line along its top.
        ctx.globalAlpha = 0.35;
        ctx.drawImage(grain, 0, 90, GRAIN.w, 18, 0, bandY, w, bandH);
        ctx.globalAlpha = 0.5;
        ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
        ctx.fillRect(0, bandY, w, 3 * k);
      }
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
    },
  };
}

/** A frame of full static (the press). */
export const drawStatic = (c: HTMLCanvasElement): void => noise(c, 0.92);
