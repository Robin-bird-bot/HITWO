/**
 * The Gallery's rules (48-hikers-games-and-gallery.md, section 10): its tabs,
 * the Minigame Gallery's grid of tiles and its type chips, the tier mode, and
 * a game page's sliders. Pure, so it can be tested without a page.
 *
 * - **The grid** (50-gallery-mode-fixes-and-new-looks.md, section 1.2): a
 *   tile per card and per version that plays differently
 *   (`minigames/galleryTiles.ts`), open once seen on the pass; dev mode
 *   opens every tile.
 * - **Sliders:** the bars the pop-up shows. A bar moves when its id is one of
 *   the game's number settings and the bar follows that setting; it drags
 *   between its lowest and highest at any tier.
 */
import { CARDS } from '../../content/challenges';
import { DEFAULT_PLAYER_COLORS, type PlayerColorId } from '../../content/playerColors';
import { VERSION_SETTINGS } from '../../content/posters';
import type { ChallengeDef } from '../../engine/challenges/types';
import { defaultSettings } from '../../minigames/catalog';
import {
  DODGE_CREATURES,
  COOP_TILES,
  GALLERY_TILES,
  TILE_FAMILIES,
  tierSettings,
  tileOpen,
  tileSettings,
  tileVersion,
  type GalleryTile,
  type TileRecord,
} from '../../minigames/galleryTiles';
import { spotHiker } from '../../minigames/hikers';
import { PASS_AND_PLAY } from '../../minigames/coopTest';
import { POPUPS } from '../../minigames/popups';
import type { Bar, BarKind } from '../../minigames/popups/types';
import { posterFor, type PosterSize } from '../reveal/posterPath';
import {
  CATEGORIES,
  isCoopGame,
  TIERS,
  type MinigameCategory,
  type MinigameHiker,
  type MinigameInfo,
  type MinigameSetting,
  type MinigameSettings,
  type Tier,
} from '../../minigames/types';

/** The chooser's choices (49, section 1.1; Past Hikes: 51, section 1.3). */
export type GalleryTab = 'minigames' | 'stamps' | 'art' | 'past';
/** The Gallery window's tabs: the Minigames have their own mode (50, section 1), Past Hikes its own window. */
export type GalleryWindowTab = Exclude<GalleryTab, 'minigames' | 'past'>;

/** The tier mode when the Gallery opens (Claude's call: Tier I). */
export const TIER_MODE_START: Tier = 1;

/**
 * The Gallery window's tabs (10.1). The Minigames have their own mode since
 * Dec 6 (50-gallery-mode-fixes-and-new-looks.md, section 1), so the window
 * keeps Stamps (74, section 3.8; Patches before Dec 20) and the Art wall (49, section 1.2).
 */
export const GALLERY_TABS: readonly { id: GalleryWindowTab; label: string; soon?: true }[] = [
  { id: 'stamps', label: 'STAMPS' },
  { id: 'art', label: 'ART' },
];

// ── The grid ─────────────────────────────────────────────────────────────────

/** A type's chip, or the Dodge chip after Movement (52, section 1.3). */
export type Chip = 'all' | MinigameCategory | 'dodge';

/** Each type's chip (10.2). */
const CHIP_LABELS: Readonly<Record<MinigameCategory, string>> = {
  move: 'MOVEMENT',
  puzzle: 'PUZZLE',
  memory: 'MEMORY',
  search: 'SEARCH',
  reaction: 'REACTION',
  rhythm: 'RHYTHM',
  luck: 'LUCK',
  opportunity: 'OPPORTUNITIES',
  together: 'TOGETHER',
};

/** Everything the grid shows: the games, then the co-op ones (88, section 8). */
export const GRID_TILES: readonly GalleryTile[] = [...GALLERY_TILES, ...COOP_TILES];

/** On a co-op game's tile without a Play Together link, or with the toggle off (88, section 8). */
export const TOGETHER_TO_TRY = 'PLAY TOGETHER TO TRY';

export interface ChipView {
  id: Chip;
  label: string;
  count: number;
}

/** Dodge's versions: the Dodge chip's tiles, and nowhere else (52, section 1.3). */
const inDodge = (t: GalleryTile): boolean => t.family === 'dodge';

/**
 * ALL, then each type that has tiles, with how many tiles each holds (locked
 * ones too), and the Dodge chip after Movement with every Dodge version.
 */
export function chips(tiles: readonly GalleryTile[] = GRID_TILES): ChipView[] {
  const main = tiles.filter((t) => !inDodge(t));
  const dodge = tiles.filter(inDodge).length;
  return [
    { id: 'all', label: 'ALL', count: main.length },
    ...CATEGORIES.flatMap((c): ChipView[] => {
      const count = main.filter((t) => t.category === c.id).length;
      return [
        ...(count > 0 ? [{ id: c.id, label: CHIP_LABELS[c.id], count }] : []),
        ...(c.id === 'move' && dodge > 0
          ? [{ id: 'dodge' as const, label: 'DODGE', count: dodge }]
          : []),
      ];
    }),
  ];
}

export interface GridTile {
  tile: GalleryTile;
  /** Seen on a hike, or dev mode: its still and name show. Otherwise a silhouette and "???". */
  unlocked: boolean;
  /** A co-op game with nobody to play it with: greyed, and it says so. */
  needsFriends?: true;
}

export interface GridSection {
  /** A family's header (DODGE, CROSSING…); none for the single tiles. */
  label?: string;
  tiles: GridTile[];
}

/**
 * The grid under a chip (50, section 1.2): the chip's single tiles first,
 * then each family under its small header, so the big families don't bury
 * the rest. Empty sections are left out. Dodge is one tile in Movement and
 * ALL; the Dodge chip has its versions, in the creature picker's order
 * (52, section 1.3).
 */
export function gridSections(
  chip: Chip,
  record: TileRecord,
  dev: boolean,
  tiles: readonly GalleryTile[] = GRID_TILES,
  /** PLAY TOGETHER is on, with a link up. */
  together = false,
): GridSection[] {
  const grid = (tile: GalleryTile): GridTile =>
    isCoopGame(tile.info)
      ? { tile, unlocked: true, ...(together ? {} : { needsFriends: true as const }) }
      : { tile, unlocked: tileOpen(tile, record, dev) };
  if (chip === 'dodge') {
    const order = (t: GalleryTile) => DODGE_CREATURES.findIndex((c) => c.tileKey === t.key);
    const versions = tiles.filter(inDodge).sort((a, b) => order(a) - order(b));
    return versions.length ? [{ tiles: versions.map(grid) }] : [];
  }
  const shown = tiles
    .filter((t) => !inDodge(t) && (chip === 'all' || t.category === chip))
    .map(grid);
  return [
    { tiles: shown.filter((g) => !g.tile.family) },
    ...TILE_FAMILIES.map((f) => ({
      label: f.label,
      tiles: shown.filter((g) => g.tile.family === f.id),
    })),
  ].filter((s) => s.tiles.length > 0);
}

// ── A game's page ────────────────────────────────────────────────────────────

/** A setting a slider can drag: a number. */
type NumberSetting = Extract<MinigameSetting, { kind: 'range' | 'autoRange' | 'choice' }>;

const numberSetting = (info: MinigameInfo, id: string): NumberSetting | undefined => {
  const s = info.settings.find((x) => x.id === id);
  return s && (s.kind === 'range' || s.kind === 'autoRange' || s.kind === 'choice') ? s : undefined;
};

/** The settings without one of them, so a bar reads its tier's value. */
const without = (settings: MinigameSettings, id: string): MinigameSettings => {
  const rest = { ...settings };
  delete rest[id];
  return rest;
};

const barOf = (info: MinigameInfo, settings: MinigameSettings, id: string): Bar | undefined =>
  POPUPS[info.id]?.bars(settings).find((b) => b.id === id);

export interface Slider {
  id: string;
  label: string;
  kind: BarKind;
  /** It drags; otherwise it shows the tier's value and stays. */
  moves: boolean;
  min: number;
  max: number;
  step: number;
  /** A choice setting's values: the slider stops only on these. */
  stops?: readonly number[];
  value: number;
  /** The bar's length (the most at any tier), for the bar drawn under it. */
  full: number;
  display?(v: number): string;
}

/** The value a setting has when a slider leaves it alone: Auto, or the tier's value. */
function tierValue(info: MinigameInfo, settings: MinigameSettings, id: string): number | undefined {
  return barOf(info, without(settings, id), id)?.base;
}

/**
 * Whether a bar follows its setting: set to each end of the setting's range,
 * the bar reads it back. (A level bar shows the tier, not the setting, so it
 * stays: Camp Cleanup's SPEED is a level; its setting is cells a second.)
 */
function follows(info: MinigameInfo, settings: MinigameSettings, s: NumberSetting): boolean {
  const ends = s.kind === 'choice' ? [s.options[0], s.options.at(-1)] : [s.min, s.max];
  return ends.every(
    (v) => v !== undefined && barOf(info, { ...settings, [s.id]: v }, s.id)?.value === v,
  );
}

/**
 * The game's bars as sliders (10.2), from the page's settings. Each drags
 * between its lowest and highest at any tier; one that's the same at every
 * tier drags over its setting's own range (Claude's call: otherwise there'd be
 * nothing to drag).
 */
export function sliders(info: MinigameInfo, settings: MinigameSettings): Slider[] {
  const popup = POPUPS[info.id];
  if (!popup) return [];
  // A line that lists (Rafting's THINGS) isn't a slider.
  const bars = popup.bars(settings).filter((bar) => bar.list === undefined);
  return bars.map((bar) => {
    const setting = numberSetting(info, bar.id);
    const still: Slider = {
      id: bar.id,
      label: bar.label,
      kind: bar.kind,
      moves: false,
      min: bar.value,
      max: bar.value,
      step: 1,
      value: bar.value,
      full: bar.max,
      ...(bar.display ? { display: bar.display } : {}),
    };
    if (!setting || !follows(info, settings, setting)) return still;
    const atTiers = TIERS.map((t) => tierValue(info, { ...settings, tier: t }, bar.id)).filter(
      (v): v is number => typeof v === 'number',
    );
    let min = Math.min(...atTiers);
    let max = Math.max(...atTiers);
    const own =
      setting.kind === 'choice'
        ? { min: Math.min(...setting.options), max: Math.max(...setting.options) }
        : { min: setting.min, max: setting.max };
    if (!(max > min)) ({ min, max } = own);
    min = Math.max(min, own.min);
    max = Math.min(max, own.max);
    if (!(max > min)) return still;
    const stops =
      setting.kind === 'choice' ? setting.options.filter((o) => o >= min && o <= max) : undefined;
    return {
      ...still,
      moves: true,
      min,
      max,
      step: setting.kind === 'autoRange' ? (setting.step ?? 1) : 1,
      ...(stops ? { stops } : {}),
      value: Math.max(min, Math.min(max, bar.value)),
      full: Math.max(bar.max, max),
    };
  });
}

/** A value a slider can hold: in its range, on its step (or its nearest stop). */
export function snap(slider: Slider, v: number): number {
  if (slider.stops?.length) {
    return slider.stops.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a));
  }
  if (v >= slider.max) return slider.max;
  if (v <= slider.min) return slider.min;
  const n = Math.round((v - slider.min) / slider.step);
  return Math.min(slider.max, +(slider.min + n * slider.step).toFixed(4));
}

/** Drags a slider: its setting takes the value. A slider that doesn't move changes nothing. */
export function setSlider(
  info: MinigameInfo,
  settings: MinigameSettings,
  id: string,
  v: number,
): MinigameSettings {
  const slider = sliders(info, settings).find((s) => s.id === id);
  if (!slider?.moves) return settings;
  return { ...settings, [id]: snap(slider, v) };
}

/** RESET: every slider back to the tier's value (Auto, where the setting has it). */
export function resetSliders(info: MinigameInfo, settings: MinigameSettings): MinigameSettings {
  let out = settings;
  for (const slider of sliders(info, settings)) {
    if (!slider.moves) continue;
    const setting = numberSetting(info, slider.id);
    if (setting?.kind === 'autoRange') {
      out = { ...out, [slider.id]: 'auto' };
    } else {
      const v = tierValue(info, out, slider.id);
      out = typeof v === 'number' ? { ...out, [slider.id]: v } : out;
    }
  }
  return out;
}

/** The page at another tier: the sliders go to that tier's values. */
export function atTier(
  info: MinigameInfo,
  settings: MinigameSettings,
  tier: Tier,
): MinigameSettings {
  return resetSliders(info, { ...settings, tier });
}

/** The settings a game's page opens with: the tier mode's tier, every slider at its value. */
export function pageSettings(
  info: MinigameInfo,
  tier: Tier,
  remembered?: MinigameSettings,
): MinigameSettings {
  return atTier(info, { ...(remembered ?? defaultSettings(info)) }, tier);
}

/** A slider whose setting differs from the tier's: RESET has something to do. */
export const changed = (info: MinigameInfo, settings: MinigameSettings): boolean =>
  JSON.stringify(resetSliders(info, settings)) !== JSON.stringify(settings);

// ── PLAY ─────────────────────────────────────────────────────────────────────

/**
 * A tile's poster: its version's, else its card's, else the card's old art or
 * the placeholder. The grid's tiles draw the thumb (71-phone-select-and-audit.md,
 * section 2); a game's page, the full poster.
 */
export function tilePoster(
  tile: GalleryTile,
  tier: Tier,
  size: PosterSize = 'full',
): string | undefined {
  const card = tile.cardId ? (CARDS[tile.cardId] as ChallengeDef | undefined) : undefined;
  return card ? posterFor(card, tileVersion(tile, tier), size) : undefined;
}

/** The most hikers the Gallery plays with (`gallery:pick:line`: 1 to 4). */
export const MOST_HIKERS = 4;

/**
 * The hikers picked on Who's Playing? (50, section 1.1), as they play: in
 * their spots' colors (the pass's player colors, in spot order: 56 section
 * 19.5 and 58 section 19), as in a run, so an animated one moves. Up to 4,
 * each once.
 */
export function galleryHikers(
  ids: readonly string[],
  colors: readonly PlayerColorId[] = DEFAULT_PLAYER_COLORS,
): MinigameHiker[] {
  return [...new Set(ids)].slice(0, MOST_HIKERS).map((id, i) => spotHiker(id, i, colors));
}

/** The settings a tile's page opens with: the tile's, at the tier mode's tier, every slider at its value. */
export function tilePageSettings(
  tile: GalleryTile,
  tier: Tier,
  remembered?: MinigameSettings,
): MinigameSettings {
  return atTier(tile.info, tileSettings(tile, tier, defaultSettings(tile.info), remembered), tier);
}

/** A tile's page at another tier: that tier's version (Lost Trail's fog), and its sliders. */
export function tileAtTier(
  tile: GalleryTile,
  settings: MinigameSettings,
  tier: Tier,
): MinigameSettings {
  return atTier(tile.info, { ...settings, ...tierSettings(tile, tier) }, tier);
}

/**
 * The settings MORE SETTINGS shows (50, section 1.3): everyone gets the
 * game's own; dev mode adds the developer switches (`dev`: hitboxes and tuning
 * helpers) and the settings that make a tile what it is (Dodge's
 * animal, Crossing's version, the Eagle's version: the tiles pick those), so
 * Woods Monster and Mixed Crossing stay a click away there. The tier is on
 * the page; the hikers are the picked ones. PASS AND PLAY is last on every
 * game (72-pass-and-play.md, section 7.4).
 */
export function moreSettings(tile: GalleryTile, dev: boolean): MinigameSetting[] {
  const own = new Set<string>([...Object.keys(tile.settings), ...VERSION_SETTINGS]);
  return [
    ...tile.info.settings.filter(
      (s) => s.id !== 'tier' && s.kind !== 'hikers' && (dev || (!s.dev && !own.has(s.id))),
    ),
    // Pass and play's switch (72, section 7.4).
    PASS_AND_PLAY,
  ];
}

// ── Who's Playing? ───────────────────────────────────────────────────────────

/**
 * A click on Who's Playing? (52, section 1.1): picks the hiker, or unpicks
 * one (the rest renumber). At 4 picked, another pick does nothing (`full`).
 */
export function togglePick(
  picks: readonly string[],
  id: string,
): { picks: string[]; full: boolean } {
  if (picks.includes(id)) return { picks: picks.filter((p) => p !== id), full: false };
  if (picks.length >= MOST_HIKERS) return { picks: [...picks], full: true };
  return { picks: [...picks, id], full: false };
}

/** The footer's words (`gallery:pick:count`): 3 PICKED: FINN · ELLIE · MOM. */
export function pickedWords(names: readonly string[]): string {
  if (!names.length) return 'NOBODY PICKED YET';
  return `${names.length} PICKED: ${names.map((n) => n.toUpperCase()).join(' · ')}`;
}

/** A creature not met yet, on Dodge's page (`gallery:dodge:locked`). */
export const CREATURE_LOCKED = 'Meet it on the trail to play it here.';

// ── Where the grid was ───────────────────────────────────────────────────────

/**
 * Where the minigames window was (52, section 1.2), kept in the Gallery
 * mode for the session: coming back from a page, a game or Who's Playing?
 * puts the grid back. EXIT forgets it. The tier mode and Dodge's creature
 * (its tile's poster) are kept the same way (Claude's call).
 */
export interface GridPlace {
  chip: Chip;
  scrollTop: number;
  /** The tile last opened, focused again. */
  focusKey: string | null;
  tier: Tier;
  /** Dodge's creature picked last (`DODGE_CREATURES` id), or none yet. */
  creature: string | null;
  /** PLAY TOGETHER (88, section 8): with a link up, PLAY starts a game for everyone in it. */
  together: boolean;
}

export const START_PLACE: GridPlace = {
  chip: 'all',
  scrollTop: 0,
  focusKey: null,
  tier: TIER_MODE_START,
  creature: null,
  together: true,
};
