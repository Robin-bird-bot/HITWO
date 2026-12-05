/**
 * Skill Trails (38-hiker-trees.md, Phase 12c; 09-hikers.md before it): 10
 * hikers' trees. Each hiker has 3 Paths, one per class; each Path has 3
 * steps. A step adds a new trait or upgrades one the hiker has: the upgrade
 * adds to it, and the earlier step keeps its level (rule 3), so an upgrade's
 * effect reads the earlier step's level.
 *
 * Step ids are the data's (`finn-leader-t1`), and each step is also a trait
 * with that id (src/content/trails/effects.ts holds what they do). Text is
 * player-facing, with the [bracketed] numbers read from BALANCE.trails.
 * `changed` names the parts of an upgrade's text that changed from the tier
 * before (shown in yellow).
 */
import { BALANCE } from '../../config/balance';
import type { ClassId, MoraleTypeId } from '../../engine/types';
import { treeName } from '../classes';

const B = BALANCE.trails;
const pct = (n: number) => `${Math.round(n * 100)}%`;

/** Always on, a button with limited uses, a switch, or a gift when learned. */
export type StepKind = 'passive' | 'usable' | 'toggle' | 'grant';

export interface TrailStep {
  id: string;
  tier: 1 | 2 | 3;
  name: string;
  step: 'new' | 'upgrade';
  kind: StepKind;
  /** An upgrade: the step whose trait it replaces. */
  upgrades?: string;
  /** What it does (every kind but toggles). */
  text?: string;
  /** A toggle: what it does when on, and when off. */
  on?: string;
  off?: string;
  /** Parts of the text that changed from the tier before (exact substrings of text, on or off). */
  changed?: readonly string[];
  /** A gift picked at the start of a run reads like this. */
  startText?: string;
  /** "1 per day", for a usable step. */
  uses?: string;
  /** Its own cost in points, when it isn't the tier's (Wyatt wants per-step costs later). */
  cost?: number;
  /**
   * Levels past the first (26-fixes-and-wyatt-trees.md, section 5.1): once
   * learned, pressing the step again raises it to the next one.
   */
  levels?: readonly StepLevel[];
  /** A toggle that starts off (Minigame Master); every other toggle starts on. */
  startsOff?: true;
}

/** A step's next level: what it does then, the words that changed, and its cost. */
export interface StepLevel {
  text?: string;
  /** A toggle: what it does when on (and off, if that changes too). */
  on?: string;
  off?: string;
  /** Parts of this level's text that changed from the level before. */
  changed?: readonly string[];
  /** Its own cost in points, when it isn't BALANCE.trails.cost.level. */
  cost?: number;
}

/** How many levels a step has (1 for a step without levels). */
export const levelCount = (step: Pick<TrailStep, 'levels'>): number =>
  1 + (step.levels?.length ?? 0);

/** The level a hiker has a step at: 0 when not learned, 1 when learned, more when pressed again. */
export function stepLevelOf(
  h: { trails?: { learned: readonly string[]; levels?: Partial<Record<string, number>> } },
  stepId: string,
): number {
  if (!h.trails?.learned.includes(stepId)) return 0;
  return h.trails.levels?.[stepId] ?? 1;
}

/** A step's words at a level (1 is the step itself). */
export function atLevel(
  step: TrailStep,
  level: number,
): Pick<TrailStep, 'text' | 'on' | 'off' | 'changed'> {
  const extra = level > 1 ? step.levels?.[level - 2] : undefined;
  if (!extra) return step;
  return {
    ...((extra.text ?? step.text) ? { text: extra.text ?? step.text } : {}),
    ...((extra.on ?? step.on) ? { on: extra.on ?? step.on } : {}),
    ...((extra.off ?? step.off) ? { off: extra.off ?? step.off } : {}),
    ...(extra.changed ? { changed: extra.changed } : {}),
  };
}

export interface Tree {
  id: string;
  cls: ClassId;
  /** "Leader Trail". */
  name: string;
  steps: readonly [TrailStep, TrailStep, TrailStep];
}

export interface HikerTrees {
  /** The roster id. */
  hikerId: string;
  moraleType: MoraleTypeId;
  trees: readonly [Tree, Tree, Tree];
}

const tree = (
  id: string,
  cls: ClassId,
  steps: readonly [TrailStep, TrailStep, TrailStep],
): Tree => ({ id, cls, name: treeName(cls), steps });

/** A step, its id from the tree's and its tier. */
const step =
  (treeId: string) =>
  (tier: 1 | 2 | 3, name: string, rest: Omit<TrailStep, 'id' | 'tier' | 'name'>): TrailStep => ({
    id: `${treeId}-t${tier}`,
    tier,
    name,
    ...rest,
  });

/** A level's words, with the part that changed highlighted. */
const lv = (text: string, changed?: string): StepLevel => ({
  text,
  ...(changed ? { changed: [changed] } : {}),
});
/** A toggle's level: its on and off words. */
const lvt = (on: string, off: string, changed?: string): StepLevel => ({
  on,
  off,
  ...(changed ? { changed: [changed] } : {}),
});
/** The words for a value at a step's level, from a BALANCE array. */
const at = (values: readonly number[], level: number): number =>
  values[Math.min(level, values.length) - 1] ?? 0;

const finnLeader = step('finn-leader');
const finnFollower = step('finn-follower');
const finnScavenger = step('finn-scavenger');
const ellieChef = step('ellie-chef');
const ellieScavenger = step('ellie-scavenger');
const ellieEntertainer = step('ellie-entertainer');
const momSupport = step('mom-support');
const momMerchant = step('mom-merchant');
const momPacker = step('mom-packer');
const gdogChef = step('gdog-chef');
const gdogCrafter = step('gdog-crafter');
const gdogTailor = step('gdog-tailor');
const winkLeader = step('wink-leader');
const winkSmith = step('wink-smith');
const winkPacker = step('wink-packer');
const wyattNaturalist = step('wyatt-naturalist');
const wyattDaredevil = step('wyatt-daredevil');
const wyattScout = step('wyatt-scout');
const codyLeader = step('cody-leader');
const codyHardy = step('cody-hardy');
const codyNaturalist = step('cody-naturalist');
const shermanLeader = step('sherman-leader');
const shermanTrekker = step('sherman-trekker');
const shermanHardy = step('sherman-hardy');
const pearlTrekker = step('pearl-trekker');
const pearlScavenger = step('pearl-scavenger');
const pearlEntertainer = step('pearl-entertainer');
const scarletEntertainer = step('scarlet-entertainer');
const scarletHardy = step('scarlet-hardy');
const scarletFollower = step('scarlet-follower');
const dukeNaturalist = step('duke-naturalist');
const dukeScout = step('duke-scout');
const dukePacker = step('duke-packer');
const brutusCrafter = step('brutus-crafter');
const brutusScavenger = step('brutus-scavenger');
const brutusJack = step('brutus-jack');
// Phase 12g (44-phase-12g.md, section 13): Wyatt's five new hikers.
const hershalWatcher = step('hershal-watcher');
const hershalSupport = step('hershal-support');
const hershalEntertainer = step('hershal-entertainer');
const sinjonHardy = step('sinjon-hardy');
const sinjonNaturalist = step('sinjon-naturalist');
const sinjonSupport = step('sinjon-support');
const erinArchitect = step('erin-architect');
const erinCrafter = step('erin-crafter');
const erinSupport = step('erin-support');
const anniChef = step('anni-chef');
const anniCrafter = step('anni-crafter');
const anniTrekker = step('anni-trekker');
const catieHardy = step('catie-hardy');
const catieCrafter = step('catie-crafter');
const catieEntertainer = step('catie-entertainer');

const LP = B.leashPuller;
const copyBase =
  'Finn gets 1 more of the resource he keeps for each hiker who scavenged his tile earlier this phase.';

const leashOn = (level: number) =>
  level >= 3
    ? `Finn’s Move All costs him a coin flip, ${LP.flipHigh} or ${LP.flipLow} Energy, instead of any Appetite.`
    : `Finn’s Move All costs him ${at(LP.energy, level)} Energy instead of any Appetite.`;
const leashOff = (chance: number) =>
  `Each hiker Finn brings along has a ${pct(chance)} chance to cost no extra Appetite and not use their action.`;

/**
 * Chef and Architect Paths (Gdog, Wink): a tier of a type, from Quality 2 or
 * less, then 3 or less, then any Quality (37-item-tiers.md, section 3).
 */
function crafts(
  at3: ReturnType<typeof step>,
  who: string,
  what: string,
  names: readonly [string, string, string],
): [TrailStep, TrailStep, TrailStep] {
  const QL = B.qualityLimit;
  const limit = (q: number) => (q >= 5 ? 'any Quality' : `Quality ${q} or less`);
  // An upgrade is written out (42-phase-12e.md, section 11): the tier below at its top level, then the new one.
  const one = (tier: number, roman: string, name: string, upgrades?: string): TrailStep => {
    const below =
      tier > 1 ? `${who} can craft Tier ${ROMAN[tier]} ${what} at any Quality, and ` : '';
    const words = (q: number) =>
      below
        ? `${below}Tier ${roman} ${what} at ${limit(q)}.`
        : `${who} can craft Tier ${roman} ${what} at ${limit(q)}.`;
    return at3(tier as 1 | 2 | 3, name, {
      step: upgrades ? 'upgrade' : 'new',
      kind: 'passive',
      ...(upgrades ? { upgrades, changed: [`Tier ${roman} ${what} at ${limit(QL[0]!)}`] } : {}),
      text: words(QL[0]!),
      levels: [lv(words(QL[1]!), limit(QL[1]!)), lv(words(QL[2]!), limit(QL[2]!))],
    });
  };
  const a = one(1, 'II', names[0]);
  const b = one(2, 'III', names[1], a.id);
  const c = one(3, 'IV', names[2], b.id);
  return [a, b, c];
}

const EC = B.efficientCrafter;
const GB = B.garbage;
const SG = B.singer;
const RL = B.rainLover;

const RC = B.ruleChanger;
const MM = B.minigameMaster;
const GS = B.gameSight;
const SWITCH = 'Switch a revealed minigame challenge next to Wyatt';
const masterOn = (energy: number, uses: string) =>
  `The next minigame challenge Wyatt lands on is passed without playing, for ${energy} Energy from Wyatt. Then this turns off. ${uses} per section.`;
const sight = (chance: string) =>
  `At the start of each phase, each minigame challenge next to Wyatt has ${chance} to be revealed.`;

// ── Mom, Duke and Brutus (42-phase-12e.md, section 20) ──

const dogMomText = (l: number) =>
  `When a Dog scavenges on Mom’s tile, a ${pct(at(B.dogMom.chance, l))} chance she gains a random resource from one of the tile’s nodes.`;
const agilityText = (l: number) =>
  at(B.agilityClass.energy, l)
    ? `For ${at(B.agilityClass.energy, l)} Energy, a Dog on Mom’s tile gets another action this phase.`
    : 'A Dog on Mom’s tile gets another action this phase. No Energy.';
const agilityLuck = (l: number) =>
  `Mom has +${at(B.agilityClassII.luck, l)} Luck while a Dog is on her tile.`;
const mbaTop =
  'Caps are even more likely when Mom scavenges, and her Caps cards lean toward more Caps.';
const mbaMore = (l: number) => `Caps cards she finds give ${at(B.mbaII.capsBonus, l)} more Caps.`;
const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V'];
const planText = (l: number) =>
  `When the party enters a new biome, Mom gains ${at(B.travelPlanner.resources, l)} random resources.`;
const planItem = (l: number) => {
  const chance = at(B.travelPlannerII.itemChance, l);
  const tier = at(B.travelPlannerII.minTier, l);
  if (chance < 1) return `She also has a ${pct(chance)} chance of a random item.`;
  return tier > 1
    ? `She also gains a random item of Tier ${ROMAN[tier]} or higher.`
    : 'She also gains a random item.';
};
const planTile = (l: number) =>
  `It also has a ${pct(at(B.travelPlannerIII.tileChance, l))} chance to happen on each tile Mom enters for the first time this section.`;

const delicateText = (l: number) =>
  `When Duke scavenges, a ${pct(at(B.delicate.keep, l))} chance Abundance doesn’t drop.`;
const delicateUp = (l: number) =>
  `When Duke scavenges, a ${pct(at(B.delicate.keep, 3))} chance Abundance goes up by ${at(B.delicateII.rise, l)} instead of dropping.`;
const delicateLuck = (l: number) =>
  `While Abundance is above ${pct(at(B.delicateIII.above, l))}, Duke has +${at(B.delicateIII.luck, l)} Luck.`;
const noseText = (where: string, l: number) =>
  `At the start of each phase, each tile ${where} with no challenge has a ${pct(at(B.noseForTrouble.chance, l))} chance to be marked safe.`;
const noseReach = (l: number) => `up to ${at(B.noseForTroubleII.reach, l)} tiles from Duke`;
const NOSE_WHO = ['', 'Duke', 'Duke, Cody and Scarlet', 'every hiker'];
const noseMove = (l: number) =>
  `Moving onto a tile it marked costs ${NOSE_WHO[l]} ${B.noseForTroubleIII.discount} less Appetite.`;
/** Middle Red's condition, widening by level: Cody or Scarlet here, then here or next door, then anyone. */
const RED_WHEN = [
  '',
  'while Duke shares a tile with Cody or Scarlet',
  'while Cody or Scarlet is on Duke’s tile or one next to it',
  'while any hiker is on Duke’s tile or one next to it',
];
const redSlots = (n: number, when: number) =>
  `+${n} item slot${n === 1 ? '' : 's'} ${RED_WHEN[when]}.`;
const redRoom = (n: number, when: number) => `Room for ${n} more resources ${RED_WHEN[when]}.`;
const redTopI = redSlots(at(B.middleRed.slots, 4), 3);
const redTopII = `${redTopI} ${redRoom(at(B.middleRedII.resources, 4), 3)}`;
const redScavenge = (l: number) => {
  const n = at(B.middleRedIII.cards, l);
  const who = l >= 4 ? 'any hiker' : 'Cody or Scarlet';
  const free = l >= 3 ? ', and it costs him no Energy' : '';
  return `When Duke scavenges with ${who} on his tile, he sees ${n} more card${n === 1 ? '' : 's'}${free}.`;
};

const chaosText = (lower: number, chance: number) =>
  `${lower ? `Items Brutus crafts are ${lower} Quality lower, but each` : 'Items Brutus crafts lose no Quality, and each'} card in his crafting deal has a ${pct(chance)} chance to be a random item of another type.`;
const chaosTopII = chaosText(0, at(B.chaoticCrafterII.chance, 4));
const chaosBonus = (l: number) => {
  const q = at(B.chaoticCrafterIII.quality, l);
  const t = at(B.chaoticCrafterIII.tiers, l);
  return `A card that changed type gets +${q} Quality${t ? ` and +${t} tier${t === 1 ? '' : 's'}` : ''}.`;
};
const lostText = (l: number) =>
  `Each card in Brutus’s scavenge has a ${pct(at(B.lost.chance, l))} chance to come from a random node instead.`;
const lostCards = (l: number) =>
  `He sees ${at(B.lostII.cards, l)} more card${at(B.lostII.cards, l) === 1 ? '' : 's'} when scavenging.`;
const LOST_CARD = [
  '',
  'a Choice card',
  'a Pick of the Wild',
  'a Pair of the Wild',
  'a Bundle of the Wild',
];
const lostBecomes = (l: number) =>
  `Each card in Brutus’s scavenge has a ${pct(at(B.lost.chance, 4))} chance to come from a random node instead, and then becomes ${LOST_CARD[l]}. ${lostCards(2)}`;
const confusedText = (when: string, chance: number, n: number, share = '') =>
  `At the start of each ${when}, a ${pct(chance)} chance Brutus gains ${n} Energy, Appetite or Morale${share}.`;
const CONFUSED_SHARE = [
  '',
  ', and a random hiker on his tile gets the same',
  ', and every hiker on his tile gets the same',
  ', and every hiker on his tile or the tiles next to it gets the same',
];

/**
 * The top levels upgrades build on (42-phase-12e.md, section 11): an upgrade's
 * words are the step it upgrades, written out at its top level, then what's new.
 */
const whatchaTop = `Bringing Finn along costs the mover no extra Appetite for him, and a ${pct(at(B.whatchaUpTo.sated, 5))} chance the mover becomes Sated for ${B.whatchaUpTo.phases} phases.`;
const garbageTop = `Ellie’s Garbage recipe: food made with Metal, Stone or Flint is ${at(GB.quality, 4)} Quality higher.`;
const furTop = `Fur is ×${at(B.furrager.weight, 3)} as likely when Ellie scavenges.`;
const singerTop = `Every hiker on Ellie’s tile gains ${at(SG.morale, 4)} Morale, for no Energy.`;
const prepperTop = `At the start of each biome, ${at(B.prepper.challenges, 3)} random challenges and ${at(B.prepper.opportunities, 3)} opportunity in it are revealed.`;
const rainTop = `In any weather but Clear: +${at(RL.luck, 3)} Luck and ${at(RL.cards, 3)} more cards when scavenging.`;
const alphaTop = `Cody’s Move All onto a tile with a challenge costs ${at(B.alphaDog.discount, 3)} less Appetite. The saving shows after the move.`;
const alphaSkip = (l: number) =>
  `Each hiker he brings onto a challenge has a ${pct(at(B.alphaDogII.skip, l))} chance not to face it.`;
const alphaAlone = `Cody faces a challenge he leads onto alone, for ${B.alphaDogII.aloneEnergy} Energy. The others skip it.`;
const waterTop = `+${B.waterDog.luck} Luck and ${B.waterDog.cards} more card when scavenging a tile with a River node, and his scavenges there don’t lower Abundance.`;
const waterMove = 'Moving onto a tile with a River node costs Cody no Appetite for himself.';
const tankTop =
  'Sherman’s Move All can bring hikers who already acted, for free, and bringing hikers who haven’t acted costs no extra Appetite.';
const trespassTop =
  'Moving alone, Sherman can cross to a tile next to him with no line, for no extra Appetite.';
const napTop = `Sherman can Sleep in the Morning, for +${at(B.dayNapper.energy, 2)} Energy.`;
const napII = `He can Sleep in the Afternoon too, for +${at(B.dayNapper.afternoonExtra, 2)} more.`;
const wandererMove = `Leaving a tile she shares for a tile with nobody on it costs ${B.wanderer.discount} less Appetite.`;
const pirateAny = `On a tile with any node, Item finds are likelier when Pearl scavenges (+${at(B.pirate.points, 3)} points).`;
const redTop = `Being brought along by Cody’s or Duke’s Move All costs ${B.redPack.discount} less Appetite for Scarlet, the mover gains 1 Morale and is Sated for a phase.`;
const begTop = `When another hiker on Scarlet’s tile eats, she gains +${at(B.beggar.gain, 4)} Appetite.`;
const begEnergy = `When another hiker on Scarlet’s tile eats, she gains +${at(B.beggar.gain, 4)} Energy.`;
const begShare = 'Whatever she gains by begging, Cody and Duke on her tile gain too.';

// ── Phase 12g: Hershal, Sinjon, Erin, Anni and Catie (44-phase-12g.md, section 13) ──
// The words are prototype/data.js's, with the numbers from BALANCE.trails.

const GD = B.guardDog;
const guardText = (appetite: number | null, share: number) =>
  appetite === null
    ? `Always on, for nothing: every hiker on Hershal’s tile is ${pct(share)} less likely to be hit by tonight’s night event.`
    : `For ${appetite} Appetite, every hiker on Hershal’s tile is ${pct(share)} less likely to be hit by tonight’s night event.`;
const GD_TOP = at(GD.shield, 4);
const guardIII = (l: number) =>
  l >= 3
    ? `Always on: every hiker in the party is ${pct(GD_TOP)} less likely to be hit by a night event.`
    : `Always on: hikers on Hershal’s tile and ${at(B.guardDogIII.tiles, l)} tile${at(B.guardDogIII.tiles, l) === 1 ? '' : 's'} next to it are ${pct(GD_TOP)} less likely to be hit by a night event.`;
const wiseText = (l: number) =>
  l >= 4
    ? `Each time Hershal earns XP, he earns ${at(B.wise.xp, 4)} more, and then it’s doubled.`
    : `Each time Hershal earns XP, he earns ${at(B.wise.xp, l)} more.`;
const wiseII = (who: string) =>
  `Each time ${who} earns XP, they earn ${B.wiseII.xp} more, and then it’s doubled.`;
const wiseIII = (l: number) =>
  `Each level-up roll gives ${at(B.wiseIII.points, l)} more skill point${at(B.wiseIII.points, l) === 1 ? '' : 's'}.`;
const peaceText = (l: number) =>
  `While Hershal has 10 Morale, each Morale loss of a Dog on his tile has a ${pct(at(B.peacekeeper.chance, l))} chance not to happen.`;
const PEACE_II = [
  '',
  `While Hershal has ${at(B.peacekeeperII.atLeast, 1)} or more Morale, Dogs on his tile don’t lose Morale.`,
  `While Hershal has ${at(B.peacekeeperII.atLeast, 2)} or more Morale, Dogs on his tile don’t lose Morale.`,
  'Dogs on Hershal’s tile never lose Morale.',
  'Hikers on Hershal’s tile never lose Morale.',
];
const upliftText = (l: number) =>
  `While Hershal has 10 Morale, each hiker on his tile has a ${pct(at(B.uplifting.chance, l))} chance to gain 1 Morale at the start of each phase.`;

const FLUFF = [
  '',
  'The first challenge Sinjon fails takes nothing from him. Then it’s off until the next biome.',
  'The first challenge Sinjon fails takes nothing from him or the hiker after him in the order. Then it’s off until the next biome.',
  'The first challenge Sinjon fails takes nothing from any hiker on his tile. Then it’s off until the next biome.',
  'The first challenge Sinjon fails takes nothing from any hiker on or next to his tile. Then it’s off until the next biome.',
];
const fluffII = (l: number) =>
  `Fluff Armor can come back on ${at(B.fluffArmorII.days, l)} days after it’s used, or at the next biome.`;
const FLUFF_III = [
  '',
  `When Fluff Armor is used, Sinjon gains ${B.fluffArmorIII.fur} Fur.`,
  `When Fluff Armor is used, Sinjon gains ${B.fluffArmorIII.fur} Fur and is Motivated for a phase.`,
];
const dogText = (l: number) =>
  `On a tile with a shelter, Sinjon has +${at(B.doghouse.luck, l)} Luck.`;
const DOG_II = [
  '',
  `On a tile with a shelter, Sinjon and every hiker on his tile have +${B.doghouseII.luck} Luck.`,
  `Every hiker on a tile with a shelter has +${B.doghouseII.luck} Luck.`,
];
const DOG_III = `Every hiker on a tile with a shelter has +${B.doghouseII.luck} Luck. The first phase a shelter is put down on Sinjon’s tile, he’s Motivated.`;
const pillowText = (chance: number, energy: number) =>
  `Each hiker who sleeps on Sinjon’s tile has a ${pct(chance)} chance to gain ${energy} Energy.`;
const PILLOW_TOP = at(B.pillow.chance, 4);
const PILLOW_III = [
  '',
  'Pillow also makes them Energized for a phase.',
  'Pillow also makes them Energized and Motivated for a phase.',
];

const artistText = (l: number) =>
  `Crafting gets ${at(B.artist.flips, l)} more flip${at(B.artist.flips, l) === 1 ? '' : 's'}.`;
const artistII = (who: string, l: number) =>
  `Crafting gets ${at(B.artist.flips, 2)} more flips. Items ${who} crafts get +${at(B.artistII.quality, l)} Quality (at most 5).`;
const artistIII = (who: string, l: number) =>
  `Crafting gets ${at(B.artist.flips, 2)} more flips, and items ${who} crafts get +${at(B.artistII.quality, 2)} Quality. Each card in her deal is a tier higher ${pct(at(B.artistIII.higher, l))} of the time.`;
/** The Artist Path (Erin's and Catie's: Wyatt, "the paths are supposed to be repeated"). */
function artistPath(make: ReturnType<typeof step>, who: string): [TrailStep, TrailStep, TrailStep] {
  const a = make(1, 'Artist', {
    step: 'new',
    kind: 'passive',
    text: artistText(1),
    levels: [lv(artistText(2), `${at(B.artist.flips, 2)} more flips`)],
  });
  const b = make(2, 'Artist II', {
    step: 'upgrade',
    kind: 'passive',
    upgrades: a.id,
    text: artistII(who, 1),
    changed: [`+${at(B.artistII.quality, 1)} Quality`],
    levels: [lv(artistII(who, 2), `+${at(B.artistII.quality, 2)} Quality`)],
  });
  const c = make(3, 'Artist III', {
    step: 'upgrade',
    kind: 'passive',
    upgrades: b.id,
    text: artistIII(who, 1),
    changed: [pct(at(B.artistIII.higher, 1))],
    levels: [lv(artistIII(who, 2), pct(at(B.artistIII.higher, 2)))],
  });
  return [a, b, c];
}
const CHATTER = [
  '',
  `While Erin sits by the fire, hikers on her tile are ${pct(at(B.chatter.shield, 1))} less likely to be hit by tonight’s night event.`,
  `While Erin sits by the fire, hikers on her tile and the tiles next to it are ${pct(at(B.chatter.shield, 2))} less likely to be hit by tonight’s night event.`,
  `While Erin sits by the fire, hikers up to ${at(B.chatter.reach, 3)} tiles away are ${pct(at(B.chatter.shield, 3))} less likely to be hit by tonight’s night event.`,
];
const CHATTER_II = [
  '',
  'When Erin gains Morale by the fire, every hiker on her tile gains it too.',
  `When Erin gains Morale by the fire, she gains ${B.chatterII.extra} more, and every hiker on her tile gains it too.`,
];
const instructorText = (l: number) =>
  `For ${at(B.instructor.morale, l)} Morale, a hiker on Erin’s tile gets another action this phase.`;

const wineText = (l: number) =>
  `Each food card in Anni’s crafting deal has a ${pct(at(B.wineExpert.chance, l))} chance to be a drink of the same tier.`;
const WINE_TOP = wineText(3);
const wineFlips = (l: number) =>
  l >= 2
    ? ` Crafting food gets ${at(B.wineExpertII.flips, l)} more flip${at(B.wineExpertII.flips, l) === 1 ? '' : 's'}.`
    : '';
const wineOff = (l: number) =>
  `Drink cards in her deal turn into food at the same chance.${wineFlips(l)}`;
const WINE_III = [
  '',
  `A card Wine Expert turned gets +${at(B.wineExpertIII.quality, 1)} Quality.`,
  `A card Wine Expert turned gets +${at(B.wineExpertIII.quality, 2)} Quality and +${at(B.wineExpertIII.tiers, 2)} tier.`,
  `A card Wine Expert turned gets +${at(B.wineExpertIII.quality, 3)} Quality and +${at(B.wineExpertIII.tiers, 3)} tier.`,
];
const travelText = (l: number) =>
  `For ${at(B.traveller.energy, l)} Energy, Anni can move again this phase.`;
const planeText = (l: number) =>
  `For ${at(B.planeTicket.energy, l)} Energy, Anni moves to any tile with another hiker on it.`;

const nuggetText = (l: number) =>
  `After Catie eats the last bite of a food or drink, she gets Puked Nuggets with ${at(B.nuggetPuker.bites, l)} bite${at(B.nuggetPuker.bites, l) === 1 ? '' : 's'}.`;
const NUGGET_II = [
  '',
  `When Catie eats Puked Nuggets, she gains ${B.nuggetPukerII.morale} Morale.`,
  `When Catie eats Puked Nuggets, she gains ${B.nuggetPukerII.morale} Morale and ${at(B.nuggetPukerII.energy, 2)} Energy.`,
];
const NUGGET_III = [
  '',
  'Catie can give Puked Nuggets away; anyone else who eats them gets Food Poisoning.',
  'Catie can give Puked Nuggets away, and they’re safe to eat.',
];
const teacherText = (l: number) =>
  `Sitting by the fire with Catie gives ${at(B.languageTeacher.xp, l)} more XP.`;
const teacherII = (l: number) =>
  `Sitting by the fire makes every hiker on Catie’s tile Inspired for ${at(B.languageTeacherII.phases, l)} phase${at(B.languageTeacherII.phases, l) === 1 ? '' : 's'}.`;

export const HIKER_TREES: readonly HikerTrees[] = [
  {
    hikerId: 'finn',
    moraleType: 'extrovert',
    trees: [
      tree('finn-leader', 'leader', [
        finnLeader(1, 'Leash Puller', {
          step: 'new',
          kind: 'toggle',
          on: leashOn(1),
          off: 'Nothing.',
          levels: [
            lvt(leashOn(2), 'Nothing.', `${at(LP.energy, 2)} Energy`),
            lvt(leashOn(3), 'Nothing.', 'a coin flip'),
          ],
        }),
        finnLeader(2, 'Leash Puller II', {
          step: 'upgrade',
          kind: 'toggle',
          upgrades: 'finn-leader-t1',
          on: leashOn(3),
          off: leashOff(at(LP.offChance, 1)),
          changed: [leashOff(at(LP.offChance, 1))],
          levels: [2, 3, 4].map((l) =>
            lvt(leashOn(3), leashOff(at(LP.offChance, l)), pct(at(LP.offChance, l))),
          ),
        }),
        finnLeader(3, 'Leash Puller III', {
          step: 'upgrade',
          kind: 'toggle',
          upgrades: 'finn-leader-t2',
          on: `${leashOn(3)} Finn can also bring hikers who already acted.`,
          off: `${leashOff(at(LP.offChance, 4))} Finn can also bring hikers who already acted.`,
          changed: ['Finn can also bring hikers who already acted.'],
          levels: [2, 3].map((l) => {
            const more = `Finn can also bring hikers who already acted, and each has a ${pct(at(LP.actionBack, l))} chance to get their action back.`;
            return lvt(
              `${leashOn(3)} ${more}`,
              `${leashOff(at(LP.offChance, 4))} ${more}`,
              pct(at(LP.actionBack, l)),
            );
          }),
        }),
      ]),
      tree('finn-follower', 'follower', [
        finnFollower(1, 'Whatcha Up To?', {
          step: 'new',
          kind: 'passive',
          text: 'Bringing Finn along costs the mover no extra Appetite for him.',
          levels: [2, 3, 4, 5].map((l) =>
            lv(
              `Bringing Finn along costs the mover no extra Appetite for him, and a ${pct(at(B.whatchaUpTo.sated, l))} chance the mover becomes Sated for ${B.whatchaUpTo.phases} phases.`,
              pct(at(B.whatchaUpTo.sated, l)),
            ),
          ),
        }),
        finnFollower(2, 'Whatcha Up To? II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'finn-follower-t1',
          text: `${whatchaTop} Being brought along doesn’t use Finn’s action.`,
          changed: ['Being brought along doesn’t use Finn’s action.'],
        }),
        finnFollower(3, 'Never Alone', {
          step: 'new',
          kind: 'passive',
          text: 'Moving onto a tile where another hiker already is costs Finn no action and no Appetite.',
          levels: [
            lv(
              `Moving onto a tile where another hiker already is costs Finn no action and no Appetite, and he becomes Motivated for ${B.neverAlone.motivated} phase.`,
              'Motivated',
            ),
          ],
        }),
      ]),
      tree('finn-scavenger', 'scavenger', [
        finnScavenger(1, 'Copydog', {
          step: 'new',
          kind: 'passive',
          text: 'When Finn scavenges, he gets 1 more of the resource he keeps for each hiker who scavenged his tile earlier this phase.',
        }),
        finnScavenger(2, 'Copydog II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'finn-scavenger-t1',
          text: `${copyBase} If he’s the first to scavenge it, he sees ${B.copydog.cards} more cards.`,
          changed: [`If he’s the first to scavenge it, he sees ${B.copydog.cards} more cards.`],
        }),
        finnScavenger(3, 'Copydog III', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'finn-scavenger-t2',
          text: `${copyBase} Scavenging first costs him no Energy, and he sees ${B.copydog.cards} more cards when he scavenges last.`,
          changed: [
            'Scavenging first costs him no Energy',
            `he sees ${B.copydog.cards} more cards when he scavenges last`,
          ],
        }),
      ]),
    ],
  },
  {
    hikerId: 'ellie',
    moraleType: 'foody',
    trees: [
      tree('ellie-chef', 'chef', [
        ellieChef(1, 'Garbage Connoisseur', {
          step: 'new',
          kind: 'passive',
          text: `Ellie learns her Garbage recipe: food with Metal, Stone or Flint in place of Meat, Fish or Mushroom. Food made with them is ${-at(GB.quality, 1)} Quality lower.`,
          levels: [
            lv(
              `Ellie’s Garbage recipe: food made with Metal, Stone or Flint is ${-at(GB.quality, 2)} Quality lower.`,
              `${-at(GB.quality, 2)} Quality lower`,
            ),
            lv(
              'Ellie’s Garbage recipe: food made with Metal, Stone or Flint loses no Quality.',
              'loses no Quality',
            ),
            lv(
              `Ellie’s Garbage recipe: food made with Metal, Stone or Flint is ${at(GB.quality, 4)} Quality higher.`,
              `${at(GB.quality, 4)} Quality higher`,
            ),
          ],
        }),
        ellieChef(2, 'Garbage Connoisseur II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'ellie-chef-t1',
          text: `${garbageTop} Crafting food gets ${at(GB.flips, 1)} more flip.`,
          changed: [`Crafting food gets ${at(GB.flips, 1)} more flip.`],
          levels: [
            lv(
              `${garbageTop} Crafting food gets ${at(GB.flips, 2)} more flips.`,
              `${at(GB.flips, 2)} more flips`,
            ),
          ],
        }),
        ellieChef(3, 'Garbage Connoisseur III', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'ellie-chef-t2',
          text: `${garbageTop} Crafting food gets ${at(GB.flips, 2)} more flips. Ellie can make Tier II food.`,
          changed: ['Ellie can make Tier II food.'],
          levels: [
            lv(
              `${garbageTop} Crafting food gets ${at(GB.flips, 2)} more flips. Ellie can make Tier III food.`,
              'Tier III',
            ),
          ],
        }),
      ]),
      tree('ellie-scavenger', 'scavenger', [
        ellieScavenger(1, 'Furrager', {
          step: 'new',
          kind: 'passive',
          text: `Fur is ×${at(B.furrager.weight, 1)} as likely when Ellie scavenges.`,
          levels: [2, 3].map((l) =>
            lv(
              `Fur is ×${at(B.furrager.weight, l)} as likely when Ellie scavenges.`,
              `×${at(B.furrager.weight, l)}`,
            ),
          ),
        }),
        ellieScavenger(2, 'Fur Trade', {
          step: 'new',
          kind: 'usable',
          uses: 'No limit',
          text: `Trade ${at(B.furTrade.fur, 1)} Fur for 1 resource of Ellie’s choice. It takes her action.`,
          levels: [2, 3].map((l) =>
            lv(
              `Trade ${at(B.furTrade.fur, l)} Fur for 1 resource of Ellie’s choice. It takes her action.`,
              `${at(B.furTrade.fur, l)} Fur`,
            ),
          ),
        }),
        ellieScavenger(3, 'Furrager II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'ellie-scavenger-t1',
          text: `${furTop} Every Fur Ellie gets from scavenging comes with 1 more.`,
          changed: ['Every Fur Ellie gets from scavenging comes with 1 more.'],
          levels: [2, 3].map((l) =>
            lv(
              `${furTop} Every Fur Ellie gets from scavenging comes with 1 more, and a ${pct(at(B.furragerII.extra, l))} chance of 1 more on top.`,
              pct(at(B.furragerII.extra, l)),
            ),
          ),
        }),
      ]),
      tree('ellie-entertainer', 'entertainer', [
        ellieEntertainer(1, 'Singer', {
          step: 'new',
          kind: 'usable',
          uses: '1 per day',
          text: `For ${at(SG.energy, 1)} Energy, every hiker on Ellie’s tile gains ${at(SG.morale, 1)} Morale.`,
          levels: [
            lv(
              `For ${at(SG.energy, 2)} Energy, every hiker on Ellie’s tile gains ${at(SG.morale, 2)} Morale.`,
              `${at(SG.morale, 2)} Morale`,
            ),
            lv(
              `For ${at(SG.energy, 3)} Energy, every hiker on Ellie’s tile gains ${at(SG.morale, 3)} Morale.`,
              `${at(SG.energy, 3)} Energy`,
            ),
            lv(
              `Every hiker on Ellie’s tile gains ${at(SG.morale, 4)} Morale, for no Energy.`,
              'for no Energy',
            ),
          ],
        }),
        ellieEntertainer(2, 'Loud', {
          step: 'new',
          kind: 'passive',
          text: 'When Ellie Keeps Watch, it also covers the tiles next to her.',
        }),
        ellieEntertainer(3, 'Singer II', {
          step: 'upgrade',
          kind: 'usable',
          upgrades: 'ellie-entertainer-t1',
          uses: '1 per day',
          text: `${singerTop} It reaches every hiker on the tiles next to Ellie too.`,
          changed: ['It reaches every hiker on the tiles next to Ellie too.'],
          levels: [
            lv(
              `${singerTop} It reaches every hiker on the tiles next to Ellie too, and everyone it reaches gets +${SG.luck} Luck for a phase.`,
              `+${SG.luck} Luck for a phase`,
            ),
          ],
        }),
      ]),
    ],
  },
  {
    hikerId: 'mom',
    moraleType: 'wanderlust',
    trees: [
      tree('mom-support', 'controller', [
        momSupport(1, 'Dog Mom', {
          step: 'new',
          kind: 'passive',
          text: dogMomText(1),
          levels: [
            lv(dogMomText(2), pct(at(B.dogMom.chance, 2))),
            lv(
              'When a Dog scavenges on Mom’s tile, she always gains a random resource from one of the tile’s nodes.',
              'always',
            ),
          ],
        }),
        momSupport(2, 'Agility Class', {
          step: 'new',
          kind: 'usable',
          uses: '1 per day',
          text: agilityText(1),
          levels: [
            lv(agilityText(2), `${at(B.agilityClass.energy, 2)} Energy`),
            lv(agilityText(3), 'No Energy.'),
          ],
        }),
        momSupport(3, 'Agility Class II', {
          step: 'upgrade',
          kind: 'usable',
          upgrades: 'mom-support-t2',
          uses: '1 per day',
          text: `${agilityText(3)} ${agilityLuck(1)}`,
          changed: [agilityLuck(1)],
          levels: [2, 3].map((l) =>
            lv(`${agilityText(3)} ${agilityLuck(l)}`, `+${at(B.agilityClassII.luck, l)} Luck`),
          ),
        }),
      ]),
      tree('mom-merchant', 'moneymaker', [
        momMerchant(1, 'MBA', {
          step: 'new',
          kind: 'passive',
          text: 'Caps are more likely when Mom scavenges.',
          levels: [
            lv('Caps are even more likely when Mom scavenges.', 'even more likely'),
            lv(mbaTop, 'her Caps cards lean toward more Caps'),
          ],
        }),
        momMerchant(2, 'MBA II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'mom-merchant-t1',
          text: `${mbaTop} ${mbaMore(1)}`,
          changed: [mbaMore(1)],
          levels: [2, 3].map((l) =>
            lv(`${mbaTop} ${mbaMore(l)}`, `${at(B.mbaII.capsBonus, l)} more`),
          ),
        }),
        momMerchant(3, 'MBA III', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'mom-merchant-t2',
          text: `${mbaTop} ${mbaMore(3)} Caps cards in her scavenge are kept automatically, and she still picks another card.`,
          changed: [
            'Caps cards in her scavenge are kept automatically, and she still picks another card.',
          ],
          levels: [
            lv(
              `${mbaTop} ${mbaMore(3)} Caps cards in her scavenge are kept automatically, she still picks another card, and each one kept draws ${at(B.mbaIII.draws, 2)} more card.`,
              `each one kept draws ${at(B.mbaIII.draws, 2)} more card`,
            ),
          ],
        }),
      ]),
      tree('mom-packer', 'packer', [
        momPacker(1, 'Travel Planner', {
          step: 'new',
          kind: 'passive',
          text: planText(1),
          levels: [2, 3].map((l) => lv(planText(l), `${at(B.travelPlanner.resources, l)} random`)),
        }),
        momPacker(2, 'Travel Planner II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'mom-packer-t1',
          text: `${planText(3)} ${planItem(1)}`,
          changed: [planItem(1)],
          levels: [
            lv(`${planText(3)} ${planItem(2)}`, 'She also gains a random item.'),
            lv(`${planText(3)} ${planItem(3)}`, 'Tier II or higher'),
            lv(`${planText(3)} ${planItem(4)}`, 'Tier III or higher'),
          ],
        }),
        momPacker(3, 'Travel Planner III', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'mom-packer-t2',
          text: `${planText(3)} ${planItem(4)} ${planTile(1)}`,
          changed: [planTile(1)],
          levels: [2, 3].map((l) =>
            lv(
              `${planText(3)} ${planItem(4)} ${planTile(l)}`,
              pct(at(B.travelPlannerIII.tileChance, l)),
            ),
          ),
        }),
      ]),
    ],
  },
  {
    hikerId: 'gdog',
    moraleType: 'ambivert',
    trees: [
      tree(
        'gdog-chef',
        'chef',
        crafts(gdogChef, 'Gdog', 'food', ['Artisan Chef', 'Experienced Chef', 'Master Chef']),
      ),
      tree('gdog-crafter', 'crafter', [
        gdogCrafter(1, 'Efficient Crafter', {
          step: 'new',
          kind: 'passive',
          text: `Crafting has a ${pct(at(EC.free, 1))} chance to cost Gdog no Energy.`,
          levels: [
            ...[2, 3].map((l) =>
              lv(
                `Crafting has a ${pct(at(EC.free, l))} chance to cost Gdog no Energy.`,
                pct(at(EC.free, l)),
              ),
            ),
            lv('Crafting never costs Gdog Energy.', 'never'),
          ],
        }),
        gdogCrafter(2, 'Efficient Crafter II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'gdog-crafter-t1',
          text: `Crafting never costs Gdog Energy, and gets ${at(EC.flips, 1)} more flip.`,
          changed: [`and gets ${at(EC.flips, 1)} more flip`],
          levels: [
            lv(
              `Crafting never costs Gdog Energy, and gets ${at(EC.flips, 2)} more flips.`,
              `${at(EC.flips, 2)} more flips`,
            ),
          ],
        }),
        gdogCrafter(3, 'Efficient Crafter III', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'gdog-crafter-t2',
          text: `Crafting never costs Gdog Energy, and gets ${at(EC.flips, 2)} more flips. Items she crafts get +${at(EC.quality, 1)} Quality (at most 5).`,
          changed: [`Items she crafts get +${at(EC.quality, 1)} Quality (at most 5).`],
          levels: [
            lv(
              `Crafting never costs Gdog Energy, and gets ${at(EC.flips, 2)} more flips. Items she crafts get +${at(EC.quality, 2)} Quality (at most 5).`,
              `+${at(EC.quality, 2)} Quality`,
            ),
          ],
        }),
      ]),
      tree(
        'gdog-tailor',
        'tailor',
        crafts(gdogTailor, 'Gdog', 'clothes', [
          'Artisan Seamstress',
          'Experienced Seamstress',
          'Master Seamstress',
        ]),
      ),
    ],
  },
  {
    hikerId: 'grandpaWink',
    moraleType: 'ambivert',
    trees: [
      tree('wink-leader', 'leader', [
        winkLeader(1, 'Lead the Way', {
          step: 'new',
          kind: 'passive',
          text: `Wink’s Move All costs ${at(B.leadTheWay.discount, 1)} less Appetite in total.`,
          levels: [
            lv(
              `Wink’s Move All costs ${at(B.leadTheWay.discount, 2)} less Appetite in total.`,
              `${at(B.leadTheWay.discount, 2)} less`,
            ),
          ],
        }),
        winkLeader(2, 'Lead the Way II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'wink-leader-t1',
          text: `Wink’s Move All costs ${at(B.leadTheWay.discount, 2)} less Appetite in total, and the hikers he brings along don’t use their action.`,
          changed: ['and the hikers he brings along don’t use their action'],
        }),
        winkLeader(3, 'Just Around the Next Corner', {
          step: 'new',
          kind: 'passive',
          text: `Within ${B.justAroundTheNextCorner.tiles} tiles of the checkpoint, each hiker in Wink’s Move All has a ${pct(at(B.justAroundTheNextCorner.chance, 1))} chance to cost no Appetite.`,
          levels: [
            lv(
              `Within ${B.justAroundTheNextCorner.tiles} tiles of the checkpoint, each hiker in Wink’s Move All has a ${pct(at(B.justAroundTheNextCorner.chance, 2))} chance to cost no Appetite.`,
              pct(at(B.justAroundTheNextCorner.chance, 2)),
            ),
            lv(
              `Within ${B.justAroundTheNextCorner.tiles} tiles of the checkpoint, Wink’s Move All costs no Appetite.`,
              'costs no Appetite',
            ),
          ],
        }),
      ]),
      tree(
        'wink-smith',
        'smith',
        crafts(winkSmith, 'Wink', 'tools', ['Artisan Smith', 'Experienced Smith', 'Master Smith']),
      ),
      tree('wink-packer', 'packer', [
        winkPacker(1, 'Prepper', {
          step: 'new',
          kind: 'passive',
          text: `At the start of each biome, ${at(B.prepper.challenges, 1)} random challenge in it is revealed.`,
          levels: [
            lv(
              `At the start of each biome, ${at(B.prepper.challenges, 2)} random challenges in it are revealed.`,
              `${at(B.prepper.challenges, 2)} random challenges`,
            ),
            lv(
              `At the start of each biome, ${at(B.prepper.challenges, 3)} random challenges and ${at(B.prepper.opportunities, 3)} opportunity in it are revealed.`,
              `${at(B.prepper.opportunities, 3)} opportunity`,
            ),
          ],
        }),
        winkPacker(2, 'Tinkerer', {
          step: 'new',
          kind: 'grant',
          text: 'Wink learns 1 random Tier I tool blueprint he doesn’t know. Press again for another, until he knows them all.',
          levels: Array.from({ length: 15 }, () =>
            lv('Wink learns 1 more random Tier I tool blueprint he doesn’t know.'),
          ),
        }),
        winkPacker(3, 'Prepper II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'wink-packer-t1',
          text: `${prepperTop} Each challenge Wink reveals, however he reveals it, has a ${pct(at(B.prepperII.lower, 1))} chance to drop a tier, never below I.`,
          changed: [
            `Each challenge Wink reveals, however he reveals it, has a ${pct(at(B.prepperII.lower, 1))} chance to drop a tier, never below I.`,
          ],
          levels: [
            lv(
              `${prepperTop} Each challenge Wink reveals, however he reveals it, drops a tier, never below I.`,
              'drops a tier',
            ),
          ],
        }),
      ]),
    ],
  },
  {
    hikerId: 'wyatt',
    moraleType: 'energetic',
    trees: [
      tree('wyatt-naturalist', 'naturalist', [
        wyattNaturalist(1, 'Rain Lover', {
          step: 'new',
          kind: 'passive',
          text: `In any weather but Clear: +${at(RL.luck, 1)} Luck and ${at(RL.cards, 1)} more card when scavenging.`,
          levels: [
            lv(
              `In any weather but Clear: +${at(RL.luck, 2)} Luck and ${at(RL.cards, 2)} more card when scavenging.`,
              `+${at(RL.luck, 2)} Luck`,
            ),
            lv(
              `In any weather but Clear: +${at(RL.luck, 3)} Luck and ${at(RL.cards, 3)} more cards when scavenging.`,
              `${at(RL.cards, 3)} more cards`,
            ),
          ],
        }),
        wyattNaturalist(2, 'Rain Lover II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'wyatt-naturalist-t1',
          text: `${rainTop} In weather, all XP Wyatt earns is ×${1 + at(RL.xpPercent, 1) / 100}.`,
          changed: [`In weather, all XP Wyatt earns is ×${1 + at(RL.xpPercent, 1) / 100}.`],
          levels: [
            lv(
              `${rainTop} In weather, all XP Wyatt earns is ×${1 + at(RL.xpPercent, 2) / 100}.`,
              `×${1 + at(RL.xpPercent, 2) / 100}`,
            ),
            lv(
              `${rainTop} In weather, all XP the whole party earns is ×${1 + at(RL.xpPercent, 3) / 100}.`,
              'the whole party',
            ),
          ],
        }),
        wyattNaturalist(3, 'Rain Lover III', {
          step: 'upgrade',
          kind: 'grant',
          upgrades: 'wyatt-naturalist-t2',
          text: `${rainTop} In weather, all XP the whole party earns is ×${1 + at(RL.xpPercent, 3) / 100}. Wyatt learns the Weather Totem blueprint, and can craft it whatever his craft tier.`,
          changed: [
            'Wyatt learns the Weather Totem blueprint, and can craft it whatever his craft tier.',
          ],
        }),
      ]),
      tree('wyatt-daredevil', 'challenger', [
        wyattDaredevil(1, 'Rule Changer', {
          step: 'new',
          kind: 'usable',
          uses: `${RC.uses} per section`,
          text: `${SWITCH} for a random one of the same tier.`,
          levels: [
            {
              text: `${SWITCH}: pick 1 of ${RC.picks[1]} of the same tier.`,
              changed: [`pick 1 of ${RC.picks[1]}`],
            },
            {
              text: `${SWITCH}: pick 1 of ${RC.picks[2]} of the same tier.`,
              changed: [`pick 1 of ${RC.picks[2]}`],
            },
          ],
        }),
        wyattDaredevil(2, 'Rule Changer II', {
          step: 'upgrade',
          kind: 'usable',
          upgrades: 'wyatt-daredevil-t1',
          uses: `${RC.uses} per section`,
          text: `${SWITCH}: pick 1 of ${RC.picks[2]} of the same tier. When Wyatt lands on a minigame challenge, the first Prepare slot is free.`,
          changed: ['When Wyatt lands on a minigame challenge, the first Prepare slot is free.'],
          levels: [
            {
              text: `${SWITCH}: pick 1 of ${RC.picks[2]} of the same tier. When Wyatt lands on a minigame challenge, the first two Prepare slots are free.`,
              changed: ['the first two Prepare slots are free'],
            },
          ],
        }),
        wyattDaredevil(3, 'Minigame Master', {
          step: 'new',
          kind: 'toggle',
          startsOff: true,
          on: masterOn(MM.energy[0]!, 'Once'),
          off: 'Nothing.',
          levels: [
            { on: masterOn(MM.energy[1]!, 'Once'), changed: [`${MM.energy[1]} Energy`] },
            {
              on: masterOn(MM.energy[2]!, 'Twice'),
              changed: [`${MM.energy[2]} Energy`, 'Twice per section'],
            },
          ],
        }),
      ]),
      tree('wyatt-scout', 'scout', [
        wyattScout(1, 'Game Sight', {
          step: 'new',
          kind: 'passive',
          text: sight(`a ${pct(GS.chance[0]!)} chance`),
          levels: [
            {
              text: sight(`a ${pct(GS.chance[1]!)} chance`),
              changed: [pct(GS.chance[1]!)],
            },
            {
              text: sight(`a ${pct(GS.chance[2]!)} chance`),
              changed: [pct(GS.chance[2]!)],
            },
            {
              text: 'At the start of each phase, every minigame challenge next to Wyatt is revealed.',
              changed: ['every minigame challenge next to Wyatt is revealed'],
            },
          ],
        }),
        wyattScout(2, 'Game Sight II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'wyatt-scout-t1',
          text: `At the start of each phase, every minigame challenge up to ${GS.reach[1]} tiles from Wyatt is revealed.`,
          changed: [`up to ${GS.reach[1]} tiles from Wyatt`],
          levels: [
            {
              text: `At the start of each phase, every minigame challenge up to ${GS.reach[2]} tiles from Wyatt is revealed.`,
              changed: [`${GS.reach[2]} tiles`],
            },
          ],
        }),
        wyattScout(3, 'Game Sight III', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'wyatt-scout-t2',
          text: `At the start of each phase, every minigame challenge up to ${GS.reach[2]} tiles from Wyatt is revealed, and every cost card too.`,
          changed: ['and every cost card too'],
          levels: [
            {
              text: `At the start of each phase, every minigame challenge up to ${GS.reach[2]} tiles from Wyatt is revealed, and every cost card and opportunity too.`,
              changed: ['and opportunity'],
            },
          ],
        }),
      ]),
    ],
  },
  {
    hikerId: 'cody',
    moraleType: 'foody',
    trees: [
      tree('cody-leader', 'leader', [
        codyLeader(1, 'Alpha Dog', {
          step: 'new',
          kind: 'passive',
          text: `Cody’s Move All onto a tile with a challenge costs ${at(B.alphaDog.discount, 1)} less Appetite. The saving shows after the move.`,
          levels: [2, 3].map((l) =>
            lv(
              `Cody’s Move All onto a tile with a challenge costs ${at(B.alphaDog.discount, l)} less Appetite. The saving shows after the move.`,
              `${at(B.alphaDog.discount, l)} less`,
            ),
          ),
        }),
        codyLeader(2, 'Alpha Dog II', {
          step: 'upgrade',
          kind: 'toggle',
          upgrades: 'cody-leader-t1',
          on: `${alphaTop} ${alphaSkip(1)}`,
          off: alphaTop,
          changed: [alphaSkip(1)],
          levels: [
            ...[2, 3].map((l) =>
              lvt(`${alphaTop} ${alphaSkip(l)}`, alphaTop, pct(at(B.alphaDogII.skip, l))),
            ),
            lvt(`${alphaTop} ${alphaAlone}`, alphaTop, alphaAlone),
          ],
        }),
        codyLeader(3, 'Alpha Dog III', {
          step: 'upgrade',
          kind: 'toggle',
          upgrades: 'cody-leader-t2',
          on: `${alphaTop} ${alphaAlone} When hikers on Cody’s tile would get injuries or Bleeding, Cody takes 1 injury instead.`,
          off: alphaTop,
          changed: [
            'When hikers on Cody’s tile would get injuries or Bleeding, Cody takes 1 injury instead.',
          ],
        }),
      ]),
      tree('cody-hardy', 'hardy', [
        codyHardy(1, 'Food Fiend', {
          step: 'new',
          kind: 'passive',
          text: `Cody eats 2 bites at once and gets +${at(B.foodFiend.bonus, 1)} Appetite more.`,
          levels: [
            lv(
              `Cody eats 2 bites at once and gets +${at(B.foodFiend.bonus, 2)} Appetite more.`,
              `+${at(B.foodFiend.bonus, 2)}`,
            ),
            lv(
              `Cody eats 2 bites at once and gets +${at(B.foodFiend.bonus, 3)} Appetite more, and +${B.foodFiend.lastBite} more from a food’s last bite.`,
              `+${B.foodFiend.lastBite} more from a food’s last bite`,
            ),
          ],
        }),
        codyHardy(2, 'Bigger Belly', {
          step: 'new',
          kind: 'passive',
          text: `+${at(B.biggerBelly.max, 1)} maximum Appetite.`,
          levels: [2, 3].map((l) =>
            lv(`+${at(B.biggerBelly.max, l)} maximum Appetite.`, `+${at(B.biggerBelly.max, l)}`),
          ),
        }),
        codyHardy(3, 'Food Fiend II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'cody-hardy-t1',
          text: 'Cody eats 1 bite at a time again, and keeps Food Fiend’s extra Appetite.',
          changed: ['1 bite at a time again'],
        }),
      ]),
      tree('cody-naturalist', 'naturalist', [
        codyNaturalist(1, 'Water Dog', {
          step: 'new',
          kind: 'passive',
          text: `+${B.waterDog.luck} Luck when scavenging a tile with a River node.`,
          levels: [
            lv(
              `+${B.waterDog.luck} Luck and ${B.waterDog.cards} more card when scavenging a tile with a River node.`,
              `${B.waterDog.cards} more card`,
            ),
            lv(
              `+${B.waterDog.luck} Luck and ${B.waterDog.cards} more card when scavenging a tile with a River node, and his scavenges there don’t lower Abundance.`,
              'don’t lower Abundance',
            ),
          ],
        }),
        codyNaturalist(2, 'Water Dog II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'cody-naturalist-t1',
          text: `${waterTop} ${waterMove}`,
          changed: [waterMove],
        }),
        codyNaturalist(3, 'Water Dog III', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'cody-naturalist-t2',
          text: `${waterTop} ${waterMove} Scavenging a tile with a River node costs Cody no Energy.`,
          changed: ['Scavenging a tile with a River node costs Cody no Energy.'],
          levels: [
            lv(
              `${waterTop} ${waterMove} Scavenging a tile with a River node costs Cody no Energy, and his first River scavenge each day doesn’t use his action.`,
              'his first River scavenge each day doesn’t use his action',
            ),
          ],
        }),
      ]),
    ],
  },
  {
    hikerId: 'grandpaSherman',
    moraleType: 'introvert',
    trees: [
      tree('sherman-leader', 'leader', [
        shermanLeader(1, 'Tank Butt', {
          step: 'new',
          kind: 'passive',
          text: `Sherman’s Move All can bring hikers who already acted, for ${B.tankButt.appetite} extra Appetite each.`,
          levels: [
            ...[2, 3, 4].map((l) =>
              lv(
                `Sherman’s Move All can bring hikers who already acted, for ${B.tankButt.appetite} extra Appetite each, with a ${pct(at(B.tankButt.free, l))} chance each that it’s free.`,
                pct(at(B.tankButt.free, l)),
              ),
            ),
            lv('Sherman’s Move All can bring hikers who already acted, for free.', 'for free'),
          ],
        }),
        shermanLeader(2, 'Tank Butt II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'sherman-leader-t1',
          text: 'Sherman’s Move All can bring hikers who already acted, for free, and bringing hikers who haven’t acted costs no extra Appetite.',
          changed: ['bringing hikers who haven’t acted costs no extra Appetite'],
        }),
        shermanLeader(3, 'Tank Butt III', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'sherman-leader-t2',
          text: `${tankTop} Each hiker he brings who already acted has a ${pct(at(B.tankButtIII.action, 1))} chance to get another action.`,
          changed: [
            `Each hiker he brings who already acted has a ${pct(at(B.tankButtIII.action, 1))} chance to get another action.`,
          ],
          levels: [2, 3].map((l) =>
            lv(
              `${tankTop} Each hiker he brings who already acted has a ${pct(at(B.tankButtIII.action, l))} chance to get another action.`,
              pct(at(B.tankButtIII.action, l)),
            ),
          ),
        }),
      ]),
      tree('sherman-trekker', 'trekker', [
        shermanTrekker(1, 'Trespasser', {
          step: 'new',
          kind: 'passive',
          text: `Moving alone, Sherman can cross to a tile next to him with no line, for ${at(B.trespasser.appetite, 1)} extra Appetite.`,
          levels: [
            ...[2, 3].map((l) =>
              lv(
                `Moving alone, Sherman can cross to a tile next to him with no line, for ${at(B.trespasser.appetite, l)} extra Appetite.`,
                `${at(B.trespasser.appetite, l)} extra`,
              ),
            ),
            lv(
              'Moving alone, Sherman can cross to a tile next to him with no line, for no extra Appetite.',
              'no extra',
            ),
          ],
        }),
        shermanTrekker(2, 'Trespasser II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'sherman-trekker-t1',
          text: `${trespassTop} Moving alone, he has a ${pct(at(B.trespasserII.skip, 1))} chance not to set off the challenge where he lands.`,
          changed: [
            `Moving alone, he has a ${pct(at(B.trespasserII.skip, 1))} chance not to set off the challenge where he lands.`,
          ],
          levels: [2, 3].map((l) =>
            lv(
              `${trespassTop} Moving alone, he has a ${pct(at(B.trespasserII.skip, l))} chance not to set off the challenge where he lands.`,
              pct(at(B.trespasserII.skip, l)),
            ),
          ),
        }),
        shermanTrekker(3, 'Trespasser III', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'sherman-trekker-t2',
          text: `${trespassTop} Moving alone, he has a ${pct(at(B.trespasserII.skip, 3))} chance not to set off the challenge where he lands. His Move All can cross where there’s no line too, bringing the others.`,
          changed: ['His Move All can cross where there’s no line too, bringing the others.'],
        }),
      ]),
      tree('sherman-hardy', 'hardy', [
        shermanHardy(1, 'Day Napper', {
          step: 'new',
          kind: 'passive',
          text: `Sherman can Sleep in the Morning, for +${at(B.dayNapper.energy, 1)} Energy.`,
          levels: [
            lv(
              `Sherman can Sleep in the Morning, for +${at(B.dayNapper.energy, 2)} Energy.`,
              `+${at(B.dayNapper.energy, 2)}`,
            ),
          ],
        }),
        shermanHardy(2, 'Day Napper II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'sherman-hardy-t1',
          text: `${napTop} He can Sleep in the Afternoon too, for the same Energy.`,
          changed: ['He can Sleep in the Afternoon too, for the same Energy.'],
          levels: [
            lv(
              `${napTop} He can Sleep in the Afternoon too, for +${at(B.dayNapper.afternoonExtra, 2)} more.`,
              `+${at(B.dayNapper.afternoonExtra, 2)} more`,
            ),
          ],
        }),
        shermanHardy(3, 'Day Napper III', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'sherman-hardy-t2',
          text: `${napTop} ${napII} After sleeping in the day he’s Refreshed for ${at(B.dayNapperIII.phases, 1)} phase.`,
          changed: [
            `After sleeping in the day he’s Refreshed for ${at(B.dayNapperIII.phases, 1)} phase.`,
          ],
          levels: [
            lv(
              `${napTop} ${napII} After sleeping in the day he’s Refreshed for ${at(B.dayNapperIII.phases, 2)} phases.`,
              `${at(B.dayNapperIII.phases, 2)} phases`,
            ),
          ],
        }),
      ]),
    ],
  },
  {
    hikerId: 'pearl',
    moraleType: 'wanderlust',
    trees: [
      tree('pearl-trekker', 'trekker', [
        pearlTrekker(1, 'Wanderer', {
          step: 'new',
          kind: 'passive',
          text: `While Pearl is alone on her tile, night events are ${at(B.wanderer.shield, 1)}% less likely to hit her.`,
          levels: [
            lv(
              `While Pearl is alone on her tile, night events are ${at(B.wanderer.shield, 2)}% less likely to hit her.`,
              `${at(B.wanderer.shield, 2)}%`,
            ),
            lv('While Pearl is alone on her tile, night events never hit her.', 'never'),
          ],
        }),
        pearlTrekker(2, 'Wanderer II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'pearl-trekker-t1',
          text: `While Pearl is alone on her tile, night events never hit her. ${wandererMove}`,
          changed: [wandererMove],
        }),
        pearlTrekker(3, 'Wanderer III', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'pearl-trekker-t2',
          text: `While Pearl is alone on her tile, night events never hit her. ${wandererMove} That move doesn’t use her action (once a phase).`,
          changed: ['That move doesn’t use her action (once a phase).'],
        }),
      ]),
      tree('pearl-scavenger', 'scavenger', [
        pearlScavenger(1, 'Pirate', {
          step: 'new',
          kind: 'passive',
          text: `On a tile with a River node, Item finds are likelier when Pearl scavenges (+${at(B.pirate.points, 1)} points).`,
          levels: [2, 3].map((l) =>
            lv(
              `On a tile with a River node, Item finds are likelier when Pearl scavenges (+${at(B.pirate.points, l)} points).`,
              `+${at(B.pirate.points, l)} points`,
            ),
          ),
        }),
        pearlScavenger(2, 'Pirate II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'pearl-scavenger-t1',
          text: pirateAny,
          changed: ['On a tile with any node'],
        }),
        pearlScavenger(3, 'Pirate III', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'pearl-scavenger-t2',
          text: `${pirateAny} Items Pearl finds by scavenging are always Quality ${at(B.pirateIII.quality, 1)}.`,
          changed: [
            `Items Pearl finds by scavenging are always Quality ${at(B.pirateIII.quality, 1)}.`,
          ],
          levels: [
            lv(
              `${pirateAny} Items Pearl finds by scavenging are always Quality ${at(B.pirateIII.quality, 2)}.`,
              `Quality ${at(B.pirateIII.quality, 2)}`,
            ),
          ],
        }),
      ]),
      tree('pearl-entertainer', 'entertainer', [
        pearlEntertainer(1, 'Pharaoh', {
          step: 'new',
          kind: 'passive',
          text: `+${B.pharaoh.luck} Luck while at least ${at(B.pharaoh.others, 1)} other hikers are on Pearl’s tile.`,
          levels: [
            ...[2, 3].map((l) =>
              lv(
                `+${B.pharaoh.luck} Luck while at least ${at(B.pharaoh.others, l)} other hiker${at(B.pharaoh.others, l) === 1 ? ' is' : 's are'} on Pearl’s tile.`,
                `at least ${at(B.pharaoh.others, l)}`,
              ),
            ),
            lv(`+${B.pharaoh.luck} Luck, always.`, 'always'),
          ],
        }),
        pearlEntertainer(2, 'Pharaoh II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'pearl-entertainer-t1',
          text: `+${B.pharaoh.luck} Luck, always, and ${B.pharaoh.cards} more card when Pearl scavenges.`,
          changed: [`and ${B.pharaoh.cards} more card when Pearl scavenges`],
        }),
        pearlEntertainer(3, 'Pharaoh III', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'pearl-entertainer-t2',
          text: `+${B.pharaoh.luck} Luck, always, and ${B.pharaoh.cards} more card when Pearl scavenges. Every hiker on her tile gets +${B.pharaoh.luck} Luck too.`,
          changed: [`Every hiker on her tile gets +${B.pharaoh.luck} Luck too.`],
          levels: [
            lv(
              `+${B.pharaoh.luck} Luck, always, and ${B.pharaoh.cards} more card when Pearl scavenges. Every hiker on her tile gets +${B.pharaoh.luck} Luck too, and Pearl gets +${B.pharaoh.luckII}.`,
              `Pearl gets +${B.pharaoh.luckII}`,
            ),
          ],
        }),
      ]),
    ],
  },
  {
    hikerId: 'scarlet',
    moraleType: 'extrovert',
    trees: [
      tree('scarlet-entertainer', 'entertainer', [
        scarletEntertainer(1, 'Fiery', {
          step: 'new',
          kind: 'passive',
          text: `When Scarlet sits by the fire, a ${pct(at(B.fiery.chance, 1))} chance that everyone sitting there gets +${at(B.fiery.morale, 1)} more Morale.`,
          levels: [
            ...[2].map((l) =>
              lv(
                `When Scarlet sits by the fire, a ${pct(at(B.fiery.chance, l))} chance that everyone sitting there gets +${at(B.fiery.morale, l)} more Morale.`,
                pct(at(B.fiery.chance, l)),
              ),
            ),
            lv(
              `When Scarlet sits by the fire, everyone sitting there gets +${at(B.fiery.morale, 3)} more Morale.`,
              'everyone sitting there gets',
            ),
            lv(
              `When Scarlet sits by the fire, everyone sitting there gets +${at(B.fiery.morale, 4)} more Morale.`,
              `+${at(B.fiery.morale, 4)}`,
            ),
          ],
        }),
        scarletEntertainer(2, 'Fireside', {
          step: 'new',
          kind: 'passive',
          text: 'Scarlet also counts as sitting by the fire on each tile next to her, so a hiker sitting alone there gets the Morale.',
          levels: [
            lv(
              'Scarlet also counts as sitting by the fire on each tile next to her. When she gains Morale by the fire, every hiker on her tile gains it too.',
              'every hiker on her tile gains it too',
            ),
          ],
        }),
        scarletEntertainer(3, 'Fire Keeper', {
          step: 'new',
          kind: 'passive',
          text: 'Sitting by the fire doesn’t use Scarlet’s action.',
        }),
      ]),
      tree('scarlet-hardy', 'hardy', [
        scarletHardy(1, 'Beggar', {
          step: 'new',
          kind: 'passive',
          text: `When another hiker on Scarlet’s tile eats, a ${pct(at(B.beggar.chance, 1))} chance she gains +${at(B.beggar.gain, 1)} Appetite.`,
          levels: [
            lv(
              `When another hiker on Scarlet’s tile eats, a ${pct(at(B.beggar.chance, 2))} chance she gains +${at(B.beggar.gain, 2)} Appetite.`,
              pct(at(B.beggar.chance, 2)),
            ),
            lv(
              `When another hiker on Scarlet’s tile eats, she gains +${at(B.beggar.gain, 3)} Appetite.`,
              'she gains',
            ),
            lv(
              `When another hiker on Scarlet’s tile eats, she gains +${at(B.beggar.gain, 4)} Appetite.`,
              `+${at(B.beggar.gain, 4)}`,
            ),
          ],
        }),
        scarletHardy(2, 'Beggar II', {
          step: 'upgrade',
          kind: 'toggle',
          upgrades: 'scarlet-hardy-t1',
          on: begTop,
          off: begEnergy,
          changed: [`+${at(B.beggar.gain, 4)} Energy`],
        }),
        scarletHardy(3, 'Beggar III', {
          step: 'upgrade',
          kind: 'toggle',
          upgrades: 'scarlet-hardy-t2',
          on: `${begTop} ${begShare}`,
          off: `${begEnergy} ${begShare}`,
          changed: [begShare],
        }),
      ]),
      tree('scarlet-follower', 'follower', [
        scarletFollower(1, 'Red Pack', {
          step: 'new',
          kind: 'passive',
          text: `Being brought along by Cody’s or Duke’s Move All costs ${B.redPack.discount} less Appetite for Scarlet.`,
          levels: [
            lv(
              `Being brought along by Cody’s or Duke’s Move All costs ${B.redPack.discount} less Appetite for Scarlet, and the mover gains 1 Morale.`,
              'the mover gains 1 Morale',
            ),
            lv(
              `Being brought along by Cody’s or Duke’s Move All costs ${B.redPack.discount} less Appetite for Scarlet, the mover gains 1 Morale and is Sated for a phase.`,
              'Sated for a phase',
            ),
          ],
        }),
        scarletFollower(2, 'Red Pack II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'scarlet-follower-t1',
          text: `${redTop} It doesn’t use her action.`,
          changed: ['It doesn’t use her action.'],
          levels: [
            lv(
              `${redTop} It doesn’t use her action, and she’s Energized for a phase.`,
              'Energized for a phase',
            ),
            lv(
              `${redTop} It doesn’t use her action, and she’s Refreshed for a phase.`,
              'Refreshed for a phase',
            ),
            lv(
              `${redTop} It doesn’t use her action, and she’s Refreshed for a phase and Motivated for a day.`,
              'Motivated for a day',
            ),
          ],
        }),
        scarletFollower(3, 'Red Pack III', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'scarlet-follower-t2',
          text: `Being brought along by anyone’s Move All costs ${B.redPack.discount} less Appetite for Scarlet, the mover gains 1 Morale and is Sated for a phase. It doesn’t use her action, and she’s Refreshed for a phase and Motivated for a day.`,
          changed: ['anyone’s Move All'],
        }),
      ]),
    ],
  },
  {
    hikerId: 'duke',
    moraleType: 'ambivert',
    trees: [
      tree('duke-naturalist', 'naturalist', [
        dukeNaturalist(1, 'Delicate', {
          step: 'new',
          kind: 'passive',
          text: delicateText(1),
          levels: [2, 3].map((l) => lv(delicateText(l), pct(at(B.delicate.keep, l)))),
        }),
        dukeNaturalist(2, 'Delicate II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'duke-naturalist-t1',
          text: delicateUp(1),
          changed: [`goes up by ${at(B.delicateII.rise, 1)} instead of dropping`],
          levels: [2, 3].map((l) => lv(delicateUp(l), `goes up by ${at(B.delicateII.rise, l)}`)),
        }),
        dukeNaturalist(3, 'Delicate III', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'duke-naturalist-t2',
          text: `${delicateUp(3)} ${delicateLuck(1)}`,
          changed: [delicateLuck(1)],
          levels: [
            lv(`${delicateUp(3)} ${delicateLuck(2)}`, `above ${pct(at(B.delicateIII.above, 2))}`),
            lv(`${delicateUp(3)} ${delicateLuck(3)}`, `+${at(B.delicateIII.luck, 3)} Luck`),
          ],
        }),
      ]),
      tree('duke-scout', 'scout', [
        dukeScout(1, 'Nose for Trouble', {
          step: 'new',
          kind: 'passive',
          text: noseText('next to Duke', 1),
          levels: [2, 3, 4].map((l) =>
            lv(noseText('next to Duke', l), pct(at(B.noseForTrouble.chance, l))),
          ),
        }),
        dukeScout(2, 'Nose for Trouble II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'duke-scout-t1',
          text: noseText(noseReach(1), 4),
          changed: [noseReach(1)],
          levels: [lv(noseText(noseReach(2), 4), `${at(B.noseForTroubleII.reach, 2)} tiles`)],
        }),
        dukeScout(3, 'Nose for Trouble III', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'duke-scout-t2',
          text: `${noseText(noseReach(2), 4)} ${noseMove(1)}`,
          changed: [noseMove(1)],
          levels: [2, 3].map((l) => lv(`${noseText(noseReach(2), 4)} ${noseMove(l)}`, NOSE_WHO[l])),
        }),
      ]),
      tree('duke-packer', 'packer', [
        dukePacker(1, 'Middle Red', {
          step: 'new',
          kind: 'passive',
          text: redSlots(at(B.middleRed.slots, 1), 1),
          levels: [
            lv(redSlots(at(B.middleRed.slots, 2), 1), `+${at(B.middleRed.slots, 2)} item slots`),
            lv(redSlots(at(B.middleRed.slots, 3), 2), 'on Duke’s tile or one next to it'),
            lv(redSlots(at(B.middleRed.slots, 4), 3), 'any hiker'),
          ],
        }),
        dukePacker(2, 'Middle Red II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'duke-packer-t1',
          text: `${redTopI} ${redRoom(at(B.middleRedII.resources, 1), 1)}`,
          changed: [redRoom(at(B.middleRedII.resources, 1), 1)],
          levels: [
            lv(
              `${redTopI} ${redRoom(at(B.middleRedII.resources, 2), 1)}`,
              `Room for ${at(B.middleRedII.resources, 2)} more`,
            ),
            lv(
              `${redTopI} ${redRoom(at(B.middleRedII.resources, 3), 2)}`,
              'Cody or Scarlet is on Duke’s tile or one next to it',
            ),
            lv(
              `${redTopI} ${redRoom(at(B.middleRedII.resources, 4), 3)}`,
              'Room for 5 more resources while any hiker',
            ),
          ],
        }),
        dukePacker(3, 'Middle Red III', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'duke-packer-t2',
          text: `${redTopII} ${redScavenge(1)}`,
          changed: [redScavenge(1)],
          levels: [
            lv(
              `${redTopII} ${redScavenge(2)}`,
              `he sees ${at(B.middleRedIII.cards, 2)} more cards`,
            ),
            lv(`${redTopII} ${redScavenge(3)}`, 'it costs him no Energy'),
            lv(`${redTopII} ${redScavenge(4)}`, 'When Duke scavenges with any hiker'),
          ],
        }),
      ]),
    ],
  },
  {
    hikerId: 'brutus',
    moraleType: 'homebody',
    trees: [
      tree('brutus-crafter', 'crafter', [
        brutusCrafter(1, 'Chaotic Crafter', {
          step: 'new',
          kind: 'passive',
          text: chaosText(at(B.chaoticCrafter.quality, 1), B.chaoticCrafter.chance),
          levels: [
            lv(
              chaosText(at(B.chaoticCrafter.quality, 2), B.chaoticCrafter.chance),
              `${at(B.chaoticCrafter.quality, 2)} Quality lower`,
            ),
            lv(chaosText(0, B.chaoticCrafter.chance), 'lose no Quality'),
          ],
        }),
        brutusCrafter(2, 'Chaotic Crafter II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'brutus-crafter-t1',
          text: chaosText(0, at(B.chaoticCrafterII.chance, 1)),
          changed: [pct(at(B.chaoticCrafterII.chance, 1))],
          levels: [2, 3, 4].map((l) =>
            lv(
              chaosText(0, at(B.chaoticCrafterII.chance, l)),
              pct(at(B.chaoticCrafterII.chance, l)),
            ),
          ),
        }),
        brutusCrafter(3, 'Chaotic Crafter III', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'brutus-crafter-t2',
          text: `${chaosTopII} ${chaosBonus(1)}`,
          changed: [chaosBonus(1)],
          levels: [
            lv(`${chaosTopII} ${chaosBonus(2)}`, `+${at(B.chaoticCrafterIII.tiers, 2)} tier`),
            lv(`${chaosTopII} ${chaosBonus(3)}`, `+${at(B.chaoticCrafterIII.quality, 3)} Quality`),
            lv(`${chaosTopII} ${chaosBonus(4)}`, `+${at(B.chaoticCrafterIII.tiers, 4)} tiers`),
          ],
        }),
      ]),
      tree('brutus-scavenger', 'scavenger', [
        brutusScavenger(1, 'Lost', {
          step: 'new',
          kind: 'passive',
          text: lostText(1),
          levels: [2, 3, 4].map((l) => lv(lostText(l), pct(at(B.lost.chance, l)))),
        }),
        brutusScavenger(2, 'Lost II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'brutus-scavenger-t1',
          text: `${lostText(4)} ${lostCards(1)}`,
          changed: [lostCards(1)],
          levels: [lv(`${lostText(4)} ${lostCards(2)}`, `${at(B.lostII.cards, 2)} more cards`)],
        }),
        brutusScavenger(3, 'Lost III', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'brutus-scavenger-t2',
          text: lostBecomes(1),
          changed: [`and then becomes ${LOST_CARD[1]}`],
          levels: [2, 3, 4].map((l) => lv(lostBecomes(l), LOST_CARD[l]!.replace(/^a /, ''))),
        }),
      ]),
      tree('brutus-jack', 'jack', [
        brutusJack(1, 'Confused', {
          step: 'new',
          kind: 'passive',
          text: confusedText('day', at(B.confused.chance, 1), 1),
          levels: [2, 3, 4].map((l) =>
            lv(confusedText('day', at(B.confused.chance, l), 1), pct(at(B.confused.chance, l))),
          ),
        }),
        brutusJack(2, 'Confused II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'brutus-jack-t1',
          text: confusedText('phase', at(B.confused.chance, 4), at(B.confusedII.amount, 1)),
          changed: ['each phase'],
          levels: [
            lv(
              confusedText('phase', at(B.confused.chance, 4), at(B.confusedII.amount, 2)),
              `gains ${at(B.confusedII.amount, 2)}`,
            ),
          ],
        }),
        brutusJack(3, 'Confused III', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'brutus-jack-t2',
          text: confusedText(
            'phase',
            at(B.confused.chance, 4),
            at(B.confusedII.amount, 2),
            CONFUSED_SHARE[1],
          ),
          changed: ['and a random hiker on his tile gets the same'],
          levels: [
            lv(
              confusedText(
                'phase',
                at(B.confused.chance, 4),
                at(B.confusedII.amount, 2),
                CONFUSED_SHARE[2],
              ),
              'every hiker on his tile',
            ),
            lv(
              confusedText(
                'phase',
                at(B.confused.chance, 4),
                at(B.confusedII.amount, 2),
                CONFUSED_SHARE[3],
              ),
              'or the tiles next to it',
            ),
          ],
        }),
      ]),
    ],
  },

  // ── Phase 12g (44-phase-12g.md, section 13): Wyatt's five new hikers ──
  {
    hikerId: 'hershal',
    moraleType: 'homebody',
    trees: [
      tree('hershal-watcher', 'support', [
        hershalWatcher(1, 'Guard Dog', {
          step: 'new',
          kind: 'usable',
          uses: 'At night',
          text: guardText(GD.appetite, at(GD.shield, 1)),
          levels: [2, 3, 4].map((l) =>
            lv(guardText(GD.appetite, at(GD.shield, l)), pct(at(GD.shield, l))),
          ),
        }),
        hershalWatcher(2, 'Guard Dog II', {
          step: 'upgrade',
          kind: 'usable',
          uses: 'At night',
          upgrades: 'hershal-watcher-t1',
          text: guardText(at(B.guardDogII.appetite, 1), GD_TOP),
          changed: [`${at(B.guardDogII.appetite, 1)} Appetite`],
          levels: [
            lv(
              guardText(at(B.guardDogII.appetite, 2), GD_TOP),
              `${at(B.guardDogII.appetite, 2)} Appetite`,
            ),
            lv(guardText(null, GD_TOP), 'Always on, for nothing'),
          ],
        }),
        hershalWatcher(3, 'Guard Dog III', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'hershal-watcher-t2',
          text: guardIII(1),
          changed: [`${at(B.guardDogIII.tiles, 1)} tile next to it`],
          levels: [
            lv(guardIII(2), `${at(B.guardDogIII.tiles, 2)} tiles`),
            lv(guardIII(3), 'every hiker in the party'),
          ],
        }),
      ]),
      tree('hershal-support', 'academic', [
        hershalSupport(1, 'Wise', {
          step: 'new',
          kind: 'passive',
          text: wiseText(1),
          levels: [
            lv(wiseText(2), `${at(B.wise.xp, 2)} more`),
            lv(wiseText(3), `${at(B.wise.xp, 3)} more`),
            lv(wiseText(4), 'doubled'),
          ],
        }),
        hershalSupport(2, 'Wise II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'hershal-support-t1',
          text: wiseII('a hiker on Hershal’s tile'),
          changed: ['a hiker on Hershal’s tile'],
          levels: [lv(wiseII('any hiker'), 'any hiker')],
        }),
        hershalSupport(3, 'Wise III', {
          step: 'new',
          kind: 'passive',
          text: wiseIII(1),
          levels: [lv(wiseIII(2), `${at(B.wiseIII.points, 2)} more`)],
        }),
      ]),
      tree('hershal-entertainer', 'entertainer', [
        hershalEntertainer(1, 'Peacekeeper', {
          step: 'new',
          kind: 'passive',
          text: peaceText(1),
          levels: [2, 3].map((l) => lv(peaceText(l), pct(at(B.peacekeeper.chance, l)))),
        }),
        hershalEntertainer(2, 'Peacekeeper II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'hershal-entertainer-t1',
          text: PEACE_II[1]!,
          changed: [`${at(B.peacekeeperII.atLeast, 1)} or more`],
          levels: [
            lv(PEACE_II[2]!, `${at(B.peacekeeperII.atLeast, 2)} or more`),
            lv(PEACE_II[3]!, 'never'),
            lv(PEACE_II[4]!, 'Hikers'),
          ],
        }),
        hershalEntertainer(3, 'Uplifting', {
          step: 'new',
          kind: 'passive',
          text: upliftText(1),
          levels: [lv(upliftText(2), pct(at(B.uplifting.chance, 2)))],
        }),
      ]),
    ],
  },
  {
    hikerId: 'sinjon',
    moraleType: 'energetic',
    trees: [
      tree('sinjon-hardy', 'hardy', [
        sinjonHardy(1, 'Fluff Armor', {
          step: 'new',
          kind: 'toggle',
          uses: 'Once a biome',
          on: FLUFF[1]!,
          off: 'Nothing.',
          levels: [
            lvt(FLUFF[2]!, 'Nothing.', 'or the hiker after him in the order'),
            lvt(FLUFF[3]!, 'Nothing.', 'any hiker on his tile'),
            lvt(FLUFF[4]!, 'Nothing.', 'on or next to his tile'),
          ],
        }),
        sinjonHardy(2, 'Fluff Armor II', {
          step: 'upgrade',
          kind: 'toggle',
          upgrades: 'sinjon-hardy-t1',
          on: `${FLUFF[4]!} ${fluffII(1)}`,
          off: 'Nothing.',
          changed: [`${at(B.fluffArmorII.days, 1)} days`],
          levels: [
            lvt(`${FLUFF[4]!} ${fluffII(2)}`, 'Nothing.', `${at(B.fluffArmorII.days, 2)} days`),
          ],
        }),
        sinjonHardy(3, 'Fluff Armor III', {
          step: 'new',
          kind: 'passive',
          text: FLUFF_III[1]!,
          levels: [lv(FLUFF_III[2]!, 'Motivated')],
        }),
      ]),
      tree('sinjon-naturalist', 'naturalist', [
        sinjonNaturalist(1, 'Doghouse', {
          step: 'new',
          kind: 'passive',
          text: dogText(1),
          levels: [lv(dogText(2), `+${at(B.doghouse.luck, 2)} Luck`)],
        }),
        sinjonNaturalist(2, 'Doghouse II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'sinjon-naturalist-t1',
          text: DOG_II[1]!,
          changed: ['every hiker on his tile'],
          levels: [lv(DOG_II[2]!, 'Every hiker')],
        }),
        sinjonNaturalist(3, 'Doghouse III', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'sinjon-naturalist-t2',
          text: DOG_III,
          changed: ['Motivated'],
        }),
      ]),
      tree('sinjon-support', 'support', [
        sinjonSupport(1, 'Pillow', {
          step: 'new',
          kind: 'passive',
          text: pillowText(at(B.pillow.chance, 1), 1),
          levels: [2, 3, 4].map((l) =>
            lv(pillowText(at(B.pillow.chance, l), 1), pct(at(B.pillow.chance, l))),
          ),
        }),
        sinjonSupport(2, 'Pillow II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'sinjon-support-t1',
          text: pillowText(PILLOW_TOP, at(B.pillowII.energy, 1)),
          changed: [`${at(B.pillowII.energy, 1)} Energy`],
          levels: [
            lv(
              pillowText(PILLOW_TOP, at(B.pillowII.energy, 2)),
              `${at(B.pillowII.energy, 2)} Energy`,
            ),
          ],
        }),
        sinjonSupport(3, 'Pillow III', {
          step: 'new',
          kind: 'passive',
          text: PILLOW_III[1]!,
          levels: [lv(PILLOW_III[2]!, 'Motivated')],
        }),
      ]),
    ],
  },
  {
    hikerId: 'erin',
    moraleType: 'extrovert',
    trees: [
      tree(
        'erin-architect',
        'architect',
        crafts(erinArchitect, 'Erin', 'shelters', [
          'Artisan Architect',
          'Experienced Architect',
          'Master Architect',
        ]),
      ),
      tree('erin-crafter', 'crafter', artistPath(erinCrafter, 'Erin')),
      tree('erin-support', 'support', [
        erinSupport(1, 'Chatter', {
          step: 'new',
          kind: 'passive',
          text: CHATTER[1]!,
          levels: [
            {
              text: CHATTER[2]!,
              changed: [pct(at(B.chatter.shield, 2)), 'and the tiles next to it'],
            },
            {
              text: CHATTER[3]!,
              changed: [pct(at(B.chatter.shield, 3)), `up to ${at(B.chatter.reach, 3)} tiles away`],
            },
          ],
        }),
        erinSupport(2, 'Chatter II', {
          step: 'new',
          kind: 'passive',
          text: CHATTER_II[1]!,
          levels: [lv(CHATTER_II[2]!, `${B.chatterII.extra} more`)],
        }),
        erinSupport(3, 'Instructor', {
          step: 'new',
          kind: 'usable',
          uses: '1 per day',
          text: instructorText(1),
          levels: [2, 3].map((l) => lv(instructorText(l), `${at(B.instructor.morale, l)} Morale`)),
        }),
      ]),
    ],
  },
  {
    hikerId: 'anni',
    moraleType: 'wanderlust',
    trees: [
      // Wyatt: the same path as Gdog's, word for word.
      tree(
        'anni-chef',
        'chef',
        crafts(anniChef, 'Anni', 'food', ['Artisan Chef', 'Experienced Chef', 'Master Chef']),
      ),
      tree('anni-crafter', 'crafter', [
        anniCrafter(1, 'Wine Expert', {
          step: 'new',
          kind: 'passive',
          text: wineText(1),
          levels: [2, 3].map((l) => lv(wineText(l), pct(at(B.wineExpert.chance, l)))),
        }),
        anniCrafter(2, 'Wine Expert II', {
          step: 'upgrade',
          kind: 'toggle',
          upgrades: 'anni-crafter-t1',
          on: WINE_TOP,
          off: wineOff(1),
          changed: [wineOff(1)],
          levels: [2, 3].map((l) =>
            lvt(
              `${WINE_TOP}${wineFlips(l)}`,
              wineOff(l),
              `${at(B.wineExpertII.flips, l)} more flip${at(B.wineExpertII.flips, l) === 1 ? '' : 's'}`,
            ),
          ),
        }),
        anniCrafter(3, 'Wine Expert III', {
          step: 'new',
          kind: 'passive',
          text: WINE_III[1]!,
          levels: [
            lv(WINE_III[2]!, `+${at(B.wineExpertIII.tiers, 2)} tier`),
            lv(WINE_III[3]!, `+${at(B.wineExpertIII.quality, 3)} Quality`),
          ],
        }),
      ]),
      tree('anni-trekker', 'trekker', [
        anniTrekker(1, 'Traveller', {
          step: 'new',
          kind: 'usable',
          uses: '1 per phase',
          text: travelText(1),
          levels: [2, 3].map((l) => lv(travelText(l), `${at(B.traveller.energy, l)} Energy`)),
        }),
        anniTrekker(2, 'Traveller II', {
          step: 'new',
          kind: 'passive',
          text: 'Moving on with Traveller, the tile she passes through is revealed but nothing happens there. If she stays, it does.',
          changed: ['nothing happens there'],
        }),
        anniTrekker(3, 'Plane Ticket', {
          step: 'new',
          kind: 'usable',
          uses: 'Uses her action',
          text: planeText(1),
          levels: [lv(planeText(2), `${at(B.planeTicket.energy, 2)} Energy`)],
        }),
      ]),
    ],
  },
  {
    hikerId: 'catie',
    moraleType: 'foody',
    trees: [
      tree('catie-hardy', 'hardy', [
        catieHardy(1, 'Nugget Puker', {
          step: 'new',
          kind: 'passive',
          text: nuggetText(1),
          levels: [2, 3].map((l) => lv(nuggetText(l), `${at(B.nuggetPuker.bites, l)} bites`)),
        }),
        catieHardy(2, 'Nugget Puker II', {
          step: 'new',
          kind: 'passive',
          text: NUGGET_II[1]!,
          changed: [`${B.nuggetPukerII.morale} Morale`],
          levels: [lv(NUGGET_II[2]!, `${at(B.nuggetPukerII.energy, 2)} Energy`)],
        }),
        catieHardy(3, 'Nugget Puker III', {
          step: 'new',
          kind: 'passive',
          text: NUGGET_III[1]!,
          changed: ['give Puked Nuggets away'],
          levels: [lv(NUGGET_III[2]!, 'safe to eat')],
        }),
      ]),
      tree('catie-crafter', 'crafter', artistPath(catieCrafter, 'Catie')),
      tree('catie-entertainer', 'academic', [
        catieEntertainer(1, 'Language Teacher', {
          step: 'new',
          kind: 'passive',
          text: teacherText(1),
          levels: [2, 3].map((l) => lv(teacherText(l), `${at(B.languageTeacher.xp, l)}`)),
        }),
        catieEntertainer(2, 'Language Teacher II', {
          step: 'new',
          kind: 'passive',
          text: teacherII(1),
          levels: [2, 3].map((l) =>
            lv(teacherII(l), `${at(B.languageTeacherII.phases, l)} phases`),
          ),
        }),
        catieEntertainer(3, 'Family Gathering', {
          step: 'new',
          kind: 'passive',
          text: 'When every active hiker sits by the fire on the same tile, they’re all Motivated for a phase.',
        }),
      ]),
    ],
  },
];

export const TREES_BY_HIKER: ReadonlyMap<string, HikerTrees> = new Map(
  HIKER_TREES.map((h) => [h.hikerId, h]),
);

/** Every step, with its tree and hiker, by step id. */
export const STEPS: ReadonlyMap<string, { step: TrailStep; tree: Tree; hiker: HikerTrees }> =
  new Map(
    HIKER_TREES.flatMap((hiker) =>
      hiker.trees.flatMap((tree) =>
        tree.steps.map((s) => [s.id, { step: s, tree, hiker }] as const),
      ),
    ),
  );

/** The hikers who have trees (every other hiker is locked for now; Duke stays locked). */
export const DESIGNED_HIKERS: readonly string[] = HIKER_TREES.map((h) => h.hikerId);
