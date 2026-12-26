/**
 * The pop-up content for the December 26 games (docs/design/98-new-games.md;
 * the words are 98-game-text.md's).
 */
import { BALANCE } from '../../config/balance';
import { category } from '../prepare';
import type { MinigameSettings } from '../types';
import {
  ARROWS,
  countBar,
  fromTier,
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
      // Controls says the first two again.
      [6, 1, 0],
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
