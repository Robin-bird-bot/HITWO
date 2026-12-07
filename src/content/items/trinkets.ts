/**
 * Trinkets (37-item-tiers.md, section 9): only the generic recipe (5 random
 * different resources), and a Quality since Phase 12c. Use trinkets are used
 * up (some for good: the Potions, the Wallet); Keep trinkets work while
 * carried and have Mana: days, by Quality, dropping 1 at each day's camp step
 * (BALANCE.items.mana). At 0 Mana a trinket is gone.
 *
 * Phase 10.7 (09-hikers.md): trinkets no longer give or swap traits (those
 * are retired). Using one is a free action, like a tool
 * (src/engine/actions/useItem.ts); the XP ones go through src/engine/xp.ts.
 */
import { BALANCE } from '../../config/balance';
import type { ItemDef, ItemTier } from '../../engine/effects';
import { NUM, each, item, qn } from './build';

const trinket = (def: Omit<Parameters<typeof item>[0], 'type'>): ItemDef =>
  item({ ...def, type: 'trinket' });

/** A Keep trinket's Mana shows on its card's counter, like durability (no words needed). */
const MANA = '';

/** +1 Luck while carried (the Lucky Clover), like the Lucky condition. */
const LUCK = BALANCE.conditions.luck;

/** The YouTube Tutorial's skill points, rolled when it's used. */
const YT = each(NUM.youtubeTutorial?.pointsEach);

/**
 * The catalogues (42-phase-12e.md, section 12): Keep trinkets. The carrier
 * crafts a type one tier higher than they could without it (never above
 * IV), and that extra tier is made at Quality [2] or less (Claude's call).
 * Two of the same don't stack. Art: the Instruction Manual's, as a placeholder.
 */
const CAT = BALANCE.items.catalogue;
function catalogue(
  id: string,
  name: string,
  type: 'tool' | 'food' | 'clothes' | 'shelter',
  what: string,
) {
  return trinket({
    id,
    name,
    tier: CAT.tier as ItemTier,
    trinket: 'keep',
    // Placeholder art until Wyatt's: the Instruction Manual's book.
    art: 'instruction-manual',
    text: `While carried: craft ${what} one tier higher (at Quality ${CAT.quality} or less).${MANA}`,
    hooks: { craftTierBonus: (t) => (t === type ? 1 : 0) },
  });
}

/**
 * Magic Dust and Magic Hammer (53-dec-7, section 20): Keep trinkets that
 * change everything the carrier crafts, and use 1 Mana each craft they
 * change instead of 1 a day. Art: placeholders until Wyatt's (the Star's and
 * the Pickaxe's), listed in docs/ASSETS.md.
 */
const DUST = BALANCE.items.magicDust;
const HAMMER = BALANCE.items.magicHammer;
const HAMMER_TIERS = `${HAMMER.tiers} tier${HAMMER.tiers === 1 ? '' : 's'} higher`;

export const TRINKETS: readonly ItemDef[] = [
  trinket({
    id: 'diploma',
    name: 'Diploma',
    tier: 3,
    trinket: 'use',
    // BALANCE.items.diplomaXp is the doc's first guess (60–100% of a level).
    text: 'Gain a random large amount of XP.',
    use: { levelXp: BALANCE.items.diplomaXp },
  }),
  trinket({
    id: 'cherishedPhoto',
    // Phase 10.7: trinkets no longer give or swap traits.
    enabled: false,
    retired: true,
    name: 'Cherished Photo',
    tier: 2,
    trinket: 'use',
    // TODO(wyatt): any tier and any class; it needs an empty slot that fits.
    text: 'Gain a random Trail or Utility trait.',
    use: { randomTrait: true },
  }),
  trinket({
    id: 'familyPhoto',
    // Phase 10.7: trinkets no longer give or swap traits.
    enabled: false,
    retired: true,
    name: 'Family Photo',
    tier: 3,
    trinket: 'use',
    // Not special or unique traits; the receiver needs an empty slot that fits.
    // TODO(wyatt): copied from any hiker still on the hike, to one on this tile.
    text: 'Copy a trait from one hiker to another.',
    use: { copyTrait: true },
  }),
  trinket({
    id: 'oldPhoto',
    // Phase 10.7: trinkets no longer give or swap traits.
    enabled: false,
    retired: true,
    name: 'Old Photo',
    tier: 2,
    trinket: 'use',
    // TODO(wyatt): the 3 come from any class; special and unique traits can't be swapped.
    text: 'Replace one of this hiker’s traits: pick 1 of 3 traits of the same type and rank.',
    use: { swapTrait: true },
  }),
  trinket({
    id: 'instructionManual',
    // Phase 10.7: trinkets no longer give or swap traits.
    enabled: false,
    retired: true,
    name: 'Instruction Manual',
    tier: 3,
    trinket: 'use',
    // TODO(wyatt): "multi-slot" as T/U, T/M or U/M (not W).
    text: 'Add a trait slot: Trail, Utility or multi-slot (your choice).',
    use: { addSlot: ['T', 'U', 'T/U', 'T/M', 'U/M'] },
  }),
  trinket({
    id: 'wallet',
    name: 'Wallet',
    tier: 4,
    trinket: 'use',
    text: 'Permanently +1 to all caps the party gains.',
    use: { target: 'self', capsBonus: true },
  }),
  trinket({
    id: 'postcard',
    name: 'Postcard',
    tier: 2,
    trinket: 'keep',
    // BALANCE.items.postcardXp is the doc's first guess (+5 a checkpoint, +1 a challenge).
    text: `More XP from checkpoints and challenges.${MANA}`,
    hooks: {
      xpForSource: ({ source }) =>
        source === 'checkpoint'
          ? BALANCE.items.postcardXp.checkpoint
          : source === 'challenge'
            ? BALANCE.items.postcardXp.challenge
            : 0,
    },
  }),
  trinket({
    id: 'textbook',
    name: 'Textbook',
    tier: 2,
    trinket: 'keep',
    text: `+1 XP from every scavenge and craft.${MANA}`,
    // Action XP, so the row rule still applies; once a scavenge, even with a second card.
    hooks: {
      xpForSource: ({ source, repeat }) =>
        (source === 'scavenge' && !repeat) || source === 'craft' ? BALANCE.items.textbookXp : 0,
    },
  }),
  // ── Phase 10.7: trinkets that work from the pack and wear out (names are placeholders) ──
  trinket({
    // Mana instead of 5 uses (Wyatt, Phase 12c).
    id: 'fieldNotebook',
    name: 'Field Notebook',
    tier: 1,
    trinket: 'keep',
    text: `Double XP from scavenging.${MANA}`,
    hooks: {
      modifyXp: (q) =>
        q.source === 'scavenge'
          ? { source: 'Field Notebook', percent: BALANCE.items.fieldNotebook.xpPercent }
          : undefined,
    },
  }),
  trinket({
    // Mana instead of 8 phases (Wyatt, Phase 12c).
    id: 'meritBadge',
    name: 'Merit Badge',
    tier: 1,
    trinket: 'keep',
    text: `+${BALANCE.items.meritBadge.xp} XP each time this hiker passes a challenge.${MANA}`,
    hooks: {
      xpForSource: ({ source }) => (source === 'challenge' ? BALANCE.items.meritBadge.xp : 0),
    },
  }),
  trinket({
    id: 'energySerum',
    name: 'Energy Potion',
    tier: 4,
    trinket: 'use',
    // The Potions keep the Serums' pictures (37-item-tiers.md, section 8).
    art: 'energy-serum',
    text: 'Permanently +1 maximum Energy.',
    use: { maxStat: 'energy' },
  }),
  trinket({
    id: 'appetiteSerum',
    name: 'Appetite Potion',
    tier: 4,
    trinket: 'use',
    art: 'appetite-serum',
    text: 'Permanently +1 maximum Appetite.',
    use: { maxStat: 'appetite' },
  }),
  trinket({
    id: 'moraleSerum',
    name: 'Morale Potion',
    tier: 4,
    trinket: 'use',
    art: 'morale-serum',
    text: 'Permanently +1 maximum Morale.',
    use: { maxStat: 'morale' },
  }),
  trinket({
    // Renamed in Phase 12c (was the Ring).
    id: 'ring',
    name: 'Costume',
    tier: 2,
    trinket: 'use',
    // TODO(wyatt): for how many days.
    text: 'Changes a hiker’s family to one of their choice for a set number of days.',
    notYet: 'It works once Wyatt decides for how many days.',
  }),
  // ── New in Phase 12c (Wyatt) ──
  trinket({
    id: 'fitbit',
    name: 'Fitbit',
    tier: 1,
    trinket: 'keep',
    values: { xp: qn(NUM.fitbit?.xp) },
    text: `+{xp} XP each time this hiker moves.${MANA}`,
    hooksAt: (v) => ({
      onMove: (_e, ctx) => ctx.gainXp(ctx.self, v('xp'), 'Fitbit'),
    }),
  }),
  trinket({
    id: 'associatesDegree',
    name: 'Associate’s Degree',
    tier: 2,
    trinket: 'use',
    text: 'Gain a random small amount of XP.',
    use: { levelXp: BALANCE.items.associatesDegreeXp },
  }),
  trinket({
    id: 'luckyClover',
    name: 'Lucky Clover',
    tier: 2,
    trinket: 'keep',
    text: `+${LUCK} Luck while carried.${MANA}`,
    hooks: {
      modifyScavenge: () => ({
        source: 'Lucky Clover',
        label: `Lucky Clover: +${LUCK} Luck`,
        tone: 'luck',
        luck: LUCK,
      }),
      modifyCraft: () => ({
        source: 'Lucky Clover',
        label: `Lucky Clover: +${LUCK} Luck`,
        tone: 'luck',
        luck: LUCK,
      }),
    },
  }),
  trinket({
    id: 'mysteriousPen',
    name: 'Mysterious Pen',
    tier: 2,
    trinket: 'use',
    text: 'Reset a hiker’s Skill Trails and refund all their points.',
    use: { resetTrails: true },
  }),
  trinket({
    id: 'bookForDummies',
    name: 'Book for Dummies',
    tier: 3,
    trinket: 'use',
    text: 'Gain 1 skill point.',
    use: { target: 'self', skillPoints: { lo: 1, hi: 1 } },
  }),
  trinket({
    id: 'youtubeTutorial',
    name: 'YouTube Tutorial',
    tier: 4,
    trinket: 'use',
    text: `Gain ${YT.lo}–${YT.hi} skill points.`,
    use: { target: 'self', skillPoints: YT },
  }),
  // ── Phase 12e: the catalogues ──
  catalogue('homeDepotCatalogue', 'Home Depot Catalogue', 'tool', 'Tools'),
  catalogue('cookBook', 'Cook Book', 'food', 'Food'),
  catalogue('macysCatalogue', 'Macy’s Catalogue', 'clothes', 'Clothes'),
  catalogue('ikeaCatalogue', 'Ikea Catalogue', 'shelter', 'Shelters'),
  // ── Dec 7: Magic Dust and Magic Hammer ──
  trinket({
    id: 'magicDust',
    name: 'Magic Dust',
    tier: DUST.tier as ItemTier,
    trinket: 'keep',
    mana: DUST.mana,
    manaPer: 'craft',
    // Placeholder art: the Star's.
    art: 'star',
    values: { q: DUST.quality },
    text: 'Everything this hiker crafts is +{q} Quality. Uses 1 Mana a craft.',
    hooksAt: (v, self) => ({
      // Added after the roll, never past 5 (and a Quality limit still applies last).
      modifyCraft: () => ({
        source: 'Magic Dust',
        label: `Magic Dust: +${v('q')} Quality`,
        tone: 'bonus',
        quality: v('q'),
      }),
      // Every craft it adds Quality to: an item with a Quality (not a Present),
      // and not this Dust itself, just made. TODO(wyatt): it uses Mana even when the
      // item would have been Quality 5 anyway (Claude's call).
      onCraft: (e, ctx) => {
        if (e.item?.quality === undefined || e.item.uid === self.uid) return;
        ctx.wearItem(ctx.self, self.uid, 1, 'Magic Dust');
      },
    }),
  }),
  trinket({
    id: 'magicHammer',
    name: 'Magic Hammer',
    tier: HAMMER.tier as ItemTier,
    trinket: 'keep',
    mana: HAMMER.mana,
    manaPer: 'craft',
    // Placeholder art: the Pickaxe's.
    art: 'pickaxe',
    text: `Everything this hiker crafts is ${HAMMER_TIERS}. Uses 1 Mana a craft.`,
    hooksAt: (_v, self) => ({
      // Crafting never makes a V (37-item-tiers.md): a card already at IV stays IV.
      modifyCraft: () => ({
        source: 'Magic Hammer',
        label: `Magic Hammer: ${HAMMER_TIERS}`,
        tone: 'bonus',
        tiers: HAMMER.tiers,
      }),
      // Only a craft it raised. TODO(wyatt): a blueprint makes its own item, so it never
      // is (Claude's call).
      onCraft: (e, ctx) => {
        if (e.raised) ctx.wearItem(ctx.self, self.uid, 1, 'Magic Hammer');
      },
    }),
  }),
];
