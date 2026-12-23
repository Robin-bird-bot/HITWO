/**
 * How the Woods Monster's gifts look and read
 * (84-woods-monster-entrance-gift-and-song.md, sections 4.1 and 4.2): each
 * tome's art and color, its label's two lines, the line that shows once it's
 * open, and the trail log's.
 */
import { asset } from '../../config/assets';
import { BALANCE } from '../../config/balance';
import { CONDITIONS } from '../../content/conditions';
import type { MonsterGift } from '../../engine/types';
import { ROMAN } from '../levels/howHard';

const G = BALANCE.woodsMonster.gifts;

export interface GiftLook {
  /** The tome's file, shut and open (the item tome: its first color). */
  tome: string;
  open: string;
  color: string;
  label: string;
  sub: string;
  result: string;
}

const file = (name: string) => asset(`woods-monster/${name}.png`);

export const GIFT_PROMPT = 'PICK ONE GIFT FOR THE WHOLE PARTY';

/** ← → from a tome (or from none), as far as the ends. */
export function nextTome(
  at: number | null,
  key: 'ArrowLeft' | 'ArrowRight',
  count: number,
): number {
  if (at === null) return key === 'ArrowRight' ? 0 : count - 1;
  return Math.max(0, Math.min(count - 1, at + (key === 'ArrowRight' ? 1 : -1)));
}

/** The item tome steps through the rune colors, as his words do (section 4.2). */
export const ITEM_TOMES = [
  { tome: file('tome-item-purple'), color: '#b98cf0' },
  { tome: file('tome-item-red'), color: '#e5624a' },
  { tome: file('tome-item-yellow'), color: '#f2d25a' },
  { tome: file('tome-item-orange'), color: '#f0913a' },
  { tome: file('tome-item-blue'), color: '#6fb6ff' },
] as const;

/** What each condition does, short enough for a tome's label. */
const CONDITION_SUB: Readonly<Record<string, string>> = {
  inspired: 'EVERY XP GAIN DOUBLED',
  lucky: `+${BALANCE.conditions.luck} LUCK TO SCAVENGE AND CRAFT`,
  happy: `MORALE GAINS ARE ${BALANCE.conditions.happyExtra} LARGER`,
  refreshed: 'NOBODY LOSES ENERGY',
  full: 'NOBODY LOSES APPETITE',
};

const conditionName = (id: string) => CONDITIONS[id]?.name ?? id;

export function giftLook(gift: MonsterGift): GiftLook {
  const art = (kind: string) => ({ tome: file(`tome-${kind}`), open: file(`tome-${kind}-open`) });
  switch (gift.kind) {
    case 'appetite':
      return {
        ...art('appetite'),
        color: '#f0913a',
        label: 'APPETITE TO FULL',
        sub: 'FOR EVERYONE',
        result: 'EVERYONE’S APPETITE IS FULL!',
      };
    case 'energy':
      return {
        ...art('energy'),
        color: '#f2d25a',
        label: 'ENERGY TO FULL',
        sub: 'FOR EVERYONE',
        result: 'EVERYONE’S ENERGY IS FULL!',
      };
    case 'morale':
      return {
        ...art('morale'),
        color: '#b98cf0',
        label: 'MORALE TO FULL',
        sub: 'FOR EVERYONE',
        result: 'EVERYONE’S MORALE IS FULL!',
      };
    case 'heal':
      return {
        ...art('heal'),
        color: '#e5624a',
        label: 'HEAL AN INJURY',
        sub: 'FOR EVERYONE HURT',
        result: 'INJURIES HEALED!',
      };
    case 'condition': {
      const name = conditionName(gift.condition).toUpperCase();
      return {
        ...art('condition'),
        color: '#6fb6ff',
        label: `${name} · ${G.conditionDays} DAYS`,
        sub: CONDITION_SUB[gift.condition] ?? '',
        result: `EVERYONE IS ${name}!`,
      };
    }
    case 'item':
      return {
        ...ITEM_TOMES[0],
        open: file('tome-item-open'),
        label: 'AN ITEM EACH',
        sub: `A RANDOM TIER ${ROMAN[G.itemTier]} ITEM`,
        result: 'AN ITEM FOR EVERYONE!',
      };
  }
}

/** The trail log's line. */
export function giftLine(gift: MonsterGift): string {
  switch (gift.kind) {
    case 'appetite':
      return 'The Woods Monster filled everyone’s Appetite.';
    case 'energy':
      return 'The Woods Monster filled everyone’s Energy.';
    case 'morale':
      return 'The Woods Monster filled everyone’s Morale.';
    case 'heal':
      return 'The Woods Monster healed an injury for everyone hurt.';
    case 'condition':
      return `The Woods Monster made everyone ${conditionName(gift.condition)} for ${G.conditionDays} days.`;
    case 'item':
      return `The Woods Monster gave everyone a Tier ${ROMAN[G.itemTier]} item.`;
  }
}
