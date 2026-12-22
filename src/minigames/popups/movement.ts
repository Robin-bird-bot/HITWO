/**
 * The pop-up content for Movement and dodging (docs/design/20-challenge-popup.md,
 * version 3, section 7): Dodge (every animal), Camp Cleanup, Crossing,
 * Train!, Rafting, Trails and Rock Climb. How to play uses this run's
 * numbers after Prepare; rule lines show only when they apply.
 */
import { BALANCE } from '../../config/balance';
import { VERSIONS as CROSSING_VERSIONS } from '../crossing/logic';
import {
  ANIMALS,
  EAGLE_NAMES,
  EAGLE_VERSIONS,
  eagleVersionFor,
  isAnimal,
  levelFor,
} from '../dodge/animals';
import { autoLength, groundFor } from '../dodge/logic';
import { ROW_KINDS, type RowKind } from '../rafting/logic';
import type { AnimalId, DodgeWeatherOn, EagleVersion } from '../dodge/types';
import { category, item, prepNumber, res } from '../prepare';
import { TRAIL_TYPES } from '../trails/course';
import { TIERS, type MinigameSettings, type Tier } from '../types';
import {
  ARROWS,
  bandages,
  countBar,
  FAIL_ENERGY,
  fromTier,
  key,
  levelBar,
  line,
  mostOver,
  mouse,
  numOr,
  opt,
  OR,
  P_,
  phrases,
  plusFor,
  plusSecOpt,
  rulesOf,
  seconds,
  slowerOpt,
  slowerShare,
  STEER_ROWS,
  STEER_SWITCH,
  tierIn,
  timeBar,
  WALK_SWITCH,
  WASD,
} from './common';
import type { GamePopup } from './types';

const MG = BALANCE.minigames;
const D = MG.dodge;

// ── Dodge ──────────────────────────────────────────────────────────────────

const animalOf = (s: MinigameSettings): AnimalId => (isAnimal(s.animal) ? s.animal : 'bees');

const ANIMAL_WORDS: Readonly<Record<AnimalId, string>> = {
  bees: 'the bees',
  bear: 'the bear',
  swordBear: 'the bear with a sword',
  bobcat: 'the bobcat',
  squirrels: 'the squirrel army',
  gunBear: 'the bear with a gun',
  ants: 'the ants',
  stampede: 'the stampede',
  monster: 'the Woods Monster',
  eagle: 'the eagle',
  snowLeopard: 'the snow leopard',
  snowgirl: 'the Abominable Snowgirl',
};

/** The Eagle's version this run: the testing tab's Version, or the level's (23, section 9.1). */
function eagleOf(s: MinigameSettings): EagleVersion {
  const v = s.eagleVersion;
  return typeof v === 'string' && (EAGLE_VERSIONS as readonly string[]).includes(v)
    ? (v as EagleVersion)
    : eagleVersionFor(dodgeRank(s));
}

/** The animals the GRIP card helps: the ones that make you slide. */
const SLIPPERY = (s: MinigameSettings) =>
  animalOf(s) === 'snowLeopard' ||
  animalOf(s) === 'snowgirl' ||
  (animalOf(s) === 'eagle' && eagleOf(s) === 'freeagle');

/** Dodge's length after Prepare's Bear Spray. */
function dodgeLength(s: MinigameSettings): { base: number; value: number } {
  const base = numOr(s, 'length', autoLength(animalOf(s), tierIn(s)));
  return { base, value: Math.round(base * (1 - prepNumber(s, P_('bearSpray')))) };
}

/** The level a Dodge animal plays at (Auto: the tier's; 0 is Easy). */
function dodgeRank(s: MinigameSettings): 0 | 1 | 2 | 3 {
  const pick = s.level;
  if (pick === 'easy') return 0;
  if (pick === '1' || pick === '2' || pick === '3') return Number(pick) as 1 | 2 | 3;
  return levelFor(animalOf(s), tierIn(s));
}

/** The first tier an animal plays at a level or above (for a rule line's tag). */
function firstTier(animal: AnimalId, rank: number): Tier {
  return TIERS.find((t) => (D.roster[t][animal] ?? -1) >= rank) ?? 5;
}

/**
 * An animal's own rule lines (section 7): anything its attacks do besides
 * cost a heart, only at the levels (or tiers) they come.
 */
function animalLines(s: MinigameSettings) {
  const a = animalOf(s);
  const rank = dodgeRank(s);
  const tier = tierIn(s);
  const at = (r: number, text: string) =>
    rank >= r
      ? line(text, r > (D.roster[1][a] ?? 0) ? fromTier(firstTier(a, r)) : undefined)
      : null;
  switch (a) {
    case 'bees':
      return [
        at(2, 'Bees can come in waves from both sides.'),
        at(3, 'A swarm can fly straight at you.'),
      ];
    case 'bear':
      return [
        at(2, 'A bear hug pushes the walls in for a few seconds.'),
        at(3, 'Honey puddles slow you down.'),
      ];
    case 'bobcat':
      return [
        line('The bobcat stalks you, hopping to where you were.'),
        at(3, 'Some pounces are feints: the shadow fades and nothing lands.'),
      ];
    case 'squirrels':
      return [
        line('Acorns bounce off the walls. Bombs blast a circle when the fuse runs out.'),
        at(3, 'Bombs and broken acorns throw shrapnel.'),
      ];
    case 'swordBear':
      return [
        line('Numbered swords fly across the box in order.'),
        tier >= D.sword.shrinkFrom
          ? line('The box can shrink.', fromTier(D.sword.shrinkFrom as Tier))
          : null,
      ];
    case 'gunBear':
      return [
        at(2, 'Snipe hits for 2 hearts and leaves a hole you can’t walk on.'),
        line('Traps land gray. Once they turn red, they bite.'),
        tier >= D.gun.bulletRing.fromTier
          ? line(
              'Bullet rings fly out from the top. Find the gaps.',
              fromTier(D.gun.bulletRing.fromTier as Tier),
            )
          : null,
      ];
    case 'ants':
      return [
        at(2, 'Fire ants blow up, all but one. Stand by the safe ant.'),
        at(2, 'Ant hills are solid, and they fire ants at you.'),
      ];
    case 'monster':
      // His fire and rune circles first (76, section 9), so the line cap keeps them.
      return [
        line('Fire comes from the top, then the bottom. Find a column with no "!" at either end.'),
        line(RUNE_LINES[tier >= 3 ? 3 : tier === 2 ? 2 : 1]),
        line('At half time the box shrinks, and the lights can go out.'),
      ];
    case 'stampede':
      return [line('Animals take turns attacking. The box follows whoever’s attacking.')];
    case 'eagle': {
      // Each version keeps the earlier ones' lines; the tier's version gets a tag.
      const v = EAGLE_VERSIONS.indexOf(eagleOf(s));
      const auto = typeof s.eagleVersion !== 'string' || s.eagleVersion === 'auto';
      return [
        line('He swoops along the dotted path.'),
        v >= 1 &&
          line(
            'Curly hairs curve in. Watch for the gap in the comb-over.',
            auto ? fromTier(2) : undefined,
          ),
        v >= 2 &&
          line('Oil barrels blow up when their number runs out.', auto ? fromTier(3) : undefined),
        v >= 2 && line('The puddles they leave are slippery.'),
      ];
    }
    case 'snowLeopard':
      return [
        line('The floor is ice: you slide.'),
        line('He pounces at where you are when he crouches.'),
      ];
    case 'snowgirl':
      return [
        line('The floor is ice: you slide.'),
        line('Snowballs break into chunks that slide.'),
      ];
  }
}

/** The Woods Monster's rune circles by tier: yellow, orange and blue only from Tier III (82, section 1). */
const RUNE_LINES: Readonly<Record<1 | 2 | 3, string>> = {
  1: 'Rune circles pull you in and slow you.',
  2: 'Rune circles: purple pulls you in and slows you, red hurts.',
  3: 'Rune circles: purple pulls you in, red hurts, yellow throws stars out but speeds you up, orange draws stars in, blue means get inside.',
};

const BEARS: readonly AnimalId[] = ['bear', 'swordBear', 'gunBear'];

const stringOf = (v: unknown): string | undefined => (typeof v === 'string' ? v : undefined);

/** Each weather's rule line (53-dec-7-fixes-games-and-dodge-weather.md, section 9; `game:dodge:*`). */
const WEATHER_LINES: Readonly<Record<DodgeWeatherOn, string>> = {
  rain: 'Rain makes the floor slippery.',
  wind: 'Gusts push you around. Watch the arrow.',
  snow: 'Ice slides and snow slows you down.',
  heatwave: 'The heat slows you down. Step on a sun spot for a burst of speed.',
};

export const DODGE_POPUP: GamePopup = {
  howToPlay(s) {
    const animal = animalOf(s);
    const sw = numOr(s, 'switch', D.switchSec);
    return phrases(
      `Dodge ${ANIMAL_WORDS[animal]}! Steer your hiker around the box and stay out of the way. **${animal === 'bees' ? 'Each sting costs a heart.' : 'Each hit costs a heart.'}** Hikers take turns every ${sw} seconds. Survive for ${dodgeLength(s).value} seconds.`,
    );
  },
  rules: (s) => {
    // What's underfoot: the floor, and the weather on top (53, section 9.6).
    const ground = groundFor(animalOf(s), stringOf(s.floor), stringOf(s.weather));
    return rulesOf(
      line('A hiker who loses every heart is out. The others keep going.'),
      // The biome's floor (47, section 9.2).
      s.floor === 'ice' && line('On ice: you slide.'),
      s.floor === 'hot' &&
        line(
          'Hot ground: you never stop. You bounce off the walls, and turning gives a burst of speed.',
        ),
      // Sand in the Painted Hills and High Desert (52, section 2); none on the snow animals'
      // ice, nor in snow (its patches replace the sand).
      ground.sand && line('Sand slows you down.'),
      // The day's weather (53, section 9), when it changes something here.
      ground.weather && line(WEATHER_LINES[ground.weather]),
      ...animalLines(s),
    );
  },
  // A computer's rows only: Phone mode has its own (60-phone-controls.md, section 7).
  controls: [{ action: 'MOVE', inputs: [mouse('Drag'), OR, ...WASD, OR, ...ARROWS] }],
  // Phone mode (60, section 8.3; words from 59-60-game-text.md).
  phoneControls: [
    { action: 'MOVE', inputs: [{ stick: 'LEFT' }], when: 'stick' },
    { action: 'MOVE', inputs: [{ finger: 'Drag anywhere' }], when: 'drag' },
  ],
  phoneSwitch: {
    action: 'MOVE',
    picks: [
      { id: 'stick', word: 'STICK', line: 'The left stick moves your heart.' },
      { id: 'drag', word: 'DRAG', line: 'Drag anywhere: your heart moves with your finger.' },
    ],
  },
  chips: (s) => [
    seconds(dodgeLength(s).value),
    'TAKE TURNS',
    (animalOf(s) === 'eagle' ? EAGLE_NAMES[eagleOf(s)] : ANIMALS[animalOf(s)].name).toUpperCase(),
  ],
  ifFail: [],
  bars(s) {
    const animal = animalOf(s);
    const rank = dodgeRank(s);
    const out = [levelBar('speed', 'ATTACK SPEED', s, -prepNumber(s, P_('slower')))];
    if (animal === 'bees') {
      const base = rank === 0 ? 2 : D.bees.lane[rank].bees[1];
      out.push(
        countBar('bees', 'BEES PER WAVE', base, Math.max(1, base - prepNumber(s, P_('smoke'))), 6),
      );
    }
    if (animal === 'ants') {
      const n = D.ants.march.ants[rank];
      out.push(countBar('ants', 'ANTS PER LINE', n, n, D.ants.march.ants[3]));
    }
    // How long to survive (as in the prototype); Bear Spray shortens it.
    const len = dodgeLength(s);
    out.push(
      timeBar(
        'survive',
        'SURVIVE',
        len.base,
        len.value,
        mostOver((t) => autoLength(animal, t)),
      ),
    );
    return out;
  },
  perHiker: (s) => ({
    label: 'LIVES',
    kind: 'hearts',
    base: numOr(s, 'lives', D.lives),
    param: P_('lives'),
    step: 1,
  }),
  options(s) {
    const animal = animalOf(s);
    const heart = bandages('HEART', '♥\uFE0E');
    if (animal === 'monster') return [heart];
    return [
      heart,
      slowerOpt('SLOWER ATTACKS', 'green'),
      // SMOKE for every animal (24-challenges-reset.md, section 5): longer warnings; bees, −1 a wave.
      opt(
        'smoke',
        'red',
        category('fire'),
        animal === 'bees' ? '−1 BEE, LONGER WARNINGS' : 'LONGER WARNINGS',
        'SMOKE',
        animal === 'bees'
          ? `−1 bee per wave, warnings +${D.smokeWarnSec} s`
          : `every warning +${D.smokeWarnSec} s`,
        { param: P_('smoke'), step: 1 },
        { title: 'SMOKE', need: 2 },
      ),
      opt(
        'bearSpray',
        'red',
        item('bearSpray'),
        '25% SHORTER',
        'SPRAY',
        'the bear backs off sooner',
        { param: P_('bearSpray'), step: 0.25 },
        {
          title: 'BEAR SPRAY',
          onlyIf: (x) => BEARS.includes(animalOf(x)),
        },
      ),
      opt(
        'sandbags',
        'red',
        category('building'),
        'TRAPS AND HOLES LAST HALF AS LONG',
        'BAGS',
        'sandbags fill them',
        { param: P_('sandbags'), step: 1 },
        {
          title: 'SANDBAGS',
          need: 2,
          onlyIf: (x) => animalOf(x) === 'gunBear',
        },
      ),
      opt(
        'salt',
        'red',
        res('salt'),
        'ANT LINES 20% SLOWER',
        'SALT',
        'each',
        { param: P_('salt'), step: 0.2 },
        {
          title: 'SALT LINE',
          max: 2,
          onlyIf: (x) => animalOf(x) === 'ants',
        },
      ),
      opt(
        'grip',
        'red',
        item('workBoots', 'trailShoes', 'liftedBoots'),
        'HALF AS SLIPPERY',
        'GRIP',
        'you stop sliding sooner',
        { param: P_('grip'), step: 1 },
        { title: 'GRIP', onlyIf: SLIPPERY },
      ),
    ];
  },
};

// ── Camp Cleanup ───────────────────────────────────────────────────────────

const CC = MG.campCleanup;

const campQuota = (s: MinigameSettings) => {
  const hikers = Array.isArray(s.hikers) ? s.hikers.length : 3;
  const t = CC.tiers[tierIn(s)];
  return numOr(s, 'bags', t.quota - (hikers >= CC.bigParty ? CC.bigPartyLess : 0));
};

const campObstacles = (s: MinigameSettings) =>
  s.obstacles === 'off' ? false : s.obstacles === 'on' || CC.tiers[tierIn(s)].obstacles > 0;

export const CAMP_CLEANUP_POPUP: GamePopup = {
  howToPlay(s) {
    const quota = Math.max(1, campQuota(s) - prepNumber(s, P_('fewerBags')));
    return phrases(
      `You’re all one long line. Steer around the campsite and pick up trash in your colors; each piece adds a bag to the end of the line. **Hit a wall, a rock or yourself and you lose bags.** Everyone needs ${quota} ${quota === 1 ? 'bag' : 'bags'} when time runs out.`,
    );
  },
  rules: (s) =>
    rulesOf(
      line(
        `Once everyone has enough, a ${CC.tiers[tierIn(s)].countdownSec}-second countdown starts. Don’t crash, and you all pass.`,
      ),
      line('You can’t turn straight back, but quick turns queue up.'),
      campObstacles(s) && line('Rocks, stumps, logs and tents are in the way.', fromTier(2)),
    ),
  controls: [{ action: 'STEER', inputs: [...WASD, OR, ...ARROWS, OR, mouse('Click a side')] }],
  // Phone mode (60, section 8; words from 59-60-game-text.md).
  phoneControls: [{ action: 'STEER', inputs: [{ gesture: 'Swipe' }] }],
  chips: (s) => [
    seconds(numOr(s, 'time', CC.tiers[tierIn(s)].timeSec) + prepNumber(s, P_('extraSec'))),
    'ALL TOGETHER',
  ],
  ifFail: FAIL_ENERGY,
  bars(s) {
    const time = numOr(s, 'time', CC.tiers[tierIn(s)].timeSec);
    const quota = campQuota(s);
    return [
      timeBar(
        'time',
        'TIME',
        time,
        time + prepNumber(s, P_('extraSec')),
        mostOver((t) => CC.tiers[t].timeSec),
      ),
      levelBar('speed', 'SPEED', s, -prepNumber(s, P_('slower'))),
      countBar(
        'bags',
        'BAGS EACH',
        quota,
        Math.max(1, quota - prepNumber(s, P_('fewerBags'))),
        mostOver((t) => CC.tiers[t].quota),
      ),
    ];
  },
  options: () => [
    plusSecOpt(10),
    slowerOpt('SLOWER', 'green'),
    opt('fewerBags', 'red', item('sack'), '−1 BAG EACH', '−1 BAG', 'everyone needs one fewer', {
      param: P_('fewerBags'),
      step: 1,
    }),
    opt(
      'fewerObstacles',
      'red',
      item('shovel'),
      'CLEAR THE OBSTACLES',
      '−2 ROCKS',
      '2 fewer obstacles',
      { param: P_('fewerObstacles'), step: 2 },
      {
        onlyIf: campObstacles,
      },
    ),
  ],
};

// ── Crossing, Train!, Rafting ──────────────────────────────────────────────

const CR = MG.crossing;
const crossingVersion = (s: MinigameSettings) =>
  CROSSING_VERSIONS.find((v) => v.id === s.version) ?? CROSSING_VERSIONS[0]!;
const riverLanes = (s: MinigameSettings) => s.version === 'river' || s.version === 'mixed';

export const CROSSING_POPUP: GamePopup = {
  howToPlay: () =>
    phrases(
      'Get every hiker across, one hop at a time. **A hit costs a life,** and sends that hiker back to the start and to the back of the line. Out of lives and you’re out.',
    ),
  rules: (s) =>
    rulesOf(
      riverLanes(s) &&
        line(
          'On the river, ride the logs and turtles. The water is a hit, and so is riding off the edge.',
        ),
      riverLanes(s) && line('Turtles dive. Don’t stand on one when it does.'),
      s.version === 'mixed' &&
        line('Road at the bottom, river at the top, with a safe bank between.'),
      s.version === 'critter' &&
        tierIn(s) >= CR.critter.stopFrom &&
        line('Some critters stop, then go on.', fromTier(CR.critter.stopFrom as Tier)),
    ),
  controls: [{ action: 'HOP', inputs: [...WASD, OR, ...ARROWS, OR, mouse('Click')] }],
  phoneControls: [
    { action: 'HOP', inputs: [{ swipe: 'that way' }] },
    { action: 'HOP FORWARD', inputs: [{ gesture: 'Tap' }] },
  ],
  chips: (s) => ['ONE AT A TIME', crossingVersion(s).name.toUpperCase()],
  ifFail: FAIL_ENERGY,
  bars: (s) => [levelBar('speed', 'TRAFFIC SPEED', s, -prepNumber(s, P_('slower')))],
  perHiker: (s) => {
    const critter = crossingVersion(s).id === 'critter';
    return {
      label: 'LIVES',
      kind: 'hearts',
      base: numOr(s, 'lives', CR.tiers[tierIn(s)].lives + (critter ? CR.critter.extraLives : 0)),
      param: P_('lives'),
      step: 1,
    };
  },
  options: () => [
    bandages('LIFE', '♥\uFE0E'),
    slowerOpt('SLOWER TRAFFIC', 'green'),
    opt(
      'logs',
      'green',
      category('building'),
      'MORE LOGS',
      'LOGS',
      'more logs on the river',
      { param: P_('logs'), step: 1 },
      {
        need: 2,
        onlyIf: riverLanes,
      },
    ),
  ],
};

const TR = MG.train;
const trainFog = (s: MinigameSettings) =>
  s.fog === 'on' ? true : s.fog === 'off' ? false : TR.tiers[tierIn(s)].fog;

/** Each hiker's grabs (53, section 12): the tier's, or the testing tab's. */
const trainGrabs = (s: MinigameSettings) => numOr(s, 'grabs', TR.tiers[tierIn(s)].grabs);

export const TRAIN_POPUP: GamePopup = {
  howToPlay: (s) =>
    phrases(
      `Run along the tracks and hop between them, grabbing the gear people dropped. Trains flash before they come, so get off that track. **Each hiker needs to grab ${trainGrabs(s)} before time runs out.** A train hit costs a life.`,
    ),
  rules: (s) =>
    rulesOf(
      tierIn(s) >= TR.bothSidesFrom &&
        line('Trains come from either side.', fromTier(TR.bothSidesFrom as Tier)),
      trainFog(s) && line('Fog hides the far side. Watch the warnings.'),
    ),
  // RUN: A D or ← → · HOP TRACKS: W S or ↑ ↓ · on a phone: the Pad (53-game-text.md).
  controls: [
    { action: 'RUN', inputs: [...key('A', 'D'), OR, ...key('←', '→')] },
    { action: 'HOP TRACKS', inputs: [...key('W', 'S'), OR, ...key('↑', '↓')] },
  ],
  phoneControls: [
    { action: 'RUN', inputs: [{ stick: 'LEFT' }] },
    { action: 'HOP TRACKS', inputs: [{ finger: 'Push up or down' }, 'or', { gesture: 'Swipe' }] },
  ],
  chips: (s) => [
    seconds(numOr(s, 'time', TR.tiers[tierIn(s)].sec)),
    'TAKE TURNS',
    ...(trainFog(s) ? ['FOG'] : []),
  ],
  ifFail: FAIL_ENERGY,
  bars(s) {
    const t = TR.tiers[tierIn(s)];
    const sec = numOr(s, 'time', t.sec);
    return [
      levelBar('speed', 'TRAIN SPEED', s, -prepNumber(s, P_('slower'))),
      timeBar(
        'time',
        'TIME',
        sec,
        sec,
        mostOver((k) => TR.tiers[k].sec),
      ),
      countBar(
        'grabs',
        'GRABS',
        trainGrabs(s),
        trainGrabs(s),
        mostOver((k) => TR.tiers[k].grabs),
      ),
    ];
  },
  perHiker: (s) => ({
    label: 'LIVES',
    kind: 'hearts',
    base: numOr(s, 'lives', TR.tiers[tierIn(s)].lives),
    param: P_('lives'),
    step: 1,
  }),
  options: () => [
    bandages('LIFE', '♥\uFE0E'),
    slowerOpt('SLOWER TRAINS', 'green'),
    opt(
      'brighter',
      'blue',
      category('fire'),
      'LONGER WARNING',
      '+WARN',
      '+0.3 s warning',
      { param: P_('brighter'), step: 0.3 },
      {
        title: 'LANTERN',
        onlyIf: trainFog,
      },
    ),
  ],
};

const RF = MG.rafting;
/** A tier from a balance number (the first tier at or above it). */
const tierAt = (n: number): Tier => TIERS.find((t) => t >= n) ?? 5;

/** What's on the river (57 §8.3), each from its tier, for the THINGS line. */
const RIVER_THINGS: readonly (readonly [string, Tier, RowKind | null])[] = [
  ['ROCKS', 1, 'rocks'],
  ['RAPIDS', 1, null],
  ['LOGS', tierAt(RF.logs.from), 'log'],
  ['BRANCHES', tierAt(RF.branches.from), 'branch'],
  ['WHIRLPOOLS', tierAt(RF.whirlpools.from), 'whirlpool'],
  ['CHUTES', tierAt(RF.chutes.from), 'chute'],
];

/** The things on the river at this tier (or the testing tab's one kind, with the rapids). */
const riverThings = (s: MinigameSettings): string[] => {
  const only = ROW_KINDS.find((k) => k === s.only);
  return RIVER_THINGS.filter(([, from, kind]) =>
    only ? kind === only || kind === null : tierIn(s) >= from,
  ).map(([word]) => word);
};

export const RAFTING_POPUP: GamePopup = {
  howToPlay: () =>
    phrases(
      'Steer the raft upriver to the dock. **Anything you hit costs a life.** Reach the dock with any life left and everyone passes.',
    ),
  rules: (s) => {
    const t = tierIn(s);
    return rulesOf(
      // The strokes (58, section 20), first at every tier.
      line(
        'Each tap is a paddle stroke. The raft keeps drifting, so stroke the other way to stop.',
      ),
      line('Rapids don’t hurt, but they speed everything up and make the raft harder to steer.'),
      // Logs come from Tier I and branches from II; each line shows only until the next
      // things take its place (the four-line limit).
      t < RF.branches.from && line('Logs drift across the river.'),
      t >= RF.branches.from &&
        t < RF.chutes.from &&
        line('Branches hang out over the water.', fromTier(tierAt(RF.branches.from))),
      t >= RF.whirlpools.from &&
        line(
          'Whirlpools pull you in. Steer hard to get out.',
          fromTier(tierAt(RF.whirlpools.from)),
        ),
      t >= RF.chutes.from &&
        line('Waterfall chutes: go through a gap.', fromTier(tierAt(RF.chutes.from))),
    );
  },
  controls: [
    {
      action: 'PADDLE',
      inputs: [...key('A', 'D'), OR, ...key('←', '→'), OR, mouse('Click a side of the screen')],
    },
  ],
  phoneControls: [
    {
      action: 'PADDLE',
      inputs: [
        { button: '◀\uFE0E PADDLE' },
        'or',
        { button: 'PADDLE ▶\uFE0E' },
        'or',
        { gesture: 'Tap a side' },
      ],
    },
  ],
  chips: () => ['WHOLE PARTY'],
  ifFail: [{ who: 'everyone', label: 'Nobody reaches the dock:', value: 'everyone fails' }],
  bars: (s) => {
    const things = riverThings(s);
    return [
      levelBar('speed', 'RIVER SPEED', s, -prepNumber(s, P_('slower'))),
      {
        ...countBar('things', 'THINGS', things.length, things.length, RIVER_THINGS.length),
        list: things.join(' · '),
      },
    ];
  },
  perHiker: () => ({ label: 'LIVES', kind: 'hearts', base: 1, param: P_('lives'), step: 1 }),
  options: () => [
    bandages('LIFE', '♥\uFE0E'),
    slowerOpt('SLOWER RIVER', 'green'),
    opt(
      'sturdy',
      'green',
      category('building'),
      'STURDIER RAFT',
      'STURDY',
      'the first hit doesn’t count',
      { param: P_('sturdy'), step: 1 },
      {
        need: 2,
      },
    ),
  ],
};

// ── Trails, Rock Climb ─────────────────────────────────────────────────────

const TL = MG.trails;
const trailType = (s: MinigameSettings) =>
  TRAIL_TYPES.find((t) => t.id === s.type) ?? TRAIL_TYPES[0]!;

export const TRAILS_POPUP: GamePopup = {
  howToPlay: () =>
    phrases(
      'Keep your hiker on the trail as it comes down the screen. Off the trail, your bar drains, and it never refills. **Empty bar and you fail.** Reach your checkpoint to pass; the next hiker takes over there.',
    ),
  rules: (s) =>
    rulesOf(
      line('If you run out, the next hiker takes over where you stopped.'),
      line('If the end isn’t reached, hikers who passed come back to finish it.'),
      trailType(s).id === 'ridgeline' &&
        line(
          'Ridgeline: the drops on both sides drain twice as fast. Scree slides you, and wind gusts push you.',
        ),
    ),
  controls: [
    { action: 'STEER', inputs: [...key('A', 'D'), OR, ...key('←', '→'), OR, mouse('Point')] },
  ],
  // Phone mode: STEER: BUTTONS · STICK (64-touch-reworks.md, sections 3 and 10): Pile
  // Dive's switch and rows, the same words (63, section 12).
  phoneControls: STEER_ROWS,
  phoneSwitch: STEER_SWITCH,
  chips: (s) => ['TAKE TURNS', trailType(s).name.toUpperCase()],
  ifFail: FAIL_ENERGY,
  bars(s) {
    // Trail width in steps of 4 units, so the Hiking Stick's +4 is one step.
    const width =
      TL.tiers[tierIn(s)].width * (trailType(s).id === 'ridgeline' ? TL.ridgeNarrow : 1);
    const seg = (w: number) => Math.round(w / 4);
    return [
      levelBar('speed', 'SCROLL SPEED', s, -prepNumber(s, P_('slower'))),
      countBar(
        'width',
        'TRAIL WIDTH',
        seg(width),
        seg(width + prepNumber(s, P_('width'))),
        seg(mostOver((t) => TL.tiers[t].width)) + 1,
      ),
    ];
  },
  perHiker: (s) => ({
    label: 'BAR',
    kind: 'pips',
    base: numOr(s, 'bar', TL.tiers[tierIn(s)].barSec),
    param: P_('bar'),
    step: 0.5,
    format: (v) => `${v} S`,
  }),
  options: () => [
    plusFor('0.5 S BAR', '+BAR', 'bar'),
    slowerOpt('SLOWER', 'green'),
    opt('width', 'green', item('hikingStick'), 'HIKING STICK', 'STICK', '+4 trail width', {
      param: P_('width'),
      step: 4,
    }),
    opt(
      'windbreak',
      'red',
      category('fiber'),
      'WINDBREAK',
      'WIND',
      'gusts push half as hard',
      { param: P_('windbreak'), step: 1 },
      { need: 2, onlyIf: (s) => trailType(s).id === 'ridgeline' },
    ),
  ],
};

const RC = MG.rockClimb;

export const ROCK_CLIMB_POPUP: GamePopup = {
  howToPlay: () =>
    phrases(
      'Aim, hold for power, and let go to jump. Grab a hold in the active hand’s color. **A fall costs that hiker a try and 1 energy.** Jump up past the top line to finish.',
    ),
  rules: (s) => {
    const tries = numOr(s, 'triesEach', RC.tries);
    return rulesOf(
      line(
        `Each hiker has ${tries} tries. Out of tries, you’re out, and your holds change to other hikers’ colors.`,
      ),
      line('If everyone is out, everyone fails.'),
      RC.tiers[tierIn(s)].oneTry && line('One grab try per jump.', fromTier(3)),
    );
  },
  controls: [
    { action: 'AIM', inputs: [mouse('Point')] },
    { action: 'JUMP', inputs: [mouse('Hold, let go'), OR, ...key('SPACE')] },
    { action: 'GRAB', inputs: [mouse('Click a hold'), OR, ...key('SPACE')] },
  ],
  phoneControls: [
    { action: 'STOP THE ARROW', inputs: [{ gesture: 'Hold' }] },
    { action: 'JUMP', inputs: [{ gesture: 'Let go' }] },
    { action: 'GRAB', inputs: [{ gesture: 'Tap a hold' }] },
  ],
  chips: () => ['TAKE TURNS'],
  ifFail: [
    { who: 'each', label: 'Each fall:', value: 'that hiker −1 try, −1 Energy' },
    { who: 'everyone', label: 'Everyone out:', value: 'everyone fails' },
  ],
  bars(s) {
    const t = RC.tiers[tierIn(s)];
    const holds = numOr(s, 'holds', t.holds);
    // Reach in steps of 2 units, so each Chalk is one step; the arrow's speed as a level.
    return [
      countBar(
        'holds',
        'HOLDS',
        holds,
        holds,
        mostOver((x) => RC.tiers[x].holds),
      ),
      countBar(
        'reach',
        'GRAB REACH',
        t.reach / 2,
        (t.reach + prepNumber(s, P_('chalk'))) / 2,
        mostOver((x) => RC.tiers[x].reach) / 2 + 2,
      ),
      levelBar('arrow', 'ARROW SPEED', s, -prepNumber(s, P_('slower'))),
    ];
  },
  perHiker: (s) => ({
    label: 'TRIES',
    kind: 'pips',
    base: numOr(s, 'triesEach', RC.tries),
    param: P_('tries'),
    step: 1,
  }),
  options: () => [
    opt(
      'chalk',
      'green',
      category('building'),
      'CHALK',
      'CHALK',
      '+2 reach',
      { param: P_('chalk'), step: 2 },
      { max: 2 },
    ),
    opt(
      'tries',
      'green',
      category('fiber'),
      '+1 TRY',
      '+1',
      'pick a hiker',
      { param: P_('tries'), step: 1 },
      { perHiker: true, need: 2, title: 'ROPE' },
    ),
    slowerOpt('SLOWER ARROW', 'red', `${Math.round(RC.foodSwing * 100)}% slower swing`),
    opt('harness', 'green', item('harness'), 'HARNESS', 'HARNESS', 'the first fall costs nothing', {
      param: P_('harness'),
      step: 1,
    }),
  ],
};

// ── Sketchy Bridge (23-minigames-final.md, section 10) ─────────────────────

const SB = MG.sketchyBridge;

export const SKETCHY_BRIDGE_POPUP: GamePopup = {
  howToPlay: () =>
    phrases(
      'Cross the bridge one at a time. Hold to raise the zone and keep your hiker inside it: you only walk while you’re in it. **Outside it, the bridge weakens.**',
    ),
  rules: (s) =>
    rulesOf(
      line('The bridge doesn’t recover between hikers.'),
      line('If it breaks, the hiker on it falls, and everyone still waiting fails.'),
      tierIn(s) >= SB.dartFrom &&
        line('Your hiker sometimes darts.', fromTier(SB.dartFrom as Tier)),
      SB.tiers[tierIn(s)].gusts && line('Wind gusts push your hiker.', fromTier(4)),
    ),
  controls: [{ action: 'HOLD', inputs: [...key('SPACE'), OR, mouse('The button')] }],
  phoneControls: [
    { action: 'HOLD', inputs: [{ gesture: 'Hold anywhere' }, 'or', { button: 'HOLD' }] },
  ],
  chips: () => ['ONE AT A TIME'],
  ifFail: [
    { who: 'each', label: 'On it when it breaks:', value: 'hurt' },
    { who: 'everyone', label: 'Still waiting:', value: '−1 Energy each' },
  ],
  bars(s) {
    const t = SB.tiers[tierIn(s)];
    const bridge = numOr(s, 'bridge', SB.integrity);
    const sway = t.sway;
    return [
      countBar(
        'bridge',
        'BRIDGE',
        bridge,
        bridge + prepNumber(s, P_('patch')),
        SB.integrity + 2 * SB.patch,
      ),
      countBar(
        'zone',
        'ZONE SIZE',
        t.zone,
        t.zone + prepNumber(s, P_('zone')),
        mostOver((x) => SB.tiers[x].zone) + 2 * SB.extraZone,
      ),
      countBar(
        'sway',
        'SWAY SPEED',
        sway,
        Math.round(sway * (1 - prepNumber(s, P_('slower')) * SB.foodSway)),
        mostOver((x) => SB.tiers[x].sway),
      ),
    ];
  },
  options: () => [
    opt(
      'patch',
      'green',
      category('building'),
      'PATCH THE PLANKS',
      `+${SB.patch}`,
      `+${SB.patch} bridge`,
      { param: P_('patch'), step: SB.patch },
      { need: 2, max: 2 },
    ),
    opt(
      'zone',
      'green',
      category('fiber'),
      'BIGGER ZONE',
      'ZONE',
      `+${SB.extraZone} zone`,
      { param: P_('zone'), step: SB.extraZone },
      { max: 2, need: 2, title: 'ROPE' },
    ),
    slowerOpt('SLOWER SWAY', 'red', `${Math.round(SB.foodSway * 100)}% less sway`),
    opt(
      'harness',
      'green',
      item('harness'),
      'HARNESS',
      'HARNESS',
      'whoever’s on it when it breaks isn’t hurt',
      {
        param: P_('harness'),
        step: 1,
      },
    ),
  ],
};

// ── Falling Rocks (23-minigames-final.md, section 10) ──────────────────────

const FR = MG.fallingRocks;
const boulders = (s: MinigameSettings) =>
  s.boulders === 'on' ? true : s.boulders === 'off' ? false : tierIn(s) >= FR.boulder.from;

export const FALLING_ROCKS_POPUP: GamePopup = {
  howToPlay: () =>
    phrases(
      'Cross the ledge one at a time. Watch for shadows: a rock lands where one grows. Stop, back up, or hide under an overhang. **A hit costs a life.**',
    ),
  rules: (s) =>
    rulesOf(
      line('Overhangs are safe from everything.'),
      tierIn(s) >= FR.shower.from &&
        line('Showers of small rocks fall at once.', fromTier(FR.shower.from as Tier)),
      boulders(s) &&
        line(
          'Boulders roll the whole trail: get under an overhang.',
          tierIn(s) >= FR.boulder.from ? fromTier(FR.boulder.from as Tier) : undefined,
        ),
    ),
  controls: [
    { action: 'WALK', inputs: [...key('→'), OR, ...key('D')] },
    { action: 'BACK UP', inputs: [...key('←'), OR, ...key('A')] },
  ],
  // Phone mode: WALK: BUTTONS · STICK (64-touch-reworks.md, sections 3 and 10;
  // 64-game-text.md): the switch's row for each pick, then its row. STICK keeps today's.
  phoneControls: [
    {
      action: 'WALK',
      inputs: [{ button: 'WALK ▶\uFE0E' }, { button: '◀\uFE0E BACK UP' }],
      when: 'buttons',
    },
    {
      action: 'WALK, BACK UP',
      inputs: [{ button: 'WALK ▶\uFE0E' }, { button: '◀\uFE0E BACK UP' }],
      when: 'buttons',
    },
    { action: 'WALK', inputs: [{ stick: 'LEFT' }], when: 'stick' },
    { action: 'WALK, BACK UP', inputs: [{ stick: 'LEFT' }], when: 'stick' },
  ],
  phoneSwitch: WALK_SWITCH,
  chips: () => ['ONE AT A TIME'],
  ifFail: [{ who: 'each', label: 'Each hiker out of lives:', value: 'hurt' }],
  bars(s) {
    const t = FR.tiers[tierIn(s)];
    const slower = 1 + slowerShare(prepNumber(s, P_('slower')));
    const warn = t.warnSec * slower + prepNumber(s, P_('warn'));
    // How often: rocks a minute.
    const often = (sec: number) => Math.round(60 / sec);
    return [
      {
        ...countBar('warn', 'WARNING TIME', t.warnSec, Math.round(warn * 10) / 10, 2),
        display: (v: number) => `${v.toFixed(1)} S`,
      },
      countBar(
        'rocks',
        'ROCKS',
        often(t.everySec),
        often(t.everySec * slower),
        mostOver((x) => often(FR.tiers[x].everySec)),
      ),
      countBar('trail', 'TRAIL', FR.length, FR.length, FR.length),
    ];
  },
  perHiker: (s) => ({
    label: 'LIVES',
    kind: 'hearts',
    base: numOr(s, 'lives', FR.lives),
    param: P_('lives'),
    step: 1,
  }),
  options: () => [
    bandages('LIFE', '♥\uFE0E'),
    slowerOpt('SLOWER ROCKS', 'green', 'rocks come less often'),
    opt(
      'hardhat',
      'green',
      item('hardhat'),
      '+1 LIFE',
      '♥\uFE0E',
      'pick a hiker',
      { param: P_('lives'), step: 1 },
      { title: 'HARDHAT', perHiker: true, total: 1 },
    ),
    opt(
      'binoculars',
      'blue',
      item('binoculars'),
      `+${FR.binocularsSec} S WARNING`,
      'LOOK',
      'see them coming',
      { param: P_('warn'), step: FR.binocularsSec },
      { title: 'BINOCULARS' },
    ),
  ],
};
