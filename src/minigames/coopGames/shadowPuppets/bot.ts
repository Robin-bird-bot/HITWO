/**
 * Shadow Puppets' bot (89-co-op-games.md, sections 2 and 9): it looks at its
 * own part of the wall, sometimes picks wrong first, and turns a hand that
 * needs it.
 */
import { BALANCE } from '../../../config/balance';
import { nextFloat, pick } from '../../../engine/rng';
import type { CoopBot } from '../frame';
import { targetNow, type ShadowAct, type ShadowState } from './logic';
import { sameShadow } from './shapes';

const { bot: BOT } = BALANCE.coopGames.shadowPuppets;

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
  const { spots, parts } = targetNow(s);
  for (const [i, spot] of spots.entries()) {
    if (spot.place !== place) continue;
    const want = parts[i]!;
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
