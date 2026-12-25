/**
 * Corral's demo bot: from the fence, ropes off a small box (out, across,
 * back) while the elk is far away; otherwise waits.
 */
import { playing } from '../quick/turns';
import {
  canStep,
  COLS,
  DIRS,
  FENCE,
  OPEN,
  ROWS,
  onEdge,
  viewOf,
  type CorralState,
  type Dir,
} from './logic';

const open = (s: CorralState, x: number, y: number) =>
  x > 0 && y > 0 && x < COLS - 1 && y < ROWS - 1 && s.cells[y * COLS + x] === OPEN;

export function corralBot(s: CorralState, mem: Record<string, unknown>): Dir | null {
  if (s.over || !playing(s.turns)) return null;
  const { x, y } = s.hiker;
  let plan = mem.plan as Dir[] | undefined;
  if (!s.rope.length && plan && !plan.length) plan = undefined;
  if (!plan || !plan.length) {
    if (s.rope.length) return (mem.back as Dir | undefined) ?? null;
    const far = Math.hypot(s.elk.x - x, s.elk.y - y) > 16;
    const inDir = ([0, 1, 2, 3] as Dir[]).find((d) => open(s, x + DIRS[d][0], y + DIRS[d][1]));
    if (!far || inDir === undefined) {
      // Walk the fence toward the far side from the elk.
      const ways = ([0, 1, 2, 3] as Dir[]).filter((d) =>
        onEdge(s.cells, x + DIRS[d][0], y + DIRS[d][1]),
      );
      return (
        ways.sort(
          (a, b) =>
            Math.hypot(s.elk.x - (x + DIRS[b][0]), s.elk.y - (y + DIRS[b][1])) -
            Math.hypot(s.elk.x - (x + DIRS[a][0]), s.elk.y - (y + DIRS[a][1])),
        )[0] ?? null
      );
    }
    const side = ((inDir + 1) % 4) as Dir;
    const across = [side, ((inDir + 3) % 4) as Dir].sort((a, b) => {
      let na = 0;
      let nb = 0;
      while (
        na < 20 &&
        open(s, x + DIRS[inDir][0] * 6 + DIRS[a][0] * na, y + DIRS[inDir][1] * 6 + DIRS[a][1] * na)
      )
        na++;
      while (
        nb < 20 &&
        open(s, x + DIRS[inDir][0] * 6 + DIRS[b][0] * nb, y + DIRS[inDir][1] * 6 + DIRS[b][1] * nb)
      )
        nb++;
      return nb - na;
    })[0]!;
    plan = [...Array(6).fill(inDir), ...Array(10).fill(across)];
    mem.back = (inDir + 2) % 4;
    mem.plan = plan;
  }
  const d = plan.shift()!;
  mem.plan = plan;
  const nx = x + DIRS[d][0];
  const ny = y + DIRS[d][1];
  if (s.cells[ny * COLS + nx] === FENCE && s.rope.length) mem.plan = [];
  return d;
}

/** Online, for a player who's gone: the same, round anyone's rope that's in the way. */
export function corralSeatBot(
  s: CorralState,
  seat: number,
  mem: Record<string, unknown>,
): Dir | null {
  if (!s.ropers?.[seat]) return null;
  const v = viewOf(s, seat);
  const d = corralBot(v, mem);
  if (d === null || canStep(v, d)) return d;
  return ([1, 3, 2, 0] as const).map((k) => ((d + k) % 4) as Dir).find((w) => canStep(v, w)) ?? d;
}
