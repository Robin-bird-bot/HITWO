/**
 * The nine ranger station themes (docs/design/06-ranger-stations.md, Nov 13).
 * Rocco runs two of them, so there are eight shopkeepers. Featured item names
 * match 03-items.md; Hot Cocoa and Lemonade aren't built, so they're left out.
 * Every line is a placeholder in the shopkeeper's voice; the first greeting is
 * the doc's quote.
 */
import type { StationTheme, StationThemeId } from '../engine/station/types';

const SOCKS = ['dogSocks', 'catSocks', 'soupSocks', 'sleepySocks', 'speedySocks'] as const;

/** Dr. Sckhunk's medical items, of any type (7-Up; Hot Cocoa and Lemonade if they get built). */
const DOCTOR = [
  'bandaid',
  'helloKittyBandaid',
  'bandages',
  'ointment',
  'healingSpray',
  'crutches',
  'medkit',
  'humidifier',
  'stuffedAnimal',
  'sevenUp',
  'hardhat',
  'pufferJacket',
  'harness',
  'medicTent',
] as const;

/** Bea-R-E-I's hiking gear: shoes, packs, sticks and tents. */
const HIKING_GEAR = [
  'hikingStick',
  'backpack',
  'fannyPack',
  'rainJacket',
  'flannel',
  'trailShoes',
  'joggingShoes',
  'hikingCrocs',
  'workBoots',
  'liftedBoots',
  'toeShoes',
  'tent',
  'hammock',
  'binoculars',
  'supplyMap',
  'campingLamp',
  'trailMix',
  'jerky',
  'bearSpray',
] as const;

/** Bearnes and Nobles: socks, XP items and scouting tools. */
const BOOKS = [
  ...SOCKS,
  'thinkingCap',
  'vrHeadset',
  'glasses',
  'scanner',
  'securityCamera',
  'minesweeper',
  'linescan',
  'radarScanner',
  'binoculars',
  'telescope',
] as const;

/**
 * The themes. Each shopkeeper's `scale`, `voice` and `letterMs` are first
 * guesses (36-phase-12b.md, sections 14 and 15). TODO(wyatt): scales Finn
 * [1.0], Ellie [1.48], Hoomhen Bean [1.26], Bearry [1.52], Rocco [1.25],
 * Dr. Sckhunk [1.26], the Businessman [1.7], Sleepy Wink [2.0]; letters
 * [32], [34], [36], [36], [24], [34], [30], [62] ms; Bearry's voice at
 * [0.9].
 */
export const STATION_THEMES: readonly StationTheme[] = [
  {
    id: 'finn',
    name: 'Fancy Finn’s Fashion Franchise',
    shopkeeper: { name: 'Finn', portrait: 'fancy-finn', scale: 1, voice: 'finn', letterMs: 32 },
    focus: { type: 'clothes' },
    blueprints: { type: 'clothes' },
    featured: [
      'fancyAttire',
      'cozySweater',
      'flannel',
      'pufferJacket',
      'rainJacket',
      'heavyJacket',
      'lightUpSkechers',
      'hikingCrocs',
      'discoHarness',
      'fannyPack',
      ...SOCKS,
      'clothingPatch',
    ],
    popup: {
      name: 'Fancy Finn’s Pop-Up',
      specialty: 'FASHION',
      greet: 'A pop-up! Out here! *wiggle* Only the fanciest for the trail!',
      restock: 'Fresh off the truck! New fits, still in the box! *wiggle*',
      color: '#C8403A',
    },
    lines: {
      greet: [
        'You came to MY shop?! *wiggle wiggle* Pets first, then shopping!',
        'Oh! Oh! Customers! *wiggle* Do you like my outfit? Do you like ME?',
        'Everything here is so fancy. Almost as fancy as me! *wiggle wiggle wiggle*',
      ],
      selling: 'Here’s what folks are paying this week! *wiggle* Pet me and I’ll tell you more!',
      ahead: 'Out there? Dress warm! And cute! Mostly cute. *wiggle*',
      bye: 'Come back soon! I’ll miss you SO much! *sad wiggle*',
    },
    placeholder: true,
  },
  {
    id: 'chefBear',
    name: 'Chef Bear’s Garbage Grill',
    shopkeeper: {
      name: 'Ellie',
      portrait: 'chef-bear-ellie',
      scale: 1.48,
      voice: 'ellie',
      letterMs: 34,
    },
    focus: { type: 'food' },
    blueprints: { type: 'food' },
    featured: [
      'hotlipsPizzaStick',
      'dominosPizza',
      'rotisserieChicken',
      'mysteryMeat',
      'meatballSoup',
      'fishAndChips',
      'costcoSample',
      'oldSpaghettiFactory',
      'dogFood',
      'pukedNuggets',
    ],
    popup: {
      name: 'Chef Bear’s Grill-to-Go',
      specialty: 'FOOD',
      greet: 'Fresh off the grill! Mostly fresh. Some grill.',
      restock: 'New batch! Hot off the grill. Careful, it’s still sizzling.',
      color: '#D9822B',
    },
    lines: {
      greet: [
        'WELCOME!!! TRY THE DIRT!!! IT’S FRESH TODAY!!!',
        'HUNGRY?!? I GOT PLASTIC!!! I GOT NUGGETS!!! ONE OF THOSE IS FOOD!!!',
        'EAT SOMETHING!!! YOU LOOK SKINNY!!! HAVE A BOTTLE CAP!!!',
      ],
      selling: 'THIS IS WHAT’S HOT THIS WEEK!!! NOT AS HOT AS MY GRILL!!!',
      ahead: 'PACK SNACKS!!! LOTS OF SNACKS!!! DIRT COUNTS AS A SNACK!!!',
      bye: 'BYE!!! COME BACK HUNGRY!!!',
    },
    placeholder: true,
  },
  {
    id: 'wink',
    name: 'Sleepy Wink’s Pillow Fort',
    shopkeeper: { name: 'Wink', portrait: 'sleepy-wink', scale: 2, voice: 'wink', letterMs: 62 },
    focus: { type: 'shelter' },
    blueprints: { type: 'shelter' },
    featured: [
      'hammock',
      'tent',
      'cabin',
      'hostel',
      'yurt',
      'pajamas',
      'sleepySocks',
      'campingLamp',
      'coffee',
    ],
    favoredTrinkets: ['energySerum'],
    popup: {
      name: 'Sleepy Wink’s Nap Stop',
      specialty: 'COMFORT',
      greet: 'Mmm… you woke me. Buy something soft. Then let me sleep.',
      restock: 'Mmm… new stuff. I put it out in my sleep. Probably.',
      color: '#8E7CC3',
    },
    lines: {
      greet: [
        'Zzz... welcome... zzz... tents in the back... zzzhonk...',
        'Zzz... mmh... pillows... are free... zzz... no they’re not... zzz...',
        'Zzzhonk... just... take what you need... zzz... leave caps... zzz...',
      ],
      selling: 'Zzz... prices... somewhere... zzz... on the... zzzhonk...',
      ahead: 'Zzz... sleep before you go... zzz... sleep after... zzz...',
      bye: 'Zzz... g’night... zzz...',
    },
    placeholder: true,
  },
  {
    id: 'businessman',
    name: 'Serious Businessman’s Sophisticated Selection',
    shopkeeper: {
      name: 'The Businessman',
      portrait: 'serious-businessman',
      arm: 'serious-businessman-arm',
      scale: 1.7,
      voice: 'business',
      letterMs: 30,
    },
    focus: { type: 'tool' },
    blueprints: { type: 'tool' },
    featured: [
      'swissArmyKnife',
      'telescope',
      'droneCamera',
      'securityCamera',
      'radarScanner',
      'walkieTalkie',
      'paver',
      'wheelbarrow',
      'industrialFertilizer',
      'planter',
    ],
    popup: {
      name: 'Serious Businessman’s Satellite Office',
      specialty: 'BUSINESS',
      greet: 'I’ve opened a satellite office. Very serious. Very portable.',
      restock: 'Fresh inventory, shipped overnight. Very serious.',
      color: '#2F4A6E',
    },
    lines: {
      greet: [
        'I’m a businessman. This is serious business. I am being extremely serious right now.',
        'Welcome to my place of business. I do business here. Seriously.',
        'Please keep your voices down. Business is happening.',
      ],
      selling: 'These are the market figures. I calculated them seriously.',
      ahead: 'The trail ahead is a serious matter. I would know. I’m a businessman.',
      bye: 'This concludes our business. It was serious. Goodbye.',
    },
    placeholder: true,
  },
  {
    id: 'roccoBoutique',
    name: 'Rocco Raccoon’s “Borrowed” Boutique',
    shopkeeper: {
      name: 'Rocco',
      portrait: 'rocco-raccoon',
      scale: 1.25,
      voice: 'rocco',
      letterMs: 24,
    },
    focus: { usedOrLost: true },
    blueprints: { any: true },
    featured: [],
    popup: {
      name: 'Rocco’s “Borrowed” Pop-Up',
      specialty: '“FOUND” GOODS',
      greet: 'Don’t ask where it came from. It came from the trail.',
      restock: 'New stock. Don’t ask. It fell off a trail.',
      color: '#6B7A70',
    },
    lines: {
      greet: [
        'It fell off a backpack. Totally legal.',
        'Don’t ask where I got it. I found it. Everything here was found.',
        'Hey, that looks just like the one you lost! What a coincidence.',
      ],
      selling: 'Here’s what’s moving this week. Don’t tell anyone where you heard it.',
      ahead: 'Lots of backpacks out there. Keep an eye on yours. Heh.',
      bye: 'Pleasure doing business. Check your pockets on the way out. Kidding!',
    },
    placeholder: true,
  },
  {
    id: 'roccoResale',
    name: 'Rocco Raccoon’s Random Resale',
    shopkeeper: {
      name: 'Rocco',
      portrait: 'rocco-raccoon',
      scale: 1.25,
      voice: 'rocco',
      letterMs: 24,
    },
    focus: { any: true },
    blueprints: { any: true },
    featured: [],
    mystery: true,
    // Every station has 6 bundles now (44-phase-12g.md, section 9.2); Rocco's can be packs.
    bundles: { packs: true },
    popup: {
      name: 'Rocco’s Random Pop-Up',
      specialty: 'MYSTERIES',
      greet: 'Mystery goods! Even I don’t know what’s in them!',
      restock: 'Fresh mystery goods! Even more mysterious than the last ones!',
      color: '#7A4E9E',
    },
    lines: {
      greet: [
        'Step right up! What’s in the box? Even I don’t know, and I put it there!',
        'Mystery deals! Every card a surprise. Some of them good surprises.',
        'No peeking. Peeking costs extra.',
      ],
      selling: 'Here’s what folks are paying. That part’s not a mystery.',
      ahead: 'What’s ahead? A mystery! Like everything else here. Heh.',
      bye: 'No refunds! Come again!',
    },
    placeholder: true,
  },
  {
    id: 'drSckhunk',
    name: 'Doctor Sckhunk’s Support Service',
    shopkeeper: {
      name: 'Dr. Sckhunk',
      portrait: 'doctor-sckhunk',
      scale: 1.26,
      voice: 'sckhunk',
      letterMs: 34,
    },
    focus: { items: DOCTOR },
    blueprints: { items: DOCTOR },
    featured: DOCTOR,
    popup: {
      name: 'Dr. Sckhunk’s Trailside Clinic',
      specialty: 'MEDICINE',
      greet: 'Trailside checkup! Say ahh. Now buy a bandage.',
      restock: 'Fresh supplies off the truck! Doctor’s orders: buy something.',
      color: '#3E9C8F',
    },
    lines: {
      greet: [
        'Okay, kiddo, say ‘ahh.’ Brave hiker! You get a sticker.',
        'Come in, come in. Nothing scary here. Just a quick checkup, kiddo.',
        'Oh! You startled me. So sorry about the smell. Sticker?',
      ],
      selling: 'Here’s what folks are paying this week, kiddo. Nice and calm.',
      ahead: 'Stay warm, drink water, and wear your helmet. Doctor’s orders, kiddo.',
      bye: 'All done! You were very brave. Take two stickers.',
    },
    placeholder: true,
  },
  {
    id: 'bearEI',
    name: 'Bea-R-E-I',
    shopkeeper: {
      name: 'Hoomhen Bean',
      portrait: 'bear-e-i',
      scale: 1.26,
      voice: 'bear',
      letterMs: 36,
    },
    focus: { items: HIKING_GEAR },
    blueprints: { items: HIKING_GEAR },
    featured: HIKING_GEAR,
    popup: {
      name: 'Bea-R-E-I Trail Outpost',
      specialty: 'HIKING GEAR',
      greet: 'Outpost open, hoomhen. Normal hoomhen stuff. Out here.',
      restock: 'New hoomhen stuff, fresh off the truck. Very normal.',
      color: '#5A8F3C',
    },
    lines: {
      greet: [
        'Be careful out there, fellow hoomhens. Lotta bears around. Big ones. Not me, though.',
        'Welcome, fellow hoomhen. I am also a hoomhen. Look at my nametag.',
        'Need bear spray? Not for me. For the other bears. The real ones.',
      ],
      selling: 'Here’s what hoomhens are paying this week. Normal hoomhen prices.',
      ahead: 'Bears up ahead, probably. Watch out. Not me. Other ones.',
      bye: 'Stay safe, hoomhen. Roar. I mean, goodbye.',
    },
    placeholder: true,
  },
  {
    id: 'bearnes',
    name: 'Bearnes and Nobles',
    shopkeeper: {
      name: 'Bearry',
      portrait: 'bearnes-and-nobles',
      scale: 1.52,
      voice: 'bear',
      voiceRate: 0.9,
      letterMs: 36,
    },
    focus: { items: BOOKS },
    blueprints: { items: BOOKS },
    featured: BOOKS,
    favoredTrinkets: ['diploma', 'textbook', 'instructionManual'],
    popup: {
      name: 'Bearnes and Nobles Book Cart',
      specialty: 'BOOKS',
      greet: 'Quiet, please. The book cart is open.',
      restock: 'New arrivals. Shh. Browse quietly.',
      color: '#1F5A44',
    },
    lines: {
      greet: [
        'Shh. Socks are in Fiction. Wisdom is in Nonfiction.',
        'Shh. Welcome. Please whisper. There’s a book for that, you know.',
        'Shh. Lost? I recommend a map. Or a memoir about being lost.',
      ],
      selling: 'Shh. Here are this week’s prices. Read them quietly.',
      ahead: 'Shh. The next chapter is wilder. Bring a good book.',
      bye: 'Shh. Return your books on time. And your socks.',
    },
    placeholder: true,
  },
];

export const STATION_THEME_BY_ID: Readonly<Record<StationThemeId, StationTheme>> =
  Object.fromEntries(STATION_THEMES.map((t) => [t.id, t])) as Record<StationThemeId, StationTheme>;
