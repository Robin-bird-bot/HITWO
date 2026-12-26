/**
 * The minigame framework (Phase 10.8, docs/design/10-minigames.md). Every
 * challenge minigame is described the same way, so the Minigame testing tab
 * and real challenges share one set of parts: the pop-up, the party GPS and
 * the game itself. Nothing here knows about runs or saves.
 *
 * Every minigame plays on a 4:3 screen, laid out at 1280 × 960 (the turned
 * GPS). Anything the player places or moves can be dragged, with mouse or
 * touch, and tap, then tap always works too (Nov 24 follow-up).
 */
import type { PlayerColorId } from '../content/playerColors';
import type { CoopKind } from './coop';
import type { OnlineWay } from './online';

/** A hiker in a minigame: who, and their color (their portrait ring and their figure). */
export interface MinigameHiker {
  id: string;
  name: string;
  /** Their color's still shade (a hike's or the Gallery's: their spot's player color). */
  color: string;
  /**
   * Their spot's player color (58-hikers-unlocks-and-crafters.md, section 19),
   * when they have one: an animated color moves (`useMinigameColor`).
   */
  colorId?: PlayerColorId;
  /** The id their minigame art uses (hiker-<art>-100.png): Grandpa Wink is "wink". */
  art: string;
  /**
   * The resources they carry, by resource id, for games that take things
   * (Raccoon Shuffle). In the testing tab it's a made-up pack (`testPack`).
   */
  pack?: Readonly<Partial<Record<string, number>>>;
  /** The items they carry, for Prepare (20-challenge-popup.md, section 4). */
  items?: readonly { uid: string; itemId: string; usesLeft?: number; durability?: number }[];
  /** Their voice's recordings (36-phase-12b.md, section 10), or none. */
  voice?: 'man' | 'woman' | 'dog' | 'cat' | 'plush';
  /** A Plush hiker: no Appetite (Raccoon Shuffle steals Morale instead). */
  plush?: true;
}

/**
 * How a minigame ended, for every hiker: who passed and who failed
 * (`wording`), and the round is 0. (The "safe" and "hit" wording was
 * Bearrels', removed Nov 26; nothing uses it now.)
 */
export interface MinigameResult {
  safe: string[];
  /** The order the hikers played in, from Line up (Fluff Armor needs it). */
  order?: string[];
  hit: { hikerId: string; round: number }[];
  /** "2 passed, 1 failed" (every game now), or the old "1 safe, 2 hit". */
  wording?: 'safe-hit' | 'passed-failed';
  /** The hiker who earned +1 Energy (Find the Path: the first one through). Shown only in test mode for now. */
  energy?: string;
  /** Hits each hiker took (Dodge): "Mom: 1 hit". Every hit will count for the challenge's effect later. */
  hits?: Record<string, number>;
  /** Won with no life lost (Dodge): the Untouchable stamp (74-stamps-daily-and-pass-and-play.md, section 3.4). */
  clean?: true;
  /** What each hiker pays (shown on the results card; applied once challenges run from tiles). */
  pays?: Record<string, Pay>;
  /**
   * A passing challenge (docs/design/14-minigames-trail-blocks.md, section 1):
   * who moves onto the tile, who goes back, and whether the challenge stays
   * on the tile (face up) because nobody got past.
   */
  passing?: { moveOn: string[]; goBack: string[]; stays: boolean };
  /**
   * What each hiker won (the opportunity games, 47-opportunities-and-new-challenges.md,
   * section 5.4). Everyone takes part, so everyone "passes"; the engine gives these.
   */
  wins?: Record<string, Win>;
  /**
   * Hikers who went over the edge (Coastal Cliff, 47 section 8.6): they failed,
   * but stay on the tile and get a Fall instead of the punishment.
   */
  fell?: string[];
  /**
   * Resources a challenge's hikers picked up and keep, by id, one each
   * (Abandoned Ranger Station's, 48-hikers-games-and-gallery.md, section 6.4).
   */
  found?: Record<string, string[]>;
}

/**
 * An item a game wins, rolled by the engine: any item, a Tier III one, a
 * shelter, a tool, clothing item or blueprint, a Trail Mix, an item of
 * the card's tier (Hiker Dice's: 49-tutorial-gallery-and-rewards.md, section 5.3),
 * or one a tier above it (Cocoa Counter's top prize: 53, section 18).
 */
export type ItemPrize = 'any' | 'tier3' | 'shelter' | 'gear' | 'trailMix' | 'ofTier' | 'tierUp';

/** A condition a game gives (Citro Tub’s Energized, Inspired and Happy). */
export interface WinCondition {
  id: string;
  length: number;
  unit: 'phases' | 'days';
  /** Energized's stacks (Citro Tub's bottles; 77-new-hikers-citro-tub-and-sounds.md, section 6.3). */
  stacks?: number;
}

/** What a hiker won in an opportunity game. */
export interface Win {
  /** Resources by id, one each. */
  resources?: string[];
  energy?: number;
  appetite?: number;
  morale?: number;
  /** Caps go to the party purse. */
  caps?: number;
  items?: ItemPrize[];
  /** The Quality of the items of the card's tier won (Cairn Stacker's Big prize; 50, section 4). */
  itemQuality?: number;
  /**
   * The tier of the `tierUp` items won (Cocoa Counter's top prize; 53, section 18): the
   * card's tier + 1, Tier IV at most. The engine holds it to that.
   */
  itemTier?: number;
  /** Party XP (Cocoa Counter's top prize). */
  xp?: number;
  conditions?: WinCondition[];
  /** Resources the game took as a stake (Snake Slots' spins), by id, one each. */
  paid?: string[];
}

/** A cost: energy, resources lost at random, resources taken (by id), and conditions gained. */
export interface Pay {
  energy?: number;
  /** Raccoon Shuffle's stat cards (42-phase-12e.md, section 2). */
  appetite?: number;
  morale?: number;
  resources?: number;
  /** Resources taken, by id, one each (Raccoon Shuffle: what the raccoon stole). */
  stolen?: string[];
  conditions?: string[];
  /** Fly Swatter: the flies that landed (47-opportunities-and-new-challenges.md, section 1.3). */
  flies?: number;
}

/**
 * One setting on the testing tab and the Minigame Gallery's MORE SETTINGS.
 * `dev`: a developer switch (hitboxes, tuning helpers), shown
 * only in dev mode (50-gallery-mode-fixes-and-new-looks.md, section 1.3).
 */
export type MinigameSetting = MinigameSettingKind & { dev?: true };

type MinigameSettingKind =
  | {
      kind: 'range';
      id: string;
      label: string;
      min: number;
      max: number;
      default: number;
      /** Under the stepper ("3 to 6"). */
      hint: string;
    }
  | {
      kind: 'choice';
      id: string;
      label: string;
      options: readonly number[];
      /** What each option's button says (Tier: I, II, III), when not the number. */
      labels?: readonly string[];
      default: number;
      hint: string;
    }
  | {
      /**
       * A number in a range, or "auto" (the tier's or the default value,
       * `autoValue`, shown in the hint). Stepping below the minimum gives Auto,
       * or Off first when the setting can be switched off (`off`: timers).
       */
      kind: 'autoRange';
      id: string;
      label: string;
      min: number;
      max: number;
      step?: number;
      autoValue: number;
      hint: string;
      off?: boolean;
    }
  | {
      /** A few named options, such as Auto, On and Off ("Auto" uses the tier's value). */
      kind: 'pick';
      id: string;
      label: string;
      /** Every option it can ever have (a remembered value outside these goes back to the default). */
      options: readonly { id: string; label: string }[];
      default: string;
      hint?: string;
      /** Shown as a dropdown instead of a row of buttons (long lists: Dodge's Animal and Attack). */
      menu?: boolean;
      /**
       * The options right now, when they follow other settings (Dodge's Attack
       * follows the Animal and the Tier). A disabled one is
       * shown greyed out; a value not open right now plays and shows as the default.
       */
      optionsFor?(settings: MinigameSettings): readonly PickOption[];
    }
  | {
      /** The art style: a few named looks for the same game (testing only for now). */
      kind: 'style';
      id: string;
      label: string;
      options: readonly { id: string; label: string }[];
      default: string;
    }
  | {
      kind: 'hikers';
      id: string;
      label: string;
      min: number;
      max: number;
      default: readonly string[];
    };

/** One option of a pick setting that follows other settings. */
export interface PickOption {
  id: string;
  label: string;
  disabled?: boolean;
}

/** A minigame's settings, by setting id: numbers, a style id, and the hikers picked. */
export type MinigameSettingValue = number | string | readonly string[];
export type MinigameSettings = Record<string, MinigameSettingValue>;

/**
 * The kinds of minigame (docs/design/13-minigames-puzzles-2.md, section 5;
 * Rhythm since 30-quick-minigames.md, for Fallen Branch): the testing tab
 * lists the games under these, in this order.
 */
export type MinigameCategory =
  | 'move'
  | 'puzzle'
  | 'memory'
  | 'search'
  | 'reaction'
  | 'rhythm'
  | 'luck'
  | 'opportunity'
  | 'together';

export const CATEGORIES: readonly { id: MinigameCategory; name: string }[] = [
  { id: 'move', name: 'Movement and dodging' },
  { id: 'puzzle', name: 'Puzzle and logic' },
  { id: 'memory', name: 'Memory' },
  { id: 'search', name: 'Search' },
  { id: 'reaction', name: 'Reaction and timing' },
  { id: 'rhythm', name: 'Rhythm' },
  { id: 'luck', name: 'Guess and luck' },
  // The opportunity games (47-opportunities-and-new-challenges.md, section 6): nobody fails; each hiker wins things.
  { id: 'opportunity', name: 'Opportunities' },
  // The co-op games (89-co-op-games.md, section 2): 2 to 4 players, each on their own device.
  { id: 'together', name: 'Together' },
];

/**
 * Challenge tiers I to V (docs/design/15-challenge-tiers.md). Tiers I to III
 * bring in new challenges; IV and V are harder versions of Tier III.
 */
export type Tier = 1 | 2 | 3 | 4 | 5;
export const TIERS: readonly Tier[] = [1, 2, 3, 4, 5];
export const TIER_LABELS: Readonly<Record<Tier, string>> = {
  1: 'I',
  2: 'II',
  3: 'III',
  4: 'IV',
  5: 'V',
};
export const isTier = (v: unknown): v is Tier => (TIERS as readonly unknown[]).includes(v);

/** Any tier number as its label, I to V (kept in range). */
export const tierLabel = (n: number): string =>
  TIER_LABELS[Math.max(1, Math.min(5, Math.round(n))) as Tier];

/** A minigame as data: what the testing tab lists and the pop-up names. */
export interface MinigameInfo {
  id: string;
  name: string;
  /** Where the testing tab lists it. */
  category: MinigameCategory;
  /** The base game it's a skin of (Barrels, Snake…). */
  baseGame: string;
  /** One line on how it plays. */
  description: string;
  /** Playable now, or listed as "coming soon". */
  status: 'ready' | 'soon';
  /** The hikers set their order first (Line up) when 2 or more play. */
  lineUp?: boolean;
  /**
   * At Line up each hiker can SIT OUT: they don't play and can't lose
   * anything (Hiker Dice, 49-tutorial-gallery-and-rewards.md, section 5.4).
   */
  sitOut?: true;
  /**
   * An opportunity listed under another category (Hiker Dice: Guess and
   * luck): its pop-up says OPPORTUNITY, and nobody fails.
   */
  opportunity?: true;
  /**
   * A 3, 2, 1, GO! after Line up, the game sitting still until GO
   * (59-injuries-slots-and-black-diamond.md, section 4): the move and
   * reaction games, Fallen Branch, the search games and the real-time
   * opportunities.
   */
  countIn?: true;
  /**
   * Everyone plays at the same time (the count-in says EVERYONE AT ONCE);
   * without it, hikers play one after another ({NAME} GOES FIRST).
   */
  atOnce?: true;
  /**
   * How it runs in pass and play (72-pass-and-play.md, section 7):
   * `together` side by side as today, `turns` one hiker at a time with each
   * player's hikers together, or `time` one control for the party with the
   * game's length split between the players (`src/minigames/coop.ts`).
   */
  coop: CoopKind;
  /**
   * How it plays on several devices (88-minigames-online.md; the ways are in
   * `src/minigames/online.ts`). A game without it is watched.
   */
  online?: OnlineWay;
  /** A co-op game (89-co-op-games.md): only for this many players, on their own devices. */
  players?: readonly [number, number];
  /**
   * A game with a card of its own that pair tiles can hold too (TLC Needed:
   * 98-new-games.md, section 8). On one device, or with one player's hikers,
   * one player has all of it; with more it's a co-op game, with jobs by place.
   */
  pairs?: true;
  /**
   * What each place in line does in a co-op game, by how many play: Line up
   * shows it, one row a player. A game without it has no jobs to share out.
   */
  jobs?(players: number): readonly string[];
  /**
   * Online, Line up also asks who goes in and who watches the cameras
   * (Abandoned Ranger Station: 96-online-movement-games.md, section 3.1).
   */
  roles?: true;
  settings: readonly MinigameSetting[];
  /** A note for the testing tab, shown under the hikers when it applies (Rock Climb with 5 or 6 hikers). */
  note?(settings: MinigameSettings): string | null;
}

/** A co-op game (89): it needs two players or more. */
export const isCoopGame = (info: Pick<MinigameInfo, 'players'>): boolean =>
  !!info.players && info.players[0] > 1;

/** An opportunity game: listed under Opportunities, or marked as one (Hiker Dice). */
export const isOpportunityGame = (info: Pick<MinigameInfo, 'category' | 'opportunity'>): boolean =>
  info.category === 'opportunity' || !!info.opportunity;
