/**
 * The pop-up content for Puzzle and logic, Memory and Search
 * (docs/design/20-challenge-popup.md, version 3, section 7): Traildle,
 * Find the Path, Trail Map, Picture Puzzle, Minefield, Fake Trail Signs,
 * Remember the Path, Memory Puzzle, Safari, Crossroads and Find the Object.
 */
import { BALANCE } from '../../config/balance';
import { newArrowsOf } from '../crossroads/logic';
import { extraLivesOf } from '../customMods';
import { isDark, isWindy, targetsFor, type Mode } from '../findObject/logic';
import { category, FOOD, item, prepNumber, res } from '../prepare';
import { newSafari } from '../safari/logic';
import { TIER_LABELS, TIERS, type MinigameSettings, type Tier } from '../types';
import {
  countBar,
  FAIL_ENERGY,
  fromTier,
  hikerCount,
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
  slowerOpt,
  slowerShare,
  tierIn,
  timeBar,
} from './common';
import type { GamePopup, PhoneSwitch } from './types';

const MG = BALANCE.minigames;

const MAPS = item('supplyMap', 'treasureMap');
/** A lantern: ×1 Fire, or the Camping Lamp (24-challenges-reset.md, section 5). */
const LANTERN = [...category('fire'), ...item('campingLamp')];
const square = (n: number) => `${n}×${n}`;
const odd = (s: MinigameSettings) => hikerCount(s) % 2 === 1 && hikerCount(s) > 1;

// ── Puzzle and logic ───────────────────────────────────────────────────────

const TD = MG.traildle;
const traildleTimer = (s: MinigameSettings): number | null => {
  const t = TD.tiers[tierIn(s)];
  return s.timer === 'off' ? null : s.timer === 'on' ? (t.timerSec ?? TD.timerOnSec) : t.timerSec;
};

/**
 * The flashlights' switch on a phone (60-phone-controls.md, sections 7 and
 * 8.1; words from 59-60-game-text.md): FINGER first (Claude's call).
 */
export const LIGHT_SWITCH: PhoneSwitch = {
  action: 'LIGHT',
  picks: [
    { id: 'finger', word: 'FINGER', line: 'Drag: the light sits just above your finger.' },
    { id: 'stick', word: 'STICK', line: 'The right stick moves the light.' },
  ],
};

export const TRAILDLE_POPUP: GamePopup = {
  howToPlay: () =>
    phrases(
      'Guess the hidden code of digits on the trail signs. After each guess, the signs show which digits are right, which are in the wrong spot, and which aren’t in the code. Hikers play in pairs: each has a code, and every guess goes on both boards. **Run out of guesses and you fail.**',
    ),
  rules: (s) =>
    rulesOf(
      TD.tiers[tierIn(s)].repeats && line('A digit can show up more than once.', fromTier(2)),
      traildleTimer(s) !== null &&
        line('There’s a clock too: run out of time and you fail.', fromTier(2)),
      odd(s) && line('The last hiker plays alone.'),
    ),
  controls: [
    { action: 'SET', inputs: [mouse('Click or scroll'), OR, ...key('↑', '↓')] },
    { action: 'MOVE', inputs: [...key('←', '→')] },
    { action: 'GUESS', inputs: [...key('ENTER'), OR, mouse('Click GO')] },
  ],
  // Phone mode (60-phone-controls.md, section 8; words from 59-60-game-text.md).
  phoneControls: [
    { action: 'SET', inputs: [{ finger: 'Tap ▲ ▼' }] },
    { action: 'GUESS', inputs: [{ finger: 'Tap GO' }] },
  ],
  chips: () => ['IN PAIRS'],
  ifFail: [],
  bars(s) {
    const t = TD.tiers[tierIn(s)];
    const signs = typeof s.signs === 'number' ? s.signs : Number(s.signs) || t.signs[1];
    const timer = traildleTimer(s);
    return [
      countBar('signs', 'SIGNS', signs, signs, 8),
      countBar(
        'guesses',
        'GUESSES',
        t.guesses,
        t.guesses + prepNumber(s, P_('guesses')),
        mostOver((x) => TD.tiers[x].guesses) + 2,
      ),
      ...(timer ? [timeBar('time', 'TIME', timer, timer, TD.timerOnSec)] : []),
    ];
  },
  options: () => [
    opt(
      'guesses',
      'green',
      FOOD,
      '+1 GUESS',
      '+1 GUESS',
      'one more guess',
      { param: P_('guesses'), step: 1 },
      { max: 2 },
    ),
    opt(
      'knock',
      'red',
      category('building'),
      'KNOCK ONE DOWN',
      '−1 SIGN',
      'pass with all but one sign right',
      { param: P_('knock'), step: 1 },
      { need: 2 },
    ),
    opt(
      'showDigit',
      'blue',
      item('thinkingCap', 'glasses'),
      'SHOW A DIGIT',
      'DIGIT',
      'one sign starts solved',
      { param: P_('showDigit'), step: 1 },
    ),
  ],
};

const FP = MG.findPath;
const findPathFog = (s: MinigameSettings) =>
  s.fog === 'on' ? true : s.fog === 'off' ? false : FP.tiers[tierIn(s)].fog;

export const FIND_PATH_POPUP: GamePopup = {
  howToPlay: () =>
    phrases(
      'A hidden trail runs from the bottom of the forest to the top. Take turns picking the next step: up, left or right. A right step moves you on for free. **Wrong steps turn into trees and use up a try.**',
    ),
  rules: (s) =>
    rulesOf(
      line('Out of tries: you go to the back of the line, and the party loses an attempt.'),
      line(`The first hiker through gets +${FP.energy} energy. The rest then walk the trail.`),
      findPathFog(s) &&
        prepNumber(s, P_('lantern')) === 0 &&
        line(`Fog: only your last ${FP.fogPicks} picks stay visible.`),
    ),
  controls: [{ action: 'STEP', inputs: [mouse('Click a tile')] }],
  // Phone mode (60-phone-controls.md, section 8; words from 59-60-game-text.md).
  phoneControls: [{ action: 'STEP', inputs: [{ finger: 'Tap a tile' }] }],
  chips: (s) => [
    'TAKE TURNS',
    ...(findPathFog(s) && prepNumber(s, P_('lantern')) === 0 ? ['FOG'] : []),
  ],
  ifFail: [],
  bars(s) {
    const n = hikerCount(s);
    const attempts = FP.attempts + FP.attemptsPerExtraHiker * (n - 1);
    return [
      countBar(
        'tries',
        'TRIES',
        FP.triesPerTurn,
        FP.triesPerTurn + prepNumber(s, P_('tries')),
        FP.triesPerTurn + 2,
      ),
      countBar(
        'attempts',
        'ATTEMPTS',
        attempts,
        attempts,
        FP.attempts + FP.attemptsPerExtraHiker * 5,
      ),
    ];
  },
  options: () => [
    opt(
      'tries',
      'green',
      FOOD,
      '+1 TRY',
      '+1 TRY',
      'one more try each turn',
      { param: P_('tries'), step: 1 },
      { max: 2 },
    ),
    opt('showStep', 'blue', MAPS, 'SHOW ONE STEP', 'STEP', 'one step of the trail shows', {
      param: P_('showStep'),
      step: 1,
    }),
    opt(
      'marker',
      'blue',
      category('trinkets'),
      'SHOW ONE STEP',
      'STEP',
      'one step of the trail shows',
      { param: P_('showStep'), step: 1 },
      { title: 'TRAIL MARKER', max: 2 },
    ),
    opt(
      'lantern',
      'blue',
      LANTERN,
      'LANTERN',
      'LIGHT',
      'clears the fog',
      { param: P_('lantern'), step: 1 },
      {
        onlyIf: findPathFog,
      },
    ),
  ],
};

const TM = MG.trailMap;
const trailMapSigns = (s: MinigameSettings) => numOr(s, 'signs', TM.tiers[tierIn(s)].signs);

export const TRAIL_MAP_POPUP: GamePopup = {
  howToPlay: () =>
    phrases(
      'Turn the trail tiles so every hiker’s trailhead connects to the exit, all at the same time. **Finish before the time runs out,** or everyone fails.',
    ),
  rules: (s) =>
    rulesOf(
      trailMapSigns(s) > 0 && line('The trails must pass through every sign, too.', fromTier(2)),
      TM.tiers[tierIn(s)].locked > 0 &&
        line('Locked tiles are already turned the right way.', fromTier(2)),
    ),
  controls: [
    { action: 'TURN', inputs: [mouse('Click')] },
    { action: 'TURN BACK', inputs: [mouse('Right-click')] },
  ],
  // Phone mode (60-phone-controls.md, section 8; words from 59-60-game-text.md).
  phoneControls: [
    { action: 'TURN', inputs: [{ finger: 'Tap a tile' }] },
    { action: 'TURN BACK', inputs: [{ finger: 'Set TURN BACK, then tap' }] },
  ],
  chips: () => ['ALL TOGETHER'],
  ifFail: [],
  bars(s) {
    const t = TM.tiers[tierIn(s)];
    const size = numOr(s, 'grid', t.size);
    const time = numOr(s, 'time', t.timeSec);
    return [
      ...(s.time === 'off'
        ? []
        : [
            timeBar(
              'time',
              'TIME',
              time,
              time + prepNumber(s, P_('extraSec')),
              mostOver((x) => TM.tiers[x].timeSec),
            ),
          ]),
      { ...countBar('tiles', 'TILES', size, size, 6), display: square },
    ];
  },
  options: () => [
    plusSecOpt(10),
    opt(
      'place',
      'red',
      category('building'),
      'PLACE A PIECE',
      'PIECE',
      'one trail tile starts turned right and locked',
      { param: P_('place'), step: 1 },
      { max: 2 },
    ),
    opt('route', 'blue', MAPS, 'ONE ROUTE SOLVED', 'ROUTE', 'one trailhead starts connected', {
      param: P_('route'),
      step: 1,
    }),
  ],
};

const PP = MG.picturePuzzle;
/** Pieces that start turned (94-practice-postcards-and-version.md, section 3.3). */
const ppTurns = (s: MinigameSettings): boolean =>
  s.turns === 'on' || (s.turns !== 'off' && PP.tiers[tierIn(s)].turns);

export const PICTURE_PUZZLE_POPUP: GamePopup = {
  howToPlay: () =>
    phrases(
      'Rebuild your picture from the piles in the tray. Only the top piece of a pile can be taken. Hikers play in pairs and share one tray. **Finish before the time runs out.**',
    ),
  rules: (s) =>
    rulesOf(
      line('Flat edges go around the outside.'),
      ppTurns(s) && line('Some pieces start turned. Turn them upright to finish.'),
      line('Putting a piece in its right spot for the first time adds time.'),
      tierIn(s) === 1 && line('A piece in its right spot locks.', 'TIER I'),
      odd(s) && line('The last hiker plays alone.'),
    ),
  controls: [
    { action: 'MOVE', inputs: [mouse('Drag a piece')] },
    { action: 'TURN', inputs: [...key('R'), OR, mouse('right-click')], onlyIf: ppTurns },
  ],
  // Phone mode (60-phone-controls.md, section 8; words from 59-60-game-text.md).
  phoneControls: [
    { action: 'MOVE', inputs: [{ finger: 'Drag a piece' }] },
    { action: 'TURN', inputs: [{ finger: 'the TURN button' }], onlyIf: ppTurns },
  ],
  chips: () => ['IN PAIRS'],
  ifFail: [],
  bars(s) {
    const t = PP.tiers[tierIn(s)];
    const grid = ['4', '5', '6', '7'].includes(String(s.grid)) ? Number(s.grid) : t.grid;
    const sec = numOr(s, 'secPerPiece', t.secPerPiece) * grid * grid;
    return [
      timeBar(
        'time',
        'TIME',
        sec,
        sec + prepNumber(s, P_('extraSec')),
        mostOver((x) => PP.tiers[x].secPerPiece * PP.tiers[x].grid ** 2),
      ),
      { ...countBar('pieces', 'PIECES', grid, grid, 7), display: square },
    ];
  },
  options: () => [
    plusSecOpt(10),
    opt(
      'corners',
      'red',
      category('building'),
      'CORNERS',
      'CORNERS',
      'the four corners start in place',
      { param: P_('corners'), step: 1 },
    ),
    opt(
      'ghost',
      'blue',
      item('camera', 'oldPhoto'),
      'GHOST PICTURE',
      'GHOST',
      'a faint picture under the frame',
      { param: P_('ghost'), step: 1 },
    ),
  ],
};

// ── Cracked Pots (24-challenges-reset.md, section 7) ───────────────────────

const CP = MG.crackedPots;

export const CRACKED_POTS_POPUP: GamePopup = {
  howToPlay: () =>
    phrases(
      'Your pot broke into shards. Drag each shard back where it broke off: it snaps in when it’s close. Hikers play in pairs and share one blanket of shards. **No turning: the shapes are the puzzle.**',
    ),
  rules: (s) => {
    const cracks = s.cracks === 'on' || (s.cracks !== 'off' && tierIn(s) <= CP.cracksUpTo);
    return rulesOf(
      line('Each shard that snaps in adds a little time.'),
      cracks &&
        line(
          'Faint cracks show where the shards go.',
          s.cracks === 'on' ? undefined : `TIER ${TIER_LABELS[CP.cracksUpTo as Tier]}`,
        ),
      odd(s) && line('The last hiker plays alone.'),
    );
  },
  controls: [{ action: 'MOVE', inputs: [mouse('Drag a shard')] }],
  // Phone mode (60-phone-controls.md, section 8; words from 59-60-game-text.md).
  phoneControls: [{ action: 'MOVE', inputs: [{ finger: 'Drag a shard' }] }],
  chips: () => ['IN PAIRS'],
  ifFail: FAIL_ENERGY,
  bars(s) {
    const t = CP.tiers[tierIn(s)];
    const shards = numOr(s, 'shards', t.shards);
    const pots = Math.min(2, Math.max(1, hikerCount(s)));
    const sec = t.secPerShard * shards * pots;
    return [
      timeBar(
        'time',
        'TIME',
        sec,
        sec + prepNumber(s, P_('extraSec')),
        mostOver((x) => CP.tiers[x].secPerShard * CP.tiers[x].shards * 2),
      ),
      countBar(
        'shards',
        'SHARDS',
        shards,
        shards,
        mostOver((x) => CP.tiers[x].shards),
      ),
    ];
  },
  options: () => [
    opt(
      'extraSec',
      'green',
      category('food'),
      `+${CP.extraSec} S`,
      `+${CP.extraSec}S`,
      `+${CP.extraSec} seconds`,
      { param: P_('extraSec'), step: CP.extraSec },
      { max: 2 },
    ),
    opt(
      'glue',
      'red',
      res('clay'),
      'ONE SHARD IN',
      'GLUE',
      'one shard of each pot starts in place',
      { param: P_('glue'), step: 1 },
      { max: 2, title: 'GLUE' },
    ),
    opt(
      'ghost',
      'blue',
      item('camera', 'oldPhoto'),
      'GHOST PICTURE',
      'GHOST',
      'a faint picture of the whole pot',
      { param: P_('ghost'), step: 1 },
    ),
  ],
};

const MF = MG.minefield;
const minefieldTimer = (s: MinigameSettings): number | null =>
  s.timer === 'off' ? null : typeof s.timer === 'number' ? s.timer : MF.tiers[tierIn(s)].timerSec;

/** Minefield, the Dog Waste Zone (23-minigames-final.md, section 10; it was Thin Ice). */
export const MINEFIELD_POPUP: GamePopup = {
  howToPlay: () =>
    phrases(
      'Dog Waste Zone! Mow the grass square by square: each number tells you how many piles touch it. Bag the piles you find. The first square is always safe. **Step in one and the hiker at the front is out.**',
    ),
  rules: (s) =>
    rulesOf(
      line('Clear every safe square to pass.'),
      minefieldTimer(s) !== null &&
        line('There’s a clock: when it runs out, everyone still in fails.', fromTier(2)),
    ),
  controls: [
    { action: 'MOW', inputs: [mouse('Click')] },
    { action: 'BAG IT', inputs: [mouse('Right-click'), OR, ...key('F')] },
  ],
  // Phone mode (60-phone-controls.md, section 8; words from 59-60-game-text.md).
  phoneControls: [
    { action: 'MOW', inputs: [{ finger: 'Tap' }] },
    { action: 'BAG IT', inputs: [{ finger: 'Set BAG IT, then tap' }] },
  ],
  chips: () => ['TAKE TURNS'],
  ifFail: [],
  bars(s) {
    const piles = MF.tiers[tierIn(s)].holes;
    const timer = minefieldTimer(s);
    return [
      countBar(
        'piles',
        'PILES',
        piles,
        piles,
        mostOver((x) => MF.tiers[x].holes),
      ),
      ...(timer
        ? [
            timeBar(
              'time',
              'TIME',
              timer,
              timer,
              mostOver((x) => MF.tiers[x].timerSec ?? 0),
            ),
          ]
        : []),
    ];
  },
  options: () => [
    opt(
      'treat',
      'blue',
      FOOD,
      'SNIFF OUT A PILE',
      'SNIFF',
      'the dog sniffs out one pile, bagged before you start',
      { param: P_('bags'), step: 1 },
      { max: 3, title: 'TREAT' },
    ),
    opt(
      'pooBags',
      'blue',
      item('pooBag'),
      'POO BAGS',
      'BAGGED',
      'one pile is bagged before you start',
      { param: P_('bags'), step: 1 },
      { max: 3 },
    ),
    opt(
      'scanner',
      'blue',
      item('minesweeper', 'scanner'),
      'SCANNER',
      'SCAN',
      `${MF.scannerBags} piles bagged before you start`,
      { param: P_('bags'), step: MF.scannerBags },
    ),
  ],
};

const TIC = MG.thinIce;

/** Thin Ice, the crossing (23-minigames-final.md, section 10). */
export const THIN_ICE_POPUP: GamePopup = {
  howToPlay: () =>
    phrases(
      'Get every hiker across the ice, one at a time. Step to the squares next to you: each number tells you how many holes touch it. **Step on a hole and you fall in.** The ice cracks behind you, so each hiker needs a new way across.',
    ),
  rules: (s) => {
    const picks = numOr(s, 'picks', TIC.tiers[tierIn(s)].picks);
    return rulesOf(
      picks > 0 &&
        line(`Your ice pick tests a square 2 away, safely. You have ${picks === 1 ? '1' : picks}.`),
      line('Cracked squares can’t be used, but their numbers stay.'),
    );
  },
  controls: [
    { action: 'STEP', inputs: [mouse('Click next to you')] },
    { action: 'PICK', inputs: [mouse('Click 2 away')] },
    { action: 'FLAG', inputs: [mouse('Right-click')] },
  ],
  // Phone mode (60-phone-controls.md, section 8; words from 59-60-game-text.md).
  phoneControls: [
    { action: 'STEP', inputs: [{ finger: 'Tap next to you' }] },
    { action: 'PICK', inputs: [{ finger: 'Tap 2 away' }] },
    { action: 'FLAG', inputs: [{ finger: 'Set FLAG, then tap' }] },
  ],
  chips: () => ['ONE AT A TIME'],
  ifFail: [{ who: 'each', label: 'Each hiker who falls in:', value: 'Soaked' }],
  bars(s) {
    const t = TIC.tiers[tierIn(s)];
    const holes = Math.round(t.cols * t.rows * t.holes);
    const picks = numOr(s, 'picks', t.picks);
    return [
      countBar(
        'holes',
        'HOLES',
        holes,
        holes,
        mostOver((x) => Math.round(TIC.tiers[x].cols * TIC.tiers[x].rows * TIC.tiers[x].holes)),
      ),
      countBar('picks', 'PICKS', picks, picks, 5),
      countBar(
        'ice',
        'ICE',
        t.cols * t.rows,
        t.cols * t.rows,
        mostOver((x) => TIC.tiers[x].cols * TIC.tiers[x].rows),
      ),
    ];
  },
  options: () => [
    plusFor('PICK', '+1', 'picks'),
    opt(
      'testIce',
      'blue',
      category('building'),
      'TEST THE ICE',
      'TESTED',
      'marks one hole before you start',
      { param: P_('testIce'), step: 1 },
      { max: 3, title: 'TEST STONES' },
    ),
    opt(
      'rope',
      'green',
      category('fiber'),
      'FIRST FALL ONLY CRACKS',
      'ROPE',
      'each hiker’s first hole only cracks',
      { param: P_('stick'), step: 1 },
      { need: 2, title: 'ROPE' },
    ),
    opt(
      'stick',
      'green',
      item('hikingStick'),
      'HIKING STICK',
      'STICK',
      'each hiker’s first hole only cracks',
      {
        param: P_('stick'),
        step: 1,
      },
    ),
  ],
};

const FS = MG.fakeSigns;
const hidesOld = (s: MinigameSettings) =>
  s.showOld === 'never' ||
  (s.showOld !== 'always' && FS.tiers[tierIn(s)].hideOld && prepNumber(s, P_('showOld')) === 0);

export const FAKE_SIGNS_POPUP: GamePopup = {
  howToPlay: () =>
    phrases(
      'Learn the rule, then call each sign REAL or FAKE. Real signs follow every rule; a fake breaks one. Each hiker plays a round, and every pass adds a rule. **One wrong answer and that hiker fails.**',
    ),
  rules: (s) =>
    rulesOf(
      line('The old rules still count.'),
      hidesOld(s) && line('Only the newest rule is shown. Remember the rest!', fromTier(4)),
    ),
  controls: [
    { action: 'REAL', inputs: [mouse('Click REAL'), OR, ...key('R')] },
    { action: 'FAKE', inputs: [mouse('Click FAKE'), OR, ...key('F')] },
  ],
  // Phone mode (60-phone-controls.md, section 8; words from 59-60-game-text.md).
  phoneControls: [
    { action: 'REAL', inputs: [{ button: 'REAL' }] },
    { action: 'FAKE', inputs: [{ button: 'FAKE' }] },
  ],
  chips: () => ['ONE AT A TIME'],
  ifFail: [],
  bars(s) {
    const t = FS.tiers[tierIn(s)];
    const cap = numOr(s, 'cap', t.cap);
    const signs = numOr(s, 'signs', t.signs);
    return [
      countBar(
        'rules',
        'RULES',
        cap,
        Math.max(1, cap - prepNumber(s, P_('fewerRules'))),
        mostOver((x) => FS.tiers[x].cap),
      ),
      countBar(
        'signs',
        'SIGNS',
        signs,
        Math.max(1, signs - prepNumber(s, P_('fewerSigns'))),
        mostOver((x) => FS.tiers[x].signs),
      ),
    ];
  },
  options: () => [
    opt(
      'fix',
      'red',
      category('building'),
      'FIX A SIGN',
      'FIX',
      'one wrong answer is forgiven',
      { param: P_('fix'), step: 1 },
      { need: 2 },
    ),
    opt('fewerRules', 'red', item('thinkingCap'), '−1 RULE', '−1 RULE', 'one rule fewer', {
      param: P_('fewerRules'),
      step: 1,
    }),
    opt(
      'fewerSigns',
      'red',
      item('glasses'),
      '−1 SIGN A ROUND',
      '−1 SIGN',
      'one sign fewer each round',
      { param: P_('fewerSigns'), step: 1 },
    ),
    opt(
      'showOld',
      'blue',
      item('instructionManual', 'textbook'),
      'KEEP OLD RULES ON SCREEN',
      'RULES',
      'the old rules stay up',
      { param: P_('showOld'), step: 1 },
      {
        onlyIf: (s) => s.showOld !== 'always' && FS.tiers[tierIn(s)].hideOld,
      },
    ),
  ],
};

// ── Memory ─────────────────────────────────────────────────────────────────

const RP = MG.rememberPath;

export const REMEMBER_PATH_POPUP: GamePopup = {
  howToPlay: () =>
    phrases(
      'Watch the ranger walk a trail across the grid, then walk it from memory. Each hiker gets a new path. **Run out of strikes and that hiker fails.**',
    ),
  rules: () =>
    rulesOf(line('Paths can go up, down, left or right, but never back over themselves.')),
  controls: [{ action: 'STEP', inputs: [mouse('Click a tile')] }],
  // Phone mode (60-phone-controls.md, section 8; words from 59-60-game-text.md).
  phoneControls: [{ action: 'STEP', inputs: [{ finger: 'Tap a tile' }] }],
  chips: () => ['ONE AT A TIME'],
  ifFail: [],
  bars(s) {
    const t = RP.tiers[tierIn(s)];
    return [
      countBar(
        'path',
        'PATH',
        t.length[1],
        Math.max(2, t.length[1] - prepNumber(s, P_('fewerSteps'))),
        mostOver((x) => RP.tiers[x].length[1]),
      ),
      levelBar('speed', 'RANGER SPEED', s, -prepNumber(s, P_('slower'))),
      countBar(
        'strikes',
        'STRIKES',
        t.strikes,
        t.strikes + extraLivesOf(s),
        mostOver((x) => RP.tiers[x].strikes),
      ),
    ];
  },
  options: () => [
    slowerOpt('SLOWER RANGER', 'red'),
    opt(
      'crumbs',
      'blue',
      category('trinkets'),
      'BREADCRUMBS',
      'CRUMBS',
      'one step stays marked',
      { param: P_('crumbs'), step: 1 },
      { max: 2 },
    ),
    opt('fewerSteps', 'red', item('supplyMap'), '−1 STEP', '−1 STEP', 'one step shorter', {
      param: P_('fewerSteps'),
      step: 1,
    }),
  ],
};

const ME = MG.memory;
const memoryTier = (s: MinigameSettings) => ME.tiers[tierIn(s)];
const threes = (s: MinigameSettings) =>
  s.match === 'threes' || (s.match !== 'pairs' && memoryTier(s).setSize === 3);

export const MEMORY_POPUP: GamePopup = {
  howToPlay: () =>
    phrases(
      'Flip cards to find matching snacks. Each hiker’s sets are in their color. A match adds time. **When the time runs out, anyone with a set left fails.**',
    ),
  rules: (s) => {
    const t = memoryTier(s);
    const swaps = s.swaps === 'off' ? false : s.swaps === 'on' || t.swaps > 0;
    return rulesOf(
      t.missSec > 0 && line('A miss takes time away.', fromTier(2)),
      swaps && line('Some cards swap places before you start.', fromTier(2)),
      swaps && t.swapsPerMiss > 0 && line('Another swap comes after every miss.', fromTier(3)),
      threes(s) && line('Some snacks come in threes.'),
    );
  },
  controls: [{ action: 'FLIP', inputs: [mouse('Click a card')] }],
  // Phone mode (60-phone-controls.md, section 8; words from 59-60-game-text.md).
  phoneControls: [{ action: 'FLIP', inputs: [{ finger: 'Tap a card' }] }],
  chips: () => ['ALL TOGETHER'],
  ifFail: [],
  bars(s) {
    const t = memoryTier(s);
    const time = numOr(s, 'time', t.timeSec);
    const sets = Math.floor((t.cols * t.rows) / (threes(s) ? 3 : 2));
    return [
      timeBar(
        'time',
        'TIME',
        time,
        time + prepNumber(s, P_('extraSec')),
        mostOver((x) => ME.tiers[x].timeSec),
      ),
      countBar(
        'sets',
        'SETS',
        sets,
        sets,
        mostOver((x) => Math.floor((ME.tiers[x].cols * ME.tiers[x].rows) / ME.tiers[x].setSize)),
      ),
    ];
  },
  options: () => [
    plusSecOpt(5),
    opt(
      'lucky',
      'red',
      category('trinkets'),
      'LUCKY PAIR',
      'LUCKY',
      'one set starts matched',
      { param: P_('lucky'), step: 1 },
      { max: 2 },
    ),
    opt('peek', 'blue', item('camera'), 'PEEK', 'PEEK', 'every card flips up once for 1.5 s', {
      param: P_('peek'),
      step: 1,
    }),
  ],
};

const SA = MG.safari;
const safariNight = (s: MinigameSettings) => s.version === 'night';

export const SAFARI_POPUP: GamePopup = {
  howToPlay: () =>
    phrases(
      'Watch the animals come down the hill. Then the hiker at the front picks the answer to the question. **A wrong guess fails that hiker,** and the next one guesses. A right guess passes them and everyone after them.',
    ),
  rules: (s) =>
    rulesOf(
      (s.questions === '2' || (s.questions !== '1' && hikerCount(s) >= 3)) &&
        line(
          'There are two questions, as a relay: a right answer on the first passes only that hiker, and the rest answer the second.',
        ),
      safariNight(s) && line('It’s night: move the flashlight to see.'),
    ),
  controls: [
    { action: 'LIGHT', inputs: [mouse('Point'), OR, ...key('A', 'D'), OR, ...key('←', '→')] },
    { action: 'ANSWER', inputs: [mouse('Click a sign')] },
  ],
  // Phone mode (60-phone-controls.md, sections 8 and 8.1; words from 59-60-game-text.md):
  // at night the flashlight is the switch's FINGER or STICK (left and right).
  phoneControls: [
    { action: 'LIGHT', inputs: [{ finger: 'Drag' }], when: 'finger', onlyIf: safariNight },
    { action: 'LIGHT', inputs: [{ stick: 'RIGHT' }], when: 'stick', onlyIf: safariNight },
    { action: 'ANSWER', inputs: [{ finger: 'Tap a sign' }] },
  ],
  phoneSwitch: LIGHT_SWITCH,
  chips: (s) => [
    'ALL TOGETHER',
    ...(s.version === 'night' ? ['NIGHT'] : s.version === 'fog' ? ['FOG'] : []),
  ],
  ifFail: [],
  bars(s) {
    const t = SA.tiers[tierIn(s)];
    return [
      countBar(
        'animals',
        'ANIMALS',
        t.animals,
        Math.max(3, t.animals - prepNumber(s, P_('fewerAnimals'))),
        mostOver((x) => SA.tiers[x].animals),
      ),
      countBar(
        'signs',
        'ANSWER SIGNS',
        t.signs,
        Math.max(2, t.signs - prepNumber(s, P_('binoculars'))),
        mostOver((x) => SA.tiers[x].signs),
      ),
    ];
  },
  options: () => [
    opt('binoculars', 'red', item('binoculars'), 'BINOCULARS', '−1 SIGN', 'one answer sign fewer', {
      param: P_('binoculars'),
      step: 1,
    }),
    opt(
      'beam',
      'blue',
      LANTERN,
      'LANTERN',
      'LIGHT',
      'a wider beam',
      { param: P_('beam'), step: 10 },
      {
        max: 2,
        onlyIf: safariNight,
      },
    ),
    opt('fewerAnimals', 'red', FOOD, '−2 ANIMALS', '−2', 'two fewer animals', {
      param: P_('fewerAnimals'),
      step: 2,
    }),
  ],
  // Night and fog come by chance: decided by the run's seed, as the game does.
  version(s, seed): MinigameSettings {
    if (s.version === 'day' || s.version === 'night' || s.version === 'fog') return {};
    const run = newSafari({ tier: tierIn(s), version: 'auto' }, ['a'], seed).run;
    return { version: run.night ? 'night' : run.fog ? 'fog' : 'day' };
  },
};

const CR = MG.crossroads;

export const CROSSROADS_POPUP: GamePopup = {
  howToPlay: () =>
    phrases(
      'Remember the arrows, then walk them through the trail crossings, one turn at a time. Each hiker walks the whole way. **Take a wrong turn and that hiker fails.**',
    ),
  rules: (s) =>
    rulesOf(
      newArrowsOf(String(s.newArrows)) === 'pass' &&
        line('When a hiker makes it, the arrows change.'),
      s.newArrows === 'on' && line('Each hiker gets new arrows.'),
      typeof s.turn === 'number' && line(`You have ${s.turn} seconds for each turn.`),
    ),
  controls: [{ action: 'WALK', inputs: [mouse('Click a way')] }],
  // Phone mode (60-phone-controls.md, section 8; words from 59-60-game-text.md).
  phoneControls: [{ action: 'WALK', inputs: [{ finger: 'Tap a way' }] }],
  chips: () => ['ONE AT A TIME'],
  ifFail: [],
  bars(s) {
    const arrows = numOr(s, 'arrows', CR.arrows[tierIn(s)]);
    return [
      countBar(
        'arrows',
        'ARROWS',
        arrows,
        Math.max(2, arrows - prepNumber(s, P_('fewerArrows'))),
        mostOver((x) => CR.arrows[x]),
      ),
    ];
  },
  options: () => [
    opt(
      'fewerArrows',
      'red',
      item('supplyMap'),
      '−1 ARROW',
      '−1',
      'one arrow fewer',
      { param: P_('fewerArrows'), step: 1 },
      { max: 2 },
    ),
    opt(
      'marker',
      'blue',
      category('trinkets'),
      'TRAIL MARKER',
      'MARKER',
      'one crossing shows its arrow when you get there',
      { param: P_('marker'), step: 1 },
      { max: 2 },
    ),
    opt(
      'peek',
      'blue',
      item('treasureMap', 'camera'),
      'PEEK ON THE WAY',
      'PEEK',
      'the arrows show again for 2 s, once',
      { param: P_('peek'), step: 1 },
    ),
  ],
};

// ── Search ─────────────────────────────────────────────────────────────────

const FO = MG.findObject;
const findMode = (s: MinigameSettings): Mode => {
  const m = s.mode;
  return m === 'still' || m === 'windy' || m === 'dark' || m === 'darkWindy'
    ? m
    : FO.tiers[tierIn(s)].mode;
};

/** "snack", or Fossil Dig's "fossil" (47, section 9.1). */
const findWord = (s: MinigameSettings) => (s.skin === 'fossils' ? 'fossil' : 'snack');

export const FIND_OBJECT_POPUP: GamePopup = {
  howToPlay: (s) =>
    phrases(
      s.skin === 'fossils'
        ? 'A crowd of fossils turns up in the painted clay. Find the ones you’re asked for before time runs out; a wrong click costs time. **Each fossil still missing at the end of a round puts a hiker out,** from the back of the line.'
        : 'A crowd of snacks pops up. Find the ones you’re asked for before time runs out; a wrong click costs time. **Each snack still missing at the end of a round puts a hiker out,** from the back of the line.',
    ),
  rules: (s) =>
    rulesOf(
      line(`Each round asks for one more ${findWord(s)}.`),
      isWindy(findMode(s)) && line('Wind: everything drifts across the screen.', fromTier(2)),
      isDark(findMode(s)) && line('Dark: only what’s under your flashlight can be seen.'),
    ),
  controls: [{ action: 'FIND', inputs: [mouse('Click')] }],
  // Phone mode (60-phone-controls.md, sections 8 and 8.1; words from 59-60-game-text.md):
  // the dark modes' light is the switch's FINGER or STICK.
  phoneControls: [
    { action: 'FIND', inputs: [{ finger: 'Tap' }] },
    {
      action: 'LIGHT',
      inputs: [{ finger: 'Drag' }],
      when: 'finger',
      onlyIf: (s) => isDark(findMode(s)),
    },
    {
      action: 'LIGHT',
      inputs: [{ stick: 'RIGHT' }],
      when: 'stick',
      onlyIf: (s) => isDark(findMode(s)),
    },
  ],
  phoneSwitch: LIGHT_SWITCH,
  chips: () => ['ALL TOGETHER'],
  ifFail: [],
  bars(s) {
    const tier = tierIn(s);
    const targets = targetsFor(hikerCount(s), 1, tier);
    const fewer = prepNumber(s, P_('fewer'));
    const per = numOr(s, 'secPerTarget', FO.tiers[tier].secPerTarget);
    const extra = numOr(s, 'extraSec', FO.tiers[tier].extraSecPerRound);
    const time = extra + per * targets;
    const rounds = numOr(s, 'rounds', FO.rounds);
    return [
      timeBar(
        'time',
        'TIME',
        time,
        time + prepNumber(s, P_('extraSec')) - per * Math.min(fewer, targets - 1),
        40,
      ),
      countBar('find', 'TO FIND', targets, Math.max(1, targets - fewer), 8),
      countBar('rounds', 'ROUNDS', rounds, rounds, 5),
    ];
  },
  options: (x) => [
    plusSecOpt(5),
    opt(
      'flashlight',
      'blue',
      category('fire'),
      'FLASHLIGHT',
      'LIGHT',
      'a bigger light',
      { param: P_('flashlight'), step: 1 },
      { onlyIf: (x) => findMode(x) === 'dark' || findMode(x) === 'darkWindy' },
    ),
    opt(
      'fewer',
      'red',
      item('binoculars', 'glasses'),
      '−1 TO FIND',
      '−1',
      `one ${findWord(x)} fewer each round`,
      { param: P_('fewer'), step: 1 },
    ),
  ],
};

// ── Spooky Ghost! (24-challenges-reset.md, section 6) ──────────────────────

const SG = MG.spookyGhost;

export const SPOOKY_GHOST_POPUP: GamePopup = {
  howToPlay(s) {
    const finds = numOr(s, 'finds', SG.tiers[tierIn(s)].finds);
    return phrases(
      `It’s pitch black: only your flashlight shows anything. Find each hiker’s lost mitten and tap it; a new one turns up somewhere else. **Ghosts drain your sanity when your light is near them.** Each hiker needs ${finds} finds before your sanity runs out.`,
    );
  },
  rules: (s) =>
    rulesOf(
      line('Ghosts only show up in your light.'),
      line('Everyone plays at once. There’s nothing wrong to tap.'),
      tierIn(s) >= SG.driftFrom && line('Ghosts drift around.', fromTier(SG.driftFrom as Tier)),
      tierIn(s) >= SG.chaseFrom &&
        line('Some ghosts drift toward your light.', fromTier(SG.chaseFrom as Tier)),
    ),
  controls: [
    { action: 'LIGHT', inputs: [mouse('Move the mouse')] },
    { action: 'FIND', inputs: [mouse('Click')] },
  ],
  // Phone mode (60-phone-controls.md, sections 8 and 8.1; words from 59-60-game-text.md).
  phoneControls: [
    { action: 'LIGHT', inputs: [{ finger: 'Drag' }], when: 'finger' },
    { action: 'LIGHT', inputs: [{ stick: 'RIGHT' }], when: 'stick' },
    { action: 'FIND', inputs: [{ finger: 'Tap a mitten in the light' }] },
  ],
  phoneSwitch: LIGHT_SWITCH,
  chips: () => ['ALL TOGETHER'],
  ifFail: FAIL_ENERGY,
  bars(s) {
    const tier = tierIn(s);
    const sanity = numOr(s, 'sanity', SG.tiers[tier].sanitySec);
    const slower = prepNumber(s, P_('slower')) * SG.foodSlower;
    const finds = numOr(s, 'finds', SG.tiers[tier].finds);
    const ghosts = numOr(s, 'ghosts', SG.tiers[tier].ghosts);
    return [
      timeBar(
        'sanity',
        'SANITY',
        sanity,
        sanity / Math.max(0.1, 1 - slower),
        mostOver((t) => SG.tiers[t].sanitySec) / (1 - 2 * SG.foodSlower),
      ),
      countBar(
        'finds',
        'FINDS EACH',
        finds,
        finds,
        mostOver((t) => SG.tiers[t].finds),
      ),
      countBar(
        'ghosts',
        'GHOSTS',
        ghosts,
        ghosts,
        mostOver((t) => SG.tiers[t].ghosts),
      ),
    ];
  },
  options: () => [
    opt(
      'slower',
      'green',
      category('food'),
      'SANITY LASTS',
      'SLOW',
      `sanity drains ${Math.round(SG.foodSlower * 100)}% slower`,
      { param: P_('slower'), step: 1 },
      { max: 2 },
    ),
    opt(
      'lantern',
      'blue',
      category('fire'),
      'BIGGER LIGHT',
      `+${SG.lanternBigger}`,
      'a bigger flashlight',
      { param: P_('lantern'), step: 1 },
      { max: 2, title: 'LANTERN' },
    ),
    opt(
      'charm',
      'red',
      category('trinkets'),
      'CALMER GHOSTS',
      'CALM',
      'ghosts drain half as much',
      { param: P_('charm'), step: 1 },
      { title: 'LUCKY CHARM', need: 2 },
    ),
  ],
};

// ── Birdsong (23-minigames-final.md, section 10) ───────────────────────────

const BSG = MG.birdsong;
/** "TIER III", "TIERS III AND IV", "TIERS III TO V": the tiers a line is for. */
const tierSpan = (tiers: readonly Tier[]): string | undefined =>
  tiers.length === 0
    ? undefined
    : tiers.length === 1
      ? `TIER ${TIER_LABELS[tiers[0]!]}`
      : `TIERS ${TIER_LABELS[tiers[0]!]} ${tiers.length === 2 ? 'AND' : 'TO'} ${TIER_LABELS[tiers.at(-1)!]}`;
const songMode = (s: MinigameSettings) =>
  s.songs === 'grow' || s.songs === 'new' ? s.songs : tierIn(s) >= BSG.newFrom ? 'new' : 'grow';

export const BIRDSONG_POPUP: GamePopup = {
  howToPlay: () =>
    phrases(
      `Listen to the bird: each note takes its color as it crosses the middle. Then tap the colors in the same order. **A wrong note is a strike:** ${BSG.strikes} strikes and you’re out. Hikers take turns, one song each.`,
    ),
  rules: (s) => {
    const auto = s.songs !== 'grow' && s.songs !== 'new';
    const tier = tierIn(s);
    // Decoys (57-minigame-changes.md, section 10.3; 56-game-text.md, Part E).
    const decoys = BSG.decoys[tier] > 0;
    const notes = tier >= BSG.decoyNotesFrom;
    const birdTiers = TIERS.filter((k) => BSG.decoys[k] > 0 && k < BSG.decoyNotesFrom);
    return rulesOf(
      songMode(s) === 'grow'
        ? line('Each song is the last one plus one more note.', auto ? 'TIERS I AND II' : undefined)
        : line(
            'Every song is new, and one note longer.',
            auto ? fromTier(BSG.newFrom as Tier) : undefined,
          ),
      line('After a wrong note, finish the song anyway.'),
      decoys &&
        (notes
          ? line(
              '**The bird sings extra notes** that don’t show. Only remember the notes you see.',
              fromTier(BSG.decoyNotesFrom as Tier),
            )
          : line(
              '**Other birds chirp too.** Only remember the notes you see.',
              tierSpan(birdTiers),
            )),
    );
  },
  controls: [
    {
      action: 'PICK',
      inputs: [mouse('Click a color'), OR, ...key('1–8')],
    },
  ],
  // Phone mode (60-phone-controls.md, section 8; words from 59-60-game-text.md).
  phoneControls: [{ action: 'PICK', inputs: [{ finger: 'Tap a color' }] }],
  chips: () => ['TAKE TURNS'],
  ifFail: [{ who: 'each', label: 'Each hiker out of strikes:', value: '−1 Energy' }],
  bars(s) {
    const t = BSG.tiers[tierIn(s)];
    const colors = numOr(s, 'colors', t.colors);
    const slow = 1 - slowerShare(prepNumber(s, P_('slower')));
    return [
      countBar('colors', 'COLORS', colors, colors, BSG.palette.length),
      countBar(
        'longest',
        'LONGEST SONG',
        t.longest,
        t.longest,
        mostOver((x) => BSG.tiers[x].longest),
      ),
      countBar(
        'speed',
        'NOTE SPEED',
        t.speed,
        Math.round(t.speed * slow),
        mostOver((x) => BSG.tiers[x].speed),
      ),
    ];
  },
  perHiker: () => ({
    label: 'STRIKES',
    kind: 'pips',
    base: BSG.strikes,
    param: P_('strikes'),
    step: 1,
  }),
  options: () => [
    opt(
      'strikes',
      'green',
      category('trinkets'),
      '+1 STRIKE',
      '+1',
      'pick a hiker',
      { param: P_('strikes'), step: 1 },
      { perHiker: true, title: 'LUCKY CHARM' },
    ),
    slowerOpt('SLOWER NOTES', 'green', 'the notes slow down'),
    opt(
      'notebook',
      'blue',
      item('fieldNotebook'),
      'EACH SONG TWICE',
      'TWICE',
      'each song plays twice',
      { param: P_('notebook'), step: 1 },
      { title: 'FIELD NOTEBOOK' },
    ),
    opt(
      'ukulele',
      'blue',
      item('ukulele'),
      'HEAR THE COLORS',
      'UKE',
      'the colors play their tones when you hover them',
      { param: P_('ukulele'), step: 1 },
      { title: 'UKULELE' },
    ),
  ],
};

// ── Pack It Up (23-minigames-final.md, section 10) ─────────────────────────

const PKU = MG.packItUp;
const packSize = (s: MinigameSettings): [number, number] => {
  const v =
    typeof s.pack === 'string' && /^\d+x\d+$/.test(s.pack) ? s.pack.split('x').map(Number) : null;
  const t = PKU.tiers[tierIn(s)];
  return v ? [v[0]!, v[1]!] : [t.cols, t.rows];
};

export const PACK_IT_UP_POPUP: GamePopup = {
  howToPlay: () =>
    phrases(
      'Your pack is torn! Drag the gear into the pack and turn pieces to fit. Nothing can go on a torn spot. **Pack everything before time runs out.**',
    ),
  rules: (s) => {
    const spare = numOr(s, 'spare', PKU.tiers[tierIn(s)].spare) + prepNumber(s, P_('backpack'));
    return rulesOf(
      spare === 0 &&
        line(
          'There’s no room to spare.',
          tierIn(s) >= 3 && s.spare !== 0 ? fromTier(3) : undefined,
        ),
    );
  },
  controls: [
    { action: 'MOVE', inputs: [mouse('Drag a piece')] },
    { action: 'TURN', inputs: [...key('R'), OR, mouse('Right-click')] },
  ],
  // Phone mode (60-phone-controls.md, section 8; words from 59-60-game-text.md).
  phoneControls: [
    { action: 'MOVE', inputs: [{ finger: 'Drag a piece' }] },
    // 64-touch-reworks.md, section 12 (64-game-text.md): a second finger's swipe turns it too.
    { action: 'TURN', inputs: [{ finger: 'Tap it, TURN, or swipe with a second finger' }] },
  ],
  chips: () => ['ONE AT A TIME'],
  ifFail: [{ who: 'each', label: 'Each hiker who doesn’t finish:', value: '−1 Energy' }],
  bars(s) {
    const t = PKU.tiers[tierIn(s)];
    const [cols, rows] = packSize(s);
    const extra = prepNumber(s, P_('extraSec'));
    // About how many pieces: the free cells over the average piece (3.5 cells).
    const free = cols * rows - t.torn - numOr(s, 'spare', t.spare);
    const pieces = Math.max(1, Math.round(free / 3.5));
    return [
      timeBar(
        'time',
        'TIME',
        t.timeSec,
        t.timeSec + extra,
        mostOver((x) => PKU.tiers[x].timeSec) + 2 * PKU.foodSec,
      ),
      countBar('pieces', 'PIECES', pieces, pieces - (prepNumber(s, P_('sack')) > 0 ? 1 : 0), 12),
      countBar(
        'size',
        'PACK SIZE',
        cols * rows,
        cols * rows,
        mostOver((x) => PKU.tiers[x].cols * PKU.tiers[x].rows),
      ),
    ];
  },
  options: () => [
    plusSecOpt(PKU.foodSec),
    opt(
      'mend',
      'red',
      category('fiber'),
      'MEND A TEAR',
      'MEND',
      'one torn cell can hold gear',
      { param: P_('mend'), step: 1 },
      { need: 2 },
    ),
    opt(
      'backpack',
      'green',
      item('backpack', 'fannyPack'),
      '+1 SPARE CELL',
      '+1',
      'a little more room',
      { param: P_('backpack'), step: 1 },
      { title: 'BACKPACK' },
    ),
    opt(
      'sack',
      'red',
      item('sack'),
      'THE BIGGEST PIECE IN THE SACK',
      'SACK',
      'one less to pack',
      { param: P_('sack'), step: 1 },
      { title: 'SACK' },
    ),
  ],
};
