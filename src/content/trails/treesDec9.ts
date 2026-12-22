/**
 * Dec 9 (58-hikers-unlocks-and-crafters.md, Part A; the words from
 * 58-game-text.md, "Skill Trails"): the Skill Trails of Nathan, Mitchell,
 * Leah and Prepared Wink. Their steps' effects are in effectsDec9.ts, their
 * numbers in BALANCE.trails (nathan, mitchell, leah and preparedWink).
 *
 * An upgrade is written out: the step it builds on, at the level the hiker
 * has learned it (58, section 11), then what's new, with the new part in
 * `changed`.
 */
import {
  at,
  B,
  lv,
  lvt,
  pct,
  ROMAN,
  step,
  tree,
  type HikerTrees,
  type LevelOf,
  type StepLevel,
  type Words,
} from './treeKit';

const N = B.nathan;
const MI = B.mitchell;
const L = B.leah;
const PW = B.preparedWink;

const nathanEntertainer = step('nathan-entertainer');
const nathanHardy = step('nathan-hardy');
const nathanSmith = step('nathan-smith');
const mitchellChallenger = step('mitchell-challenger');
const mitchellMoneymaker = step('mitchell-moneymaker');
const mitchellChef = step('mitchell-chef');
const leahFollower = step('leah-follower');
const leahSupport = step('leah-support');
const leahEntertainer = step('leah-entertainer');
const winkLeader = step('preparedWink-leader');
const winkScout = step('preparedWink-scout');
const winkCrafter = step('preparedWink-crafter');

/** The step ids the words read (and effectsDec9.ts uses). */
export const DEC9 = {
  singer: 'nathan-entertainer-t1',
  choir: 'nathan-entertainer-t2',
  singerIII: 'nathan-entertainer-t3',
  strongStarter: 'nathan-hardy-t1',
  strongStarterII: 'nathan-hardy-t2',
  strongStarterIII: 'nathan-hardy-t3',
  softwareEngineer: 'nathan-smith-t1',
  softwareEngineerII: 'nathan-smith-t2',
  softwareEngineerIII: 'nathan-smith-t3',
  soccerPlayer: 'mitchell-challenger-t1',
  soccerPlayerII: 'mitchell-challenger-t2',
  soccerPresident: 'mitchell-challenger-t3',
  customerService: 'mitchell-moneymaker-t1',
  customerServiceII: 'mitchell-moneymaker-t2',
  knowsAGuy: 'mitchell-moneymaker-t3',
  wineTasting: 'mitchell-chef-t1',
  wineTastingII: 'mitchell-chef-t2',
  wineTastingIII: 'mitchell-chef-t3',
  short: 'leah-follower-t1',
  tiny: 'leah-follower-t2',
  shortII: 'leah-follower-t3',
  chiropractic: 'leah-support-t1',
  chiropracticII: 'leah-support-t2',
  chiropracticIII: 'leah-support-t3',
  actsOfService: 'leah-entertainer-t1',
  actsOfServiceII: 'leah-entertainer-t2',
  actsOfServiceIII: 'leah-entertainer-t3',
  comingPrepared: 'preparedWink-leader-t1',
  comingPreparedII: 'preparedWink-leader-t2',
  noOneLeftBehind: 'preparedWink-leader-t3',
  noOneLeftBehindII: 'preparedWink-leader-t4',
  alwaysPrepared: 'preparedWink-scout-t1',
  alwaysPreparedII: 'preparedWink-scout-t2',
  alwaysPreparedIII: 'preparedWink-scout-t3',
  alwaysPreparedIV: 'preparedWink-scout-t4',
  followsInstructions: 'preparedWink-crafter-t1',
  followsInstructionsII: 'preparedWink-crafter-t2',
  followsInstructionsIII: 'preparedWink-crafter-t3',
  followsInstructionsIV: 'preparedWink-crafter-t4',
} as const;
const S = DEC9;

// ── Helpers ────────────────────────────────────────────────────────────────

/** Words built from several steps' learned levels (an upgrade of an upgrade). */
const fromLevels =
  (ids: readonly string[], words: (levels: number[]) => string): Words =>
  (lvOf: LevelOf) =>
    words(ids.map((id) => lvOf(id)));

/** A value at a level from a list of anything (`at` is for numbers). */
const atOf = <T>(values: readonly T[], level: number): T =>
  values[Math.min(level, values.length) - 1]!;

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const NUMBER_WORDS = ['', 'one', 'two', 'three', 'four', 'five'];

/** "once a day", "once every 2 phases", "once a phase". */
const onceWords = (once: 'day' | 'twoPhases' | 'phase', everyPhases?: number) =>
  once === 'day'
    ? 'once a day'
    : once === 'phase'
      ? 'once a phase'
      : `once every ${everyPhases} phases`;

/** The levels 2 to n of a step, each from its words at that level and what changed. */
const levelsFrom = (
  count: number,
  words: (l: number) => Words,
  changed: (l: number) => Words | readonly Words[],
): StepLevel[] =>
  Array.from({ length: count - 1 }, (_, i) => {
    const l = i + 2;
    const c = changed(l);
    return { text: words(l), changed: (Array.isArray(c) ? c : [c]) as readonly Words[] };
  });

// ── Nathan: Entertainer (Singer, Choir, Singer III) ─────────────────────────

const SI = N.singer;
const singerOnce = (l: number) => capital(onceWords(atOf(SI.once, l), SI.everyPhases));
/** Singer's words at a level, with what each hiker gains. */
const singer = (l: number, gain = `${SI.morale} Morale`) => {
  const energy = at(SI.energy, l);
  const head = `${singerOnce(l)}${energy > 0 ? `, for ${energy} Energy,` : ','}`;
  return `${head} every hiker on Nathan’s tile gains ${gain}.${energy > 0 ? '' : ' It’s free.'}`;
};
const singerChanged = (l: number): string => {
  const energy = at(SI.energy, l);
  if (energy !== at(SI.energy, l - 1)) return energy > 0 ? `for ${energy} Energy` : 'It’s free.';
  return singerOnce(l);
};
const CHOIR_GAIN = `${N.choir.perHuman} Morale for each human there (Nathan too)`;
const HAPPY_FOR = N.choir.happyPhases === 1 ? 'a phase' : `${N.choir.happyPhases} phases`;
const HAPPY = `If Nathan has ${N.choir.happyAt} or more Morale, they’re also Happy for ${HAPPY_FOR}.`;
const choir = (ls: number, lc: number) => `${singer(ls, CHOIR_GAIN)}${lc >= 2 ? ` ${HAPPY}` : ''}`;
const REACHES = 'It also reaches hikers on the tiles next to Nathan';
const singerLuck = (l: number) => `+${at(N.singerIII.luck, l)} Luck`;
const singerIII = (ls: number, lc: number, l3: number) => {
  const luck = at(N.singerIII.luck, l3);
  return `${choir(ls, lc)} ${REACHES}${luck > 0 ? `, and gives them ${singerLuck(l3)} for a phase` : ''}.`;
};

// ── Nathan: Hardy (Strong Starter, II, III) ─────────────────────────────────

const SS = N.strongStarter;
const ssMax = (l: number) => {
  const appetite = at(SS.appetite, l);
  return `+${at(SS.energy, l)} max Energy${appetite > 0 ? ` and +${appetite} max Appetite` : ''}`;
};
const strongStarter = (l: number) => `In the first biome, Nathan has ${ssMax(l)}.`;
const ssChanged = (l: number) =>
  at(SS.energy, l) !== at(SS.energy, l - 1)
    ? `+${at(SS.energy, l)} max Energy`
    : `+${at(SS.appetite, l)} max Appetite`;
const SS2 = N.strongStarterII;
const FIRST_HIGHER = SS2.higher.find((h) => h > 0) ?? 0;
const ssHigher = (l: number) => {
  const higher = at(SS2.higher, l);
  if (higher <= 0) return '';
  return higher > FIRST_HIGHER
    ? ', and is even more often a tier higher'
    : ', and is more often a tier higher';
};
const ssQuality = (l: number) => `+${at(SS2.quality, l)} Quality`;
const strongStarterII = (l1: number, l2: number) =>
  `In the first biome, Nathan has ${ssMax(l1)}, and what he crafts or scavenges there is ${ssQuality(l2)}${ssHigher(l2)}.`;
const ssIIChanged = (l: number): string => {
  if (at(SS2.higher, l) !== at(SS2.higher, l - 1)) {
    return at(SS2.higher, l) > FIRST_HIGHER ? 'even more often' : 'and is more often a tier higher';
  }
  return ssQuality(l);
};
const SS3 = N.strongStarterIII;
const BIOME_WORDS = ['first', 'second', 'third'];
const ssThird = (l: number) => {
  if (l >= SS3.everywhereAt) return 'It also works all day in every biome.';
  const through = at(SS3.morningsThrough, l);
  const later = BIOME_WORDS.slice(2, through + 1).map((b) => ` and the mornings in the ${b}`);
  return `It also works in the mornings in the second biome${later.join('')}.`;
};
const ssIIIChanged = (l: number) =>
  l >= SS3.everywhereAt ? 'all day in every biome' : 'and the mornings in the third';
const strongStarterIII = (l1: number, l2: number, l3: number) =>
  `${strongStarterII(l1, l2)} ${ssThird(l3)}`;

// ── Nathan: Smith (Software Engineer, II, III) ──────────────────────────────

const SE = N.softwareEngineer;
const seQuality = (l: number) => {
  const q = at(SE.quality, l);
  return q > 0 ? ` Tools he crafts are +${q} Quality.` : '';
};
const softwareEngineer = (l: number) =>
  `When Nathan crafts a tool, he turns over ${SE.flips} more cards.${seQuality(l)}`;
const seChanged = (l: number) =>
  l === 2 ? `Tools he crafts are +${at(SE.quality, l)} Quality` : `+${at(SE.quality, l)} Quality`;
const seSwap = (l: number) =>
  `and a ${pct(at(N.softwareEngineerII.chance, l))} chance one of the cards he turns over is a tool a tier higher`;
const softwareEngineerII = (l1: number, l2: number) =>
  `When Nathan crafts a tool, he turns over ${SE.flips} more cards, ${seSwap(l2)}.${seQuality(l1)}`;
const SE3 = N.softwareEngineerIII;
const FIRST_SE_HIGHER = SE3.higher[0] ?? 0;
const seIII = (l: number) => {
  const often = at(SE3.higher, l) > FIRST_SE_HIGHER ? 'even more often' : 'more often';
  const two = at(SE3.twoUp, l) > 0 ? ', and can be up to 2 tiers higher' : '';
  return `Every card in his tool deals is ${often} a tier higher${two}.`;
};
const seIIIChanged = (l: number) =>
  at(SE3.twoUp, l) !== at(SE3.twoUp, l - 1) ? 'and can be up to 2 tiers higher' : 'even more often';
const softwareEngineerIII = (l1: number, l2: number, l3: number) =>
  `${softwareEngineerII(l1, l2)} ${seIII(l3)}`;

// ── Mitchell: Challenger (Soccer Player, II, Soccer President) ──────────────

const SP = MI.soccerPlayer;
const spGains = (l: number) => {
  const energy = at(SP.energy, l);
  return `${at(SP.appetite, l)} Appetite${energy > 0 ? ` and ${energy} Energy` : ''}`;
};
const soccerPlayer = (l: number) => `When Mitchell beats a challenge, he gains ${spGains(l)}.`;
const spChanged = (l: number): string => {
  if (at(SP.energy, l - 1) === 0) return `and ${at(SP.energy, l)} Energy`;
  if (at(SP.appetite, l) !== at(SP.appetite, l - 1)) return `${at(SP.appetite, l)} Appetite`;
  return `${at(SP.energy, l)} Energy`;
};
const spTier = (l: number) => `Tier ${ROMAN[at(MI.soccerPlayerII.fromTier, l)]} or higher`;
const soccerPlayerII = (l1: number, l2: number) =>
  `When Mitchell beats a challenge, he gains ${spGains(l1)}, and after beating a ${spTier(l2)} challenge, he gets another action.`;
const ON_TILE = 'Every hiker on Mitchell’s tile is a Soccer Player too.';
const ANYWHERE = 'Every hiker, wherever they are';
const soccerPresident = (l1: number, l2: number, l3: number) =>
  `${soccerPlayerII(l1, l2)} ${l3 >= 2 ? `${ANYWHERE}, is a Soccer Player too.` : ON_TILE}`;

// ── Mitchell: Moneymaker (Customer Service Voice, II, Knows a Guy) ──────────

const csvLess = (l: number) => plural(at(MI.customerService.less, l), 'cap', 'caps');
const customerService = (l: number) =>
  `Resources in shops cost Mitchell ${csvLess(l)} less (never below 1).`;
const ITEMS_TOO = 'Items cost less too.';
const customerServiceII = (l1: number, l2: number) =>
  `${customerService(l1)} ${l2 >= 2 ? 'Items and blueprints cost less too.' : ITEMS_TOO}`;
const kagRefreshes = (l: number) =>
  plural(at(MI.knowsAGuy.refreshes, l), 'free refresh', 'free refreshes');
const knowsAGuy = (l: number) => {
  const refreshes = at(MI.knowsAGuy.refreshes, l);
  const more = refreshes > 0 ? `, and ${kagRefreshes(l)} at every merchant` : '';
  return `The first time Mitchell visits a merchant in each biome, one random item there is free${more}.`;
};

// ── Mitchell: Chef (Wine Tasting, II, III) ──────────────────────────────────

const WT = MI.wineTasting;
const wtFive = (l: number) =>
  `With ${at(WT.fiveAtMorale, l)} or more Morale, his Wine is always Quality ${WT.topQuality}`;
const wineTasting = (l: number) =>
  `Mitchell knows how to make Wine, and his Wine is +${at(WT.quality, l)} Quality.${at(WT.fiveAtMorale, l) > 0 ? ` ${wtFive(l)}.` : ''}`;
const wtChanged = (l: number): string => {
  if (at(WT.fiveAtMorale, l - 1) > 0) return `${at(WT.fiveAtMorale, l)} or more Morale`;
  if (at(WT.fiveAtMorale, l) > 0) return wtFive(l);
  return `+${at(WT.quality, l)} Quality`;
};
/**
 * Dec 21 (77-new-hikers-citro-tub-and-sounds.md, section 5.2): II and III
 * swapped. II sells his Wine for more; III is the old II (Lucky, Morale and
 * Energy when drunk), its numbers now `wineTastingIII`'s.
 */
const WT3 = MI.wineTastingIII;
const wtLucky = (l: number) => {
  const lucky = at(WT3.lucky, l);
  return lucky >= 1
    ? 'always Lucky'
    : `Lucky ${pct(lucky)} of the time and Unlucky ${pct(1 - lucky)}`;
};
const wtGives = (l: number) => {
  const energy = at(WT3.energy, l);
  return `+${at(WT3.morale, l)} Morale${energy > 0 ? ` and +${energy} Energy` : ''}`;
};
const wtSells = (l: number) => `${at(MI.wineTastingII.caps, l)} more caps`;
const wineTastingII = (l1: number, l2: number) =>
  `${wineTasting(l1)} His Wine sells for ${wtSells(l2)}.`;
const wtIII = (l: number) => `His Wine is ${wtLucky(l)}, and gives ${wtGives(l)}.`;
const wineTastingIII = (l1: number, l2: number, l3: number) =>
  `${wineTastingII(l1, l2)} ${wtIII(l3)}`;
const wtIIIChanged = (l: number): string[] => {
  const out: string[] = [];
  if (at(WT3.lucky, l) !== at(WT3.lucky, l - 1)) out.push(wtLucky(l));
  if (at(WT3.morale, l) !== at(WT3.morale, l - 1)) out.push(`+${at(WT3.morale, l)} Morale`);
  if (at(WT3.energy, l) !== at(WT3.energy, l - 1)) out.push(`+${at(WT3.energy, l)} Energy`);
  return out;
};

// ── Leah: Follower (Short, Tiny, Short II) ──────────────────────────────────

const SHORT = 'Bringing Leah in a Move All costs the mover no Appetite for her.';
const tinyOn = (l: number) =>
  `A ${pct(at(L.tiny.chance, l))} chance Leah isn’t part of a challenge.`;
// "Off: as usual" said out, as Pepper's Hidden does (Claude's words).
const TINY_OFF = 'Leah faces challenges as usual.';
const NOT_HER_TURN = 'Being brought in a Move All doesn’t use Leah’s turn.';
const AFTER_TURN = 'She can be brought even after her turn';
const ANOTHER = 'and gets another action after being brought';
const shortII = (l: number) =>
  `${SHORT} ${NOT_HER_TURN}${l >= 2 ? ` ${AFTER_TURN}${l >= 3 ? `, ${ANOTHER}` : ''}.` : ''}`;

// ── Leah: Support (Chiropractic Assistant, II, III) ─────────────────────────

const CA = L.chiropractic;
const caEnergy = (l: number) => `${at(CA.energy, l)} Energy`;
const REMOVES = 'Leah removes a bad condition from a hiker on her tile.';
const chiropractic = (l: number) => `Once a biome, for ${caEnergy(l)}, ${REMOVES}`;
const caOnce = (l: number) => capital(onceWords(atOf(CA.once, l), CA.everyPhases));
const chiropracticII = (l1: number, l2: number) => `${caOnce(l2)}, for ${caEnergy(l1)}, ${REMOVES}`;
const HERSELF = 'She can use it on herself.';
const EVERYONE = 'It works on every hiker on her tile at once.';
const chiropracticIII = (l1: number, l2: number, l3: number) =>
  `${chiropracticII(l1, l2)} ${HERSELF}${l3 >= 2 ? ` ${EVERYONE}` : ''}`;

// ── Leah: Entertainer (Acts of Service, II, III) ────────────────────────────

const AS = L.actsOfService;
const asMorale = (l: number) => `${at(AS.morale, l)} Morale`;
const asEnergy = (l: number) => `${at(AS.energy, l)} Energy`;
const actsOfService = (l: number) =>
  `For ${asEnergy(l)} and her turn, a hiker on Leah’s tile gains ${asMorale(l)}.`;
const asChanged = (l: number) =>
  at(AS.energy, l) !== at(AS.energy, l - 1) ? asEnergy(l) : asMorale(l);
const asOnce = (l: number) => onceWords(atOf(AS.once, l));
const actsOfServiceII = (l1: number, l2: number) =>
  `For ${asEnergy(l1)}, a hiker on Leah’s tile gains ${asMorale(l1)}. It doesn’t use her turn, but ${asOnce(l2)}.`;
const OTHERS = `and every other hiker on her tile has a ${pct(AS.othersChance)} chance of ${AS.othersMorale} Morale`;
const actsOfServiceIII = (l1: number, l2: number, l3: number) =>
  `A hiker on Leah’s tile gains ${asMorale(l1)}. It doesn’t use her turn, but ${asOnce(l2)}. It’s free${l3 >= 2 ? `, ${OTHERS}` : ''}.`;

// ── Prepared Wink: Leader (Coming Prepared, II, No One Left Behind, II) ─────

const CP = PW.comingPrepared;
const cpAppetite = (l: number) =>
  `A Move All onto a challenge costs ${at(CP.appetite, l)} less Appetite.`;
const comingPrepared = (l: number) =>
  `When Wink moves (or Moves All) onto a tile with a revealed challenge, he gains ${CP.energy} Energy.${at(CP.appetite, l) > 0 ? ` ${cpAppetite(l)}` : ''}`;
const cpChanged = (l: number) =>
  at(CP.appetite, l - 1) > 0 ? `${at(CP.appetite, l)} less Appetite` : cpAppetite(l);
const cpFree = (l: number) => {
  const n = at(PW.comingPreparedII.free, l);
  return n === 1
    ? 'the first Prepare cost is free'
    : `the first ${NUMBER_WORDS[n] ?? n} Prepare costs are free`;
};
const comingPreparedII = (l1: number, l2: number) =>
  `${comingPrepared(l1)} Landing on a minigame challenge, ${cpFree(l2)}.`;
const NO = PW.noOneLeftBehind;
const nolbLess = (l: number) => {
  const parts = [
    ...(at(NO.energy, l) ? [`${at(NO.energy, l)} less Energy`] : []),
    ...(at(NO.appetite, l) ? [`${at(NO.appetite, l)} less Appetite`] : []),
    ...(at(NO.resources, l)
      ? [plural(at(NO.resources, l), 'less resource', 'less resources')]
      : []),
  ];
  if (!parts.length) return '';
  const list =
    parts.length === 1
      ? parts[0]
      : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
  return `, and lose ${list}`;
};
const noOneLeftBehind = (l: number) =>
  `Moving All onto a challenge: hikers who fail aren’t sent back${nolbLess(l)}.`;
const nolbChanged = (l: number): string => {
  if (at(NO.resources, l) !== at(NO.resources, l - 1)) {
    return `and ${plural(at(NO.resources, l), 'less resource', 'less resources')}`;
  }
  if (at(NO.appetite, l) !== at(NO.appetite, l - 1)) {
    return `and ${at(NO.appetite, l)} less Appetite`;
  }
  return `and lose ${at(NO.energy, l)} less Energy`;
};
const xpShare = (l: number) => {
  const share = at(PW.noOneLeftBehindII.xpShare, l);
  return share >= 1 ? 'all its XP' : share === 0.5 ? 'half its XP' : `${pct(share)} of its XP`;
};
const noOneLeftBehindII = (l1: number, l2: number) =>
  `${noOneLeftBehind(l1)} Hikers who fail a challenge Wink moved them to still get ${xpShare(l2)}.`;

// ── Prepared Wink: Scout (Always Prepared, II, III, IV) ─────────────────────

const AP = PW.alwaysPrepared;
const apEnergy = (l: number) => `${at(AP.energy, l)} Energy`;
const alwaysPrepared = (l: number) =>
  `Once a day, for ${apEnergy(l)}, Wink reveals a challenge on a connected tile. It doesn’t use his turn.`;
/** "Once a day", "Twice a day", "Once a phase" (Always Prepared II's levels). */
const apOften = (l: number) => {
  const once = atOf(AP.once, l);
  const uses = at(AP.uses, l);
  const per = once === 'phase' ? 'a phase' : 'a day';
  return `${uses === 2 ? 'Twice' : uses === 1 ? 'Once' : `${uses} times`} ${per}`;
};
const alwaysPreparedII = (l1: number, l2: number) =>
  `${apOften(l2)}, for ${apEnergy(l1)}, Wink reveals a challenge on a connected tile, and its Tier. It doesn’t use his turn.`;
const apReach = (l: number) => {
  const reach = at(AP.reach, l);
  return reach <= 1 ? 'on the tiles next to him' : `within ${reach} tiles`;
};
const alwaysPreparedIII = (l1: number, l2: number, l3: number) =>
  `${alwaysPreparedII(l1, l2)} It reveals every challenge ${apReach(l3)}.`;
const apLower = (l: number) =>
  `A ${pct(at(AP.lower, l))} chance to lower each challenge it reveals by a Tier.`;
const alwaysPreparedIV = (l1: number, l2: number, l3: number, l4: number) =>
  `${alwaysPreparedIII(l1, l2, l3)} ${apLower(l4)}`;

// ── Prepared Wink: Crafter (Follows the Instructions, II, III, IV) ──────────

const FI = PW.followsInstructions;
const drops = (n: number) => (n === 1 ? 'its last resource' : `its last ${n} resources`);
const ftiQuality = (tier: 1 | 2 | 3) => `+${FI.quality[tier - 1]} Quality`;
const fti = (tier: 1 | 2 | 3) => {
  const drop = FI.drops[tier - 1] ?? 0;
  const head = `Items Wink crafts from a blueprint are ${ftiQuality(tier)}`;
  return drop > 0 ? `${head}, and the blueprint’s recipe drops ${drops(drop)}.` : `${head}.`;
};
const learnOne = (tier: 1 | 2 | 3) => `Learn a random Tier ${ROMAN[tier]} blueprint.`;
/** The repeat levels: each one learns a blueprint of the tier he doesn't know. */
const repeats = (tier: 1 | 2 | 3): StepLevel[] =>
  Array.from({ length: FI.repeats }, () => lv(`${fti(tier)} ${learnOne(tier)}`, learnOne(tier)));
const TOOL_RESOURCE = `Items he crafts from blueprints are always Quality ${FI.topQuality}, and using a tool gives him a random resource.`;
const FTI_IV = `Wink’s blueprint recipes drop their last ${FI.drops[2]} resources. ${TOOL_RESOURCE}`;

// ── The trees ──────────────────────────────────────────────────────────────

const counts = (values: readonly unknown[]) => values.length;

export const TREES_DEC9: readonly HikerTrees[] = [
  {
    hikerId: 'nathan',
    // TODO(wyatt): 58 §27, Claude's call: Extrovert.
    moraleType: 'extrovert',
    trees: [
      tree('nathan-entertainer', 'entertainer', [
        nathanEntertainer(1, 'Singer', {
          step: 'new',
          kind: 'usable',
          uses: '1 per day',
          text: singer(1),
          levels: levelsFrom(counts(SI.energy), singer, singerChanged),
        }),
        nathanEntertainer(2, 'Choir', {
          step: 'upgrade',
          kind: 'usable',
          upgrades: S.singer,
          text: fromLevels([S.singer], ([ls]) => choir(ls!, 1)),
          changed: ['for each human there (Nathan too)'],
          levels: [
            lv(
              fromLevels([S.singer], ([ls]) => choir(ls!, 2)),
              HAPPY,
            ),
          ],
        }),
        nathanEntertainer(3, 'Singer III', {
          step: 'upgrade',
          kind: 'usable',
          upgrades: S.choir,
          text: fromLevels([S.singer, S.choir], ([ls, lc]) => singerIII(ls!, lc!, 1)),
          changed: [REACHES],
          levels: levelsFrom(
            counts(N.singerIII.luck),
            (l) => fromLevels([S.singer, S.choir], ([ls, lc]) => singerIII(ls!, lc!, l)),
            (l) => (l === 2 ? `and gives them ${singerLuck(l)} for a phase` : singerLuck(l)),
          ),
        }),
      ]),
      tree('nathan-hardy', 'hardy', [
        nathanHardy(1, 'Strong Starter', {
          step: 'new',
          kind: 'passive',
          text: strongStarter(1),
          levels: levelsFrom(counts(SS.energy), strongStarter, ssChanged),
        }),
        nathanHardy(2, 'Strong Starter II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: S.strongStarter,
          text: fromLevels([S.strongStarter], ([l1]) => strongStarterII(l1!, 1)),
          changed: [`what he crafts or scavenges there is ${ssQuality(1)}`],
          levels: levelsFrom(
            counts(SS2.quality),
            (l) => fromLevels([S.strongStarter], ([l1]) => strongStarterII(l1!, l)),
            ssIIChanged,
          ),
        }),
        nathanHardy(3, 'Strong Starter III', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: S.strongStarterII,
          text: fromLevels([S.strongStarter, S.strongStarterII], ([l1, l2]) =>
            strongStarterIII(l1!, l2!, 1),
          ),
          changed: [ssThird(1)],
          levels: levelsFrom(
            SS3.everywhereAt,
            (l) =>
              fromLevels([S.strongStarter, S.strongStarterII], ([l1, l2]) =>
                strongStarterIII(l1!, l2!, l),
              ),
            ssIIIChanged,
          ),
        }),
      ]),
      tree('nathan-smith', 'smith', [
        nathanSmith(1, 'Software Engineer', {
          step: 'new',
          kind: 'passive',
          text: softwareEngineer(1),
          levels: levelsFrom(counts(SE.quality), softwareEngineer, seChanged),
        }),
        nathanSmith(2, 'Software Engineer II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: S.softwareEngineer,
          text: fromLevels([S.softwareEngineer], ([l1]) => softwareEngineerII(l1!, 1)),
          changed: [seSwap(1)],
          levels: levelsFrom(
            counts(N.softwareEngineerII.chance),
            (l) => fromLevels([S.softwareEngineer], ([l1]) => softwareEngineerII(l1!, l)),
            (l) => pct(at(N.softwareEngineerII.chance, l)),
          ),
        }),
        nathanSmith(3, 'Software Engineer III', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: S.softwareEngineerII,
          text: fromLevels([S.softwareEngineer, S.softwareEngineerII], ([l1, l2]) =>
            softwareEngineerIII(l1!, l2!, 1),
          ),
          changed: [seIII(1)],
          levels: levelsFrom(
            counts(SE3.higher),
            (l) =>
              fromLevels([S.softwareEngineer, S.softwareEngineerII], ([l1, l2]) =>
                softwareEngineerIII(l1!, l2!, l),
              ),
            seIIIChanged,
          ),
        }),
      ]),
    ],
  },
  {
    hikerId: 'mitchell',
    // TODO(wyatt): 58 §27, Claude's call: Homebody.
    moraleType: 'homebody',
    trees: [
      tree('mitchell-challenger', 'challenger', [
        mitchellChallenger(1, 'Soccer Player', {
          step: 'new',
          kind: 'passive',
          text: soccerPlayer(1),
          levels: levelsFrom(counts(SP.appetite), soccerPlayer, spChanged),
        }),
        mitchellChallenger(2, 'Soccer Player II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: S.soccerPlayer,
          text: fromLevels([S.soccerPlayer], ([l1]) => soccerPlayerII(l1!, 1)),
          changed: [`and after beating a ${spTier(1)} challenge, he gets another action`],
          levels: levelsFrom(
            counts(MI.soccerPlayerII.fromTier),
            (l) => fromLevels([S.soccerPlayer], ([l1]) => soccerPlayerII(l1!, l)),
            spTier,
          ),
        }),
        mitchellChallenger(3, 'Soccer President', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: S.soccerPlayerII,
          text: fromLevels([S.soccerPlayer, S.soccerPlayerII], ([l1, l2]) =>
            soccerPresident(l1!, l2!, 1),
          ),
          changed: [ON_TILE],
          levels: [
            lv(
              fromLevels([S.soccerPlayer, S.soccerPlayerII], ([l1, l2]) =>
                soccerPresident(l1!, l2!, 2),
              ),
              ANYWHERE,
            ),
          ],
        }),
      ]),
      tree('mitchell-moneymaker', 'moneymaker', [
        mitchellMoneymaker(1, 'Customer Service Voice', {
          step: 'new',
          kind: 'passive',
          text: customerService(1),
          levels: levelsFrom(
            counts(MI.customerService.less),
            customerService,
            (l) => `${csvLess(l)} less`,
          ),
        }),
        mitchellMoneymaker(2, 'Customer Service Voice II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: S.customerService,
          text: fromLevels([S.customerService], ([l1]) => customerServiceII(l1!, 1)),
          changed: [ITEMS_TOO],
          levels: [
            lv(
              fromLevels([S.customerService], ([l1]) => customerServiceII(l1!, 2)),
              'and blueprints',
            ),
          ],
        }),
        mitchellMoneymaker(3, 'Knows a Guy', {
          step: 'new',
          kind: 'passive',
          text: knowsAGuy(1),
          levels: levelsFrom(counts(MI.knowsAGuy.refreshes), knowsAGuy, (l) =>
            l === 2 ? `and ${kagRefreshes(l)} at every merchant` : kagRefreshes(l),
          ),
        }),
      ]),
      tree('mitchell-chef', 'chef', [
        mitchellChef(1, 'Wine Tasting', {
          step: 'new',
          kind: 'grant',
          text: wineTasting(1),
          levels: levelsFrom(counts(WT.quality), wineTasting, wtChanged),
        }),
        mitchellChef(2, 'Wine Tasting II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: S.wineTasting,
          text: fromLevels([S.wineTasting], ([l1]) => wineTastingII(l1!, 1)),
          changed: [wtSells(1)],
          levels: levelsFrom(
            counts(MI.wineTastingII.caps),
            (l) => fromLevels([S.wineTasting], ([l1]) => wineTastingII(l1!, l)),
            wtSells,
          ),
        }),
        mitchellChef(3, 'Wine Tasting III', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: S.wineTastingII,
          text: fromLevels([S.wineTasting, S.wineTastingII], ([l1, l2]) =>
            wineTastingIII(l1!, l2!, 1),
          ),
          changed: [wtIII(1)],
          levels: levelsFrom(
            counts(WT3.morale),
            (l) =>
              fromLevels([S.wineTasting, S.wineTastingII], ([l1, l2]) =>
                wineTastingIII(l1!, l2!, l),
              ),
            wtIIIChanged,
          ),
        }),
      ]),
    ],
  },
  {
    hikerId: 'leah',
    // TODO(wyatt): 58 §27, Claude's call: Ambivert.
    moraleType: 'ambivert',
    trees: [
      tree('leah-follower', 'follower', [
        leahFollower(1, 'Short', { step: 'new', kind: 'passive', text: SHORT }),
        // TODO(wyatt): 58 §3, Claude's call: Tiny starts on, like every switch but Minigame Master.
        leahFollower(2, 'Tiny', {
          step: 'new',
          kind: 'toggle',
          on: tinyOn(1),
          off: TINY_OFF,
          levels: Array.from({ length: counts(L.tiny.chance) - 1 }, (_, i) =>
            lvt(tinyOn(i + 2), TINY_OFF, pct(at(L.tiny.chance, i + 2))),
          ),
        }),
        leahFollower(3, 'Short II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: S.short,
          text: shortII(1),
          changed: [NOT_HER_TURN],
          levels: [lv(shortII(2), AFTER_TURN), lv(shortII(3), ANOTHER)],
        }),
      ]),
      tree('leah-support', 'support', [
        leahSupport(1, 'Chiropractic Assistant', {
          step: 'new',
          kind: 'usable',
          uses: '1 per biome',
          text: chiropractic(1),
          levels: levelsFrom(counts(CA.energy), chiropractic, caEnergy),
        }),
        leahSupport(2, 'Chiropractic Assistant II', {
          step: 'upgrade',
          kind: 'usable',
          upgrades: S.chiropractic,
          uses: '1 per day',
          text: fromLevels([S.chiropractic], ([l1]) => chiropracticII(l1!, 1)),
          changed: [caOnce(1)],
          levels: levelsFrom(
            counts(CA.once),
            (l) => fromLevels([S.chiropractic], ([l1]) => chiropracticII(l1!, l)),
            caOnce,
          ),
        }),
        leahSupport(3, 'Chiropractic Assistant III', {
          step: 'upgrade',
          kind: 'usable',
          upgrades: S.chiropracticII,
          text: fromLevels([S.chiropractic, S.chiropracticII], ([l1, l2]) =>
            chiropracticIII(l1!, l2!, 1),
          ),
          changed: [HERSELF],
          levels: [
            lv(
              fromLevels([S.chiropractic, S.chiropracticII], ([l1, l2]) =>
                chiropracticIII(l1!, l2!, 2),
              ),
              EVERYONE,
            ),
          ],
        }),
      ]),
      tree('leah-entertainer', 'entertainer', [
        leahEntertainer(1, 'Acts of Service', {
          step: 'new',
          kind: 'usable',
          text: actsOfService(1),
          levels: levelsFrom(counts(AS.morale), actsOfService, asChanged),
        }),
        leahEntertainer(2, 'Acts of Service II', {
          step: 'upgrade',
          kind: 'usable',
          upgrades: S.actsOfService,
          uses: '1 per day',
          text: fromLevels([S.actsOfService], ([l1]) => actsOfServiceII(l1!, 1)),
          changed: [`It doesn’t use her turn, but ${asOnce(1)}.`],
          levels: levelsFrom(
            counts(AS.once),
            (l) => fromLevels([S.actsOfService], ([l1]) => actsOfServiceII(l1!, l)),
            asOnce,
          ),
        }),
        leahEntertainer(3, 'Acts of Service III', {
          step: 'upgrade',
          kind: 'usable',
          upgrades: S.actsOfServiceII,
          text: fromLevels([S.actsOfService, S.actsOfServiceII], ([l1, l2]) =>
            actsOfServiceIII(l1!, l2!, 1),
          ),
          changed: ['It’s free'],
          levels: [
            lv(
              fromLevels([S.actsOfService, S.actsOfServiceII], ([l1, l2]) =>
                actsOfServiceIII(l1!, l2!, 2),
              ),
              OTHERS,
            ),
          ],
        }),
      ]),
    ],
  },
  {
    hikerId: 'preparedWink',
    // 58 §4: Grandpa Wink's morale type.
    moraleType: 'ambivert',
    trees: [
      tree('preparedWink-leader', 'leader', [
        winkLeader(1, 'Coming Prepared', {
          step: 'new',
          kind: 'passive',
          text: comingPrepared(1),
          levels: levelsFrom(counts(CP.appetite), comingPrepared, cpChanged),
        }),
        winkLeader(2, 'Coming Prepared II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: S.comingPrepared,
          text: fromLevels([S.comingPrepared], ([l1]) => comingPreparedII(l1!, 1)),
          changed: [`Landing on a minigame challenge, ${cpFree(1)}.`],
          levels: levelsFrom(
            counts(PW.comingPreparedII.free),
            (l) => fromLevels([S.comingPrepared], ([l1]) => comingPreparedII(l1!, l)),
            cpFree,
          ),
        }),
        winkLeader(3, 'No One Left Behind', {
          step: 'new',
          kind: 'passive',
          text: noOneLeftBehind(1),
          levels: levelsFrom(counts(NO.energy), noOneLeftBehind, nolbChanged),
        }),
        winkLeader(4, 'No One Left Behind II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: S.noOneLeftBehind,
          text: fromLevels([S.noOneLeftBehind], ([l1]) => noOneLeftBehindII(l1!, 1)),
          changed: [`Hikers who fail a challenge Wink moved them to still get ${xpShare(1)}.`],
          levels: [
            lv(
              fromLevels([S.noOneLeftBehind], ([l1]) => noOneLeftBehindII(l1!, 2)),
              xpShare(2),
            ),
          ],
        }),
      ]),
      tree('preparedWink-scout', 'scout', [
        winkScout(1, 'Always Prepared', {
          step: 'new',
          kind: 'usable',
          uses: '1 per day',
          text: alwaysPrepared(1),
          levels: levelsFrom(counts(AP.energy), alwaysPrepared, apEnergy),
        }),
        winkScout(2, 'Always Prepared II', {
          step: 'upgrade',
          kind: 'usable',
          upgrades: S.alwaysPrepared,
          uses: '1 per day',
          text: fromLevels([S.alwaysPrepared], ([l1]) => alwaysPreparedII(l1!, 1)),
          changed: ['and its Tier'],
          levels: levelsFrom(
            counts(AP.once),
            (l) => fromLevels([S.alwaysPrepared], ([l1]) => alwaysPreparedII(l1!, l)),
            apOften,
          ),
        }),
        winkScout(3, 'Always Prepared III', {
          step: 'upgrade',
          kind: 'usable',
          upgrades: S.alwaysPreparedII,
          text: fromLevels([S.alwaysPrepared, S.alwaysPreparedII], ([l1, l2]) =>
            alwaysPreparedIII(l1!, l2!, 1),
          ),
          changed: [`It reveals every challenge ${apReach(1)}.`],
          levels: levelsFrom(
            counts(AP.reach),
            (l) =>
              fromLevels([S.alwaysPrepared, S.alwaysPreparedII], ([l1, l2]) =>
                alwaysPreparedIII(l1!, l2!, l),
              ),
            apReach,
          ),
        }),
        winkScout(4, 'Always Prepared IV', {
          step: 'upgrade',
          kind: 'usable',
          upgrades: S.alwaysPreparedIII,
          text: fromLevels(
            [S.alwaysPrepared, S.alwaysPreparedII, S.alwaysPreparedIII],
            ([l1, l2, l3]) => alwaysPreparedIV(l1!, l2!, l3!, 1),
          ),
          changed: [apLower(1)],
          levels: levelsFrom(
            counts(AP.lower),
            (l) =>
              fromLevels(
                [S.alwaysPrepared, S.alwaysPreparedII, S.alwaysPreparedIII],
                ([l1, l2, l3]) => alwaysPreparedIV(l1!, l2!, l3!, l),
              ),
            (l) => pct(at(AP.lower, l)),
          ),
        }),
      ]),
      tree('preparedWink-crafter', 'crafter', [
        winkCrafter(1, 'Follows the Instructions', {
          step: 'new',
          kind: 'passive',
          text: fti(1),
          levels: repeats(1),
        }),
        winkCrafter(2, 'Follows the Instructions II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: S.followsInstructions,
          text: fti(2),
          changed: [ftiQuality(2), `and the blueprint’s recipe drops ${drops(FI.drops[1]!)}`],
          levels: repeats(2),
        }),
        winkCrafter(3, 'Follows the Instructions III', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: S.followsInstructionsII,
          text: fti(3),
          changed: [ftiQuality(3), drops(FI.drops[2]!)],
          levels: repeats(3),
        }),
        winkCrafter(4, 'Follows the Instructions IV', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: S.followsInstructionsIII,
          text: FTI_IV,
          changed: [TOOL_RESOURCE],
        }),
      ]),
    ],
  },
];
