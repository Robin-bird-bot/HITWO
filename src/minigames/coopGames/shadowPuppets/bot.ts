/**
 * Shadow Puppets' bot (89-co-op-games.md, sections 2 and 9; 97, section 6):
 * it looks at the shape, sometimes picks wrong first, and turns a hand that
 * needs it. When the hands all share one spot, any of them can hold any part:
 * it takes one nobody's holding yet.
 */
import { BALANCE } from '../../../config/balance';
import { nextFloat, pick } from '../../../engine/rng';
import type { CoopBot } from '../frame';
import { ownSpots, shownNow, targetNow, type ShadowAct, type ShadowState } from './logic';
import { sameShadow, type Part } from './shapes';

const { bot: BOT } = BALANCE.coopGames.shadowPuppets;

/** Which part each hand should hold, given what they all hold now (in the target's order). */
export function sharedOut(s: ShadowState): Part[] {
  const { parts } = targetNow(s);
  if (ownSpots(s.tier, s.players)) return [...parts];
  const shown = shownNow(s);
  const wants: (Part | null)[] = parts.map(() => null);
  const left = new Set(parts.keys());
  const claim = (is: (has: Part, want: Part) => boolean) =>
    shown.forEach((has, i) => {
      if (!has || wants[i]) return;
      for (const k of left)
        if (is(has, parts[k]!)) {
          wants[i] = parts[k]!;
          left.delete(k);
          return;
        }
    });
  // A hand that's holding one keeps it, then one that only needs turning.
  claim(sameShadow);
  claim((has, want) => has.shape === want.shape);
  // The rest: its own if nobody has it, or the next one going.
  parts.forEach((p, i) => {
    if (!wants[i] && left.delete(i)) wants[i] = p;
  });
  return wants.map((w) => {
    if (w) return w;
    const [k] = left;
    left.delete(k!);
    return parts[k!]!;
  });
}

export const shadowBot: CoopBot<ShadowState, ShadowAct> = (s, place, memory, rng, time) => {
  const mem = memory as { next?: number; round?: number };
  if (s.end || s.litAt !== null) return null;
  const wait = (sec: number) => (mem.next = time + sec * (0.7 + nextFloat(rng) * 0.6));
  if (mem.round !== s.round) {
    // A new shape: they look at it first.
    mem.round = s.round;
    wait(BOT.lookSec);
    return null;
  }
  if (time < mem.next!) return null;
  const wants = sharedOut(s);
  for (const [i, spot] of targetNow(s).spots.entries()) {
    if (spot.place !== place) continue;
    const want = wants[i]!;
    const has = s.hands[place]![spot.hand]!;
    if (has.shape === want.shape) {
      if (sameShadow({ shape: has.shape, turn: has.turn }, want)) continue;
      wait(BOT.turnSec);
      return { k: 'turn', hand: spot.hand };
    }
    wait(BOT.pickSec);
    const wrong = has.shape === null && nextFloat(rng) < BOT.wrong;
    const shape = wrong
      ? pick(
          rng,
          s.shapes.filter((o) => o !== want.shape),
        )
      : want.shape;
    return { k: 'pick', hand: spot.hand, shape };
  }
  wait(0.3);
  return null;
};
