/**
 * YOUR HIKERS under the Trading Post's tabs (55-medium-fixes-caps-and-the-
 * shop.md, section 10.3): the hikers this pass has (open from the start, or
 * unlocked) of every hiker who can be played, and how many are complete
 * (their repeats used up, 13.4).
 */
import { BALANCE } from '../../config/balance';
import { lockOf, readyHikerIds } from '../../content/hikerLocks';
import type { TrailPass } from '../../store/passes';

export interface YourHikers {
  /** Every hiker who can be played (not WIP), the pass's first, each in roster order. */
  faces: { id: string; have: boolean }[];
  have: number;
  total: number;
  /** Hikers with every repeat used. */
  complete: number;
}

export function yourHikers(pass: Pick<TrailPass, 'record' | 'repeats'>): YourHikers {
  const ready = readyHikerIds();
  // Dev mode's open-everyone doesn't count here: the pass's own hikers only.
  const has = (id: string) => lockOf(id, pass.record.unlocked, false) === 'open';
  const mine = ready.filter(has);
  const rest = ready.filter((id) => !has(id));
  return {
    faces: [...mine.map((id) => ({ id, have: true })), ...rest.map((id) => ({ id, have: false }))],
    have: mine.length,
    total: ready.length,
    complete: Object.values(pass.repeats).filter((n) => n >= BALANCE.packs.repeats).length,
  };
}
