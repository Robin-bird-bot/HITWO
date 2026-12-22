/**
 * Tools (docs/design/37-item-tiers.md, section 9; 03-items.md before it).
 * Uses come from Quality; a tool is gone when they run out. Bracketed first
 * guesses are in BALANCE.itemNumbers. `use` says who a tool is for and what it does
 * (src/engine/actions/useItem.ts); `boostHooks` are what it does while it
 * lasts (src/engine/items/boosts.ts). The moving and scouting tools, Fire
 * Flower and Poo Bag pick a tile on the map (src/engine/items/scout.ts).
 */
import { BALANCE } from '../../config/balance';
import type { Hooks, ItemDef, ItemUse, ScavengeModifier } from '../../engine/effects';
import type { NodeType, ResourceId } from '../../engine/types';
import { RESOURCES } from '../resources';
import { NUM, item, q, qn } from './build';

const M = BALANCE.medical;
const tool = (def: Omit<Parameters<typeof item>[0], 'type'>): ItemDef =>
  item({ ...def, type: 'tool' });

const NODE_NAME: Record<NodeType, string> = {
  forest: 'Forest',
  river: 'River',
  wildlife: 'Wildlife',
  mountain: 'Mountain',
};
const cards = (n: number) => `${n} card${n === 1 ? '' : 's'}`;

/** For the user, working through this phase, while they can still scavenge. */
const SCAVENGE_THIS_PHASE: ItemUse = {
  target: 'self',
  boost: { lasts: { unit: 'phases', n: 1 }, scavenging: true },
};

/** A scavenging boost: what it changes, and its line in the bonuses pop-over. */
const onScavenge =
  (m: Omit<ScavengeModifier, 'source' | 'tone'> & { source: string }): Hooks['modifyScavenge'] =>
  () => ({ tone: 'bonus', ...m });

/** Moving and scouting. */
const MOVING: ItemDef[] = [
  tool({
    id: 'paver',
    name: 'Paver',
    tier: 2,
    uses: q(1, 2, 2, 2, 3),
    text: 'Make a line from this tile 1 step better: Steep, Muddy or Rough becomes normal, and normal becomes Paved.',
    recipe: 'Stone 3, Clay 2, Metal 1, any 1',
    use: { target: 'self', map: { does: 'pave', pick: 'adjacent' } },
  }),
  tool({
    id: 'scanner',
    name: 'Scanner',
    tier: 1,
    uses: q(2, 3, 4, 4, 5),
    text: 'Scan 1 adjacent tile. If it has a challenge, a red ! appears on it.',
    recipe: 'Metal 2, Flint 1, Oil 1, any 2',
    use: { target: 'self', map: { does: 'scan', pick: 'adjacent' } },
  }),
  tool({
    // Renamed in Phase 12c (was the Security Camera); it took the Binoculars' old effect.
    id: 'securityCamera',
    name: 'Trail Camera',
    tier: 2,
    uses: q(1, 2, 2, 3, 3),
    text: 'Look at the challenge on an adjacent tile.',
    recipe: 'Metal 2, Shell 1, Oil 1, Flint 1, any 2',
    use: { target: 'self', map: { does: 'look', pick: 'adjacent' } },
  }),
  tool({
    id: 'minesweeper',
    name: 'Minesweeper',
    tier: 2,
    uses: q(1, 2, 2, 2, 3),
    text: 'Shows how many challenges, opportunities and Trials are on the tiles around you.',
    recipe: 'Metal 2, Stone 1, Flint 1, Salt 1, any 2',
    use: { target: 'self', map: { does: 'countAround' } },
  }),
  tool({
    id: 'linescan',
    name: 'Linescan',
    tier: 3,
    uses: q(1, 1, 1, 2, 2),
    text: 'Pick a row: reveal every challenge on it.',
    recipe: 'Metal 3, Flint 2, Shell 1, Oil 1, any 2',
    use: { target: 'self', map: { does: 'revealRow', pick: 'row' } },
  }),
  tool({
    id: 'radarScanner',
    name: 'Radar Scanner',
    tier: 3,
    uses: q(1, 1, 1, 2, 2),
    text: 'Scan every unrevealed tile around you. A red ! appears on each one with a challenge.',
    recipe: 'Metal 3, Oil 2, Flint 1, Shell 1, any 2',
    use: { target: 'self', map: { does: 'scanAround' } },
  }),
  tool({
    id: 'binoculars',
    name: 'Binoculars',
    tier: 1,
    uses: q(1, 1, 2, 2, 3),
    // 3 challenges it could be, 1 of them right; 2 at Quality 5 (Wyatt).
    values: { options: q(3, 3, 3, 3, 2) },
    text: 'Look at an adjacent tile: it shows {options} challenges it could be, 1 of them right.',
    recipe: 'Shell 2, Metal 1, Fur 1, any 2',
    use: { target: 'self', map: { does: 'guess', pick: 'adjacent' } },
  }),
  tool({
    id: 'telescope',
    name: 'Telescope',
    tier: 3,
    uses: q(2, 3, 3, 3, 4),
    text: 'Look at the challenge on any tile.',
    recipe: 'Shell 2, Metal 2, Wood 2, Flint 1, any 2',
    use: { target: 'self', map: { does: 'look', pick: 'any' } },
  }),
  tool({
    id: 'camera',
    name: 'Camera',
    tier: 3,
    uses: q(1, 2, 2, 2, 3),
    text: 'Reveal the challenge on an adjacent tile.',
    recipe: 'Metal 2, Shell 1, Oil 1, Salt 1, any 2',
    use: { target: 'self', map: { does: 'reveal', pick: 'adjacent' } },
  }),
  tool({
    id: 'droneCamera',
    name: 'Drone Camera',
    tier: 4,
    uses: q(1, 1, 2, 3, 3),
    text: 'Reveal every challenge on any tile and every tile around it.',
    recipe: 'Metal 3, Oil 2, Shell 1, Flint 1, any 2',
    use: { target: 'self', map: { does: 'revealArea', pick: 'any' } },
  }),
  tool({
    id: 'trampoline',
    name: 'Trampoline',
    tier: 3,
    uses: q(1, 1, 1, 2, 2),
    text: 'Move to any tile next to you, even without a line, at no Appetite cost.',
    recipe: 'Metal 2, Fur 2, Oil 1, any 2',
    use: { target: 'self', map: { does: 'hop', pick: 'beside' } },
  }),
];

/**
 * One card of this phase's scavenges is sure to be this node's, on any tile
 * (the Woodcutting Axe and its cousins; 82-woods-monster-citro-tub-and-fixes.md,
 * section 6): a pair or better, or at Quality 4 and 5 a Choice ×2.
 */
const nodeTool = (id: string, name: string, node: NodeType, recipe: string): ItemDef =>
  tool({
    id,
    name,
    tier: 1,
    uses: q(2, 3, 3, 3, 4),
    values: { pair: qn(NUM.nodeTools?.pair), choice: qn(NUM.nodeTools?.choice) },
    text: `When scavenging this phase, one card is sure to be [pair?${NODE_NAME[node]} resources, a pair or better][choice?a Choice ×2 of ${NODE_NAME[node]} resources], even on a tile without a ${NODE_NAME[node]} node.`,
    rangeText: `When scavenging this phase, one card is sure to be ${NODE_NAME[node]} resources, a pair or better (a Choice ×2 at Quality 4+), even on a tile without a ${NODE_NAME[node]} node.`,
    recipe,
    use: { ...SCAVENGE_THIS_PHASE, boost: { ...SCAVENGE_THIS_PHASE.boost!, needsNodes: true } },
    boostHooks: (v) => ({
      modifyScavenge: onScavenge({
        source: name,
        label: `${name}: one ${NODE_NAME[node]} ${v('choice') ? 'Choice ×2' : 'card, a pair or better'}`,
        guaranteed: { node, types: v('choice') ? ['choiceX2'] : PAIR_OR_BETTER },
      }),
    }),
  });

/** What a node tool's card can be at Qualities 1 to 3. */
const PAIR_OR_BETTER = ['pair', 'x2', 'trio', 'x3'] as const;

/** A Fertilizer's Abundance (the Industrial and Super ones give the same, plus more). */
const ABUNDANCE = { abundance: qn(NUM.fertilizer?.abundance) };

const SCAVENGING: ItemDef[] = [
  tool({
    id: 'sack',
    name: 'Sack',
    tier: 1,
    uses: q(1, 2, 2, 2, 3),
    values: { cards: qn(NUM.sack?.cards) },
    text: 'When scavenging this phase, keep {cards} extra card{cards:s}.',
    recipe: 'Grass 3, Fur 1, any 2',
    use: SCAVENGE_THIS_PHASE,
    boostHooks: (v) => ({
      modifyScavenge: onScavenge({
        source: 'Sack',
        label: `Sack: keep ${cards(v('cards'))} more`,
        keep: v('cards'),
      }),
    }),
  }),
  tool({
    id: 'shovel',
    name: 'Shovel',
    tier: 2,
    uses: q(1, 2, 3, 3, 4),
    text: 'Scavenging this phase costs no Energy.',
    recipe: 'Metal 2, Wood 2, any 2',
    use: SCAVENGE_THIS_PHASE,
    boostHooks: () => ({
      modifyCost: (q) =>
        q.key === 'scavenge.energy' ? { source: 'Shovel', percent: -100 } : undefined,
      modifyScavenge: onScavenge({ source: 'Shovel', label: 'Shovel: no Energy cost' }),
    }),
  }),
  tool({
    id: 'trowel',
    name: 'Trowel',
    tier: 1,
    uses: q(2, 3, 3, 3, 4),
    values: { cards: qn(NUM.trowel?.cards) },
    text: 'When scavenging this phase, see {cards} extra card{cards:s}.',
    recipe: 'Metal 1, Wood 2, Stone 1, any 2',
    use: SCAVENGE_THIS_PHASE,
    boostHooks: (v) => ({
      modifyScavenge: onScavenge({
        source: 'Trowel',
        label: `Trowel: +${cards(v('cards'))}`,
        cards: v('cards'),
      }),
    }),
  }),
  tool({
    id: 'wheelbarrow',
    name: 'Wheelbarrow',
    tier: 3,
    uses: q(1, 2, 2, 2, 3),
    values: { cards: qn(NUM.wheelbarrow?.cards) },
    text: 'Every hiker who scavenges on this tile this phase sees {cards} extra card{cards:s}.',
    recipe: 'Metal 2, Wood 2, Oil 1, any 2',
    use: {
      target: 'self',
      boost: { lasts: { unit: 'phases', n: 1 }, tile: true, scavenging: true },
    },
    boostHooks: (v) => ({
      modifyScavenge: onScavenge({
        source: 'Wheelbarrow',
        label: `Wheelbarrow: +${cards(v('cards'))}`,
        cards: v('cards'),
      }),
    }),
  }),
  tool({
    id: 'supplyMap',
    name: 'Supply Map',
    tier: 1,
    uses: q(1, 1, 2, 2, 2),
    text: 'Your next scavenge on this tile includes a Choice card for a random node on it.',
    recipe: 'Grass 2, Oil 1, any 3',
    // The node is picked when it's used; the boost waits for the next scavenge here.
    use: { target: 'self', boost: { lasts: { unit: 'phases', n: 1 }, once: true } },
    boostHooks: (_v, node) =>
      node
        ? {
            modifyScavenge: onScavenge({
              source: 'Supply Map',
              label: `Supply Map: a ${NODE_NAME[node as NodeType]} Choice card`,
              addCards: [{ type: 'choice', node: node as NodeType }],
            }),
          }
        : {},
  }),
  tool({
    id: 'treasureMap',
    name: 'Treasure Map',
    tier: 2,
    uses: q(1, 1, 2, 2, 2),
    values: { luck: qn(NUM.treasureMap?.luck), phases: qn(NUM.treasureMap?.phases) },
    text: '+{luck} Luck for {phases} phase{phases:s}.',
    recipe: 'Grass 2, Oil 1, Bones 1, Salt 1, any 2',
    use: { target: 'self', boost: { lasts: { unit: 'phases', n: 'phases' } } },
    boostHooks: (v) => ({
      modifyScavenge: () => ({
        source: 'Treasure Map',
        label: `Treasure Map: +${v('luck')} Luck`,
        tone: 'luck',
        luck: v('luck'),
      }),
      modifyCraft: () => ({
        source: 'Treasure Map',
        label: `Treasure Map: +${v('luck')} Luck`,
        tone: 'luck',
        luck: v('luck'),
      }),
    }),
  }),
  nodeTool('woodcuttingAxe', 'Woodcutting Axe', 'forest', 'Metal 2, Wood 2, Flint 1, any 1'),
  nodeTool('fishingRod', 'Fishing Rod', 'river', 'Wood 2, Fur 1, Shell 1, Metal 1, any 1'),
  nodeTool('shears', 'Shears', 'wildlife', 'Metal 2, Flint 1, Wood 1, Fur 1, any 1'),
  nodeTool('pickaxe', 'Pickaxe', 'mountain', 'Metal 2, Wood 2, Stone 1, any 1'),
  tool({
    id: 'swissArmyKnife',
    name: 'Swiss Army Knife',
    tier: 2,
    uses: q(2, 2, 3, 3, 3),
    values: { mult: qn(NUM.swissArmyKnife?.mult) },
    text: 'Pick a resource: this phase it’s ×{mult} as likely when scavenging (the tile needs its node).',
    recipe: 'Metal 3, Flint 1, Bones 1, Oil 1, Wood 1, any 2',
    use: {
      target: 'self',
      boost: { lasts: { unit: 'phases', n: 1 }, scavenging: true, chooseResource: true },
    },
    boostHooks: (v, resource) => {
      const name = RESOURCES.find((r) => r.id === resource)?.name ?? 'It';
      return {
        modifyScavenge: onScavenge({
          source: 'Swiss Army Knife',
          label: `Swiss Army Knife: ${name} ×${v('mult')} as likely`,
          resourceWeight: { [resource as ResourceId]: v('mult') },
        }),
      };
    },
  }),
  // The Fertilizer line (Wyatt, 37-item-tiers.md, section 7).
  tool({
    id: 'fertilizer',
    name: 'Fertilizer',
    tier: 1,
    uses: q(1, 1, 1, 2, 2),
    values: ABUNDANCE,
    text: 'Gain {abundance} Abundance on this tile.',
    recipe: 'Moss 2, Bones 1, Mushroom 1, any 2',
    use: { target: 'self', abundance: { value: 'abundance' } },
  }),
  tool({
    id: 'industrialFertilizer',
    name: 'Industrial Fertilizer',
    tier: 2,
    uses: q(1, 1, 1, 1, 2),
    values: { ...ABUNDANCE, luck: qn(NUM.industrialFertilizer?.luck) },
    text: 'Gain {abundance} Abundance, and +{luck} Luck when scavenging on this tile this phase.',
    recipe: 'Moss 2, Bones 2, Oil 1, Mushroom 1, any 1',
    use: { target: 'self', abundance: { value: 'abundance' }, tileLuck: 'luck' },
  }),
  tool({
    // Its name is a placeholder until Wyatt names it.
    id: 'superFertilizer',
    name: 'Super Fertilizer',
    tier: 3,
    uses: qn(NUM.superFertilizer?.uses),
    values: {
      ...ABUNDANCE,
      luck: qn(NUM.industrialFertilizer?.luck),
      cards: q(2, 2, 2, 2, 2),
    },
    text: 'Gain {abundance} Abundance and +{luck} Luck when scavenging on this tile this phase. For a day, everyone scavenging here sees {cards} more cards.',
    recipe: 'Moss 3, Bones 2, Oil 2, Mushroom 1, any 1',
    use: {
      target: 'self',
      abundance: { value: 'abundance' },
      tileLuck: 'luck',
      boost: { lasts: { unit: 'phases', n: 3 }, tile: true },
    },
    boostHooks: (v) => ({
      modifyScavenge: onScavenge({
        source: 'Super Fertilizer',
        label: `Super Fertilizer: +${cards(v('cards'))}`,
        cards: v('cards'),
      }),
    }),
  }),
  tool({
    id: 'planter',
    name: 'Planter',
    tier: 4,
    uses: q(1, 1, 1, 2, 3),
    text: 'Add a node of your choice (Forest, River, Wildlife or Mountain) to this tile.',
    recipe: 'Clay 3, Moss 2, Stone 1, any 3',
    use: { target: 'self', addNode: true },
  }),
  tool({
    // The 5 packs in one (Wyatt): it rolls its node when it's made or found.
    id: 'resourcePack',
    name: 'Resource Pack',
    tier: 1,
    uses: 1,
    values: { n: qn(NUM.resourcePack?.resources) },
    // {node} is the node it rolled ("its node" on a blank card).
    text: 'Gives {n} random resources of {packNode}.',
    recipe: '5 one node',
    rollsNode: { entries: BALANCE.items.resourcePack.entries },
    use: { target: 'self', resources: { value: 'n', ofPack: true } },
  }),
];

const CHALLENGES: ItemDef[] = [
  tool({
    id: 'fireFlower',
    name: 'Fire Flower',
    tier: 4,
    uses: q(1, 1, 1, 1, 2),
    text: 'Remove the challenge on an adjacent tile.',
    recipe: 'Oil 2, Flint 2, Grass 2, Moss 1, any 2',
    use: { target: 'self', map: { does: 'remove', pick: 'adjacent' } },
  }),
  tool({
    id: 'pooBag',
    name: 'Poo Bag',
    tier: 2,
    uses: q(1, 1, 1, 1, 2),
    text: 'Lower the challenge on an adjacent tile by 1 tier.',
    recipe: 'Grass 2, Bones 1, Mushroom 1, any 2',
    use: { target: 'self', map: { does: 'lower', pick: 'adjacent' } },
  }),
  tool({
    id: 'star',
    name: 'Star',
    tier: 4,
    uses: 1,
    values: { phases: qn(NUM.star?.phases) },
    text: 'For {phases} phase{phases:s}, this hiker is immune to conditions, injuries and stat losses.',
    recipe: 'Salt 2, Flint 2, Shell 2, Metal 1, any 2',
    use: { target: 'self', boost: { lasts: { unit: 'phases', n: 'phases' } } },
    // TODO(wyatt): "immune to conditions" read as negative ones; good ones still land.
    boostHooks: () => ({
      blockCondition: () => true,
      blockInjury: () => true,
      modifyStatChange: (q) => (q.delta < 0 ? { blockLoss: true } : undefined),
    }),
  }),
  tool({
    id: 'campingLamp',
    name: 'Camping Lamp',
    tier: 3,
    uses: q(1, 2, 2, 2, 3),
    text: 'Tonight, keeps watch over this tile and every tile next to it.',
    recipe: 'Oil 2, Metal 2, Salt 1, any 2',
    use: { target: 'self', lampTonight: true },
  }),
  // The phone apps (48-hikers-games-and-gallery.md, section 5): Tier IV tools
  // with Wyatt's parody names. Their art is a placeholder phone for now.
  tool({
    // Was the Weather Totem. Found and sold now, but only Wyatt has its
    // recipe (Rain Lover III), which he crafts whatever his craft tier.
    id: 'weatherApp',
    name: 'Weather App',
    tier: 4,
    uses: q(1, 1, 1, 2, 3),
    text: 'Change the weather to any kind you choose, Clear included.',
    recipe: 'Metal 3, Wood 2, Flint 2, Shell 2, any 2',
    // TODO(wyatt): kept out of general crafting ("only Wyatt has its recipe").
    notCrafted: true,
    craftAnyTier: true,
    use: { target: 'self', weather: true },
  }),
  tool({
    id: 'goggleMaps',
    name: 'Goggle Maps',
    tier: 4,
    uses: q(1, 1, 1, 1, 2),
    text: 'Every challenge and opportunity in this biome shows for this phase.',
    notCrafted: true,
    use: { target: 'self', showCards: true },
  }),
  tool({
    id: 'facetome',
    name: 'Facetome',
    tier: 4,
    uses: q(1, 2, 3, 4, 5),
    text: 'This hiker gets another turn this phase.',
    notCrafted: true,
    use: { target: 'self', anotherTurn: true },
  }),
  tool({
    id: 'fibSocial',
    name: 'Fib Social',
    tier: 4,
    uses: q(1, 1, 2, 2, 3),
    text: 'Pick a tile next to you: it becomes a challenge space.',
    notCrafted: true,
    use: { target: 'self', map: { does: 'challengeSpace', pick: 'beside' } },
  }),
  tool({
    id: 'pinteresting',
    name: 'Pinteresting',
    tier: 4,
    uses: q(1, 2, 3, 3, 4),
    text: 'Motivated for a phase (and Lucky, at Quality 4 or more).',
    notCrafted: true,
    use: {
      target: 'self',
      adds: { id: 'motivated', n: 1, unit: 'phases' },
      addsFrom: {
        id: 'lucky',
        n: 1,
        unit: 'phases',
        quality: BALANCE.items.phoneApps.pinterestingLucky,
      },
    },
  }),
  tool({
    id: 'amazin',
    name: 'Amazin’',
    tier: 4,
    uses: q(1, 1, 1, 1, 2),
    values: { items: qn(BALANCE.items.phoneApps.amazinItems) },
    text: '{items} random items arrive.',
    notCrafted: true,
    use: { target: 'self', delivery: { items: 'items' } },
  }),
  tool({
    id: 'uberTreats',
    name: 'Uber Treats',
    tier: 4,
    uses: q(2, 3, 3, 4, 5),
    text: 'A random food arrives.',
    notCrafted: true,
    use: {
      target: 'self',
      delivery: {
        items: 'one',
        type: 'food',
        minTier: BALANCE.items.phoneApps.uberTreatsMin,
        minQuality: BALANCE.items.phoneApps.uberTreatsMin,
      },
    },
    values: { one: qn(1) },
  }),
  tool({
    // New (Wyatt; 39-phase-12c.md, section 22).
    id: 'fireKindling',
    name: 'Fire Kindling',
    tier: 1,
    uses: q(1, 1, 2, 2, 3),
    values: { morale: qn(NUM.fireKindling?.morale) },
    text: 'This phase, every hiker who gains Morale sitting by the fire on this tile gains {morale} more.',
    recipe: 'Wood 3, Flint 1, Grass 1, any 1',
    use: { target: 'self', boost: { lasts: { unit: 'phases', n: 1 }, tile: true } },
    boostHooks: (v) => ({ fireMoraleBonus: () => v('morale') }),
  }),
];

const CONDITIONS: ItemDef[] = [
  tool({
    id: 'bandaid',
    name: 'Bandaid',
    tier: 1,
    uses: q(1, 1, 1, 1, 2),
    text: 'Remove 1 negative condition of your choice.',
    recipe: 'Grass 2, Moss 2, any 2',
    use: { pickCondition: true },
  }),
  tool({
    id: 'helloKittyBandaid',
    name: 'Hello Kitty Bandaid',
    tier: 2,
    uses: q(1, 1, 1, 1, 2),
    values: { morale: qn(NUM.helloKittyBandaid?.morale) },
    text: 'Remove 1 negative condition and gain {morale} Morale.',
    recipe: 'Grass 2, Moss 2, Shell 1, any 2',
    use: { pickCondition: true, morale: 'morale' },
  }),
  tool({
    id: 'ointment',
    name: 'Ointment',
    tier: 2,
    uses: q(1, 1, 1, 2, 2),
    text: 'Remove every negative condition from this hiker.',
    recipe: 'Oil 2, Moss 2, Salt 1, any 2',
    use: { allNegative: true },
  }),
  tool({
    id: 'healingSpray',
    name: 'Healing Spray',
    tier: 3,
    uses: q(1, 1, 1, 1, 2),
    text: 'Remove every negative condition from every hiker on this tile.',
    recipe: 'Oil 2, Moss 2, Salt 1, Clay 1, Metal 1, any 2',
    use: { target: 'tile', allNegative: true },
  }),
  tool({
    id: 'bandages',
    name: 'Bandages',
    tier: 2,
    uses: q(1, 1, 1, 1, 2),
    // Wyatt, Nov 7: Bandages cure Bleeding too, on top of 03-items.md.
    text: 'Remove 1 injury, and Bleeding.',
    recipe: 'Fur 2, Moss 2, Salt 1, any 2',
    use: { injuries: M.bandagesInjuries, cures: ['bleeding'] },
  }),
  tool({
    id: 'crutches',
    name: 'Crutches',
    tier: 1,
    uses: 1,
    values: { days: qn(NUM.crutches?.days) },
    text: 'Remove 1 injury for {days} days; then it comes back.',
    recipe: 'Metal 2, Fur 1, Wood 1, any 2',
    use: { injuries: 1, gives: { id: 'splinted', duration: qn(NUM.crutches?.days), unit: 'days' } },
  }),
  tool({
    id: 'medkit',
    name: 'Medkit',
    tier: 3,
    uses: 1,
    text: 'Remove 1 injury and every negative condition.',
    recipe: 'Fur 2, Moss 2, Oil 1, Salt 1, Metal 1, any 2',
    use: { injuries: M.medkitInjuries, allNegative: true },
  }),
  tool({
    // Reworked (Wyatt): raises a stat, no longer to full.
    id: 'survivalKit',
    name: 'Survival Kit',
    tier: 3,
    uses: 1,
    values: { to: qn(NUM.survivalKit?.to) },
    text: 'Raise Appetite, Energy or Morale (your choice) to {to}.',
    recipe: 'Fur 2, Meat 1, Salt 1, Metal 1, any 2',
    use: { raiseStat: 'to' },
  }),
  tool({
    id: 'humidifier',
    name: 'Humidifier',
    tier: 4,
    uses: q(1, 1, 1, 1, 2),
    text: 'Every hiker on this tile removes 1 injury and every negative condition.',
    recipe: 'Metal 2, Clay 2, Seaweed 2, Moss 1, Oil 1, any 2',
    use: { target: 'tile', injuries: 1, allNegative: true },
  }),
  tool({
    id: 'stuffedAnimal',
    name: 'Stuffed Animal',
    tier: 1,
    uses: q(1, 2, 2, 2, 3),
    values: { morale: qn(NUM.stuffedAnimal?.morale) },
    text: '+{morale} Morale.',
    recipe: 'Fur 3, Grass 1, any 2',
    use: { morale: 'morale' },
  }),
  tool({
    id: 'ukulele',
    name: 'Ukulele',
    tier: 2,
    uses: q(1, 2, 2, 2, 3),
    values: { morale: qn(NUM.ukulele?.morale) },
    text: 'Every hiker on this tile gains {morale} Morale.',
    recipe: 'Wood 3, Fur 1, Oil 1, any 2',
    use: { target: 'tile', morale: 'morale' },
  }),
  tool({
    // New (Wyatt).
    id: 'karaokeMachine',
    name: 'Karaoke Machine',
    tier: 3,
    uses: qn(NUM.karaokeMachine?.uses),
    values: { morale: qn(NUM.karaokeMachine?.morale) },
    text: 'Every hiker on this tile gains {morale} Morale and is Motivated for a phase.',
    recipe: 'Metal 3, Oil 2, Shell 1, Wood 1, any 2',
    use: { target: 'tile', morale: 'morale', adds: { id: 'motivated', n: 1, unit: 'phases' } },
  }),
  tool({
    id: 'liberalPolicy',
    name: 'Liberal Policy',
    tier: 3,
    uses: 1,
    text: 'Even out Appetite, Energy and Morale across every hiker on this tile (each averaged, rounded down).',
    recipe: 'Grass 2, Oil 1, any 4',
    use: { target: 'tile', averageStats: true },
  }),
  tool({
    id: 'clothingPatch',
    name: 'Clothing Patch',
    tier: 1,
    uses: 1,
    values: { durability: qn(NUM.clothingPatch?.durability) },
    text: 'One clothing item gains {durability} durability.',
    recipe: 'Fur 2, Grass 1, any 3',
    // TODO(wyatt): mended clothes go no higher than their full durability.
    use: { repair: { value: 'durability', which: 'one' } },
  }),
  tool({
    // Renamed in Phase 12c (was the Dry Clean Coupon); it has a blueprint now (Claude's call).
    id: 'dryCleanCoupon',
    name: 'Clothes Iron',
    tier: 2,
    uses: 1,
    values: { durability: qn(NUM.clothesIron?.durability) },
    text: 'Every clothing item this hiker is wearing gains {durability} durability.',
    recipe: 'Metal 2, Stone 1, Oil 1, any 3',
    use: { repair: { value: 'durability', which: 'worn' } },
  }),
];

const PARTY: ItemDef[] = [
  tool({
    id: 'walkieTalkie',
    name: 'Walkie-Talkie',
    tier: 3,
    uses: q(1, 2, 2, 2, 3),
    text: 'For this phase, this hiker can trade items and resources with any hiker on any tile.',
    recipe: 'Metal 2, Oil 1, Shell 1, Flint 1, any 2',
    use: { target: 'self', boost: { lasts: { unit: 'phases', n: 1 } } },
    boostHooks: () => ({ tradeAnywhere: () => true }),
  }),
  tool({
    id: 'bearSpray',
    name: 'Bear Spray',
    tier: 2,
    uses: 1,
    values: { nights: qn(NUM.bearSpray?.nights) },
    text: 'This hiker can’t be hit by night events for {nights} night{nights:s}.',
    recipe: 'Oil 2, Salt 2, Metal 1, any 2',
    use: { target: 'self', boost: { lasts: { unit: 'nights', n: 'nights' } } },
    boostHooks: () => ({ nightSafe: () => true }),
  }),
];

/**
 * The medical tools (55-medium-fixes-caps-and-the-shop.md, section 28: what
 * Mindy's Seen Some Things and Field Medic count). Crutches are Claude's call.
 */
export const MEDICAL_TOOLS: readonly string[] = [
  'bandaid',
  'helloKittyBandaid',
  'ointment',
  'bandages',
  'crutches',
  'healingSpray',
  'medkit',
];

export const TOOLS: readonly ItemDef[] = [
  ...MOVING,
  ...SCAVENGING,
  ...CHALLENGES,
  ...CONDITIONS,
  ...PARTY,
];
