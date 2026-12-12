/**
 * The pop-up content for the Dec 6 evening biome games
 * (52-gallery-dodge-biome-games-and-muffin.md, section 4; the words are
 * 52-game-text.md's): Leaf Search, with its Beach Glass skin, Pile Jump,
 * with its Cliff Dive skin, and Leaf Raker.
 */
import { BALANCE } from '../../config/balance';
import { extraLivesOf } from '../customMods';
import { edgeFor, gustEveryFor, secFor } from '../leafRaker/logic';
import { fallEveryFor, tierCover } from '../leafSearch/logic';
import { birdKinds, gustsFor } from '../pileJump/logic';
import { item, prepNumber } from '../prepare';
import type { MinigameSettings } from '../types';
import {
  RAKE_SWITCH,
  STEER_ROWS,
  STEER_SWITCH,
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
  plusSecOpt,
  rulesOf,
  tierIn,
  timeBar,
  WASD,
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
  controls: [{ action: 'DRAG', inputs: [mouse('Drag')] }],
  // Phone mode (60-phone-controls.md, section 8; words from 59-60-game-text.md).
  phoneControls: [{ action: 'CLEAR', inputs: [{ finger: 'Drag' }] }],
  chips: () => ['ALL TOGETHER'],
  ifFail: [],
  bars(s) {
    const tier = tierIn(s);
    const sec = numOr(s, 'time', LSK.tiers[tier].sec);
    const skin = beach(s) ? 'beachGlass' : 'leaves';
    const cover = Math.max(LSK.minCover, numOr(s, 'cover', tierCover(tier, skin)));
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
        mostOver((t) => tierCover(t, skin)),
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

// ── Pile Jump and Cliff Dive (section 4.3) ─────────────────────────────────

const PJ = MG.pileJump;
const cliff = (s: MinigameSettings) => s.skin === 'cliffDive';

export const PILE_JUMP_POPUP: GamePopup = {
  howToPlay: (s) =>
    phrases(
      cliff(s)
        ? 'Jump and steer as you fall. **Miss the rocks and gulls, and land in the deep water.** Each hit costs a heart.'
        : 'Jump and steer as you fall. **Miss the branches and birds, and land in the leaf pile.** Each hit costs a heart.',
    ),
  rules: (s) => {
    const tier = tierIn(s);
    const own = PJ.tiers[tier];
    const gusts = s.gusts === 'on' || s.gusts === 'off' ? s.gusts : 'auto';
    // The birds' patterns from their tiers (53, section 14). The words doc
    // has no lines for them, nor Cliff Dive rules: Claude's, with gulls as
    // its How to play says.
    const kinds = birdKinds(tier);
    const birds = cliff(s) ? 'gulls' : 'birds';
    return rulesOf(
      gustsFor(tier, gusts) &&
        line('Gusts push you sideways.', own.gusts ? fromTier(3) : undefined),
      kinds.includes('circle') && line(`Some ${birds} fly in circles.`, fromTier(3)),
      kinds.includes('eight') && line(`Some ${birds} fly figure eights.`, fromTier(4)),
    );
  },
  controls: [{ action: 'STEER', inputs: [...key('A', 'D'), OR, ...key('←', '→')] }],
  // Phone mode: STEER: BUTTONS · STICK, one switch for both skins
  // (63-phone-patch.md, section 12).
  phoneControls: STEER_ROWS,
  phoneSwitch: STEER_SWITCH,
  chips: (s) => {
    const hearts = numOr(s, 'hearts', PJ.hearts) + extraLivesOf(s);
    return ['ONE AT A TIME', `${hearts} HEART${hearts === 1 ? '' : 'S'}`];
  },
  // Coastal Cliff's "over the edge" (section 4.3); the label is Claude's.
  ifFail: [{ who: 'each', label: 'Missed, or out of hearts:', value: 'a Fall' }],
  bars(s) {
    const tier = tierIn(s);
    const target = numOr(s, 'target', PJ.tiers[tier].target);
    const screens = numOr(s, 'screens', PJ.tiers[tier].screens);
    return [
      countBar(
        'target',
        'TARGET',
        target,
        target,
        mostOver((t) => PJ.tiers[t].target),
      ),
      countBar(
        'screens',
        'DROP',
        screens,
        screens,
        mostOver((t) => PJ.tiers[t].screens),
      ),
      // Faster by tier (53, section 14), or the testing tab's Fall speed.
      countBar(
        'fall',
        'SPEED',
        PJ.tiers[tier].fall,
        numOr(s, 'fall', PJ.tiers[tier].fall),
        mostOver((t) => PJ.tiers[t].fall),
      ),
    ];
  },
  // The spec gives Pile Jump no Prepare (Claude's call). TODO(wyatt): 52 section 4.3.
  options: () => [],
};

// ── Leaf Raker (section 4.2) ───────────────────────────────────────────────

const LRK = MG.leafRaker;
const onOff = (v: unknown) => (v === 'on' || v === 'off' ? v : 'auto');

/** Each hiker's leaves to get on the tarp: the tier's, or the testing tab's. */
const leafRakerGoal = (s: MinigameSettings) => numOr(s, 'each', LRK.tiers[tierIn(s)].goal);

export const LEAF_RAKER_POPUP: GamePopup = {
  // 53-game-text.md, "Leaf Raker (changes)".
  howToPlay: (s) =>
    phrases(
      `Rake everyone's leaves onto the tarp: each hiker's are in their color. Walk with WASD; the rake points the way the mouse is from the middle of the screen. **Each hiker needs ${leafRakerGoal(s)} of their leaves on the tarp before time runs out.**`,
    ),
  rules: (s) => {
    const tier = tierIn(s);
    const own = LRK.tiers[tier];
    const gusts = gustEveryFor(tier, onOff(s.gusts)) > 0;
    return rulesOf(
      gusts && line('Gusts blow leaves around.', own.gustEvery > 0 ? fromTier(3) : undefined),
      // The edge only matters when a gust blows.
      gusts &&
        edgeFor(tier, onOff(s.edge)) &&
        line('Leaves near the tarp’s edge can blow off.', own.edge ? fromTier(4) : undefined),
    );
  },
  controls: [
    { action: 'MOVE', inputs: [...WASD, OR, ...key('←', '↑', '→', '↓')] },
    { action: 'AIM THE RAKE', inputs: [mouse('Point')] },
  ],
  // Phone mode (60, section 8). RAKE: DRAG · STICKS (64-touch-reworks.md, sections 3 and 8;
  // 64-game-text.md): DRAG's row is the switch's; STICKS keeps today's rows under its own.
  phoneControls: [
    { action: 'RAKE', inputs: [{ finger: 'Drag on the lawn' }], when: 'drag' },
    { action: 'RAKE', inputs: [{ stick: 'LEFT' }, { stick: 'RIGHT' }], when: 'sticks' },
    { action: 'WALK', inputs: [{ stick: 'LEFT' }], when: 'sticks' },
    {
      action: 'AIM THE RAKE',
      inputs: [{ stick: 'RIGHT' }, 'or', { finger: 'Drag' }],
      when: 'sticks',
    },
  ],
  phoneSwitch: RAKE_SWITCH,
  chips: () => ['ALL TOGETHER'],
  // Claude's label.
  ifFail: [{ who: 'each', label: 'Too few on the tarp:', value: 'fails' }],
  bars(s) {
    const goal = leafRakerGoal(s);
    // The clock is the party's: [30] s, plus [10] s a hiker (53, section 15).
    const sec = numOr(s, 'time', secFor(hikerCount(s)));
    return [
      countBar(
        'each',
        'LEAVES EACH',
        goal,
        goal,
        mostOver((t) => LRK.tiers[t].goal),
      ),
      timeBar('time', 'TIME', sec, sec, secFor(BALANCE.party.size)),
    ];
  },
  // The spec gives Leaf Raker no Prepare (Claude's call). TODO(wyatt): 52 section 4.2.
  options: () => [],
};
