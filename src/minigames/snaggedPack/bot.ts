/**
 * Snagged Pack's demo bot (docs/design/30-quick-minigames.md, section 4;
 * Dec 8, 57-minigame-changes.md, section 9.4): it draws each pair's answer
 * (so it meets the rings, diamonds, tags and filling every cell), the pair
 * with the fewest ways out first, slowly, and starts the wrong way now and
 * then. A rope in the way of an answer is cleared first.
 */
import { BALANCE } from '../../config/balance';
import { nextFloat } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import { playing } from '../quick/turns';
import { neighbors, type Pair } from './boards';
import { ropeAt, socketAt, type SnaggedState } from './logic';

const BOT = BALANCE.minigames.snaggedPack.bot;

export type SnaggedMove =
  | { kind: 'grab'; cell: number }
  | { kind: 'drag'; cell: number }
  | { kind: 'release' }
  | { kind: 'clear'; color: number };

/** Whether a rope of `color` could go into a cell (empty, its own rope, or its own socket). */
function open(s: SnaggedState, color: number, cell: number): boolean {
  const socket = socketAt(s, cell);
  if (socket) return socket.color === color;
  const rope = ropeAt(s, cell);
  return rope === null || rope === color;
}

/** Whether a color's rope is its answer already. */
function onAnswer(s: SnaggedState, p: Pair): boolean {
  const r = s.ropes[p.color];
  if (!r || r.length !== p.path.length) return false;
  return (
    r.every((c, k) => c === p.path[k]) || r.every((c, k) => c === p.path[p.path.length - 1 - k])
  );
}

export function snaggedPackBot(
  s: SnaggedState,
  mem: Record<string, unknown>,
  rng: RngState,
  time: number,
): SnaggedMove | null {
  // Nothing to do during a hand-off, or while a fail's answer shows (58, section 21).
  if (s.over || !playing(s.turns) || s.answer) {
    mem.plan = null;
    return null;
  }
  if (time < ((mem.next as number | undefined) ?? 0)) return null;
  const plan = mem.plan as { cells: number[]; at: number } | null | undefined;
  if (plan) {
    mem.next = time + BOT.cellSec;
    if (plan.at === 0) {
      plan.at = 1;
      return { kind: 'grab', cell: plan.cells[0]! };
    }
    if (plan.at < plan.cells.length && s.drag !== null) {
      return { kind: 'drag', cell: plan.cells[plan.at++]! };
    }
    mem.plan = null;
    mem.next = time + BOT.thinkSec[0] + nextFloat(rng) * (BOT.thinkSec[1] - BOT.thinkSec[0]);
    return { kind: 'release' };
  }
  // The next rope: a pair not yet on its answer, the one with the fewest ways out first.
  const next = s.board.pairs
    .filter((p) => !onAnswer(s, p))
    .map((p) => ({
      p,
      ways: [p.a, p.b].flatMap((c) => neighbors(s.size, c)).filter((c) => open(s, p.color, c))
        .length,
    }))
    .sort((x, y) => x.ways - y.ways || x.p.path.length - y.p.path.length)[0];
  if (!next) return null;
  // Another rope in the way of its answer: clear it and think again.
  const blocking = next.p.path
    .map((c) => ropeAt(s, c))
    .find((c) => c !== null && c !== next.p.color);
  if (blocking !== undefined && blocking !== null) {
    mem.next = time + BOT.thinkSec[0];
    return { kind: 'clear', color: blocking };
  }
  const cells = [...next.p.path];
  // Now and then it starts the wrong way, and backs up.
  const wrong = neighbors(s.size, cells[0]!).find(
    (c) => c !== cells[1] && open(s, next.p.color, c) && !socketAt(s, c),
  );
  if (wrong !== undefined && nextFloat(rng) < BOT.wrongChance) cells.splice(1, 0, wrong, cells[0]!);
  mem.plan = { cells, at: 0 };
  return null;
}
