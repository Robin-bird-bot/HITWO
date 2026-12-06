/** Lesson 9, Traits and Leveling Up (49-tutorial-gallery-and-rewards.md, section 9.6). */
import type { TutLesson } from './types';

export const LESSON_9: TutLesson = {
  n: 9,
  id: 'leveling',
  name: 'Traits and Leveling Up',
  line: 'XP, levels, Skill Trails and abilities.',
  subsections: [
    {
      id: '9.1',
      title: 'XP and the party level',
      screen: 'game',
      setup: 'xp',
      steps: [
        [
          {
            text: 'Every hiker’s XP fills one bar for the whole party. Its level is here.',
            targets: ['party-level'],
            arrow: true,
          },
          {
            text: 'XP comes from checking in at a checkpoint ({xp.checkIn} each), passing a challenge, crafting, a lucky scavenge and the fire. Crafting, scavenging and the fire count only on a hiker’s first day on a row of the map.',
          },
          {
            text: 'The first level needs {xp.firstLevel} XP, and each level after needs more. Each new level gives a roll for points to spend on Skill Trails.',
            targets: ['party-level'],
          },
        ],
      ],
    },
    {
      id: '9.2',
      title: 'Leveling up',
      screen: 'game',
      setup: 'levelUp',
      steps: [
        [
          {
            text: 'Everyone is asleep, and the party has reached a new level. Press End phase. The night recap fills the bar, then the reel spins: press STOP.',
            targets: ['next-step', 'end-phase', 'night-camp'],
            arrow: true,
            free: true,
            wait: { kind: 'action', action: 'rollLevel' },
          },
          {
            text: 'The reel lands on points, or on Bonus XP or a free trinket and another spin. Press CONTINUE when it’s done.',
            targets: ['night-camp'],
            free: true,
          },
        ],
      ],
    },
    {
      id: '9.3',
      title: 'Skill Trails',
      screen: 'game',
      setup: 'trails',
      steps: [
        [
          {
            text: 'Each hiker has Skill Trails: paths, each of a class. A path’s steps go up in tiers, and each step is a new trait or a better one. Every hiker starts with one step learned.',
            targets: ['party-level'],
          },
          {
            text: 'Steps cost points: Tier II {trails.tierTwo}, Tier III {trails.tierThree}, Tier IV {trails.tierFour}, and another path’s first step {trails.openTree}. Tier II needs party level {trails.levelTierTwo}, III level {trails.levelTierThree}, IV level {trails.levelTierFour}. Learn at night or at a ranger station.',
          },
          {
            text: 'Press PARTY LV, pick a hiker, then click a step that’s ready and learn it.',
            targets: ['party-level', 'hiker-picker', 'skill-trails'],
            arrow: true,
            free: true,
            wait: { kind: 'action', action: 'learnStep' },
          },
        ],
      ],
    },
    {
      id: '9.4',
      title: 'Traits and abilities',
      screen: 'game',
      setup: 'abilities',
      steps: [
        [
          {
            text: 'Traits are what a hiker is good at, and most just work. Some are switches, like Finn’s Leash Puller, turned on or off any time on Finn’s turn.',
            targets: ['frame-finn'],
            arrow: true,
          },
          {
            text: 'Click Finn’s frame, then click Leash Puller at the top of FINN’S TURN to switch it.',
            targets: ['frame-finn', 'token-finn', 'trait-buttons'],
            arrow: true,
            wait: { kind: 'action', action: 'toggleTrait', hiker: 'finn' },
          },
          {
            text: 'An ability is a trait a hiker uses. Ellie’s Singer: once a day, for {singer.energy} Energy, everyone on Ellie’s tile gains {singer.morale} Morale.',
            targets: ['frame-ellie'],
            arrow: true,
          },
          {
            text: 'Click Ellie’s frame, press Abilities on the wheel, then use Singer.',
            targets: [
              'frame-ellie',
              'token-ellie',
              'action-wheel',
              'wheel-abilities',
              'abilities',
              'trait-buttons',
            ],
            arrow: true,
            wait: { kind: 'action', action: 'useAbility', hiker: 'ellie' },
          },
        ],
      ],
    },
  ],
};
