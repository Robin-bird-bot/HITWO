/**
 * The pop-up content for the Dec 6 evening biome games
 * (52-gallery-dodge-biome-games-and-muffin.md, section 4; the words are
 * 52-game-text.md's): Leaf Search, with its Beach Glass skin.
 */
import { BALANCE } from '../../config/balance';
import { fallEveryFor } from '../leafSearch/logic';
import { item, prepNumber } from '../prepare';
import type { MinigameSettings } from '../types';
import {
  countBar,
  finger,
  fromTier,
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
  tierIn,
  timeBar,
} from './common';
import type { GamePopup } from './types';

const MG = BALANCE.minigames;

// ── Leaf Search and Beach Glass (section 4.1) ─────────────────────────────

const LSK = MG.leafSearch;
const beach = (s: MinigameSettings) => s.skin === 'beachGlass';

export const LEAF_SEARCH_POPUP: GamePopup = {
  howToPlay: (s) =>
    phrases(
      beach(s)
        ? 'Each hiker has a piece of sea glass in their color under the stones. Drag stones out of the way to find it. **Any glass still hidden when time runs out fails its hiker.**'
        : 'Each hiker’s mitten is hidden somewhere under the leaves, in their color. Drag leaves out of the way to uncover them. Leaves on top have to move before the ones under them. **Any mitten still hidden when time runs out fails its hiker.**',
    ),
  rules: (s) => {
    const tier = tierIn(s);
    const own = LSK.tiers[tier];
    const falling = s.falling === 'on' || s.falling === 'off' ? s.falling : 'auto';
    return rulesOf(
      numOr(s, 'decoys', own.decoys) > 0 &&
        line(
          beach(s)
            ? 'Plain glass hides there too. It doesn’t count.'
            : 'Gray gloves hide in the leaves too. They don’t count.',
          own.decoys > 0 ? fromTier(3) : undefined,
        ),
      fallEveryFor(tier, falling) > 0 &&
        line(
          beach(s) ? 'Waves roll in and shift the stones.' : 'Leaves keep falling.',
          own.fallEvery > 0 ? fromTier(4) : undefined,
        ),
    );
  },
  controls: [{ action: 'DRAG', inputs: [mouse('Drag'), OR, finger('Drag')] }],
  chips: () => ['ALL TOGETHER'],
  ifFail: [],
  bars(s) {
    const tier = tierIn(s);
    const sec = numOr(s, 'time', LSK.tiers[tier].sec);
    const cover = Math.max(LSK.minCover, numOr(s, 'cover', LSK.tiers[tier].cover));
    return [
      timeBar(
        'time',
        'TIME',
        sec,
        sec + prepNumber(s, P_('extraSec')),
        mostOver((t) => LSK.tiers[t].sec),
      ),
      countBar(
        'cover',
        beach(s) ? 'STONES' : 'LEAVES',
        cover,
        Math.max(LSK.minCover, cover - prepNumber(s, P_('fewer'))),
        mostOver((t) => LSK.tiers[t].cover),
      ),
    ];
  },
  // Find the Object's levers (Fossil Dig's), with −1 TO FIND as FEWER LEAVES
  // (FEWER STONES) at the same cost (section 4.1). Never dark: no FLASHLIGHT.
  options: (s) => [
    plusSecOpt(LSK.plusSec),
    opt(
      'fewer',
      'red',
      item('binoculars', 'glasses'),
      beach(s) ? 'FEWER STONES' : 'FEWER LEAVES',
      `−${LSK.fewerStep}`,
      `${LSK.fewerStep} fewer ${beach(s) ? 'stones' : 'leaves'}`,
      { param: P_('fewer'), step: LSK.fewerStep },
    ),
  ],
};
