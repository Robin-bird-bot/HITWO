/** Cocoa Counter's demo bot: goes to whoever's nearest the pot without a mug coming, and slides one. */
import { playing } from '../quick/turns';
import type { CocoaCounterState } from './logic';

export type CocoaAction = 'up' | 'down' | 'serve';

export function cocoaCounterBot(
  s: CocoaCounterState,
  mem: Record<string, unknown>,
): CocoaAction | null {
  if (s.over || !playing(s.turns) || s.shiftOver) return null;
  if (typeof mem.last === 'number' && s.time - mem.last < 0.16) return null;
  const waiting = s.customers
    .filter((c) => c.state === 'walk')
    .filter((c) => {
      const coming = s.mugs.filter((m) => m.counter === c.counter).length;
      const ahead = s.customers.filter(
        (o) => o.counter === c.counter && o.state === 'walk' && o.x >= c.x,
      ).length;
      return coming < ahead;
    })
    .sort((a, b) => b.x - a.x)[0];
  if (!waiting) return null;
  mem.last = s.time;
  if (waiting.counter < s.at) return 'up';
  if (waiting.counter > s.at) return 'down';
  return 'serve';
}
