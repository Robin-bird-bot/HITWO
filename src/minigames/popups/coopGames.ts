/**
 * The co-op games' pop-ups (89-co-op-games.md, sections 1 and 2). Each starts
 * its chips with TOGETHER; an online hike adds who's playing (`withPlayers`).
 *
 * The specs give no How to play for them, so these are Claude's, from each
 * game's section. TODO(wyatt): check the words.
 */
import { BALANCE } from '../../config/balance';
import { category } from '../prepare';
import { usualSec } from '../coopGames/buildTent/maze';
import { lostSec } from '../coopGames/lostMaze/logic';
import { canoeSec } from '../coopGames/canoeCarry/logic';
import { breakfastSec, ordersFor, patienceFor } from '../coopGames/bearBreakfast/logic';
import { berriesFor, coverSec } from '../coopGames/coverMe/logic';
import { ownSpots, shadowSec } from '../coopGames/shadowPuppets/logic';
import { mapSec } from '../coopGames/mapCompass/logic';
import { sortSec } from '../coopGames/sortResource/logic';
import { supplySec } from '../coopGames/supplyLine/logic';
import { crewSec } from '../coopGames/trailCrew/logic';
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
  phrases,
  plusSecOpt,
  prep,
  rulesOf,
  rulesThatFit,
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
        line(
          'Pick up a tool from your rack and tap an item: everyone sees what it shows.',
          fromTier(2),
        ),
      line('Drag items anywhere on the table to sort them out before they go in a bin.'),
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
          'It’s dark. The flashlight shows hedges and pieces, but its holder can’t carry.',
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

// ── Trail Crew (section 5) ─────────────────────────────────────────────────

const TC = CG.trailCrew;
/** Does somebody have, or can they find, each of these? */
const hasBucket = (s: MinigameSettings) => players(s) > 2 || tierIn(s) > 2;
const hasWhistle = (s: MinigameSettings) => players(s) > 3 || tierIn(s) > 2;

export const TRAIL_CREW_POPUP: GamePopup = {
  howToPlay: (s) =>
    phrases(
      `A storm buried the trail. Axes cut logs${hasBucket(s) ? ', pickaxes break rocks' : ' and pickaxes break rocks'}${
        hasBucket(s)
          ? hasWhistle(s)
            ? ', buckets empty puddles and whistles send critters running'
            : ' and buckets empty puddles'
          : ''
      }. Walk up to what’s in the way and use your tool. **Clear every block before time runs out.**`,
    ),
  rules: (s) => {
    const t = TC.tiers[tierIn(s)];
    return rulesOf(
      tierIn(s) >= 2 && line('A gate opens only for the hiker whose color is on it.', fromTier(2)),
      tierIn(s) >= 3 &&
        line('More tools lie on stumps. Stand by one to swap yours with it.', fromTier(3)),
      t.rolls &&
        line(
          'A log chopped from its side rolls a tile away. Chop it from an end, or have someone stand behind it.',
          fromTier(4),
        ),
      t.critterBackSec > 0 &&
        line(`Critters come back to their spot after ${t.critterBackSec} seconds.`, fromTier(5)),
    );
  },
  controls: [
    { action: 'WALK', inputs: [...ARROWS, OR, ...WASD] },
    { action: 'USE YOUR TOOL', inputs: key('SPACE') },
    { action: 'SWAP TOOLS', inputs: key('E'), onlyIf: (s) => tierIn(s) >= 3 },
  ],
  phoneControls: [
    { action: 'WALK', inputs: [{ stick: 'LEFT' }] },
    { action: 'USE YOUR TOOL', inputs: [{ button: 'USE' }] },
    { action: 'SWAP TOOLS', inputs: [{ button: 'SWAP' }], onlyIf: (s) => tierIn(s) >= 3 },
  ],
  chips: () => [TOGETHER],
  ifFail: [{ who: 'everyone', label: 'Something still in the way:', value: 'fails' }],
  bars: (s) => {
    const sec = crewSec(tierIn(s));
    return [
      timeBar(
        'sec',
        'TIME',
        sec,
        sec + prep(s, 'prep.extraSec'),
        mostOver((t) => crewSec(t)),
      ),
    ];
  },
  options: () => [plusSecOpt(TC.foodSec)],
};

// ── Supply Line (section 6) ────────────────────────────────────────────────

const SL = CG.supplyLine;

export const SUPPLY_LINE_POPUP: GamePopup = {
  howToPlay: () =>
    phrases(
      'A basket of supplies rides a line through the canyon, and you steer it together. Each of you has your own directions: hold one to speed up that way. **Reach camp before time runs out.**',
    ),
  rules: (s) => {
    const { things } = SL.tiers[tierIn(s)];
    return rulesOf(
      line(`${SL.bumps} bumps send it back to the last post. The count starts over at each post.`),
      line(`Clocks by the walls add ${SL.clockSec} seconds each.`),
      things.includes('waterfall') &&
        line('Rocks, water and swinging logs come and go. Wait for your moment.', fromTier(3)),
      things.includes('gust') && line('A gust pushes the basket. Steer against it.', fromTier(4)),
    );
  },
  controls: [{ action: 'STEER YOUR WAYS', inputs: [...ARROWS, OR, ...WASD] }],
  phoneControls: [
    { action: 'STEER YOUR WAYS', inputs: [{ button: '▲ UP' }, { button: '▼ DOWN' }] },
  ],
  chips: () => [TOGETHER],
  ifFail: [{ who: 'everyone', label: 'Not at camp in time:', value: 'fails' }],
  bars: (s) => {
    const sec = supplySec(tierIn(s));
    return [
      timeBar(
        'sec',
        'TIME',
        sec,
        sec + prep(s, 'prep.extraSec'),
        mostOver((t) => supplySec(t)),
      ),
      countBar(
        'm',
        'METERS TO CAMP',
        SL.tiers[tierIn(s)].m,
        SL.tiers[tierIn(s)].m,
        mostOver((t) => SL.tiers[t].m),
      ),
    ];
  },
  options: () => [plusSecOpt(SL.foodSec)],
};

// ── Lost in the Maze (section 7) ───────────────────────────────────────────

const LM = CG.lostMaze;

export const LOST_MAZE_POPUP: GamePopup = {
  howToPlay: () =>
    phrases(
      'Everyone’s map is turned a different way. Use the landmarks. Find your things in your color first. The pale one is anyone’s. **Then meet up before dark.**',
    ),
  rules: (s) => {
    const t = LM.tiers[tierIn(s)];
    return rulesOf(
      line('A holler shows everyone else where you are. The fog hides the rest.'),
      line('You’ve met when everyone has their things and you’re all within one tile.'),
      t.gardener &&
        line('A gardener walks the paths. Meet him, and you’re back at your gate.', fromTier(4)),
      t.alike && line('Hollers fade sooner, and every hedge looks the same.', fromTier(5)),
    );
  },
  controls: [
    { action: 'WALK', inputs: [...WASD, OR, ...ARROWS] },
    { action: 'HOLLER', inputs: key('SPACE') },
  ],
  phoneControls: [
    { action: 'WALK', inputs: [{ stick: 'LEFT' }] },
    { action: 'HOLLER', inputs: [{ button: 'HOLLER' }] },
  ],
  chips: () => [TOGETHER],
  ifFail: [{ who: 'everyone', label: 'Not together by dark:', value: 'fails' }],
  bars: (s) => {
    const sec = lostSec(tierIn(s));
    const { sees, finds } = LM.tiers[tierIn(s)];
    return [
      timeBar(
        'sec',
        'TIME TILL DARK',
        sec,
        sec + prep(s, 'prep.extraSec'),
        mostOver((t) => lostSec(t)),
      ),
      countBar(
        'sees',
        'TILES YOU SEE',
        sees,
        sees,
        mostOver((t) => LM.tiers[t].sees),
      ),
      countBar(
        'finds',
        'THINGS EACH TO FIND',
        finds,
        finds,
        mostOver((t) => LM.tiers[t].finds),
      ),
    ];
  },
  options: () => [plusSecOpt(LM.foodSec)],
};

// ── Map & Compass (section 8) ──────────────────────────────────────────────

const MC = CG.mapCompass;

export const MAP_COMPASS_POPUP: GamePopup = {
  howToPlay: (s) =>
    phrases(
      players(s) === 4
        ? 'Two of you walk a forest that looks the same everywhere, each on a trail only the map shows. The other two have half the map each. Talk about the landmarks. **Get every walker to a flag.**'
        : players(s) === 3
          ? 'Two of you walk a forest that looks the same everywhere, each on a trail only the map shows. The other one has the map. Talk about the landmarks. **Get both walkers to a flag.**'
          : 'One of you walks a forest that looks the same everywhere, on a trail only the map shows. The other one has the map. Talk about the landmarks. **Get the walker to the flag.**',
    ),
  rules: (s) => {
    const t = MC.tiers[tierIn(s)];
    return rulesOf(
      !t.sees && line('North is up for both of you.'),
      line('Stray more than a tile off the trail, and it’s back to the last landmark.'),
      t.alike && line('Two pines look alike. Only one is split.', fromTier(3)),
      !!t.ponds && line('The deer wanders. On the map it stays put.', fromTier(4)),
      !!t.sees && line('It’s dusk: walkers see about half as far.', fromTier(5)),
    );
  },
  controls: [{ action: 'WALK', inputs: [...WASD, OR, ...ARROWS] }],
  phoneControls: [{ action: 'WALK', inputs: [{ stick: 'LEFT' }] }],
  chips: () => [TOGETHER],
  ifFail: [{ who: 'everyone', label: 'Not at the flag in time:', value: 'fails' }],
  bars: (s) => {
    const sec = mapSec(tierIn(s));
    const { marks } = MC.tiers[tierIn(s)];
    return [
      timeBar(
        'sec',
        'TIME',
        sec,
        sec + prep(s, 'prep.extraSec'),
        mostOver((t) => mapSec(t)),
      ),
      countBar(
        'marks',
        'LANDMARKS',
        marks,
        marks,
        mostOver((t) => MC.tiers[t].marks),
      ),
    ];
  },
  options: () => [plusSecOpt(MC.foodSec)],
};

// ── Canoe Carry (section 10) ───────────────────────────────────────────────

const CC = CG.canoeCarry;

export const CANOE_CARRY_POPUP: GamePopup = {
  howToPlay: (s) =>
    phrases(
      `Carry a canoe up through the woods, ${
        ['one at each end', 'one at each end and one in the middle', 'one at each corner'][
          players(s) - 2
        ]
      }. Each of you walks your own part, and it turns between you. **Get it in the lake before time runs out.**`,
    ),
  rules: (s) => {
    const t = CC.tiers[tierIn(s)];
    const n = players(s);
    return rulesOf(
      line(`Every bump scratches it, and ${CC.scratches} scratches crack it.`),
      n === 2 && line('Walk together: dragging the other end along is slow.'),
      n === 3 && line('While the middle one keeps up, a bump only counts half.'),
      n === 4 && line('Pull its two sides apart, and it tips.'),
      t.gullies > 0 && line('Rocks roll down the gullies. Wait for a gap.', fromTier(3)),
      t.logs > 0 && line('A log stops it. Press LIFT together to get it over.', fromTier(4)),
    );
  },
  controls: [
    { action: 'WALK', inputs: [...WASD, OR, ...ARROWS] },
    { action: 'LIFT', inputs: key('SPACE'), onlyIf: (s) => CC.tiers[tierIn(s)].logs > 0 },
  ],
  phoneControls: [
    { action: 'WALK', inputs: [{ stick: 'LEFT' }] },
    {
      action: 'LIFT',
      inputs: [{ button: 'LIFT' }],
      onlyIf: (s) => CC.tiers[tierIn(s)].logs > 0,
    },
  ],
  chips: () => [TOGETHER],
  ifFail: [{ who: 'everyone', label: 'Cracked, or not at the lake in time:', value: 'fails' }],
  bars: (s) => {
    const sec = canoeSec(tierIn(s));
    const { gullies, logs } = CC.tiers[tierIn(s)];
    return [
      timeBar(
        'sec',
        'TIME',
        sec,
        sec + prep(s, 'prep.extraSec'),
        mostOver((t) => canoeSec(t)),
      ),
      ...(gullies
        ? [
            countBar(
              'gullies',
              'GULLIES',
              gullies,
              gullies,
              mostOver((t) => CC.tiers[t].gullies),
            ),
          ]
        : []),
      ...(logs
        ? [
            countBar(
              'logs',
              'LOGS',
              logs,
              logs,
              mostOver((t) => CC.tiers[t].logs),
            ),
          ]
        : []),
    ];
  },
  options: () => [plusSecOpt(CC.foodSec)],
};

// ── Cover Me! (section 11) ─────────────────────────────────────────────────

const CM = CG.coverMe;

export const COVER_ME_POPUP: GamePopup = {
  howToPlay: (s) =>
    phrases(
      `${
        [
          'One of you picks huckleberries while wasps dive. The other has a slingshot, and pops them',
          'Two of you pick huckleberries while wasps dive. The other has a slingshot, and pops them',
          'Two of you pick huckleberries while wasps dive. The other two have slingshots, and pop them',
        ][players(s) - 2]
      }. **Fill the basket before time runs out.**`,
    ),
  rules: (s) => {
    const t = CM.tiers[tierIn(s)];
    return rulesOf(
      line('Stand still by a bush to pick.'),
      line(`A sting drops ${CM.sting} berries. Step out of a dive’s way.`),
      t.weave > 0 && line('Some wasps swerve.', fromTier(3)),
      t.hornets.length > 0 && line('A hornet takes two hits.', fromTier(4)),
    );
  },
  controls: [
    { action: 'WALK', inputs: [...WASD, OR, ...ARROWS] },
    { action: 'FIRE', inputs: [mouse('Click a wasp')] },
  ],
  phoneControls: [
    { action: 'WALK', inputs: [{ stick: 'LEFT' }] },
    { action: 'FIRE', inputs: [{ gesture: 'Tap a wasp' }] },
  ],
  chips: () => [TOGETHER],
  ifFail: [{ who: 'everyone', label: 'The basket isn’t full in time:', value: 'fails' }],
  bars: (s) => {
    const sec = coverSec(tierIn(s));
    const need = berriesFor(tierIn(s), players(s));
    return [
      timeBar(
        'sec',
        'TIME',
        sec,
        sec + prep(s, 'prep.extraSec'),
        mostOver((t) => coverSec(t)),
      ),
      countBar(
        'berries',
        'BERRIES',
        need,
        need,
        mostOver((t) => berriesFor(t, players(s))),
      ),
    ];
  },
  options: () => [plusSecOpt(CM.foodSec)],
};

// ── Shadow Puppets (section 9) ─────────────────────────────────────────────

const SP = CG.shadowPuppets;

export const SHADOW_PUPPETS_POPUP: GamePopup = {
  howToPlay: (s) =>
    phrases(
      `Your hands’ shadows fall on the same spot. Together they make one shape. Pick a shape for ${
        SP.tiers[tierIn(s)].hands > 1 ? 'each hand' : 'your hand'
      } to match the card. **Make every shape before time runs out.**`,
    ),
  rules: (s) => {
    const t = SP.tiers[tierIn(s)];
    return rulesOf(
      line('You see only your own hands’ shapes.'),
      line('Any hands that make the same shape count.'),
      t.turns && line('Some hands are turned.', fromTier(4)),
      ownSpots(tierIn(s), players(s)) &&
        line('Each hand has its own spot. Look for the dots.', ...(t.spots ? [fromTier(5)] : [])),
    );
  },
  controls: [
    { action: 'PICK', inputs: [mouse('Click'), OR, ...key('1–8')] },
    {
      action: 'RIGHT HAND',
      inputs: key('Shift', '1–8'),
      onlyIf: (s) => SP.tiers[tierIn(s)].hands > 1,
    },
    { action: 'TURN', inputs: key('R'), onlyIf: (s) => SP.tiers[tierIn(s)].turns },
  ],
  phoneControls: [{ action: 'PICK', inputs: [{ gesture: 'Tap' }] }],
  chips: () => [TOGETHER],
  ifFail: [{ who: 'everyone', label: 'Not every shape made in time:', value: 'fails' }],
  bars: (s) => {
    const sec = shadowSec(tierIn(s));
    const { make } = SP.tiers[tierIn(s)];
    return [
      timeBar(
        'sec',
        'TIME',
        sec,
        sec + prep(s, 'prep.extraSec'),
        mostOver((t) => shadowSec(t)),
      ),
      countBar(
        'shapes',
        'SHAPES',
        make,
        make,
        mostOver((t) => SP.tiers[t].make),
      ),
    ];
  },
  options: () => [plusSecOpt(SP.foodSec)],
};

// ── Bear Breakfast (98-new-games.md, section 7; its words are the game text's) ──

const BB = CG.bearBreakfast;

export const BEAR_BREAKFAST_POPUP: GamePopup = {
  howToPlay: (s) =>
    phrases(
      `Bears have come to camp for breakfast. **Fetch, chop, cook and plate their orders, and set them on the counter** before the bears get grumpy. Serve ${ordersFor(tierIn(s), players(s))} before time runs out.`,
    ),
  // Three fit with three rows of Controls: what the tier brings first, then the others.
  rules: (s) => {
    const t = BB.tiers[tierIn(s)];
    return rulesThatFit(
      [
        line('Carry one thing at a time.'),
        line('Food in the pan cooks by itself.'),
        t.dirty && line('Plates come back dirty. Wash them at the creek.', fromTier(3)),
        t.burns && line('Food left in the pan too long burns.', fromTier(4)),
        t.moveSec > 0 && line('The serving spot moves along the counter.', fromTier(5)),
        line('A grumpy bear leaves without eating.'),
      ],
      [1, 5, 0],
      3,
    );
  },
  controls: [
    { action: 'WALK', inputs: [...ARROWS, OR, ...WASD] },
    { action: 'PICK UP OR PUT DOWN', inputs: key('E') },
    { action: 'CHOP OR WASH', inputs: key('HOLD SPACE') },
  ],
  phoneControls: [
    { action: 'WALK', inputs: [{ stick: 'LEFT' }] },
    { action: 'PICK UP OR PUT DOWN', inputs: [{ finger: 'Tap GRAB' }] },
    { action: 'CHOP OR WASH', inputs: [{ finger: 'Hold USE' }] },
  ],
  chips: () => [TOGETHER],
  ifFail: [{ who: 'everyone', label: 'Bears still hungry:', value: 'fails' }],
  bars: (s) => {
    const tier = tierIn(s);
    const orders = ordersFor(tier, players(s));
    return [
      timeBar(
        'sec',
        'TIME',
        breakfastSec(tier),
        breakfastSec(tier, s),
        mostOver((t) => breakfastSec(t)),
      ),
      countBar(
        'orders',
        'ORDERS TO SERVE',
        orders,
        orders,
        mostOver((t) => ordersFor(t, players(s))),
      ),
      timeBar(
        'patience',
        'PATIENCE',
        patienceFor(tier),
        patienceFor(tier, s),
        mostOver((t) => patienceFor(t)),
      ),
    ];
  },
  options: () => [
    { ...plusSecOpt(BB.foodSec), title: 'MORE TIME' },
    opt(
      'patience',
      'red',
      category('trinkets'),
      `+${BB.calmSec} S PATIENCE`,
      `+${BB.calmSec}S`,
      `every bear waits ${BB.calmSec} seconds longer`,
      { param: 'prep.patience', step: BB.calmSec },
      { title: 'PATIENT BEARS' },
    ),
  ],
};
