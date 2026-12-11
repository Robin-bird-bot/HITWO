/**
 * The flags (55-medium-fixes-caps-and-the-shop.md, section 18.1): pixel
 * flags of 12 × 8 art pixels, from the mock's `FLAGS`
 * (docs/mockups/dec7c/tools/zzMock.tsx), and eighteen more after Rainbow
 * (56-custom-black-diamond-and-shop.md, section 20; new-flags.ts.txt), three
 * of them animated, and four you unlock (58-hikers-unlocks-and-crafters.md,
 * section 16; unlock-flags.ts.txt), three of them animated, and two more
 * from Black Diamond (59-injuries-slots-and-black-diamond.md, section 13;
 * dec10-colors-and-flags.ts.txt): the Double Black Diamond and the animated
 * Nightmare Conqueror. The leader
 * plants the equipped one at the summit, and the group on every tile where
 * they beat a challenge (18.2). Prices are in `BALANCE.cosmetics.flags.price`.
 *
 * Each design is 8 rows of 12 letters, top row first; a letter is a color in
 * `FLAG_PALETTE`, except two that are filled in when the flag is drawn:
 * - `r`: the party's color (the leader's player color, moving if it's animated);
 * - `b`: the pass's color.
 */
import type { ShopUnlockId } from './unlocks';

export type FlagId =
  | 'partyColor'
  | 'trailPass'
  | 'pine'
  | 'jollyRoger'
  | 'checkered'
  | 'sunrise'
  | 'mountain'
  | 'bearPaw'
  | 'rainbow'
  | 'cherries'
  | 'pride'
  | 'sunflower'
  | 'moonAndStars'
  | 'clover'
  | 'snowflake'
  | 'heart'
  | 'smiley'
  | 'campfire'
  | 'fish'
  | 'american'
  | 'canadian'
  | 'swiss'
  | 'german'
  | 'mexican'
  | 'fiery'
  | 'tieDye'
  | 'icy'
  | 'goldenFlag'
  | 'diamondFlag'
  | 'blackDiamondFlag'
  | 'doubleBlackDiamondFlag'
  | 'nightmareConquerorFlag'
  | 'prismaticFlag';

/**
 * An animated flag (56-custom-black-diamond-and-shop.md, section 20): each
 * pixel's color moves by time (`ui/cosmetics/flagMotion.ts`), at the summit
 * and on beaten tiles (and in the shop). Its `px` is its still look, under
 * reduced motion.
 */
export type FlagAnim =
  'fiery' | 'tieDye' | 'icy' | 'goldFlag' | 'diamondFlag' | 'prismFlag' | 'nightmareFlag';

export interface FlagDef {
  id: FlagId;
  name: string;
  /** 8 rows of 12 letters (FLAG_PALETTE, with `r` and `b` filled in). */
  px: readonly string[];
  /** How it moves; none: still. */
  anim?: FlagAnim;
  /** Earned before it can be bought (58, section 16): what the pass must unlock. */
  unlock?: ShopUnlockId;
}

/** A flag's cloth: 12 × 8 art pixels. */
export const FLAG_W = 12;
export const FLAG_H = 8;

/** The flag everyone owns: today's look (the leader's color with a light spot). */
export const DEFAULT_FLAG: FlagId = 'partyColor';

/** The letter for the party's (leader's) color, and for the pass's color. */
export const PARTY_LETTER = 'r';
export const PASS_LETTER = 'b';

export const FLAG_PALETTE: Readonly<Record<string, string>> = {
  K: '#1d1a22',
  W: '#fff6e4',
  G: '#2E6B45',
  g: '#9aa3ab',
  D: '#5a5f66',
  B: '#7ac8ff',
  O: '#E8743B',
  Y: '#FFD35A',
  P: '#5B3A8A',
  L: '#C9A6F0',
  R: '#7A4A2A',
  C: '#F2DDB4',
  '1': '#FFB6DC',
  '2': '#FFD9A8',
  '3': '#FFF2A0',
  '4': '#B5F5D8',
  '5': '#A9DCFF',
  '6': '#CDB8FF',
  '7': '#E8B8FF',
  '8': '#FFC8E6',
  // The new flags' colors (56, section 20; new-flags.ts.txt).
  a: '#D8283C',
  c: '#8E1626',
  e: '#4FA84A',
  f: '#8FD47A',
  h: '#E40303',
  i: '#FF8C00',
  j: '#FFED00',
  k: '#008026',
  l: '#004DFF',
  m: '#750787',
  n: '#1E2A5A',
  o: '#F6E7A8',
  p: '#F7C531',
  q: '#5A3A1E',
  s: '#8EC9F0',
  t: '#E2452B',
  u: '#FF9B2F',
  v: '#2F6FB8',
  x: '#E0364F',
  y: '#FF9EBB',
  z: '#2E8B48',
  w: '#2B5D8C',
  // The flags you unlock (58, section 16; unlock-flags.ts.txt).
  A: '#E9B84A',
  E: '#B9851F',
  F: '#FFF1B0',
  H: '#BFE6FF',
};

export const FLAGS: readonly FlagDef[] = [
  {
    id: 'partyColor',
    name: 'Party Color',
    px: [
      'rrrrrrrrrrrr',
      'rrrrrrrrrrrr',
      'rrrrWWrrrrrr',
      'rrrrWWrrrrrr',
      'rrrrrrrrrrrr',
      'rrrrrrrrrrrr',
      'rrrrrrrrrrrr',
      'rrrrrrrrrrrr',
    ],
  },
  {
    id: 'trailPass',
    name: 'Trail Pass',
    px: [
      'bbbbbbbbbbbb',
      'bbWbbbbbbbbb',
      'bWWWbbbbbbbb',
      'bbWbbbbbbbbb',
      'WWWWWWWWWWWW',
      'bbbbbbbbbbbb',
      'bbbbbbbbbbbb',
      'bbbbbbbbbbbb',
    ],
  },
  {
    id: 'pine',
    name: 'Pine',
    px: [
      'GGGGGWGGGGGG',
      'GGGGWWWGGGGG',
      'GGGWWWWWGGGG',
      'GGGGWWWGGGGG',
      'GGGWWWWWGGGG',
      'GGWWWWWWWGGG',
      'GGGGGWGGGGGG',
      'GGGGGWGGGGGG',
    ],
  },
  {
    id: 'jollyRoger',
    name: 'Jolly Roger',
    px: [
      'KKKKKKKKKKKK',
      'KKKKWWWWKKKK',
      'KKKWWWWWWKKK',
      'KKKWKWWKWKKK',
      'KKKKWWWWKKKK',
      'KWWKWKKWKWWK',
      'KKKWWKKWWKKK',
      'KWWKKKKKKWWK',
    ],
  },
  {
    id: 'checkered',
    name: 'Checkered',
    px: [
      'KKWWKKWWKKWW',
      'KKWWKKWWKKWW',
      'WWKKWWKKWWKK',
      'WWKKWWKKWWKK',
      'KKWWKKWWKKWW',
      'KKWWKKWWKKWW',
      'WWKKWWKKWWKK',
      'WWKKWWKKWWKK',
    ],
  },
  {
    id: 'sunrise',
    name: 'Sunrise',
    px: [
      'OOOOOOOOOOOO',
      'OOOOOOOOOOOO',
      'OOOOOYYOOOOO',
      'OOOYYYYYYOOO',
      'OOYYYYYYYYOO',
      'PPPPPPPPPPPP',
      'PLPPPPLPPPPL',
      'PPPPPPPPPPPP',
    ],
  },
  {
    id: 'mountain',
    name: 'Mountain',
    px: [
      'BBBBBBBBBBBB',
      'BBBBBWBBBBBB',
      'BBBBWWWBBBBB',
      'BBBWWgWWBBBB',
      'BBWggggWWBBB',
      'BWggDgggWWBB',
      'WggDDDgggWWB',
      'ggDDDDDggggg',
    ],
  },
  {
    id: 'bearPaw',
    name: 'Bear Paw',
    px: [
      'RRRRRRRRRRRR',
      'RRRCRRRRCRRR',
      'RCRRRRRRRRCR',
      'RRRRCCCCRRRR',
      'RRRCCCCCCRRR',
      'RRRCCCCCCRRR',
      'RRRRCCCCRRRR',
      'RRRRRRRRRRRR',
    ],
  },
  {
    id: 'rainbow',
    name: 'Rainbow',
    px: [
      '111111111111',
      '222222222222',
      '333333333333',
      '444444444444',
      '555555555555',
      '666666666666',
      '777777777777',
      '888888888888',
    ],
  },
  // The new flags (56-custom-black-diamond-and-shop.md, section 20), after Rainbow.
  {
    id: 'cherries',
    name: 'Cherries',
    px: [
      'WWWWWWWWWWWW',
      'WWWWWWReefWW',
      'WWWWWRWReWWW',
      'WWWWRWWWRWWW',
      'WWaRaWWaRaWW',
      'WaWaaWWaWaaW',
      'WaaacWWaaacW',
      'WWccWWWWccWW',
    ],
  },
  {
    id: 'pride',
    name: 'Pride',
    px: [
      'hhhhhhhhhhhh',
      'iiiiiiiiiiii',
      'jjjjjjjjjjjj',
      'jjjjjjjjjjjj',
      'kkkkkkkkkkkk',
      'kkkkkkkkkkkk',
      'llllllllllll',
      'mmmmmmmmmmmm',
    ],
  },
  {
    id: 'sunflower',
    name: 'Sunflower',
    px: [
      'ssssspssssss',
      'sssppppspsss',
      'ssppqqqppsss',
      'sspqqqqqppss',
      'sppqqqqqpsss',
      'ssppqqqppsss',
      'sssppepppsss',
      'eeeeeeeeeeee',
    ],
  },
  {
    id: 'moonAndStars',
    name: 'Moon and Stars',
    px: [
      'nnnnnnnnnWnn',
      'nnnooonnnnnn',
      'nnooonnnnnnW',
      'nnoonnnnWnnn',
      'nnoonnnnnnnn',
      'nnooonnnnnWn',
      'nnnooonnWnnn',
      'nWnnnnnnnnnn',
    ],
  },
  {
    id: 'clover',
    name: 'Clover',
    px: [
      'WWWWWWWWWWWW',
      'WWWzzWWzzWWW',
      'WWzzzzzzzzWW',
      'WWWzzffzzWWW',
      'WWzzzzzzzzWW',
      'WWWzzWWzzWWW',
      'WWWWWWzWWWWW',
      'WWWWWWWzWWWW',
    ],
  },
  {
    id: 'snowflake',
    name: 'Snowflake',
    px: [
      'vvvvvWvvvvvv',
      'vvvWvWvWvvvv',
      'vvvvWWWvvvvv',
      'vWWWWWWWWWvv',
      'vvvvWWWvvvvv',
      'vvvWvWvWvvvv',
      'vvvvvWvvvvvv',
      'vvvvvvvvvvvv',
    ],
  },
  {
    id: 'heart',
    name: 'Heart',
    px: [
      'yyyyyyyyyyyy',
      'yyxxyyyxxyyy',
      'yxxWxyxxxxyy',
      'yxxxxxxxxxyy',
      'yyxxxxxxxyyy',
      'yyyxxxxxyyyy',
      'yyyyxxxyyyyy',
      'yyyyyxyyyyyy',
    ],
  },
  {
    id: 'smiley',
    name: 'Smiley',
    px: [
      'ssssYYYYssss',
      'sssYYYYYYsss',
      'ssYYKYYKYYss',
      'ssYYKYYKYYss',
      'ssYYYYYYYYss',
      'ssYKYYYYKYss',
      'sssYKKKKYsss',
      'ssssYYYYssss',
    ],
  },
  {
    id: 'campfire',
    name: 'Campfire',
    px: [
      'nnnnnnnnnnnn',
      'nnnnnunnnnnn',
      'nnnnuunnnnnn',
      'nnnutuunnnnn',
      'nnnuttjunnnn',
      'nnnutjjtunnn',
      'nnRRRRRRRRnn',
      'nnnRnnnnRnnn',
    ],
  },
  {
    id: 'fish',
    name: 'Fish',
    px: [
      'ssssssssssss',
      'ssssssssssss',
      'sssssOOOsssO',
      'sssOOOOOOsOO',
      'ssOOKOOOOOOs',
      'sssOOOOOOsOO',
      'sssssOOOsssO',
      'wwwwwwwwwwww',
    ],
  },
  {
    id: 'american',
    name: 'American',
    px: [
      'nWnWnaaaaaaa',
      'nnWnnWWWWWWW',
      'nWnWnaaaaaaa',
      'nnnnnWWWWWWW',
      'aaaaaaaaaaaa',
      'WWWWWWWWWWWW',
      'aaaaaaaaaaaa',
      'WWWWWWWWWWWW',
    ],
  },
  {
    id: 'canadian',
    name: 'Canadian',
    px: [
      'aaaWWWWWWaaa',
      'aaaWWaaWWaaa',
      'aaaWaaaaWaaa',
      'aaaaaaaaaaaa',
      'aaaWaaaaWaaa',
      'aaaWWaaWWaaa',
      'aaaWWaaWWaaa',
      'aaaWWWWWWaaa',
    ],
  },
  {
    id: 'swiss',
    name: 'Swiss',
    px: [
      'aaaaaaaaaaaa',
      'aaaaaWWaaaaa',
      'aaaaaWWaaaaa',
      'aaaWWWWWWaaa',
      'aaaWWWWWWaaa',
      'aaaaaWWaaaaa',
      'aaaaaWWaaaaa',
      'aaaaaaaaaaaa',
    ],
  },
  {
    id: 'german',
    name: 'German',
    px: [
      'KKKKKKKKKKKK',
      'KKKKKKKKKKKK',
      'KKKKKKKKKKKK',
      'hhhhhhhhhhhh',
      'hhhhhhhhhhhh',
      'hhhhhhhhhhhh',
      'pppppppppppp',
      'pppppppppppp',
    ],
  },
  {
    id: 'mexican',
    name: 'Mexican',
    px: [
      'kkkkWWWWhhhh',
      'kkkkWWWWhhhh',
      'kkkkWWWWhhhh',
      'kkkkWqqWhhhh',
      'kkkkWqqWhhhh',
      'kkkkWzzWhhhh',
      'kkkkWWWWhhhh',
      'kkkkWWWWhhhh',
    ],
  },
  {
    id: 'fiery',
    name: 'Fiery',
    anim: 'fiery',
    px: [
      'nnnnnnnnnnnn',
      'nnnnunnnnunn',
      'nnnuunnnuunn',
      'nunttunuttun',
      'uuttjtuttjtu',
      'utjjjjtjjjjt',
      'ttjjjjjjjjtt',
      'tttttttttttt',
    ],
  },
  {
    id: 'tieDye',
    name: 'Tie Dye',
    anim: 'tieDye',
    px: [
      'llkkkkkkllmh',
      'kjjiiijjkklm',
      'jiihhhhijkll',
      'jihmlWWijkkl',
      'ihhmlWWijklm',
      'iihmlkkkkllm',
      'jihhmmlllmmh',
      'kjiihhhhhhii',
    ],
  },
  {
    id: 'icy',
    name: 'Icy',
    anim: 'icy',
    px: [
      'ssBBsWsBBsss',
      'sBWBsssBWBss',
      'ssBssWsssBsW',
      'sssWWWWWsssB',
      'BssssWsssBss',
      'BWBssWssBWBs',
      'sBsssssssBss',
      'ssssWsssssss',
    ],
  },
  // The four you unlock (58-hikers-unlocks-and-crafters.md, section 16).
  {
    id: 'goldenFlag',
    name: 'Golden',
    unlock: 'goldenFlag',
    anim: 'goldFlag',
    px: [
      'AAAAAAAAAAAA',
      'AAAAAFFAAAAA',
      'AAAAAFFAAAAA',
      'AAFFFFFFFFAA',
      'AAAFFFFFFAAA',
      'AAAAFFFFAAAA',
      'AAAFFAAFFAAA',
      'EEEEEEEEEEEE',
    ],
  },
  {
    id: 'diamondFlag',
    name: 'Diamond',
    unlock: 'diamondFlag',
    anim: 'diamondFlag',
    px: [
      'HHHHHHHHHHHH',
      'HHHHBWWBHHHH',
      'HHHBWWWWBHHH',
      'HHBWWWWWWBHH',
      'HHHBWWWWBHHH',
      'HHHHBWWBHHHH',
      'HHHHHBBHHHHH',
      'HHHHHHHHHHHH',
    ],
  },
  {
    id: 'blackDiamondFlag',
    name: 'Black Diamond',
    unlock: 'blackDiamondFlag',
    px: [
      'WWWWWWWWWWWW',
      'WWWWWKKWWWWW',
      'WWWWKKKKWWWW',
      'WWWKKKKKKWWW',
      'WWWKKKKKKWWW',
      'WWWWKKKKWWWW',
      'WWWWWKKWWWWW',
      'WWWWWWWWWWWW',
    ],
  },
  // Two more from Black Diamond (59-injuries-slots-and-black-diamond.md, section 13).
  {
    id: 'doubleBlackDiamondFlag',
    name: 'Double Black Diamond',
    unlock: 'doubleBlackDiamondFlag',
    px: [
      'WWWWWWWWWWWW',
      'WWWWWWWWWWWW',
      'WWKWWWWWWKWW',
      'WKKKWWWWKKKW',
      'KKKKKWWKKKKK',
      'WKKKWWWWKKKW',
      'WWKWWWWWWKWW',
      'WWWWWWWWWWWW',
    ],
  },
  {
    id: 'nightmareConquerorFlag',
    name: 'Nightmare Conqueror',
    unlock: 'nightmareConquerorFlag',
    anim: 'nightmareFlag',
    // The still look: a black cloth, a white peak with a red inside, fire along the bottom.
    px: [
      'KKKKKKKKKKKK',
      'KKKKKWKKKKKK',
      'KKKKWaWKKKKK',
      'KKKWaaaWKKKK',
      'KKWaaaaaWKKK',
      'KWaaaaaaaWKK',
      'auttauttautt',
      'ccaacccaacca',
    ],
  },
  {
    id: 'prismaticFlag',
    name: 'Prismatic',
    unlock: 'prismaticFlag',
    anim: 'prismFlag',
    px: [
      'hhiijjkkllmm',
      'hiijjkkllmmh',
      'iijjkkllmmhh',
      'ijjkkllmmhhi',
      'jjkkllmmhhii',
      'jkkllmmhhiij',
      'kkllmmhhiijj',
      'kllmmhhiijjk',
    ],
  },
];

export const FLAG_BY_ID: Readonly<Record<FlagId, FlagDef>> = Object.fromEntries(
  FLAGS.map((f) => [f.id, f]),
) as Record<FlagId, FlagDef>;

export const isFlagId = (id: string): id is FlagId => id in FLAG_BY_ID;

/** The flag a shop unlock opens, if it's a flag. */
export const flagOfUnlock = (id: string): FlagDef | undefined => FLAGS.find((f) => f.unlock === id);
