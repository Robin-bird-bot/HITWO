/**
 * The co-op games' pop-ups (89-co-op-games.md, sections 1 and 2). Each starts
 * its chips with TOGETHER; an online hike adds who's playing (`withPlayers`).
 *
 * The specs give no How to play for them, so these are Claude's, from each
 * game's section. TODO(wyatt): check the words.
 */
import { BALANCE } from '../../config/balance';
import { usualSec } from '../coopGames/buildTent/maze';
import { sortSec } from '../coopGames/sortResource/logic';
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
  OR,
  phrases,
  plusSecOpt,
  prep,
  rulesOf,
  tierIn,
  timeBar,
  WASD,
} from './common';
import type { GamePopup } from './types';

const CG = BALANCE.coopGames;

/** How many play it: one hiker each, 2 to 4. */
const players = (s: MinigameSettings): number => Math.max(2, Math.min(4, hikerCount(s)));
const TOGETHER = 'TOGETHER';

// ── Sort Resource (section 3) ──────────────────────────────────────────────

const SR = CG.sortResource;

export const SORT_RESOURCE_POPUP: GamePopup = {
  howToPlay: (s) => {
    const { mistakes } = SR.tiers[tierIn(s)];
    return phrases(
      `Everything on the table goes in one player’s bin. You each have your own bins and your own field notes, and the notes about your bins are on someone else’s page, so tell each other what yours say. ${
        mistakes
          ? `**${mistakes} wrong bins and it’s over.**`
          : `**A wrong bin costs ${SR.mistakeSec} seconds.**`
      }`,
    );
  },
  rules: (s) => {
    const t = SR.tiers[tierIn(s)];
    return rulesOf(
      t.tools !== 'none' &&
        line('Tap a tool, then an item. Everyone sees what it finds.', fromTier(2)),
      t.useless > 0 && line('Some notes are true, but no help.', fromTier(3)),
      t.radio && line('Halfway, a message on the radio changes one of the notes.', fromTier(5)),
    );
  },
  controls: [
    { action: 'SORT', inputs: [mouse('Drag to a bin')] },
    { action: 'POINT AT IT', inputs: [mouse('Click')] },
  ],
  phoneControls: [
    { action: 'SORT', inputs: [{ finger: 'Drag to a bin' }] },
    { action: 'POINT AT IT', inputs: [{ gesture: 'Tap' }] },
  ],
  chips: () => [TOGETHER],
  ifFail: [{ who: 'everyone', label: 'Not all sorted:', value: 'fails' }],
  bars: (s) => {
    const n = (t: 1 | 2 | 3 | 4 | 5) =>
      SR.tiers[t].items + SR.perExtraPlayer.items * (players(s) - 2);
    const sec = sortSec(tierIn(s), players(s));
    return [
      countBar('items', 'TO SORT', n(tierIn(s)), n(tierIn(s)), mostOver(n)),
      timeBar(
        'sec',
        'TIME',
        sec,
        sec + prep(s, 'prep.extraSec'),
        mostOver((t) => sortSec(t, players(s))),
      ),
    ];
  },
  options: () => [plusSecOpt(SR.foodSec)],
};

// ── Build-a-Tent (section 4) ───────────────────────────────────────────────

const BT = CG.buildTent;

export const BUILD_TENT_POPUP: GamePopup = {
  howToPlay: () =>
    phrases(
      'Camp is in the middle of a hedge maze, and the tent’s pieces are out at its edges. Walk onto a piece to pick it up, one at a time, and walk it back to camp. **Bring back every piece before time runs out.**',
    ),
  rules: (s) => {
    const t = BT.tiers[tierIn(s)];
    return rulesOf(
      t.gates > 0 &&
        line('A gate is open while someone stands on the button of its color.', fromTier(2)),
      t.dark &&
        line(
          'It’s dark. The flashlight in camp shows hedges far off, but never pieces, and whoever holds it can’t carry.',
          fromTier(3),
        ),
      t.raccoon && line('A raccoon makes whoever it meets drop their piece.', fromTier(5)),
    );
  },
  controls: [
    { action: 'WALK', inputs: [...ARROWS, OR, ...WASD] },
    { action: 'DROP OR HAND OVER', inputs: [...key('E'), OR, ...key('SPACE')] },
    {
      action: 'FLASHLIGHT',
      inputs: [mouse('Point')],
      onlyIf: (s) => BT.tiers[tierIn(s)].dark,
    },
  ],
  phoneControls: [
    { action: 'WALK', inputs: [{ stick: 'LEFT' }] },
    { action: 'DROP OR HAND OVER', inputs: [{ button: 'DROP' }] },
    {
      action: 'FLASHLIGHT',
      inputs: [{ finger: 'Point' }],
      onlyIf: (s) => BT.tiers[tierIn(s)].dark,
    },
  ],
  chips: () => [TOGETHER],
  ifFail: [{ who: 'everyone', label: 'A piece still out there:', value: 'fails' }],
  bars: (s) => {
    const n = (t: 1 | 2 | 3 | 4 | 5) => BT.tiers[t].pieces + BT.more.pieces * (players(s) - 2);
    const sec = usualSec(tierIn(s));
    return [
      countBar('pieces', 'PIECES', n(tierIn(s)), n(tierIn(s)), mostOver(n)),
      {
        ...timeBar('sec', 'TIME', sec, sec + prep(s, 'prep.extraSec'), mostOver(usualSec)),
        // Each maze has its own clock.
        display: (v) => `ABOUT ${v} S`,
      },
    ];
  },
  options: () => [plusSecOpt(BT.foodSec)],
};
