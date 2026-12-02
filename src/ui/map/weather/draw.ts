/**
 * Draws the map's weather (`sim.ts`) on its canvas, painted to match the
 * illustrated map (41-phase-12d.md, section 6; the prototype's weather.js).
 * Rain streaks are stroked in a few batches by opacity, so 520 drops cost a
 * handful of strokes a frame.
 */
import { BALANCE } from '../../../config/balance';
import { particleDim, type Part, type WeatherSim } from './sim';

const N = BALANCE.ui.mapWeather;

/** Rain streaks are drawn in this many opacity batches. */
const RAIN_BATCHES = 4;

/** A soft round flake, drawn once. */
function makeFlake(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = 16;
  const g = c.getContext('2d');
  if (g) {
    const grd = g.createRadialGradient(8, 8, 0, 8, 8, 8);
    grd.addColorStop(0, 'rgba(255,255,255,1)');
    grd.addColorStop(0.55, 'rgba(255,255,255,0.85)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 16, 16);
  }
  return c;
}

/** The snow's dusting: soft white blotches, like paint dabbed on the map. */
function makeDust(w: number, h: number, random: () => number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  if (!g) return c;
  const r = (a: number, b: number) => a + random() * (b - a);
  for (let i = 0; i < (w * h) / 900; i++) {
    const x = random() * w;
    const y = random() * h;
    const rad = r(6, 26);
    const grd = g.createRadialGradient(x, y, 0, x, y, rad);
    grd.addColorStop(0, 'rgba(255,255,255,0.55)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.beginPath();
    g.arc(x, y, rad, 0, Math.PI * 2);
    g.fill();
  }
  for (let i = 0; i < (w * h) / 260; i++) {
    g.fillStyle = `rgba(255,255,255,${r(0.3, 0.8)})`;
    g.fillRect(random() * w, random() * h, 1.4, 1.4);
  }
  return c;
}

/** Overcast: soft cloud shadows, drawn once and slid across (42-phase-12e.md, section 8). */
function makeClouds(w: number, h: number, random: () => number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  if (!g) return c;
  const r = (a: number, b: number) => a + random() * (b - a);
  for (let i = 0; i < N.rain.overcast.clouds; i++) {
    const x = r(0, w);
    const y = r(0, h);
    // A cloud is a few overlapping puffs, wrapped so the slide has no seam.
    for (let k = 0; k < 5; k++) {
      const px = x + r(-160, 160);
      const py = y + r(-60, 60);
      const pr = r(120, 260);
      for (const dx of [-w, 0, w]) {
        const grd = g.createRadialGradient(px + dx, py, 0, px + dx, py, pr);
        grd.addColorStop(0, 'rgba(20,28,40,0.55)');
        grd.addColorStop(1, 'rgba(20,28,40,0)');
        g.fillStyle = grd;
        g.fillRect(px + dx - pr, py - pr, pr * 2, pr * 2);
      }
    }
  }
  return c;
}

export class WeatherPainter {
  private readonly flake = makeFlake();
  private clouds: HTMLCanvasElement | null = null;
  private cloudsSize = '';
  private dust: HTMLCanvasElement | null = null;
  private dustSize = '';

  private readonly random: () => number;

  constructor(random: () => number) {
    this.random = random;
  }

  draw(ctx: CanvasRenderingContext2D, sim: WeatherSim, W: number, H: number): void {
    ctx.clearRect(0, 0, W, H);
    const a = sim.amt;
    const dim = particleDim(sim.input.night);
    const k = sim.shown;
    if (k === 'snow' || sim.dust > 0) this.drawDust(ctx, sim, W, H);
    if (a <= 0.001) return;
    if (k === 'rain') {
      this.overcast(ctx, sim.t, a, W, H);
      this.rain(ctx, sim.parts, a, dim, W, H);
    } else if (k === 'snow') this.snow(ctx, sim.parts, a, dim);
    else if (k === 'wind') this.wind(ctx, sim.parts, a, dim);
    else if (k === 'heatwave') this.heat(ctx, sim, a, dim, W, H);
  }

  private drawDust(ctx: CanvasRenderingContext2D, sim: WeatherSim, W: number, H: number): void {
    const veil = sim.shown === 'snow' ? sim.amt : 0;
    if (veil > 0) {
      ctx.fillStyle = `rgba(248,250,255,${N.snow.veil * veil})`;
      ctx.fillRect(0, 0, W, H);
    }
    if (sim.dust <= 0) return;
    const size = `${W}x${H}`;
    if (!this.dust || this.dustSize !== size) {
      this.dust = makeDust(W, H, this.random);
      this.dustSize = size;
    }
    ctx.globalAlpha = N.snow.dustMax * sim.dust;
    ctx.drawImage(this.dust, 0, 0);
    ctx.globalAlpha = 1;
  }

  private overcast(
    ctx: CanvasRenderingContext2D,
    t: number,
    a: number,
    W: number,
    H: number,
  ): void {
    const size = `${W}x${H}`;
    if (!this.clouds || this.cloudsSize !== size) {
      this.clouds = makeClouds(W, H, this.random);
      this.cloudsSize = size;
    }
    const off = (t * N.rain.overcast.cloudSpeed) % W;
    ctx.globalAlpha = N.rain.overcast.cloudAlpha * a;
    ctx.drawImage(this.clouds, off, 0);
    ctx.drawImage(this.clouds, off - W, 0);
    ctx.globalAlpha = 1;
  }

  private rain(
    ctx: CanvasRenderingContext2D,
    parts: readonly Part[],
    a: number,
    dim: number,
    W: number,
    H: number,
  ): void {
    ctx.fillStyle = `rgba(60,70,82,${N.rain.tint * a})`;
    ctx.fillRect(0, 0, W, H);
    ctx.lineCap = 'round';
    // Streaks in batches of similar opacity and width.
    for (const wide of [false, true]) {
      for (let b = 0; b < RAIN_BATCHES; b++) {
        const lo = b / RAIN_BATCHES;
        const hi = (b + 1) / RAIN_BATCHES;
        let any = false;
        ctx.beginPath();
        for (const p of parts) {
          if (p.k !== 'rain' || p.s > 1 !== wide) continue;
          // The far drops' opacity is 0.2–0.3 and the near ones' 0.34–0.52: bucket within each.
          const t = wide ? (p.a - 0.34) / 0.18 : (p.a - 0.2) / 0.1;
          if (t < lo || (t >= hi && b < RAIN_BATCHES - 1)) continue;
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - p.len * N.rain.slant, p.y - p.len);
          any = true;
        }
        if (!any) continue;
        const mid = wide ? 0.34 + 0.18 * ((lo + hi) / 2) : 0.2 + 0.1 * ((lo + hi) / 2);
        ctx.strokeStyle = `rgba(226,238,250,${mid * a * dim})`;
        ctx.lineWidth = wide ? 1.6 : 1;
        ctx.stroke();
      }
    }
    ctx.lineWidth = 1;
    for (const p of parts) {
      if (p.k !== 'ring') continue;
      const u = p.life / p.max;
      ctx.strokeStyle = `rgba(230,242,252,${0.5 * (1 - u) * a * dim})`;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.s * (0.3 + u), p.s * 0.45 * (0.3 + u), 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  private snow(
    ctx: CanvasRenderingContext2D,
    parts: readonly Part[],
    a: number,
    dim: number,
  ): void {
    for (const p of parts) {
      if (p.k !== 'snow') continue;
      ctx.globalAlpha = p.a * a * dim;
      const s = p.s * 2.2;
      ctx.drawImage(this.flake, p.x - s / 2, p.y - s / 2, s, s);
    }
    ctx.globalAlpha = 1;
  }

  private wind(
    ctx: CanvasRenderingContext2D,
    parts: readonly Part[],
    a: number,
    dim: number,
  ): void {
    ctx.lineCap = 'round';
    for (const p of parts) {
      if (p.k === 'swirl') {
        // A hand-drawn wind line: a wavy stroke that thickens toward its head, with a curl.
        const steps = 26;
        for (let i = 0; i < steps; i++) {
          const u0 = i / steps;
          const u1 = (i + 1) / steps;
          const x0 = p.x - p.len * (1 - u0);
          const x1 = p.x - p.len * (1 - u1);
          const y0 = p.y + Math.sin(u0 * 5 + p.ph) * p.s * u0;
          const y1 = p.y + Math.sin(u1 * 5 + p.ph) * p.s * u1;
          ctx.strokeStyle = `rgba(255,255,255,${0.9 * u1 * a * dim})`;
          ctx.lineWidth = 0.8 + 2.6 * u1;
          ctx.beginPath();
          ctx.moveTo(x0, y0);
          ctx.lineTo(x1, y1);
          ctx.stroke();
        }
        if (p.curl) {
          const hx = p.x;
          const hy = p.y + Math.sin(5 + p.ph) * p.s;
          ctx.strokeStyle = `rgba(255,255,255,${0.9 * a * dim})`;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(hx, hy - 9, 9, Math.PI * 0.5, Math.PI * 2.1, false);
          ctx.stroke();
        }
      } else if (p.k === 'leaf') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.globalAlpha = a * dim;
        ctx.fillStyle = p.c;
        ctx.beginPath();
        ctx.moveTo(-p.s, 0);
        ctx.quadraticCurveTo(0, -p.s * 0.75, p.s, 0);
        ctx.quadraticCurveTo(0, p.s * 0.75, -p.s, 0);
        ctx.fill();
        ctx.globalAlpha = a * dim * 0.5;
        ctx.strokeStyle = 'rgba(40,40,30,0.5)';
        ctx.lineWidth = 0.6;
        ctx.beginPath();
        ctx.moveTo(-p.s, 0);
        ctx.lineTo(p.s, 0);
        ctx.stroke();
        ctx.restore();
      }
    }
    ctx.globalAlpha = 1;
  }

  private heat(
    ctx: CanvasRenderingContext2D,
    sim: WeatherSim,
    a: number,
    dim: number,
    W: number,
    H: number,
  ): void {
    // The warm haze, warmer at the edges (the shimmer is drawn by the land).
    ctx.fillStyle = `rgba(255,140,52,${N.heat.tint * a})`;
    ctx.fillRect(0, 0, W, H);
    const grd = ctx.createRadialGradient(
      W / 2,
      H / 2,
      Math.min(W, H) * 0.35,
      W / 2,
      H / 2,
      Math.max(W, H) * 0.75,
    );
    grd.addColorStop(0, 'rgba(255,170,90,0)');
    grd.addColorStop(1, `rgba(255,128,40,${N.heat.edge * a})`);
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, W, H);
    ctx.lineCap = 'round';
    ctx.lineWidth = 1.4;
    for (const p of sim.parts) {
      if (p.k !== 'heatline') continue;
      const fade = Math.sin(Math.PI * (p.life / p.max));
      ctx.strokeStyle = `rgba(255,246,228,${0.28 * fade * a * dim})`;
      ctx.beginPath();
      for (let i = 0; i <= 12; i++) {
        const yy = p.y - (p.len * i) / 12;
        const xx = p.x + Math.sin(i * 0.9 + sim.t * 3 + p.ph) * 3.5;
        if (i) ctx.lineTo(xx, yy);
        else ctx.moveTo(xx, yy);
      }
      ctx.stroke();
    }
  }
}
