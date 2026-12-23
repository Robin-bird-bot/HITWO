/**
 * The Woods Monster's gift (84-woods-monster-entrance-gift-and-song.md,
 * section 4): with Abundance high he takes an opportunity's place and holds
 * out three tomes, and the party picks one gift for everyone.
 *
 * - **The gifts:** Appetite, Energy or Morale to full, an injury healed, a
 *   good condition for `conditionDays` days, or a Tier IV item each.
 * - **Three different ones,** never one that would do nothing. When fewer
 *   than three kinds would do something (everyone full and nobody hurt),
 *   more of the conditions fill the tomes (Claude's call).
 * - **The draw** comes from the tile's own stream and stays on the open
 *   card, so a reload deals the same three.
 * - **Everyone** is every active hiker in the party, wherever they are.
 * - **For the stamps** it counts as an opportunity for each of them
 *   (Claude's call).
 */
import { BALANCE } from '../../config/balance';
import { WOODS_MONSTER_GIFT } from '../../content/minigameChallenges';
import { addCondition, hasCondition } from '../conditions';
import { cardSource } from '../injuries';
import { bagSlots } from '../inventory';
import { pushEvent } from '../log';
import { weightedPick } from '../rng';
import { countOpportunity } from '../stampCounts';
import { cureInjuries, shiftStat, statMax } from '../stats';
import type { GameState, Hiker, MonsterGift, StatName, TileId } from '../types';
import { applyEffects } from './applyEffects';
import { openNext } from './reveal';
import { monsterHikers, monsterStream } from './woodsMonster';

const G = BALANCE.woodsMonster.gifts;

/** What the log and the stats say gave it. */
const CAUSE = 'The Woods Monster’s gift';

/** How many tomes he holds out. */
export const GIFT_COUNT = 3;

/** The gifts that fill a stat. */
const STAT_GIFTS: Partial<Record<MonsterGift['kind'], StatName>> = {
  appetite: 'appetite',
  energy: 'energy',
  morale: 'morale',
};

const full = (state: GameState, h: Hiker, stat: StatName) =>
  h.stats[stat] >= statMax(state, h, stat);

/** Would this gift do something for at least one hiker? */
export function giftHelps(state: GameState, gift: MonsterGift): boolean {
  const party = monsterHikers(state);
  const stat = STAT_GIFTS[gift.kind];
  if (stat) return party.some((h) => !full(state, h, stat));
  if (gift.kind === 'heal') return party.some((h) => h.injuries > 0);
  if (gift.kind === 'condition') return party.some((h) => !hasCondition(h, gift.condition));
  return party.some((h) => h.inventory.bag.length < bagSlots(state, h).total);
}

/** The three gifts his tomes hold on this tile. */
export function drawGifts(state: GameState, tileId: TileId): MonsterGift[] {
  const rng = monsterStream(state, tileId, 'gift');
  const conditions = G.conditions
    .map((condition): MonsterGift => ({ kind: 'condition', condition }))
    .filter((g) => giftHelps(state, g));
  const others = (['appetite', 'energy', 'morale', 'heal', 'item'] as const)
    .map((kind): MonsterGift => ({ kind }))
    .filter((g) => giftHelps(state, g));
  const draw = (from: MonsterGift[]): MonsterGift => {
    const got = weightedPick(
      rng,
      from.map((g) => ({ item: g, weight: G.weights[g.kind] })),
    );
    from.splice(from.indexOf(got), 1);
    return got;
  };
  // One tome a kind: the condition tome's condition is drawn first, from its own list.
  const kinds = [...others, ...(conditions.length ? [draw(conditions)] : [])];
  const out: MonsterGift[] = [];
  while (out.length < GIFT_COUNT && kinds.length) out.push(draw(kinds));
  // Nothing else would help: more of the conditions.
  while (out.length < GIFT_COUNT && conditions.length) out.push(draw(conditions));
  return out;
}

export interface TakeMonsterGiftAction {
  type: 'takeMonsterGift';
  /** Which tome, from the left. */
  pick: number;
}

export function validateTakeMonsterGift(
  state: GameState,
  action: TakeMonsterGiftAction,
): string | undefined {
  const gifts = state.challenge?.gifts;
  if (!gifts) return 'The Woods Monster isn’t holding out a gift.';
  if (!gifts[action.pick]) return 'That isn’t one of his gifts.';
  return undefined;
}

/** The picked tome opens: the whole party gets it, and the tile is clear. */
export function applyTakeMonsterGift(state: GameState, action: TakeMonsterGiftAction): void {
  const open = state.challenge;
  const gift = open?.gifts?.[action.pick];
  if (!open || !gift) throw new Error('applyTakeMonsterGift: no gift open');
  const party = monsterHikers(state);
  pushEvent(state, { kind: 'monsterGift', gift, hikerIds: party.map((h) => h.id) });
  const stat = STAT_GIFTS[gift.kind];
  for (const h of party) {
    // To full, whatever would change a gain (Happy, Catsumer).
    if (stat) shiftStat(state, h, stat, statMax(state, h, stat) - h.stats[stat], CAUSE);
    else if (gift.kind === 'heal') cureInjuries(state, h, 1, CAUSE);
    else if (gift.kind === 'condition')
      addCondition(state, h, gift.condition, G.conditionDays, 'days', CAUSE);
    else
      applyEffects(
        state,
        {
          card: WOODS_MONSTER_GIFT,
          source: cardSource(WOODS_MONSTER_GIFT),
          tileId: open.tileId,
          targets: [h],
          onTile: [h],
          rolls: open.rolls,
        },
        [{ op: 'gainItem', tier: G.itemTier }],
      );
    countOpportunity(state, h.id);
  }
  delete state.challenge;
  openNext(state);
}
