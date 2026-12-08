/** Lesson 1, Getting Started (49-tutorial-gallery-and-rewards.md, section 9.6). */
import type { TutLesson } from './types';

export const LESSON_1: TutLesson = {
  n: 1,
  id: 'getting-started',
  name: 'Getting Started',
  line: 'Passes, slots, picking your party and packing.',
  subsections: [
    {
      id: '1.1',
      title: 'Trail passes and slots',
      screen: 'menu',
      setup: 'menu',
      steps: [
        [
          {
            text: 'This is your trail pass. Each player has their own. It keeps your hikes and everything you unlock. Click it to switch passes.',
            targets: ['pass-chip'],
            arrow: true,
          },
          {
            text: 'CONTINUE picks up your last hike. It shows once you have a hike going.',
            targets: ['menu-continue'],
            arrow: true,
          },
          {
            text: 'SINGLEPLAYER starts a new hike: pick Standard, then a trail slot.',
            targets: ['menu-single'],
            arrow: true,
          },
          {
            text: 'Your pass has {slots.count} trail slots. Each holds one hike. Pick a slot to continue its hike, or to start a new one there.',
            targets: ['slots'],
            view: 'slots',
          },
        ],
      ],
    },
    {
      id: '1.2',
      title: 'The hiker list',
      screen: 'select',
      setup: 'select',
      steps: [
        [
          {
            text: 'Every hiker is here. {keys.openFromStart} are open from the start.',
            targets: ['hiker-list'],
          },
          {
            text: 'ORDER sorts the list. GROUP BY puts the hikers in rows: by class, morale type, species, difficulty or family. SHOW LOCKED shows or hides the hikers you can’t pick yet.',
            targets: ['list-bar'],
            arrow: true,
          },
          {
            text: 'Each circle is a row. Click one to jump to it. × hides a row, and + brings it back.',
            targets: ['category-strip'],
            arrow: true,
          },
        ],
        [
          {
            text: 'Click a card to lift it. Then click its left or right side to turn it over.',
            targets: ['hiker-list', 'lifted-card'],
            wait: { kind: 'event', event: 'flipCard' },
          },
          {
            text: 'The back shows the hiker’s paths. PATHS on a card opens their Skill Trails, to look through.',
            targets: ['lifted-card'],
          },
        ],
      ],
    },
    {
      id: '1.3',
      title: 'Picking your party',
      screen: 'select',
      setup: 'select',
      steps: [
        [
          {
            text: 'Drag a card onto one of the four spots, or double-click it. Put a hiker in a spot.',
            targets: ['hiker-list', 'party-spots', 'lifted-card'],
            wait: { kind: 'event', event: 'placeHiker' },
          },
          {
            text: 'A hike takes up to {party.size} hikers. × on a spot takes that hiker out.',
            targets: ['party-spots'],
          },
          {
            text: 'The tabs on a hiker’s card pick the path they start on. Click a tab to change it.',
            targets: ['party-spots'],
          },
          {
            text: 'RANDOM fills the empty spots.',
            targets: ['random-button'],
            arrow: true,
          },
        ],
      ],
    },
    {
      id: '1.4',
      title: 'The Team Builder',
      screen: 'select',
      setup: 'select',
      steps: [
        [
          {
            text: 'The Team Builder picks a party by class. Click TEAM BUILDER.',
            targets: ['team-button'],
            arrow: true,
            wait: { kind: 'event', event: 'teamOpen' },
          },
          {
            text: 'YOUR TEAM at the top is a class for each spot. Under it are PRE-MADE and CUSTOM lineups. Click a lineup to copy it into YOUR TEAM.',
            targets: ['team-builder'],
          },
          {
            text: 'Drag a class from the bottom onto a spot to change a lineup. Drag it off to empty the spot. Your CUSTOM lineups are kept.',
            targets: ['team-classes'],
          },
          {
            text: 'Press PICK MY TEAM. Open hikers who fit the classes fill your party.',
            targets: ['team-builder'],
            wait: { kind: 'event', event: 'pickTeam' },
          },
          {
            text: 'Your party is in the spots. Each hiker starts on the path of their spot’s class.',
            targets: ['party-spots'],
          },
        ],
      ],
    },
    {
      id: '1.5',
      title: 'Locked hikers and keys',
      screen: 'select',
      setup: 'select',
      steps: [
        [
          {
            text: 'A dark card with a padlock is a Locked hiker: a key opens them on this pass. A WIP hiker isn’t finished yet and can’t be picked.',
            targets: ['hiker-list'],
          },
          {
            text: 'Press KEYS, click a Locked hiker, then press UNLOCK. Keys are free here; on your pass they come from the Trading Post.',
            targets: ['keys-button', 'hiker-list', 'unlock-ask'],
            arrow: true,
            wait: { kind: 'event', event: 'unlock' },
          },
          {
            text: 'That hiker can join your party now. Hikers unlocked in the tutorial aren’t kept.',
            targets: ['hiker-list'],
          },
        ],
      ],
    },
    {
      id: '1.6',
      title: 'Packing',
      screen: 'pack',
      setup: 'pack',
      steps: [
        [
          {
            text: 'Before the hike, the party packs with this scanner. It finds your starting items, then each hiker’s resources.',
            targets: ['pack-machine'],
          },
          {
            text: 'Press SCAN to scan. Then drag something from a screen onto a hiker, or click it and then the hiker.',
            targets: ['pack-machine', 'pack-party'],
            wait: { kind: 'event', event: 'pack' },
          },
          {
            text: 'With {party.size} hikers, the party takes {pack.items} items, with {pack.itemRespins} rescans. Then each hiker takes {pack.bundles} resource bundles, with {pack.bundleRespins} rescans of their own.',
            targets: ['pack-party'],
          },
          {
            text: 'When everyone has packed, START THE HIKE begins it.',
          },
        ],
      ],
    },
  ],
};
