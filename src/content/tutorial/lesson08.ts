/** Lesson 8, Night and Weather (49-tutorial-gallery-and-rewards.md, section 9.6). */
import type { TutLesson } from './types';

export const LESSON_8: TutLesson = {
  n: 8,
  id: 'night',
  name: 'Night and Weather',
  line: 'Night events, keeping watch and the weather.',
  subsections: [
    {
      id: '8.1',
      title: 'Night',
      screen: 'game',
      setup: 'night',
      steps: [
        [
          {
            text: 'Night is the last phase of each day. Hikers can still work and move, but moving costs {move.nightAppetite} more Appetite, scavenging {night.scavengeEnergy} more Energy, and a hiker who doesn’t sleep loses {night.noSleepEnergy} Energy.',
            targets: ['day-pill'],
            arrow: true,
          },
          {
            text: 'When the night ends, a night event can come to camp. Hikers are safe on a tile with a shelter, or where someone keeps watch. Tonight, nobody is.',
            targets: ['party-frames'],
          },
          {
            text: 'Everyone is asleep. Press End phase. The night recap plays; press CONTINUE when it’s done.',
            targets: ['next-step', 'end-phase', 'night-camp'],
            arrow: true,
            wait: { kind: 'action', action: 'endPhase' },
          },
          {
            text: 'The trailcam shows what came in the night and who it hit. Press OK to close it.',
            targets: ['night-window'],
            arrow: true,
            free: true,
          },
        ],
      ],
    },
    {
      id: '8.2',
      title: 'Weather',
      screen: 'game',
      setup: 'weather',
      steps: [
        [
          {
            text: 'Today’s weather is here. Clicking it shows the forecast for the next {weather.forecast} days.',
            targets: ['weather'],
            arrow: true,
          },
          {
            text: 'Each weather lasts {weather.daysMin} to {weather.daysMax} days and changes at the start of a day. Rain brings more River resources, Wind more Forest, Snow more Mountain, and a Heatwave more Wildlife. Clear changes nothing.',
            targets: ['weather'],
          },
          {
            text: 'Some items change the weather. The Weather App in Mom’s bag changes it to any kind you choose.',
            targets: ['bag'],
            arrow: true,
          },
        ],
      ],
    },
  ],
};
