/**
 * Fake Trail Signs' bot, for a player who's gone in an online hike
 * (88-minigames-online.md, section 1): it reads its rules, says REAL or FAKE
 * by them, and when its hiker is up answers FAKE if anyone said so. Now and
 * then it misjudges its own rules.
 */
import { BALANCE } from '../../config/balance';
import { nextFloat } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import { rulesOf, upSeat, waitsFor, type FakeSignsAct, type FakeSignsState } from './logic';
import { broken } from './rules';

const ONLINE = BALANCE.online.minigames.fakeSigns;

export function fakeSignsBot(
  s: FakeSignsState,
  seat: number,
  mem: Record<string, unknown>,
  rng: RngState,
  time: number,
): FakeSignsAct | null {
  const { team, round, index } = s;
  if (!team || !waitsFor(s).includes(seat)) return null;
  const now = `${s.phase}:${round}:${index}`;
  if (mem.now !== now) {
    mem.now = now;
    mem.at = time + ONLINE.botSec;
  }
  if (time < (mem.at as number)) return null;
  mem.at = time + ONLINE.botSec;
  if (s.phase === 'rules') return { k: 'ok', round };
  const p = s.signs[index];
  if (!p) return null;
  const mine = broken(rulesOf(s), p.sign).some((i) => team.rules[i]!.by === seat);
  const judged = nextFloat(rng) < ONLINE.botRight ? mine : !mine;
  const told = seat === upSeat(s) && Object.values(team.said).includes('fake');
  return { k: 'say', round, index, said: judged || told ? 'fake' : 'real' };
}
