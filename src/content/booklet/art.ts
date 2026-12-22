/**
 * The booklet's cut-outs (78-the-booklet.md, section 10; 81, section 4.5):
 * Wyatt's art from his four sheets, cut into 76 pieces (the originals in assets/booklet/cutouts/,
 * these at most 640 px on the long side in public/assets/booklet/). The sizes
 * are the files', so a cut-out's width follows from the height it's drawn at.
 * A test checks this list matches the folder.
 */
import { asset } from '../../config/assets';

export const BOOK_ART_SIZES = {
  'acorn-cap': { w: 244, h: 209 },
  backpack: { w: 487, h: 414 },
  bear: { w: 506, h: 337 },
  'black-diamond-sign': { w: 640, h: 492 },
  boots: { w: 496, h: 375 },
  'camp-stove-green': { w: 640, h: 388 },
  'camp-stove-red': { w: 549, h: 322 },
  campfire: { w: 617, h: 630 },
  'campfire-friends': { w: 640, h: 466 },
  cards: { w: 309, h: 274 },
  'cat-in-box': { w: 451, h: 490 },
  'cat-lying': { w: 640, h: 339 },
  'cat-man': { w: 337, h: 368 },
  'cat-shades': { w: 496, h: 434 },
  'cat-shocked': { w: 266, h: 291 },
  'cat-tabby': { w: 391, h: 421 },
  'cat-thumbs-down': { w: 322, h: 356 },
  'cat-thumbs-up': { w: 504, h: 420 },
  chef: { w: 577, h: 633 },
  climber: { w: 322, h: 640 },
  compass: { w: 403, h: 528 },
  coyote: { w: 265, h: 339 },
  dice: { w: 264, h: 243 },
  'doge-shades': { w: 251, h: 358 },
  'fire-tower': { w: 446, h: 587 },
  forager: { w: 479, h: 593 },
  'golden-key': { w: 237, h: 258 },
  'grumpy-dog': { w: 380, h: 445 },
  'hiker-poles': { w: 350, h: 507 },
  'hiker-woman': { w: 353, h: 582 },
  'injured-kid': { w: 596, h: 560 },
  'key-unlock': { w: 287, h: 212 },
  lantern: { w: 220, h: 388 },
  'map-bright': { w: 616, h: 520 },
  'map-compass': { w: 627, h: 537 },
  'map-topo': { w: 640, h: 529 },
  moon: { w: 305, h: 306 },
  moose: { w: 381, h: 324 },
  osprey: { w: 396, h: 337 },
  padlock: { w: 213, h: 305 },
  'peak-flag': { w: 464, h: 427 },
  'peak-small-flag': { w: 344, h: 295 },
  pines: { w: 351, h: 373 },
  'produce-bag': { w: 333, h: 438 },
  raccoon: { w: 441, h: 313 },
  'rain-cloud': { w: 640, h: 608 },
  'ranger-1': { w: 187, h: 573 },
  'ranger-2': { w: 186, h: 572 },
  'ranger-3': { w: 197, h: 573 },
  'ranger-hat': { w: 332, h: 514 },
  ribbon: { w: 239, h: 348 },
  rock: { w: 410, h: 361 },
  'samoyed-sitting': { w: 270, h: 452 },
  'samoyed-standing': { w: 368, h: 412 },
  seamstress: { w: 615, h: 640 },
  signpost: { w: 375, h: 358 },
  'sleeping-woman': { w: 342, h: 640 },
  'slot-777': { w: 425, h: 467 },
  'slot-hearts': { w: 445, h: 505 },
  'smug-dog': { w: 390, h: 430 },
  snowflake: { w: 531, h: 580 },
  stump: { w: 250, h: 390 },
  'summit-climber': { w: 640, h: 377 },
  sun: { w: 606, h: 582 },
  'teddy-bear': { w: 297, h: 324 },
  tent: { w: 624, h: 417 },
  thermos: { w: 157, h: 254 },
  trophy: { w: 325, h: 507 },
  'trophy-watercolor': { w: 359, h: 534 },
  'walkie-hand': { w: 279, h: 300 },
  'walkie-orange': { w: 210, h: 357 },
  'water-bottle': { w: 198, h: 308 },
  'wind-cloud': { w: 640, h: 496 },
  wolf: { w: 381, h: 342 },
  woodworker: { w: 640, h: 639 },
  wordmark: { w: 349, h: 602 },
} as const satisfies Readonly<Record<string, { w: number; h: number }>>;

export type BookArtId = keyof typeof BOOK_ART_SIZES;

export const BOOK_ART_IDS = Object.keys(BOOK_ART_SIZES) as BookArtId[];

/** A cut-out's file. */
export const bookArt = (id: BookArtId): string => asset(`booklet/${id}.webp`);

/** Cut-outs on no page (81, section 4.4), for Wyatt to swap in by name. */
export const SPARE_ART: readonly BookArtId[] = [
  'camp-stove-red',
  'golden-key',
  'slot-hearts',
  'stump',
  'trophy-watercolor',
];
