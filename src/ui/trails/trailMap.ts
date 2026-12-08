/**
 * The Skill Trails map's shape (skill-trails-window.jpg, look A): one
 * trailhead at the bottom and three trails winding gently up from it to
 * three columns of steps, plus the topographic lines behind. Since Phase 12c
 * (39-phase-12c.md, #19) each trail starts at the trailhead itself (no trunk
 * and fork), so the split sits low, clear of the steps' costs. A gate sits
 * halfway along the trail into a step that waits on party level. Worked out
 * from the map's size, in its own pixels. Pure.
 *
 * Since Dec 5 (48-hikers-games-and-gallery.md, section 2) a hiker can have 2
 * paths (they sit wider apart) and a path can have a fourth stop. A shared
 * Tier 4 (Double Trouble) sits between two paths where they meet.
 */

export interface Pt {
  x: number;
  y: number;
}

export interface TrailColumn {
  x: number;
  /** Where the tree's name sits. */
  nameY: number;
  /** The steps, Tier 1 first (3, or 4 on a map with a Tier 4). */
  nodes: Pt[];
  /** The path up to each step: from the trailhead to Tier 1, then step to step. */
  paths: string[];
  /** Halfway along each of those paths: where a party-level gate stands. */
  gates: Pt[];
}

/** A shared Tier 4: where two paths meet, the trail from each one's Tier 3, and its gate. */
export interface TrailJoin {
  node: Pt;
  paths: [string, string];
  gate: Pt;
}

export interface TrailMapShape {
  width: number;
  height: number;
  trailhead: Pt;
  columns: TrailColumn[];
  /** Two paths' shared Tier 4, when there is one. */
  join?: TrailJoin;
  /** Contour lines for the dark topographic background. */
  contours: string[];
}

export interface TrailMapOptions {
  /** How many paths: 2 or 3. */
  columns?: number;
  /** How many tiers the tallest path has: 3 or 4. */
  tiers?: number;
  /** The first two paths meet at a shared Tier 4. */
  join?: boolean;
}

/** A path's name is at most this big (px); a long one shrinks them all to fit. */
export const NAME_PX = 34;
/** About how wide a name's letters are, as a share of its size (Fraunces, italic). */
const NAME_EM = 0.56;
/** How much of the space between two paths a name may take. */
const NAME_ROOM = 0.92;

/**
 * One size for every path's name on this map: `NAME_PX`, or smaller when the
 * longest name wouldn't fit between its neighbours or inside the map's edge
 * (three paths with long names, like Graduate Mom's).
 */
export function nameSize(
  shape: Pick<TrailMapShape, 'width' | 'columns'>,
  names: readonly string[],
): number {
  const xs = shape.columns.map((c) => c.x);
  const room = Math.min(
    ...xs.map((x, i) =>
      Math.min(
        2 * x,
        2 * (shape.width - x),
        i > 0 ? x - xs[i - 1]! : Infinity,
        i < xs.length - 1 ? xs[i + 1]! - x : Infinity,
      ),
    ),
  );
  const longest = Math.max(1, ...names.map((n) => n.length));
  return Math.min(NAME_PX, Math.floor((room * NAME_ROOM) / (longest * NAME_EM)));
}

/** The paths' x, as a share of the width: two paths sit wider apart. */
const COLUMN_X: Readonly<Record<number, readonly number[]>> = {
  2: [0.3, 0.7],
  3: [0.19, 0.5, 0.81],
};

/** The tiers' y, as a share of the height, Tier 1 first. */
const TIER_Y: Readonly<Record<number, readonly number[]>> = {
  3: [0.71, 0.45, 0.2],
  4: [0.7, 0.527, 0.354, 0.181],
};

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

export function trailMap(
  width: number,
  height: number,
  options: TrailMapOptions = {},
): TrailMapShape {
  const count = options.columns === 2 ? 2 : 3;
  const tiers = options.tiers === 4 ? 4 : 3;
  const trailhead = { x: width / 2, y: height - 52 };
  const tierY = TIER_Y[tiers]!.map((k) => height * k);
  const xs = COLUMN_X[count]!.map((k) => width * k);
  const columns = xs.map((x, c): TrailColumn => {
    const nodes: Pt[] = tierY.map((y) => ({ x, y }));
    const side = c === 0 ? -1 : 1;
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
    const first = branch(trailhead, nodes[0]!);
    // Step to step, the bend swapping sides each time.
    const up = nodes.slice(1).map((n, k) => {
      const bend = k % 2 === 0 ? side : -side;
      return { d: wind(nodes[k]!, n, bend), gate: half(nodes[k]!, n, bend) };
    });
    return {
      x,
      nameY: 62,
      nodes,
      paths: [first.d, ...up.map((u) => u.d)],
      gates: [first.mid, ...up.map((u) => u.gate)],
    };
  });
  return {
    width,
    height,
    trailhead,
    columns,
    ...(options.join && tiers === 4 ? { join: joinOf(columns, tierY[3]!, width) } : {}),
    contours: contourLines(width, height),
  };
}

/** Two paths meeting: from each one's Tier 3 in to the middle, a little higher. */
function joinOf(columns: readonly TrailColumn[], y: number, width: number): TrailJoin {
  const node = { x: width / 2, y };
  const from = [columns[0]!.nodes[2]!, columns[1]!.nodes[2]!] as const;
  const meet = (a: Pt) => {
    const dy = a.y - node.y;
    return `M${f(a.x)} ${f(a.y)} C${f(a.x)} ${f(a.y - dy * 0.75)} ${f(node.x + (a.x - node.x) * 0.45)} ${f(
      node.y + 6,
    )} ${f(node.x)} ${f(node.y)}`;
  };
  return {
    node,
    paths: [meet(from[0]), meet(from[1])],
    // The gate stands just under where they meet.
    gate: { x: node.x, y: node.y + (from[0].y - node.y) * 0.55 },
  };
}
