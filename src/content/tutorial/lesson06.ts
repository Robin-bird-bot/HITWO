/** Lesson 6, Bars and Conditions (49-tutorial-gallery-and-rewards.md, section 9.6). */
import type { TutLesson } from './types';

export const LESSON_6: TutLesson = {
  n: 6,
  id: 'bars',
  name: 'Bars and Conditions',
  line: 'Energy, Appetite, Morale, injuries and conditions.',
  subsections: [
    {
      id: '6.1',
      title: 'Energy, Appetite, Morale',
      screen: 'game',
      setup: 'bars',
      steps: [
        [
          {
            text: 'Each hiker has three bars, up to {stats.max}: Energy, Appetite and Morale. Work costs Energy, moving costs Appetite, and Morale goes up and down with the hike. Higher Morale makes a hiker luckier.',
            targets: ['energy-mom', 'appetite-mom', 'morale-mom'],
            arrow: true,
          },
          {
            text: 'Low bars hold a hiker back. Energy {thresholds.fatigued} or less: Fatigued. {thresholds.exhausted} or less: Exhausted, and they can only sleep. Appetite {thresholds.hungry} or less: Hungry. {thresholds.famished} or less: Famished, and they can’t move or scavenge.',
            targets: ['frame-mom'],
            arrow: true,
          },
          {
            text: 'When Energy or Appetite runs out, the hiker gains an injury. Morale can run out without one.',
            targets: ['frame-mom'],
          },
        ],
      ],
    },
    {
      id: '6.2',
      title: 'Injuries and Health',
      screen: 'game',
      setup: 'bars',
      steps: [
        [
          {
            text: 'The diamonds by Wyatt’s name are injuries. Each new injury raises any bar below {injuries.raiseTo} back up to it. At {injuries.passOut} injuries, a hiker passes out.',
            targets: ['frame-wyatt'],
            arrow: true,
          },
          {
            text: 'A passed-out hiker can’t act. Another hiker can carry them, or stay on their tile. Left alone for {passOut.nights} nights, they leave the hike.',
            targets: ['frame-wyatt'],
          },
          {
            text: 'Wyatt is Bleeding. When it runs out, Wyatt gains an injury, unless it’s cured first. Bandages cure Bleeding.',
            targets: ['frame-wyatt'],
          },
          {
            text: 'Injuries don’t heal on their own. Bandages and a Medkit each remove one.',
            targets: ['frame-wyatt'],
          },
        ],
      ],
    },
    {
      id: '6.3',
      title: 'Good conditions',
      screen: 'game',
      setup: 'bars',
      steps: [
        [
          {
            text: 'Conditions show as a dot on the portrait, with how many. Open a frame with ▾ to see each condition and how long it lasts.',
            targets: ['frame-finn'],
            arrow: true,
          },
          {
            text: 'Finn is Energized: the gold stacks on the Energy bar. Each stack pays for one point of an Energy cost before Finn’s own Energy does.',
            targets: ['energy-finn'],
            arrow: true,
          },
          {
            text: 'Motivated: the next action is free. Lucky: +{lucky.luck} Luck when scavenging and crafting. Happy: every Morale gain is {happy.extra} larger. Inspired: every XP gain is doubled.',
            targets: ['frame-finn'],
          },
        ],
      ],
    },
    {
      id: '6.4',
      title: 'Bad conditions',
      screen: 'game',
      setup: 'bars',
      steps: [
        [
          {
            text: 'Bad conditions take something away for a while. Wet: −{wet.morale} Morale each day without clothes or a shelter. Sluggish: moving costs more. Each lasts some phases or days, shown on its chip.',
            targets: ['frame-ellie'],
            arrow: true,
          },
          {
            text: 'Burning and Shivering stack up instead, and last until their weather ends. Each Burning stack lowers the most Energy a hiker can have. At {burning.injuryAt} stacks, the hiker gains an injury and it starts over.',
            targets: ['energy-ellie'],
            arrow: true,
          },
          {
            text: 'Shivering at {shivering.frozenAt} makes a hiker Frozen: they can’t move. At {shivering.injuryAt}, an injury. A Bandaid removes one bad condition, and Ointment removes them all.',
            targets: ['frame-ellie'],
          },
        ],
      ],
    },
  ],
};
