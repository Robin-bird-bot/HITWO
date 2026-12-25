/**
 * The pop-up content for the December 5 games
 * (docs/design/48-hikers-games-and-gallery.md, section 9, and 48-game-text.md):
 * four opportunity games and six challenges. None has Prepare cards yet.
 * TODO(wyatt): Prepare for the new challenges.
 *
 * And Hiker Dice (49-tutorial-gallery-and-rewards.md, section 5, and
 * 49-game-text.md), from the evening's update, with one Prepare card.
 */
import { BALANCE } from '../../config/balance';
import { extraLivesOf } from '../customMods';
import { PREP_ROLLS, redsIn, rollsPerRedIn } from '../hikerDice/logic';
import { splashRadius } from '../emberWatch/logic';
import { stonesFor, stormSec } from '../hailstorm/logic';
import { atOnceFor, chefAt, holdsAt, missesFor, shiftSecFor } from '../cocoaCounter/logic';
import {
  BEAR_KINDS,
  bearsIn,
  clockFor,
  clockText,
  optionsFrom as berryOptions,
} from '../berryPatch/logic';
import { category, prepNumber, res } from '../prepare';
import {
  AIM_ROWS,
  AIM_SWITCH,
  BERRY_SWITCH,
  COCOA_SWITCH,
  CORRAL_SWITCH,
  countBar,
  fromTier,
  hikerCount,
  key,
  line,
  mostOver,
  mouse,
  numOr,
  opt,
  OR,
  P_,
  phrases,
  playersOf,
  rulesOf,
  seconds,
  tapRow,
  tierIn,
  timeBar,
  ARROWS,
  WASD,
} from './common';
import type { GamePopup, IfFail } from './types';
import { TIERS, type MinigameSettings, type Tier } from '../types';

const MG = BALANCE.minigames;

const KEEP_WINNINGS: readonly IfFail[] = [
  { who: 'each', label: 'Each hiker keeps:', value: 'what they win' },
];

// ── Cairn Stacker ──────────────────────────────────────────────────────────

const CS = MG.cairnStacker;

export const CAIRN_STACKER_POPUP: GamePopup = {
  howToPlay: () =>
    phrases(
      'A row of stones slides back and forth. Press to drop it on the cairn: stones that miss the row below fall off. Prizes wait at rows 4, 8 and 12. **Take the prize, or keep stacking for a bigger one: if the cairn topples, you get nothing.** One hiker at a time.',
    ),
  rules: (s) =>
    rulesOf(
      line('Each row slides a little faster.'),
      CS.topItem[tierIn(s)] > 0 && line('The top can hold an item too.', fromTier(3)),
    ),
  controls: [
    { action: 'DROP', inputs: [mouse('Click'), OR, ...key('SPACE')] },
    { action: 'TAKE IT', inputs: [...key('T'), OR, mouse('Click')] },
  ],
  // Phone mode (60-phone-controls.md, section 8; words from 59-60-game-text.md).
  phoneControls: [
    { action: 'DROP', inputs: [{ button: 'DROP' }, 'or', { finger: 'tap' }] },
    { action: 'TAKE IT', inputs: [{ finger: 'Tap TAKE IT' }] },
  ],
  chips: () => ['ONE AT A TIME', 'KEEP WHAT YOU WIN', 'DOUBLE OR NOTHING'],
  ifFail: KEEP_WINNINGS,
  bars: (s) => {
    const w = numOr(s, 'width', CS.tiers[tierIn(s)].width);
    return [
      countBar(
        'width',
        'ROW WIDTH',
        w,
        w,
        mostOver((t) => CS.tiers[t].width),
      ),
    ];
  },
  options: () => [],
};

// ── Raccoon Cards ──────────────────────────────────────────────────────────

const RC = MG.raccoonCards;

export const RACCOON_CARDS_POPUP: GamePopup = {
  howToPlay: () =>
    phrases(
      'Rocco turns up a card. Will the next one be higher or lower? Each right guess grows the pot: small, medium, big, then double. **Take the pot any time; one wrong guess and it’s gone.** One hiker at a time.',
    ),
  rules: (s) =>
    rulesOf(
      tierIn(s) < RC.tieLosesFrom
        ? line('A tie: Rocco draws again.')
        : line('A tie loses the pot.', fromTier(RC.tieLosesFrom as 3)),
    ),
  controls: [
    { action: 'HIGHER', inputs: [...key('↑'), OR, mouse('Click')] },
    { action: 'LOWER', inputs: [...key('↓'), OR, mouse('Click')] },
    // The new look's button (50-game-text.md, game:raccoonCards:buttons).
    { action: 'TAKE THE POT', inputs: [...key('T'), OR, mouse('Click')] },
  ],
  // Phone mode (60-phone-controls.md, section 8; words from 59-60-game-text.md).
  phoneControls: [{ action: 'HIGHER, LOWER, TAKE THE POT', inputs: [{ finger: 'Tap them' }] }],
  chips: () => ['ONE AT A TIME', 'KEEP WHAT YOU WIN', 'DOUBLE OR NOTHING'],
  ifFail: KEEP_WINNINGS,
  bars: () => [countBar('steps', 'RIGHT GUESSES TO THE MOST', RC.steps, RC.steps, RC.steps)],
  options: () => [],
};

// ── Cocoa Counter (rebuilt: 50, section 6, and 50-game-text.md; one shift ──
// ── for the party: 53, section 18, and 53-game-text.md) ────────────────────

const CC = MG.cocoaCounter;

/** The shift's length: the Gallery's, or the party's ([60] s + [20] s a hiker after the first). */
const shiftTime = (s: MinigameSettings): number => numOr(s, 'time', shiftSecFor(hikerCount(s)));
/** The longest shift: the biggest party's. */
const LONGEST_SHIFT = shiftSecFor(BALANCE.minigames.hikers.max);

/** "Some patrons want one kind, some want either of two, …": the wishes the tier has (section 6.4). */
function wishLine(s: MinigameSettings): string {
  const w = CC.tiers[tierIn(s)].wishes;
  const parts = [
    w.one && 'want one kind',
    w.either && 'want either of two',
    w.any && 'want any',
    w.several && 'want several',
  ].filter((p): p is string => !!p);
  if (parts.length < 2) return `Some patrons ${parts[0] ?? 'want any'}.`;
  return `Some patrons ${parts.slice(0, -1).join(', some ')}, and some ${parts.at(-1)}.`;
}

export const COCOA_COUNTER_POPUP: GamePopup = {
  howToPlay: (s) =>
    phrases(
      `Cold hikers and critters come in and wait at the counters, each wanting a kind of cocoa. Walk the kitchen to the brewers, take mugs, and slide them down the counters. Your mugs go in the order you took them. The whole party works one shift. Each patron wears a hiker’s color: serve them right, and it counts for that hiker. **A mug nobody wants, or someone who reaches you still cold, is a miss. ${missesFor(hikerCount(s)) + extraLivesOf(s)} misses end your shift.**`,
    ),
  rules: (s) =>
    rulesOf(
      line(
        `A brewer holds ${numOr(s, 'holds', holdsAt(tierIn(s)))} mugs. When it runs dry it brews a new batch, faster while you hold E there. Your tray holds ${numOr(s, 'trayMax', CC.trayMax)}.`,
      ),
      line(wishLine(s)),
      chefAt(tierIn(s)) &&
        line('A chef walks the kitchen. Go around them.', fromTier(CC.chef.fromTier)),
    ),
  controls: [
    { action: 'WALK', inputs: [...WASD, OR, ...ARROWS] },
    // The words doc's second part: E takes a mug, brews faster held, or slides your next mug.
    // One short label (the column is 66 wide), so the pop-up's left column fits.
    { action: 'MUG', inputs: [...key('E')] },
  ],
  // Phone mode (60-phone-controls.md, section 8; words from 59-60-game-text.md). MOVE:
  // TAP · STICK (64-touch-reworks.md, sections 3 and 6; 64-game-text.md): the switch's row
  // for each pick, then its rows. STICK keeps today's.
  phoneControls: [
    { action: 'MOVE', inputs: [{ finger: 'Tap a brewer or a counter' }], when: 'tap' },
    { action: 'GO', inputs: [{ finger: 'Tap a brewer or a counter' }], when: 'tap' },
    { action: 'TAKE A MUG', inputs: [{ swipe: 'down at a brewer' }], when: 'tap' },
    { action: 'SLIDE A MUG', inputs: [{ swipe: 'left at a counter' }], when: 'tap' },
    { action: 'BREW FASTER', inputs: [{ finger: 'Hold at an empty brewer' }], when: 'tap' },
    { action: 'MOVE', inputs: [{ stick: 'LEFT' }], when: 'stick' },
    { action: 'WALK', inputs: [{ stick: 'LEFT' }], when: 'stick' },
    { action: 'MUG', inputs: [{ button: 'MUG' }], when: 'stick' },
  ],
  phoneSwitch: COCOA_SWITCH,
  chips: (s) => [seconds(shiftTime(s)), 'ALL TOGETHER', 'KEEP WHAT YOU WIN'],
  ifFail: KEEP_WINNINGS,
  bars: (s) => {
    const auto = holdsAt(tierIn(s));
    const holds = numOr(s, 'holds', auto);
    const tray = numOr(s, 'trayMax', CC.trayMax);
    const time = shiftTime(s);
    const atOnce = atOnceFor(hikerCount(s));
    return [
      timeBar('time', 'TIME', time, time, Math.max(LONGEST_SHIFT, CC.most.timeSec)),
      countBar('atOnce', 'PATRONS AT ONCE', atOnce, atOnce, atOnceFor(MG.hikers.max)),
      countBar('holds', 'MUGS A BREWER HOLDS', auto, holds, CC.most.holds),
      countBar('trayMax', 'MUGS YOU CAN CARRY', tray, tray, CC.most.trayMax),
    ];
  },
  options: () => [],
};

// ── Campfire Sing-Along ────────────────────────────────────────────────────

const CF = MG.campfireSingAlong;

export const CAMPFIRE_SING_ALONG_POPUP: GamePopup = {
  howToPlay: () =>
    phrases(
      `Notes fall in three lanes toward the line over the fire. Press the lane’s key as each one reaches the line. **The better you sing, the more Morale: up to +3.** If the whole party sings well, everyone is Happy for a phase. One verse each.`,
    ),
  rules: (s) =>
    rulesOf(
      hikerCount(s) > 1 && line('Each hiker plays a different instrument.'),
      CF.tiers[tierIn(s)].eighths > 0 && line('Quick notes between the beats.', fromTier(2)),
      CF.tiers[tierIn(s)].doubles > 0 && line('Two lanes at once.', fromTier(3)),
    ),
  controls: [{ action: 'SING', inputs: [...key('←', '↓', '→'), OR, ...key('A', 'S', 'D')] }],
  // Phone mode (60-phone-controls.md, section 8; words from 59-60-game-text.md).
  phoneControls: [
    { action: 'SING', inputs: [{ finger: 'Tap the lane as the note reaches the fire' }] },
  ],
  chips: () => ['ONE VERSE EACH', 'KEEP WHAT YOU WIN'],
  ifFail: KEEP_WINNINGS,
  bars: (s) => {
    const n = CF.tiers[tierIn(s)].beats;
    return [
      countBar(
        'beats',
        'BEATS A VERSE',
        n,
        n,
        mostOver((t) => CF.tiers[t].beats),
      ),
    ];
  },
  options: () => [],
};

// ── Berry Patch (rebuilt: 53-dec-7-fixes-games-and-dodge-weather.md, section 13; 53-game-text.md;
// Dec 8: 57-minigame-changes.md, section 4, and 56-game-text.md, Part E) ──

const BP = MG.berryPatch;

/** The tier that brings the black bear (Tier IV: `BEAR_KINDS`' fourth). */
const BLACK_TIER: Tier = TIERS.find((t) => bearsIn({ tier: t }).includes('black')) ?? 5;

export const BERRY_PATCH_POPUP: GamePopup = {
  // The words doc's text (Dec 9: 58-game-text.md, "Berry Patch"), its bold (whose each berry is) in red.
  howToPlay: () =>
    phrases(
      'Pick berries before the bears catch you, and before the clock runs out. **Each berry counts for the hiker of its color,** whoever picks it; fill a hiker’s share and they pass. Caught, you fail, and your berries go to the others. Pick up a honey pot and drop it to lure bears away. Stand still in tall grass and the bears walk right past you.',
    ),
  // Part E's three lines.
  rules: (s) => {
    const o = berryOptions(s);
    const share = Math.round(BP.tiers[o.tier].need * 100);
    const sec = clockFor(o.tier, hikerCount(s));
    // Tagged with the tier that brings the black bear, unless the testing tab picked the bears.
    const byTier = o.bears === undefined && !o.only;
    return rulesOf(
      line(`Each hiker needs ${share}% of their berries.`),
      line(`One clock for everyone: ${sec} seconds. A slow hiker leaves less for the rest.`),
      bearsIn(o).includes('black') &&
        line('The black bear eats only spare berries.', byTier ? fromTier(BLACK_TIER) : undefined),
    );
  },
  controls: [
    { action: 'MOVE', inputs: [...ARROWS, OR, ...WASD] },
    { action: 'DROP HONEY', inputs: [...key('E'), OR, ...key('SPACE')] },
  ],
  // Phone mode (60-phone-controls.md, section 8; words from 59-60-game-text.md). MOVE:
  // STICK · SWIPE (64-touch-reworks.md, sections 3 and 7; 64-game-text.md): the switch's row
  // for each pick, then its rows. STICK keeps today's.
  phoneControls: [
    { action: 'MOVE', inputs: [{ stick: 'LEFT' }], when: 'stick' },
    { action: 'WALK', inputs: [{ stick: 'LEFT' }], when: 'stick' },
    { action: 'DROP HONEY', inputs: [{ button: 'HONEY' }], when: 'stick' },
    { action: 'MOVE', inputs: [{ swipe: 'that way' }], when: 'swipe' },
    { action: 'WALK', inputs: [{ swipe: 'that way' }], when: 'swipe' },
    { action: 'STOP', inputs: [{ gesture: 'Tap' }], when: 'swipe' },
    { action: 'HONEY', inputs: [{ button: 'HONEY' }], when: 'swipe' },
  ],
  phoneSwitch: BERRY_SWITCH,
  chips: (s) => {
    const o = berryOptions(s);
    const n = bearsIn(o).length;
    return [
      'ONE AT A TIME',
      `${n} BEAR${n === 1 ? '' : 'S'}`,
      `${clockText(clockFor(o.tier, hikerCount(s)))} FOR THE PARTY`,
    ];
  },
  ifFail: [{ who: 'each', label: 'Caught, or out of time:', value: 'fails' }],
  bars: (s) => {
    const o = berryOptions(s);
    const n = bearsIn(o).length;
    // The bar's base is the tier's own count, so the testing tab's pick shows as a change.
    const usual = bearsIn({ tier: o.tier }).length;
    const share = Math.round(BP.tiers[o.tier].need * 100);
    return [
      countBar('bears', 'BEARS', usual, n, BEAR_KINDS.length),
      { ...countBar('basket', 'BASKET', share, share, 100), display: (v: number) => `${v}%` },
    ];
  },
  options: () => [],
};

// ── Ember Watch ────────────────────────────────────────────────────────────

const EW = MG.emberWatch;

export const EMBER_WATCH_POPUP: GamePopup = {
  howToPlay: (s) => {
    const lose = EW.tiers[tierIn(s)].lose + extraLivesOf(s);
    return phrases(
      `Embers rain down on the camp. Click where to throw water: it splashes a moment later and puts out every ember it touches. **${lose ? `Lose more than ${lose} tent` : 'Lose a tent'} and you fail.** One wave each.`,
    );
  },
  rules: (s) =>
    rulesOf(
      EW.tiers[tierIn(s)].split > 0 && line('Big embers split in two.', fromTier(3)),
      EW.tiers[tierIn(s)].fast > 0 && line('Some embers fall fast.', fromTier(4)),
    ),
  controls: [
    tapRow('THROW WATER'),
    { action: 'AIM (KEYS)', inputs: [...ARROWS, OR, ...WASD, OR, ...key('SPACE')] },
  ],
  // Claude's call: How to play on a phone, without a click. It names no way to aim, since
  // the AIM switch's own line (TAP or STICK) says that, as Hailstorm's does.
  phoneHowToPlay: (s) => {
    const lose = EW.tiers[tierIn(s)].lose + extraLivesOf(s);
    return phrases(
      `Embers rain down on the camp. Throw water where you aim: it splashes a moment later and puts out every ember it touches. **${lose ? `Lose more than ${lose} tent` : 'Lose a tent'} and you fail.** One wave each.`,
    );
  },
  // Phone mode: AIM: TAP · STICK (63-phone-patch.md, section 11).
  phoneControls: AIM_ROWS,
  phoneSwitch: AIM_SWITCH,
  chips: () => ['ONE AT A TIME'],
  ifFail: [{ who: 'each', label: 'Tents burned:', value: 'fails' }],
  bars: (s) => {
    const n = EW.tiers[tierIn(s)].embers;
    return [
      countBar(
        'embers',
        'EMBERS',
        n,
        n,
        mostOver((t) => EW.tiers[t].embers),
      ),
      // Dec 6 (50, section 4): the splash, and what BIGGER SPLASH adds.
      countBar(
        'splash',
        'SPLASH SIZE',
        EW.splashR,
        splashRadius(prepNumber(s, P_('splash'))),
        EW.splashMax,
      ),
    ];
  },
  // BIGGER SPLASH (Wyatt, Dec 6): 1 Grass, Oil or Flint, each +3 radius, up to 16.
  options: () => [
    opt(
      'splash',
      'red',
      res('grass', 'oil', 'flint'),
      'BIGGER SPLASH',
      'SPLASH',
      'Spend 1 Grass, Oil or Flint for a bigger splash.',
      { param: P_('splash'), step: EW.splashPerItem },
      {
        title: 'BIGGER SPLASH',
        max: Math.ceil((EW.splashMax - EW.splashR) / EW.splashPerItem),
      },
    ),
  ],
};

// ── Hailstorm ──────────────────────────────────────────────────────────────

const HS = MG.hailstorm;

export const HAILSTORM_POPUP: GamePopup = {
  howToPlay: (s) =>
    phrases(
      `Hail drifts across the clearing. Aim and throw snowballs: big hail breaks into smaller hail, and the smallest melts. **Hail that hits you costs a heart.** Clear the hail or last ${seconds(stormSec(tierIn(s), playersOf(s))).toLowerCase()}. One hiker at a time.`,
    ),
  rules: () => rulesOf(line('Hail drifting off one edge comes back on the other.')),
  controls: [
    { action: 'AIM', inputs: [mouse('Point'), OR, ...key('←', '→')] },
    tapRow('THROW', 'SPACE'),
  ],
  // Phone mode (60, section 8.7): a tap aims and throws at once; or AIM:
  // STICK, the stick and THROW (63-phone-patch.md, section 11).
  phoneControls: AIM_ROWS,
  phoneSwitch: AIM_SWITCH,
  chips: (s) => {
    const hearts = HS.tiers[tierIn(s)].hearts + extraLivesOf(s);
    return ['ONE AT A TIME', `${hearts} HEART${hearts === 1 ? '' : 'S'}`];
  },
  ifFail: [{ who: 'each', label: 'Out of hearts:', value: 'fails' }],
  bars: (s) => {
    const players = playersOf(s);
    const n = stonesFor(tierIn(s), players);
    return [
      countBar(
        'stones',
        'BIG HAIL',
        n,
        n,
        mostOver((t) => stonesFor(t, players)),
      ),
    ];
  },
  options: () => [],
};

// ── Corral ─────────────────────────────────────────────────────────────────

const CR = MG.corral;

export const CORRAL_POPUP: GamePopup = {
  howToPlay: (s) =>
    phrases(
      `Walk the fence, step off it to lay rope, and meet the fence again to rope off a piece of meadow. **If the elk touches your rope, it snaps and you’re out.** The party shares the meadow: rope off ${Math.round(CR.tiers[tierIn(s)].need * 100)}% of it.`,
    ),
  rules: (s) =>
    rulesOf(
      CR.tiers[tierIn(s)].foxes > 0 &&
        line('A fox runs the fence. It catches you on the fence.', fromTier(3)),
    ),
  controls: [{ action: 'WALK', inputs: [...ARROWS, OR, ...WASD] }],
  // Phone mode (60, section 8). MOVE: STICK · SWIPE (64-touch-reworks.md, sections 3 and 7;
  // 64-game-text.md): the switch's row for each pick, then its rows. STICK keeps today's.
  phoneControls: [
    { action: 'MOVE', inputs: [{ stick: 'LEFT' }], when: 'stick' },
    { action: 'WALK', inputs: [{ stick: 'LEFT' }], when: 'stick' },
    { action: 'MOVE', inputs: [{ swipe: 'that way' }], when: 'swipe' },
    { action: 'WALK', inputs: [{ swipe: 'that way' }], when: 'swipe' },
    { action: 'STOP', inputs: [{ gesture: 'Tap' }], when: 'swipe' },
  ],
  phoneSwitch: CORRAL_SWITCH,
  chips: () => ['ONE AT A TIME', 'SHARED MEADOW'],
  ifFail: [{ who: 'each', label: 'Rope snapped:', value: 'fails' }],
  bars: (s) => {
    const n = Math.round(CR.tiers[tierIn(s)].need * 100);
    return [countBar('need', 'TO ROPE OFF %', n, n, 80)];
  },
  options: () => [],
};

// ── Logjam ─────────────────────────────────────────────────────────────────

const LJ = MG.logjam;

export const LOGJAM_POPUP: GamePopup = {
  howToPlay: (s) =>
    phrases(
      `Logs jam the river. Each slides only along its length. **Slide them out of the way and free the canoe through the gap on the right** before ${seconds(LJ.tiers[tierIn(s)].sec).toLowerCase()} run out. A new jam for each hiker.`,
    ),
  rules: () =>
    rulesOf(
      line('Higher tiers take more moves to free.'),
      line('Out of time? The quickest way out plays, so you can see how it goes.'),
    ),
  controls: [
    { action: 'SLIDE A LOG', inputs: [mouse('Drag')] },
    { action: 'PICK, THEN SLIDE', inputs: [...key('TAB'), OR, ...ARROWS] },
  ],
  // Phone mode (60-phone-controls.md, section 8; words from 59-60-game-text.md).
  phoneControls: [{ action: 'SLIDE A LOG', inputs: [{ finger: 'Drag' }] }],
  chips: () => ['ONE AT A TIME'],
  ifFail: [{ who: 'each', label: 'Still jammed:', value: 'fails' }],
  bars: (s) => {
    const sec = LJ.tiers[tierIn(s)].sec;
    return [
      timeBar(
        'sec',
        'TIME',
        sec,
        sec,
        mostOver((t) => LJ.tiers[t].sec),
      ),
    ];
  },
  options: () => [],
};

// ── Hiker Dice (49, section 5) ─────────────────────────────────────────────

const HD = MG.hikerDice;

export const HIKER_DICE_POPUP: GamePopup = {
  howToPlay: (s) => {
    const n = rollsPerRedIn(s);
    return phrases(
      `Roll the die for prizes: Energy, Appetite, Morale, a resource, an item, or ×2 on your next prize. Stop any time to keep what you’ve won. **Roll a red face and you lose it all.** ${n === 1 ? 'Every roll' : `Every ${n} rolls`}, another face turns red. From the third hiker on, a purple face appears: roll it, and everyone loses everything.`,
    );
  },
  rules: () =>
    rulesOf(
      line('Everyone who plays rolls at least once.'),
      line('The faces run from luckiest on the left to least lucky on the right.'),
      line('Winnings are handed out at the end.'),
    ),
  controls: [
    { action: 'ROLL', inputs: [...key('SPACE'), OR, mouse('Click')] },
    { action: 'STOP', inputs: [...key('ENTER')] },
  ],
  // Phone mode (60-phone-controls.md, section 8; words from 59-60-game-text.md).
  phoneControls: [
    { action: 'ROLL', inputs: [{ finger: 'Tap ROLL' }] },
    { action: 'STOP', inputs: [{ finger: 'Tap STOP' }] },
  ],
  chips: () => ['ONE AT A TIME', 'KEEP WHAT YOU WIN'],
  ifFail: KEEP_WINNINGS,
  bars: (s) => {
    const reds = redsIn(s);
    const per = numOr(s, 'rollsPerRed', HD.rollsPerRed);
    return [
      countBar('reds', 'RED FACES TO START', reds, reds, HD.most.reds),
      countBar(
        'rollsPerRed',
        'ROLLS BEFORE ANOTHER RED',
        per,
        rollsPerRedIn(s),
        HD.most.rollsPerRed + HD.prepareRollsPerRed,
      ),
    ];
  },
  // The spec names no cost: SHINY BAIT's (Whackoon). TODO(wyatt): the cost and the card's name.
  options: () => [
    opt(
      'rolls',
      'red',
      category('trinkets'),
      `+${HD.prepareRollsPerRed} ROLL BEFORE A RED`,
      `+${HD.prepareRollsPerRed}`,
      'each red comes a roll later',
      { param: PREP_ROLLS, step: HD.prepareRollsPerRed },
      { title: 'LUCKY CHARM' },
    ),
  ],
};
