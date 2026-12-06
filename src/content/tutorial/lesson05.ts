/** Lesson 5, Actions (49-tutorial-gallery-and-rewards.md, section 9.6). */
import type { TutLesson } from './types';

export const LESSON_5: TutLesson = {
  n: 5,
  id: 'actions',
  name: 'Actions',
  line: 'Scavenging, crafting, eating, items and rest.',
  subsections: [
    {
      id: '5.1',
      title: 'Work costs Energy',
      screen: 'game',
      setup: 'quiet',
      steps: [
        [
          {
            text: 'This is Mom’s action wheel. The badge on each button shows what it costs. Work costs Energy: Scavenge {scavenge.energy}, Craft {craft.energy}, Tend {tend.energy}. Moving costs Appetite.',
            targets: ['action-wheel'],
            arrow: true,
          },
          {
            text: 'A hatched, faded button can’t be used right now. The trailhead has no resource nodes, so Scavenge and Tend are hatched here. Point at any button to see what it does, or why it’s blocked.',
            targets: ['wheel-scavenge', 'wheel-tend'],
            arrow: true,
          },
        ],
      ],
    },
    {
      id: '5.2',
      title: 'Scavenging',
      screen: 'game',
      setup: 'work',
      steps: [
        [
          {
            text: 'Scavenging deals {scavenge.cards} cards from this tile’s nodes, face down. Flip them, then keep one. It uses the hiker’s action. Some traits let a hiker reroll a card.',
            targets: ['wheel-scavenge'],
            arrow: true,
          },
          {
            text: 'Press Scavenge on Mom’s wheel. Flip the cards, click one to pick it, then press Take.',
            targets: ['wheel-scavenge', 'scavenge-window'],
            arrow: true,
            wait: { kind: 'action', action: 'scavengeTake' },
          },
          {
            text: 'Taking a card lowered the biome’s Abundance. The lower it gets, the more cards come up Empty. It rises {abundance.night} each night.',
            targets: ['abundance'],
            arrow: true,
          },
        ],
      ],
    },
    {
      id: '5.3',
      title: 'Tending',
      screen: 'game',
      setup: 'tend',
      steps: [
        [
          {
            text: 'This is the biome’s Abundance, up to {abundance.max}. Tending raises it by {tend.abundance}. It costs {tend.energy} Energy, uses the action, and only works by day on a tile with resource nodes.',
            targets: ['abundance'],
            arrow: true,
          },
          {
            text: 'Press Tend on Mom’s wheel, then Tend.',
            targets: ['wheel-tend', 'confirm'],
            arrow: true,
            wait: { kind: 'action', action: 'tend', hiker: 'mom' },
          },
        ],
      ],
    },
    {
      id: '5.4',
      title: 'Crafting',
      screen: 'game',
      setup: 'craft',
      steps: [
        [
          {
            text: 'Crafting turns resources into an item. Pay a recipe, and {craft.cards} cards are dealt face down. Flip {craft.flips} of them, then keep one. It costs {craft.energy} Energy and uses the action.',
            targets: ['wheel-craft'],
            arrow: true,
          },
          {
            text: 'Press Craft on Mom’s wheel. Click a recipe in the book to fill the bench, press CRAFT, flip cards, then keep one.',
            targets: ['wheel-craft', 'craft-go', 'craft-window'],
            arrow: true,
            wait: { kind: 'action', action: 'craftTake' },
          },
          {
            text: 'Each item has a Quality from {quality.min} to {quality.max}: the higher, the better its numbers. A blueprint makes one exact item every time. Ranger stations sell blueprints, and a hiker can teach one to another on the same tile.',
            targets: ['craft-window'],
          },
        ],
      ],
    },
    {
      id: '5.5',
      title: 'Eating and drinking',
      screen: 'game',
      setup: 'food',
      steps: [
        [
          {
            text: 'Food restores Appetite, and drinks restore Energy. Eating or drinking doesn’t use the action. Each food has a few bites, and each click eats one.',
            targets: ['bag'],
            arrow: true,
          },
          {
            text: 'Mom is hungry. Click the Trail Mix in Mom’s bag to eat a bite.',
            targets: ['bag'],
            arrow: true,
            wait: { kind: 'action', action: 'eat', hiker: 'mom' },
          },
          {
            text: 'Mom’s Appetite went up. The Coffee gives Energy the same way. Dragging a food onto the hiker’s own frame eats it too.',
            targets: ['appetite-mom'],
            arrow: true,
          },
        ],
      ],
    },
    {
      id: '5.6',
      title: 'Items',
      screen: 'game',
      setup: 'items',
      steps: [
        [
          {
            text: 'Each hiker has {bag.slots} bag slots and {equip.slots} equipped slots: Body, Feet and Gear. Click clothes in the bag to put them on. Clothes wear down as they work.',
            targets: ['bag', 'equipped'],
            arrow: true,
          },
          {
            text: 'Tools have uses. The lights on a tool’s card count what’s left. Click a tool to use it.',
            targets: ['bag'],
          },
          {
            text: 'Give an item: drag it from Mom’s bag onto another hiker’s frame. Hikers can only give to someone on the same tile.',
            targets: ['bag', 'party-frames'],
            arrow: true,
            wait: { kind: 'action', action: 'give' },
          },
          {
            text: 'To drop an item for good, drag it onto the map and press DROP. Drag a resource onto the map to return it to nature for {abundance.return} Abundance. Each hiker carries up to {resources.max} resources.',
            targets: ['resources'],
            arrow: true,
          },
        ],
      ],
    },
    {
      id: '5.7',
      title: 'Rest',
      screen: 'game',
      setup: 'camp',
      steps: [
        [
          {
            text: 'At Night, Sleep is at the top of the wheel. Sleeping without a shelter gives {sleep.energy} Energy. In a shelter, it gives the shelter’s Energy.',
            targets: ['wheel-sleep'],
            arrow: true,
          },
          {
            text: 'This is Mom’s tent. Click a shelter in the bag to set it up on the hiker’s tile. Everyone on that tile sleeps in it, safe from the night event.',
            targets: ['shelter'],
            arrow: true,
          },
          {
            text: 'Keep Watch: the hiker stays up, and everyone on the tile is safe from the night event. A night without sleep costs {night.noSleepEnergy} Energy. Sit by the fire: with {fire.company} or more there, each gains {fire.morale} Morale.',
            targets: ['wheel-watch', 'wheel-fire'],
          },
          {
            text: 'Press Sleep on Mom’s wheel, then Sleep. SLEEP ALL puts everyone who hasn’t acted to sleep at once.',
            targets: ['wheel-sleep', 'confirm', 'sleep-all'],
            arrow: true,
            wait: { kind: 'action', action: ['sleep', 'sleepAll'] },
          },
        ],
      ],
    },
  ],
};
