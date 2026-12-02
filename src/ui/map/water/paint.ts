/**
 * Draws one frame of moving water (43-phase-12f.md, section 7) in world
 * pixels, over the painted land: wind ripples drifting east, glints that
 * flash on their own clocks, the dashed shore line lapping, and the Oregon
 * Coast's waves rolling in with the sand darkening as they pull back. The
 * prototype is docs/mockups/phase-12f/prototype/water/index.html.
 */
import { MAP_STYLE, u } from '../../../config/mapStyle';
import type { WaterModel } from './model';

const N = MAP_STYLE.water;
const TAU = Math.PI * 2;

export interface WaterFrame {
  /** Seconds since the layer started. */
  t: number;
  /** Light: half of everything. */
  light: boolean;
  /** Wind weather: ripples drift twice as fast. */
  wind: boolean;
  /** The view in world pixels: only what's in it is drawn. */
  view: { x0: number; y0: number; x1: number; y1: number };
}

/** The ocean's wave layer, drawn at the grid's size and scaled up smoothly. */
export class WavePainter {
  private canvas: OffscreenCanvas | HTMLCanvasElement | null = null;
  private image: ImageData | null = null;

  draw(ctx: CanvasRenderingContext2D, model: WaterModel, t: number): void {
    const band = model.ocean;
    if (!band) return;
    if (!this.canvas || !this.image) {
      this.canvas =
        typeof OffscreenCanvas !== 'undefined'
          ? new OffscreenCanvas(band.w, band.h)
          : Object.assign(document.createElement('canvas'), { width: band.w, height: band.h });
      const c = this.canvas.getContext('2d') as OffscreenCanvasRenderingContext2D | null;
      this.image = c?.createImageData(band.w, band.h) ?? null;
    }
    const img = this.image;
    const c = this.canvas.getContext('2d') as OffscreenCanvasRenderingContext2D | null;
    if (!img || !c) return;
    const d = img.data;
    d.fill(0);
    const W = N.waves;
    const P = W.period;
    for (let k = 0; k < band.wave.length; k++) {
      const dist = band.waveDist[k]!;
      let a = 0;
      // Two fronts at a time roll in from `reachCells` out, brightening as they near.
      for (let f = 0; f < 2; f++) {
        const p = (t / P + f / 2) % 1;
        const front = W.reachCells * (1 - p);
        const off = Math.abs(dist - front);
        if (off < W.bandCells) {
          const near = p < 0.85 ? 1 : (1 - p) / 0.15;
          a = Math.max(a, (1 - off / W.bandCells) * near * (0.45 + 0.55 * p));
        }
      }
      // The foam at the water's edge breathes with the waves.
      if (dist < 2) a = Math.max(a, 0.35 + 0.25 * Math.sin((t * TAU) / P));
      if (a <= 0) continue;
      const o = band.wave[k]! * 4;
      d[o] = 250;
      d[o + 1] = 253;
      d[o + 2] = 252;
      d[o + 3] = a * 230;
    }
    // The sand darkens as each wave pulls back.
    const pull = Math.max(0, Math.sin((t * TAU) / P - 1.2));
    for (let k = 0; k < band.sand.length; k++) {
      if (band.sandDist[k]! > 1 + pull * 3) continue;
      const o = band.sand[k]! * 4;
      d[o] = 120;
      d[o + 1] = 110;
      d[o + 2] = 80;
      d[o + 3] = 70;
    }
    // The open sea glints.
    for (let k = 0; k < band.glints.length; k++) {
      const a = Math.max(0, Math.sin(t * 1.5 + band.glintPh[k]!)) ** 8;
      if (a <= 0.05) continue;
      const o = band.glints[k]! * 4;
      d[o] = 255;
      d[o + 1] = 255;
      d[o + 2] = 255;
      d[o + 3] = a * 255;
    }
    c.putImageData(img, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(
      this.canvas as CanvasImageSource,
      model.x0 + band.gx0 * model.cell,
      model.y0 + band.gy0 * model.cell,
      band.w * model.cell,
      band.h * model.cell,
    );
  }
}

/** Is this world point on water of this body? */
function inBody(model: WaterModel, x: number, y: number, body: number): boolean {
  const gx = Math.floor((x - model.x0) / model.cell);
  const gy = Math.floor((y - model.y0) / model.cell);
  if (gx < 0 || gy < 0 || gx >= model.gw || gy >= model.gh) return false;
  return model.body[gy * model.gw + gx] === body;
}

/** One frame of the water, drawn with `ctx` already set to world pixels. */
export function paintWater(
  ctx: CanvasRenderingContext2D,
  model: WaterModel,
  frame: WaterFrame,
  waves: WavePainter,
): void {
  const { t, view } = frame;
  const inView = (x: number, y: number, pad: number) =>
    x > view.x0 - pad && x < view.x1 + pad && y > view.y0 - pad && y < view.y1 + pad;
  const every = frame.light ? 2 : 1;

  // The ocean's waves, under everything else.
  if (model.ocean) waves.draw(ctx, model, t);

  // Wind ripples: short light arcs drifting east inside their body.
  ctx.lineCap = 'round';
  ctx.lineWidth = u(2);
  const drift = u(N.ripples.drift) * (frame.wind ? N.ripples.wind : 1);
  model.ripples.forEach((r, k) => {
    if (k % every) return;
    const b = model.bodies[r.body];
    if (!b) return;
    const span = b.maxX - b.minX + r.len * 2;
    const x = b.minX - r.len + ((r.x - b.minX + r.len + t * drift) % span);
    if (!inView(x, r.y, r.len) || !inBody(model, x, r.y, r.body)) return;
    if (!inBody(model, x + r.len, r.y, r.body)) return;
    const a = 0.35 + 0.3 * Math.sin(t * 0.8 + r.ph);
    ctx.strokeStyle = `rgba(234,248,250,${(a * 0.55).toFixed(3)})`;
    ctx.beginPath();
    ctx.moveTo(x, r.y);
    ctx.quadraticCurveTo(x + r.len / 2, r.y - u(3), x + r.len, r.y);
    ctx.stroke();
  });

  // Glints: white flecks, each on its own clock.
  const gw = u(N.glints.w);
  const gh = u(N.glints.h);
  model.glints.forEach((g, k) => {
    if (k % every || !inView(g.x, g.y, gw)) return;
    const a = Math.max(0, Math.sin(t * N.glints.speed * g.s + g.ph)) ** 6;
    if (a < 0.02) return;
    ctx.fillStyle = `rgba(255,255,255,${(a * 0.9).toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(g.x, g.y, gw * g.s, gh, 0, 0, TAU);
    ctx.fill();
  });

  // The shore laps: a dashed light line creeping along the edge, breathing.
  if (model.shores.length) {
    const S = N.shore;
    const [lo, hi] = S.breathe;
    const breathe = lo + (hi - lo) * (0.5 + 0.5 * Math.sin((t * TAU) / S.cycle));
    ctx.save();
    ctx.setLineDash([u(S.dash[0]), u(S.dash[1])]);
    ctx.lineDashOffset = -t * u(S.creep);
    ctx.lineWidth = u(S.width) * (frame.light ? 0.8 : 1);
    ctx.strokeStyle = `rgba(240,252,252,${breathe.toFixed(3)})`;
    for (const line of model.shores) {
      const b = line.box;
      if (b.x1 < view.x0 || b.x0 > view.x1 || b.y1 < view.y0 || b.y0 > view.y1) continue;
      const p = line.pts;
      ctx.beginPath();
      ctx.moveTo(p[0]!, p[1]!);
      for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i]!, p[i + 1]!);
      ctx.stroke();
    }
    ctx.restore();
  }
}
