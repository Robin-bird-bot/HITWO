/**
 * The pop-up content for the December 26 games (docs/design/98-new-games.md;
 * the words are 98-game-text.md's).
 */
import { BALANCE } from '../../config/balance';
import { category } from '../prepare';
import { colorsFor, waterSec } from '../waterFilter/logic';
import type { MinigameSettings } from '../types';
import {
  ARROWS,
  countBar,
  fromTier,
  hikerCount,
  key,
  line,
  mostOver,
  mouse,
  opt,
  OR,
  P_,
  phrases,
  plusSecOpt,
  prep,
  rulesThatFit,
  tierIn,
  timeBar,
  WASD,
} from './common';
import type { Bar, GamePopup } from './types';

const MG = BALANCE.minigames;

/** A puzzle-bank game's TIME bar: the tier's, and what Prepare adds. */
const bankTime = (
  s: MinigameSettings,
  g: { tiers: Readonly<Record<1 | 2 | 3 | 4 | 5, { sec: number }>>; foodSec: number },
): Bar => {
  const { sec } = g.tiers[tierIn(s)];
  return timeBar(
    'time',
    'TIME',
    sec,
    sec + prep(s, P_('extraSec')),
    mostOver((t) => g.tiers[t].sec) + 2 * g.foodSec,
  );
};

/** How many rule lines fit with three rows of Controls under them. */
const FITS = 3;
const ANSWER_PLAYS = line('Out of time? The answer plays, so you can see how it goes.');

// ── Sun Spark (section 2) ──────────────────────────────────────────────────

const SS = MG.sunSpark;

export const SUN_SPARK_POPUP: GamePopup = {
  howToPlay: () =>
    phrases(
      'The matches got wet. **Bounce the sun off the mirrors, through the magnifying glass, onto the tinder** to light the fire before the sun sets. A new board for each hiker.',
    ),
  rules: (s) => {
    const T = SS.tiers[tierIn(s)];
    return rulesThatFit(
      [
        line('Click near a side of a piece to move it one square that way.'),
        line('Click a mirror’s middle to flip it.'),
        line('Only sunlight through the glass is hot enough to light tinder.'),
        T.prism &&
          line('A prism splits the beam in two. Bolted mirrors flip but don’t move.', fromTier(3)),
        T.glassMoves && line('The glass moves too.', fromTier(4)),
        T.clouds > 0 && line('Clouds drift across and block the sun where they pass.', fromTier(5)),
        ANSWER_PLAYS,
      ],
      // Controls says the first two again, and How to play the third.
      [6, 1, 0, 2],
      FITS,
    );
  },
  phoneRules: (s) =>
    SUN_SPARK_POPUP.rules(s).map((r) => ({
      ...r,
      text: r.text.map((p) => ({ ...p, text: p.text.replace(/^Click/, 'Tap') })),
    })),
  controls: [
    {
      action: 'MOVE A PIECE',
      inputs: [mouse('Click near a side'), OR, ...key('TAB'), ...ARROWS],
    },
    { action: 'FLIP A MIRROR', inputs: [mouse('Click its middle'), OR, ...key('SPACE')] },
    { action: 'UNDO', inputs: [...key('U')] },
  ],
  phoneControls: [
    { action: 'MOVE A PIECE', inputs: [{ finger: 'Tap near a side' }] },
    { action: 'FLIP A MIRROR', inputs: [{ finger: 'Tap its middle' }] },
    { action: 'UNDO', inputs: [{ finger: 'Tap UNDO' }] },
  ],
  chips: () => ['ONE AT A TIME'],
  ifFail: [{ who: 'each', label: 'No fire:', value: 'fails' }],
  bars(s) {
    const T = SS.tiers[tierIn(s)];
    return [
      bankTime(s, SS),
      countBar(
        'fires',
        'FIRES TO LIGHT',
        T.fires,
        T.fires,
        mostOver((t) => SS.tiers[t].fires),
      ),
      countBar(
        'mirrors',
        'MIRRORS',
        T.mirrors,
        T.mirrors,
        mostOver((t) => SS.tiers[t].mirrors),
      ),
    ];
  },
  options: () => [
    { ...plusSecOpt(SS.foodSec), title: 'LONGER DAY' },
    opt(
      'hint',
      'blue',
      category('trinkets'),
      'THE FIRST MOVE SHOWS',
      'HINT',
      'on each board, before you start',
      { param: P_('hint'), step: 1 },
      { title: 'A HINT' },
    ),
  ],
};

// ── Tumble Box (section 3) ─────────────────────────────────────────────────

const TB = MG.tumbleBox;

export const TUMBLE_BOX_POPUP: GamePopup = {
  howToPlay: () =>
    phrases(
      'A ranger’s puzzle box. **Tilt it, and everything loose slides until it hits something.** Slide over every acorn, then drop through the hatch. A new box for each hiker.',
    ),
  rules: (s) => {
    const T = TB.tiers[tierIn(s)];
    return rulesThatFit(
      [
        line('The hatch opens once you have every acorn.'),
        tierIn(s) >= 2 && line('Thorns start the box over. The clock keeps going.', fromTier(2)),
        tierIn(s) >= 3 && line('The bear slides too. Bump into it and you’re caught.', fromTier(3)),
        tierIn(s) >= 3 &&
          line('Crates slide and stop things. Crumbling ledges stop something once.', fromTier(3)),
        line(`RESTART is free. UNDO only ${T.undos + prep(s, P_('undos'))} times.`),
        ANSWER_PLAYS,
      ],
      // How to play says the hatch too, and the UNDOS bar how many.
      [5, 0, 4],
      FITS,
    );
  },
  controls: [
    { action: 'TILT', inputs: [...ARROWS, OR, ...WASD] },
    { action: 'UNDO', inputs: [...key('U')] },
    { action: 'RESTART', inputs: [...key('R')] },
  ],
  phoneControls: [
    { action: 'TILT', inputs: [{ finger: 'Swipe' }] },
    { action: 'UNDO', inputs: [{ finger: 'Tap UNDO' }] },
    { action: 'RESTART', inputs: [{ finger: 'Tap RESTART' }] },
  ],
  chips: () => ['ONE AT A TIME'],
  ifFail: [{ who: 'each', label: 'Still in the box:', value: 'fails' }],
  bars(s) {
    const T = TB.tiers[tierIn(s)];
    return [
      bankTime(s, TB),
      countBar(
        'acorns',
        'ACORNS',
        T.acorns,
        T.acorns,
        mostOver((t) => TB.tiers[t].acorns),
      ),
      countBar(
        'undos',
        'UNDOS',
        T.undos,
        T.undos + prep(s, P_('undos')),
        mostOver((t) => TB.tiers[t].undos) + TB.moreUndos,
      ),
    ];
  },
  options: () => [
    { ...plusSecOpt(TB.foodSec), title: 'MORE TIME' },
    opt(
      'undos',
      'blue',
      category('trinkets'),
      `+${TB.moreUndos}`,
      'UNDOS',
      'on each box',
      { param: P_('undos'), step: TB.moreUndos },
      { title: 'TWO MORE UNDOS' },
    ),
  ],
};

// ── Water Filter (section 4) ───────────────────────────────────────────────

const WF = MG.waterFilter;

export const WATER_FILTER_POPUP: GamePopup = {
  howToPlay: () =>
    phrases(
      'Everyone’s water got mixed up at the creek. **Pour until each hiker’s canteen holds only their own water.** A canteen pours its top layer onto the same water, or into an empty canteen.',
    ),
  rules: (s) =>
    rulesThatFit(
      [
        line('Each hiker’s water has to end in their own canteen.'),
        line('Creek water doesn’t count, but it may be in the way.'),
        WF.tiers[tierIn(s)].filter &&
          line(
            'Muddy water hides whose it is. Pour it through the filter cup to see.',
            fromTier(3),
          ),
        line('UNDO as often as you like.'),
      ],
      // Controls has UNDO.
      [3],
      FITS,
    ),
  controls: [
    {
      action: 'POUR',
      inputs: [mouse('Click a canteen, then where it pours'), OR, ...key('1–9'), ...key('1–9')],
    },
    { action: 'PUT IT DOWN', inputs: [...key('ESC')] },
    { action: 'UNDO', inputs: [...key('U')] },
  ],
  phoneControls: [
    { action: 'POUR', inputs: [{ finger: 'Tap a canteen, then where it pours' }] },
    { action: 'UNDO', inputs: [{ finger: 'Tap UNDO' }] },
  ],
  chips: () => ['TOGETHER'],
  ifFail: [{ who: 'each', label: 'Canteen not sorted:', value: 'fails' }],
  bars(s) {
    const T = WF.tiers[tierIn(s)];
    const colors = colorsFor(tierIn(s), hikerCount(s), typeof s.colors === 'number' ? s.colors : 0);
    const sec = waterSec(tierIn(s), colors);
    return [
      timeBar(
        'time',
        'TIME',
        sec,
        sec + prep(s, P_('extraSec')),
        mostOver((t) => waterSec(t, colorsFor(t, 4))) + 2 * WF.foodSec,
      ),
      countBar(
        'spares',
        'SPARE CANTEENS',
        T.spares,
        T.spares + prep(s, P_('spares')),
        mostOver((t) => WF.tiers[t].spares) + 1,
      ),
      ...(T.muddy
        ? [
            countBar(
              'muddy',
              'MUDDY LAYERS',
              T.muddy,
              T.muddy,
              mostOver((t) => WF.tiers[t].muddy),
            ),
          ]
        : []),
    ];
  },
  options: () => [
    { ...plusSecOpt(WF.foodSec), title: 'MORE TIME' },
    opt(
      'spares',
      'red',
      category('building'),
      '+1',
      'SPARE',
      'one more empty canteen',
      { param: P_('spares'), step: 1 },
      { title: 'A SPARE CANTEEN' },
    ),
  ],
};

// ── Clear the Trail (section 5) ────────────────────────────────────────────

const CT = MG.clearTrail;

export const CLEAR_TRAIL_POPUP: GamePopup = {
  howToPlay: () =>
    phrases(
      'A rockslide buried the trail. **Push the boulders into the holes and the log across the creek, then walk out.** You can only push, never pull. A new trail for each hiker.',
    ),
  rules: (s) =>
    rulesThatFit(
      [
        hasBig(s) && line('The big boulder takes two, pushing the same way together.', fromTier(3)),
        // (Online there's no UNDO, and their own line says so.)
        !manyIn(s) && line('A boulder in a corner is stuck. UNDO or RESTART.'),
        tierIn(s) >= 2 &&
          line('A log pushed straight across the creek makes a bridge.', fromTier(2)),
        !CT.tiers[tierIn(s)].sideways && line('Logs only slide along their length.', fromTier(4)),
        line('The way out opens when everything’s in place.'),
        ANSWER_PLAYS,
      ],
      // How to play says to walk out, and Controls has UNDO and RESTART.
      [5, 4, 1],
      FITS,
    ),
  controls: [
    { action: 'WALK AND PUSH', inputs: [...ARROWS, OR, ...WASD] },
    { action: 'UNDO', inputs: [...key('U')] },
    { action: 'RESTART', inputs: [...key('R')] },
  ],
  phoneControls: [
    { action: 'WALK AND PUSH', inputs: [{ stick: 'LEFT' }, 'or', { finger: 'Swipe' }] },
    { action: 'UNDO', inputs: [{ finger: 'Tap UNDO' }] },
    { action: 'RESTART', inputs: [{ finger: 'Tap RESTART' }] },
  ],
  chips: () => ['ONE AT A TIME'],
  ifFail: [{ who: 'each', label: 'Trail still blocked:', value: 'fails' }],
  bars(s) {
    const T = CT.tiers[tierIn(s)];
    return [
      bankTime(s, CT),
      countBar(
        'boulders',
        'BOULDERS',
        T.boulders,
        T.boulders,
        mostOver((t) => CT.tiers[t].boulders),
      ),
      ...(T.logs
        ? [
            countBar(
              'logs',
              'LOGS',
              T.logs,
              T.logs,
              mostOver((t) => CT.tiers[t].logs),
            ),
          ]
        : []),
    ];
  },
  options: () => [
    { ...plusSecOpt(CT.foodSec), title: 'MORE TIME' },
    opt(
      'hint',
      'green',
      category('trinkets'),
      'HINT',
      '',
      'the first push shows',
      { param: P_('hint'), step: 1 },
      { title: 'A HINT' },
    ),
  ],
};

/** Several players on the one trail (online), and from Tier III the boulder that takes two. */
function manyIn(s: MinigameSettings): boolean {
  return Number(s.players ?? 1) > 1;
}
function hasBig(s: MinigameSettings): boolean {
  return manyIn(s) && tierIn(s) >= CT.bigFrom;
}
