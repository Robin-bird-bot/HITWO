/**
 * The co-op games' pop-ups (89-co-op-games.md, sections 1 and 2). Each starts
 * its chips with TOGETHER; an online hike adds who's playing (`withPlayers`).
 *
 * The specs give no How to play for them, so these are Claude's, from each
 * game's section. TODO(wyatt): check the words.
 */
import { BALANCE } from '../../config/balance';
import { sortSec } from '../coopGames/sortResource/logic';
import type { MinigameSettings } from '../types';
import {
  countBar,
  fromTier,
  hikerCount,
  line,
  mostOver,
  mouse,
  phrases,
  plusSecOpt,
  prep,
  rulesOf,
  tierIn,
  timeBar,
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
