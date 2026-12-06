/** Lesson 7, Challenges and Opportunities (49-tutorial-gallery-and-rewards.md, section 9.6). */
import type { TutLesson } from './types';

export const LESSON_7: TutLesson = {
  n: 7,
  id: 'challenges',
  name: 'Challenges and Opportunities',
  line: 'Cards, tiers, minigames and rewards.',
  subsections: [
    {
      id: '7.1',
      title: 'Card spaces',
      screen: 'game',
      setup: 'cards',
      steps: [
        [
          {
            text: 'Most tiles hold a card, face down. Landing on one turns it over: a challenge to pass, or an opportunity.',
            targets: ['next-tiles:mom'],
          },
          {
            text: 'Special spaces show an icon. A Choice space deals two challenges, and the party picks one. The legend in the map tools lists every kind.',
            targets: ['map-tools'],
            arrow: true,
          },
          {
            text: 'Move Mom onto a tile next to the trailhead.',
            targets: ['token-mom', 'action-wheel', 'next-tiles:mom', 'move-pop'],
            arrow: true,
            wait: { kind: 'action', action: 'move', hiker: 'mom' },
          },
          {
            text: 'The card turns over. Its tier, I to V, says how hard it is, and tiers go up as the hike goes on.',
            targets: ['card-reveal', 'challenge-popup'],
            free: true,
          },
        ],
      ],
    },
    {
      id: '7.2',
      title: 'The challenge pop-up',
      screen: 'game',
      setup: 'challenge',
      steps: [
        [
          {
            text: 'Click the card to open the challenge.',
            targets: ['card-reveal'],
            free: true,
            wait: { kind: 'event', event: 'cardOpen' },
          },
          {
            text: 'The banner says who’s in it: everyone on the tile. HOW TO PLAY says what to do. IF YOU FAIL shows what each hiker loses if they don’t pass.',
            targets: ['popup-who', 'popup-how', 'popup-fail'],
          },
          {
            text: 'PREPARE cards make the game easier. Click an empty slot, pick what to pay with, then who gets it. Nothing is spent until START.',
            targets: ['prepare', 'challenge-popup'],
            arrow: true,
            wait: { kind: 'event', event: 'prepare' },
          },
          {
            text: 'Some challenges also have SKIP IT. Fill it, and the party gets past without playing.',
            targets: ['challenge-popup'],
          },
        ],
      ],
    },
    {
      id: '7.3',
      title: 'Playing the game',
      screen: 'game',
      setup: 'challenge',
      steps: [
        [
          {
            text: 'Open the card and press START. With more than one hiker, Line up comes first: drag the cards to set the order. The game plays on the TrailMate, one hiker’s turn at a time.',
            targets: ['card-reveal', 'challenge-popup'],
            free: true,
            wait: { kind: 'action', action: 'resolveMinigameChallenge' },
          },
          {
            text: 'Each hiker who passes gains {xp.passPerTier} XP for each tier. Each hiker who fails pays what IF YOU FAIL said.',
          },
        ],
      ],
    },
    {
      id: '7.4',
      title: 'Challenge and extreme spaces',
      screen: 'game',
      setup: 'crates',
      steps: [
        [
          {
            text: 'A challenge space is a tier harder. An extreme space is {extreme.minTiers} or more tiers harder. Pass one, and the party opens reward crates.',
            targets: ['crates'],
          },
          {
            text: 'There are {crates.base} crates, plus {crates.perHiker} for each other hiker who passed, and {crates.extreme} more on an extreme space. Each hiker picks one in turn: click a crate.',
            targets: ['crates'],
            free: true,
            wait: { kind: 'action', action: 'pickCrate' },
          },
          {
            text: 'Once everyone has picked, press CONTINUE to open them.',
            targets: ['crates'],
            free: true,
          },
        ],
      ],
    },
    {
      id: '7.5',
      title: 'Opportunities',
      screen: 'game',
      setup: 'opportunity',
      steps: [
        [
          {
            text: 'An opportunity is a game for prizes. Nobody fails it: each hiker keeps what they win, and can use each opportunity once. Click the card to open it.',
            targets: ['card-reveal'],
            free: true,
            wait: { kind: 'event', event: 'cardOpen' },
          },
          {
            text: 'Press START to play Hiker Dice. At Line up, a hiker can SIT OUT and skip it. Some opportunities are just a button: press it for each hiker, then DONE.',
            targets: ['challenge-popup'],
            free: true,
            wait: { kind: 'action', action: ['resolveMinigameOpportunity', 'closeOpportunity'] },
          },
        ],
      ],
    },
  ],
};
