/** Logjam's demo bot: plays the puzzle's known answer, a move every [0.7 s]. */
import { playing } from '../quick/turns';
import type { LogjamState } from './logic';

export function logjamBot(
  s: LogjamState,
  mem: Record<string, unknown>,
): { log: number; delta: number } | null {
  if (s.over || !playing(s.turns) || s.done) return null;
  const key = `${s.turns.at}`;
  if (mem.turn !== key) {
    mem.turn = key;
    mem.step = 0;
    mem.at = s.time;
  }
  if (s.time - (mem.at as number) < 0.7) return null;
  const move = s.puzzle.solution[mem.step as number];
  if (!move) return null;
  mem.step = (mem.step as number) + 1;
  mem.at = s.time;
  return { log: s.logs.findIndex((l) => l.ch === move[0]), delta: move[1] };
}
