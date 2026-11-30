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
const momTrekker = step('mom-trekker');
const gdogChef = step('gdog-chef');
const gdogCrafter = step('gdog-crafter');
const gdogTrekker = step('gdog-trekker');
const winkLeader = step('wink-leader');
const winkArchitect = step('wink-architect');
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

const LP = B.leashPuller;
const ET = B.experiencedTraveler;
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
  const one = (tier: number, roman: string, name: string, upgrades?: string): TrailStep =>
    at3(tier as 1 | 2 | 3, name, {
      step: upgrades ? 'upgrade' : 'new',
      kind: 'passive',
      ...(upgrades ? { upgrades } : {}),
      text: `${who} can craft Tier ${roman} ${what} at ${limit(QL[0]!)}.`,
      levels: [
        lv(`${who} can craft Tier ${roman} ${what} at ${limit(QL[1]!)}.`, limit(QL[1]!)),
        lv(`${who} can craft Tier ${roman} ${what} at ${limit(QL[2]!)}.`, limit(QL[2]!)),
      ],
    });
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
          on: 'As Leash Puller.',
          off: leashOff(at(LP.offChance, 1)),
          changed: [leashOff(at(LP.offChance, 1))],
          levels: [2, 3, 4].map((l) =>
            lvt('As Leash Puller.', leashOff(at(LP.offChance, l)), pct(at(LP.offChance, l))),
          ),
        }),
        finnLeader(3, 'Leash Puller III', {
          step: 'upgrade',
          kind: 'toggle',
          upgrades: 'finn-leader-t2',
          on: 'As Leash Puller II. Finn can also bring hikers who already acted.',
          off: 'As Leash Puller II. Finn can also bring hikers who already acted.',
          changed: ['Finn can also bring hikers who already acted.'],
          levels: [2, 3].map((l) => {
            const t = `As Leash Puller II. Finn can also bring hikers who already acted, and each has a ${pct(at(LP.actionBack, l))} chance to get their action back.`;
            return lvt(t, t, pct(at(LP.actionBack, l)));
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
          text: 'As Whatcha Up To?, and being brought along doesn’t use Finn’s action.',
          changed: ['being brought along doesn’t use Finn’s action'],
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
          text: `As Garbage Connoisseur, and crafting food gets ${at(GB.flips, 1)} more flip.`,
          changed: [`${at(GB.flips, 1)} more flip`],
          levels: [
            lv(
              `As Garbage Connoisseur, and crafting food gets ${at(GB.flips, 2)} more flips.`,
              `${at(GB.flips, 2)} more flips`,
            ),
          ],
        }),
        ellieChef(3, 'Garbage Connoisseur III', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'ellie-chef-t2',
          text: 'As Garbage Connoisseur II, and Ellie can make Tier II food.',
          changed: ['Tier II food'],
          levels: [lv('As Garbage Connoisseur II, and Ellie can make Tier III food.', 'Tier III')],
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
          text: 'As Furrager, and every Fur Ellie gets from scavenging comes with 1 more.',
          changed: ['comes with 1 more'],
          levels: [2, 3].map((l) =>
            lv(
              `As Furrager, and every Fur Ellie gets from scavenging comes with 1 more, and a ${pct(at(B.furragerII.extra, l))} chance of 1 more on top.`,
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
          text: 'As Singer, and it reaches every hiker on the tiles next to Ellie too.',
          changed: ['the tiles next to Ellie'],
          levels: [
            lv(
              `As Singer, and it reaches the tiles next to Ellie too. Everyone it reaches gets +${SG.luck} Luck for a phase.`,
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
      tree('mom-support', 'support', [
        momSupport(1, 'Dog Mom', {
          step: 'new',
          kind: 'passive',
          text: 'When a Dog scavenges on Mom’s tile, she gains a random resource from one of the tile’s nodes.',
        }),
        momSupport(2, 'Agility Class', {
          step: 'new',
          kind: 'usable',
          uses: '1 per day',
          text: `For ${B.agilityClass.energy} Energy, a Dog on Mom’s tile gets another action this phase.`,
        }),
        momSupport(3, 'Agility Class II', {
          step: 'upgrade',
          kind: 'usable',
          upgrades: 'mom-support-t2',
          uses: '1 per day',
          text: 'A Dog on Mom’s tile gets another action this phase. No Energy.',
          changed: ['No Energy.'],
        }),
      ]),
      tree('mom-merchant', 'merchant', [
        momMerchant(1, 'MBA', {
          step: 'new',
          kind: 'passive',
          text: 'Caps are more likely when Mom scavenges.',
        }),
        momMerchant(2, 'MBA II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'mom-merchant-t1',
          text: `Caps are more likely, and Caps cards she finds give ${B.mba.capsBonus} more Caps.`,
          changed: [`and Caps cards she finds give ${B.mba.capsBonus} more Caps`],
        }),
        momMerchant(3, 'MBA III', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'mom-merchant-t2',
          text: `Caps are more likely, and Caps cards she finds give ${B.mba.capsBonus} more Caps. Caps cards in her scavenge are kept automatically, and she still picks another card.`,
          changed: [
            'Caps cards in her scavenge are kept automatically, and she still picks another card.',
          ],
        }),
      ]),
      tree('mom-trekker', 'trekker', [
        momTrekker(1, 'Wanderlust', {
          step: 'new',
          kind: 'passive',
          text: `Moving alone, a ${pct(ET.alone[1])} chance it costs Mom no Appetite.`,
        }),
        momTrekker(2, 'Wanderlust II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'mom-trekker-t1',
          text: `Moving alone, a ${pct(ET.alone[2])} chance it costs Mom no Appetite; brought along, ${pct(ET.brought[2])}.`,
          changed: [pct(ET.alone[2]), `brought along, ${pct(ET.brought[2])}`],
        }),
        momTrekker(3, 'Wanderlust III', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'mom-trekker-t2',
          text: `Moving alone, a ${pct(ET.alone[3])} chance it costs Mom no Appetite; brought along, never. +${ET.morale} Morale each move.`,
          changed: ['brought along, never', `+${ET.morale} Morale each move`],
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
          text: `As Efficient Crafter, and crafting gets ${at(EC.flips, 1)} more flip.`,
          changed: [`${at(EC.flips, 1)} more flip`],
          levels: [
            lv(
              `As Efficient Crafter, and crafting gets ${at(EC.flips, 2)} more flips.`,
              `${at(EC.flips, 2)} more flips`,
            ),
          ],
        }),
        gdogCrafter(3, 'Efficient Crafter III', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'gdog-crafter-t2',
          text: `As Efficient Crafter II, and items Gdog crafts get +${at(EC.quality, 1)} Quality (at most 5).`,
          changed: [`+${at(EC.quality, 1)} Quality`],
          levels: [
            lv(
              `As Efficient Crafter II, and items Gdog crafts get +${at(EC.quality, 2)} Quality (at most 5).`,
              `+${at(EC.quality, 2)} Quality`,
            ),
          ],
        }),
      ]),
      tree('gdog-trekker', 'trekker', [
        gdogTrekker(1, 'Short', {
          step: 'new',
          kind: 'passive',
          text: `Moving alone costs Gdog ${B.short.discount} less Appetite. −1 item slot.`,
        }),
        gdogTrekker(2, 'Short II', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'gdog-trekker-t1',
          text: `As Short, and being brought along costs her ${B.short.discount} less too. The item slot comes back.`,
          changed: ['being brought along costs her', 'The item slot comes back.'],
        }),
        gdogTrekker(3, 'Short III', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'gdog-trekker-t2',
          text: `As Short II, and the hiker leading a Move All that brings Gdog gains ${B.short.leaderAppetite} Appetite. +1 item slot.`,
          changed: [`gains ${B.short.leaderAppetite} Appetite`, '+1 item slot'],
        }),
      ]),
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
          text: 'As Lead the Way, and hikers Wink brings along don’t use their action.',
          changed: ['don’t use their action'],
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
        'wink-architect',
        'architect',
        crafts(winkArchitect, 'Wink', 'shelters', [
          'Artisan Architect',
          'Experienced Architect',
          'Master Architect',
        ]),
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
          text: `As Prepper, and each challenge Wink reveals has a ${pct(at(B.prepperII.lower, 1))} chance to drop a tier, never below I.`,
          changed: [`${pct(at(B.prepperII.lower, 1))} chance to drop a tier`],
          levels: [
            lv(
              'As Prepper, and each challenge Wink reveals drops a tier, never below I.',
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
          text: `As Rain Lover, and in weather all XP Wyatt earns is ×${1 + at(RL.xpPercent, 1) / 100}.`,
          changed: [`×${1 + at(RL.xpPercent, 1) / 100}`],
          levels: [
            lv(
              `As Rain Lover, and in weather all XP Wyatt earns is ×${1 + at(RL.xpPercent, 2) / 100}.`,
              `×${1 + at(RL.xpPercent, 2) / 100}`,
            ),
            lv(
              `As Rain Lover, and in weather all XP the whole party earns is ×${1 + at(RL.xpPercent, 3) / 100}.`,
              'the whole party',
            ),
          ],
        }),
        wyattNaturalist(3, 'Rain Lover III', {
          step: 'upgrade',
          kind: 'grant',
          upgrades: 'wyatt-naturalist-t2',
          text: 'As Rain Lover II, and Wyatt learns the Weather Totem blueprint. He can craft it whatever his craft tier.',
          changed: ['the Weather Totem blueprint'],
        }),
      ]),
      tree('wyatt-daredevil', 'daredevil', [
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
          text: 'As Rule Changer. When Wyatt lands on a minigame challenge, the first Prepare slot is free.',
          changed: ['the first Prepare slot is free'],
          levels: [
            {
              text: 'As Rule Changer. When Wyatt lands on a minigame challenge, the first two Prepare slots are free.',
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
          text: `As Game Sight, up to ${GS.reach[1]} tiles away.`,
          changed: [`up to ${GS.reach[1]} tiles away`],
          levels: [
            {
              text: `As Game Sight, up to ${GS.reach[2]} tiles away.`,
              changed: [`up to ${GS.reach[2]} tiles away`],
            },
          ],
        }),
        wyattScout(3, 'Game Sight III', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'wyatt-scout-t2',
          text: 'As Game Sight II, and it reveals cost cards too.',
          changed: ['and it reveals cost cards too'],
          levels: [
            {
              text: 'As Game Sight II, and it reveals cost cards and opportunities too.',
              changed: ['and opportunities'],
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
          on: `As Alpha Dog, and each hiker Cody brings onto a challenge has a ${pct(at(B.alphaDogII.skip, 1))} chance not to face it.`,
          off: 'As Alpha Dog.',
          changed: [`${pct(at(B.alphaDogII.skip, 1))} chance not to face it`],
          levels: [
            ...[2, 3].map((l) =>
              lvt(
                `As Alpha Dog, and each hiker Cody brings onto a challenge has a ${pct(at(B.alphaDogII.skip, l))} chance not to face it.`,
                'As Alpha Dog.',
                pct(at(B.alphaDogII.skip, l)),
              ),
            ),
            lvt(
              `As Alpha Dog, and Cody faces a challenge he leads onto alone, for ${B.alphaDogII.aloneEnergy} Energy. The others skip it.`,
              'As Alpha Dog.',
              'faces a challenge he leads onto alone',
            ),
          ],
        }),
        codyLeader(3, 'Alpha Dog III', {
          step: 'upgrade',
          kind: 'toggle',
          upgrades: 'cody-leader-t2',
          on: 'As Alpha Dog II, and when hikers on Cody’s tile would get injuries or Bleeding, Cody takes 1 injury instead.',
          off: 'As Alpha Dog II.',
          changed: ['Cody takes 1 injury instead'],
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
          text: 'As Water Dog, and moving onto a tile with a River node costs Cody no Appetite for himself.',
          changed: ['costs Cody no Appetite for himself'],
        }),
        codyNaturalist(3, 'Water Dog III', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'cody-naturalist-t2',
          text: 'As Water Dog II, and scavenging a tile with a River node costs Cody no Energy.',
          changed: ['costs Cody no Energy'],
          levels: [
            lv(
              'As Water Dog II, and scavenging a tile with a River node costs Cody no Energy. His first River scavenge each day doesn’t use his action.',
              'doesn’t use his action',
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
          text: 'As Tank Butt, and bringing hikers who haven’t acted costs no extra Appetite.',
          changed: ['costs no extra Appetite'],
        }),
        shermanLeader(3, 'Tank Butt III', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'sherman-leader-t2',
          text: `As Tank Butt II, and each hiker he brings who already acted has a ${pct(at(B.tankButtIII.action, 1))} chance to get another action.`,
          changed: [`${pct(at(B.tankButtIII.action, 1))} chance to get another action`],
          levels: [2, 3].map((l) =>
            lv(
              `As Tank Butt II, and each hiker he brings who already acted has a ${pct(at(B.tankButtIII.action, l))} chance to get another action.`,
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
          text: `As Trespasser, and moving alone, a ${pct(at(B.trespasserII.skip, 1))} chance not to set off the challenge where he lands.`,
          changed: [`${pct(at(B.trespasserII.skip, 1))} chance not to set off the challenge`],
          levels: [2, 3].map((l) =>
            lv(
              `As Trespasser, and moving alone, a ${pct(at(B.trespasserII.skip, l))} chance not to set off the challenge where he lands.`,
              pct(at(B.trespasserII.skip, l)),
            ),
          ),
        }),
        shermanTrekker(3, 'Trespasser III', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'sherman-trekker-t2',
          text: 'As Trespasser II, and his Move All can cross where there’s no line too, bringing the others.',
          changed: ['his Move All can cross where there’s no line too'],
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
          text: 'As Day Napper, and he can Sleep in the Afternoon too, for the same Energy.',
          changed: ['in the Afternoon too'],
          levels: [
            lv(
              `As Day Napper, and he can Sleep in the Afternoon too, for +${at(B.dayNapper.afternoonExtra, 2)} more.`,
              `+${at(B.dayNapper.afternoonExtra, 2)} more`,
            ),
          ],
        }),
        shermanHardy(3, 'Day Napper III', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'sherman-hardy-t2',
          text: `As Day Napper II, and after sleeping in the day he’s Refreshed for ${at(B.dayNapperIII.phases, 1)} phase.`,
          changed: ['Refreshed'],
          levels: [
            lv(
              `As Day Napper II, and after sleeping in the day he’s Refreshed for ${at(B.dayNapperIII.phases, 2)} phases.`,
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
          text: `As Wanderer, and leaving a tile she shares for a tile with nobody on it costs ${B.wanderer.discount} less Appetite.`,
          changed: [`costs ${B.wanderer.discount} less Appetite`],
        }),
        pearlTrekker(3, 'Wanderer III', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'pearl-trekker-t2',
          text: 'As Wanderer II, and that move doesn’t use her action (once a phase).',
          changed: ['doesn’t use her action'],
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
          text: 'As Pirate, on a tile with any node.',
          changed: ['any node'],
        }),
        pearlScavenger(3, 'Pirate III', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'pearl-scavenger-t2',
          text: `As Pirate II, and items Pearl finds by scavenging are always Quality ${at(B.pirateIII.quality, 1)}.`,
          changed: [`always Quality ${at(B.pirateIII.quality, 1)}`],
          levels: [
            lv(
              `As Pirate II, and items Pearl finds by scavenging are always Quality ${at(B.pirateIII.quality, 2)}.`,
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
          text: `As Pharaoh, and while its Luck is on she sees ${B.pharaoh.cards} more card when scavenging.`,
          changed: [`${B.pharaoh.cards} more card`],
        }),
        pearlEntertainer(3, 'Pharaoh III', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'pearl-entertainer-t2',
          text: `As Pharaoh II, and while its Luck is on every hiker on her tile gets +${B.pharaoh.luck} Luck too.`,
          changed: ['every hiker on her tile'],
          levels: [
            lv(
              `As Pharaoh II, and while its Luck is on every hiker on her tile gets +${B.pharaoh.luck} Luck too, and Pearl gets +${B.pharaoh.luckII}.`,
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
          on: 'Beggar.',
          off: 'Beggar, but she gains Energy instead of Appetite.',
          changed: ['Energy instead of Appetite'],
        }),
        scarletHardy(3, 'Beggar III', {
          step: 'upgrade',
          kind: 'toggle',
          upgrades: 'scarlet-hardy-t2',
          on: 'Beggar II, and whatever Scarlet gains by begging, Cody and Duke on her tile gain too.',
          off: 'Beggar II (Energy), and whatever Scarlet gains by begging, Cody and Duke on her tile gain too.',
          changed: ['Cody and Duke on her tile gain too'],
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
          text: 'As Red Pack, and being brought along by Cody or Duke doesn’t use Scarlet’s action.',
          changed: ['doesn’t use Scarlet’s action'],
          levels: [
            lv('As Red Pack II, and she’s Energized for a phase.', 'Energized for a phase'),
            lv('As Red Pack II, and she’s Refreshed for a phase.', 'Refreshed for a phase'),
            lv(
              'As Red Pack II, and she’s Refreshed for a phase and Motivated for a day.',
              'Motivated for a day',
            ),
          ],
        }),
        scarletFollower(3, 'Red Pack III', {
          step: 'upgrade',
          kind: 'passive',
          upgrades: 'scarlet-follower-t2',
          text: 'As Red Pack II, with anyone’s Move All, not just Cody’s or Duke’s.',
          changed: ['anyone’s Move All'],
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
