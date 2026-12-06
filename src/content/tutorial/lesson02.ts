/** Lesson 2, Goals (49-tutorial-gallery-and-rewards.md, section 9.6). */
import type { TutLesson } from './types';

export const LESSON_2: TutLesson = {
  n: 2,
  id: 'goals',
  name: 'Goals',
  line: 'How to reach the summit, and how your hike is scored.',
  subsections: [
    {
      id: '2.1',
      title: 'The summit',
      screen: 'game',
      setup: 'start',
      steps: [
        [
          {
            text: 'This is the trail map. Your hikers start at the trailhead and hike to the checkpoint at the end of the trail.',
            targets: ['map'],
          },
          {
            text: 'A hike crosses {run.biomes} biomes. Each one ends at a checkpoint with a Ranger Station. The last checkpoint is the summit: reach it to finish the hike.',
          },
        ],
      ],
    },
    {
      id: '2.2',
      title: 'Days and phases',
      screen: 'game',
      setup: 'start',
      steps: [
        [
          {
            text: 'Each day has three phases: Morning, Afternoon and Night. This shows the day and the phase.',
            targets: ['day-pill'],
            arrow: true,
          },
          {
            text: 'Each hiker takes one action each phase. When everyone has acted, the phase ends and the next one starts.',
            targets: ['party-frames'],
          },
        ],
      ],
    },
    {
      id: '2.3',
      title: 'The score',
      screen: 'game',
      setup: 'start',
      steps: [
        [
          {
            text: 'At the end, the hike is scored in seven rows: Challenges passed, Caps collected, Items crafted, Party level, Days on the trail, Injuries sustained and Hikers abandoned.',
          },
          {
            text: 'Each row gets a grade, and so does the hike. If every row gets a P, the hike gets a P (a P+ if one row got a P+). Otherwise it gets A+ down to F.',
          },
          {
            text: 'What helps: passing challenges, collecting caps, crafting and leveling up. What hurts: many days on the trail, injuries, and hikers abandoned.',
          },
        ],
      ],
    },
    {
      id: '2.4',
      title: 'When a hike ends early',
      screen: 'game',
      setup: 'start',
      steps: [
        [
          {
            text: 'If every hiker is abandoned, the hike ends early. A hike that ends early is graded F, from F− to F++.',
            targets: ['party-frames'],
          },
        ],
      ],
    },
  ],
};
