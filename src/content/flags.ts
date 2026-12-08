/**
 * The flags (55-medium-fixes-caps-and-the-shop.md, section 18.1): pixel
 * flags of 12 × 8 art pixels, from the mock's `FLAGS`
 * (docs/mockups/dec7c/tools/zzMock.tsx). The leader plants the equipped one
 * at the summit, and the group on every tile where they beat a challenge
 * (18.2). Prices are in `BALANCE.cosmetics.flags.price`.
 *
 * Each design is 8 rows of 12 letters, top row first; a letter is a color in
 * `FLAG_PALETTE`, except two that are filled in when the flag is drawn:
 * - `r`: the party's color (the leader's);
 * - `b`: the pass's color.
 */

export type FlagId =
  | 'partyColor'
  | 'trailPass'
  | 'pine'
  | 'jollyRoger'
  | 'checkered'
  | 'sunrise'
  | 'mountain'
  | 'bearPaw'
  | 'rainbow';

export interface FlagDef {
  id: FlagId;
  name: string;
  /** 8 rows of 12 letters (FLAG_PALETTE, with `r` and `b` filled in). */
  px: readonly string[];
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
];

export const FLAG_BY_ID: Readonly<Record<FlagId, FlagDef>> = Object.fromEntries(
  FLAGS.map((f) => [f.id, f]),
) as Record<FlagId, FlagDef>;

export const isFlagId = (id: string): id is FlagId => id in FLAG_BY_ID;
