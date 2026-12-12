/**
 * The pop-up content for the December 4 games
 * (docs/design/47-opportunities-and-new-challenges.md and 47-game-text.md):
 * the opportunity games (sections 6.1–6.6) and the new challenges (8.1–8.7).
 * None has Prepare cards yet. TODO(wyatt): Prepare for the new challenges.
 */
import { BALANCE } from '../../config/balance';
import { extraLivesOf } from '../customMods';
import {
  BOUNTIFUL_SWITCH,
  CREEPY_SWITCH,
  countBar,
  hikerCount,
  key,
  line,
  mostOver,
  mouse,
  numOr,
  OR,
  phrases,
  rulesOf,
  seconds,
  tapRow,
  tierIn,
  timeBar,
  fromTier,
  ARROWS,
  LAVA_SWITCH,
  WASD,
} from './common';
import { ropeCount } from '../ropeSwing/logic';
import { TIER_LABELS, TIERS } from '../types';
import { LIGHT_SWITCH } from './puzzle';
import type { GamePopup, IfFail } from './types';

const MG = BALANCE.minigames;

/** An opportunity: nobody fails. */
const KEEP_WINNINGS: readonly IfFail[] = [
  { who: 'each', label: 'Each hiker keeps:', value: 'what they win' },
];

// ── Resource Memory ────────────────────────────────────────────────────────

const RM = MG.resourceMemory;

/** Resource Memory's dark: the setting, or from Tier IV. */
const memoryDark = (s: Parameters<GamePopup['rules']>[0]): boolean =>
  s.dark === 'on' ? true : s.dark === 'off' ? false : RM.tiers[tierIn(s)].dark;

export const RESOURCE_MEMORY_POPUP: GamePopup = {
  howToPlay: (s) => {
    const wrong = numOr(s, 'wrong', RM.tiers[tierIn(s)].wrong) + extraLivesOf(s);
    return phrases(
      `Flip two cards at a time to find matching resources. **Every pair you find is yours.** ${wrong === 1 ? '1 wrong guess is' : `${wrong} wrong guesses are`} allowed; **one more ends your turn.** One hiker at a time, each with a new deal.`,
    );
  },
  rules: (s) => {
    const t = RM.tiers[tierIn(s)];
    return rulesOf(
      t.golden > 0 && line('Golden pairs give 2.', fromTier(3)),
      numOr(s, 'swaps', t.swaps) > 0 &&
        line(
          'After the preview, **the cards swap places.** Follow them!',
          typeof s.swaps === 'number' ? undefined : fromTier(3),
        ),
      memoryDark(s) &&
        line(
          '**It’s dark:** only what’s under your flashlight shows.',
          s.dark === 'on' ? undefined : fromTier(4),
        ),
    );
  },
  controls: [
    { action: 'FLIP', inputs: [mouse('Click')] },
    { action: 'FLASHLIGHT', inputs: [mouse('Point')] },
  ],
  // Phone mode (60-phone-controls.md, sections 8 and 8.1; words from 59-60-game-text.md):
  // in the dark, the flashlight is the switch's FINGER or STICK.
  phoneControls: [
    { action: 'FLIP', inputs: [{ finger: 'Tap' }] },
    { action: 'FLASHLIGHT', inputs: [{ finger: 'Drag' }], when: 'finger', onlyIf: memoryDark },
    { action: 'FLASHLIGHT', inputs: [{ stick: 'RIGHT' }], when: 'stick', onlyIf: memoryDark },
  ],
  phoneSwitch: { ...LIGHT_SWITCH, action: 'FLASHLIGHT' },
  chips: () => ['ONE AT A TIME', 'KEEP WHAT YOU WIN'],
  ifFail: KEEP_WINNINGS,
  bars: (s) => {
    const t = RM.tiers[tierIn(s)];
    return [
      countBar(
        'pairs',
        'PAIRS',
        t.pairs,
        numOr(s, 'pairs', t.pairs),
        mostOver((k) => RM.tiers[k].pairs),
      ),
      countBar(
        'wrong',
        'WRONG GUESSES',
        t.wrong,
        numOr(s, 'wrong', t.wrong) + extraLivesOf(s),
        mostOver((k) => RM.tiers[k].wrong),
      ),
      countBar(
        'swaps',
        'SWAPS',
        t.swaps,
        numOr(s, 'swaps', t.swaps),
        mostOver((k) => RM.tiers[k].swaps),
      ),
    ];
  },
  options: () => [],
};

// ── Snake Slots ────────────────────────────────────────────────────────────

const SS = MG.snakeSlots;

export const SNAKE_SLOTS_POPUP: GamePopup = {
  howToPlay: (s) =>
    phrases(
      `Pull the lever up to ${numOr(s, 'spins', SS.spins)} times. The first spin is free; each one after costs a random resource from your pack, shown before you spin. **Cash out to keep your tray: three snakes steal a prize back.** One hiker at a time.`,
    ),
  rules: () => rulesOf(line('Three 7s win a Tier III item.')),
  controls: [
    { action: 'SPIN', inputs: [mouse('Click'), OR, ...key('SPACE')] },
    { action: 'CASH OUT', inputs: [mouse('Click'), OR, ...key('C')] },
  ],
  // Phone mode (60-phone-controls.md, section 8; words from 59-60-game-text.md).
  phoneControls: [{ action: 'SPIN, CASH OUT', inputs: [{ finger: 'Tap them' }] }],
  chips: () => ['ONE AT A TIME', 'KEEP WHAT YOU WIN'],
  ifFail: KEEP_WINNINGS,
  bars: (s) => {
    const spins = numOr(s, 'spins', SS.spins);
    return [countBar('spins', 'SPINS', spins, spins, SS.spins)];
  },
  options: () => [],
};

// ── Rocco's Shell Game (48, section 6.10: Raccoon Shuffle, giving) ─────────

const RSG = MG.raccoonShuffle;
const RSG_PRIZES = MG.roccoShellGame.prizes;

export const ROCCO_SHELL_GAME_POPUP: GamePopup = {
  howToPlay: () =>
    phrases(
      `Raccoons hide in most of the bins, each holding up a prize: ${RSG_PRIZES.big} big, ${RSG_PRIZES.medium} medium, the rest small. Follow the one you want through the shuffle, then pick its bin. **Pick a raccoon and you win its prize; an empty bin wins nothing.** One hiker at a time, each with their own shuffle.`,
    ),
  rules(s) {
    const t = RSG.tiers[tierIn(s)];
    return rulesOf(
      MG.prizes.statChance[tierIn(s)] > 0 &&
        line('Some prizes are Energy, Appetite or Morale.', fromTier(2)),
      t.fake > 0 &&
        line('Some swaps are fake-outs: two bins start to cross, then go back.', fromTier(2)),
      t.double > 0 && line('Two pairs of bins can swap at once.', fromTier(2)),
      t.takeAway > 0 &&
        line(
          `At the end Rocco takes ${t.takeAway === 1 ? 'a prize' : `${t.takeAway} prizes`} away. Keep an eye on more than one.`,
          fromTier(3),
        ),
      s.night === 'on' && line('It’s dark: only the circle around your pointer is lit.'),
    );
  },
  controls: [{ action: 'PICK', inputs: [mouse('Click a bin'), OR, ...key('←', '→', 'SPACE')] }],
  // Phone mode (60-phone-controls.md, section 8; words from 59-60-game-text.md).
  phoneControls: [{ action: 'PICK', inputs: [{ finger: 'Tap a bin' }] }],
  chips: (s) => ['ONE AT A TIME', 'KEEP WHAT YOU WIN', ...(s.night === 'on' ? ['NIGHT'] : [])],
  ifFail: KEEP_WINNINGS,
  bars: (s) => {
    const t = RSG.tiers[tierIn(s)];
    return [
      countBar(
        'bins',
        'BINS',
        t.bins,
        t.bins,
        mostOver((x) => RSG.tiers[x].bins),
      ),
      countBar(
        'swaps',
        'SWAPS',
        t.swaps,
        t.swaps,
        mostOver((x) => RSG.tiers[x].swaps),
      ),
    ];
  },
  options: () => [],
};

// ── Pinecone Plinko ────────────────────────────────────────────────────────

const PPK = MG.pineconePlinko;

export const PINECONE_PLINKO_POPUP: GamePopup = {
  howToPlay: (s) => {
    const drops = numOr(s, 'drops', PPK.drops[tierIn(s)]);
    return phrases(
      `Slide your pinecone along the top and drop it. It bounces down the knots into a slot, and you win the prize that slot shows. **The prizes move for each hiker, and the best ones are never in the middle.** ${drops === 1 ? 'One drop' : `${drops} drops`} each, one hiker at a time.`,
    );
  },
  rules: (s) =>
    rulesOf(
      tierIn(s) >= 3 && line('An item slot can hold a Tier III item.', fromTier(3)),
      tierIn(s) >= PPK.bumperFrom &&
        line('A bumper slides along the middle and knocks cones outward.', fromTier(4)),
    ),
  controls: [
    { action: 'AIM', inputs: [mouse('Move'), OR, ...key('←', '→')] },
    { action: 'DROP', inputs: [mouse('Click'), OR, ...key('SPACE')] },
  ],
  // Phone mode (60-phone-controls.md, sections 8 and 8.7; words from 59-60-game-text.md).
  phoneControls: [{ action: 'DROP', inputs: [{ finger: 'Tap where' }] }],
  chips: () => ['ONE AT A TIME', 'KEEP WHAT YOU WIN'],
  ifFail: KEEP_WINNINGS,
  bars: (s) => {
    const drops = numOr(s, 'drops', PPK.drops[tierIn(s)]);
    return [
      countBar(
        'drops',
        'DROPS',
        drops,
        drops,
        mostOver((t) => PPK.drops[t]),
      ),
    ];
  },
  options: () => [],
};

// ── Gone Fishin’ ──────────────────────────────────────────────────────────────

const CTB = MG.goneFishin;

export const GONE_FISHIN_POPUP: GamePopup = {
  howToPlay: (s) =>
    phrases(
      `Slide the hook along the top and drop it. **The first thing it touches is hooked:** a resource floating by, or a chest on the bottom with an item in it. Then hold and let go to keep the line in the green while you reel it in. ${numOr(s, 'casts', CTB.tiers[tierIn(s)].casts)} casts each.`,
    ),
  rules: () =>
    rulesOf(
      line('The tension bar waits a moment before it moves.'),
      line('Hold too long and the line snaps; let go too long and it slips off.'),
    ),
  controls: [
    { action: 'SLIDE THE HOOK', inputs: [mouse('Point'), OR, ...key('←', '→')] },
    { action: 'DROP, REEL', inputs: [mouse('Hold'), OR, ...key('SPACE')] },
    { action: 'EASE OFF', inputs: [mouse('Let go')] },
  ],
  // Phone mode (60-phone-controls.md, sections 8 and 8.9; words from 59-60-game-text.md).
  phoneControls: [
    { action: 'SLIDE THE HOOK', inputs: [{ finger: 'Drag' }] },
    { action: 'DROP, REEL', inputs: [{ finger: 'Hold' }] },
    { action: 'EASE OFF', inputs: [{ finger: 'Let go' }] },
  ],
  chips: () => ['ONE AT A TIME', 'KEEP WHAT YOU WIN'],
  ifFail: KEEP_WINNINGS,
  bars: (s) => {
    const casts = numOr(s, 'casts', CTB.tiers[tierIn(s)].casts);
    return [
      countBar(
        'casts',
        'CASTS',
        casts,
        casts,
        mostOver((t) => CTB.tiers[t].casts),
      ),
    ];
  },
  options: () => [],
};

// ── Citro Tub (48, section 6.12) ───────────────────────────────────────────

const CTT = MG.citroTub;

export const CITRO_TUB_POPUP: GamePopup = {
  howToPlay: () =>
    phrases(
      `Pick a bottle out of the ice tub. **Its label says what you get:** 0 to 3 Energy, or some Morale or Appetite. One pick each. Another pick costs ${CTT.extraCost} caps from the party, ${CTT.extraMax} at most for the whole party.`,
    ),
  rules: () => rulesOf(line('Each hiker gets a full tub. It’s all luck.')),
  controls: [
    { action: 'PICK A BOTTLE', inputs: [mouse('Click'), OR, ...key('SPACE')] },
    { action: 'LOOK ALONG', inputs: [...key('←', '→')] },
    { action: 'ANOTHER PICK', inputs: [mouse('Click'), OR, ...key('B')] },
    { action: 'DONE', inputs: [mouse('Click'), OR, ...key('ENTER')] },
  ],
  // Phone mode (60-phone-controls.md, section 8; words from 59-60-game-text.md).
  phoneControls: [
    { action: 'PICK A BOTTLE', inputs: [{ finger: 'Tap it' }] },
    { action: 'ANOTHER PICK, DONE', inputs: [{ finger: 'Tap them' }] },
  ],
  chips: () => ['ONE AT A TIME', 'KEEP WHAT YOU WIN'],
  ifFail: KEEP_WINNINGS,
  bars: () => [countBar('extra', 'EXTRA PICKS', CTT.extraMax, CTT.extraMax, CTT.extraMax)],
  options: () => [],
};

// ── Rock Skipping ──────────────────────────────────────────────────────────

const RK = MG.rockSkipping;

export const ROCK_SKIPPING_POPUP: GamePopup = {
  howToPlay: (s) =>
    phrases(
      `Each hiker throws one stone. Press the key in each ring before it closes to keep it skipping. **The wrong key or a late one and it sinks.** The party needs ${numOr(s, 'perHiker', RK.tiers[tierIn(s)].perHiker) * hikerCount(s)} skips in all.`,
    ),
  rules: (s) =>
    rulesOf(
      RK.tiers[tierIn(s)].letters && line('A, S, D and F join the arrows.', fromTier(3)),
      line('Each ring is a little quicker than the last.'),
    ),
  controls: [{ action: 'SKIP', inputs: ARROWS }],
  // A phone (60, section 8.5): “key” becomes “arrow” and “press” becomes “swipe”;
  // the letters never come (a swipe has four ways).
  phoneHowToPlay: (s) =>
    phrases(
      `Each hiker throws one stone. Swipe the arrow’s way in each ring before it closes. **The wrong arrow or a late one and it sinks.** The party needs ${numOr(s, 'perHiker', RK.tiers[tierIn(s)].perHiker) * hikerCount(s)} skips in all.`,
    ),
  phoneRules: () => rulesOf(line('Each ring is a little quicker than the last.')),
  phoneControls: [{ action: 'SKIP', inputs: [{ swipe: 'the arrow’s way' }] }],
  chips: (s) => [
    'ONE STONE EACH',
    `${numOr(s, 'perHiker', RK.tiers[tierIn(s)].perHiker) * hikerCount(s)} SKIPS TO WIN`,
  ],
  ifFail: [{ who: 'everyone', label: 'Not enough skips:', value: 'everyone −1 Energy' }],
  bars: (s) => {
    const ring = RK.tiers[tierIn(s)].ringSec;
    return [timeBar('ring', 'RING TIME', ring, ring, RK.tiers[1].ringSec)];
  },
  options: () => [],
};

// ── Coastal Cliff ──────────────────────────────────────────────────────────

const CCL = MG.coastalCliff;

export const COASTAL_CLIFF_POPUP: GamePopup = {
  howToPlay: () =>
    phrases(
      'Run at the cliff’s edge and jump the gap. **Press left and right in turn to build speed:** pressing the same one twice slows you down. **Jump at the edge:** later goes farther, but don’t trip on the rock.',
    ),
  rules: (s) =>
    rulesOf(
      CCL.tiers[tierIn(s)].wind > 0 &&
        line('The flag shows the wind. It pushes your jump.', fromTier(3)),
      CCL.tiers[tierIn(s)].tide > 0 &&
        line('The tide slides the goal zone back and forth.', fromTier(5)),
    ),
  controls: [
    { action: 'RUN', inputs: [...key('A', 'D'), OR, ...key('←', '→')] },
    {
      action: 'JUMP',
      inputs: [...key('W'), OR, ...key('SPACE'), OR, ...key('↑'), OR, mouse('Click')],
    },
  ],
  phoneControls: [
    { action: 'RUN', inputs: [{ finger: '◀\uFE0E RUN and RUN ▶\uFE0E in turn' }] },
    { action: 'JUMP', inputs: [{ button: 'JUMP' }] },
  ],
  chips: () => ['ONE AT A TIME', 'PASSING'],
  ifFail: [
    { who: 'each', label: 'Short, or tripped:', value: 'go back' },
    { who: 'each', label: 'Over the edge:', value: 'a Fall' },
  ],
  bars: (s) => {
    const zone = numOr(s, 'zone', CCL.tiers[tierIn(s)].zone);
    return [
      countBar(
        'zone',
        'GOAL ZONE',
        zone,
        zone,
        mostOver((t) => CCL.tiers[t].zone),
      ),
    ];
  },
  options: () => [],
};

// ── Rope Swing ─────────────────────────────────────────────────────────────

const RWS = MG.ropeSwing;

export const ROPE_SWING_POPUP: GamePopup = {
  howToPlay: () =>
    phrases(
      'Swing across the gorge, rope to rope. **Hold Space to power up a jump:** the bar climbs and falls, so let go when it’s high and the rope is swinging forward. Miss a rope and you fall in the river.',
    ),
  rules: (s) => {
    const t = RWS.tiers[tierIn(s)];
    // 57-minigame-changes.md, section 3.3 (56-game-text.md, Part E): grab anywhere, red tops.
    const red = TIERS.find((k) => RWS.tiers[k].red > 0);
    const noRed = red === 3 ? 'TIERS I AND II' : red === 2 ? 'TIER I' : undefined;
    return rulesOf(
      t.red > 0
        ? line('**Don’t grab the red:** you’ll slip and fall.', fromTier(red ?? 3))
        : line('Grab a rope anywhere and you slide down to the knot.', noRed),
      t.arc === 'all' && line('Dots show where you’ll fly if you jump now.', 'TIER I'),
      t.arc === 'first' && line('Dots show your first jump only.', 'TIER II'),
      t.wind > 0 && line('Wind gusts push you. Watch the leaves.', fromTier(3)),
      t.frayed > 0 && line('Frayed ropes (dashed) snap soon after you grab them.', fromTier(4)),
    );
  },
  // 52-game-text.md: "POWER UP: hold SPACE, a click, or the button · JUMP: let go".
  controls: [
    { action: 'POWER UP', inputs: [...key('SPACE'), OR, mouse('Hold a click')] },
    { action: 'JUMP', inputs: [mouse('Let go')] },
  ],
  // Phone mode (60-phone-controls.md, section 8; words from 59-60-game-text.md).
  phoneControls: [
    { action: 'POWER UP', inputs: [{ gesture: 'Hold' }] },
    { action: 'JUMP', inputs: [{ gesture: 'Let go' }] },
  ],
  chips: () => ['ONE AT A TIME', 'PASSING'],
  ifFail: [{ who: 'each', label: 'Each hiker who falls:', value: 'go back, a Fall' }],
  bars: (s) => {
    const ropes = numOr(s, 'ropes', ropeCount(tierIn(s)));
    return [countBar('ropes', 'ROPES', ropes, ropes, mostOver(ropeCount))];
  },
  options: () => [],
};

// ── Floor Is Lava ──────────────────────────────────────────────────────────

const FLV = MG.floorIsLava;

export const FLOOR_IS_LAVA_POPUP: GamePopup = {
  howToPlay: () =>
    phrases(
      'Run and jump up the ledges to the crater rim. **The lava rises the whole time: if it catches you, you go back.** One hiker at a time.',
    ),
  rules: (s) => {
    const tier = tierIn(s);
    const t = FLV.tiers[tier];
    const foes = FLV.foes.tiers[tier];
    // 52, section 6: the rule lines stop at 4, so the throw comes first, then
    // every foe in play on one line, then what's newest at this tier (each
    // line says the tier it starts at).
    const them = [
      foes.bats > 0 && 'Bats flap back and forth.',
      foes.emberSec > 0 && 'Embers float up from the lava.',
      foes.crowSec > 0 && 'Crows dive from the rim.',
      foes.health > 1 && 'They take more hits.',
    ].filter((w): w is string => !!w);
    return rulesOf(
      tier >= FLV.throwing.fromTier &&
        line('Throw rocks with E at whatever’s in the way.', fromTier(2)),
      them.length > 0 && line(them.join(' '), fromTier(2)),
      t.hot && line('The hot floor: you’re fast and hard to stop.', 'TIER V'),
      t.bursts && line('The lava bursts up.', fromTier(4)),
      t.rocks && line('Rocks fly up from the lava and knock you back.', fromTier(4)),
      t.moving > 0 && line('Some ledges slide side to side.', fromTier(3)),
      t.spikes > 0 &&
        line(
          'Spiked ledges: the spikes pop in and out. Touch them and you bounce off.',
          fromTier(3),
        ),
      t.crumble > 0 && line('Cracked ledges crumble a moment after you land.', fromTier(2)),
    );
  },
  controls: [
    { action: 'RUN', inputs: [...key('←', '→'), OR, ...key('A', 'D')] },
    { action: 'JUMP', inputs: [...key('SPACE')] },
    // 52-game-text.md: "THROW A ROCK: E (aim with the mouse)".
    { action: 'THROW A ROCK', inputs: [...key('E'), mouse('Aim with the mouse')] },
  ],
  // Phone mode (60, section 8; words from 59-60-game-text.md). MOVE: TOUCH · STICK
  // (64-touch-reworks.md, sections 3 and 9; 64-game-text.md): the switch's row for each
  // pick, then its rows. STICK keeps today's.
  phoneControls: [
    { action: 'MOVE', inputs: [{ finger: 'Hold a side' }], when: 'touch' },
    { action: 'RUN', inputs: [{ finger: 'Hold a side' }], when: 'touch' },
    { action: 'JUMP', inputs: [{ swipe: 'up, or up and to a side' }], when: 'touch' },
    { action: 'THROW', inputs: [{ gesture: 'Tap twice (from Tier II)' }], when: 'touch' },
    { action: 'MOVE', inputs: [{ stick: 'LEFT' }], when: 'stick' },
    { action: 'RUN', inputs: [{ stick: 'LEFT' }], when: 'stick' },
    { action: 'JUMP', inputs: [{ button: 'JUMP' }], when: 'stick' },
    { action: 'THROW A ROCK', inputs: [{ gesture: 'Tap where' }], when: 'stick' },
  ],
  phoneSwitch: LAVA_SWITCH,
  chips: () => ['ONE AT A TIME', 'PASSING'],
  ifFail: [{ who: 'each', label: 'Each hiker caught:', value: 'go back, Burning' }],
  bars: (s) => {
    const lava = FLV.tiers[tierIn(s)].lava;
    return [
      countBar(
        'lava',
        'LAVA SPEED',
        lava,
        lava,
        mostOver((t) => FLV.tiers[t].lava),
      ),
    ];
  },
  options: () => [],
};

// ── Honey Beekout ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

const BKO = MG.beekout;

export const BEEKOUT_POPUP: GamePopup = {
  howToPlay: (s) =>
    phrases(
      `Bounce the bee off the honey dipper to break the comb, and catch the honey jars before time runs out. **Each bee you drop costs ${BKO.energyPerDrop} Energy and a chance (${BKO.chances + extraLivesOf(s)} each).** Then the next hiker takes the dipper. The party shares one board.`,
    ),
  rules: (s) => {
    const tier = tierIn(s);
    const t = BKO.tiers[tier];
    const spare = tier > BKO.regrowUpTo ? (BKO.leeway[tier] ?? 0) : 0;
    return rulesOf(
      line(`The clock: ${BKO.clockSec} s. Each jar caught adds ${BKO.jarSec} s.`),
      t.swaps > 0 && line('A swap brick (arrows) passes the dipper on.'),
      tier <= BKO.regrowUpTo &&
        line('A missed jar turns another brick to honey.', 'TIERS I AND II'),
      tier > BKO.regrowUpTo &&
        line(
          `Missed jars don’t grow back. ${spare > 0 ? `Spare honey bricks: ${spare}.` : 'No spare honey.'}`,
          fromTier(3),
        ),
      t.bees > 0 && line('Bee bricks let out a slower bee. It flies off later.', fromTier(2)),
      t.two + t.three > 0 && line(`Darker bricks take more hits (up to ${t.three > 0 ? 3 : 2}).`),
    );
  },
  controls: [
    { action: 'MOVE', inputs: [mouse('Move'), OR, ...key('←', '→')] },
    tapRow('LAUNCH', 'SPACE'),
  ],
  phoneControls: [
    { action: 'MOVE', inputs: [{ gesture: 'Drag' }] },
    { action: 'LAUNCH', inputs: [{ button: 'LAUNCH' }, 'or', { gesture: 'tap' }] },
  ],
  chips: (s) => [
    'ONE BOARD',
    `${BKO.chances + extraLivesOf(s)} CHANCES EACH`,
    seconds(BKO.clockSec),
  ],
  ifFail: [
    { who: 'each', label: 'Each bee dropped:', value: `−${BKO.energyPerDrop} Energy` },
    { who: 'each', label: 'Each hiker who fails:', value: 'Allergies' },
  ],
  bars: (s) => {
    const honey = BKO.tiers[tierIn(s)].honey;
    return [
      countBar(
        'honey',
        'HONEY JARS',
        honey,
        honey,
        mostOver((t) => BKO.tiers[t].honey),
      ),
    ];
  },
  options: () => [],
};

// ── Line-Off ───────────────────────────────────────────────────────────────

const LOF = MG.lineOff;

export const LINE_OFF_POPUP: GamePopup = {
  howToPlay: (s) =>
    phrases(
      `Steer the party’s line to the food to grow longer than the ant line. Crashing into a wall or a line slows you and costs length. **Be longer than the ants when the ${seconds(numOr(s, 'clock', LOF.clockSec)).toLowerCase()} run out.**`,
    ),
  rules: (s) => {
    const t = LOF.tiers[tierIn(s)];
    return rulesOf(
      line('A sugar cube gives whoever eats it a burst of speed.'),
      t.blunder > 0 && line('The ants bump into your line sometimes. It costs them, not you.'),
      t.obstacles > 0 && line('Rocks and sticks are in the way.', fromTier(3)),
      t.brain !== 'greedy' && line('The ants go for your head when you get close.', fromTier(3)),
      t.brain === 'encircle' && line('The ants try to box you in.', 'TIER V'),
    );
  },
  controls: [{ action: 'STEER', inputs: [...ARROWS, OR, ...WASD, OR, mouse('Click')] }],
  // Phone mode (60, section 8; words from 59-60-game-text.md).
  phoneControls: [{ action: 'STEER', inputs: [{ gesture: 'Swipe' }] }],
  chips: (s) => ['WHOLE PARTY', seconds(numOr(s, 'clock', LOF.clockSec))],
  ifFail: [{ who: 'everyone', label: 'The ants win:', value: 'everyone loses Food' }],
  bars: (s) => {
    const clockSec = numOr(s, 'clock', LOF.clockSec);
    return [timeBar('clock', 'CLOCK', clockSec, clockSec, LOF.clockSec)];
  },
  options: () => [],
};

// ── Bountiful Ranger Station (was Abandoned) ──────────────────────────────────────────────────────────────────────────────

const ABS = MG.abandonedStation;

export const ABANDONED_STATION_POPUP: GamePopup = {
  howToPlay: (s) =>
    phrases(
      `Search the dark station with your headlamp. Walk next to furniture and search it. **Walls block your light.** You have ${seconds(numOr(s, 'sec', ABS.tiers[tierIn(s)].sec)).toLowerCase()}; keep whatever you find. One hiker at a time.`,
    ),
  rules: (s) => {
    const t = ABS.tiers[tierIn(s)];
    return rulesOf(
      numOr(s, 'haunted', ABS.hauntedShare * 100) > 0 &&
        line('Some boxes are haunted. They shake in your light. Opening one costs time.'),
      t.footlockers > 0 && line('A footlocker holds a tool, clothes or a blueprint.', fromTier(2)),
      numOr(s, 'rangers', t.rangers) > 0 &&
        line(
          'Rangers patrol with flashlights. Watch for their beams: you see a ranger only in your light. **If one catches you, you’re kicked out,** but you keep what you found.',
        ),
      numOr(s, 'ghosts', t.ghosts) > 0 &&
        line(
          `Ghosts show only in your light. **Keep one lit for ${ABS.ghostSec[tierIn(s)]} s and it takes ${ABS.ghostCost} s off your time.**`,
        ),
    );
  },
  controls: [
    { action: 'WALK', inputs: [mouse('Click'), OR, ...WASD] },
    { action: 'LOOK', inputs: [mouse('Point')] },
    { action: 'SEARCH', inputs: [mouse('Click'), OR, ...key('E')] },
  ],
  // Phone mode (60-phone-controls.md, sections 8 and 8.2; words from 59-60-game-text.md).
  // MOVE: TAP · STICKS (64-touch-reworks.md, sections 3 and 5; 64-game-text.md): the
  // switch's row for each pick, then its rows. STICKS keeps today's.
  phoneControls: [
    { action: 'MOVE', inputs: [{ finger: 'Tap where to go' }], when: 'tap' },
    { action: 'WALK', inputs: [{ finger: 'Tap where to go' }], when: 'tap' },
    { action: 'SEARCH', inputs: [{ finger: 'Tap it' }], when: 'tap' },
    { action: 'LIGHT', inputs: [{ stick: 'RIGHT' }], when: 'tap' },
    { action: 'MOVE', inputs: [{ stick: 'LEFT' }, { stick: 'RIGHT' }], when: 'sticks' },
    { action: 'WALK', inputs: [{ stick: 'LEFT' }], when: 'sticks' },
    { action: 'LOOK', inputs: [{ stick: 'RIGHT' }], when: 'sticks' },
    {
      action: 'SEARCH',
      inputs: [{ button: 'SEARCH' }, 'or', { finger: 'tap it' }],
      when: 'sticks',
    },
  ],
  phoneSwitch: BOUNTIFUL_SWITCH,
  chips: (s) => ['ONE AT A TIME', seconds(numOr(s, 'sec', ABS.tiers[tierIn(s)].sec))],
  ifFail: KEEP_WINNINGS,
  bars: (s) => {
    const t = ABS.tiers[tierIn(s)];
    const sec = numOr(s, 'sec', t.sec);
    return [
      timeBar(
        'time',
        'TIME',
        t.sec,
        sec,
        mostOver((k) => ABS.tiers[k].sec),
      ),
      countBar(
        'rangers',
        'RANGERS',
        t.rangers,
        numOr(s, 'rangers', t.rangers),
        mostOver((k) => ABS.tiers[k].rangers),
      ),
      countBar(
        'ghosts',
        'GHOSTS',
        t.ghosts,
        numOr(s, 'ghosts', t.ghosts),
        mostOver((k) => ABS.tiers[k].ghosts),
      ),
    ];
  },
  options: () => [],
};

// ── Abandoned Ranger Station (was Creepy) ───────────────────────────────────────────────────────────────────────────────────

const CRS = MG.creepyStation;

export const CREEPY_STATION_POPUP: GamePopup = {
  // 55-medium-fixes-caps-and-the-shop.md, section 2.3 (55-game-text.md): the line about a
  // bear that sees you hide is gone, and hiding always keeps you safe.
  howToPlay: (s) =>
    phrases(
      `Find ${CRS.tiers[tierIn(s)].keysNeeded} keys hidden in the dark station, then get out the back door. Bears patrol the halls: if one sees you, hide in a locker or barrel. **Hiding in a barrel or locker always keeps you safe.** Running is faster but loud. Keys you find stay found.`,
    ),
  rules: (s) => {
    const tier = tierIn(s);
    const t = CRS.tiers[tier];
    // The areas and the wanderer (55, 2.1): Claude's words.
    const areas =
      t.areas === 2
        ? 'A door leads to the next area.'
        : t.areas > 2
          ? `A door and stairs lead on.${t.wanderers > 0 ? ' **One bear follows you.**' : ''}`
          : null;
    // Its tier: the lowest with this many areas in the table ("and up" when the top tier has as many).
    const same = TIERS.filter((k) => CRS.tiers[k].areas === t.areas);
    const first = same[0] ?? tier;
    const from =
      same.length > 1 && same.at(-1) === TIERS.at(-1)
        ? fromTier(first)
        : `TIER ${TIER_LABELS[first]}`;
    // The footsteps' line (57-minigame-changes.md, section 1.3; 56-game-text.md, Part E).
    // Four lines at most: at Tiers IV–V the resources' line gives way to the areas'.
    return rulesOf(
      line('A caught hiker fails; the next one starts at the door.'),
      line('Listen: a bear’s steps get louder as it comes closer.'),
      t.turnAround && line('Bears turn around now and then.', fromTier(3)),
      areas !== null && line(areas, from),
      line('Walk over resources on the floor to pick them up. **A caught hiker loses them.**'),
    );
  },
  controls: [
    { action: 'WALK', inputs: [mouse('Click'), OR, ...WASD] },
    { action: 'RUN', inputs: [mouse('Double-click'), OR, ...key('SHIFT')] },
    { action: 'SEARCH, HIDE', inputs: [mouse('Click'), OR, ...key('E')] },
  ],
  // Phone mode (60-phone-controls.md, section 8.2; words from 59-60-game-text.md). MOVE:
  // TAP · STICKS (64-touch-reworks.md, sections 3 and 5; 64-game-text.md): the switch's row
  // for each pick, then its rows. STICKS keeps today's.
  phoneControls: [
    { action: 'MOVE', inputs: [{ finger: 'Tap where to go' }], when: 'tap' },
    { action: 'WALK', inputs: [{ finger: 'Tap where to go' }], when: 'tap' },
    { action: 'RUN', inputs: [{ finger: 'Tap twice' }], when: 'tap' },
    { action: 'SEARCH, HIDE', inputs: [{ finger: 'Tap it' }], when: 'tap' },
    { action: 'LIGHT', inputs: [{ stick: 'RIGHT' }], when: 'tap' },
    { action: 'MOVE', inputs: [{ stick: 'LEFT' }, { stick: 'RIGHT' }], when: 'sticks' },
    { action: 'WALK', inputs: [{ stick: 'LEFT' }], when: 'sticks' },
    { action: 'RUN', inputs: [{ finger: 'Left stick all the way' }], when: 'sticks' },
    { action: 'LOOK', inputs: [{ stick: 'RIGHT' }], when: 'sticks' },
    {
      action: 'SEARCH, HIDE',
      inputs: [{ button: 'SEARCH' }, 'or', { finger: 'tap it' }],
      when: 'sticks',
    },
  ],
  phoneSwitch: CREEPY_SWITCH,
  chips: (s) => ['ONE AT A TIME', `${CRS.tiers[tierIn(s)].keysNeeded} KEYS`],
  ifFail: [{ who: 'each', label: 'Each hiker caught:', value: 'Bleeding' }],
  // The whole station's bears and rooms: each area's, times the areas.
  bars: (s) => {
    const t = CRS.tiers[tierIn(s)];
    const bears = t.bears * t.areas;
    const rooms = numOr(s, 'rooms', t.rooms) * t.areas;
    return [
      countBar(
        'bears',
        'BEARS',
        bears,
        bears,
        mostOver((k) => CRS.tiers[k].bears * CRS.tiers[k].areas),
      ),
      countBar(
        'rooms',
        'ROOMS',
        rooms,
        rooms,
        mostOver((k) => CRS.tiers[k].rooms * CRS.tiers[k].areas),
      ),
    ];
  },
  options: () => [],
};
