/**
 * The real roster (docs/design/07-characters.md, Phase 10b): every character
 * and variant, all unlocked for now. Each one is a HikerSetup the engine can
 * start a run with, plus what the screens need: title, roles (classes, main
 * first), the hidden difficulty, the real-life households for the Family
 * sort, the portrait and the starting bag.
 *
 * Ids are the 07-characters.md ids that special and unique traits name as
 * their owners (src/content/traits/special.ts).
 */
import { BALANCE } from '../config/balance';
import type { HikerSetup, StartingBag } from '../engine/newGame';
import type { ClassId, Family, SlotType, TraitSetting } from '../engine/types';
import { DESIGNED_HIKERS } from './trails/trees';

/** Real-life families, for the selection screen's Family sort ("household" in code). */
export type HouseholdId = 'elmers' | 'brooks' | 'sherman' | 'leichty' | 'holiday' | 'other';

export interface RosterHiker extends HikerSetup {
  characterId: string;
  /** Shown under the name in capitals and quotes; none yet for Ben, Mindy and most variants. */
  title?: string;
  /** One of the 10 available from the start. */
  starter?: true;
  /**
   * WIP (Phase 10.7; 49-tutorial-gallery-and-rewards.md, section 3): no Skill
   * Trails yet, so they can't be picked, not even with a key. A WIP hiker
   * keeps their data as it is until their trees come (10.7b). Worked out from
   * the trees, so they become Locked (and keyable) when their trees land.
   */
  wip?: true;
  /** A variant: the hiker it's a version of. */
  variantOf?: string;
  /**
   * A human hiker's voice recordings (36-phase-12b.md, section 10; Wyatt's
   * list, Nov 28). A variant uses its base hiker's.
   */
  voice?: 'man' | 'woman';
  /** How hard they are to play well, 1–10. Never shown in the game. */
  difficulty: number;
  /**
   * Their real-life families, in the order the Family sort lists them. A
   * variant is Other unless it's given one (the holiday hikers: Holiday).
   */
  households: readonly HouseholdId[];
  /** The file in public/assets/portraits/, or none yet. */
  portrait?: string;
  startingBag: StartingBag;
}

/** "T leader", "M location:river/mountain", "T/U -" (open). */
function slots(...specs: string[]): HikerSetup['slots'] {
  return specs.map((spec) => {
    const [type = 'W', written = '-'] = spec.split(' ');
    if (written === '-') return { type: type as SlotType, traitId: null };
    const [traitId = '', set] = written.split(':');
    const [x, y] = set ? set.split('/') : [];
    const setting: TraitSetting | undefined = x ? { x, ...(y ? { y } : {}) } : undefined;
    return { type: type as SlotType, traitId, ...(setting ? { setting } : {}) };
  });
}

type Entry = Omit<RosterHiker, 'id' | 'characterId' | 'households'> & {
  households?: readonly HouseholdId[];
};

function hiker(
  id: string,
  name: string,
  family: Family,
  classes: ClassId[],
  rest: Omit<Entry, 'name' | 'family' | 'classes'>,
): RosterHiker {
  return { id, characterId: id, name, family, classes, households: [], ...rest } as RosterHiker;
}

/**
 * No starting kit (29-core-loop.md, section 7, Nov 27): hikers start with
 * nothing, and the packing machine is the whole start. Blueprints and the
 * holiday hikers' Presents stay.
 */
const NO_KIT: StartingBag = {};

/** In the roster's order: the 10 starters first, then families, then the variants. */
const ENTRIES: RosterHiker[] = [
  // ── Starters (07-characters.md, "Roster") ──
  // Nov 26 evening: Scout in place of Smith (26-fixes-and-wyatt-trees.md, section 5.3).
  hiker('wyatt', 'Wyatt', 'human', ['naturalist', 'challenger', 'scout'], {
    voice: 'man',
    title: 'Rain Hiker',
    starter: true,
    // Phase 10.7: Skill Trails (src/content/trails/trees.ts) in place of slots.
    slots: [],
    difficulty: 6,
    portrait: 'wyatt',
    startingBag: NO_KIT,
  }),
  hiker('mom', 'Mom', 'human', ['controller', 'moneymaker', 'packer'], {
    voice: 'woman',
    title: 'Doesn’t Like Photos',
    starter: true,
    // Phase 10.7: Skill Trails (src/content/trails/trees.ts) in place of slots.
    slots: [],
    difficulty: 3,
    portrait: 'mom',
    startingBag: { blueprints: { count: 1, tier: 1 } },
  }),
  hiker('ellie', 'Ellie', 'dog', ['chef', 'scavenger', 'entertainer'], {
    title: 'Fluffy Not Fat',
    starter: true,
    // Phase 10.7: Skill Trails (src/content/trails/trees.ts) in place of slots.
    slots: [],
    difficulty: 5,
    portrait: 'ellie',
    startingBag: NO_KIT,
  }),
  hiker('finn', 'Finn', 'dog', ['leader', 'follower', 'scavenger'], {
    title: 'The Follower',
    starter: true,
    // Phase 10.7: Skill Trails (src/content/trails/trees.ts) in place of slots.
    slots: [],
    difficulty: 3,
    portrait: 'finn',
    startingBag: NO_KIT,
  }),
  hiker('gdog', 'Gdog', 'human', ['chef', 'crafter', 'tailor'], {
    voice: 'woman',
    title: 'The Tiny',
    starter: true,
    // Phase 10.7: Skill Trails (src/content/trails/trees.ts) in place of slots.
    slots: [],
    difficulty: 2,
    portrait: 'gdog',
    startingBag: { blueprints: { count: 2, tier: 1, type: 'food' } },
  }),
  // Dec 9 (58, section 8): Architect in place of Packer.
  hiker('grandpaWink', 'Grandpa Wink', 'human', ['leader', 'smith', 'architect'], {
    voice: 'man',
    title: 'Always Prepared',
    starter: true,
    // Phase 10.7: Skill Trails (src/content/trails/trees.ts) in place of slots.
    slots: [],
    difficulty: 3,
    portrait: 'wink',
    startingBag: NO_KIT,
  }),
  hiker('cody', 'Cody', 'dog', ['leader', 'hardy', 'naturalist'], {
    title: 'The King Red',
    starter: true,
    // Phase 12c: Skill Trails instead of trait slots (38-hiker-trees.md).
    slots: [],
    difficulty: 4,
    portrait: 'cody',
    // Phase 10.6: dillRolls is switched off, so Trail Mix (Quality rolls as before).
    startingBag: NO_KIT,
  }),
  hiker('grandpaSherman', 'Grandpa Sherman', 'human', ['leader', 'trekker', 'hardy'], {
    voice: 'man',
    title: 'Probably Trespassing',
    starter: true,
    slots: [],
    difficulty: 5,
    portrait: 'sherman',
    startingBag: NO_KIT,
  }),
  hiker('pearl', 'Pearl', 'dog', ['trekker', 'scavenger', 'support'], {
    title: 'The Pirate',
    starter: true,
    slots: [],
    difficulty: 4,
    portrait: 'pearl',
    startingBag: NO_KIT,
  }),
  hiker('brutus', 'Brutus', 'dog', ['crafter', 'scavenger', 'jack'], {
    title: 'Doesn’t Know Where He Is',
    starter: true,
    // Phase 12e: Skill Trails instead of trait slots (42-phase-12e.md, section 20).
    slots: [],
    difficulty: 2,
    portrait: 'brutus',
    startingBag: NO_KIT,
  }),

  // ── Dogs ──
  hiker('duke', 'Duke', 'dog', ['naturalist', 'scout', 'packer'], {
    title: 'The Middle Red',
    // Phase 12e: Skill Trails instead of trait slots (42-phase-12e.md, section 20).
    slots: [],
    difficulty: 3,
    portrait: 'duke',
    startingBag: NO_KIT,
  }),
  hiker('scarlet', 'Scarlet', 'dog', ['entertainer', 'hardy', 'follower'], {
    title: 'The Bossy Red',
    slots: [],
    difficulty: 4,
    portrait: 'scarlet',
    startingBag: NO_KIT,
  }),
  // Phase 12g (44-phase-12g.md, section 13): Skill Trails in place of slots.
  hiker('hershal', 'Hershal', 'dog', ['support', 'academic', 'entertainer'], {
    title: 'The Wise Old Man',
    slots: [],
    difficulty: 3,
    portrait: 'hershal',
    startingBag: NO_KIT,
  }),
  hiker('sinjon', 'Sinjon', 'dog', ['hardy', 'naturalist', 'support'], {
    title: 'Tough and Fluff',
    slots: [],
    difficulty: 3,
    portrait: 'sinjon',
    startingBag: NO_KIT,
  }),
  hiker('kai', 'Kai', 'dog', ['support', 'packer', 'controller'], {
    title: 'Crazy Like His Dad',
    // Dec 5 (48-hikers-games-and-gallery.md, section 4.1): Skill Trails in place of slots.
    slots: [],
    difficulty: 4,
    portrait: 'kai',
    // Phase 10.6: citroDrink is switched off, so Trail Mix (Quality rolls as before).
    startingBag: NO_KIT,
  }),
  hiker('bossGracie', 'Boss & Gracie', 'dog', ['scavenger'], {
    title: 'Danger Duo',
    duo: ['Boss', 'Gracie'],
    // Dec 5 (48, section 4.2): Skill Trails in place of slots, two Scavenger paths.
    slots: [],
    difficulty: 8,
    portrait: 'boss-and-gracie',
    startingBag: NO_KIT,
  }),

  // ── Plush ──
  // Dec 7, part 3 (55-medium-fixes-caps-and-the-shop.md, section 26): Skill Trails in place
  // of slots; classes are their paths' classes, in order.
  hiker('pepper', 'Pepper', 'plush', ['trekker', 'hardy'], {
    title: 'The Troublemaker',
    slots: [],
    difficulty: BALANCE.trails.pepper.difficulty,
    portrait: 'pepper',
    startingBag: NO_KIT,
  }),
  hiker('goldie', 'Goldie', 'plush', ['support', 'crafter'], {
    title: 'The Golden',
    slots: [],
    difficulty: BALANCE.trails.goldie.difficulty,
    portrait: 'goldie',
    startingBag: NO_KIT,
  }),

  // ── Cats ──
  hiker('loki', 'Loki', 'cat', ['leader', 'naturalist', 'hardy'], {
    title: 'The Mean',
    // Dec 5 (48, section 4.3): Skill Trails in place of slots.
    slots: [],
    difficulty: 5,
    portrait: 'loki',
    startingBag: NO_KIT,
  }),
  hiker('coco', 'Coco', 'cat', ['hardy', 'support'], {
    title: 'The Cat',
    // Dec 5 (48-hikers-games-and-gallery.md, section 4): Skill Trails in place of slots.
    slots: [],
    difficulty: 4,
    portrait: 'coco',
    startingBag: NO_KIT,
  }),
  hiker('muffin', 'Muffin', 'cat', ['scavenger', 'hardy'], {
    title: 'The Cat',
    // Dec 6 (52-gallery-dodge-biome-games-and-muffin.md, section 8): Skill Trails in place of slots.
    slots: [],
    difficulty: BALANCE.trails.muffin.difficulty,
    portrait: 'muffin',
    // TODO(wyatt): 52 §8, Claude's call: no kit, like Coco, now he's no longer a Crafter.
    startingBag: NO_KIT,
  }),

  // ── Humans ──
  hiker('catie', 'Catie', 'human', ['hardy', 'crafter', 'academic'], {
    voice: 'woman',
    title: 'The Artist',
    // Phase 12g (44-phase-12g.md, section 13): Skill Trails in place of slots.
    slots: [],
    difficulty: 4,
    portrait: 'catie',
    startingBag: { blueprints: { count: 1, tier: 1 } },
  }),
  hiker('melissa', 'Melissa', 'human', ['controller', 'trekker'], {
    voice: 'woman',
    title: 'The Bossy',
    // Dec 5 (48-hikers-games-and-gallery.md, section 4): Skill Trails in place of slots.
    slots: [],
    difficulty: 6,
    portrait: 'melissa',
    startingBag: NO_KIT,
  }),
  // Dec 9 (58-hikers-unlocks-and-crafters.md, section 3): Skill Trails in place of slots.
  hiker('leah', 'Leah', 'human', ['follower', 'support', 'entertainer'], {
    voice: 'woman',
    title: 'The Short One',
    slots: [],
    difficulty: 6,
    portrait: 'leah',
    startingBag: NO_KIT,
  }),
  hiker('erin', 'Erin', 'human', ['architect', 'crafter', 'support'], {
    voice: 'woman',
    // TODO(wyatt): 77 §13, Erin keeps the title with Modern Art Erin on the roster.
    title: 'Modern Art',
    // Phase 12g (44-phase-12g.md, section 13): Skill Trails in place of slots.
    slots: [],
    difficulty: 4,
    portrait: 'erin',
    startingBag: { blueprints: { count: 1, tier: 1, type: 'shelter' } },
  }),
  hiker('jackson', 'Jackson', 'human', ['scavenger', 'naturalist'], {
    voice: 'man',
    title: 'The Nature Knower',
    // Dec 5 (48-hikers-games-and-gallery.md, section 4): Skill Trails in place of slots.
    slots: [],
    difficulty: 3,
    portrait: 'jackson',
    startingBag: NO_KIT,
  }),
  // Her Wine Expert path is Chef since Dec 21 (77, section 3).
  hiker('anni', 'Anni', 'human', ['chef', 'trekker'], {
    voice: 'woman',
    title: 'The Traveler',
    // Phase 12g (44-phase-12g.md, section 13): Skill Trails in place of slots.
    slots: [],
    difficulty: 5,
    portrait: 'anni',
    startingBag: NO_KIT,
  }),
  // Dec 9 (58, section 2): Skill Trails in place of slots.
  hiker('mitchell', 'Mitchell', 'human', ['challenger', 'moneymaker', 'chef'], {
    voice: 'man',
    title: 'Cat Lover',
    slots: [],
    difficulty: 5,
    portrait: 'mitchell',
    startingBag: NO_KIT,
  }),
  // Dec 9 (58, section 1): Skill Trails in place of slots.
  hiker('nathan', 'Nathan', 'human', ['entertainer', 'hardy', 'smith'], {
    voice: 'man',
    title: 'The Singer',
    slots: [],
    difficulty: 4,
    portrait: 'nathan',
    startingBag: NO_KIT,
  }),
  hiker('ben', 'Ben', 'human', ['challenger', 'hardy', 'smith'], {
    voice: 'man',
    // Dec 5 (48-hikers-games-and-gallery.md, section 4): Skill Trails in place of slots.
    slots: [],
    difficulty: 3,
    portrait: 'ben',
    startingBag: NO_KIT,
  }),
  // Dec 7, part 3 (55-medium-fixes-caps-and-the-shop.md, section 26): Skill Trails in place
  // of slots; classes are her paths' classes, in order.
  hiker('mindy', 'Mindy', 'human', ['leader', 'smith', 'support'], {
    voice: 'woman',
    slots: [],
    difficulty: BALANCE.trails.mindy.difficulty,
    portrait: 'mindy',
    startingBag: NO_KIT,
  }),
  hiker('madeline', 'Madeline', 'human', ['support', 'academic', 'follower'], {
    voice: 'woman',
    title: 'The Crazy Therapist',
    // Dec 5 (48-hikers-games-and-gallery.md, section 4): Skill Trails in place of slots.
    slots: [],
    difficulty: 4,
    portrait: 'madeline',
    // Phase 10.6: wine is switched off, so Trail Mix (Quality rolls as before).
    startingBag: NO_KIT,
  }),

  // ── Variants (07-characters.md, "Variants") ──
  // The costume portraits fit the whole costume, so they aren't on the others' head scale
  // (holiday-hikers-2): drawn as they are, never rescaled.
  hiker('followerFinn', 'Follower Finn', 'dog', ['scavenger'], {
    variantOf: 'finn',
    slots: slots('T follower', 'U copydog', 'U forager', 'M extrinsic'),
    difficulty: 3,
    portrait: 'follower-finn',
    startingBag: NO_KIT,
  }),
  hiker('agilityFinn', 'Agility Finn', 'dog', ['trekker', 'challenger', 'moneymaker'], {
    variantOf: 'finn',
    // Dec 5 (48-hikers-games-and-gallery.md, section 4): Skill Trails in place of slots.
    slots: [],
    difficulty: 4,
    portrait: 'agility-finn',
    startingBag: NO_KIT,
  }),
  hiker('ellieDevourer', 'Ellie the Devourer', 'dog', ['hardy'], {
    variantOf: 'ellie',
    // TODO(wyatt): the table says Glutton; a Dog gets its Dog name, Human Food (like Cody).
    slots: slots('T humanFood', 'U leadStomach', 'U garbageGut', 'M foody'),
    difficulty: 4,
    portrait: 'devourer-ellie',
    startingBag: NO_KIT,
  }),
  hiker('noseworkEllie', 'Nosework Ellie', 'dog', ['scavenger', 'chef', 'scout'], {
    variantOf: 'ellie',
    // Dec 5 (48-hikers-games-and-gallery.md, section 4): Skill Trails in place of slots.
    slots: [],
    difficulty: 6,
    portrait: 'nosework-ellie',
    startingBag: NO_KIT,
  }),
  // Dec 9 (58, section 4): Skill Trails in place of slots.
  hiker('preparedWink', 'Prepared Wink', 'human', ['leader', 'scout', 'crafter'], {
    variantOf: 'grandpaWink',
    slots: [],
    difficulty: 3,
    portrait: 'prepared-wink',
    startingBag: NO_KIT,
  }),
  // Dec 7, part 3 (55, section 26): Skill Trails in place of slots.
  hiker('graduateMom', 'Graduate Mom', 'human', ['academic', 'moneymaker', 'packer'], {
    variantOf: 'mom',
    slots: [],
    difficulty: BALANCE.trails.graduateMom.difficulty,
    portrait: 'graduate-mom',
    startingBag: NO_KIT,
  }),
  // Dec 21 (77-new-hikers-citro-tub-and-sounds.md, section 1): Skill Trails in place of
  // Singer, Liberal, Show Girl and Caring (their traits stay for anyone else who has them).
  hiker('showqueenGdog', 'Showqueen Gdog', 'human', ['academic', 'chef', 'entertainer'], {
    variantOf: 'gdog',
    slots: [],
    difficulty: 7,
    portrait: 'showqueen-gdog',
    startingBag: NO_KIT,
  }),
  // Dec 7, part 3 (55, section 26): Skill Trails in place of slots; Scout since Dec 9 (58, section 5).
  hiker('wywee', 'Wywee', 'human', ['trekker', 'controller', 'scout'], {
    voice: 'man',
    variantOf: 'wyatt',
    slots: [],
    difficulty: BALANCE.trails.wywee.difficulty,
    portrait: 'wywee',
    startingBag: NO_KIT,
  }),
  // Dec 21 (77, section 2): an Erin variant with Wyatt's art. Her voice is Erin's (a woman's).
  hiker('modernArtErin', 'Modern Art Erin', 'human', ['scout', 'moneymaker', 'crafter'], {
    variantOf: 'erin',
    slots: [],
    difficulty: BALANCE.trails.modernArtErin.difficulty,
    portrait: 'modern-art-erin',
    startingBag: NO_KIT,
  }),

  // ── Holiday hikers (07-characters.md, "Holiday hikers"): variants in their own Holiday group ──
  hiker('grammyClause', 'Grammy Clause', 'human', ['crafter', 'support'], {
    title: 'The Festive',
    variantOf: 'gdog',
    households: ['holiday'],
    slots: slots('U giftWrapper', 'U downTheChimney', 'U checkingItTwice', 'M seasonOfGiving'),
    difficulty: 6,
    portrait: 'grammy-clause',
    startingBag: { presents: 2 },
  }),
  hiker('lelf', 'Lelf', 'human', ['crafter', 'support'], {
    title: 'The Little Helper',
    variantOf: 'leah',
    households: ['holiday'],
    slots: slots('T short', 'U toyMaker', 'U spareParts', 'M holidaySpirit'),
    difficulty: 4,
    portrait: 'lelf',
    startingBag: { blueprints: { count: 1, tier: 1, type: 'tool' } },
  }),
  hiker('grinch', 'Grinch', 'dog', ['scavenger', 'jack'], {
    title: 'The Grumpy',
    variantOf: 'ellie',
    households: ['holiday'],
    slots: slots('U choosy', 'U twoSizesTooSmall', 'T/U wreckTheHalls', 'M bahHumbug'),
    difficulty: 5,
    portrait: 'grinch',
    startingBag: { presents: 1 },
  }),
  hiker('redolf', 'Redolf', 'dog', ['leader', 'scout'], {
    title: 'The Rednose Retriever',
    variantOf: 'cody',
    households: ['holiday'],
    slots: slots('T rednose', 'U treatSniffer', 'U presentMuncher', 'M holidaySpirit'),
    difficulty: 4,
    portrait: 'redolf',
    startingBag: NO_KIT,
  }),
];

/**
 * The Family sort's groups (07-characters.md, "Sorting the hiker selection
 * screen"; holiday-hikers-2): each household's ribbon color and its hikers in
 * order. A variant is Other unless it's given a household (the holiday
 * hikers' Holiday); everyone else not listed is Other too.
 */
export const HOUSEHOLDS: readonly {
  id: HouseholdId;
  name: string;
  color: string;
  members: readonly string[];
}[] = [
  {
    id: 'elmers',
    name: 'Elmers',
    color: '#B5543A',
    members: [
      'wyatt',
      'mom',
      'ellie',
      'finn',
      'cody',
      'duke',
      'scarlet',
      'hershal',
      'sinjon',
      'brutus',
    ],
  },
  {
    id: 'brooks',
    name: 'Brooks',
    color: '#3D7EA6',
    members: ['mom', 'gdog', 'grandpaWink', 'pepper', 'melissa', 'muffin', 'coco'],
  },
  {
    id: 'sherman',
    name: 'Sherman',
    color: '#D08A2E',
    members: ['grandpaSherman', 'pearl', 'kai', 'catie', 'mitchell', 'nathan', 'madeline'],
  },
  {
    id: 'leichty',
    name: 'Leichty',
    color: '#4E8F5A',
    members: ['erin', 'jackson', 'anni', 'bossGracie'],
  },
  {
    id: 'holiday',
    name: 'Holiday',
    color: '#A8233A',
    members: ['grammyClause', 'lelf', 'grinch', 'redolf'],
  },
  { id: 'other', name: 'Other', color: '#6B6F78', members: [] },
];

/**
 * A hiker's households: the ones they're given (the holiday hikers), or the
 * ones listing them. A variant only has the households it's given, so the
 * family groups stay the real family; anyone in none is Other.
 */
function householdsOf(h: RosterHiker): HouseholdId[] {
  if (h.households.length) return [...h.households];
  if (h.variantOf) return ['other'];
  const found = HOUSEHOLDS.filter((g) => g.members.includes(h.id)).map((g) => g.id);
  return found.length ? found : ['other'];
}

export const ROSTER: readonly RosterHiker[] = ENTRIES.map((h) => ({
  ...h,
  households: householdsOf(h),
  ...(DESIGNED_HIKERS.includes(h.id) ? {} : { wip: true as const }),
}));

/** Is this hiker playable at all? Only the hikers with Skill Trails (not WIP). Keys are hikerLocks.ts. */
export const isPlayable = (id: string): boolean => {
  const h = ROSTER_BY_ID.get(id);
  return !!h && !h.wip;
};

export const ROSTER_BY_ID: ReadonlyMap<string, RosterHiker> = new Map(ROSTER.map((h) => [h.id, h]));

/** The hiker a variant is based on, or the hiker itself. */
export const baseOf = (id: string): string => ROSTER_BY_ID.get(id)?.variantOf ?? id;

/**
 * No cloning (07-characters.md, "Variants"): a hiker can't join if they, their
 * base hiker or another of their variants is already in the party. Returns
 * who's in the way, or undefined when they can join.
 */
export function blockedBy(party: readonly string[], id: string): string | undefined {
  const base = baseOf(id);
  return party.find((other) => other !== id && baseOf(other) === base);
}

export const canJoin = (party: readonly string[], id: string): boolean =>
  isPlayable(id) && !party.includes(id) && !blockedBy(party, id);

/**
 * A new hike's party until the player picks one (the debug panel's "new
 * game"): the first four starters. TODO(wyatt): first guess.
 */
export const DEFAULT_PARTY: readonly RosterHiker[] = ROSTER.filter(
  (h) => h.starter && !h.wip,
).slice(0, 4);

/** Whose recordings a hiker's voice plays: a man's or woman's, or their family's. */
export type VoiceKind = 'man' | 'woman' | 'dog' | 'cat' | 'plush';

/**
 * A hiker's voice (36-phase-12b.md, section 10): dogs, cats and plush use
 * their family; a human uses the roster's (a variant, its base hiker's), or
 * none when the roster doesn't say.
 */
export function voiceOf(hiker: { characterId?: string; family: Family }): VoiceKind | null {
  if (hiker.family !== 'human') return hiker.family;
  const id = hiker.characterId;
  if (!id) return null;
  return ROSTER_BY_ID.get(id)?.voice ?? ROSTER_BY_ID.get(baseOf(id))?.voice ?? null;
}
