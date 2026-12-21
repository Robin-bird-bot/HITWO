/**
 * A daily's party (74-stamps-daily-and-pass-and-play.md, section 4.10):
 * START goes straight to packing, without Hiker Select, so the day's hikers
 * hike in the pass's spot colors, each on their first path.
 */
import { TREES_BY_HIKER } from '../../content/trails/trees';
import type { HikerSetup } from '../../engine';
import type { Daily } from '../../store/daily';
import type { PlayerColorId } from '../../content/playerColors';
import { startingParty, type Starts } from '../select/selection';

/** Each hiker with paths starts on their first. */
export function dailyStarts(ids: readonly string[]): Starts {
  return Object.fromEntries(
    ids.flatMap((id) => {
      const first = TREES_BY_HIKER.get(id)?.trees[0]?.id;
      return first ? [[id, first]] : [];
    }),
  );
}

/** The day's hikers as the hike's party, in the pass's spot colors. */
export const dailySetups = (
  daily: Pick<Daily, 'hikers'>,
  colors: readonly PlayerColorId[],
): HikerSetup[] => startingParty(daily.hikers.ids, dailyStarts(daily.hikers.ids), colors);
