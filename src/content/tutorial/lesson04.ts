/** Lesson 4, Movement (49-tutorial-gallery-and-rewards.md, section 9.6). */
import type { TutLesson } from './types';

export const LESSON_4: TutLesson = {
  n: 4,
  id: 'movement',
  name: 'Movement',
  line: 'Moving your hikers, alone or together.',
  subsections: [
    {
      id: '4.1',
      title: 'Picking a hiker',
      screen: 'game',
      setup: 'quiet',
      steps: [
        [
          {
            text: 'Click Wyatt’s token on the map, or Wyatt’s frame on the left, to pick Wyatt.',
            targets: ['token-wyatt', 'frame-wyatt'],
            arrow: true,
            wait: { kind: 'event', event: 'selectHiker', hiker: 'wyatt' },
          },
        ],
      ],
    },
    {
      id: '4.2',
      title: 'Three ways to move',
      screen: 'game',
      setup: 'quiet',
      carry: true,
      steps: [
        [
          {
            text: 'One way: drag Wyatt’s token onto a tile next to it, then press Move.',
            targets: ['token-wyatt', 'next-tiles:wyatt', 'move-pop'],
            arrow: true,
            wait: { kind: 'action', action: 'move', hiker: 'wyatt' },
          },
          {
            text: 'Another way: click Wyatt’s token, click a tile next to it, then press Move in the pop-up.',
            targets: ['token-wyatt', 'next-tiles:wyatt', 'move-pop'],
            arrow: true,
            wait: { kind: 'action', action: 'move', hiker: 'wyatt' },
            fresh: true,
          },
          {
            text: 'The last way: click Wyatt’s token to open the action wheel, press Move, then click a tile.',
            targets: ['token-wyatt', 'action-wheel', 'next-tiles:wyatt'],
            arrow: true,
            wait: { kind: 'action', action: 'move', hiker: 'wyatt' },
            fresh: true,
          },
        ],
      ],
    },
    {
      id: '4.3',
      title: 'What moving costs',
      screen: 'game',
      setup: 'quiet',
      carry: true,
      steps: [
        [
          {
            text: 'Moving along a line costs Appetite: {move.appetite} on most lines, {move.paved} on a paved one.',
            targets: ['line:wyatt'],
            arrow: true,
          },
          {
            text: 'Some lines cost more. Steep: {move.steepEnergy} Energy. Muddy: {move.muddyAppetite} more Appetite. Rough: {move.roughMorale} Morale. At Night, each move costs {move.nightAppetite} more Appetite.',
            targets: ['line:wyatt'],
          },
          {
            text: 'This is Wyatt’s Appetite. A move is blocked when the hiker has already acted, or can’t pay a rough line’s Morale. The move pop-up says why.',
            targets: ['appetite-wyatt'],
            arrow: true,
          },
        ],
      ],
    },
    {
      id: '4.4',
      title: 'Move All',
      screen: 'game',
      setup: 'quiet',
      steps: [
        [
          {
            text: 'Move All takes everyone on the tile along with the picked hiker. The mover pays their own move, plus {moveAll.perHiker} Appetite for each hiker brought along. Each hiker pays a line’s extra cost themselves.',
            targets: ['wheel-moveAll'],
            arrow: true,
          },
          {
            text: 'Press Move all on Mom’s wheel, click a tile, check who comes along, then press Go.',
            targets: ['action-wheel', 'next-tiles:mom', 'move-pop'],
            wait: { kind: 'action', action: 'moveAll' },
          },
        ],
      ],
    },
    {
      id: '4.5',
      title: 'Ending the phase',
      screen: 'game',
      setup: 'acted',
      steps: [
        [
          {
            text: 'Everyone has acted, so the gold button shows. Press it to end the phase. End phase in the turn panel does the same.',
            targets: ['next-step', 'end-phase'],
            arrow: true,
            wait: { kind: 'action', action: 'endPhase' },
          },
          {
            text: 'It’s Afternoon now, and everyone can act again.',
            targets: ['day-pill'],
            arrow: true,
          },
        ],
      ],
    },
  ],
};
