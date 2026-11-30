/**
 * Shelters (37-item-tiers.md, section 6; Phase 10.6 before it): carried in a
 * pack (1 slot) and set up on a tile, each a number of times by its Quality.
 * While it's up, every hiker on the tile is sheltered (safe from night events)
 * and sleeps for the shelter's own Energy, by its Quality (BALANCE.items.shelters),
 * plus its own effect (src/engine/items/shelters.ts).
 */
import { BALANCE } from '../../config/balance';
import type { Hooks, ItemDef, ItemType } from '../../engine/effects';
import { item } from './build';

const S = BALANCE.items.shelter;
const TABLE = BALANCE.items.shelters;

/** +1 Quality (up to 5) for these types crafted on this tile (the Lodge). */
const craftQuality = (name: string, types: readonly ItemType[]): Hooks => ({
  modifyCraft: (q) =>
    types.includes(q.type)
      ? {
          source: name,
          label: `${name}: +${S.craftQuality} Quality`,
          tone: 'bonus',
          quality: S.craftQuality,
        }
      : undefined,
});

/** A shelter: its card leads with the Energy a night's sleep under it gives. */
const shelter = (
  def: Omit<Parameters<typeof item>[0], 'type' | 'setups' | 'sleepEnergy'>,
): ItemDef => {
  const energy = TABLE[def.id]?.energy ?? [0, 0, 0, 0, 0];
  return item({
    ...def,
    type: 'shelter',
    text: `Sleeping here: +{sleep} Energy.${def.text ? ` ${def.text}` : ''}`,
    values: { ...def.values, sleep: energy },
    setups: TABLE[def.id]?.setups ?? [1, 1, 1, 1, 1],
    sleepEnergy: energy,
  });
};

export const SHELTERS: readonly ItemDef[] = [
  shelter({
    id: 'hammock',
    name: 'Hammock',
    tier: 1,
    text: '',
    recipe: 'Fur 2, Moss 1, Wood 2',
  }),
  shelter({
    id: 'tent',
    name: 'Tent',
    tier: 1,
    text: '',
    recipe: 'Fur 2, Wood 2, Moss 1, any 1',
  }),
  shelter({
    id: 'cabin',
    name: 'Cabin',
    tier: 2,
    text: '',
    recipe: 'Wood 4, Stone 2, Metal 1',
  }),
  shelter({
    // Reworked (Wyatt): an extra flip for food crafted here, not +1 Quality.
    id: 'tailgate',
    name: 'Tailgate',
    tier: 2,
    text: 'Food crafted on this tile gets 1 more flip.',
    recipe: 'Metal 3, Oil 2, any 2',
    hooks: {
      modifyCraft: (q) =>
        q.type === 'food'
          ? {
              source: 'Tailgate',
              label: `Tailgate: +${S.tailgateFlips} flip`,
              tone: 'bonus',
              cards: S.tailgateFlips,
            }
          : undefined,
    },
  }),
  shelter({
    id: 'yurt',
    name: 'Yurt',
    tier: 2,
    text: 'Hikers scavenging on this tile see 1 extra card.',
    recipe: 'Fur 3, Wood 2, Grass 1, any 1',
    hooks: {
      modifyScavenge: () => ({
        source: 'Yurt',
        label: `Yurt: +${S.yurtCards} card`,
        tone: 'bonus',
        cards: S.yurtCards,
      }),
    },
  }),
  shelter({
    id: 'hostel',
    name: 'Hostel',
    tier: 3,
    text: '+1 more with 2 or more hikers on the tile, and +1 again with all 4.',
    recipe: 'Wood 2, Stone 2, Clay 2, any 1',
    hooks: {
      modifyGain: (q, ctx) => {
        if (q.key !== 'sleep.energy') return undefined;
        const here = ctx.hikersOnTile(ctx.self.tileId).length;
        const h = S.hostel;
        const flat =
          (here >= h.company ? h.companyEnergy : 0) + (here >= h.everyone ? h.everyoneEnergy : 0);
        return flat ? { source: 'Hostel', flat } : undefined;
      },
    },
  }),
  shelter({
    id: 'treeHouse',
    name: 'Tree-House',
    tier: 4,
    text: 'Also protects every connected tile from night events.',
    recipe: 'Wood 4, Fur 1, Metal 1, Stone 1, any 1',
    shelterReach: 'guards',
  }),
  shelter({
    id: 'rv',
    name: 'RV',
    tier: 4,
    text: `Every connected tile also counts as sheltered, sleeping at ${S.rvNeighborEnergy} Energy.`,
    recipe: 'Metal 4, Oil 2, Shell 1, any 1',
    shelterReach: 'shelters',
  }),
  shelter({
    id: 'medicTent',
    name: 'Medic Tent',
    tier: 3,
    text: 'The first time each hiker sleeps here in each biome, they remove 1 injury.',
    recipe: 'Fur 3, Moss 2, Wood 2, Salt 1',
    // TODO(wyatt): a hiker with no injury to remove keeps their turn for a later night.
    placedHooks: (placed) => ({
      onSleep: (ctx) => {
        const key = `${ctx.self.id}@${ctx.state.sectionIndex}`;
        if (ctx.self.injuries === 0 || placed.healed?.includes(key)) return;
        placed.healed = [...(placed.healed ?? []), key];
        ctx.heal(ctx.self, S.medicInjuries, 'Medic Tent');
      },
    }),
  }),
  shelter({
    id: 'lodge',
    name: 'Lodge',
    tier: 3,
    text: 'Tools and clothes crafted on this tile get +1 Quality (up to 5).',
    recipe: 'Wood 4, Stone 2, Metal 1, Fur 1',
    hooks: craftQuality('Lodge', ['tool', 'clothes']),
  }),
];
