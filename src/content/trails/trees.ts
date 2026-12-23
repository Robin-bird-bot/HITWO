/**
 * Skill Trails (38-hiker-trees.md, Phase 12c; 09-hikers.md before it): the
 * designed hikers' trees. Each hiker has 2 or 3 Paths, one per class; each
 * Path has 3 or 4 steps (48-hikers-games-and-gallery.md, section 2). A step adds a new trait or upgrades one the hiker has: the upgrade
 * adds to it, and the earlier step keeps its level (rule 3), so an upgrade's
 * effect reads the earlier step's level.
 *
 * Step ids are the data's (`finn-leader-t1`), and each step is also a trait
 * with that id (src/content/trails/effects.ts holds what they do). Text is
 * player-facing, with the [bracketed] numbers read from BALANCE.trails.
 * `changed` names the parts of an upgrade's text that changed from the tier
 * before (shown in yellow).
 */
import {
  at,
  B,
  crafts,
  fromLevel,
  lv,
  lvt,
  pct,
  ROMAN,
  step,
  tree,
  type HikerTrees,
  type LevelOf,
  type TrailStep,
  type Tree,
} from './treeKit';
import { NOSE_FOR_TROUBLE } from './noseForTrouble';
import { TREES_DEC5_A } from './treesDec5a';
import { TREES_DEC5_B } from './treesDec5b';
import { TREES_DEC5_C } from './treesDec5c';
import { TREES_DEC6 } from './treesDec6';
import { TREES_DEC7 } from './treesDec7';
import { TREES_DEC9 } from './treesDec9';
import { TREES_DEC21 } from './treesDec21';
import { TREES_DEC22 } from './treesDec22';

export * from './treeKit';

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
const winkArchitect = step('wink-architect');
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

/**
 * The steps whose learned level an upgrade's words read (58-hikers-unlocks-and-crafters.md,
 * section 11): an upgrade says what the hiker has, not the step below at its top level.
 */
const LEASH = 'finn-leader-t1';
const LEASH_II = 'finn-leader-t2';
const WHATCHA = 'finn-follower-t1';
const GARBAGE = 'ellie-chef-t1';
const GARBAGE_II = 'ellie-chef-t2';
const FURRAGER = 'ellie-scavenger-t1';
const SINGER = 'ellie-entertainer-t1';
const MBA = 'mom-merchant-t1';
const MBA_II = 'mom-merchant-t2';
const PLAN = 'mom-packer-t1';
const PLAN_II = 'mom-packer-t2';
const EFFICIENT = 'gdog-crafter-t1';
const EFFICIENT_II = 'gdog-crafter-t2';
const LEAD = 'wink-leader-t1';
const RAIN = 'wyatt-naturalist-t1';
const RAIN_II = 'wyatt-naturalist-t2';
const RULE_CHANGER = 'wyatt-daredevil-t1';
const ALPHA = 'cody-leader-t1';
const ALPHA_II = 'cody-leader-t2';
const WATER = 'cody-naturalist-t1';
const TANK = 'sherman-leader-t1';
const TRESPASS = 'sherman-trekker-t1';
const TRESPASS_II = 'sherman-trekker-t2';
const NAPPER = 'sherman-hardy-t1';
const NAPPER_II = 'sherman-hardy-t2';
const WANDERER = 'pearl-trekker-t1';
const PIRATE = 'pearl-scavenger-t1';
const PHARAOH = 'pearl-entertainer-t1';
const BEGGAR = 'scarlet-hardy-t1';
const RED_PACK = 'scarlet-follower-t1';
const RED_PACK_II = 'scarlet-follower-t2';
const DELICATE = 'duke-naturalist-t1';
const DELICATE_II = 'duke-naturalist-t2';
const MIDDLE_RED = 'duke-packer-t1';
const MIDDLE_RED_II = 'duke-packer-t2';
const CHAOS = 'brutus-crafter-t1';
const CHAOS_II = 'brutus-crafter-t2';
const LOST = 'brutus-scavenger-t1';
const LOST_II = 'brutus-scavenger-t2';
const CONFUSED = 'brutus-jack-t1';
const CONFUSED_II = 'brutus-jack-t2';
const FLUFF_ID = 'sinjon-hardy-t1';
const WINE = 'anni-crafter-t1';

const LP = B.leashPuller;
const copyBase =
  'Finn gets 1 more of the resource he keeps for each hiker who scavenged his tile earlier this phase.';

const leashOn = (level: number) =>
  level >= 3
    ? `Finn’s Move All costs him a coin flip, ${LP.flipHigh} or ${LP.flipLow} Energy, instead of any Appetite.`
    : `Finn’s Move All costs him ${at(LP.energy, level)} Energy instead of any Appetite.`;
const leashOff = (chance: number) =>
  `Each hiker Finn brings along has a ${pct(chance)} chance to cost no extra Appetite and not use their action.`;

const EC = B.efficientCrafter;
const GB = B.garbage;
const SG = B.singer;
const RL = B.rainLover;

/** Whatcha Up To? at a level: from Level 2, a chance the mover is Sated. */
const whatchaText = (l: number) =>
  at(B.whatchaUpTo.sated, l)
    ? `Bringing Finn along costs the mover no extra Appetite for him, and a ${pct(at(B.whatchaUpTo.sated, l))} chance the mover becomes Sated for ${B.whatchaUpTo.phases} phases.`
    : 'Bringing Finn along costs the mover no extra Appetite for him.';
/** Ellie's Garbage recipe at Garbage Connoisseur's level, as its upgrades say it. */
const garbageRecipe = (l: number) => {
  const q = at(GB.quality, l);
  const how =
    q < 0 ? `is ${-q} Quality lower` : q > 0 ? `is ${q} Quality higher` : 'loses no Quality';
  return `Ellie’s Garbage recipe: food made with Metal, Stone or Flint ${how}.`;
};
const foodFlips = (n: number) => `Crafting food gets ${n} more flip${n === 1 ? '' : 's'}.`;
const furText = (l: number) =>
  `Fur is ×${at(B.furrager.weight, l)} as likely when Ellie scavenges.`;
const singerText = (l: number) =>
  at(SG.energy, l)
    ? `For ${at(SG.energy, l)} Energy, every hiker on Ellie’s tile gains ${at(SG.morale, l)} Morale.`
    : `Every hiker on Ellie’s tile gains ${at(SG.morale, l)} Morale, for no Energy.`;
/** Efficient Crafter's free crafting at its level, as its upgrades start. */
const efficientFree = (l: number) =>
  at(EC.free, l) >= 1
    ? 'Crafting never costs Gdog Energy'
    : `Crafting has a ${pct(at(EC.free, l))} chance to cost Gdog no Energy`;
const efficientFlips = (n: number) => `gets ${n} more flip${n === 1 ? '' : 's'}`;
const leadText = (l: number) =>
  `Wink’s Move All costs ${at(B.leadTheWay.discount, l)} less Appetite in total`;
const rainText = (l: number) => {
  const cards = at(RL.cards, l);
  return `In any weather but Clear: +${at(RL.luck, l)} Luck and ${cards} more card${cards === 1 ? '' : 's'} when scavenging.`;
};
/** Rain Lover II's XP at its level: Wyatt's, then from Level 3 the whole party's. */
const rainXp = (l: number) =>
  `In weather, all XP ${l >= 3 ? 'the whole party' : 'Wyatt'} earns is ×${1 + at(RL.xpPercent, l) / 100}.`;

const RC = B.ruleChanger;
const MM = B.minigameMaster;
const SWITCH = 'Switch a revealed minigame challenge next to Wyatt';
const masterOn = (energy: number, uses: string) =>
  `The next minigame challenge Wyatt lands on is passed without playing, for ${energy} Energy from Wyatt. Then this turns off. ${uses} per section.`;

// ── Wyatt: Game Sight (58-hikers-unlocks-and-crafters.md, section 7) ──
const GS = B.gameSight;
/** How far Game Sight reaches with Game Sight II at this level (0: not learned). */
const sightReach = (two: number) => GS.reach[Math.min(Math.max(two, 0), GS.reach.length - 1)] ?? 1;
const sightWhere = (reach: number) =>
  reach > 1 ? `up to ${reach} tiles from Wyatt` : 'next to Wyatt';
const sight = (chance: number, reach: number) =>
  chance >= 1
    ? `Each phase, every minigame challenge ${sightWhere(reach)} is revealed.`
    : `Each phase, a ${pct(chance)} chance each minigame challenge ${sightWhere(reach)} is revealed.`;
/** Game Sight II at a level: Game Sight's chance at the level Wyatt has it. */
const sightII = (l: number) =>
  fromLevel('wyatt-scout-t1', (one) => sight(at(GS.chance, one), sightReach(l)));
/** Game Sight III at a level: Game Sight II's reach at the level Wyatt has it. */
const sightIII = (l: number) =>
  fromLevel('wyatt-scout-t2', (two) => sight(at(GS.chanceIII, l), sightReach(two)));
/** Rule Changer at a level: a random switch, then pick 1 of 2, then 1 of 4. */
const switchText = (l: number) =>
  at(RC.picks, l) > 1
    ? `${SWITCH}: pick 1 of ${at(RC.picks, l)} of the same tier.`
    : `${SWITCH} for a random one of the same tier.`;

// ── Mom, Duke and Brutus (42-phase-12e.md, section 20) ──

const dogMomText = (l: number) =>
  `When a Dog scavenges on Mom’s tile, a ${pct(at(B.dogMom.chance, l))} chance she gains a random resource from one of the tile’s nodes.`;
const agilityText = (l: number) =>
  at(B.agilityClass.energy, l)
    ? `For ${at(B.agilityClass.energy, l)} Energy, a Dog on Mom’s tile gets another action this phase.`
    : 'A Dog on Mom’s tile gets another action this phase. No Energy.';
const agilityLuck = (l: number) =>
  `Mom has +${at(B.agilityClassII.luck, l)} Luck while a Dog is on her tile.`;
const MBA_TEXT = [
  '',
  'Caps are more likely when Mom scavenges.',
  'Caps are even more likely when Mom scavenges.',
  'Caps are even more likely when Mom scavenges, and her Caps cards lean toward more Caps.',
];
const mbaText = (l: number) => MBA_TEXT[Math.min(l, MBA_TEXT.length - 1)]!;
const mbaMore = (l: number) => `Caps cards she finds give ${at(B.mbaII.capsBonus, l)} more Caps.`;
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
/** Delicate II at its level, with Delicate's chance at Delicate's level. */
const delicateUp = (l: number, keep: number) =>
  `When Duke scavenges, a ${pct(at(B.delicate.keep, keep))} chance Abundance goes up by ${at(B.delicateII.rise, l)} instead of dropping.`;
const delicateLuck = (l: number) =>
  `While Abundance is above ${pct(at(B.delicateIII.above, l))}, Duke has +${at(B.delicateIII.luck, l)} Luck.`;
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
/** Which of RED_WHEN a Middle Red step reaches at its level (its levels 1 and 2 share one). */
const redWhen = (l: number) => [1, 1, 2, 3][Math.min(l, 4) - 1]!;
const redSlotsAt = (l: number) => redSlots(at(B.middleRed.slots, l), redWhen(l));
const redRoomAt = (l: number) => redRoom(at(B.middleRedII.resources, l), redWhen(l));
/** Middle Red III at a level, after Middle Red and II at the levels the hiker has. */
const redIII = (lvOf: LevelOf, l: number) =>
  `${redSlotsAt(lvOf(MIDDLE_RED))} ${redRoomAt(lvOf(MIDDLE_RED_II))} ${redScavenge(l)}`;
const redScavenge = (l: number) => {
  const n = at(B.middleRedIII.cards, l);
  const who = l >= 4 ? 'any hiker' : 'Cody or Scarlet';
  const free = l >= 3 ? ', and it costs him no Energy' : '';
  return `When Duke scavenges with ${who} on his tile, he sees ${n} more card${n === 1 ? '' : 's'}${free}.`;
};

const chaosText = (lower: number, chance: number) =>
  `${lower ? `Items Brutus crafts are ${lower} Quality lower, but each` : 'Items Brutus crafts lose no Quality, and each'} card in his crafting deal has a ${pct(chance)} chance to be a random item of another type.`;
/** Chaotic Crafter's Quality (its level) and Chaotic Crafter II's chance (its level). */
const chaosAt = (l: number, lII: number) =>
  chaosText(at(B.chaoticCrafter.quality, l), at(B.chaoticCrafterII.chance, lII));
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
const lostBecomes = (l: number, lvOf: LevelOf) =>
  `Each card in Brutus’s scavenge has a ${pct(at(B.lost.chance, lvOf(LOST)))} chance to come from a random node instead, and then becomes ${LOST_CARD[l]}. ${lostCards(lvOf(LOST_II))}`;
const confusedText = (when: string, chance: number, n: number, share = '') =>
  `At the start of each ${when}, a ${pct(chance)} chance Brutus gains ${n} Energy, Appetite or Morale${share}.`;
const CONFUSED_SHARE = [
  '',
  ', and a random hiker on his tile gets the same',
  ', and every hiker on his tile gets the same',
  ', and every hiker on his tile or the tiles next to it gets the same',
];
/** Confused III at a level, with Confused's chance and Confused II's amount at the hiker's levels. */
const confusedIII = (lvOf: LevelOf, l: number) =>
  confusedText(
    'phase',
    at(B.confused.chance, lvOf(CONFUSED)),
    at(B.confusedII.amount, lvOf(CONFUSED_II)),
    CONFUSED_SHARE[l],
  );

/**
 * The top levels upgrades build on (42-phase-12e.md, section 11): an upgrade's
 * words are the step it upgrades, written out at its top level, then what's new.
 */
/** Just Around the Next Corner (53-dec-7, section 19): each level adds a sentence. */
const JA = B.justAroundTheNextCorner;
const justAround = `+${JA.morale} Morale when Grandpa Wink moves onto a tile ${JA.steps} or fewer steps from the checkpoint.`;
const justAroundAll = `Every hiker who moves onto one gains +${JA.morale} Morale too.`;
const justAroundLuck = `+${JA.luck} Luck while he’s on one.`;
const alphaText = (l: number) =>
  `Cody’s Move All onto a tile with a challenge costs ${at(B.alphaDog.discount, l)} less Appetite. The saving shows after the move.`;
const alphaSkip = (l: number) =>
  `Each hiker he brings onto a challenge has a ${pct(at(B.alphaDogII.skip, l))} chance not to face it.`;
const alphaAlone = `Cody faces a challenge he leads onto alone, for ${B.alphaDogII.aloneEnergy} Energy. The others skip it.`;
/** Alpha Dog II, switched on, at its level: the skip chance, then (Level 4) facing it alone. */
const alphaIIOn = (l: number) => (l > B.alphaDogII.skip.length ? alphaAlone : alphaSkip(l));
const WATER_TEXT = [
  '',
  `+${B.waterDog.luck} Luck when scavenging a tile with a River node.`,
  `+${B.waterDog.luck} Luck and ${B.waterDog.cards} more card when scavenging a tile with a River node.`,
  `+${B.waterDog.luck} Luck and ${B.waterDog.cards} more card when scavenging a tile with a River node, and his scavenges there don’t lower Abundance.`,
];
const waterText = (l: number) => WATER_TEXT[Math.min(l, WATER_TEXT.length - 1)]!;
const waterMove = 'Moving onto a tile with a River node costs Cody no Appetite for himself.';
/** Tank Butt at its level, without the full stop, so Tank Butt II can go on from it. */
const tankClause = (l: number) => {
  const free = at(B.tankButt.free, l);
  const base = 'Sherman’s Move All can bring hikers who already acted';
  if (free >= 1) return `${base}, for free`;
  const each = `${base}, for ${B.tankButt.appetite} extra Appetite each`;
  return free > 0 ? `${each}, with a ${pct(free)} chance each that it’s free` : each;
};
const tankII = (l: number) =>
  `${tankClause(l)}, and bringing hikers who haven’t acted costs no extra Appetite.`;
const trespassText = (l: number) =>
  at(B.trespasser.appetite, l)
    ? `Moving alone, Sherman can cross to a tile next to him with no line, for ${at(B.trespasser.appetite, l)} extra Appetite.`
    : 'Moving alone, Sherman can cross to a tile next to him with no line, for no extra Appetite.';
const trespassSkip = (l: number) =>
  `Moving alone, he has a ${pct(at(B.trespasserII.skip, l))} chance not to set off the challenge where he lands.`;
const napText = (l: number) =>
  `Sherman can Sleep in the Morning, for +${at(B.dayNapper.energy, l)} Energy.`;
const napAfternoon = (l: number) =>
  at(B.dayNapper.afternoonExtra, l)
    ? `He can Sleep in the Afternoon too, for +${at(B.dayNapper.afternoonExtra, l)} more.`
    : 'He can Sleep in the Afternoon too, for the same Energy.';
const wandererText = (l: number) =>
  at(B.wanderer.shield, l) >= 100
    ? 'While Pearl is alone on her tile, night events never hit her.'
    : `While Pearl is alone on her tile, night events are ${at(B.wanderer.shield, l)}% less likely to hit her.`;
const wandererMove = `Leaving a tile she shares for a tile with nobody on it costs ${B.wanderer.discount} less Appetite.`;
const pirateAny = (l: number) =>
  `On a tile with any node, Item finds are likelier when Pearl scavenges (+${at(B.pirate.points, l)} points).`;
/** Pharaoh's Luck at its level, without the full stop, so its upgrades can go on from it. */
const pharaohClause = (l: number) => {
  const n = at(B.pharaoh.others, l);
  if (!n) return `+${B.pharaoh.luck} Luck, always`;
  return `+${B.pharaoh.luck} Luck while at least ${n} other hiker${n === 1 ? ' is' : 's are'} on Pearl’s tile`;
};
const pharaohCards = (l: number) =>
  `${pharaohClause(l)}, and ${B.pharaoh.cards} more card when Pearl scavenges.`;
/** Red Pack at its level: whose Move All, then the mover's Morale and Sated. */
const redPackText = (l: number, whose = 'Cody’s or Duke’s') => {
  const base = `Being brought along by ${whose} Move All costs ${B.redPack.discount} less Appetite for Scarlet`;
  if (l >= 3) return `${base}, the mover gains 1 Morale and is Sated for a phase.`;
  return l >= 2 ? `${base}, and the mover gains 1 Morale.` : `${base}.`;
};
const RED_PACK_II_TEXT = [
  '',
  'It doesn’t use her action.',
  'It doesn’t use her action, and she’s Energized for a phase.',
  'It doesn’t use her action, and she’s Refreshed for a phase.',
  'It doesn’t use her action, and she’s Refreshed for a phase and Motivated for a day.',
];
const redPackII = (l: number) => RED_PACK_II_TEXT[Math.min(l, RED_PACK_II_TEXT.length - 1)]!;
/** Beggar at its level, for Appetite (on) or Energy (Beggar II off). */
const begText = (l: number, stat: 'Appetite' | 'Energy') => {
  const chance = at(B.beggar.chance, l);
  const gain = `she gains +${at(B.beggar.gain, l)} ${stat}`;
  return chance < 1
    ? `When another hiker on Scarlet’s tile eats, a ${pct(chance)} chance ${gain}.`
    : `When another hiker on Scarlet’s tile eats, ${gain}.`;
};
const begShare = 'Whatever she gains by begging, Cody and Duke on her tile gain too.';

// ── Phase 12g: Hershal, Sinjon, Erin, Anni and Catie (44-phase-12g.md, section 13) ──
// The words are prototype/data.js's, with the numbers from BALANCE.trails.

const GD = B.guardDog;
const guardText = (appetite: number | null, share: number) =>
  appetite === null
    ? `Always on, for nothing: every hiker on Hershal’s tile is ${pct(share)} less likely to be hit by tonight’s night event.`
    : `For ${appetite} Appetite, every hiker on Hershal’s tile is ${pct(share)} less likely to be hit by tonight’s night event.`;
// Guard Dog II and III shield at Guard Dog's learned level (73, section 2).
const GUARD = 'hershal-watcher-t1';
const guardShield = (lvOf: LevelOf) => at(GD.shield, lvOf(GUARD));
const guardII = (appetite: number | null) => (lvOf: LevelOf) =>
  guardText(appetite, guardShield(lvOf));
const guardIII = (l: number) => (lvOf: LevelOf) =>
  l >= 3
    ? `Always on: every hiker in the party is ${pct(guardShield(lvOf))} less likely to be hit by a night event.`
    : `Always on: hikers on Hershal’s tile and ${at(B.guardDogIII.tiles, l)} tile${at(B.guardDogIII.tiles, l) === 1 ? '' : 's'} next to it are ${pct(guardShield(lvOf))} less likely to be hit by a night event.`;
/** Wise (77-new-hikers-citro-tub-and-sounds.md, section 5.1): Levels 1–3, no Level 4 since Dec 21. */
const wiseText = (l: number) => `Each time Hershal earns XP, he earns ${at(B.wise.xp, l)} more.`;
/**
 * Wise II gives what Wise gives at the level Hershal has it
 * (73-wise-and-the-night-reel.md, section 1), with no doubling (77, section 5.1).
 */
const WISE = 'hershal-support-t1';
const wiseII = (who: string) => (lvOf: LevelOf) => {
  const l = lvOf(WISE);
  const n = at(B.wise.xp, l);
  const raise = l < B.wise.xp.length ? ' Raising Wise raises this too.' : '';
  return `Each time ${who} earns XP, they earn ${n} more.${raise}`;
};
/** Wise III (77, section 5.1): Hershal's XP doubled, then a Dog's on his tile, then any hiker's there. */
const WISE_III_WHO: Readonly<Record<string, string>> = {
  hershal: 'Hershal',
  dogs: 'Hershal or a Dog on his tile',
  tile: 'Hershal or a hiker on his tile',
};
const wiseIIIWho = (l: number) => WISE_III_WHO[B.wiseIII.who[l - 1] ?? 'hershal'] ?? 'Hershal';
const wiseIII = (l: number) => `Each time ${wiseIIIWho(l)} earns XP, it’s doubled.`;
const peaceText = (l: number) =>
  `While Hershal has 10 Morale, each Morale loss of a Dog on his tile has a ${pct(at(B.peacekeeper.chance, l))} chance not to happen.`;
const PEACE_II = [
  '',
  `While Hershal has ${at(B.peacekeeperII.atLeast, 1)} or more Morale, Dogs on his tile don’t lose Morale.`,
  `While Hershal has ${at(B.peacekeeperII.atLeast, 2)} or more Morale, Dogs on his tile don’t lose Morale.`,
  'Dogs on Hershal’s tile never lose Morale.',
  'Hikers on Hershal’s tile never lose Morale.',
];
/**
 * Peacekeeper II at its level l, with Peacekeeper's chance at the level
 * Hershal has it (73, section 2). At a sure chance it reads as before.
 */
const PEACE = 'hershal-entertainer-t1';
const peaceChance = (lvOf: LevelOf) => at(B.peacekeeper.chance, lvOf(PEACE));
const peaceII = (l: number) => (lvOf: LevelOf) => {
  const chance = peaceChance(lvOf);
  if (chance >= 1) return PEACE_II[l]!;
  const loss = `each Morale loss of ${l >= 4 ? 'a hiker' : 'a Dog'} on his tile has a ${pct(chance)} chance not to happen`;
  return l <= 2
    ? `While Hershal has ${at(B.peacekeeperII.atLeast, l)} or more Morale, ${loss}.`
    : `Whatever Hershal’s Morale, ${loss}.`;
};
/** Peacekeeper II's highlight at levels 3 and 4, which reads its words' way. */
const peaceIIChanged = (sure: string, chance: string) => (lvOf: LevelOf) =>
  peaceChance(lvOf) >= 1 ? sure : chance;
const upliftText = (l: number) =>
  `While Hershal has 10 Morale, each hiker on his tile has a ${pct(at(B.uplifting.chance, l))} chance to gain 1 Morale at the start of each phase.`;

const FLUFF = [
  '',
  'The first challenge Sinjon fails takes nothing from him. Then it’s off until the next biome.',
  'The first challenge Sinjon fails takes nothing from him or the hiker after him in the order. Then it’s off until the next biome.',
  'The first challenge Sinjon fails takes nothing from any hiker on his tile. Then it’s off until the next biome.',
  'The first challenge Sinjon fails takes nothing from any hiker on or next to his tile. Then it’s off until the next biome.',
];
const fluffAt = (l: number) => FLUFF[Math.min(l, FLUFF.length - 1)]!;
const fluffII = (l: number) =>
  `Fluff Armor can come back on ${at(B.fluffArmorII.days, l)} days after it’s used, or at the next biome.`;
const FLUFF_III = [
  '',
  `When Fluff Armor is used, Sinjon gains ${B.fluffArmorIII.fur} Fur.`,
  `When Fluff Armor is used, Sinjon gains ${B.fluffArmorIII.fur} Fur and is Motivated for a phase.`,
];
const dogText = (l: number) =>
  `On a tile with a shelter, Sinjon has +${at(B.doghouse.luck, l)} Luck.`;
// Doghouse II and III: Doghouse's Luck, and Doghouse II's reach, at the levels Sinjon has them (73, section 2).
const DOGHOUSE = 'sinjon-naturalist-t1';
const DOGHOUSE_II = 'sinjon-naturalist-t2';
const dogII = (l: number) => (lvOf: LevelOf) => {
  const n = at(B.doghouse.luck, lvOf(DOGHOUSE));
  return l >= 2
    ? `Every hiker on a tile with a shelter has +${n} Luck.`
    : `On a tile with a shelter, Sinjon and every hiker on his tile have +${n} Luck.`;
};
const dogIII = (lvOf: LevelOf) =>
  `${dogII(lvOf(DOGHOUSE_II))(lvOf)} The first phase a shelter is put down on Sinjon’s tile, he’s Motivated.`;
const pillowText = (chance: number, energy: number) =>
  `Each hiker who sleeps on Sinjon’s tile has a ${pct(chance)} chance to gain ${energy} Energy.`;
/** Pillow II rolls at Pillow's chance at the level Sinjon has it (73, section 2). */
const pillowII = (energy: number) => (lvOf: LevelOf) =>
  pillowText(at(B.pillow.chance, lvOf('sinjon-support-t1')), energy);
const PILLOW_III = [
  '',
  'Pillow also makes them Energized for a phase.',
  'Pillow also makes them Energized and Motivated for a phase.',
];

const flipWords = (n: number) => `${n} more flip${n === 1 ? '' : 's'}`;
const artistText = (l: number) => `Crafting gets ${flipWords(at(B.artist.flips, l))}.`;
/** Artist II and III read Artist's flips and Artist II's Quality at the levels she has them (73, section 2). */
const artistII = (ids: readonly string[], who: string, l: number) => (lvOf: LevelOf) =>
  `Crafting gets ${flipWords(at(B.artist.flips, lvOf(ids[0]!)))}. Items ${who} crafts get +${at(B.artistII.quality, l)} Quality (at most 5).`;
const artistIII = (ids: readonly string[], who: string, l: number) => (lvOf: LevelOf) =>
  `Crafting gets ${flipWords(at(B.artist.flips, lvOf(ids[0]!)))}, and items ${who} crafts get +${at(B.artistII.quality, lvOf(ids[1]!))} Quality. Each card in her deal is a tier higher ${pct(at(B.artistIII.higher, l))} of the time.`;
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
    text: artistII([a.id], who, 1),
    changed: [`+${at(B.artistII.quality, 1)} Quality`],
    levels: [lv(artistII([a.id], who, 2), `+${at(B.artistII.quality, 2)} Quality`)],
  });
  const c = make(3, 'Artist III', {
    step: 'upgrade',
    kind: 'passive',
    upgrades: b.id,
    text: artistIII([a.id, b.id], who, 1),
    changed: [pct(at(B.artistIII.higher, 1))],
    levels: [lv(artistIII([a.id, b.id], who, 2), pct(at(B.artistIII.higher, 2)))],
  });
  return [a, b, c];
}
// ── Erin: Support (58-hikers-unlocks-and-crafters.md, section 9) ──
const RCY = B.recycler;
const more = (n: number) => (n === 1 ? 'one more' : `${n} more`);
const RECYCLE = `When Erin uses a tool, she gets ${RCY.resources === 1 ? 'a random resource' : `${RCY.resources} random resources`} back.`;
const LAST_USE = `A tool’s last use gives ${more(RCY.lastUse)}.`;
const recycler = (l: number) => (l >= 2 ? `${RECYCLE} ${LAST_USE}` : RECYCLE);
const RECIPE_ONLY = 'Recycler gives only resources from the tool’s Tier I recipe';
const ON_MORE = `and ${more(RCY.onMore)}`;
/** Recycler II, on and off: Recycler at the level Erin has it, then the switch. */
const recyclerOn = (l: number) =>
  fromLevel(
    'erin-support-t1',
    (one) => `${recycler(one)} ${RECIPE_ONLY}${l >= 2 ? `, ${ON_MORE}` : ''}.`,
  );
const recyclerOff = fromLevel(
  'erin-support-t1',
  (one) => `${recycler(one)} Recycler gives any resource.`,
);
const instructorText = (l: number) =>
  `Once a day, for ${at(B.instructor.morale, l)} Morale, another hiker gets another action.`;

const wineText = (l: number) =>
  `Each food card in Anni’s crafting deal has a ${pct(at(B.wineExpert.chance, l))} chance to be a drink of the same tier.`;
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
          on: fromLevel(LEASH, leashOn),
          off: leashOff(at(LP.offChance, 1)),
          changed: [leashOff(at(LP.offChance, 1))],
          levels: [2, 3, 4].map((l) =>
            lvt(fromLevel(LEASH, leashOn), leashOff(at(LP.offChance, l)), pct(at(LP.offChance, l))),
          ),
        }),
        finnLeader(3, 'Leash Puller III', {
          step: 'upgrade',
          kind: 'toggle',
          upgrades: 'finn-leader-t2',
          on: (lvOf) => `${leashOn(lvOf(LEASH))} Finn can also bring hikers who already acted.`,
          off: (lvOf) =>
            `${leashOff(at(LP.offChance, lvOf(LEASH_II)))} Finn can also bring hikers who already acted.`,
          changed: ['Finn can also bring hikers who already acted.'],
          levels: [2, 3].map((l) => {
            const back = `${pct(at(LP.actionBack, l))} chance to get their action back`;
            const more = `Finn can also bring hikers who already acted, and each has a ${back}.`;
            return lvt(
              (lvOf) => `${leashOn(lvOf(LEASH))} ${more}`,
              (lvOf) => `${leashOff(at(LP.offChance, lvOf(LEASH_II)))} ${more}`,
              // The new part, so it never lands on Leash Puller II's own chance.
              back,
            );
          }),
        }),
      ]),
      tree('finn-follower', 'follower', [
        finnFollower(1, 'Whatcha Up To?', {
          step: 'new',
          kind: 'passive',
          text: whatchaText(1),
          levels: [2, 3, 4, 5].map((l) => lv(whatchaText(l), pct(at(B.whatchaUpTo.sated, l)))),
        }),
        finnFollower(2, 'Whatcha Up To? II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'finn-follower-t1',
          text: fromLevel(
            WHATCHA,
            (l) => `${whatchaText(l)} Being brought along doesn’t use Finn’s action.`,
          ),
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
            lv(garbageRecipe(2), `${-at(GB.quality, 2)} Quality lower`),
            lv(garbageRecipe(3), 'loses no Quality'),
            lv(garbageRecipe(4), `${at(GB.quality, 4)} Quality higher`),
          ],
        }),
        ellieChef(2, 'Garbage Connoisseur II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'ellie-chef-t1',
          text: fromLevel(GARBAGE, (l) => `${garbageRecipe(l)} ${foodFlips(at(GB.flips, 1))}`),
          changed: [foodFlips(at(GB.flips, 1))],
          levels: [
            lv(
              fromLevel(GARBAGE, (l) => `${garbageRecipe(l)} ${foodFlips(at(GB.flips, 2))}`),
              `${at(GB.flips, 2)} more flips`,
            ),
          ],
        }),
        ellieChef(3, 'Garbage Connoisseur III', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'ellie-chef-t2',
          text: (lvOf) =>
            `${garbageRecipe(lvOf(GARBAGE))} ${foodFlips(at(GB.flips, lvOf(GARBAGE_II)))} Ellie can make Tier II food.`,
          changed: ['Ellie can make Tier II food.'],
          levels: [
            lv(
              (lvOf) =>
                `${garbageRecipe(lvOf(GARBAGE))} ${foodFlips(at(GB.flips, lvOf(GARBAGE_II)))} Ellie can make Tier III food.`,
              'Tier III',
            ),
          ],
        }),
      ]),
      tree('ellie-scavenger', 'scavenger', [
        ellieScavenger(1, 'Furrager', {
          step: 'new',
          kind: 'passive',
          text: furText(1),
          levels: [2, 3].map((l) => lv(furText(l), `×${at(B.furrager.weight, l)}`)),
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
          text: fromLevel(
            FURRAGER,
            (f) => `${furText(f)} Every Fur Ellie gets from scavenging comes with 1 more.`,
          ),
          changed: ['Every Fur Ellie gets from scavenging comes with 1 more.'],
          levels: [2, 3].map((l) =>
            lv(
              fromLevel(
                FURRAGER,
                (f) =>
                  `${furText(f)} Every Fur Ellie gets from scavenging comes with 1 more, and a ${pct(at(B.furragerII.extra, l))} chance of 1 more on top.`,
              ),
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
          text: singerText(1),
          levels: [
            lv(singerText(2), `${at(SG.morale, 2)} Morale`),
            lv(singerText(3), `${at(SG.energy, 3)} Energy`),
            lv(singerText(4), 'for no Energy'),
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
          text: fromLevel(
            SINGER,
            (l) => `${singerText(l)} It reaches every hiker on the tiles next to Ellie too.`,
          ),
          changed: ['It reaches every hiker on the tiles next to Ellie too.'],
          levels: [
            lv(
              fromLevel(
                SINGER,
                (l) =>
                  `${singerText(l)} It reaches every hiker on the tiles next to Ellie too, and everyone it reaches gets +${SG.luck} Luck for a phase.`,
              ),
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
          // Agility Class at the level Mom has it (73, section 2).
          text: (lvOf) => `${agilityText(lvOf('mom-support-t2'))} ${agilityLuck(1)}`,
          changed: [agilityLuck(1)],
          levels: [2, 3].map((l) =>
            lv(
              (lvOf) => `${agilityText(lvOf('mom-support-t2'))} ${agilityLuck(l)}`,
              `+${at(B.agilityClassII.luck, l)} Luck`,
            ),
          ),
        }),
      ]),
      tree('mom-merchant', 'moneymaker', [
        momMerchant(1, 'MBA', {
          step: 'new',
          kind: 'passive',
          text: mbaText(1),
          levels: [
            lv(mbaText(2), 'even more likely'),
            lv(mbaText(3), 'her Caps cards lean toward more Caps'),
          ],
        }),
        momMerchant(2, 'MBA II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'mom-merchant-t1',
          text: fromLevel(MBA, (m) => `${mbaText(m)} ${mbaMore(1)}`),
          changed: [mbaMore(1)],
          levels: [2, 3].map((l) =>
            lv(
              fromLevel(MBA, (m) => `${mbaText(m)} ${mbaMore(l)}`),
              `${at(B.mbaII.capsBonus, l)} more`,
            ),
          ),
        }),
        momMerchant(3, 'MBA III', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'mom-merchant-t2',
          text: (lvOf) =>
            `${mbaText(lvOf(MBA))} ${mbaMore(lvOf(MBA_II))} Caps cards in her scavenge are kept automatically, and she still picks another card.`,
          changed: [
            'Caps cards in her scavenge are kept automatically, and she still picks another card.',
          ],
          levels: [
            lv(
              (lvOf) =>
                `${mbaText(lvOf(MBA))} ${mbaMore(lvOf(MBA_II))} Caps cards in her scavenge are kept automatically, she still picks another card, and each one kept draws ${at(B.mbaIII.draws, 2)} more card.`,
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
          text: fromLevel(PLAN, (p) => `${planText(p)} ${planItem(1)}`),
          changed: [planItem(1)],
          levels: [
            lv(
              fromLevel(PLAN, (p) => `${planText(p)} ${planItem(2)}`),
              'She also gains a random item.',
            ),
            lv(
              fromLevel(PLAN, (p) => `${planText(p)} ${planItem(3)}`),
              'Tier II or higher',
            ),
            lv(
              fromLevel(PLAN, (p) => `${planText(p)} ${planItem(4)}`),
              'Tier III or higher',
            ),
          ],
        }),
        momPacker(3, 'Travel Planner III', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'mom-packer-t2',
          text: (lvOf) => `${planText(lvOf(PLAN))} ${planItem(lvOf(PLAN_II))} ${planTile(1)}`,
          changed: [planTile(1)],
          levels: [2, 3].map((l) =>
            lv(
              (lvOf) => `${planText(lvOf(PLAN))} ${planItem(lvOf(PLAN_II))} ${planTile(l)}`,
              // With the words after it, so it never lands on Travel Planner II's own chance.
              `${pct(at(B.travelPlannerIII.tileChance, l))} chance to happen`,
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
          text: fromLevel(
            EFFICIENT,
            (e) => `${efficientFree(e)}, and ${efficientFlips(at(EC.flips, 1))}.`,
          ),
          changed: [`and ${efficientFlips(at(EC.flips, 1))}`],
          levels: [
            lv(
              fromLevel(
                EFFICIENT,
                (e) => `${efficientFree(e)}, and ${efficientFlips(at(EC.flips, 2))}.`,
              ),
              `${at(EC.flips, 2)} more flips`,
            ),
          ],
        }),
        gdogCrafter(3, 'Efficient Crafter III', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'gdog-crafter-t2',
          text: (lvOf) =>
            `${efficientFree(lvOf(EFFICIENT))}, and ${efficientFlips(at(EC.flips, lvOf(EFFICIENT_II)))}. Items she crafts get +${at(EC.quality, 1)} Quality (at most 5).`,
          changed: [`Items she crafts get +${at(EC.quality, 1)} Quality (at most 5).`],
          levels: [
            lv(
              (lvOf) =>
                `${efficientFree(lvOf(EFFICIENT))}, and ${efficientFlips(at(EC.flips, lvOf(EFFICIENT_II)))}. Items she crafts get +${at(EC.quality, 2)} Quality (at most 5).`,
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
          text: `${leadText(1)}.`,
          levels: [lv(`${leadText(2)}.`, `${at(B.leadTheWay.discount, 2)} less`)],
        }),
        winkLeader(2, 'Lead the Way II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'wink-leader-t1',
          text: fromLevel(
            LEAD,
            (l) => `${leadText(l)}, and the hikers he brings along don’t use their action.`,
          ),
          changed: ['and the hikers he brings along don’t use their action'],
        }),
        winkLeader(3, 'Just Around the Next Corner', {
          step: 'new',
          kind: 'passive',
          text: justAround,
          levels: [
            lv(`${justAround} ${justAroundAll}`, justAroundAll),
            lv(`${justAround} ${justAroundAll} ${justAroundLuck}`, justAroundLuck),
          ],
        }),
      ]),
      tree(
        'wink-smith',
        'smith',
        crafts(winkSmith, 'Wink', 'tools', ['Artisan Smith', 'Experienced Smith', 'Master Smith']),
      ),
      // Dec 9 (58, section 8): the shelter path Erin has, in place of Packer.
      tree(
        'wink-architect',
        'architect',
        crafts(winkArchitect, 'Wink', 'shelters', [
          'Artisan Architect',
          'Experienced Architect',
          'Master Architect',
        ]),
      ),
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
          text: rainText(1),
          levels: [
            lv(rainText(2), `+${at(RL.luck, 2)} Luck`),
            lv(rainText(3), `${at(RL.cards, 3)} more cards`),
          ],
        }),
        wyattNaturalist(2, 'Rain Lover II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'wyatt-naturalist-t1',
          text: fromLevel(RAIN, (r) => `${rainText(r)} ${rainXp(1)}`),
          changed: [rainXp(1)],
          levels: [
            lv(
              fromLevel(RAIN, (r) => `${rainText(r)} ${rainXp(2)}`),
              `×${1 + at(RL.xpPercent, 2) / 100}`,
            ),
            lv(
              fromLevel(RAIN, (r) => `${rainText(r)} ${rainXp(3)}`),
              'the whole party',
            ),
          ],
        }),
        wyattNaturalist(3, 'Rain Lover III', {
          step: 'upgrade',
          kind: 'grant',
          upgrades: 'wyatt-naturalist-t2',
          text: (lvOf) =>
            `${rainText(lvOf(RAIN))} ${rainXp(lvOf(RAIN_II))} Wyatt learns the Weather App blueprint, and can craft it whatever his craft tier.`,
          changed: [
            'Wyatt learns the Weather App blueprint, and can craft it whatever his craft tier.',
          ],
        }),
      ]),
      tree('wyatt-daredevil', 'challenger', [
        wyattDaredevil(1, 'Rule Changer', {
          step: 'new',
          kind: 'usable',
          uses: `${RC.uses} per section`,
          text: switchText(1),
          levels: [
            { text: switchText(2), changed: [`pick 1 of ${RC.picks[1]}`] },
            { text: switchText(3), changed: [`pick 1 of ${RC.picks[2]}`] },
          ],
        }),
        wyattDaredevil(2, 'Rule Changer II', {
          step: 'upgrade',
          kind: 'usable',
          upgrades: 'wyatt-daredevil-t1',
          uses: `${RC.uses} per section`,
          text: fromLevel(
            RULE_CHANGER,
            (r) =>
              `${switchText(r)} When Wyatt lands on a minigame challenge, the first Prepare slot is free.`,
          ),
          changed: ['When Wyatt lands on a minigame challenge, the first Prepare slot is free.'],
          levels: [
            {
              text: fromLevel(
                RULE_CHANGER,
                (r) =>
                  `${switchText(r)} When Wyatt lands on a minigame challenge, the first two Prepare slots are free.`,
              ),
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
          text: sight(at(GS.chance, 1), sightReach(0)),
          levels: [lv(sight(at(GS.chance, 2), sightReach(0)), pct(at(GS.chance, 2)))],
        }),
        wyattScout(2, 'Game Sight II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'wyatt-scout-t1',
          text: sightII(1),
          changed: [sightWhere(sightReach(1))],
          levels: [lv(sightII(2), `${sightReach(2)} tiles`)],
        }),
        wyattScout(3, 'Game Sight III', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'wyatt-scout-t2',
          text: sightIII(1),
          changed: [`${pct(at(GS.chanceIII, 1))} chance`],
          levels: [lv(sightIII(2), 'every minigame challenge')],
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
          text: alphaText(1),
          levels: [2, 3].map((l) => lv(alphaText(l), `${at(B.alphaDog.discount, l)} less`)),
        }),
        codyLeader(2, 'Alpha Dog II', {
          step: 'upgrade',
          kind: 'toggle',
          upgrades: 'cody-leader-t1',
          on: fromLevel(ALPHA, (a) => `${alphaText(a)} ${alphaSkip(1)}`),
          off: fromLevel(ALPHA, alphaText),
          changed: [alphaSkip(1)],
          levels: [
            ...[2, 3].map((l) =>
              lvt(
                fromLevel(ALPHA, (a) => `${alphaText(a)} ${alphaSkip(l)}`),
                fromLevel(ALPHA, alphaText),
                pct(at(B.alphaDogII.skip, l)),
              ),
            ),
            lvt(
              fromLevel(ALPHA, (a) => `${alphaText(a)} ${alphaAlone}`),
              fromLevel(ALPHA, alphaText),
              alphaAlone,
            ),
          ],
        }),
        codyLeader(3, 'Alpha Dog III', {
          step: 'upgrade',
          kind: 'toggle',
          upgrades: 'cody-leader-t2',
          on: (lvOf) =>
            `${alphaText(lvOf(ALPHA))} ${alphaIIOn(lvOf(ALPHA_II))} When hikers on Cody’s tile would get injuries or Bleeding, Cody takes 1 injury instead.`,
          off: fromLevel(ALPHA, alphaText),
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
          text: waterText(1),
          levels: [
            lv(waterText(2), `${B.waterDog.cards} more card`),
            lv(waterText(3), 'don’t lower Abundance'),
          ],
        }),
        codyNaturalist(2, 'Water Dog II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'cody-naturalist-t1',
          text: fromLevel(WATER, (w) => `${waterText(w)} ${waterMove}`),
          changed: [waterMove],
        }),
        codyNaturalist(3, 'Water Dog III', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'cody-naturalist-t2',
          text: fromLevel(
            WATER,
            (w) =>
              `${waterText(w)} ${waterMove} Scavenging a tile with a River node costs Cody no Energy.`,
          ),
          changed: ['Scavenging a tile with a River node costs Cody no Energy.'],
          levels: [
            lv(
              fromLevel(
                WATER,
                (w) =>
                  `${waterText(w)} ${waterMove} Scavenging a tile with a River node costs Cody no Energy, and his first River scavenge each day doesn’t use his action.`,
              ),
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
          text: `${tankClause(1)}.`,
          levels: [
            ...[2, 3, 4].map((l) => lv(`${tankClause(l)}.`, pct(at(B.tankButt.free, l)))),
            lv(`${tankClause(5)}.`, 'for free'),
          ],
        }),
        shermanLeader(2, 'Tank Butt II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'sherman-leader-t1',
          text: fromLevel(TANK, tankII),
          changed: ['bringing hikers who haven’t acted costs no extra Appetite'],
        }),
        shermanLeader(3, 'Tank Butt III', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'sherman-leader-t2',
          text: fromLevel(
            TANK,
            (t) =>
              `${tankII(t)} Each hiker he brings who already acted has a ${pct(at(B.tankButtIII.action, 1))} chance to get another action.`,
          ),
          changed: [
            `Each hiker he brings who already acted has a ${pct(at(B.tankButtIII.action, 1))} chance to get another action.`,
          ],
          levels: [2, 3].map((l) =>
            lv(
              fromLevel(
                TANK,
                (t) =>
                  `${tankII(t)} Each hiker he brings who already acted has a ${pct(at(B.tankButtIII.action, l))} chance to get another action.`,
              ),
              // With the words after it, so it never lands on Tank Butt's own chance.
              `${pct(at(B.tankButtIII.action, l))} chance to get another action`,
            ),
          ),
        }),
      ]),
      tree('sherman-trekker', 'trekker', [
        shermanTrekker(1, 'Trespasser', {
          step: 'new',
          kind: 'passive',
          text: trespassText(1),
          levels: [
            ...[2, 3].map((l) => lv(trespassText(l), `${at(B.trespasser.appetite, l)} extra`)),
            lv(trespassText(4), 'no extra'),
          ],
        }),
        shermanTrekker(2, 'Trespasser II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'sherman-trekker-t1',
          text: fromLevel(TRESPASS, (t) => `${trespassText(t)} ${trespassSkip(1)}`),
          changed: [trespassSkip(1)],
          levels: [2, 3].map((l) =>
            lv(
              fromLevel(TRESPASS, (t) => `${trespassText(t)} ${trespassSkip(l)}`),
              pct(at(B.trespasserII.skip, l)),
            ),
          ),
        }),
        shermanTrekker(3, 'Trespasser III', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'sherman-trekker-t2',
          text: (lvOf) =>
            `${trespassText(lvOf(TRESPASS))} ${trespassSkip(lvOf(TRESPASS_II))} His Move All can cross where there’s no line too, bringing the others.`,
          changed: ['His Move All can cross where there’s no line too, bringing the others.'],
        }),
      ]),
      tree('sherman-hardy', 'hardy', [
        shermanHardy(1, 'Day Napper', {
          step: 'new',
          kind: 'passive',
          text: napText(1),
          levels: [lv(napText(2), `+${at(B.dayNapper.energy, 2)}`)],
        }),
        shermanHardy(2, 'Day Napper II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'sherman-hardy-t1',
          text: fromLevel(NAPPER, (n) => `${napText(n)} ${napAfternoon(1)}`),
          changed: [napAfternoon(1)],
          levels: [
            lv(
              fromLevel(NAPPER, (n) => `${napText(n)} ${napAfternoon(2)}`),
              `+${at(B.dayNapper.afternoonExtra, 2)} more`,
            ),
          ],
        }),
        shermanHardy(3, 'Day Napper III', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'sherman-hardy-t2',
          text: (lvOf) =>
            `${napText(lvOf(NAPPER))} ${napAfternoon(lvOf(NAPPER_II))} After sleeping in the day he’s Refreshed for ${at(B.dayNapperIII.phases, 1)} phase.`,
          changed: [
            `After sleeping in the day he’s Refreshed for ${at(B.dayNapperIII.phases, 1)} phase.`,
          ],
          levels: [
            lv(
              (lvOf) =>
                `${napText(lvOf(NAPPER))} ${napAfternoon(lvOf(NAPPER_II))} After sleeping in the day he’s Refreshed for ${at(B.dayNapperIII.phases, 2)} phases.`,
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
          text: wandererText(1),
          levels: [
            lv(wandererText(2), `${at(B.wanderer.shield, 2)}%`),
            lv(wandererText(3), 'never'),
          ],
        }),
        pearlTrekker(2, 'Wanderer II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'pearl-trekker-t1',
          text: fromLevel(WANDERER, (w) => `${wandererText(w)} ${wandererMove}`),
          changed: [wandererMove],
        }),
        pearlTrekker(3, 'Wanderer III', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'pearl-trekker-t2',
          text: fromLevel(
            WANDERER,
            (w) =>
              `${wandererText(w)} ${wandererMove} That move doesn’t use her action (once a phase).`,
          ),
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
          text: fromLevel(PIRATE, pirateAny),
          changed: ['On a tile with any node'],
        }),
        pearlScavenger(3, 'Pirate III', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'pearl-scavenger-t2',
          text: fromLevel(
            PIRATE,
            (p) =>
              `${pirateAny(p)} Items Pearl finds by scavenging are always Quality ${at(B.pirateIII.quality, 1)}.`,
          ),
          changed: [
            `Items Pearl finds by scavenging are always Quality ${at(B.pirateIII.quality, 1)}.`,
          ],
          levels: [
            lv(
              fromLevel(
                PIRATE,
                (p) =>
                  `${pirateAny(p)} Items Pearl finds by scavenging are always Quality ${at(B.pirateIII.quality, 2)}.`,
              ),
              `Quality ${at(B.pirateIII.quality, 2)}`,
            ),
          ],
        }),
      ]),
      // Pharaoh is about Luck, not Morale, so it's a Support Path (58, section 10); its ids stay.
      tree('pearl-entertainer', 'support', [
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
          text: fromLevel(PHARAOH, pharaohCards),
          changed: [`and ${B.pharaoh.cards} more card when Pearl scavenges`],
        }),
        pearlEntertainer(3, 'Pharaoh III', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'pearl-entertainer-t2',
          text: fromLevel(
            PHARAOH,
            (p) => `${pharaohCards(p)} Every hiker on her tile gets +${B.pharaoh.luck} Luck too.`,
          ),
          changed: [`Every hiker on her tile gets +${B.pharaoh.luck} Luck too.`],
          levels: [
            lv(
              fromLevel(
                PHARAOH,
                (p) =>
                  `${pharaohCards(p)} Every hiker on her tile gets +${B.pharaoh.luck} Luck too, and Pearl gets +${B.pharaoh.luckII}.`,
              ),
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
          text: begText(1, 'Appetite'),
          levels: [
            lv(begText(2, 'Appetite'), pct(at(B.beggar.chance, 2))),
            lv(begText(3, 'Appetite'), 'she gains'),
            lv(begText(4, 'Appetite'), `+${at(B.beggar.gain, 4)}`),
          ],
        }),
        scarletHardy(2, 'Beggar II', {
          step: 'upgrade',
          kind: 'toggle',
          upgrades: 'scarlet-hardy-t1',
          on: fromLevel(BEGGAR, (b) => begText(b, 'Appetite')),
          off: fromLevel(BEGGAR, (b) => begText(b, 'Energy')),
          changed: [fromLevel(BEGGAR, (b) => `+${at(B.beggar.gain, b)} Energy`)],
        }),
        scarletHardy(3, 'Beggar III', {
          step: 'upgrade',
          kind: 'toggle',
          upgrades: 'scarlet-hardy-t2',
          on: fromLevel(BEGGAR, (b) => `${begText(b, 'Appetite')} ${begShare}`),
          off: fromLevel(BEGGAR, (b) => `${begText(b, 'Energy')} ${begShare}`),
          changed: [begShare],
        }),
      ]),
      tree('scarlet-follower', 'follower', [
        scarletFollower(1, 'Red Pack', {
          step: 'new',
          kind: 'passive',
          text: redPackText(1),
          levels: [
            lv(redPackText(2), 'the mover gains 1 Morale'),
            lv(redPackText(3), 'Sated for a phase'),
          ],
        }),
        scarletFollower(2, 'Red Pack II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'scarlet-follower-t1',
          text: fromLevel(RED_PACK, (r) => `${redPackText(r)} ${redPackII(1)}`),
          changed: [redPackII(1)],
          levels: [
            lv(
              fromLevel(RED_PACK, (r) => `${redPackText(r)} ${redPackII(2)}`),
              'Energized for a phase',
            ),
            lv(
              fromLevel(RED_PACK, (r) => `${redPackText(r)} ${redPackII(3)}`),
              'Refreshed for a phase',
            ),
            lv(
              fromLevel(RED_PACK, (r) => `${redPackText(r)} ${redPackII(4)}`),
              'Motivated for a day',
            ),
          ],
        }),
        scarletFollower(3, 'Red Pack III', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'scarlet-follower-t2',
          text: (lvOf) =>
            `${redPackText(lvOf(RED_PACK), 'anyone’s')} ${redPackII(lvOf(RED_PACK_II))}`,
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
          text: fromLevel(DELICATE, (d) => delicateUp(1, d)),
          changed: [`goes up by ${at(B.delicateII.rise, 1)} instead of dropping`],
          levels: [2, 3].map((l) =>
            lv(
              fromLevel(DELICATE, (d) => delicateUp(l, d)),
              `goes up by ${at(B.delicateII.rise, l)}`,
            ),
          ),
        }),
        dukeNaturalist(3, 'Delicate III', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'duke-naturalist-t2',
          text: (lvOf) => `${delicateUp(lvOf(DELICATE_II), lvOf(DELICATE))} ${delicateLuck(1)}`,
          changed: [delicateLuck(1)],
          levels: [
            lv(
              (lvOf) => `${delicateUp(lvOf(DELICATE_II), lvOf(DELICATE))} ${delicateLuck(2)}`,
              `above ${pct(at(B.delicateIII.above, 2))}`,
            ),
            lv(
              (lvOf) => `${delicateUp(lvOf(DELICATE_II), lvOf(DELICATE))} ${delicateLuck(3)}`,
              `+${at(B.delicateIII.luck, 3)} Luck`,
            ),
          ],
        }),
      ]),
      NOSE_FOR_TROUBLE,
      tree('duke-packer', 'packer', [
        dukePacker(1, 'Middle Red', {
          step: 'new',
          kind: 'passive',
          text: redSlotsAt(1),
          levels: [
            lv(redSlotsAt(2), `+${at(B.middleRed.slots, 2)} item slots`),
            lv(redSlotsAt(3), 'on Duke’s tile or one next to it'),
            lv(redSlotsAt(4), 'any hiker'),
          ],
        }),
        dukePacker(2, 'Middle Red II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'duke-packer-t1',
          text: fromLevel(MIDDLE_RED, (r) => `${redSlotsAt(r)} ${redRoomAt(1)}`),
          changed: [redRoomAt(1)],
          levels: [
            lv(
              fromLevel(MIDDLE_RED, (r) => `${redSlotsAt(r)} ${redRoomAt(2)}`),
              `Room for ${at(B.middleRedII.resources, 2)} more`,
            ),
            lv(
              fromLevel(MIDDLE_RED, (r) => `${redSlotsAt(r)} ${redRoomAt(3)}`),
              // With "resources", so it never lands on Middle Red's own (same) words.
              `resources ${RED_WHEN[2]}`,
            ),
            lv(
              fromLevel(MIDDLE_RED, (r) => `${redSlotsAt(r)} ${redRoomAt(4)}`),
              `Room for ${at(B.middleRedII.resources, 4)} more resources while any hiker`,
            ),
          ],
        }),
        dukePacker(3, 'Middle Red III', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'duke-packer-t2',
          text: (lvOf) => redIII(lvOf, 1),
          changed: [redScavenge(1)],
          levels: [
            lv((lvOf) => redIII(lvOf, 2), `he sees ${at(B.middleRedIII.cards, 2)} more cards`),
            lv((lvOf) => redIII(lvOf, 3), 'it costs him no Energy'),
            lv((lvOf) => redIII(lvOf, 4), 'When Duke scavenges with any hiker'),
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
          text: fromLevel(CHAOS, (c) => chaosAt(c, 1)),
          changed: [pct(at(B.chaoticCrafterII.chance, 1))],
          levels: [2, 3, 4].map((l) =>
            lv(
              fromLevel(CHAOS, (c) => chaosAt(c, l)),
              pct(at(B.chaoticCrafterII.chance, l)),
            ),
          ),
        }),
        brutusCrafter(3, 'Chaotic Crafter III', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'brutus-crafter-t2',
          text: (lvOf) => `${chaosAt(lvOf(CHAOS), lvOf(CHAOS_II))} ${chaosBonus(1)}`,
          changed: [chaosBonus(1)],
          levels: [
            lv(
              (lvOf) => `${chaosAt(lvOf(CHAOS), lvOf(CHAOS_II))} ${chaosBonus(2)}`,
              `+${at(B.chaoticCrafterIII.tiers, 2)} tier`,
            ),
            lv(
              (lvOf) => `${chaosAt(lvOf(CHAOS), lvOf(CHAOS_II))} ${chaosBonus(3)}`,
              `+${at(B.chaoticCrafterIII.quality, 3)} Quality`,
            ),
            lv(
              (lvOf) => `${chaosAt(lvOf(CHAOS), lvOf(CHAOS_II))} ${chaosBonus(4)}`,
              `+${at(B.chaoticCrafterIII.tiers, 4)} tiers`,
            ),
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
          text: fromLevel(LOST, (l) => `${lostText(l)} ${lostCards(1)}`),
          changed: [lostCards(1)],
          levels: [
            lv(
              fromLevel(LOST, (l) => `${lostText(l)} ${lostCards(2)}`),
              `${at(B.lostII.cards, 2)} more cards`,
            ),
          ],
        }),
        brutusScavenger(3, 'Lost III', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'brutus-scavenger-t2',
          text: (lvOf) => lostBecomes(1, lvOf),
          changed: [`and then becomes ${LOST_CARD[1]}`],
          levels: [2, 3, 4].map((l) =>
            lv((lvOf) => lostBecomes(l, lvOf), LOST_CARD[l]!.replace(/^a /, '')),
          ),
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
          text: fromLevel(CONFUSED, (c) =>
            confusedText('phase', at(B.confused.chance, c), at(B.confusedII.amount, 1)),
          ),
          changed: ['each phase'],
          levels: [
            lv(
              fromLevel(CONFUSED, (c) =>
                confusedText('phase', at(B.confused.chance, c), at(B.confusedII.amount, 2)),
              ),
              `gains ${at(B.confusedII.amount, 2)}`,
            ),
          ],
        }),
        brutusJack(3, 'Confused III', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'brutus-jack-t2',
          text: (lvOf) => confusedIII(lvOf, 1),
          changed: ['and a random hiker on his tile gets the same'],
          levels: [
            lv((lvOf) => confusedIII(lvOf, 2), 'every hiker on his tile'),
            lv((lvOf) => confusedIII(lvOf, 3), 'or the tiles next to it'),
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
          text: guardII(at(B.guardDogII.appetite, 1)),
          changed: [`${at(B.guardDogII.appetite, 1)} Appetite`],
          levels: [
            lv(guardII(at(B.guardDogII.appetite, 2)), `${at(B.guardDogII.appetite, 2)} Appetite`),
            lv(guardII(null), 'Always on, for nothing'),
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
          ],
        }),
        hershalSupport(2, 'Wise II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'hershal-support-t1',
          text: wiseII('Hershal or a hiker on his tile'),
          changed: ['Hershal or a hiker on his tile'],
          levels: [lv(wiseII('any hiker'), 'any hiker')],
        }),
        hershalSupport(3, 'Wise III', {
          step: 'new',
          kind: 'passive',
          text: wiseIII(1),
          levels: [lv(wiseIII(2), 'or a Dog on his tile'), lv(wiseIII(3), 'a hiker on his tile')],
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
          text: peaceII(1),
          changed: [`${at(B.peacekeeperII.atLeast, 1)} or more`],
          levels: [
            lv(peaceII(2), `${at(B.peacekeeperII.atLeast, 2)} or more`),
            lv(peaceII(3), peaceIIChanged('never', 'Whatever Hershal’s Morale')),
            lv(peaceII(4), peaceIIChanged('Hikers', 'a hiker')),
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
          on: fromLevel(FLUFF_ID, (f) => `${fluffAt(f)} ${fluffII(1)}`),
          off: 'Nothing.',
          changed: [`${at(B.fluffArmorII.days, 1)} days`],
          levels: [
            lvt(
              fromLevel(FLUFF_ID, (f) => `${fluffAt(f)} ${fluffII(2)}`),
              'Nothing.',
              `${at(B.fluffArmorII.days, 2)} days`,
            ),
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
          text: dogII(1),
          changed: ['every hiker on his tile'],
          levels: [lv(dogII(2), 'Every hiker')],
        }),
        sinjonNaturalist(3, 'Doghouse III', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'sinjon-naturalist-t2',
          text: dogIII,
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
          text: pillowII(at(B.pillowII.energy, 1)),
          changed: [`${at(B.pillowII.energy, 1)} Energy`],
          levels: [lv(pillowII(at(B.pillowII.energy, 2)), `${at(B.pillowII.energy, 2)} Energy`)],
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
        erinSupport(1, 'Recycler', {
          step: 'new',
          kind: 'passive',
          text: recycler(1),
          levels: [lv(recycler(2), LAST_USE)],
        }),
        erinSupport(2, 'Recycler II', {
          step: 'upgrade',
          kind: 'toggle',
          upgrades: 'erin-support-t1',
          on: recyclerOn(1),
          off: recyclerOff,
          changed: [RECIPE_ONLY, 'any resource'],
          levels: [lvt(recyclerOn(2), recyclerOff, ON_MORE)],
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
      // Dec 21 (77-new-hikers-citro-tub-and-sounds.md, section 3): a Chef path; the id stays for saves.
      tree('anni-crafter', 'chef', [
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
          on: fromLevel(WINE, wineText),
          off: wineOff(1),
          changed: [wineOff(1)],
          levels: [2, 3].map((l) =>
            lvt(
              fromLevel(WINE, (w) => `${wineText(w)}${wineFlips(l)}`),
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
  // Dec 5 (48-hikers-games-and-gallery.md, section 4), in the spec's order.
  ...TREES_DEC5_A,
  ...TREES_DEC5_B,
  ...TREES_DEC5_C,
  // Dec 6 (52-gallery-dodge-biome-games-and-muffin.md, section 8): Muffin.
  ...TREES_DEC6,
  // Dec 7, part 3 (55-medium-fixes-caps-and-the-shop.md, Part C).
  ...TREES_DEC7,
  // Dec 9 (58-hikers-unlocks-and-crafters.md, Part A).
  ...TREES_DEC9,
  ...TREES_DEC21,
  ...TREES_DEC22,
];

export const TREES_BY_HIKER: ReadonlyMap<string, HikerTrees> = new Map(
  HIKER_TREES.map((h) => [h.hikerId, h]),
);

/**
 * Every step, with its tree and the first hiker who has it, by step id. A
 * shared path (Nose for Trouble) is listed once: `owners` has everyone.
 */
export const STEPS: ReadonlyMap<
  string,
  { step: TrailStep; tree: Tree; hiker: HikerTrees; owners: readonly string[] }
> = new Map(
  (() => {
    const out = new Map<
      string,
      { step: TrailStep; tree: Tree; hiker: HikerTrees; owners: string[] }
    >();
    for (const hiker of HIKER_TREES)
      for (const t of hiker.trees)
        for (const s of t.steps) {
          const had = out.get(s.id);
          if (had) had.owners.push(hiker.hikerId);
          else out.set(s.id, { step: s, tree: t, hiker, owners: [hiker.hikerId] });
        }
    return out;
  })(),
);

/**
 * A step as this hiker has it: on a shared path, their own copy, whose words
 * name them (Nose for Trouble on Nosework Ellie; 52, section 9). Anyone else
 * gets the step as STEPS has it.
 */
export function stepFor(hikerId: string | undefined, stepId: string): TrailStep | undefined {
  const own = hikerId
    ? TREES_BY_HIKER.get(hikerId)
        ?.trees.flatMap((t) => t.steps)
        .find((s) => s.id === stepId)
    : undefined;
  return own ?? STEPS.get(stepId)?.step;
}

/** Does this hiker's trees hold this step? */
export const hasStep = (trees: HikerTrees, stepId: string): boolean =>
  trees.trees.some((t) => t.steps.some((s) => s.id === stepId));

/** The other path a shared Tier 4 needs, and its Tier 3. */
export function joinedThird(trees: HikerTrees, s: TrailStep): TrailStep | undefined {
  if (!s.joins) return undefined;
  return trees.trees.find((t) => t.id === s.joins)?.steps[2];
}

/** The hikers who have trees (every other hiker is locked for now; Duke stays locked). */
export const DESIGNED_HIKERS: readonly string[] = HIKER_TREES.map((h) => h.hikerId);
