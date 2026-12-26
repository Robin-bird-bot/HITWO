/**
 * Every minigame, as data (Phase 10.8). The puzzle games
 * (docs/design/11-minigames-puzzles.md and 13-minigames-puzzles-2.md) and
 * Dodge (docs/design/12-minigames-dodge.md) are playable; the rest are listed
 * on the testing tab as "coming soon". Each has a category, which the
 * testing tab groups them by. The UI pairs each playable one with its game
 * (src/ui/minigames/runners.tsx).
 */
import { BALANCE } from '../config/balance';
import {
  ANIMAL_IDS,
  ANIMALS,
  attackChoices,
  EAGLE_NAMES,
  EAGLE_VERSIONS,
  isAnimal,
  rankFor,
} from './dodge/animals';
import type { EagleVersion } from './dodge/types';
import { BREAKFAST_JOBS } from './coopGames/bearBreakfast/bot';
import { canoeJobs } from './coopGames/canoeCarry/logic';
import { coverJobs } from './coopGames/coverMe/logic';
import { COOP_PLAYERS_MAX, COOP_PLAYERS_MIN } from './coopGames/frame';
import type { TileThing } from './endScreen';
import { VERSIONS as CROSSING_VERSIONS } from './crossing/logic';
import { ropeCount } from './ropeSwing/logic';
import { tlcJobs } from './tlcNeeded/logic';
import { holdsAt } from './cocoaCounter/logic';
import { BEAR_KINDS } from './berryPatch/logic';
import { MAZES } from './berryPatch/mazes';
import { TRAIL_TYPES } from './trails/course';
import { QUESTION_TYPES } from './safari/logic';
import { FINDS } from './sizeUp/logic';
import { VERSIONS as TRAIL_BLOCK_VERSIONS } from './trailBlocks/logic';
import {
  CATEGORIES,
  isTier,
  TIER_LABELS,
  TIERS,
  type MinigameInfo,
  type MinigameSetting,
  type MinigameSettings,
  type MinigameSettingValue,
  type PickOption,
  type Tier,
} from './types';

const B = BALANCE.minigames;
const FO = BALANCE.minigames.findObject;

/** Tier I to V (15-challenge-tiers.md): every game's main setting. IV and V are harder versions of III. */
const TIER: MinigameSetting = {
  kind: 'choice',
  id: 'tier',
  label: 'Tier',
  options: [...TIERS],
  labels: TIERS.map((t) => TIER_LABELS[t]),
  default: 1,
  hint: 'Harder each tier. IV and V are harder versions of III',
};

/** "the tier's: 20, 25, 30, 30 or 35" (a value for each tier, for a setting's hint). */
const byTier = (f: (t: Tier) => string | number) =>
  `the tier's: ${TIERS.slice(0, -1).map(f).join(', ')} or ${f(5)}`;

const HIKERS: MinigameSetting = {
  kind: 'hikers',
  id: 'hikers',
  label: 'Hikers',
  min: B.hikers.min,
  max: B.hikers.max,
  default: B.hikers.default,
};

/** A number setting that can also be "Auto" (the tier's or default value), and "Off" when `off`. */
const autoRange = (
  id: string,
  label: string,
  min: number,
  max: number,
  autoValue: number,
  unit: string,
  step = 1,
  autoHint?: string,
  off = false,
): MinigameSetting => ({
  kind: 'autoRange',
  id,
  label,
  min,
  max,
  step,
  autoValue,
  hint: `Auto (${autoHint ?? `${autoValue}${unit}`}), ${off ? 'Off, ' : ''}or ${min} to ${max}${unit}`,
  ...(off ? { off: true } : {}),
});

/** An override: "Auto" uses the tier's value. */
const override = (
  id: string,
  label: string,
  options: readonly [string, string][],
  hint?: string,
): MinigameSetting => ({
  kind: 'pick',
  id,
  label,
  options: [
    { id: 'auto', label: 'Auto' },
    ...options.map(([oid, olabel]) => ({ id: oid, label: olabel })),
  ],
  default: 'auto',
  ...(hint ? { hint } : {}),
});

const ON_OFF: readonly [string, string][] = [
  ['on', 'On'],
  ['off', 'Off'],
];

export const TRAILDLE: MinigameInfo = {
  id: 'traildle',
  name: 'Traildle',
  baseGame: 'Puzzle',
  category: 'puzzle',
  coop: 'together',
  online: 'puzzle',
  description: 'Guess the hidden codes on the trail signs. Two hikers guess at once.',
  status: 'ready',
  lineUp: true,
  settings: [
    TIER,
    HIKERS,
    override(
      'signs',
      'Signs',
      [3, 4, 5, 6, 7, 8].map((n) => [String(n), String(n)]),
    ),
    override('timer', 'Timer', ON_OFF),
  ],
};

export const FIND_OBJECT: MinigameInfo = {
  id: 'findObject',
  name: 'Find the Object',
  baseGame: 'Reaction',
  category: 'search',
  coop: 'together',
  online: 'puzzle',
  description: 'Find the snacks on the list before time runs out.',
  status: 'ready',
  countIn: true,
  atOnce: true,
  lineUp: true,
  settings: [
    TIER,
    HIKERS,
    override('mode', 'Mode', [
      ['still', 'Still'],
      ['windy', 'Windy'],
      ['dark', 'Dark'],
      ['darkWindy', 'Dark + windy'],
    ]),
    autoRange('rounds', 'Rounds', 1, 5, FO.rounds, ''),
    autoRange(
      'secPerTarget',
      'Seconds per target',
      1,
      8,
      FO.secPerTarget,
      ' s',
      1,
      `${byTier((t) => FO.tiers[t].secPerTarget)} s`,
    ),
    autoRange(
      'extraSec',
      'Extra seconds per round',
      0,
      20,
      FO.extraSecPerRound,
      ' s',
      1,
      `${byTier((t) => FO.tiers[t].extraSecPerRound)} s`,
    ),
  ],
};

// ── Spooky Ghost! (docs/design/24-challenges-reset.md, section 6) ──

const SGK = BALANCE.minigames.spookyGhost;

export const SPOOKY_GHOST: MinigameInfo = {
  id: 'spookyGhost',
  name: 'Spooky Ghost!',
  baseGame: 'Flashlight search',
  category: 'search',
  coop: 'together',
  online: 'hostWorld',
  description:
    'Find the hikers’ lost mittens in the dark with one flashlight. Keep the light off the ghosts.',
  status: 'ready',
  countIn: true,
  atOnce: true,
  lineUp: false,
  settings: [
    TIER,
    HIKERS,
    autoRange(
      'finds',
      'Finds each',
      1,
      8,
      SGK.tiers[1].finds,
      '',
      1,
      byTier((t) => SGK.tiers[t].finds),
    ),
    autoRange(
      'sanity',
      'Sanity',
      15,
      90,
      SGK.tiers[1].sanitySec,
      ' s',
      5,
      `${byTier((t) => SGK.tiers[t].sanitySec)} s`,
    ),
    autoRange(
      'ghosts',
      'Ghosts',
      0,
      12,
      SGK.tiers[1].ghosts,
      '',
      1,
      byTier((t) => SGK.tiers[t].ghosts),
    ),
  ],
};

export const REMEMBER_PATH: MinigameInfo = {
  id: 'rememberPath',
  name: 'Remember the Path',
  baseGame: 'Memory',
  category: 'memory',
  coop: 'together',
  online: 'puzzle',
  description: 'Watch the ranger walk the trail, then walk it from memory.',
  status: 'ready',
  lineUp: true,
  settings: [TIER, HIKERS],
};

export const FIND_PATH: MinigameInfo = {
  id: 'findPath',
  name: 'Find the Path',
  baseGame: 'Minefield',
  category: 'puzzle',
  coop: 'turns',
  online: 'watch',
  description: 'Take turns finding the hidden trail through the forest.',
  status: 'ready',
  lineUp: true,
  settings: [
    TIER,
    HIKERS,
    override('fog', 'Fog', ON_OFF),
    {
      kind: 'pick',
      id: 'hide',
      label: 'Hide after a run-out',
      options: [
        { id: 'trail', label: 'Trail only' },
        { id: 'everything', label: 'Everything' },
      ],
      default: 'trail',
    },
  ],
};

const DG = BALANCE.minigames.dodge;

/** The Level setting's value: Auto, Easy, or a numbered level. */
export function dodgeLevelPick(settings: MinigameSettings): 'auto' | 'easy' | 1 | 2 | 3 {
  const v = settings.level;
  return v === 'easy' ? 'easy' : v === '1' ? 1 : v === '2' ? 2 : v === '3' ? 3 : 'auto';
}

/**
 * Dodge's attacks for the Attack picker: All, then each one the animal uses
 * (greyed out, with where it plays, when it doesn't play at the level the
 * tier and the Level setting give).
 */
function dodgeAttacks(settings: MinigameSettings): PickOption[] {
  const animal = isAnimal(settings.animal) ? settings.animal : 'bees';
  const tier = isTier(settings.tier) ? settings.tier : 1;
  const rank = rankFor(animal, tier, dodgeLevelPick(settings));
  const v = settings.eagleVersion;
  const version =
    typeof v === 'string' && (EAGLE_VERSIONS as readonly string[]).includes(v)
      ? (v as EagleVersion)
      : undefined;
  const choices = attackChoices(animal, rank, tier, version);
  return [
    { id: 'all', label: 'All' },
    ...choices.map((c) => ({
      id: c.id,
      label: `${c.name}${c.unlocked ? '' : ` · ${c.where}`}`,
      disabled: !c.unlocked,
    })),
  ];
}

/** Every attack any animal uses, once (so a remembered Attack is kept while the Animal changes). */
const ALL_DODGE_ATTACKS = [
  ...new Map(
    ANIMAL_IDS.flatMap((a) => attackChoices(a, 3)).map((c) => [c.id, { id: c.id, label: c.name }]),
  ).values(),
];

export const DODGE: MinigameInfo = {
  id: 'dodge',
  name: 'Dodge',
  baseGame: 'Dodging',
  category: 'move',
  coop: 'time',
  online: 'live',
  description: 'Dodge the animal’s attacks. The active hiker switches every few seconds.',
  status: 'ready',
  countIn: true,
  lineUp: true,
  settings: [
    {
      kind: 'pick',
      id: 'animal',
      label: 'Animal',
      options: ANIMAL_IDS.map((id) => ({ id, label: ANIMALS[id].name })),
      default: 'bees',
      menu: true,
    },
    {
      kind: 'pick',
      id: 'eagleVersion',
      label: 'Version',
      options: [
        { id: 'auto', label: 'Auto' },
        ...EAGLE_VERSIONS.map((id) => ({ id, label: EAGLE_NAMES[id] })),
      ],
      default: 'auto',
      // The Eagle only (23-minigames-final.md, section 12).
      optionsFor: (s) => [
        { id: 'auto', label: 'Auto' },
        ...EAGLE_VERSIONS.map((id) => ({
          id,
          label: EAGLE_NAMES[id],
          disabled: s.animal !== 'eagle',
        })),
      ],
      hint: 'The Eagle only. Auto follows the level: Eagle at Easy, Toupeeagle at 1, Freeagle at 2 and 3',
    },
    {
      kind: 'pick',
      id: 'floor',
      label: 'Floor',
      options: [
        { id: 'auto', label: 'Auto' },
        { id: 'normal', label: 'Normal' },
        { id: 'ice', label: 'Ice' },
        { id: 'hot', label: 'Hot' },
        { id: 'sand', label: 'Sand' },
      ],
      default: 'auto',
      // 47-opportunities-and-new-challenges.md, section 9.2; sand: 52, section 2.
      hint: 'Auto: ice for the snow animals. In a run it follows the biome: ice in the Alpine and Glacier Fields, hot in the Lava Lands, sand in the Painted Hills and High Desert',
    },
    {
      // 53-dec-7-fixes-games-and-dodge-weather.md, section 9 (`game:dodge:weathers`).
      kind: 'pick',
      id: 'weather',
      label: 'Weather',
      options: [
        { id: 'clear', label: 'CLEAR' },
        { id: 'rain', label: 'RAIN' },
        { id: 'wind', label: 'WIND' },
        { id: 'snow', label: 'SNOW' },
        { id: 'heatwave', label: 'HEAT WAVE' },
      ],
      default: 'clear',
      hint: 'In a run it follows the day’s weather',
    },
    {
      // 56-custom-black-diamond-and-shop.md, section 10.3.
      kind: 'pick',
      id: 'walls',
      label: 'Walls',
      options: [
        { id: 'normal', label: 'Normal' },
        { id: 'fire', label: 'Fire' },
      ],
      default: 'normal',
      hint: 'Fire: touching a wall burns a heart. In a run, fire in the Nightmare Lands',
    },
    {
      kind: 'pick',
      id: 'attack',
      label: 'Attack',
      options: [{ id: 'all', label: 'All' }, ...ALL_DODGE_ATTACKS],
      default: 'all',
      menu: true,
      optionsFor: dodgeAttacks,
      hint: 'All, or practice one attack at the chosen level',
    },
    {
      kind: 'pick',
      id: 'overlaps',
      label: 'Overlaps',
      options: [
        { id: 'auto', label: 'Auto' },
        { id: 'off', label: 'Off' },
        { id: 'on', label: 'On' },
      ],
      default: 'auto',
      hint: 'Auto: on at Tier V only. With one attack picked, attacks never overlap',
    },
    {
      kind: 'pick',
      id: 'level',
      label: 'Level',
      options: [
        { id: 'auto', label: 'Auto' },
        { id: 'easy', label: 'Easy' },
        { id: '1', label: '1' },
        { id: '2', label: '2' },
        { id: '3', label: '3' },
      ],
      default: 'auto',
      hint: 'Auto uses the tier’s. Easy is for Bees, Squirrel Army, Ants and the Eagle (the others play 1)',
    },
    {
      kind: 'pick',
      id: 'hitboxes',
      dev: true,
      label: 'Show hitboxes',
      options: [
        { id: 'off', label: 'Off' },
        { id: 'on', label: 'On' },
      ],
      default: 'off',
    },
    {
      kind: 'pick',
      id: 'motion',
      label: 'Portrait motion',
      options: [
        { id: 'on', label: 'On' },
        { id: 'off', label: 'Off' },
      ],
      default: 'on',
      hint: 'The blink, the float and the bob',
    },
    TIER,
    HIKERS,
    autoRange('lives', 'Lives per hiker', 1, 3, DG.lives, ''),
    autoRange(
      'length',
      'Length',
      10,
      60,
      DG.tiers[1].lengthSec,
      ' s',
      5,
      `${byTier((t) => DG.tiers[t].lengthSec)} s; Stampede +${DG.stampede.extraSec} s; Woods Monster ${DG.monster.lengthSec} s`,
    ),
    autoRange('switch', 'Switch every', 3, 10, DG.switchSec, ' s'),
  ],
};

// ── The third batch (docs/design/13-minigames-puzzles-2.md) ────────────────

const TM = BALANCE.minigames.trailMap;
const ME = BALANCE.minigames.memory;
const PP = BALANCE.minigames.picturePuzzle;
const MF = BALANCE.minigames.minefield;

/** Picture Puzzle's photos, by name, for the Picture setting. */
const PICTURE_NAMES: Readonly<Record<(typeof PP.pictures)[number], string>> = {
  'lake-island': 'Lake island',
  'mountain-lake': 'Mountain lake',
  'green-valley': 'Green valley',
  'foggy-forest': 'Foggy forest',
  'canyon-trail': 'Canyon trail',
  'rocky-butte': 'Rocky butte',
};

export const TRAIL_MAP: MinigameInfo = {
  id: 'trailMap',
  name: 'Trail Map',
  baseGame: 'Puzzle',
  category: 'puzzle',
  coop: 'together',
  online: 'puzzle',
  description: 'Turn the trail tiles to connect every trailhead and sign to the exit at once.',
  status: 'ready',
  settings: [
    TIER,
    HIKERS,
    autoRange(
      'grid',
      'Grid',
      4,
      7,
      TM.tiers[1].size,
      '',
      1,
      byTier((t) => TM.tiers[t].size),
    ),
    autoRange(
      'time',
      'Time',
      20,
      180,
      TM.tiers[1].timeSec,
      ' s',
      5,
      `${byTier((t) => TM.tiers[t].timeSec)} s, +${TM.extraSecPerHiker} s per extra hiker`,
      true,
    ),
    autoRange(
      'signs',
      'Signs',
      0,
      3,
      TM.tiers[1].signs,
      '',
      1,
      byTier((t) => TM.tiers[t].signs),
    ),
  ],
};

export const MEMORY: MinigameInfo = {
  id: 'memory',
  name: 'Memory Puzzle',
  baseGame: 'Memory',
  category: 'memory',
  coop: 'together',
  online: 'puzzle',
  description: 'Flip cards to match the snacks. Each hiker’s sets are in their color.',
  status: 'ready',
  settings: [
    TIER,
    HIKERS,
    override('match', 'Match', [
      ['pairs', 'Pairs'],
      ['threes', 'Threes'],
    ]),
    autoRange(
      'preview',
      'Preview',
      0.5,
      5,
      ME.tiers[1].previewSec,
      ' s',
      0.5,
      `${byTier((t) => ME.tiers[t].previewSec)} s`,
    ),
    override('swaps', 'Swaps', ON_OFF),
    autoRange(
      'time',
      'Time',
      20,
      180,
      ME.tiers[1].timeSec,
      ' s',
      5,
      `${byTier((t) => ME.tiers[t].timeSec)} s`,
    ),
    autoRange(
      'matchBonus',
      'Match bonus',
      0,
      10,
      ME.tiers[1].matchSec,
      ' s',
      1,
      `${byTier((t) => ME.tiers[t].matchSec)} s`,
    ),
    autoRange(
      'missCost',
      'Miss cost',
      0,
      10,
      ME.tiers[1].missSec,
      ' s',
      1,
      `${byTier((t) => ME.tiers[t].missSec)} s`,
    ),
  ],
};

export const PICTURE_PUZZLE: MinigameInfo = {
  id: 'picturePuzzle',
  name: 'Picture Puzzle',
  baseGame: 'Puzzle',
  category: 'puzzle',
  coop: 'together',
  online: 'puzzle',
  description: 'Rebuild the picture from the piles. Two hikers share one tray.',
  status: 'ready',
  lineUp: true,
  settings: [
    TIER,
    HIKERS,
    override('grid', 'Grid', [
      ['4', '4 × 4'],
      ['5', '5 × 5'],
      ['6', '6 × 6'],
      ['7', '7 × 7'],
    ]),
    override('turns', 'Turned pieces', ON_OFF),
    override('thumbnail', 'Thumbnail', ON_OFF),
    autoRange(
      'secPerPiece',
      'Seconds per piece',
      1,
      6,
      PP.tiers[1].secPerPiece,
      ' s',
      0.5,
      `${byTier((t) => PP.tiers[t].secPerPiece)} s`,
    ),
    autoRange(
      'rightSpot',
      'Right-spot bonus',
      0,
      5,
      PP.tiers[1].rightSpotSec,
      ' s',
      0.5,
      `${byTier((t) => PP.tiers[t].rightSpotSec)} s`,
    ),
    {
      kind: 'pick',
      id: 'picture',
      label: 'Picture',
      options: [
        { id: 'random', label: 'Random' },
        ...PP.pictures.map((p) => ({ id: p, label: PICTURE_NAMES[p] })),
      ],
      default: 'random',
      menu: true,
      hint: 'The first hiker’s picture; a second one is always different',
    },
  ],
};

// ── Cracked Pots (docs/design/24-challenges-reset.md, section 7) ──

const CPK = BALANCE.minigames.crackedPots;

export const CRACKED_POTS: MinigameInfo = {
  id: 'crackedPots',
  name: 'Cracked Pots',
  baseGame: 'Shard puzzle',
  category: 'puzzle',
  coop: 'together',
  online: 'puzzle',
  description: 'Put the broken pots back together, shard by shard. Two hikers share one blanket.',
  status: 'ready',
  lineUp: true,
  settings: [
    TIER,
    HIKERS,
    autoRange(
      'shards',
      'Shards each',
      4,
      16,
      CPK.tiers[1].shards,
      '',
      1,
      byTier((t) => CPK.tiers[t].shards),
    ),
    override(
      'cracks',
      'Crack lines',
      ON_OFF,
      `Auto: on up to Tier ${TIER_LABELS[CPK.cracksUpTo as Tier]}`,
    ),
  ],
};

/** Minefield's grid sizes (columns × rows). */
export const FIELD_SIZES: readonly (readonly [number, number])[] = [
  [6, 5],
  [7, 6],
  [8, 6],
  [9, 7],
  [10, 8],
  [11, 8],
  [12, 9],
];

/** Minefield, the Dog Waste Zone (23-minigames-final.md, section 6): Thin Ice's old game, reskinned. */
export const MINEFIELD: MinigameInfo = {
  id: 'minefield',
  name: 'Minefield',
  baseGame: 'Minesweeper',
  category: 'puzzle',
  coop: 'together',
  online: 'puzzle',
  description: 'Mow the grass without stepping in a pile. Numbers count the piles around.',
  status: 'ready',
  lineUp: true,
  settings: [
    TIER,
    HIKERS,
    {
      kind: 'pick',
      id: 'grid',
      label: 'Grid',
      options: [
        { id: 'auto', label: 'Auto' },
        ...FIELD_SIZES.map(([c, r]) => ({ id: `${c}x${r}`, label: `${c} × ${r}` })),
      ],
      default: 'auto',
      menu: true,
      hint: `Auto (${byTier((t) => `${MF.tiers[t].cols} × ${MF.tiers[t].rows}`)})`,
    },
    {
      kind: 'range',
      id: 'holesPerHiker',
      label: 'Holes per hiker',
      min: 0,
      max: 4,
      default: MF.holesPerHiker,
      hint: `On top of ${byTier((t) => MF.tiers[t].holes)}`,
    },
    autoRange(
      'timer',
      'Timer',
      60,
      300,
      180,
      ' s',
      10,
      `${byTier((t) => MF.tiers[t].timerSec ?? 'none')} s`,
      true,
    ),
  ],
};

// ── Thin Ice, the crossing (docs/design/23-minigames-final.md, section 7) ──

const TIC = BALANCE.minigames.thinIce;

export const THIN_ICE: MinigameInfo = {
  id: 'thinIce',
  name: 'Thin Ice',
  baseGame: 'Minesweeper crossing',
  category: 'puzzle',
  coop: 'turns',
  online: 'watch',
  description:
    'Cross the ice one at a time. Numbers count the holes around; the ice cracks behind each hiker.',
  status: 'ready',
  lineUp: true,
  settings: [
    TIER,
    HIKERS,
    autoRange(
      'picks',
      'Picks',
      0,
      5,
      TIC.tiers[1].picks,
      '',
      1,
      byTier((t) => TIC.tiers[t].picks),
    ),
    autoRange('time', 'Time per hiker', 20, 180, 60, ' s', 10, 'no clock', true),
    {
      kind: 'pick',
      id: 'showHoles',
      dev: true,
      label: 'Show the holes',
      options: [
        { id: 'off', label: 'Off' },
        { id: 'on', label: 'On' },
      ],
      default: 'off',
      hint: 'A faint ring on each hidden hole (testing)',
    },
  ],
};

// ── New challenges, step 1 (docs/design/14-minigames-trail-blocks.md) ───────

export const TRAIL_BLOCKS: MinigameInfo = {
  id: 'trailBlocks',
  name: 'Trail Blocks',
  baseGame: 'Timing',
  category: 'reaction',
  coop: 'time',
  online: 'live',
  description:
    'Clear the trail together: time each swing. Energy comes out of each hiker’s chunk in line order.',
  status: 'ready',
  countIn: true,
  lineUp: true,
  settings: [
    {
      kind: 'pick',
      id: 'version',
      label: 'Version',
      options: TRAIL_BLOCK_VERSIONS.map((v) => ({ id: v.id, label: v.name })),
      default: 'chop',
    },
    TIER,
    HIKERS,
    {
      kind: 'pick',
      id: 'quality',
      dev: true,
      label: 'Show hit quality',
      options: [
        { id: 'off', label: 'Off' },
        { id: 'on', label: 'On' },
      ],
      default: 'off',
      hint: 'Floats each swing’s work, for tuning',
    },
  ],
};

export const SLEEPING_BEAR: MinigameInfo = {
  id: 'sleepingBear',
  name: 'Sleeping Bear',
  baseGame: 'Timing',
  category: 'reaction',
  coop: 'turns',
  online: 'hostWorld',
  description: 'Sneak past the sleeping bear one at a time. Freeze when he wakes.',
  status: 'ready',
  countIn: true,
  lineUp: true,
  settings: [TIER, HIKERS, override('fakeOuts', 'Fake-outs', ON_OFF)],
};

export const WHACKOON: MinigameInfo = {
  id: 'whackoon',
  // Renamed with its card's poster (49, section 8.2).
  name: 'Whaccoon!',
  baseGame: 'Reaction',
  category: 'reaction',
  coop: 'time',
  online: 'live',
  description: 'Whack the raccoons in your color. Leave the skunks alone.',
  status: 'ready',
  countIn: true,
  atOnce: true,
  lineUp: true,
  settings: [TIER, HIKERS, override('skunks', 'Skunks', ON_OFF)],
};

// ── New challenges, step 2: the lane games (docs/design/17-minigames-lanes.md) ──

const CR = BALANCE.minigames.crossing;
const TR = BALANCE.minigames.train;
const RF = BALANCE.minigames.rafting;

export const CROSSING: MinigameInfo = {
  id: 'crossing',
  name: 'Crossing',
  baseGame: 'Frogger',
  category: 'move',
  coop: 'turns',
  online: 'live',
  description:
    'Hop across the lanes one hiker at a time. A hit sends you back to the end of the line.',
  status: 'ready',
  countIn: true,
  lineUp: true,
  settings: [
    {
      kind: 'pick',
      id: 'version',
      label: 'Version',
      options: CROSSING_VERSIONS.map((v) => ({
        id: v.id,
        label: v.id === 'mixed' ? 'Mixed' : v.name,
      })),
      default: 'road',
      hint: 'Mixed (road, a bank, then river) needs Tier III; below it, Road plays',
    },
    TIER,
    HIKERS,
    autoRange(
      'lives',
      'Lives',
      1,
      3,
      CR.tiers[1].lives,
      '',
      1,
      byTier((t) => CR.tiers[t].lives),
    ),
    autoRange(
      'time',
      'Time per attempt',
      10,
      40,
      CR.tiers[1].attemptSec,
      ' s',
      1,
      `${byTier((t) => CR.tiers[t].attemptSec)} s`,
    ),
  ],
};

export const TRAIN: MinigameInfo = {
  id: 'train',
  name: 'Train!',
  baseGame: 'Dodging',
  category: 'move',
  coop: 'time',
  online: 'live',
  description:
    'Run the tracks and hop between them, grabbing the gear people dropped as trains come through. Watch for the headlights.',
  status: 'ready',
  countIn: true,
  lineUp: true,
  settings: [
    TIER,
    HIKERS,
    autoRange('lives', 'Lives', 1, 3, TR.tiers[1].lives, ''),
    autoRange(
      'time',
      'Time',
      10,
      120,
      TR.tiers[1].sec,
      ' s',
      5,
      `${byTier((t) => TR.tiers[t].sec)} s`,
    ),
    autoRange(
      'grabs',
      'Grabs each',
      1,
      10,
      TR.tiers[1].grabs,
      '',
      1,
      byTier((t) => TR.tiers[t].grabs),
    ),
    {
      kind: 'pick',
      id: 'fog',
      label: 'Fog',
      options: [
        { id: 'auto', label: 'Auto' },
        { id: 'on', label: 'On' },
        { id: 'off', label: 'Off' },
      ],
      default: 'auto',
      hint: 'Auto: on at Tiers IV and V',
    },
  ],
};

export const RAFTING: MinigameInfo = {
  id: 'rafting',
  name: 'Rafting',
  baseGame: 'Dodging',
  category: 'move',
  coop: 'time',
  online: 'live',
  description:
    'Steer the party’s raft upriver to the dock. Miss the rocks, logs, branches, whirlpools and chutes; rapids speed you up.',
  status: 'ready',
  countIn: true,
  atOnce: true,
  lineUp: true,
  settings: [
    TIER,
    HIKERS,
    autoRange(
      'distance',
      'Distance',
      600,
      4000,
      RF.tiers[1].distance,
      '',
      100,
      byTier((t) => RF.tiers[t].distance),
    ),
    {
      kind: 'pick',
      id: 'only',
      dev: true,
      label: 'On the river',
      options: [
        { id: 'auto', label: 'Auto' },
        { id: 'rocks', label: 'Rocks' },
        { id: 'log', label: 'Logs' },
        { id: 'branch', label: 'Branches' },
        { id: 'whirlpool', label: 'Whirlpools' },
        { id: 'chute', label: 'Chutes' },
      ],
      default: 'auto',
      hint: 'Auto: the tier’s mix. One kind: only those rows (and the rapids), at any tier',
    },
  ],
};

// ── New challenges, step 3: the quick games (docs/design/18-minigames-quick.md) ──

const TBZ = BALANCE.minigames.trailBlazes;
const FC = BALANCE.minigames.fireflyCatch;
const SZ = BALANCE.minigames.sizeUp;
const FSW = BALANCE.minigames.flySwatter;
const RSH = BALANCE.minigames.raccoonShuffle;

/** An Off/On switch (Ridgeline's hazards; `tuning` for the dev helpers). */
const helper = (
  id: string,
  label: string,
  hint: string,
  start: 'on' | 'off' = 'off',
): MinigameSetting => ({
  kind: 'pick',
  id,
  label,
  options: [
    { id: 'off', label: 'Off' },
    { id: 'on', label: 'On' },
  ],
  default: start,
  hint,
});

/** A tuning helper: dev mode only. */
const tuning = (id: string, label: string, hint: string): MinigameSetting => ({
  ...helper(id, label, hint),
  dev: true,
});

export const TRAIL_BLAZES: MinigameInfo = {
  id: 'trailBlazes',
  name: 'Trail Blazes',
  baseGame: 'Timing',
  category: 'reaction',
  coop: 'turns',
  online: 'side',
  description: 'Tap when the two lit blazes are level. One hiker at a time.',
  status: 'ready',
  countIn: true,
  lineUp: true,
  settings: [
    TIER,
    HIKERS,
    {
      kind: 'pick',
      id: 'mode',
      label: 'Mode',
      options: [
        { id: 'tries', label: 'Tries' },
        { id: 'clock', label: 'Clock' },
      ],
      default: 'tries',
      hint: `Clock: a miss costs ${TBZ.missCostSec} s`,
    },
    autoRange('tries', 'Tries', 1, 5, TBZ.tiers[1].tries, ''),
  ],
};

/** An opportunity since 48-hikers-games-and-gallery.md, section 6.13. */
export const FIREFLY_CATCH: MinigameInfo = {
  id: 'fireflyCatch',
  name: 'Firefly Catch',
  baseGame: 'Timing',
  category: 'opportunity',
  coop: 'turns',
  online: 'ghost',
  description:
    'Move your jar ring onto a firefly and tap. Plain ones give Energy, colored ones resources, and a golden one an item.',
  status: 'ready',
  countIn: true,
  lineUp: true,
  settings: [
    TIER,
    HIKERS,
    autoRange('catches', 'Jar holds', 1, 6, FC.tiers[1].catches, ''),
    autoRange('time', 'Time', 5, 30, FC.tiers[1].timeSec, ' s'),
  ],
};

export const SIZE_UP: MinigameInfo = {
  id: 'sizeUp',
  // Renamed with its card's poster (49, section 8.2).
  name: 'Size-Match',
  baseGame: 'Matching',
  category: 'reaction',
  coop: 'turns',
  online: 'side',
  description: 'Grow or shrink the find to match the field guide. One try each.',
  status: 'ready',
  lineUp: true,
  settings: [
    TIER,
    HIKERS,
    {
      kind: 'pick',
      id: 'find',
      label: 'Find',
      options: [
        { id: 'random', label: 'Random' },
        ...FINDS.map((f) => ({ id: f.id, label: f.name })),
      ],
      default: 'random',
      hint: 'Random: four finds at Tiers I and II, all six from III',
    },
    autoRange(
      'time',
      'Time',
      4,
      20,
      SZ.tiers[1].timeSec,
      ' s',
      1,
      `${byTier((t) => SZ.tiers[t].timeSec)} s`,
    ),
    tuning('live', 'Show % live', 'Shows how far off you are while playing, for tuning'),
  ],
};

export const FLY_SWATTER: MinigameInfo = {
  id: 'flySwatter',
  name: 'Fly Swatter',
  baseGame: 'Reaction',
  category: 'reaction',
  coop: 'turns',
  online: 'side',
  description: 'Swat each circle before the fly lands. Leave the bees alone.',
  status: 'ready',
  countIn: true,
  lineUp: true,
  settings: [
    TIER,
    HIKERS,
    override('bees', 'Bees', ON_OFF, 'Auto: from Tier III'),
    autoRange('strikes', 'Strikes', 1, 5, FSW.tiers[1].strikes, ''),
  ],
};

export const SAFARI: MinigameInfo = {
  id: 'safari',
  name: 'Safari',
  baseGame: 'Memory',
  category: 'memory',
  coop: 'together',
  online: 'puzzle',
  description: 'Watch the animals come down the hill, then answer together.',
  status: 'ready',
  lineUp: true,
  settings: [
    TIER,
    HIKERS,
    {
      kind: 'pick',
      id: 'version',
      label: 'Version',
      options: [
        { id: 'auto', label: 'Auto' },
        { id: 'day', label: 'Day' },
        { id: 'night', label: 'Night' },
        { id: 'fog', label: 'Fog' },
      ],
      default: 'auto',
      hint: 'Auto: night can come from Tier III, fog from Tier IV',
    },
    {
      kind: 'pick',
      id: 'questions',
      label: 'Questions',
      options: [
        { id: 'auto', label: 'Auto' },
        { id: '1', label: '1' },
        { id: '2', label: '2' },
      ],
      default: 'auto',
      hint: 'Auto: 2 with 3 or more hikers',
    },
    {
      kind: 'pick',
      id: 'bigfoot',
      label: 'Bigfoot',
      options: [
        { id: 'auto', label: 'Auto' },
        { id: 'always', label: 'Always' },
        { id: 'never', label: 'Never' },
      ],
      default: 'auto',
      hint: 'Auto: rare from Tier III',
    },
    {
      kind: 'pick',
      id: 'question',
      label: 'Question',
      options: [
        { id: 'random', label: 'Random' },
        ...QUESTION_TYPES.map((t) => ({ id: t.id, label: t.label })),
      ],
      default: 'random',
      menu: true,
      hint: 'One type every time (the run is planned to fit it)',
    },
    tuning('answer', 'Show answer', 'Shows the counts in a corner, for tuning'),
  ],
};

export const RACCOON_SHUFFLE: MinigameInfo = {
  id: 'raccoonShuffle',
  name: 'Raccoon Shuffle',
  baseGame: 'Shell game',
  category: 'luck',
  coop: 'turns',
  online: 'side',
  description: 'Watch which bins hold raccoons, follow the shuffle, and pick an empty one.',
  status: 'ready',
  lineUp: true,
  settings: [
    TIER,
    HIKERS,
    override(
      'night',
      'Night',
      ON_OFF,
      `Auto: a ${RSH.tiers[4].night * 100}% chance at Tiers IV and V`,
    ),
    tuning('empties', 'Show the empty bins', 'Marks them through the shuffle, for tuning'),
  ],
};

// ── New challenges, step 3 (part 2): signs and trails (docs/design/19-minigames-signs-trails.md) ──

const FKS = BALANCE.minigames.fakeSigns;
const TRL = BALANCE.minigames.trails;
const CRX = BALANCE.minigames.crossroads;
const RCL = BALANCE.minigames.rockClimb;

/** A number setting that can be switched off ("Off", or a value), with no Auto. */
const offRange = (
  id: string,
  label: string,
  min: number,
  max: number,
  unit: string,
): MinigameSetting => ({
  kind: 'autoRange',
  id,
  label,
  min,
  max,
  autoValue: 0,
  hint: `Off, or ${min} to ${max}${unit}`,
  off: true,
});

export const FAKE_SIGNS: MinigameInfo = {
  id: 'fakeSigns',
  name: 'Fake Trail Signs',
  baseGame: 'Logic',
  category: 'puzzle',
  coop: 'together',
  online: 'puzzle',
  description: 'Learn the rules, then call each trail sign REAL or FAKE. Every round adds a rule.',
  status: 'ready',
  lineUp: true,
  settings: [
    TIER,
    HIKERS,
    autoRange(
      'signs',
      'Signs per round',
      1,
      6,
      FKS.tiers[1].signs,
      '',
      1,
      byTier((t) => FKS.tiers[t].signs),
    ),
    autoRange(
      'cap',
      'Most rules',
      2,
      8,
      FKS.tiers[1].cap,
      '',
      1,
      byTier((t) => FKS.tiers[t].cap),
    ),
    {
      kind: 'pick',
      id: 'showOld',
      label: 'Show old rules',
      options: [
        { id: 'auto', label: 'Auto' },
        { id: 'always', label: 'Always' },
        { id: 'never', label: 'Never' },
      ],
      default: 'auto',
      hint: 'Auto: hidden at Tiers IV and V (they still count)',
    },
    offRange('time', 'Time per sign', 5, 20, ' s'),
    tuning('answers', 'Show answers', 'Marks each sign REAL or FAKE in a corner, for tuning'),
  ],
};

export const TRAILS: MinigameInfo = {
  id: 'trails',
  name: 'Trails',
  baseGame: 'Steering',
  category: 'move',
  coop: 'turns',
  online: 'ghost',
  description:
    'Stay on the trail as it comes down the screen. Each hiker has a checkpoint to reach.',
  status: 'ready',
  countIn: true,
  lineUp: true,
  settings: [
    {
      kind: 'pick',
      id: 'type',
      label: 'Type',
      options: TRAIL_TYPES.map((t) => ({ id: t.id, label: t.name })),
      default: 'forest',
    },
    TIER,
    HIKERS,
    autoRange(
      'bar',
      'Bar',
      1,
      5,
      TRL.tiers[1].barSec,
      ' s',
      0.25,
      `${byTier((t) => TRL.tiers[t].barSec)} s`,
    ),
    autoRange(
      'section',
      'Section length',
      200,
      1500,
      TRL.tiers[1].section,
      '',
      100,
      byTier((t) => TRL.tiers[t].section),
    ),
    helper('gusts', 'Gusts', 'Ridgeline only: wind that pushes you sideways', 'on'),
    helper('scree', 'Scree', 'Ridgeline only: loose rock where steering slides', 'on'),
    helper('knives', 'Knife edges', 'Ridgeline only: stretches where the ridge pinches', 'on'),
  ],
};

export const CROSSROADS: MinigameInfo = {
  id: 'crossroads',
  name: 'Crossroads',
  baseGame: 'Memory',
  category: 'memory',
  coop: 'together',
  online: 'watch',
  description: 'Remember the arrows, then walk them through the trail crossings.',
  status: 'ready',
  lineUp: true,
  settings: [
    TIER,
    HIKERS,
    autoRange(
      'arrows',
      'Arrows',
      3,
      12,
      CRX.arrows[1],
      '',
      1,
      byTier((t) => CRX.arrows[t]),
    ),
    {
      kind: 'autoRange',
      id: 'study',
      label: 'Study time',
      min: 5,
      max: 20,
      autoValue: 0,
      hint: 'No limit, or 5 to 20 s',
      off: true,
    },
    {
      kind: 'pick',
      id: 'newArrows',
      label: 'New arrows',
      // `on` and `off` are the setting's old ids, so a remembered one keeps its meaning (83, section 2).
      options: [
        { id: 'pass', label: 'After a pass' },
        { id: 'on', label: 'Every hiker' },
        { id: 'off', label: 'Never' },
      ],
      default: 'pass',
    },
    offRange('turn', 'Time per turn', 2, 6, ' s'),
  ],
};

export const ROCK_CLIMB: MinigameInfo = {
  id: 'rockClimb',
  name: 'Rock Climb',
  baseGame: 'Jumping',
  category: 'move',
  coop: 'turns',
  online: 'side',
  description: 'Aim, hold for power, jump, and grab a hold in the active hand’s color.',
  status: 'ready',
  countIn: true,
  lineUp: true,
  settings: [
    TIER,
    // Up to 6 here, so the uneven 5 and 6 can be tried. TODO(wyatt): not handled yet.
    { ...HIKERS, max: 6 },
    autoRange(
      'holds',
      'Holds to the top',
      4,
      24,
      RCL.tiers[1].holds,
      '',
      1,
      byTier((t) => RCL.tiers[t].holds),
    ),
    // No timer in runs (22-minigame-revisions.md, section 2.1): the tries are the limit.
    autoRange('time', 'Time', 20, 120, RCL.testTimeSec, ' s', 5, 'no timer'),
    autoRange('triesEach', 'Tries each', 1, 5, RCL.tries, '', 1),
    {
      kind: 'pick',
      id: 'tries',
      label: 'Grab tries',
      options: [
        { id: 'auto', label: 'Auto' },
        { id: 'one', label: 'One' },
        { id: 'any', label: 'Any' },
      ],
      default: 'auto',
      hint: 'Auto: any at Tiers I and II, one from Tier III',
    },
    {
      kind: 'pick',
      id: 'reach',
      label: 'Show reach',
      options: [
        { id: 'on', label: 'On' },
        { id: 'off', label: 'Off' },
      ],
      default: 'on',
      hint: 'The reach circle and rings on holds the jump can grab',
    },
  ],
  note: (settings) => {
    const n = Array.isArray(settings.hikers) ? settings.hikers.length : 0;
    return n >= 5
      ? `With ${n} hikers the color sequence can’t give everyone the same number of turns. Wyatt hasn’t decided how to handle 5 or 6 yet.`
      : null;
  },
};

// ── Sketchy Bridge (docs/design/23-minigames-final.md, section 1) ──

const SKB = BALANCE.minigames.sketchyBridge;

export const SKETCHY_BRIDGE: MinigameInfo = {
  id: 'sketchyBridge',
  name: 'Sketchy Bridge',
  baseGame: 'Balance bar',
  category: 'move',
  coop: 'turns',
  online: 'side',
  description:
    'Hold to keep each hiker in the zone as they cross. Outside it, the bridge weakens, and it never recovers.',
  status: 'ready',
  countIn: true,
  lineUp: true,
  settings: [
    TIER,
    HIKERS,
    autoRange('bridge', 'Bridge', 40, 160, SKB.integrity, '', 10),
    {
      kind: 'pick',
      id: 'showTarget',
      dev: true,
      label: 'Show the icon’s target',
      options: [
        { id: 'off', label: 'Off' },
        { id: 'on', label: 'On' },
      ],
      default: 'off',
      hint: 'A red line where the icon is heading (testing)',
    },
  ],
};

// ── Falling Rocks (docs/design/23-minigames-final.md, section 2) ──

const FRK = BALANCE.minigames.fallingRocks;

export const FALLING_ROCKS: MinigameInfo = {
  id: 'fallingRocks',
  name: 'Falling Rocks',
  baseGame: 'Side-view crossing',
  category: 'move',
  coop: 'turns',
  online: 'ghost',
  description:
    'Walk the ledge one at a time. Stop or back up where shadows grow; hide under an overhang from boulders.',
  status: 'ready',
  countIn: true,
  lineUp: true,
  settings: [
    TIER,
    HIKERS,
    autoRange('lives', 'Lives', 1, 4, FRK.lives, ''),
    {
      kind: 'pick',
      id: 'boulders',
      label: 'Boulders',
      options: [
        { id: 'auto', label: 'Auto' },
        { id: 'on', label: 'On' },
        { id: 'off', label: 'Off' },
      ],
      default: 'auto',
      hint: `Auto: from Tier ${TIER_LABELS[FRK.boulder.from as Tier]}`,
    },
  ],
};

// ── Fly Block (docs/design/23-minigames-final.md, section 3) ──

const FLK = BALANCE.minigames.flyBlock;

export const FLY_BLOCK: MinigameInfo = {
  id: 'flyBlock',
  name: 'Fly Block',
  baseGame: 'Tempest',
  category: 'reaction',
  coop: 'turns',
  online: 'side',
  description:
    'Move the swatter around the ring and block each fly in its lane before it bites the pie.',
  status: 'ready',
  countIn: true,
  lineUp: true,
  settings: [
    TIER,
    HIKERS,
    autoRange(
      'panels',
      'Panels',
      8,
      16,
      FLK.tiers[1].panels,
      '',
      2,
      byTier((t) => FLK.tiers[t].panels),
    ),
    {
      kind: 'pick',
      id: 'bees',
      label: 'Bees',
      options: [
        { id: 'auto', label: 'Auto' },
        { id: 'on', label: 'On' },
        { id: 'off', label: 'Off' },
      ],
      default: 'auto',
      hint: `Auto: from Tier ${TIER_LABELS[FLK.bee.from as Tier]}`,
    },
  ],
};

// ── Squirrel Theft (docs/design/23-minigames-final.md, section 4) ──

const SQK = BALANCE.minigames.squirrelTheft;

export const SQUIRREL_THEFT: MinigameInfo = {
  id: 'squirrelTheft',
  name: 'Squirrel Theft',
  baseGame: 'Shooting gallery',
  category: 'reaction',
  coop: 'turns',
  online: 'side',
  description:
    'Throw nuts to the squirrels to win back what they stole. Fill the HAPPY bar past the line.',
  status: 'ready',
  countIn: true,
  lineUp: true,
  settings: [
    TIER,
    HIKERS,
    autoRange('stolen', 'Stolen', 1, 6, SQK.stolenAuto, ''),
    {
      kind: 'pick',
      id: 'bears',
      label: 'Bears',
      options: [
        { id: 'auto', label: 'Auto' },
        { id: 'on', label: 'On' },
        { id: 'off', label: 'Off' },
      ],
      default: 'auto',
      hint: `Auto: from Tier ${TIER_LABELS[SQK.bear.from as Tier]}`,
    },
  ],
};

// ── Birdsong (docs/design/23-minigames-final.md, section 5) ──

const BSK = BALANCE.minigames.birdsong;

export const BIRDSONG: MinigameInfo = {
  id: 'birdsong',
  name: 'Birdsong',
  baseGame: 'Simon',
  category: 'memory',
  coop: 'turns',
  online: 'side',
  description:
    'Listen to the bird’s colored notes, then tap them back in order. Hikers take turns, a song each.',
  status: 'ready',
  lineUp: true,
  settings: [
    TIER,
    HIKERS,
    autoRange(
      'colors',
      'Colors',
      4,
      8,
      BSK.tiers[1].colors,
      '',
      1,
      byTier((t) => BSK.tiers[t].colors),
    ),
    {
      kind: 'pick',
      id: 'songs',
      label: 'Songs',
      options: [
        { id: 'auto', label: 'Auto' },
        { id: 'grow', label: 'Grow' },
        { id: 'new', label: 'New each round' },
      ],
      default: 'auto',
      hint: `Auto: the song grows at Tiers I and II, a new one each round from Tier ${TIER_LABELS[BSK.newFrom as Tier]}`,
    },
  ],
};

// ── Pack It Up (docs/design/23-minigames-final.md, section 8) ──

const PKK = BALANCE.minigames.packItUp;

/** Pack It Up's pack sizes (columns × rows) for the testing tab. */
export const PACK_SIZES: readonly (readonly [number, number])[] = [
  [4, 4],
  [5, 4],
  [5, 5],
  [6, 5],
  [6, 6],
  [7, 6],
  [8, 6],
];

export const PACK_IT_UP: MinigameInfo = {
  id: 'packItUp',
  name: 'Pack It Up',
  baseGame: 'Polyomino packing',
  category: 'puzzle',
  coop: 'together',
  online: 'puzzle',
  description: 'Drag and turn the gear to fit it all in a torn pack before time runs out.',
  status: 'ready',
  lineUp: true,
  settings: [
    TIER,
    HIKERS,
    {
      kind: 'pick',
      id: 'pack',
      label: 'Pack',
      options: [
        { id: 'auto', label: 'Auto' },
        ...PACK_SIZES.map(([c, r]) => ({ id: `${c}x${r}`, label: `${c} × ${r}` })),
      ],
      default: 'auto',
      menu: true,
      hint: `Auto (${byTier((t) => `${PKK.tiers[t].cols} × ${PKK.tiers[t].rows}`)})`,
    },
    autoRange(
      'spare',
      'Spare cells',
      0,
      3,
      PKK.tiers[1].spare,
      '',
      1,
      byTier((t) => PKK.tiers[t].spare),
    ),
  ],
};

// ── Camp Cleanup (docs/design/21-minigames-dodge-camp.md, section 4) ──

const CC = BALANCE.minigames.campCleanup;

export const CAMP_CLEANUP: MinigameInfo = {
  id: 'campCleanup',
  name: 'Camp Cleanup',
  baseGame: 'Snake',
  category: 'move',
  coop: 'time',
  online: 'live',
  description: 'Steer the party in one long line. Grab trash in your color; each piece adds a bag.',
  status: 'ready',
  countIn: true,
  atOnce: true,
  lineUp: true,
  settings: [
    TIER,
    HIKERS,
    autoRange(
      'time',
      'Time',
      30,
      120,
      CC.tiers[1].timeSec,
      ' s',
      5,
      `${byTier((t) => CC.tiers[t].timeSec)} s`,
    ),
    autoRange(
      'bags',
      'Bags each',
      1,
      8,
      CC.tiers[1].quota,
      '',
      1,
      byTier((t) => CC.tiers[t].quota),
    ),
    autoRange(
      'speed',
      'Speed',
      3,
      12,
      CC.tiers[1].speed,
      ' cells a second',
      1,
      `${byTier((t) => CC.tiers[t].speed)} cells a second`,
    ),
    override(
      'obstacles',
      'Obstacles',
      [
        ['off', 'Off'],
        ['on', 'On'],
      ],
      'Auto: from Tier III',
    ),
  ],
};

// ── The quick games of Nov 27 (docs/design/30-quick-minigames.md) ──

const IB = BALANCE.minigames.incomingBike;
const WT = BALANCE.minigames.wrongTurn;
const FB = BALANCE.minigames.fallenBranch;
const SNP = BALANCE.minigames.snaggedPack;

export const INCOMING_BIKE: MinigameInfo = {
  id: 'incomingBike',
  name: 'Incoming Bike!',
  baseGame: 'Quick-time',
  category: 'reaction',
  coop: 'turns',
  online: 'side',
  description:
    'Press the key on each bike before its ring closes, and hop aside. On a phone, draw its shape. One hiker at a time.',
  status: 'ready',
  countIn: true,
  lineUp: true,
  settings: [
    TIER,
    HIKERS,
    {
      kind: 'pick',
      id: 'input',
      label: 'Keys or swipes',
      options: [
        { id: 'auto', label: 'Auto' },
        { id: 'keys', label: 'Keys' },
        { id: 'swipe', label: 'Swipe' },
      ],
      default: 'auto',
      hint: 'Auto: swipes on a touch screen, keys everywhere else',
    },
    autoRange('hearts', 'Hearts', 1, 5, IB.hearts, ''),
  ],
};

export const WRONG_TURN: MinigameInfo = {
  id: 'wrongTurn',
  name: 'Wrong Turn',
  baseGame: 'Compass',
  category: 'reaction',
  coop: 'turns',
  online: 'side',
  description:
    'Swing the compass needle into the notch and hold it there until it locks. A bearing for each hiker.',
  status: 'ready',
  countIn: true,
  lineUp: true,
  settings: [
    TIER,
    HIKERS,
    autoRange(
      'clock',
      'Clock per bearing',
      4,
      20,
      WT.tiers[1].clockSec,
      ' s',
      1,
      `${byTier((t) => WT.tiers[t].clockSec)} s`,
    ),
  ],
};

export const FALLEN_BRANCH: MinigameInfo = {
  id: 'fallenBranch',
  name: 'Fallen Branch',
  baseGame: 'Saw it',
  category: 'rhythm',
  coop: 'turns',
  online: 'live',
  description:
    'Saw through everyone’s logs, one after another, before the clock runs out. Press A and D in turn, keeping the tempo in the zone. Each hiker passes if their log is cut.',
  status: 'ready',
  countIn: true,
  lineUp: true,
  settings: [
    TIER,
    HIKERS,
    // One clock for the party (59, section 6): a start, plus a log's time for each hiker.
    autoRange(
      'clock',
      'Clock',
      10,
      90,
      FB.startSec + FB.tiers[1].logSec * 3,
      ' s',
      1,
      `${FB.startSec} s plus ${byTier((t) => FB.tiers[t].logSec)} s a log`,
    ),
  ],
};

export const SNAGGED_PACK: MinigameInfo = {
  id: 'snaggedPack',
  name: 'Snagged Pack',
  baseGame: 'Flow',
  category: 'puzzle',
  coop: 'turns',
  online: 'side',
  description:
    'Drag each rope to the socket of its color. Ropes can’t cross. Each hiker untangles their own pack. Rings at Tiers I and II; diamonds and MAX and MIN tags from the tiers; from Tier III every cell needs a rope. A fail shows the answer.',
  status: 'ready',
  lineUp: true,
  settings: [
    TIER,
    HIKERS,
    autoRange(
      'clock',
      'Clock',
      15,
      90,
      SNP.tiers[1].clockSec,
      ' s',
      5,
      `${byTier((t) => SNP.tiers[t].clockSec)} s`,
    ),
  ],
};

/** Resource Memory (47-opportunities-and-new-challenges.md, section 6.2): an opportunity. */
export const RESOURCE_MEMORY: MinigameInfo = {
  id: 'resourceMemory',
  name: 'Resource Memory',
  baseGame: 'Memory',
  category: 'opportunity',
  coop: 'turns',
  online: 'side',
  description:
    'Match pairs of resources: every pair you find is yours. A wrong guess too many ends your turn. From Tier III the cards swap places after the preview; from Tier IV it’s dark, with a flashlight.',
  status: 'ready',
  lineUp: true,
  settings: [
    TIER,
    HIKERS,
    autoRange(
      'pairs',
      'Pairs',
      3,
      12,
      B.resourceMemory.tiers[1].pairs,
      '',
      1,
      byTier((t) => B.resourceMemory.tiers[t].pairs),
    ),
    autoRange(
      'wrong',
      'Wrong guesses',
      0,
      9,
      B.resourceMemory.tiers[1].wrong,
      '',
      1,
      byTier((t) => B.resourceMemory.tiers[t].wrong),
    ),
    autoRange(
      'swaps',
      'Swaps',
      0,
      12,
      B.resourceMemory.tiers[1].swaps,
      '',
      1,
      byTier((t) => B.resourceMemory.tiers[t].swaps),
    ),
    override('dark', 'Dark', ON_OFF, 'Auto: from Tier IV'),
  ],
};

/** Snake Slots (47-opportunities-and-new-challenges.md, section 6.3): an opportunity. */
export const SNAKE_SLOTS: MinigameInfo = {
  id: 'snakeSlots',
  name: 'Snake Slots',
  baseGame: 'Slots',
  category: 'opportunity',
  coop: 'turns',
  online: 'side',
  description:
    'Spin the snake’s slot machine. The first spin is free; cash out before the snakes steal a prize back.',
  status: 'ready',
  lineUp: true,
  settings: [TIER, HIKERS, autoRange('spins', 'Spins', 1, 9, B.snakeSlots.spins, '')],
};

/**
 * Raccoon Shuffle, the opportunity (was Rocco's Shell Game: 47, section 6.1;
 * 48, section 6.10; renamed in 77-new-hikers-citro-tub-and-sounds.md,
 * section 7, keeping its id): Raccoon Shuffle, giving. Its tiers are Raccoon
 * Shuffle's.
 */
export const ROCCO_SHELL_GAME: MinigameInfo = {
  id: 'roccoShellGame',
  name: 'Raccoon Shuffle',
  baseGame: 'Shell game',
  category: 'opportunity',
  coop: 'turns',
  online: 'side',
  description:
    'Each raccoon holds up a prize. Follow the one you want through the shuffle, then pick its bin.',
  status: 'ready',
  lineUp: true,
  settings: [
    TIER,
    HIKERS,
    override(
      'night',
      'Night',
      ON_OFF,
      `Auto: a ${RSH.tiers[4].night * 100}% chance at Tiers IV and V`,
    ),
    tuning('empties', 'Show the empty bins', 'Marks them through the shuffle, for tuning'),
  ],
};

/** Pinecone Plinko (47, section 6.4; 48, section 6.11): an opportunity. */
export const PINECONE_PLINKO: MinigameInfo = {
  id: 'pineconePlinko',
  name: 'Pinecone Plinko',
  baseGame: 'Plinko',
  category: 'opportunity',
  coop: 'turns',
  online: 'side',
  description:
    'Drop a pinecone down the knots. Each slot shows its prize; the best ones are never in the middle.',
  status: 'ready',
  lineUp: true,
  settings: [
    TIER,
    HIKERS,
    autoRange(
      'drops',
      'Drops',
      1,
      9,
      B.pineconePlinko.drops[1],
      '',
      1,
      byTier((t) => B.pineconePlinko.drops[t]),
    ),
  ],
};

/**
 * Citro Tub: Gone Fishin’s hook game in the tub (48 section 6.12; 77-new-hikers-
 * citro-tub-and-sounds.md, section 6). It keeps the id `goneFishin`. An opportunity.
 */
export const GONE_FISHIN: MinigameInfo = {
  id: 'goneFishin',
  name: 'Citro Tub',
  baseGame: 'Hook game',
  category: 'opportunity',
  coop: 'turns',
  online: 'side',
  description:
    'Drop the hook on a bottle in the tub or a chest on the bottom, and reel it in without snapping the line. Deeper is slower, and holds more.',
  status: 'ready',
  countIn: true,
  lineUp: true,
  settings: [
    TIER,
    HIKERS,
    autoRange(
      'casts',
      'Casts',
      1,
      9,
      B.goneFishin.tiers[1].casts,
      '',
      1,
      byTier((t) => B.goneFishin.tiers[t].casts),
    ),
  ],
};

/** Rock Skipping (47-opportunities-and-new-challenges.md, section 8.5): an easier Incoming Bike!. */
export const ROCK_SKIPPING: MinigameInfo = {
  id: 'rockSkipping',
  name: 'Rock Skipping',
  baseGame: 'Key timing',
  category: 'reaction',
  coop: 'turns',
  online: 'side',
  description:
    'Press the key in each ring to keep your stone skipping. The party needs enough skips.',
  status: 'ready',
  countIn: true,
  lineUp: true,
  settings: [
    TIER,
    HIKERS,
    autoRange(
      'perHiker',
      'Skips per hiker',
      1,
      12,
      B.rockSkipping.tiers[1].perHiker,
      '',
      1,
      byTier((t) => B.rockSkipping.tiers[t].perHiker),
    ),
  ],
};

/** Coastal Cliff (47-opportunities-and-new-challenges.md, section 8.6; run then jump, 48 section 6.6): a passing challenge, Oregon Coast only. */
export const COASTAL_CLIFF: MinigameInfo = {
  id: 'coastalCliff',
  name: 'Coastal Cliff',
  baseGame: 'Long jump',
  category: 'reaction',
  coop: 'turns',
  online: 'ghost',
  description:
    'Press left and right in turn to run, then jump at the rock onto the goal zone at the cliff’s edge. Short goes back; over the edge is a Fall.',
  status: 'ready',
  countIn: true,
  lineUp: true,
  settings: [
    TIER,
    HIKERS,
    autoRange(
      'zone',
      'Goal zone',
      20,
      140,
      B.coastalCliff.tiers[1].zone,
      '',
      2,
      byTier((t) => B.coastalCliff.tiers[t].zone),
    ),
  ],
};

/** Rope Swing (47-opportunities-and-new-challenges.md, section 8.1): a passing challenge. */
export const ROPE_SWING: MinigameInfo = {
  id: 'ropeSwing',
  name: 'Rope Swing',
  baseGame: 'One button',
  category: 'move',
  coop: 'turns',
  online: 'ghost',
  description: 'Swing across the gorge, rope to rope: hold to power up a jump, and let go to jump.',
  status: 'ready',
  countIn: true,
  lineUp: true,
  settings: [
    TIER,
    HIKERS,
    autoRange('ropes', 'Ropes', 1, 16, ropeCount(1), '', 1, byTier(ropeCount)),
  ],
};

/** Floor Is Lava (47-opportunities-and-new-challenges.md, section 8.7): a passing challenge, Lava Lands only. */
export const FLOOR_IS_LAVA: MinigameInfo = {
  id: 'floorIsLava',
  name: 'Floor Is Lava',
  baseGame: 'Platformer',
  category: 'move',
  coop: 'turns',
  online: 'hostWorld',
  description: 'Jump up the ledges to the crater rim before the lava catches you.',
  status: 'ready',
  countIn: true,
  lineUp: true,
  settings: [
    TIER,
    HIKERS,
    autoRange(
      'height',
      'Climb',
      300,
      1400,
      B.floorIsLava.tiers[1].height,
      '',
      20,
      byTier((t) => B.floorIsLava.tiers[t].height),
    ),
  ],
};

/** Honey Beekout (47-opportunities-and-new-challenges.md, section 8.2; 48, section 6.7): Breakout with a bee. */
export const BEEKOUT: MinigameInfo = {
  id: 'beekout',
  name: 'Honey Beekout',
  baseGame: 'Breakout',
  category: 'reaction',
  coop: 'turns',
  online: 'side',
  description: `Bounce the bee to break the comb and catch the honey jars before time runs out. Each hiker has ${B.beekout.chances} chances.`,
  status: 'ready',
  countIn: true,
  lineUp: true,
  settings: [TIER, HIKERS],
};

/** Line-Off (47-opportunities-and-new-challenges.md, section 8.3): Camp Cleanup against an ant line. */
export const LINE_OFF: MinigameInfo = {
  id: 'lineOff',
  name: 'Line-Off',
  baseGame: 'Snake',
  category: 'move',
  coop: 'time',
  online: 'live',
  description: 'Grow the party’s line longer than the ant line before the clock runs out.',
  status: 'ready',
  countIn: true,
  atOnce: true,
  settings: [TIER, HIKERS, autoRange('clock', 'Clock', 20, 120, B.lineOff.clockSec, ' s', 5)],
};

/** Bountiful Ranger Station (the old Abandoned Ranger Station; 47, section 6.6; 48, section 6.5): an opportunity. */
export const ABANDONED_STATION: MinigameInfo = {
  id: 'abandonedStation',
  name: 'Bountiful Ranger Station',
  baseGame: 'Search',
  category: 'opportunity',
  coop: 'turns',
  online: 'hostWorld',
  description:
    'Search the dark station with your headlamp before time runs out. Keep whatever you find. Rangers kick you out if they catch you; a ghost kept in your light takes time off the clock.',
  status: 'ready',
  countIn: true,
  lineUp: true,
  settings: [
    TIER,
    HIKERS,
    autoRange(
      'sec',
      'Time',
      15,
      120,
      B.abandonedStation.tiers[1].sec,
      ' s',
      5,
      byTier((t) => B.abandonedStation.tiers[t].sec),
    ),
    autoRange(
      'rangers',
      'Rangers',
      0,
      5,
      B.abandonedStation.tiers[1].rangers,
      '',
      1,
      byTier((t) => B.abandonedStation.tiers[t].rangers),
    ),
    autoRange(
      'ghosts',
      'Ghosts',
      0,
      5,
      B.abandonedStation.tiers[1].ghosts,
      '',
      1,
      byTier((t) => B.abandonedStation.tiers[t].ghosts),
    ),
    // The share of boxes and cabinets that are haunted (53, section 10).
    autoRange(
      'haunted',
      'Haunted',
      0,
      100,
      Math.round(B.abandonedStation.hauntedShare * 100),
      ' %',
      5,
    ),
  ],
};

/**
 * Abandoned Ranger Station (was Creepy; 47-opportunities-and-new-challenges.md, section 8.4; 48,
 * section 6.4; 55, section 2): find 3 keys while bears patrol. Rooms are each area's (one screen).
 */
export const CREEPY_STATION: MinigameInfo = {
  id: 'creepyStation',
  name: 'Abandoned Ranger Station',
  baseGame: 'Stealth',
  category: 'search',
  coop: 'turns',
  online: 'hostWorld',
  description:
    'Find 3 keys in the dark station, then get out the back door. Hide from the bears in lockers and barrels. Keep the resources you pick up, unless a bear catches you.',
  status: 'ready',
  countIn: true,
  lineUp: true,
  roles: true,
  settings: [
    TIER,
    HIKERS,
    autoRange(
      'rooms',
      'Rooms per area',
      4,
      12,
      B.creepyStation.tiers[1].rooms,
      '',
      1,
      byTier((t) => B.creepyStation.tiers[t].rooms),
    ),
  ],
};

/** CairnStacker (48-hikers-games-and-gallery.md, section 9). */
export const CAIRN_STACKER: MinigameInfo = {
  id: 'cairnStacker',
  name: 'Cairn Stacker',
  baseGame: 'Stacker',
  category: 'opportunity',
  coop: 'turns',
  online: 'side',
  description:
    'Stack a cairn row by row for prizes at rows 4, 8 and 12. Take it, or keep stacking.',
  status: 'ready',
  countIn: true,
  lineUp: true,
  settings: [
    TIER,
    HIKERS,
    autoRange(
      'width',
      'Row width',
      2,
      6,
      B.cairnStacker.tiers[1].width,
      '',
      1,
      byTier((t) => B.cairnStacker.tiers[t].width),
    ),
  ],
};

/** RaccoonCards (48-hikers-games-and-gallery.md, section 9). */
export const RACCOON_CARDS: MinigameInfo = {
  id: 'raccoonCards',
  name: 'Raccoon Cards',
  baseGame: 'Higher or lower',
  category: 'opportunity',
  coop: 'turns',
  online: 'side',
  description: 'Guess whether Rocco’s next card is higher or lower. Take the pot, or go on.',
  status: 'ready',
  lineUp: true,
  settings: [TIER, HIKERS],
};

/**
 * CocoaCounter (48-hikers-games-and-gallery.md, section 9; rebuilt in 50, section 6), with
 * sliders for its bars: the mugs a pot holds and the mugs the tray holds, and (53, section 18)
 * the party's shift.
 */
export const COCOA_COUNTER: MinigameInfo = {
  id: 'cocoaCounter',
  name: 'Cocoa Counter',
  baseGame: 'Tapper',
  category: 'opportunity',
  coop: 'time',
  online: 'hostWorld',
  description: 'Warm up the cold: brew the right cocoa and slide it down the counters.',
  status: 'ready',
  countIn: true,
  atOnce: true,
  lineUp: true,
  settings: [
    TIER,
    HIKERS,
    autoRange(
      'holds',
      'Mugs a brewer holds',
      1,
      B.cocoaCounter.most.holds,
      holdsAt(1),
      '',
      1,
      byTier(holdsAt),
    ),
    autoRange(
      'trayMax',
      'Mugs you can carry',
      1,
      B.cocoaCounter.most.trayMax,
      B.cocoaCounter.trayMax,
      '',
    ),
    autoRange(
      'time',
      'Time',
      10,
      B.cocoaCounter.most.timeSec,
      B.cocoaCounter.shiftSec,
      ' s',
      5,
      `${B.cocoaCounter.shiftSec} s, +${B.cocoaCounter.shiftPerHikerSec} s per extra hiker`,
    ),
  ],
};

/** CampfireSingAlong (48-hikers-games-and-gallery.md, section 9). */
export const CAMPFIRE_SING_ALONG: MinigameInfo = {
  id: 'campfireSingAlong',
  name: 'Campfire Sing-Along',
  baseGame: 'Rhythm',
  category: 'opportunity',
  coop: 'turns',
  online: 'live',
  description: 'Hit the notes as they reach the fire. The better you sing, the more Morale.',
  status: 'ready',
  countIn: true,
  lineUp: true,
  settings: [TIER, HIKERS],
};

/** BerryPatch (48-hikers-games-and-gallery.md, section 9; rebuilt in 53, section 13; colors and a clock in 57, section 4). */
export const BERRY_PATCH: MinigameInfo = {
  id: 'berryPatch',
  name: 'Berry Patch',
  baseGame: 'Maze chase',
  category: 'move',
  coop: 'turns',
  online: 'hostWorld',
  description:
    'Pick berries in the hedge maze before the party’s clock runs out; each counts for the hiker of its color. Four bears, each with its own ways; honey lures them.',
  status: 'ready',
  countIn: true,
  lineUp: true,
  settings: [
    TIER,
    HIKERS,
    autoRange(
      'bears',
      'Bears',
      1,
      BEAR_KINDS.length,
      B.berryPatch.tiers[1].bears,
      '',
      1,
      `${byTier((t) => B.berryPatch.tiers[t].bears)}: big, cub, grizzly, black, in that order`,
    ),
    // Screenshots and checking one bear's ways (53, section 13).
    {
      kind: 'pick',
      id: 'bear',
      dev: true,
      label: 'One bear',
      options: [
        { id: 'auto', label: 'Off' },
        { id: 'big', label: 'Big bear' },
        { id: 'cub', label: 'Cub' },
        { id: 'grizzly', label: 'Grizzly' },
        { id: 'black', label: 'Black bear' },
      ],
      default: 'auto',
      hint: 'Just this bear, in place of the Bears setting',
    },
    {
      kind: 'pick',
      id: 'maze',
      dev: true,
      label: 'Maze',
      options: [{ id: 'auto', label: 'Auto' }, ...MAZES.map((m) => ({ id: m.id, label: m.name }))],
      default: 'auto',
      hint: 'Auto picks one by the seed (mirrored half the time)',
    },
    {
      kind: 'pick',
      id: 'setup',
      dev: true,
      label: 'Start with',
      options: [
        { id: 'auto', label: 'Nothing' },
        { id: 'out', label: 'Bears out' },
        { id: 'hiding', label: 'Hiding' },
        { id: 'lure', label: 'A lure' },
      ],
      default: 'auto',
      hint: 'For stills: the bears out of the den (the black bear eating spare berries), the hiker hidden in tall grass, or the bears eating a lure',
    },
  ],
};

/** EmberWatch (48-hikers-games-and-gallery.md, section 9). */
export const EMBER_WATCH: MinigameInfo = {
  id: 'emberWatch',
  name: 'Ember Watch',
  baseGame: 'Missile defense',
  category: 'reaction',
  coop: 'turns',
  online: 'live',
  description: 'Splash the falling embers before they reach the tents.',
  status: 'ready',
  countIn: true,
  lineUp: true,
  settings: [TIER, HIKERS],
};

/** Hailstorm (48-hikers-games-and-gallery.md, section 9). */
export const HAILSTORM: MinigameInfo = {
  id: 'hailstorm',
  name: 'Hailstorm',
  baseGame: 'Asteroids',
  category: 'move',
  coop: 'turns',
  online: 'live',
  description: 'Break the hail with snowballs before it breaks you.',
  status: 'ready',
  countIn: true,
  lineUp: true,
  settings: [TIER, HIKERS],
};

/** Corral (48-hikers-games-and-gallery.md, section 9). */
export const CORRAL: MinigameInfo = {
  id: 'corral',
  name: 'Corral',
  baseGame: 'Qix',
  category: 'move',
  coop: 'turns',
  online: 'hostWorld',
  description: 'Rope off the meadow while the elk roams. If it touches your rope, it snaps.',
  status: 'ready',
  countIn: true,
  lineUp: true,
  settings: [TIER, HIKERS],
};

/** Logjam (48-hikers-games-and-gallery.md, section 9). */
export const LOGJAM: MinigameInfo = {
  id: 'logjam',
  name: 'Logjam',
  baseGame: 'Sliding blocks',
  category: 'puzzle',
  coop: 'turns',
  online: 'side',
  description: 'Slide the logs to free the canoe.',
  status: 'ready',
  lineUp: true,
  settings: [TIER, HIKERS],
};

/** Sun Spark (98-new-games.md, section 2). */
export const SUN_SPARK: MinigameInfo = {
  id: 'sunSpark',
  name: 'Sun Spark',
  baseGame: 'Laser mirrors',
  category: 'puzzle',
  coop: 'turns',
  online: 'puzzle',
  description: 'Bounce the sun through the magnifying glass to light the fire.',
  status: 'ready',
  lineUp: true,
  settings: [TIER, HIKERS],
};

/** Tumble Box (98-new-games.md, section 3). */
export const TUMBLE_BOX: MinigameInfo = {
  id: 'tumbleBox',
  name: 'Tumble Box',
  baseGame: 'Tilt maze',
  category: 'puzzle',
  coop: 'turns',
  online: 'puzzle',
  description: 'Tilt a puzzle box to slide over every acorn and out the hatch.',
  status: 'ready',
  lineUp: true,
  settings: [TIER, HIKERS],
};

/** Clear the Trail (98-new-games.md, section 5). */
export const CLEAR_TRAIL: MinigameInfo = {
  id: 'clearTrail',
  name: 'Clear the Trail',
  baseGame: 'Sokoban',
  category: 'puzzle',
  coop: 'turns',
  // One trail with a hiker for each player.
  online: 'hostWorld',
  description: 'Push the boulders into the holes and the logs across the creeks, then walk out.',
  status: 'ready',
  lineUp: true,
  settings: [TIER, HIKERS],
};

/** TLC Needed (98-new-games.md, section 6). */
export const TLC_NEEDED: MinigameInfo = {
  id: 'tlcNeeded',
  name: 'TLC Needed',
  baseGame: 'Bomb disposal',
  category: 'puzzle',
  coop: 'together',
  atOnce: true,
  countIn: true,
  online: 'live',
  players: [1, COOP_PLAYERS_MAX],
  pairs: true,
  description:
    'Fix every part of the broken TrailMate with the Repair Manual before its battery dies.',
  status: 'ready',
  lineUp: true,
  jobs: tlcJobs,
  settings: [
    TIER,
    HIKERS,
    {
      kind: 'choice',
      id: 'devices',
      label: 'DEVICES',
      options: [1, 2],
      default: 1,
      hint: 'With 2, bots play the other hikers',
    },
    {
      kind: 'autoRange',
      id: 'parts',
      label: 'PARTS',
      min: 3,
      max: 6,
      autoValue: BALANCE.minigames.tlcNeeded.tiers[3].parts,
      hint: 'Auto: the tier’s. A tier has only its own parts',
    },
  ],
};

const WF98 = BALANCE.minigames.waterFilter;

/** Water Filter (98-new-games.md, section 4). */
export const WATER_FILTER: MinigameInfo = {
  id: 'waterFilter',
  name: 'Water Filter',
  baseGame: 'Water sort',
  category: 'puzzle',
  // One table: whoever has the device pours.
  coop: 'together',
  online: 'puzzle',
  description: 'Pour the mixed water back into everyone’s own canteens.',
  status: 'ready',
  lineUp: true,
  settings: [
    TIER,
    HIKERS,
    autoRange(
      'colors',
      'Colors',
      3,
      WF98.mostColors,
      WF98.tiers[1].colors,
      '',
      1,
      byTier((t) => WF98.tiers[t].colors),
    ),
  ],
};

const HDK = B.hikerDice;

/**
 * Hiker Dice (49-tutorial-gallery-and-rewards.md, section 5): an
 * opportunity, listed under Guess and luck. Hikers can sit out at Line up.
 */
export const HIKER_DICE: MinigameInfo = {
  id: 'hikerDice',
  name: 'Hiker Dice',
  baseGame: 'Pig Dice',
  category: 'luck',
  coop: 'turns',
  online: 'side',
  opportunity: true,
  description: 'Roll for prizes, and stop before the dice turn on you.',
  status: 'ready',
  lineUp: true,
  sitOut: true,
  settings: [
    TIER,
    HIKERS,
    autoRange('reds', 'Red faces to start', 1, HDK.most.reds, HDK.redsToStart, ''),
    autoRange(
      'rollsPerRed',
      'Rolls before another red',
      1,
      HDK.most.rollsPerRed,
      HDK.rollsPerRed,
      '',
    ),
  ],
};

// ── Leaf Search and Beach Glass (52-gallery-dodge-biome-games-and-muffin.md, section 4.1) ──

const LSK = B.leafSearch;

/**
 * Leaf Search, with its Beach Glass skin (`skin: 'beachGlass'`, from the
 * card; the testing tab's `#…&skin=beachGlass`). The whole party plays one
 * board together, so there's no Line up.
 */
export const LEAF_SEARCH: MinigameInfo = {
  id: 'leafSearch',
  name: 'Leaf Search',
  baseGame: 'Search',
  category: 'search',
  coop: 'together',
  online: 'puzzle',
  // One line for both looks (Claude's call; the cards carry 52-game-text.md's card text).
  description: 'Clear the leaves or stones to find everyone’s things before time runs out.',
  status: 'ready',
  countIn: true,
  atOnce: true,
  lineUp: false,
  settings: [
    TIER,
    HIKERS,
    autoRange(
      'time',
      'Time',
      10,
      60,
      LSK.tiers[1].sec,
      ' s',
      1,
      `${byTier((t) => LSK.tiers[t].sec)} s`,
    ),
    autoRange(
      'cover',
      'Leaves or stones',
      LSK.minCover,
      80,
      LSK.tiers[1].leaves,
      '',
      1,
      `the tier's: ${TIERS.map((t) => LSK.tiers[t].leaves).join(', ')} leaves, or ${TIERS.map((t) => LSK.tiers[t].stones).join(', ')} stones`,
    ),
    autoRange(
      'decoys',
      'Decoys',
      0,
      8,
      LSK.tiers[1].decoys,
      '',
      1,
      byTier((t) => LSK.tiers[t].decoys),
    ),
    override('falling', 'Falling cover', ON_OFF, 'Auto: from Tier IV'),
  ],
};

// ── Pile Jump and Cliff Dive (52-gallery-dodge-biome-games-and-muffin.md, section 4.3) ──

const PJ = B.pileJump;

/**
 * Pile Dive (Pile Jump until Dec 11; its id stays `pileJump`: 62, section 2),
 * with its Cliff Dive skin (`skin: 'cliffDive'`, from the card; the testing
 * tab's `#…&skin=cliffDive`). One hiker at a time.
 */
export const PILE_JUMP: MinigameInfo = {
  id: 'pileJump',
  name: 'Pile Dive',
  baseGame: 'Falling',
  category: 'move',
  coop: 'turns',
  online: 'ghost',
  // One line for both looks (Claude's call; the cards carry 52-game-text.md's card text).
  description: 'Jump, steer past what’s in the way, and land on the target.',
  status: 'ready',
  countIn: true,
  lineUp: true,
  settings: [
    TIER,
    HIKERS,
    autoRange(
      'target',
      'Target width',
      20,
      100,
      PJ.tiers[1].target,
      '',
      2,
      byTier((t) => PJ.tiers[t].target),
    ),
    autoRange(
      'screens',
      'Drop (screens)',
      2,
      8,
      PJ.tiers[1].screens,
      '',
      1,
      byTier((t) => PJ.tiers[t].screens),
    ),
    autoRange(
      'fall',
      'Fall speed',
      60,
      200,
      PJ.tiers[1].fall,
      '',
      5,
      byTier((t) => PJ.tiers[t].fall),
    ),
    autoRange('hearts', 'Hearts', 1, 5, PJ.hearts, ''),
    override('gusts', 'Gusts', ON_OFF, 'Auto: from Tier III'),
  ],
};

// ── Leaf Raker (52-gallery-dodge-biome-games-and-muffin.md, section 4.2;
// one rake for the party, 53-dec-7-fixes-games-and-dodge-weather.md, section 15) ──

const LRK = B.leafRaker;

/** Leaf Raker: the party's leaves, each in their color, raked onto the tarp by the first in line. */
export const LEAF_RAKER: MinigameInfo = {
  id: 'leafRaker',
  name: 'Leaf Raker',
  baseGame: 'Raking',
  category: 'move',
  coop: 'time',
  online: 'live',
  // Claude's line (the card carries 52-game-text.md's card text).
  description: 'Rake everyone’s leaves onto the tarp before time runs out.',
  status: 'ready',
  countIn: true,
  atOnce: true,
  // The line's order picks the raker: the first hiker in it.
  lineUp: true,
  settings: [
    TIER,
    HIKERS,
    // 'each', not 'goal': a goal saved before Dec 7 was the party's total, and is dropped.
    autoRange(
      'each',
      'Leaves for each hiker',
      1,
      30,
      LRK.tiers[1].goal,
      '',
      1,
      byTier((t) => LRK.tiers[t].goal),
    ),
    autoRange(
      'time',
      'Time',
      10,
      120,
      LRK.time.base + LRK.time.perHiker * BALANCE.party.size,
      ' s',
      1,
      `${LRK.time.base} s + ${LRK.time.perHiker} s a hiker`,
    ),
    override('gusts', 'Gusts', ON_OFF, 'Auto: from Tier III'),
    override('edge', 'Leaves blow off the tarp’s edge', ON_OFF, 'Auto: from Tier IV, in a gust'),
  ],
};

export const MINIGAMES: readonly MinigameInfo[] = [
  DODGE,
  CROSSING,
  TRAIN,
  RAFTING,
  TRAILS,
  ROCK_CLIMB,
  CAMP_CLEANUP,
  SKETCHY_BRIDGE,
  FALLING_ROCKS,
  TRAILDLE,
  FIND_PATH,
  FAKE_SIGNS,
  TRAIL_MAP,
  PICTURE_PUZZLE,
  CRACKED_POTS,
  MINEFIELD,
  THIN_ICE,
  PACK_IT_UP,
  SNAGGED_PACK,
  REMEMBER_PATH,
  MEMORY,
  SAFARI,
  CROSSROADS,
  BIRDSONG,
  FIND_OBJECT,
  SPOOKY_GHOST,
  TRAIL_BLOCKS,
  SLEEPING_BEAR,
  WHACKOON,
  TRAIL_BLAZES,
  FIREFLY_CATCH,
  SIZE_UP,
  FLY_SWATTER,
  FLY_BLOCK,
  SQUIRREL_THEFT,
  INCOMING_BIKE,
  WRONG_TURN,
  FALLEN_BRANCH,
  RACCOON_SHUFFLE,
  HIKER_DICE,
  RESOURCE_MEMORY,
  SNAKE_SLOTS,
  ROCCO_SHELL_GAME,
  PINECONE_PLINKO,
  GONE_FISHIN,
  ROCK_SKIPPING,
  COASTAL_CLIFF,
  ROPE_SWING,
  FLOOR_IS_LAVA,
  BEEKOUT,
  LINE_OFF,
  ABANDONED_STATION,
  CREEPY_STATION,
  CAIRN_STACKER,
  RACCOON_CARDS,
  COCOA_COUNTER,
  CAMPFIRE_SING_ALONG,
  BERRY_PATCH,
  EMBER_WATCH,
  HAILSTORM,
  CORRAL,
  LOGJAM,
  LEAF_SEARCH,
  PILE_JUMP,
  LEAF_RAKER,
  SUN_SPARK,
  TUMBLE_BOX,
  WATER_FILTER,
  CLEAR_TRAIL,
  TLC_NEEDED,
];

/**
 * The co-op games (89-co-op-games.md), in a list of their own: they need two
 * players or more, so stamps, unlocks, Custom's list and the Daily never
 * count them.
 */
export const COOP_GAMES: readonly MinigameInfo[] = [
  {
    id: 'sortResource',
    name: 'Sort Resource',
    baseGame: 'Keep Talking and Nobody Explodes',
    category: 'together',
    // Only on tiles online: nobody passes one device round for it.
    coop: 'together',
    players: [COOP_PLAYERS_MIN, COOP_PLAYERS_MAX],
    online: 'puzzle',
    description: 'Sort everything on the table. The notes that say where are split between you.',
    status: 'ready',
    countIn: true,
    settings: [TIER, HIKERS],
  },
  {
    id: 'buildTent',
    name: 'Build-a-Tent',
    baseGame: 'Fetch Quest (Mario Party 9)',
    category: 'together',
    coop: 'together',
    players: [COOP_PLAYERS_MIN, COOP_PLAYERS_MAX],
    online: 'hostWorld',
    description: 'Camp is in the middle of a hedge maze. Fetch the tent’s pieces from its edges.',
    status: 'ready',
    countIn: true,
    settings: [TIER, HIKERS],
  },
  {
    id: 'trailCrew',
    name: 'Trail Crew',
    baseGame: 'Crops ’n’ Robbers and Logjam',
    category: 'together',
    coop: 'together',
    players: [COOP_PLAYERS_MIN, COOP_PLAYERS_MAX],
    online: 'hostWorld',
    description:
      'A storm buried the trail. Clear every log, rock, puddle and critter, and swap tools to do it.',
    status: 'ready',
    countIn: true,
    settings: [TIER, HIKERS],
    lineUp: true,
    jobs: (n) => ['AXE', 'PICKAXE', 'BUCKET', 'WHISTLE'].slice(0, n),
  },
  {
    id: 'supplyLine',
    name: 'Supply Line',
    baseGame: 'Two-Axis Taxi',
    category: 'together',
    coop: 'together',
    players: [COOP_PLAYERS_MIN, COOP_PLAYERS_MAX],
    online: 'hostWorld',
    description:
      'A basket of supplies rides through a canyon to camp, and each player steers only their own directions.',
    status: 'ready',
    countIn: true,
    settings: [TIER, HIKERS],
    lineUp: true,
    jobs: (n) =>
      n === 2
        ? ['UP AND DOWN', 'LEFT AND RIGHT']
        : n === 3
          ? ['UP', 'DOWN', 'LEFT AND RIGHT']
          : ['UP', 'DOWN', 'LEFT', 'RIGHT'],
  },
  {
    id: 'lostMaze',
    name: 'Lost in the Maze',
    baseGame: 'Murky Maze',
    category: 'together',
    coop: 'together',
    players: [COOP_PLAYERS_MIN, COOP_PLAYERS_MAX],
    online: 'live',
    description:
      'A foggy hedge maze at dusk, and everyone’s map is turned a different way. Find your things, then each other.',
    status: 'ready',
    countIn: true,
    settings: [TIER, HIKERS],
  },
  {
    id: 'mapCompass',
    name: 'Map & Compass',
    baseGame: 'Orienteering',
    category: 'together',
    coop: 'together',
    players: [COOP_PLAYERS_MIN, COOP_PLAYERS_MAX],
    online: 'live',
    description:
      'One walks a forest that looks the same everywhere, and one reads the map. Talk about what you see.',
    status: 'ready',
    countIn: true,
    settings: [TIER, HIKERS],
    lineUp: true,
    jobs: (n) => ['WALKS', 'READS THE MAP', 'WALKS', 'READS THE MAP'].slice(0, n),
  },
  {
    id: 'canoeCarry',
    name: 'Canoe Carry',
    baseGame: 'Carry the Glass',
    category: 'together',
    coop: 'together',
    players: [COOP_PLAYERS_MIN, COOP_PLAYERS_MAX],
    online: 'hostWorld',
    description:
      'Carry a canoe through the woods to the lake without bumping it. Each of you walks your own end.',
    status: 'ready',
    countIn: true,
    settings: [TIER, HIKERS],
    lineUp: true,
    jobs: canoeJobs,
  },
  {
    id: 'coverMe',
    name: 'Cover Me!',
    baseGame: 'Wyatt’s idea',
    category: 'together',
    coop: 'together',
    players: [COOP_PLAYERS_MIN, COOP_PLAYERS_MAX],
    online: 'hostWorld',
    description:
      'One picks huckleberries while wasps dive, and the other pops them with a slingshot.',
    status: 'ready',
    countIn: true,
    settings: [TIER, HIKERS],
    lineUp: true,
    jobs: coverJobs,
  },
  {
    id: 'shadowPuppets',
    name: 'Shadow Puppets',
    baseGame: 'Shadow Play',
    category: 'together',
    coop: 'together',
    players: [COOP_PLAYERS_MIN, COOP_PLAYERS_MAX],
    online: 'puzzle',
    description: 'Everyone’s hands make one shadow on the tent wall.',
    status: 'ready',
    countIn: true,
    settings: [TIER, HIKERS],
  },
  // Bear Breakfast (98-new-games.md, section 7).
  {
    id: 'bearBreakfast',
    name: 'Bear Breakfast',
    baseGame: 'Overcooked',
    category: 'together',
    coop: 'together',
    players: [COOP_PLAYERS_MIN, COOP_PLAYERS_MAX],
    online: 'hostWorld',
    description:
      'Bears have come to camp for breakfast. Fetch, chop, cook and plate what they ask for.',
    status: 'ready',
    countIn: true,
    settings: [TIER, HIKERS],
    lineUp: true,
    jobs: (n) => BREAKFAST_JOBS.slice(0, n),
  },
];

/** The testing tab's list: each category with its games, in order (empty ones left out). */
export const MINIGAMES_BY_CATEGORY = CATEGORIES.map((c) => ({
  ...c,
  games: MINIGAMES.filter((m) => m.category === c.id),
})).filter((c) => c.games.length > 0);

/** The testing tab's list: those, then the co-op games under Together (89, section 2). */
export const TESTING_LIST = [
  ...MINIGAMES_BY_CATEGORY,
  ...CATEGORIES.filter((c) => c.id === 'together' && COOP_GAMES.length > 0).map((c) => ({
    ...c,
    // And the ones with a card of their own that pair tiles hold too (98, section 8).
    games: [...COOP_GAMES, ...MINIGAMES.filter((m) => m.pairs)],
  })),
];

export const MINIGAME_BY_ID: ReadonlyMap<string, MinigameInfo> = new Map(
  [...MINIGAMES, ...COOP_GAMES].map((m) => [m.id, m]),
);

/**
 * A game's name in a list that holds both games of one name (the Minigame
 * testing tab, the Daily's games): the opportunity adds "(opportunity)", as
 * Raccoon Shuffle's does (77-new-hikers-citro-tub-and-sounds.md, section 7).
 */
export function listName(info: Pick<MinigameInfo, 'id' | 'name' | 'category'>): string {
  const twin = MINIGAMES.some((m) => m.id !== info.id && m.name === info.name);
  return twin && info.category === 'opportunity' ? `${info.name} (opportunity)` : info.name;
}

/** Each setting at its default. */
export function defaultSettings(info: MinigameInfo): MinigameSettings {
  return Object.fromEntries(
    info.settings.map((s) => [s.id, s.kind === 'autoRange' ? 'auto' : s.default]),
  );
}

/**
 * Settings made valid: numbers clamped to their range or snapped to an
 * option, hikers limited to the allowed ones and the most allowed (a
 * remembered setting from an older version can't break the game).
 */
export function cleanSettings(
  info: MinigameInfo,
  given: Partial<Record<string, unknown>>,
  allowedHikers: readonly string[],
): MinigameSettings {
  const out: MinigameSettings = {};
  for (const s of info.settings) out[s.id] = cleanOne(s, given[s.id], allowedHikers);
  return out;
}

function cleanOne(
  s: MinigameSetting,
  value: unknown,
  allowedHikers: readonly string[],
): MinigameSettingValue {
  if (s.kind === 'autoRange') {
    if (value === 'off' && s.off) return 'off';
    if (value === 'auto' || typeof value !== 'number' || !Number.isFinite(value)) return 'auto';
    const step = s.step ?? 1;
    const snapped = s.min + Math.round((value - s.min) / step) * step;
    return Math.min(s.max, Math.max(s.min, snapped));
  }
  if (s.kind === 'style' || s.kind === 'pick') {
    return typeof value === 'string' && s.options.some((o) => o.id === value) ? value : s.default;
  }
  if (s.kind === 'hikers') {
    const list = Array.isArray(value)
      ? value.filter((v): v is string => typeof v === 'string')
      : [];
    const kept = [...new Set(list)].filter((id) => allowedHikers.includes(id)).slice(0, s.max);
    return kept.length >= s.min ? kept : s.default.filter((id) => allowedHikers.includes(id));
  }
  const n = typeof value === 'number' && Number.isFinite(value) ? Math.round(value) : s.default;
  if (s.kind === 'choice') return s.options.includes(n) ? n : s.default;
  return Math.min(s.max, Math.max(s.min, n));
}

/** What stands on the tile for each Crossing version, for the end screen's tile line. */
const CROSSING_THINGS: Readonly<Record<string, TileThing>> = {
  road: { name: 'traffic' },
  river: { name: 'river' },
  critter: { name: 'critters', plural: true },
  mixed: { name: 'crossing' },
};

/** What stands on the tile for each Trail Block, for the end screen's tile line. */
const TRAIL_BLOCK_THINGS: Readonly<Record<string, TileThing>> = {
  chop: { name: 'tree' },
  rockslide: { name: 'rockslide' },
  river: { name: 'flood' },
  animals: { name: 'animals', plural: true },
};

/**
 * What the end screen says about a game (16-challenge-end-screen.md): its
 * name (the version or the animal where there is one) and tier, "CHOP TREE ·
 * TIER II", and what stands on the tile for a passing challenge.
 */
export function endInfo(
  info: MinigameInfo,
  settings: MinigameSettings,
): { subtitle: string; thing: TileThing } {
  let name = info.name;
  let thing: TileThing = { name: info.name };
  if (info.id === 'trailBlocks') {
    const v =
      TRAIL_BLOCK_VERSIONS.find((x) => x.id === settings.version) ?? TRAIL_BLOCK_VERSIONS[0]!;
    name = v.name;
    thing = TRAIL_BLOCK_THINGS[v.id] ?? thing;
  }
  if (info.id === 'dodge')
    name = ANIMALS[isAnimal(settings.animal) ? settings.animal : 'bees'].name;
  if (info.id === 'sleepingBear') thing = { name: 'bear' };
  if (info.id === 'crossing') {
    const v = CROSSING_VERSIONS.find((x) => x.id === settings.version) ?? CROSSING_VERSIONS[0]!;
    name = v.id === 'mixed' ? 'Road and River Crossing' : v.name;
    thing = CROSSING_THINGS[v.id] ?? thing;
  }
  if (info.id === 'train') thing = { name: 'trains', plural: true };
  if (info.id === 'trails') {
    const t = TRAIL_TYPES.find((x) => x.id === settings.type) ?? TRAIL_TYPES[0]!;
    name = t.name;
    thing = { name: 'trail' };
  }
  if (info.id === 'rockClimb') thing = { name: 'wall' };
  if (info.id === 'rafting') thing = { name: 'rapids', plural: true };
  if (info.id === 'campCleanup') thing = { name: 'campsite' };
  if (info.id === 'ropeSwing') thing = { name: 'gorge' };
  if (info.id === 'coastalCliff') thing = { name: 'cliff' };
  if (info.id === 'floorIsLava') thing = { name: 'lava' };
  // 48-hikers-games-and-gallery.md, section 9.11.
  if (info.id === 'berryPatch') thing = { name: 'patch' };
  if (info.id === 'corral') thing = { name: 'meadow' };
  if (info.id === 'emberWatch') thing = { name: 'camp' };
  // 52-gallery-dodge-biome-games-and-muffin.md, section 4: the skins' names.
  if (info.id === 'leafSearch' && settings.skin === 'beachGlass') name = 'Beach Glass';
  if (info.id === 'pileJump' && settings.skin === 'cliffDive') name = 'Cliff Dive';
  const tier = isTier(settings.tier) ? ` · Tier ${TIER_LABELS[settings.tier]}` : '';
  return { subtitle: `${name}${tier}`.toUpperCase(), thing };
}
