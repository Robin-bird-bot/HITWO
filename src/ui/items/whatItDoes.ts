/** Plain words for what using an item will do (the stash menu's choices and confirm). */
import { BALANCE } from '../../config/balance';
import { injuryLimit } from '../../config/difficulty';
import { ITEMS } from '../../content';
import { CONDITIONS } from '../../content/conditions';
import { RESOURCES } from '../../content/resources';
import {
  clothesOf,
  itemText,
  partyOf,
  qualityOf,
  readCopy,
  statMax,
  targetOfUse,
  valueAt,
  workingTrait,
  xpForLevel,
  type GameState,
  type Hiker,
  type ItemInstance,
  type NodeType,
  type SlotType,
  type StatName,
} from '../../engine';
import { NODE_NAME } from '../map/looks';

const STAT_NAME: Record<StatName, string> = {
  appetite: 'Appetite',
  energy: 'Energy',
  morale: 'Morale',
};

/** A new slot, in words (Instruction Manual, a level-up). */
export const SLOT_WORDS: Record<SlotType, string> = {
  T: 'Trail slot',
  U: 'Utility slot',
  M: 'Morale slot',
  'T/U': 'Trail or Utility slot',
  'T/M': 'Trail or Morale slot',
  'U/M': 'Utility or Morale slot',
  W: 'Wild slot (any trait)',
  tag: 'Tag Team slot',
  trail: 'Skill Trails trait',
};

/**
 * "3 → 2 injuries", "wakes up", "Bleeding cured", "On Crutches for 3 days",
 * "+2 Morale", "Energy 4 → 10". A tool that works for a while (a Shovel)
 * says what its card says.
 */
export function whatItDoes(
  state: GameState,
  item: ItemInstance,
  target: Hiker,
  { conditionId, choice }: { conditionId?: string; choice?: string } = {},
): string[] {
  const def = ITEMS[item.itemId];
  const use = def?.use;
  if (!def || !use) return [];
  const quality = qualityOf(item);
  const v = (key: string) => valueAt(def.values?.[key], quality);
  const out: string[] = [];
  const everyone = targetOfUse(use) === 'tile';

  for (const id of use.cures ?? []) {
    if (target.conditions.some((c) => c.id === id)) out.push(`${CONDITIONS[id]?.name ?? id} cured`);
  }
  if (use.pickCondition && conditionId) {
    out.push(`${CONDITIONS[conditionId]?.name ?? conditionId} cured`);
  }
  if (use.allNegative) out.push('every negative condition cured');
  const n = use.injuries ?? 0;
  if (n > 0 && everyone) out.push(`${n} injury healed each`);
  else if (n > 0 && target.injuries > 0) {
    const after = Math.max(0, target.injuries - n);
    out.push(`${target.injuries} → ${after} injur${after === 1 ? 'y' : 'ies'}`);
    if (target.status === 'passedOut' && after < injuryLimit(state)) out.push('wakes up');
  }
  if (use.gives) {
    const g = use.gives;
    const days = valueAt(g.duration, quality);
    const unit = g.unit === 'days' ? 'day' : 'phase';
    out.push(`${CONDITIONS[g.id]?.name ?? g.id} for ${days} ${unit}${days === 1 ? '' : 's'}`);
  }
  if (use.morale) out.push(`+${v(use.morale)} Morale${everyone ? ' each' : ''}`);
  if (use.fillStat && choice) {
    const stat = choice as StatName;
    out.push(`${STAT_NAME[stat]} ${target.stats[stat]} → ${statMax(state, target, stat)}`);
  }
  if (use.averageStats) out.push('Appetite, Energy and Morale evened out');
  if (use.repair) {
    const add = v(use.repair.value);
    if (use.repair.which === 'one') {
      const c = clothesOf(target).find((i) => i.uid === choice);
      if (c) out.push(`${ITEMS[c.itemId]?.name ?? 'Clothes'} +${add} durability`);
    } else {
      out.push(`every worn clothing item +${add} durability`);
    }
  }
  if (use.abundance) {
    const add = v(use.abundance.value);
    out.push(`Abundance +${add}`);
  }
  if (use.addNode && choice) out.push(`a ${NODE_NAME[choice as NodeType]} node added here`);
  if (use.resources) {
    const node = use.resources.node;
    out.push(`${v(use.resources.value)} random ${node ? `${NODE_NAME[node]} ` : ''}resources`);
  }
  if (use.lampTonight) out.push('keeps watch here and next door tonight');
  if (use.map) out.push(itemText(def, quality).replace(/\.$/, ''));
  if (use.capsBonus) out.push(`+${BALANCE.items.walletCaps} to every caps gain, for good`);
  if (use.maxStat) {
    const max = statMax(state, target, use.maxStat);
    out.push(
      `maximum ${STAT_NAME[use.maxStat]} ${max} → ${max + BALANCE.items.serumMax}, for good`,
    );
  }
  if (use.levelXp) {
    const level = partyOf(state).level;
    const step = xpForLevel(level + 1) - xpForLevel(level);
    const { min, max } = BALANCE.items.diplomaXp;
    out.push(`+${Math.ceil(step * min)} to ${Math.ceil(step * max)} XP`);
  }
  if (use.randomTrait) out.push('a random Trail or Utility trait');
  if (use.copyTrait && choice) {
    const copy = readCopy(state, choice);
    if (copy) out.push(`${target.name} learns ${copy.def.name}`);
  }
  if (use.swapTrait && choice) {
    const name = workingTrait(
      state,
      target.slots[Number(choice)] ?? { type: 'W', traitId: null },
    )?.name;
    if (name) out.push(`pick 1 of 3 traits to replace ${name}`);
  }
  if (use.addSlot && choice) out.push(`a new ${SLOT_WORDS[choice as SlotType]}`);
  if (use.boost) {
    if (use.boost.chooseResource && choice) {
      const name = RESOURCES.find((r) => r.id === choice)?.name ?? choice;
      out.push(`${name} ×${v('mult')} as likely when scavenging this phase`);
    } else {
      out.push(itemText(def, quality).replace(/\.$/, ''));
    }
  }
  return out;
}

/** "2 uses left after this", or "The Shovel is used up." */
/** What the stash menu can do with a bag item, for labels: "eat, give or drop". */
export function itemVerbs(itemId: string): string {
  const def = ITEMS[itemId];
  const first =
    def?.type === 'clothes'
      ? 'put on'
      : def?.type === 'food'
        ? 'eat'
        : def?.type === 'shelter'
          ? 'place'
          : def?.type === 'present'
            ? 'open'
            : def?.use
              ? 'use'
              : '';
  // Giving and dropping are drags now (42-phase-12e.md, section 7).
  return first || 'look';
}

export function usesAfter(item: ItemInstance, name: string): string {
  if (ITEMS[item.itemId]?.type === 'trinket') return `The ${name} is used up.`;
  const left = (item.usesLeft ?? 1) - 1;
  if (left > 0) return `${left} use${left === 1 ? '' : 's'} left after this.`;
  return `The ${name} ${name.endsWith('s') ? 'are' : 'is'} used up.`;
}
