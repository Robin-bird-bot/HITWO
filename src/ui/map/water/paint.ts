/**
 * Draws one frame of moving water (43-phase-12f.md, section 7) in world
 * pixels, over the painted land: wind ripples drifting east, glints that
 * flash on their own clocks, and the dashed shore line lapping. The prototype
 * is docs/mockups/phase-12f/prototype/water/index.html.
 *
 * The Oregon Coast (55-medium-fixes-caps-and-the-shop.md, section 1): surf
 * along the painted coast, a foam line at the water's edge, the sand darkening
 * as each wave pulls back, and wavelets on the open sea. It shows only where
 * the map is painted: it's cut to the land's reveal mask.
 */
import { MAP_STYLE, u } from '../../../config/mapStyle';
import type { MaskGrid } from '../illustrated/land/mask';
import { BALANCE } from '../../../config/balance';
import { coastStrokes, wetSand, type CoastBand } from './coast';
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

/**
 * The land's reveal mask (`LandCanvas` paints it), shared with the water
 * layer: `version` goes up each time the mask changes.
 */
export class RevealSource {
  grid?: MaskGrid;
  version = 0;

  set(grid: MaskGrid): void {
    this.grid = grid;
    this.version += 1;
  }
}

type AnyCanvas = OffscreenCanvas | HTMLCanvasElement;

function canvasOf(w: number, h: number): AnyCanvas | null {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  if (typeof document === 'undefined') return null;
  return Object.assign(document.createElement('canvas'), { width: w, height: h });
}

const ctxOf = (c: AnyCanvas) => c.getContext('2d') as OffscreenCanvasRenderingContext2D | null;

/** The Oregon Coast's layer: the wet sand as a small image, the surf and wavelets as strokes. */
export class CoastPainter {
  private wet: { canvas: AnyCanvas; image: ImageData } | null = null;
  private clip: {
    canvas: AnyCanvas;
    image: ImageData;
    version: number;
    grid: MaskGrid;
  } | null = null;

  draw(
    ctx: CanvasRenderingContext2D,
    band: CoastBand,
    frame: WaterFrame,
    reveal?: RevealSource,
  ): void {
    this.drawWetSand(ctx, band, frame.t);
    const { strokes, wavelets } = coastStrokes(band, frame);
    const v = frame.view;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const s of strokes) {
      ctx.strokeStyle = `rgba(${s.rgb.join(',')},${s.alpha.toFixed(3)})`;
      ctx.lineWidth = s.width;
      ctx.beginPath();
      for (const line of s.lines) {
        const b = line.box;
        if (b.x1 < v.x0 || b.x0 > v.x1 || b.y1 < v.y0 || b.y0 > v.y1) continue;
        const p = line.pts;
        ctx.moveTo(p[0]!, p[1]!);
        for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i]!, p[i + 1]!);
      }
      ctx.stroke();
    }
    ctx.lineWidth = BALANCE.ui.coastWaves.waveletWidth;
    for (const a of wavelets) {
      ctx.strokeStyle = `rgba(245,252,252,${a.alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(a.x0, a.y0);
      ctx.quadraticCurveTo(a.cx, a.cy, a.x1, a.y1);
      ctx.stroke();
    }
    ctx.restore();
    this.clipToReveal(ctx, reveal);
  }

  /** The sand darkens near the water as each wave pulls back. */
  private drawWetSand(ctx: CanvasRenderingContext2D, band: CoastBand, t: number): void {
    const box = band.sandBox;
    const w = box.gx1 - box.gx0;
    const h = box.gy1 - box.gy0;
    if (!band.sand.length || w <= 0 || h <= 0) return;
    if (!this.wet) {
      const canvas = canvasOf(w, h);
      const image = canvas && ctxOf(canvas)?.createImageData(w, h);
      if (!canvas || !image) return;
      this.wet = { canvas, image };
    }
    const { canvas, image } = this.wet;
    const c = ctxOf(canvas);
    if (!c) return;
    const d = image.data;
    d.fill(0);
    const now = wetSand(t);
    for (let k = 0; k < band.sand.length; k++) {
      const edge = (now.reach - band.sandDist[k]!) / band.cell + 0.5;
      if (edge <= 0) continue;
      const i = band.sand[k]!;
      const o = (((i / band.w) | 0) - box.gy0) * w + ((i % band.w) - box.gx0);
      d[o * 4] = 120;
      d[o * 4 + 1] = 110;
      d[o * 4 + 2] = 80;
      d[o * 4 + 3] = Math.min(1, edge) * now.alpha * 255;
    }
    c.putImageData(image, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(
      canvas as CanvasImageSource,
      band.x0 + box.gx0 * band.cell,
      band.y0 + box.gy0 * band.cell,
      w * band.cell,
      h * band.cell,
    );
  }

  /**
   * Keeps the coast only where the map is painted: everything drawn so far is
   * cut to the reveal mask (its edge fades, as the paint does).
   */
  private clipToReveal(ctx: CanvasRenderingContext2D, reveal?: RevealSource): void {
    const grid = reveal?.grid;
    if (!grid) return;
    if (!this.clip || this.clip.grid !== grid || this.clip.version !== reveal.version) {
      // Its canvas and image are kept while the mask's size stays the same.
      const same = this.clip?.grid.w === grid.w && this.clip.grid.h === grid.h;
      const canvas = same ? this.clip!.canvas : canvasOf(grid.w, grid.h);
      const c = canvas && ctxOf(canvas);
      const image = same ? this.clip!.image : c?.createImageData(grid.w, grid.h);
      if (!canvas || !c || !image) return;
      for (let i = 0; i < grid.alpha.length; i++) image.data[i * 4 + 3] = grid.alpha[i]!;
      c.putImageData(image, 0, 0);
      this.clip = { canvas, image, version: reveal.version, grid };
    }
    ctx.save();
    ctx.globalCompositeOperation = 'destination-in';
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(
      this.clip.canvas as CanvasImageSource,
      grid.x0,
      grid.y0,
      grid.w * grid.cell,
      grid.h * grid.cell,
    );
    ctx.restore();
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
  coast: CoastPainter,
  reveal?: RevealSource,
): void {
  const { t, view } = frame;
  const inView = (x: number, y: number, pad: number) =>
    x > view.x0 - pad && x < view.x1 + pad && y > view.y0 - pad && y < view.y1 + pad;
  const every = frame.light ? 2 : 1;

  // The Oregon Coast's waves, under everything else (and cut to the paint before the rest).
  if (model.ocean) coast.draw(ctx, model.ocean, frame, reveal);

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
