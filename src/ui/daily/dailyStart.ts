/**
 * A daily's party (74-stamps-daily-and-pass-and-play.md, section 4.10):
 * START goes straight to packing, without Hiker Select, so the day's hikers
 * hike in the pass's spot colors, each on the path the theme gives them
 * (76-daily-paths-geocache-and-gallery.md, section 1.4).
 */
import type { HikerSetup } from '../../engine';
import { pathsFor, type Daily } from '../../store/daily';
import type { PlayerColorId } from '../../content/playerColors';
import { startingParty, type Starts } from '../select/selection';

/**
 * Each hiker's path for a try: Set, the class's; Pick, the pass's pick
 * (else the first); Random, the try's roll; Surprise, the first.
 */
export const dailyStarts = (
  daily: Pick<Daily, 'dayKey' | 'theme' | 'hikers'>,
  picks: Readonly<Record<string, string>>,
  tryNo: number,
): Starts => pathsFor(daily, picks, tryNo);

/** The day's hikers as the hike's party, on these paths, in the pass's spot colors. */
export const dailySetups = (
  daily: Pick<Daily, 'hikers'>,
  starts: Starts,
  colors: readonly PlayerColorId[],
): HikerSetup[] => startingParty(daily.hikers.ids, starts, colors);
