/**
 * The Skill Trails map's shape (skill-trails-window.jpg, look A): one
 * trailhead at the bottom and three trails winding gently up from it to
 * three columns of steps, plus the topographic lines behind. Since Phase 12c
 * (39-phase-12c.md, #19) each trail starts at the trailhead itself (no trunk
 * and fork), so the split sits low, clear of the steps' costs. A gate sits
 * halfway along the trail into a step that waits on party level. Worked out
 * from the map's size, in its own pixels. Pure.
 */

export interface Pt {
  x: number;
  y: number;
}

export interface TrailColumn {
  x: number;
  /** Where the tree's name sits. */
  nameY: number;
  /** The steps, Tier 1 first. */
  nodes: [Pt, Pt, Pt];
  /** The path up to each step: from the trailhead to Tier 1, then step to step. */
  paths: [string, string, string];
  /** Halfway along each of those paths: where a party-level gate stands. */
  gates: [Pt, Pt, Pt];
}

export interface TrailMapShape {
  width: number;
  height: number;
  trailhead: Pt;
  columns: [TrailColumn, TrailColumn, TrailColumn];
  /** Contour lines for the dark topographic background. */
  contours: string[];
}

const f = (n: number) => n.toFixed(1);

/** A gentle S between two points straight above each other, bending to `side`. */
function wind(a: Pt, b: Pt, side: number): string {
  const dy = a.y - b.y;
  return `M${f(a.x)} ${f(a.y)} C${f(a.x + 30 * side)} ${f(a.y - dy * 0.35)} ${f(b.x - 30 * side)} ${f(
    b.y + dy * 0.35,
  )} ${f(b.x)} ${f(b.y)}`;
}

/** A cubic Bézier's point at t. */
function bezier(p0: Pt, p1: Pt, p2: Pt, p3: Pt, t: number): Pt {
  const u = 1 - t;
  const a = u * u * u;
  const b = 3 * u * u * t;
  const c = 3 * u * t * t;
  const d = t * t * t;
  return {
    x: a * p0.x + b * p1.x + c * p2.x + d * p3.x,
    y: a * p0.y + b * p1.y + c * p2.y + d * p3.y,
  };
}

/** From the trailhead out to a column's first step: out to its side low down, then up. */
function branch(from: Pt, to: Pt): { d: string; mid: Pt } {
  const dx = to.x - from.x;
  const c1 =
    Math.abs(dx) < 1
      ? { x: from.x - 24, y: from.y - 40 }
      : { x: from.x + dx * 0.55, y: from.y - 8 };
  const c2 =
    Math.abs(dx) < 1
      ? { x: to.x + 24, y: to.y + 50 }
      : { x: to.x - dx * 0.05, y: to.y + (from.y - to.y) * 0.7 };
  return {
    d: `M${f(from.x)} ${f(from.y)} C${f(c1.x)} ${f(c1.y)} ${f(c2.x)} ${f(c2.y)} ${f(to.x)} ${f(to.y)}`,
    mid: bezier(from, c1, c2, to, 0.5),
  };
}

/** A small, stable hash in 0–1 (no randomness: the same map every time). */
const hash = (n: number) => {
  const x = Math.sin(n * 91.7 + 17.3) * 43758.5453;
  return x - Math.floor(x);
};

/** Wavy closed loops around a few hill tops. */
function contourLines(w: number, h: number): string[] {
  const hills = [
    { x: w * 0.18, y: h * 0.3, r: w * 0.05 },
    { x: w * 0.62, y: h * 0.22, r: w * 0.04 },
    { x: w * 0.85, y: h * 0.7, r: w * 0.05 },
    { x: w * 0.38, y: h * 0.78, r: w * 0.035 },
  ];
  const out: string[] = [];
  hills.forEach((hill, k) => {
    for (let ring = 0; ring < 6; ring++) {
      const r = hill.r * (1 + ring * 0.75);
      const pts: Pt[] = [];
      const n = 28;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const wobble =
          1 + 0.18 * Math.sin(a * 3 + k + ring * 0.7) + 0.08 * (hash(k * 97 + ring * 13 + i) - 0.5);
        pts.push({
          x: hill.x + Math.cos(a) * r * wobble * 1.35,
          y: hill.y + Math.sin(a) * r * wobble,
        });
      }
      // A smooth closed curve through the points (midpoint quadratics).
      const mid = (p: Pt, q: Pt) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
      const start = mid(pts[n - 1]!, pts[0]!);
      let d = `M${f(start.x)} ${f(start.y)}`;
      for (let i = 0; i < n; i++) {
        const p = pts[i]!;
        const m = mid(p, pts[(i + 1) % n]!);
        d += ` Q${f(p.x)} ${f(p.y)} ${f(m.x)} ${f(m.y)}`;
      }
      out.push(`${d} Z`);
    }
  });
  return out;
}

export function trailMap(width: number, height: number): TrailMapShape {
  const trailhead = { x: width / 2, y: height - 52 };
  const tierY = [height * 0.71, height * 0.45, height * 0.2] as const;
  const xs = [width * 0.19, width * 0.5, width * 0.81] as const;
  const columns = xs.map((x, c): TrailColumn => {
    const nodes: [Pt, Pt, Pt] = [
      { x, y: tierY[0] },
      { x, y: tierY[1] },
      { x, y: tierY[2] },
    ];
    const side = c === 0 ? -1 : 1;
    const first = branch(trailhead, nodes[0]);
    // A gate stands a little below halfway up the S (from the lower step), clear of the
    // upper step's name and cost.
    const half = (a: Pt, b: Pt, bend: number) => {
      const dy = a.y - b.y;
      return bezier(
        a,
        { x: a.x + 30 * bend, y: a.y - dy * 0.35 },
        { x: b.x - 30 * bend, y: b.y + dy * 0.35 },
        b,
        0.36,
      );
    };
    return {
      x,
      nameY: 62,
      nodes,
      paths: [first.d, wind(nodes[0], nodes[1], side), wind(nodes[1], nodes[2], -side)],
      gates: [first.mid, half(nodes[0], nodes[1], side), half(nodes[1], nodes[2], -side)],
    };
  }) as [TrailColumn, TrailColumn, TrailColumn];
  return {
    width,
    height,
    trailhead,
    columns,
    contours: contourLines(width, height),
  };
}
