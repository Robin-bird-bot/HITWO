/** Cashing out's words (95-96-game-text.md, "Cashing out"). */
import type { SlotPlace } from '../../store/passes';
import type { CapsAmount } from '../../store/goldenCaps';
import { capsWord } from '../shop/shopWords';

/** Under an unfinished hike's slot, with a golden cap: `CASH OUT · 12`. */
export const cashOutButton = (caps: CapsAmount): string => `CASH OUT · ${caps.gold}`;

/** In the hike's menu. */
export const cashOutMenu = (caps: CapsAmount): string => `END HIKE · CASH OUT ${caps.gold}`;

/** The daily's slot has no number (Claude's call), nor does a hike with no slot. */
export const cashOutTitle = (slot: SlotPlace | null): string =>
  slot === null
    ? 'Cash out this hike?'
    : slot === 'daily'
      ? 'Cash out the Daily Challenge?'
      : `Cash out Slot ${slot + 1}?`;

/** Black Diamond's prismatic caps are named too, when there are some (Claude's call). */
export function cashOutLine({ gold, prism }: CapsAmount): string {
  const caps = `${gold} ${capsWord('gold', gold)}`;
  const and = prism ? ` and ${prism} ${capsWord('prism', prism)}` : '';
  return `The hike ends here and counts as abandoned. You get ${caps}${and} for how far you got.`;
}

export const CASH_OUT = 'CASH OUT';
export const KEEP_HIKING = 'KEEP HIKING';
