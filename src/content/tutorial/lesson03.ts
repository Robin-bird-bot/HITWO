/** Lesson 3, The Screen (49-tutorial-gallery-and-rewards.md, section 9.6): one part at a time. */
import type { TutLesson } from './types';

export const LESSON_3: TutLesson = {
  n: 3,
  id: 'screen',
  name: 'The Screen',
  line: 'What each part of the screen is for.',
  subsections: [
    {
      id: '3.1',
      title: 'The top bar',
      screen: 'game',
      setup: 'start',
      steps: [
        [
          {
            text: 'The day, the phase and the weather. Click the weather to see what it does.',
            targets: ['day-pill'],
            arrow: true,
          },
          {
            text: 'The Abundance bar shows how much there is to find. Beside it are the party’s caps, the money you spend at Ranger Stations.',
            targets: ['caps-pill'],
            arrow: true,
          },
          {
            text: 'The party’s level. Click it to open the Skill Trails.',
            targets: ['party-level'],
            arrow: true,
          },
        ],
      ],
    },
    {
      id: '3.2',
      title: 'The party frames',
      screen: 'game',
      setup: 'start',
      steps: [
        [
          {
            text: 'A frame for each hiker: their Energy, Appetite and Morale bars, and their conditions. Click a frame to pick that hiker.',
            targets: ['party-frames'],
          },
        ],
      ],
    },
    {
      id: '3.3',
      title: 'The trail map',
      screen: 'game',
      setup: 'start',
      steps: [
        [
          {
            text: 'The trail map. Tiles are joined by lines, and hikers move along the lines. Some tiles are special spaces.',
            targets: ['map'],
          },
          {
            text: 'The map’s tools. The legend shows what each mark on the map means.',
            targets: ['map-tools'],
            arrow: true,
          },
        ],
      ],
    },
    {
      id: '3.4',
      title: 'The turn panel',
      screen: 'game',
      setup: 'start',
      steps: [
        [
          {
            text: 'The turn panel shows the picked hiker: their tile, abilities, what they wear, their bag and their resources.',
            targets: ['panel-turn'],
          },
        ],
      ],
    },
    {
      id: '3.5',
      title: 'The action wheel',
      screen: 'game',
      setup: 'start',
      steps: [
        [
          {
            text: 'The action wheel opens around the picked hiker’s token. Each button is an action, and the number on it is what it costs.',
            targets: ['action-wheel'],
          },
        ],
      ],
    },
    {
      id: '3.6',
      title: 'The log and the Infoboard',
      screen: 'game',
      setup: 'start',
      steps: [
        [
          {
            text: 'The trail log lists everything that happens. Click its + to open it.',
            targets: ['panel-log'],
            arrow: true,
          },
          {
            text: 'On the trailhead, READ THE INFOBOARD shows this biome’s challenges.',
            targets: ['encounter-infoboard', 'infoboard-button'],
            arrow: true,
          },
        ],
      ],
    },
    {
      id: '3.7',
      title: 'The menu and the gold button',
      screen: 'game',
      setup: 'acted',
      steps: [
        [
          {
            text: 'The menu button opens the settings, and lets you leave the hike.',
            targets: ['menu-button'],
            arrow: true,
          },
          {
            text: 'When everyone has acted, this gold button shows. Press it to end the phase.',
            targets: ['next-step'],
            arrow: true,
          },
        ],
      ],
    },
  ],
};
