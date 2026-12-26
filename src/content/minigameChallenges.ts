/**
 * Challenges played as minigames.
 *
 * - **The 49 minigame challenges** (docs/design/24-challenges-reset.md,
 *   section 4, and the four quick games of 30-quick-minigames.md): one per game, named after it or with a name of its own
 *   ("___ Attack!" for each Dodge animal). When a game has versions, the
 *   tile decides which one plays (Trail Blocked! is a fallen tree on a
 *   Forest tile, a rockslide on a Mountain one). Each plays at the tile's
 *   tier from its "From" tier on. Failing costs its punishment (section 2),
 *   with the shortfall penalty (47, section 1.2); "passing" challenges send failed hikers back first.
 * - **The pop-up** (`MinigameChallenge`): what the challenge pop-up shows,
 *   for a challenge on a tile or a game in the testing tab.
 *
 * Every node, "From" tier, punishment and name here is the design's first
 * guess. TODO(wyatt): pick them after playtesting.
 */
import { asset } from '../config/assets';
import { BALANCE } from '../config/balance';
import type { ChallengeDef, Effect, MinigameCard } from '../engine/challenges/types';
import { item, type Option } from '../minigames/prepare';
import type { MinigameSettings, Tier } from '../minigames/types';
import { F, M, R, W, P, Y, ch, cond, fromTier, listed, lose, upToTier } from './cardBuilders';

export interface MinigameChallenge {
  id: string;
  name: string;
  /**
   * An opportunity game (47-opportunities-and-new-challenges.md, section 5):
   * the pop-up says OPPORTUNITY, and nobody fails.
   */
  kind?: 'opportunity';
  /** I to V (the minigames' tiers, 15-challenge-tiers.md). */
  tier: Tier;
  /** Who takes part ("WHOLE PARTY", or the hikers on the tile), top right of the banner. */
  who: string;
  /** In italic, under the poster (none for a test challenge). */
  flavor: string;
  /** A plain line under it: who sits this one out ("Alpha Dog: Pearl sits this one out."). */
  note?: string;
  /** An extreme space's tag on the poster: "EXTREME · +3 TIERS" (49, section 7). */
  tag?: string;
  /** Its poster (2:3), when Wyatt has painted one; otherwise its art for now, cropped. */
  poster?: string;
  /**
   * The minigame it plays (src/minigames/catalog.ts), and the settings it
   * plays with (in a hike, `hikers` too: who plays, as the Gallery passes it).
   */
  minigame: string;
  settings?: Readonly<MinigameSettings>;
  /** The game, as the pop-up shows it. */
  game: { name: string; line: string; chip?: string };
  /**
   * Prepare options the challenge adds to its game's (20-challenge-popup.md,
   * section 4.7): Gun Bear Attack!'s SKIP IT. They join the game's cost cards.
   */
  options?: readonly Option[];
  /** What failing costs, as the pop-up shows it (none for a test challenge). */
  ifHit: readonly { who: 'each' | 'everyone'; label: string; value: string }[];
  /**
   * The first Prepare slots filled cost nothing, and whose gift that is
   * (Rule Changer II; 26-fixes-and-wyatt-trees.md, section 5.2).
   */
  free?: { count: number; who: string };
}

/**
 * The pop-up for a minigame in the testing tab when it has no challenge of
 * its own yet (11-minigames-puzzles.md, "Testing tab"): the game's name in
 * the banner, the tier picked, an empty poster frame, no flavor and no stakes.
 */
export function testChallenge(
  game: { id: string; name: string; baseGame: string; description: string },
  tier: Tier,
): MinigameChallenge {
  return {
    id: `test-${game.id}`,
    name: game.name,
    tier,
    who: 'Whole party',
    flavor: '',
    minigame: game.id,
    game: { name: game.name, line: game.description },
    ifHit: [],
  };
}

// ── The 59 minigame challenges ──────────────────────────────────────────────

/** SKIP IT: two cans of Bear Spray get the party past the bear without playing. */
const SKIP_IT: Option = {
  id: 'skip',
  title: 'SKIP IT',
  color: 'red',
  accepts: item('bearSpray'),
  need: 2,
  label: 'SKIP IT',
  short: 'SKIP',
  note: 'get past without playing',
  max: 1,
  param: 'prep.skip',
  step: 1,
  skip: true,
};

/** A minigame challenge in the list: no cost (the game decides), its punishment, its art for now. */
function mg(input: {
  name: string;
  /** The old id of a card renamed to its poster's title (49, section 8.2). */
  id?: string;
  /** Its art for now in assets/challenges/ (none yet: a plain panel). */
  artFile?: string;
  from: 1 | 2 | 3;
  nodes: ChallengeDef['nodes'];
  gates?: ChallengeDef['gates'];
  /** Only in these biomes (47, section 9.3). */
  biomes?: ChallengeDef['biomes'];
  game: MinigameCard;
  rolls?: ChallengeDef['rolls'];
  penalty: readonly Effect[];
  penaltyText: string;
  /** The card's own text, when Wyatt's words give one (52-game-text.md): the pop-up's flavor. */
  text?: string;
}): ChallengeDef {
  const card = listed({
    name: input.name,
    ...(input.id ? { id: input.id } : {}),
    art: !!input.artFile,
    ...(input.artFile ? { artFile: input.artFile } : {}),
    tier: input.from,
    nodes: input.nodes,
    ...(input.gates ? { gates: input.gates } : {}),
    ...(input.biomes ? { biomes: input.biomes } : {}),
    scope: 'each',
    ...(input.rolls ? { rolls: input.rolls } : {}),
    cost: [],
    costText: [],
    penalty: input.penalty,
    penaltyText: [input.penaltyText],
    minigame: input.game,
  });
  if (input.text === undefined) return card;
  const out: ChallengeDef = { ...card, description: input.text };
  delete out.descriptionPlaceholder;
  return out;
}

const dodge = (animal: string, rest: Partial<MinigameCard> = {}): MinigameCard => ({
  game: 'dodge',
  settings: { animal },
  ...rest,
});

/** "1 injury from Tier III" in place of Bleeding below it. */
const BLEED_THEN_INJURY = [upToTier(P.bleeding, 2), fromTier(P.injury, 3)];

/**
 * A Fall (47-opportunities-and-new-challenges.md, section 2): a random
 * Buzzed, Clumsy, Dejected, Sluggish or Brain Fog for the tier's length.
 */
const FALL: Effect = { op: 'fall' };

/** Floor Is Lava's Burning: [2 / 2 / 3 / 3 / 4] stacks by tier (47, section 8.7). */
const LAVA = BALANCE.challenges.dec4.lavaBurning;
const LAVA_BURNING: readonly Effect[] = [
  upToTier(cond('burning', LAVA[2], 'phases'), 2),
  fromTier(upToTier(cond('burning', LAVA[4], 'phases'), 4), 3),
  fromTier(cond('burning', LAVA[5], 'phases'), 5),
];

export const MINIGAME_CHALLENGES: readonly ChallengeDef[] = [
  // ── Movement and dodging ──
  mg({
    name: 'Bee Attack!',
    artFile: 'bee-trouble',
    from: 1,
    nodes: [F, W],
    game: dodge('bees'),
    penalty: [P.energy],
    penaltyText: 'If failed: lose {x} Energy.',
  }),
  mg({
    name: 'Squirrel Attack!',
    artFile: 'squirrel-ambush',
    from: 1,
    nodes: [F],
    game: dodge('squirrels'),
    penalty: [P.bleeding],
    penaltyText: 'If failed: Bleeding for {y} phases.',
  }),
  mg({
    name: 'Ant Attack!',
    artFile: 'ants-are-marching',
    from: 1,
    nodes: [F, W],
    game: dodge('ants'),
    penalty: [P.category('food')],
    penaltyText: 'If failed: lose {x} Food (they carry it off).',
  }),
  mg({
    name: 'Eagle Attack!',
    artFile: 'majestic-eagle',
    from: 1,
    nodes: [M, W],
    // The Eagle at Tier I, Toupeeagle at II, Freeagle from III.
    game: dodge('eagle', {
      versions: [
        {
          upToTier: 1,
          name: 'Eagle Attack!',
          settings: { eagleVersion: 'eagle' },
          artFile: 'majestic-eagle',
        },
        {
          upToTier: 2,
          name: 'Toupee Eagle Attack!',
          settings: { eagleVersion: 'toupeeEagle' },
          artFile: 'toupee-eagle',
        },
        {
          name: 'God Fearin’ Freeagle Attack!',
          settings: { eagleVersion: 'freeagle' },
          artFile: 'freeagle',
        },
      ],
    }),
    penalty: [P.random],
    penaltyText: 'If failed: lose {x} random resources.',
  }),
  mg({
    name: 'Bobcat Attack!',
    artFile: 'bobcat',
    from: 2,
    nodes: [F, W],
    game: dodge('bobcat'),
    penalty: [P.injury],
    penaltyText: 'If failed: 1 injury.',
  }),
  mg({
    name: 'Bear Attack!',
    artFile: 'bear',
    from: 2,
    nodes: [F, W],
    // Armored at Level 3, which the Bear plays from Tier IV.
    game: dodge('bear', {
      versions: [{ fromTier: 4, settings: {}, artFile: 'armored-bear' }, { settings: {} }],
    }),
    // The injury first: it clears every bad condition, and the Bleeding is this card's own (95, section 2).
    penalty: [fromTier(P.injury, 3), P.bleeding],
    penaltyText: 'If failed: Bleeding for {y} phases; at Tier III and up, 1 injury too.',
  }),
  mg({
    name: 'Sword Bear Attack!',
    artFile: 'bear',
    from: 3,
    nodes: [F, W],
    game: dodge('swordBear'),
    penalty: [P.injury],
    penaltyText: 'If failed: 1 injury.',
  }),
  mg({
    // The old Bear Country (it keeps the poster and SKIP IT).
    name: 'Gun Bear Attack!',
    artFile: 'bear-with-a-gun',
    from: 3,
    nodes: [F, W],
    game: dodge('gunBear'),
    penalty: [P.injury, P.bleeding],
    penaltyText: 'If failed: 1 injury, and Bleeding for {y} phases.',
  }),
  mg({
    name: 'Stampede!',
    artFile: 'stampede',
    from: 3,
    nodes: [W],
    game: dodge('stampede'),
    penalty: [P.injury, P.random],
    penaltyText: 'If failed: 1 injury, and lose {x} random resources.',
  }),
  mg({
    name: 'Snow Leopard Attack!',
    artFile: 'snow-leopard',
    from: 3,
    nodes: 'any',
    gates: ['snow'],
    game: dodge('snowLeopard'),
    penalty: [P.injury],
    penaltyText: 'If failed: 1 injury.',
  }),
  mg({
    // Renamed to its poster's title; the id stays (49, section 8.2).
    name: 'Abominable Snowgirl Attack!',
    id: 'snowgirl-attack',
    artFile: 'abominable-snowgirl',
    from: 3,
    nodes: 'any',
    gates: ['snow'],
    game: dodge('snowgirl'),
    penalty: [P.injury, P.category('food')],
    penaltyText: 'If failed: 1 injury, and lose {x} Food (she eats your snacks).',
  }),
  mg({
    name: 'Stay on the Trail',
    artFile: 'winding-trail',
    from: 1,
    nodes: 'any',
    game: {
      game: 'trails',
      passing: true,
      versions: [
        {
          nodes: [F, W],
          name: 'Forest Trail',
          settings: { type: 'forest' },
          artFile: 'winding-trail',
        },
        {
          nodes: [R],
          name: 'Riverbank Trail',
          settings: { type: 'riverbank' },
          artFile: 'winding-trail',
        },
        {
          nodes: [M],
          upToTier: 2,
          name: 'Switchbacks Trail',
          settings: { type: 'switchbacks' },
          artFile: 'steep-switchbacks',
        },
        {
          nodes: [M],
          name: 'Ridgeline Trail',
          settings: { type: 'ridgeline' },
          artFile: 'sharp-wind',
        },
      ],
    },
    penalty: [P.back, P.energy],
    penaltyText: 'If failed: go back, and lose {x} Energy.',
  }),
  mg({
    name: 'Crossing',
    artFile: 'dangerous-current',
    from: 1,
    nodes: 'any',
    game: {
      game: 'crossing',
      passing: true,
      versions: [
        { nodes: [F, M], name: 'Traffic Crossing', settings: { version: 'road' } },
        { nodes: [R], name: 'River Crossing', settings: { version: 'river' } },
        { nodes: [W], name: 'Critter Crossing', settings: { version: 'critter' } },
      ],
    },
    penalty: [P.back, P.random],
    penaltyText: 'If failed: go back, and lose {x} random resources.',
  }),
  mg({
    name: 'Sketchy Bridge',
    artFile: 'cracked-bridge',
    from: 1,
    nodes: [R],
    game: { game: 'sketchyBridge', passing: true, hurt: [...BLEED_THEN_INJURY, FALL] },
    penalty: [P.back, { op: 'stat', stat: 'energy', delta: 1, lose: true }],
    penaltyText:
      'If failed: whoever breaks it gets Bleeding for {y} phases (1 injury from Tier III) and a Fall for {fall}. Those behind go back, and lose 1 Energy.',
  }),
  mg({
    name: 'Camp Cleanup',
    from: 1,
    nodes: [F, W],
    game: { game: 'campCleanup' },
    penalty: [P.random],
    penaltyText: 'If failed: lose {x} random resources.',
  }),
  mg({
    name: 'Rafting',
    artFile: 'flash-flood',
    from: 2,
    nodes: [R],
    game: { game: 'rafting', passing: true },
    penalty: [P.back, P.random],
    penaltyText: 'If failed: everyone goes back, and loses {x} random resources.',
  }),
  mg({
    name: 'Train!',
    artFile: 'train',
    from: 2,
    nodes: [F, M],
    game: { game: 'train', passing: true },
    penalty: [P.back, P.energy],
    penaltyText: 'If failed: go back, and lose {x} Energy.',
  }),
  mg({
    name: 'Rock Climb',
    artFile: 'group-climb',
    from: 2,
    nodes: [M],
    game: { game: 'rockClimb', passing: true, keepsPays: true },
    penalty: [P.back, FALL],
    penaltyText: 'If failed: go back, and a Fall for {fall} (each slip already cost 1 Energy).',
  }),
  mg({
    name: 'Falling Rocks',
    artFile: 'rockfall',
    from: 2,
    nodes: [M],
    game: { game: 'fallingRocks', passing: true },
    penalty: [P.back, ...BLEED_THEN_INJURY, FALL],
    penaltyText:
      'If failed: go back, Bleeding for {y} phases (1 injury from Tier III), and a Fall for {fall}.',
  }),

  // ── Puzzle and logic ──
  mg({
    // Renamed to its poster's title; the id stays (49, section 8.2).
    name: 'Broken Trail Sign',
    id: 'broken-trail-signs',
    from: 1,
    nodes: 'any',
    game: { game: 'traildle' },
    penalty: [P.energy],
    penaltyText: 'If failed: lose {x} Energy.',
  }),
  mg({
    name: 'False Trail Signs',
    artFile: 'false-trail-markers',
    from: 1,
    nodes: 'any',
    game: { game: 'fakeSigns' },
    penalty: [P.energy, cond('brainFog', 1, 'days')],
    penaltyText: 'If failed: lose {x} Energy, and Brain Fog for 1 day.',
  }),
  mg({
    name: 'Lost Trail',
    artFile: 'split-path',
    from: 1,
    nodes: [F, M],
    game: {
      game: 'findPath',
      versions: [
        { upToTier: 2, settings: { fog: 'off' }, artFile: 'split-path' },
        { settings: { fog: 'on' }, artFile: 'foggy-hollow' },
      ],
    },
    penalty: [P.energy],
    penaltyText: 'If failed: lose {x} Energy.',
  }),
  mg({
    name: 'Tangled Trails',
    from: 1,
    nodes: 'any',
    game: { game: 'trailMap' },
    penalty: [P.energy],
    penaltyText: 'If failed: lose {x} Energy.',
  }),
  mg({
    name: 'Torn Postcards',
    artFile: 'tourist-trap',
    from: 1,
    nodes: 'any',
    game: { game: 'picturePuzzle' },
    penalty: [P.random],
    penaltyText: 'If failed: lose {x} random resources.',
  }),
  mg({
    name: 'Cracked Pots',
    artFile: 'cracked-pots',
    from: 1,
    nodes: [R],
    game: { game: 'crackedPots' },
    penalty: [P.category('food')],
    penaltyText: 'If failed: lose {x} Food.',
  }),
  mg({
    name: 'Dog Waste Zone',
    artFile: 'dog-waste-zone',
    from: 1,
    nodes: [F, W],
    gates: ['dogOnTile'],
    game: { game: 'minefield', needs: 'dog' },
    penalty: [P.appetite, cond('nauseous', 1, 'days')],
    penaltyText: 'If failed: lose {x} Appetite, and Nauseous for 1 day.',
  }),
  mg({
    name: 'Torn Pack',
    artFile: 'torn-pack',
    from: 2,
    nodes: [F, W],
    game: { game: 'packItUp' },
    penalty: [P.random],
    penaltyText: 'If failed: lose {x} random resources.',
  }),
  mg({
    name: 'Thin Ice',
    artFile: 'thin-ice',
    from: 3,
    nodes: [R],
    gates: ['snow'],
    rolls: { soaked: Y(2, 3) },
    game: { game: 'thinIce', passing: true },
    penalty: [cond('soaked', 'soaked', 'phases'), P.energy],
    penaltyText: 'If failed: Soaked for {soaked} phases, and lose {x} Energy.',
  }),

  // ── Memory ──
  mg({
    name: 'Follow the Ranger',
    artFile: 'rangers-request',
    from: 1,
    nodes: 'any',
    game: { game: 'rememberPath' },
    penalty: [P.energy],
    penaltyText: 'If failed: lose {x} Energy.',
  }),
  mg({
    name: 'Snack Match',
    artFile: 'tummy-rumbling',
    from: 1,
    nodes: 'any',
    game: { game: 'memory' },
    penalty: [P.category('food')],
    penaltyText: 'If failed: lose {x} Food.',
  }),
  mg({
    name: 'Safari',
    artFile: 'handsome-boy',
    from: 1,
    nodes: [W],
    game: { game: 'safari' },
    penalty: [P.random],
    penaltyText: 'If failed: lose {x} random resources.',
  }),
  mg({
    name: 'Crossroads',
    artFile: 'split-path',
    from: 1,
    nodes: [F, M],
    // A whiteout in snow: only its art for now. TODO(wyatt): Crossroads has no whiteout version yet.
    game: {
      game: 'crossroads',
      versions: [{ snow: true, settings: {}, artFile: 'blinding-snow' }, { settings: {} }],
    },
    penalty: [P.energy],
    penaltyText: 'If failed: lose {x} Energy.',
  }),
  mg({
    name: 'Birdsong',
    artFile: 'warning-bird',
    from: 1,
    nodes: [F, R],
    game: { game: 'birdsong' },
    penalty: [P.energy],
    penaltyText: 'If failed: lose {x} Energy.',
  }),

  // ── Search ──
  mg({
    name: 'Snack Hunt',
    artFile: 'rocks-that-look-delicious',
    from: 1,
    nodes: 'any',
    game: { game: 'findObject' },
    penalty: [P.appetite],
    penaltyText: 'If failed: lose {x} Appetite.',
  }),
  mg({
    name: 'Spooky Ghost!',
    artFile: 'spooky-ghost',
    from: 1,
    nodes: [F, M],
    game: { game: 'spookyGhost' },
    penalty: [P.energy, cond('nightmares', 1, 'nights')],
    penaltyText: 'If failed: lose {x} Energy, and Nightmares for 1 night.',
  }),

  // ── Reaction and timing ──
  mg({
    name: 'Trail Blocked!',
    artFile: 'withered-forest',
    from: 1,
    nodes: 'any',
    game: {
      game: 'trailBlocks',
      passing: true,
      versions: [
        { nodes: [F], settings: { version: 'chop' }, artFile: 'withered-forest' },
        { nodes: [M], settings: { version: 'rockslide' }, artFile: 'rockslide' },
        { nodes: [R], settings: { version: 'river' }, artFile: 'beaver-dam' },
        { nodes: [W], settings: { version: 'animals' }, artFile: 'furry-pack' },
      ],
    },
    penalty: [P.back, P.energy],
    penaltyText: 'If failed: go back, and lose {x} Energy.',
  }),
  mg({
    name: 'Sleeping Bear',
    artFile: 'the-grim-sleeper',
    from: 1,
    nodes: [F, W],
    game: { game: 'sleepingBear', passing: true },
    penalty: [P.back, P.bleeding],
    penaltyText: 'If caught: go back, and Bleeding for {y} phases.',
  }),
  mg({
    name: 'Fly Block',
    artFile: 'flies',
    from: 1,
    nodes: [F, W],
    game: { game: 'flyBlock' },
    penalty: [P.appetite],
    penaltyText: 'If failed: lose {x} Appetite.',
  }),
  mg({
    name: 'Fly Swatter',
    artFile: 'mosquito-swarm',
    from: 1,
    nodes: [F, R],
    // Each fly that lands costs a bite of food; the fly limit fails the hiker,
    // who also loses the Energy (47, section 1.3). Wyatt's "1–3 Energy" at Tier I.
    // The engine reads the flies from the game's pays; the game's own default
    // fail cost isn't kept, so the punishment's Energy isn't paid twice.
    game: {
      game: 'flySwatter',
      versions: [{ nodes: [R], settings: {}, artFile: 'gnats' }, { settings: {} }],
      perFly: [{ op: 'loseBite' }],
    },
    rolls: { x: { roll: 'x', range: [1, 3] } },
    penalty: [P.energy],
    penaltyText:
      'Lose 1 bite on 1 food item for every fly that gets through. If {flies} get through, you fail: lose {x} Energy.',
  }),
  mg({
    name: 'Squirrel Theft',
    artFile: 'annoying-squirrel',
    from: 1,
    nodes: [F],
    game: { game: 'squirrelTheft', keepsPays: true },
    penalty: [],
    penaltyText: 'If failed: what it stole is lost.',
  }),
  mg({
    name: 'Raccoon Shuffle',
    artFile: 'shell-game',
    from: 1,
    nodes: [F, W],
    game: { game: 'raccoonShuffle', keepsPays: true },
    penalty: [],
    penaltyText:
      'If failed: the raccoon steals what’s on its card: resources, and from Tier II, Energy, Appetite or Morale.',
  }),
  mg({
    // Renamed to its poster's title; the id stays (49, section 8.2).
    name: 'Whaccoon!',
    id: 'whackoon',
    from: 1,
    nodes: [F, W],
    game: { game: 'whackoon' },
    penalty: [P.energy],
    penaltyText: 'If failed: lose {x} Energy.',
  }),
  mg({
    name: 'Trail Blazes',
    artFile: 'straight-path',
    from: 1,
    nodes: [F],
    game: { game: 'trailBlazes' },
    penalty: [P.energy, cond('bored', 1, 'days')],
    penaltyText: 'If failed: lose {x} Energy, and Bored for 1 day.',
  }),
  mg({
    // Renamed to its poster's title; the id stays (49, section 8.2).
    name: 'Size-Match Challenge',
    id: 'size-up',
    from: 1,
    nodes: 'any',
    game: { game: 'sizeUp' },
    penalty: [P.random],
    penaltyText: 'If failed: lose {x} random resources.',
  }),

  // The four quick games of Nov 27 (30-quick-minigames.md): the cost cards
  // with these names became these games, with the cards' art, nodes, "From"
  // tiers and punishments.
  mg({
    name: 'Incoming Bike!',
    artFile: 'incoming-bike',
    from: 1,
    nodes: [F, R],
    game: { game: 'incomingBike' },
    penalty: [P.back, P.random],
    penaltyText: 'If failed: go back, and lose {x} random resources (knocked loose).',
  }),
  mg({
    name: 'Wrong Turn',
    artFile: 'split-path',
    from: 1,
    nodes: [F, M],
    game: { game: 'wrongTurn', passing: true },
    penalty: [P.back, P.appetite],
    penaltyText: 'If failed: everyone goes back, and loses {x} Appetite.',
  }),
  mg({
    name: 'Fallen Branch',
    artFile: 'withered-forest',
    from: 2,
    nodes: [F],
    game: { game: 'fallenBranch', passing: true },
    penalty: [P.back, P.energy],
    penaltyText: 'If failed: everyone goes back, and loses {x} Energy.',
  }),
  mg({
    name: 'Snagged Pack',
    artFile: 'torn-pack',
    from: 1,
    nodes: [F, W],
    game: { game: 'snaggedPack' },
    penalty: [P.random],
    penaltyText: 'If failed: lose {x} random resources (they fall out).',
  }),

  // ── December 4 (47-opportunities-and-new-challenges.md, section 8; the words are 47-game-text.md's) ──
  // Nodes, tiers and punishments are first guesses for Wyatt to pick after playing. TODO(wyatt).
  mg({
    name: 'Rope Swing',
    from: 1,
    nodes: [F, R],
    game: { game: 'ropeSwing', passing: true },
    penalty: [P.back, FALL],
    penaltyText: 'If failed: go back, and a Fall for {fall}.',
  }),
  mg({
    name: 'Honey Beekout',
    from: 1,
    nodes: [F, W],
    // Each bee a hiker drops costs Energy, pass or fail (48, section 6.7).
    game: { game: 'beekout', keepsPays: true },
    penalty: [
      cond('allergies', BALANCE.challenges.dec4.beekoutAllergyDays, 'days', { node: 'tile' }),
    ],
    penaltyText: `Each bee you drop: lose ${BALANCE.minigames.beekout.energyPerDrop} Energy. If failed: Allergies for 1 day.`,
  }),
  mg({
    // Renamed to its poster's title; the id stays (49, section 8.2).
    name: 'Ants Line-Off',
    id: 'line-off',
    from: 1,
    nodes: [W, F],
    game: { game: 'lineOff' },
    penalty: [P.category('food')],
    penaltyText: 'If failed: the ants carry off {x} Food.',
  }),
  mg({
    name: 'Abandoned Ranger Station',
    from: 2,
    nodes: 'any',
    game: { game: 'creepyStation' },
    penalty: [...BLEED_THEN_INJURY],
    penaltyText: 'If caught: Bleeding for {y} phases (1 injury from Tier III).',
  }),
  mg({
    name: 'Rock Skipping',
    from: 1,
    nodes: [R],
    game: { game: 'rockSkipping' },
    penalty: [P.energy],
    penaltyText: 'If failed: lose {x} Energy.',
  }),
  mg({
    name: 'Coastal Cliff',
    from: 1,
    nodes: 'any',
    biomes: ['oregonCoast'],
    // Over the edge: a Fall instead, and they stay (section 8.6).
    game: { game: 'coastalCliff', passing: true, fall: [FALL] },
    penalty: [P.back, P.energy],
    penaltyText:
      'Short of the goal: go back, and lose {x} Energy. Over the edge: stay on this tile, with a Fall for {fall}.',
  }),
  mg({
    name: 'Floor Is Lava',
    from: 1,
    nodes: [M],
    biomes: ['lavaLands'],
    game: { game: 'floorIsLava', passing: true },
    penalty: [P.back, ...LAVA_BURNING],
    penaltyText: 'If the lava catches you: go back, and gain {burning} Burning.',
  }),

  // ── The reskins (section 9.1): the base game with new art and words ──
  mg({
    name: 'Rattlesnake',
    from: 1,
    nodes: [F, W],
    biomes: ['highDesert'],
    game: { game: 'sleepingBear', passing: true, settings: { skin: 'rattlesnake' } },
    penalty: [P.back, P.bleeding],
    penaltyText: 'If caught: go back, and Bleeding for {y} phases.',
  }),
  mg({
    name: 'Mosquito Swatter',
    artFile: 'mosquito-swarm',
    from: 1,
    nodes: [F, R],
    biomes: ['marshland'],
    // They bite you, not the food: 1 Energy for each that gets through.
    game: {
      game: 'flySwatter',
      settings: { skin: 'mosquito' },
      perFly: [lose('energy', 1)],
    },
    penalty: [P.appetite],
    penaltyText:
      'Lose 1 Energy for every mosquito that gets through. If {flies} get through, you fail: lose {x} Appetite.',
  }),
  mg({
    name: 'Fossil Dig',
    from: 1,
    nodes: 'any',
    biomes: ['paintedHills'],
    game: { game: 'findObject', settings: { skin: 'fossils' } },
    penalty: [P.appetite],
    penaltyText: 'If failed: lose {x} Appetite.',
  }),

  // ── December 5 (48-hikers-games-and-gallery.md, section 9; the words are 48-game-text.md's) ──
  // Nodes, biomes, tiers and punishments as the spec gives them, for Wyatt to
  // pick after playing. No Prepare yet. TODO(wyatt).
  mg({
    name: 'Berry Patch',
    from: 1,
    nodes: [F, W],
    game: { game: 'berryPatch' },
    penalty: [P.appetite],
    penaltyText: 'If caught: lose {x} Appetite.',
  }),
  mg({
    name: 'Ember Watch',
    from: 2,
    nodes: [M, F],
    biomes: ['lavaLands'],
    game: { game: 'emberWatch' },
    rolls: { y: Y(...BALANCE.challenges.dec5.emberBurning) },
    penalty: [cond('burning', 'y', 'phases')],
    penaltyText: 'If failed: gain {y} Burning.',
  }),
  mg({
    name: 'Hailstorm',
    from: 1,
    nodes: [M],
    biomes: ['alpine', 'glacierFields'],
    game: { game: 'hailstorm' },
    penalty: [P.energy],
    penaltyText: 'If failed: lose {x} Energy.',
  }),
  mg({
    name: 'Corral',
    from: 2,
    nodes: [W],
    game: { game: 'corral' },
    penalty: [P.energy],
    penaltyText: 'If the rope snaps: lose {x} Energy.',
  }),
  mg({
    name: 'Logjam',
    from: 1,
    nodes: [R],
    game: { game: 'logjam' },
    penalty: [P.energy],
    penaltyText: 'If failed: lose {x} Energy.',
  }),

  // ── December 6, evening (52-gallery-dodge-biome-games-and-muffin.md, section 4;
  // the words are 52-game-text.md's). Each only in its biome. No poster yet.
  // Not passing challenges: the words have no going back (Claude's call). TODO(wyatt).
  mg({
    name: 'Leaf Search',
    from: 1,
    nodes: [F],
    biomes: ['autumnHardwoods'],
    game: { game: 'leafSearch' },
    penalty: [P.appetite],
    penaltyText: 'If your mitten isn’t found: lose {x} Appetite.',
    text: 'Everyone dropped a mitten in the leaves. Find them before your hands freeze.',
  }),
  mg({
    name: 'Beach Glass',
    from: 1,
    nodes: 'any',
    biomes: ['oregonCoast'],
    game: { game: 'leafSearch', settings: { skin: 'beachGlass' } },
    penalty: [P.appetite],
    penaltyText: 'If your glass isn’t found: lose {x} Appetite.',
    text: 'Sea glass in everyone’s colors, somewhere under the stones.',
  }),
  // A Fall, like Coastal Cliff's "over the edge", and they stay (section 4.3).
  mg({
    // Pile Jump until Dec 11, renamed to its poster's title; the id stays
    // (62-posters-covers-and-colors.md, section 2, as 49 section 8.2).
    name: 'Pile Dive',
    id: 'pile-jump',
    from: 1,
    nodes: [F, M],
    biomes: ['autumnHardwoods'],
    game: { game: 'pileJump', fall: [FALL] },
    penalty: [FALL],
    penaltyText: 'Missed the pile, or out of hearts: a Fall for {fall}.',
    text: 'A cliff, a long way down, and a big pile of leaves at the bottom. Probably.',
  }),
  mg({
    name: 'Cliff Dive',
    from: 1,
    nodes: 'any',
    biomes: ['oregonCoast'],
    game: { game: 'pileJump', settings: { skin: 'cliffDive' }, fall: [FALL] },
    penalty: [FALL],
    penaltyText: 'Missed the deep water, or out of hearts: a Fall for {fall}.',
    text: 'The locals say it’s safe. The locals are gulls.',
  }),
  mg({
    name: 'Leaf Raker',
    from: 2,
    nodes: [F, W],
    biomes: ['autumnHardwoods'],
    game: { game: 'leafRaker' },
    penalty: [P.energy],
    penaltyText: 'If failed: lose {x} Energy.',
    text: 'The ranger wants the trail cleared. Rake every leaf onto the tarp.',
  }),

  // ── December 26 (98-new-games.md, section 10; the words are 98-game-text.md's, section 7) ──
  mg({
    name: 'Sun Spark',
    from: 1,
    nodes: [M, F],
    game: { game: 'sunSpark' },
    penalty: [P.energy],
    penaltyText: 'If the fire isn’t lit: lose {x} Energy.',
    text: 'The matches got wet. Bounce the sun through the magnifying glass to light the fire.',
  }),
  mg({
    name: 'Tumble Box',
    from: 1,
    nodes: [W, F],
    game: { game: 'tumbleBox' },
    penalty: [P.appetite],
    penaltyText: 'If you’re still in the box: lose {x} Appetite.',
    text: 'A ranger’s puzzle box. Tilt it to slide over every acorn and out the hatch.',
  }),
  mg({
    name: 'Water Filter',
    from: 1,
    nodes: [R],
    game: { game: 'waterFilter' },
    penalty: [P.appetite],
    penaltyText: 'If your canteen isn’t sorted: lose {x} Appetite.',
    text: 'Everyone’s canteen got mixed up at the creek. Pour until each hiker has their own water back.',
  }),
  mg({
    name: 'Clear the Trail',
    from: 1,
    nodes: [M, F],
    game: { game: 'clearTrail' },
    penalty: [P.energy],
    penaltyText: 'If the trail isn’t clear: lose {x} Energy.',
    text: 'A rockslide blocked the trail. Push the boulders into the holes and a log across the creek.',
  }),
  // Pair tiles can hold it too, as a co-op game (`PAIR_CARDS`).
  mg({
    name: 'TLC Needed',
    from: 2,
    nodes: 'any',
    game: { game: 'tlcNeeded' },
    penalty: [P.random],
    penaltyText: 'If it isn’t fixed: lose {x} random resources.',
    text: 'The TrailMate broke. Open it up and fix it with the Repair Manual before the battery dies.',
  }),
];

/** The Woods Monster's card (53-dec-7-fixes-games-and-dodge-weather.md, section 17). */
export const WOODS_MONSTER_ID = 'woods-monster';

/**
 * The Woods Monster (53, section 17; his entrance: 84): Dodge's boss, a rare
 * surprise who takes the place of a challenge nobody has seen yet. He's in no biome's pool (he
 * isn't in MINIGAME_CHALLENGES, only in CARDS), so only a reveal opens him.
 * On a tile he plays one tier higher than the card he replaced, with that
 * card's punishment worked out at his tier (engine/challenges/woodsMonster.ts).
 * Words: 53-game-text.md, "The Woods Monster".
 */
export const WOODS_MONSTER: ChallengeDef = mg({
  name: 'The Woods Monster',
  id: WOODS_MONSTER_ID,
  from: 1,
  nodes: 'any',
  game: dodge('monster'),
  // Only when he opens with no card replaced (the debug panel's list).
  // TODO(wyatt): Claude's stand-in, 1 injury like the other big Dodge cards.
  penalty: [P.injury],
  penaltyText: 'If failed: 1 injury.',
  text: 'Something big was waiting where the challenge should have been.',
});

/** The Woods Monster's gift, as a card (84-woods-monster-entrance-gift-and-song.md, section 4). */
export const WOODS_MONSTER_GIFT_ID = 'woods-monster-gift';

/**
 * His gift: with Abundance high he takes an opportunity's place and holds out
 * three tomes. In no pool, like his Dodge: only a reveal opens it, and what
 * the tomes hold is on the open card (`gifts`, engine/challenges/woodsMonsterGift.ts).
 */
export const WOODS_MONSTER_GIFT: ChallengeDef = ch({
  kind: 'opportunity',
  name: 'The Woods Monster’s Gift',
  id: WOODS_MONSTER_GIFT_ID,
  tier: 1,
  nodes: 'any',
  scope: 'each',
  art: false,
  cost: [],
  penalty: [],
  reward: [],
  costText: [],
  penaltyText: [],
  rewardText: ['Pick one gift for the whole party.'],
});

/** His card's line, on his pop-up (`card:woods-monster:line`). */
export const WOODS_MONSTER_LINE = 'Dodge’s boss, one tier higher than the card it replaced.';

/** Prepare options a challenge adds to its game's (Gun Bear Attack!'s SKIP IT). */
export const CHALLENGE_OPTIONS: Readonly<Record<string, readonly Option[]>> = {
  'gun-bear-attack': [SKIP_IT],
};

/**
 * Gun Bear Attack! in the testing tab (Dodge with Bear with a Gun): its
 * poster, flavor and SKIP IT, at the tier picked.
 */
export const GUN_BEAR_ATTACK: MinigameChallenge = {
  id: 'gun-bear-attack',
  name: 'Gun Bear Attack!',
  tier: 3,
  who: 'Whole party',
  flavor: '“Mama bear doesn’t like visitors.”',
  // Its poster (the rifle) replaced Bear Country's (49, section 8.1).
  poster: asset('posters/gun-bear-attack.webp'),
  minigame: 'dodge',
  settings: { animal: 'gunBear' },
  game: {
    name: 'Bear with a Gun',
    line: 'Dodge the bear’s shots and traps. Hikers take turns.',
  },
  options: CHALLENGE_OPTIONS['gun-bear-attack'],
  ifHit: [{ who: 'each', label: 'Each hiker who fails:', value: '1 injury, and Bleeding' }],
};
