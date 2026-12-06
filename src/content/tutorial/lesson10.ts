/** Lesson 10, Ranger Stations (49-tutorial-gallery-and-rewards.md, section 9.6). */
import type { TutLesson } from './types';

export const LESSON_10: TutLesson = {
  n: 10,
  id: 'stations',
  name: 'Ranger Stations',
  line: 'Caps, and what to buy.',
  subsections: [
    {
      id: '10.1',
      title: 'Caps',
      screen: 'game',
      setup: 'caps',
      steps: [
        [
          {
            text: 'Caps are the party’s money, shared by everyone. The party’s caps are here.',
            targets: ['caps-pill'],
            arrow: true,
          },
          {
            text: 'Earn caps from Acorn caps cards when scavenging, likelier on a tile with a Cap node, from opportunities, and by selling at a ranger station. Every cap earned also counts toward the score.',
          },
          {
            text: 'Spend caps at ranger stations, and with Merchants met on the trail.',
            targets: ['caps-pill'],
          },
        ],
      ],
    },
    {
      id: '10.2',
      title: 'The station',
      screen: 'game',
      setup: 'station',
      steps: [
        [
          {
            text: 'When every hiker reaches the checkpoint, they check in and the ranger station opens. Each hiker gains {xp.checkIn} XP for checking in.',
          },
          {
            text: 'The shelf sells items, resource bundles and blueprints. To sell, drag something from a pack onto the sell box. Resource prices change each visit.',
            targets: ['counter'],
            arrow: true,
          },
          {
            text: 'Buy something: click a good on the shelf, then confirm. The caps come out of the party’s purse.',
            targets: ['counter'],
            arrow: true,
            free: true,
            wait: { kind: 'action', action: 'buy' },
          },
          {
            text: 'On the trail, a Traveling Trader swaps their item for one of yours. When the party is done here, Rest & Go gives a free night’s rest, then the next biome.',
            free: true,
          },
        ],
      ],
    },
  ],
};
