/**
 * The pop-up content for the four quick games of Nov 27
 * (docs/design/30-quick-minigames.md): Incoming Bike!, Wrong Turn, Fallen
 * Branch and Snagged Pack. Each game's text, rules, bars and Prepare cards
 * are in its section there.
 */
import { BALANCE } from '../../config/balance';
import { category, FOOD, item, prepNumber } from '../prepare';
import { signsFor } from '../incomingBike/logic';
import { TIER_LABELS, TIERS, type MinigameSettings, type Tier } from '../types';
import {
  bandages,
  countBar,
  FAIL_ENERGY,
  FAIL_PASSING,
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
  plusSecOpt,
  rulesOf,
  seconds,
  tierIn,
  timeBar,
} from './common';
import type { GamePopup } from './types';

const MG = BALANCE.minigames;
const pct = (share: number) => Math.round(share * 100);
const degrees = (v: number) => `±${v}°`;

// ── Incoming Bike! ─────────────────────────────────────────────────────────

const IB = MG.incomingBike;

export const INCOMING_BIKE_POPUP: GamePopup = {
  howToPlay: () =>
    phrases(
      'Bikes are coming! Press the key on each bike before its ring closes to hop out of the way. **A wrong key or a late one costs a heart.**',
    ),
  rules(s) {
    const t = tierIn(s);
    return rulesOf(
      t >= 3 && line('Two bikes can come at once.', fromTier(3)),
      t >= 4 && line('Some bikes need two keys.', fromTier(4)),
      t >= 5 && line('Don’t press a crossed-out key.', 'TIER V'),
    );
  },
  controls: [{ action: 'HOP ASIDE', inputs: key('THE KEY ON THE BIKE') }],
  // A phone (60, section 8.4): the bubble shows a gesture instead of a key.
  phoneHowToPlay: () =>
    phrases(
      'Bikers ride down the trail at you. Before each one’s ring closes, do what its bubble shows: a swipe, a double tap, or a few swipes in a row. Get it wrong and you stumble.',
    ),
  phoneRules(s) {
    const t = tierIn(s);
    return rulesOf(
      t >= 3 && line('Two swipes in a row.', fromTier(3)),
      t >= 4 && line('Three swipes in a row.', fromTier(4)),
      t >= 5 && line('A crossed-out bubble: do nothing.', 'TIER V'),
    );
  },
  phoneControls: [
    {
      action: 'HOP ASIDE',
      inputs: [{ finger: 'Do what the bubble shows: a swipe, a double tap, or swipes in a row' }],
    },
  ],
  chips: (s) => [`${IB.tiers[tierIn(s)].bikes} BIKES EACH`, 'ONE AT A TIME'],
  ifFail: FAIL_ENERGY,
  bars(s) {
    const t = IB.tiers[tierIn(s)];
    const ring = t.ringSec * (1 + IB.foodSlower * prepNumber(s, P_('slower')));
    const keys = signsFor(tierIn(s), 'keys').length;
    return [
      countBar(
        'bikes',
        'BIKES',
        t.bikes,
        t.bikes,
        mostOver((x) => IB.tiers[x].bikes),
      ),
      {
        ...timeBar(
          'ring',
          'RING TIME',
          t.ringSec,
          Math.round(ring * 100) / 100,
          mostOver((x) => IB.tiers[x].ringSec) * (1 + 2 * IB.foodSlower),
        ),
        display: (v: number) => `${v.toFixed(1)} S`,
      },
      countBar('keys', 'KEYS', keys, keys, signsFor(5, 'keys').length),
    ];
  },
  perHiker: (s) => ({
    label: 'HEARTS',
    kind: 'hearts',
    base: numOr(s, 'hearts', IB.hearts),
    param: P_('lives'),
    step: 1,
  }),
  options: () => [
    opt(
      'slower',
      'red',
      FOOD,
      'SLOWER RINGS',
      'SLOW',
      `rings close ${pct(IB.foodSlower)}% slower`,
      { param: P_('slower'), step: 1 },
      { max: 2 },
    ),
    bandages('HEART', '♥\uFE0E'),
    opt(
      'bell',
      'green',
      category('trinkets'),
      'BIKE BELL',
      'BELL',
      'each hiker’s first mistake is free',
      { param: P_('bell'), step: 1 },
      { title: 'BIKE BELL' },
    ),
    opt(
      'binoculars',
      'blue',
      item('binoculars'),
      'BINOCULARS',
      'LOOK',
      'see each key sooner',
      { param: P_('warn'), step: IB.binocularsSec },
      { title: 'BINOCULARS' },
    ),
  ],
};

// ── Wrong Turn ─────────────────────────────────────────────────────────────

const WT = MG.wrongTurn;
/** The party's clock: the tier's (or the setting's) for each bearing. */
const wrongTurnClock = (s: MinigameSettings) =>
  numOr(s, 'clock', WT.tiers[tierIn(s)].clockSec) * Math.max(WT.minBearings, hikerCount(s));

export const WRONG_TURN_POPUP: GamePopup = {
  howToPlay: () =>
    phrases(
      'Find the trail again. Turn the needle with A and D (or tap a side), and hold it in the notch until it locks. **Each hiker locks one bearing before time runs out.**',
    ),
  rules(s) {
    const t = WT.tiers[tierIn(s)];
    const map = prepNumber(s, P_('map')) > 0;
    return rulesOf(
      !map && t.wobbleDeg > 0 && line('The needle wobbles.', fromTier(3)),
      !map && t.hideSec !== null && line('The notch hides after a moment.', fromTier(4)),
    );
  },
  controls: [{ action: 'TURN', inputs: [...key('A', 'D'), OR, ...key('←', '→')] }],
  // Claude's call: How to play in a phone's words (the game text has only the row and hint).
  phoneHowToPlay: () =>
    phrases(
      'Find the trail again. Turn the needle with ◀\uFE0E TURN and TURN ▶\uFE0E, and hold it in the notch until it locks. **Each hiker locks one bearing before time runs out.**',
    ),
  phoneControls: [
    { action: 'TURN', inputs: [{ button: '◀\uFE0E TURN' }, 'or', { button: 'TURN ▶\uFE0E' }] },
  ],
  chips: (s) => [seconds(wrongTurnClock(s)), 'WHOLE PARTY'],
  ifFail: FAIL_PASSING,
  bars(s) {
    const t = WT.tiers[tierIn(s)];
    const map = prepNumber(s, P_('map')) > 0;
    const clock = wrongTurnClock(s);
    return [
      {
        ...countBar(
          'notch',
          'NOTCH SIZE',
          t.notchDeg,
          t.notchDeg + WT.cairnDeg * prepNumber(s, P_('cairn')),
          mostOver((x) => WT.tiers[x].notchDeg) + WT.cairnDeg,
        ),
        display: degrees,
      },
      {
        ...countBar(
          'wobble',
          'WOBBLE',
          t.wobbleDeg,
          map ? 0 : t.wobbleDeg,
          mostOver((x) => WT.tiers[x].wobbleDeg),
        ),
        display: degrees,
      },
      timeBar(
        'time',
        'TIME',
        clock,
        clock + prepNumber(s, P_('extraSec')),
        mostOver((x) => WT.tiers[x].clockSec) * Math.max(WT.minBearings, hikerCount(s)),
      ),
    ];
  },
  options: () => [
    plusSecOpt(WT.foodSec),
    opt(
      'cairn',
      'green',
      category('building'),
      'CAIRN',
      'CAIRN',
      `the notch is ${WT.cairnDeg}° wider`,
      { param: P_('cairn'), step: 1 },
      { need: 2, title: 'CAIRN' },
    ),
    opt(
      'charm',
      'green',
      category('trinkets'),
      'LUCKY CHARM',
      'CHARM',
      'bearings lock in half the time',
      { param: P_('charm'), step: 1 },
      { title: 'LUCKY CHARM' },
    ),
    opt(
      'map',
      'blue',
      item('supplyMap'),
      'SUPPLY MAP',
      'MAP',
      'the notch stays, and the needle holds still',
      { param: P_('map'), step: 1 },
      { title: 'SUPPLY MAP' },
    ),
  ],
};

// ── Fallen Branch ──────────────────────────────────────────────────────────

const FB = MG.fallenBranch;
const strokesFor = (cut: number, start: number) => Math.ceil((1 - start) / cut - 1e-9);

/** The clock: the setting, or a start plus a log's time for each hiker (59, section 6). */
const fallenBranchClock = (s: MinigameSettings): number =>
  numOr(s, 'clock', FB.startSec + FB.tiers[tierIn(s)].logSec * hikerCount(s));

// The words are 59-60-game-text.md's (Fallen Branch, 59 section 6); the phone's come with 60.
export const FALLEN_BRANCH_POPUP: GamePopup = {
  howToPlay: () =>
    phrases(
      'Saw through everyone’s logs before the clock runs out. Keep a steady rhythm: **each hiker passes if their log is cut in time.**',
    ),
  rules(s) {
    const t = FB.tiers[tierIn(s)];
    const tiers = [
      t.knots[1] > 0 && line('Knots slow the right tempo.', fromTier(2)),
      t.driftSec > 0 && line('The right tempo drifts.', fromTier(3)),
    ].filter((l) => !!l);
    const saw = [
      line('In the green, each stroke cuts. Too slow or too fast cuts nothing.'),
      line('Way too fast, off the end of the bar, and the saw binds.'),
    ];
    // Only [4] fit: the tier's lines and the saw's come first, then the logs and the
    // clock (How to play says both). Claude's call.
    const room = Math.max(0, MG.prepare.ruleLines - tiers.length - saw.length);
    return rulesOf(
      ...[
        line('Each hiker has their own log. Cut one, and the next rolls in.'),
        line('One clock for the whole party.'),
      ].slice(0, room),
      ...saw,
      ...tiers,
    );
  },
  controls: [{ action: 'SAW', inputs: [...key('A', 'D'), OR, ...key('←', '→')] }],
  phoneControls: [
    {
      action: 'SAW',
      inputs: [
        { gesture: 'Swipe back and forth' },
        'or',
        { finger: '◀\uFE0E SAW and SAW ▶\uFE0E in turn' },
      ],
    },
  ],
  chips: (s) => [seconds(fallenBranchClock(s)), 'WHOLE PARTY'],
  ifFail: FAIL_PASSING,
  bars(s) {
    const t = FB.tiers[tierIn(s)];
    const sharp = t.cut * (1 + FB.sharpen * prepNumber(s, P_('sharpen')));
    // A log's strokes: the knife starts the first log through.
    const start = prepNumber(s, P_('knife')) > 0 ? FB.knifeStart : 0;
    const zone = (x: typeof t) => Math.round((x.zone[1] - x.zone[0]) * 100);
    const [lo, hi] = t.knots;
    return [
      countBar(
        'cut',
        'CUT NEEDED',
        strokesFor(t.cut, 0),
        strokesFor(sharp, start),
        mostOver((x) => strokesFor(FB.tiers[x].cut, 0)),
      ),
      {
        ...countBar(
          'zone',
          'TEMPO ZONE',
          zone(t),
          zone(t),
          mostOver((x) => zone(FB.tiers[x])),
        ),
        display: (v: number) => `${(v / 100).toFixed(2)} S`,
      },
      {
        ...countBar(
          'knots',
          'KNOTS',
          hi,
          hi,
          mostOver((x) => FB.tiers[x].knots[1]),
        ),
        display: () => (lo === hi ? `${hi}` : `${lo}–${hi}`),
      },
    ];
  },
  options: () => [
    plusSecOpt(FB.foodSec),
    opt(
      'sharpen',
      'green',
      category('building'),
      'SHARPEN THE SAW',
      'SHARP',
      `each good stroke cuts ${pct(FB.sharpen)}% more`,
      { param: P_('sharpen'), step: 1 },
      { need: 2, max: 2, title: 'SHARPEN THE SAW' },
    ),
    opt(
      'wax',
      'green',
      category('fire'),
      'WAX THE BLADE',
      'WAX',
      'binding stops the saw half as long',
      { param: P_('wax'), step: 1 },
      { title: 'WAX THE BLADE' },
    ),
    opt(
      'knife',
      'red',
      item('swissArmyKnife'),
      'SWISS ARMY KNIFE',
      'KNIFE',
      `the first log starts ${pct(FB.knifeStart)}% through`,
      { param: P_('knife'), step: 1 },
      { title: 'SWISS ARMY KNIFE' },
    ),
  ],
};

// ── Snagged Pack ───────────────────────────────────────────────────────────

const SNP = MG.snaggedPack;
type SnaggedTier = (typeof SNP.tiers)[Tier];

/** A rule's tag: from the first tier that has it ("TIER II AND UP"), or the one tier ("TIER V"). */
const snagTag = (has: (t: SnaggedTier) => boolean): string | undefined => {
  const at = TIERS.filter((t) => has(SNP.tiers[t]));
  const first = at[0];
  if (first === undefined || first === 1) return undefined;
  return at.length === 1 && first === 5 ? `TIER ${TIER_LABELS[first]}` : fromTier(first);
};

export const SNAGGED_PACK_POPUP: GamePopup = {
  howToPlay: () =>
    phrases(
      'Your pack is snagged! Drag each rope to the socket of the same color. **Ropes can’t cross.** Each hiker untangles their own pack.',
    ),
  // The harder rules (57-minigame-changes.md, section 9), each while the tier has it.
  rules: (s) => {
    const t = SNP.tiers[tierIn(s)];
    return rulesOf(
      t.rings > 0 && line('A ring needs a rope through it, any color.'),
      t.diamonds > 0 &&
        line(
          'A diamond needs its own color’s rope through it.',
          snagTag((x) => x.diamonds > 0),
        ),
      t.max > 0 &&
        line(
          'MAX: that rope can’t be longer than that.',
          snagTag((x) => x.max > 0),
        ),
      t.min > 0 &&
        line(
          'MIN: that rope must be at least that long.',
          snagTag((x) => x.min > 0),
        ),
      t.fill &&
        line(
          'Every cell needs a rope.',
          snagTag((x) => x.fill),
        ),
    );
  },
  controls: [
    { action: 'DRAG', inputs: [mouse('Drag')] },
    { action: 'CLEAR', inputs: [mouse('Click a rope')] },
  ],
  // Phone mode (60-phone-controls.md, section 8; words from 59-60-game-text.md).
  phoneControls: [
    { action: 'DRAG', inputs: [{ finger: 'Drag' }] },
    { action: 'CLEAR', inputs: [{ finger: 'Tap a rope' }] },
  ],
  chips: (s) => [seconds(numOr(s, 'clock', SNP.tiers[tierIn(s)].clockSec)), 'ONE AT A TIME'],
  ifFail: FAIL_ENERGY,
  bars(s) {
    const t = SNP.tiers[tierIn(s)];
    const clock = numOr(s, 'clock', t.clockSec);
    return [
      {
        ...countBar(
          'grid',
          'GRID SIZE',
          t.size,
          t.size,
          mostOver((x) => SNP.tiers[x].size),
        ),
        display: (v: number) => `${v}×${v}`,
      },
      countBar(
        'pairs',
        'PAIRS',
        t.pairs,
        Math.max(2, t.pairs - prepNumber(s, P_('fewer'))),
        mostOver((x) => SNP.tiers[x].pairs),
      ),
      timeBar(
        'time',
        'TIME',
        clock,
        clock + prepNumber(s, P_('extraSec')),
        mostOver((x) => SNP.tiers[x].clockSec) + 2 * SNP.foodSec,
      ),
    ];
  },
  options: () => [
    plusSecOpt(SNP.foodSec),
    opt(
      'sorted',
      'red',
      category('fiber'),
      'SORTED',
      'SORTED',
      'one pair starts joined',
      { param: P_('sorted'), step: 1 },
      { need: 2, max: 2, title: 'SORTED' },
    ),
    opt(
      'hint',
      'blue',
      category('trinkets'),
      'LUCKY CHARM',
      'HINT',
      'tap a socket to see its rope',
      { param: P_('hint'), step: 1 },
      { title: 'LUCKY CHARM' },
    ),
    opt(
      'fewer',
      'red',
      item('sack'),
      'SACK',
      '−1 PAIR',
      'one pair fewer each',
      { param: P_('fewer'), step: 1 },
      { title: 'SACK' },
    ),
  ],
};
