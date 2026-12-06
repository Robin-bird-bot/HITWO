/**
 * The Gallery's rules (48-hikers-games-and-gallery.md, section 10): its tabs,
 * which minigames are unlocked, the type chips, the tier mode, and a game
 * page's sliders. Pure, so it can be tested without a page.
 *
 * - **Unlocked:** a game the pass has met (`record.metGames`); dev mode shows
 *   every game.
 * - **Sliders:** the bars the pop-up shows. A bar moves when its id is one of
 *   the game's number settings and the bar follows that setting; it drags
 *   between its lowest and highest at any tier.
 */
import { PARTY_COLORS } from '../../content/partyColors';
import { MINIGAMES_BY_CATEGORY, defaultSettings } from '../../minigames/catalog';
import { minigameHiker } from '../../minigames/hikers';
import { POPUPS } from '../../minigames/popups';
import type { Bar, BarKind } from '../../minigames/popups/types';
import { passHikerIds, type TrailPass } from '../../store/passes';
import {
  CATEGORIES,
  TIERS,
  type MinigameCategory,
  type MinigameHiker,
  type MinigameInfo,
  type MinigameSetting,
  type MinigameSettings,
  type Tier,
} from '../../minigames/types';

export type GalleryTab = 'minigames' | 'patches' | 'art';

/** The tier mode when the Gallery opens (Claude's call: Tier I). */
export const TIER_MODE_START: Tier = 1;

/** The three tabs along the top (10.1); Art is the poster wall (49, section 1.2). */
export const GALLERY_TABS: readonly { id: GalleryTab; label: string; soon?: true }[] = [
  { id: 'minigames', label: 'MINIGAMES' },
  { id: 'patches', label: 'PATCHES' },
  { id: 'art', label: 'ART' },
];

// ── The grid ─────────────────────────────────────────────────────────────────

/** Every playable game, by type in the chips' order. */
export const GALLERY_GAMES: readonly MinigameInfo[] = MINIGAMES_BY_CATEGORY.flatMap((c) =>
  c.games.filter((m) => m.status === 'ready'),
);

export type Chip = 'all' | MinigameCategory;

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
};

export interface ChipView {
  id: Chip;
  label: string;
  count: number;
}

/** ALL, then each type that has games, with how many games each holds (locked ones too). */
export function chips(games: readonly MinigameInfo[] = GALLERY_GAMES): ChipView[] {
  return [
    { id: 'all', label: 'ALL', count: games.length },
    ...CATEGORIES.map((c) => ({
      id: c.id,
      label: CHIP_LABELS[c.id],
      count: games.filter((g) => g.category === c.id).length,
    })).filter((c) => c.count > 0),
  ];
}

export interface GridGame {
  info: MinigameInfo;
  /** Met on a hike, or dev mode: its still and name show. Otherwise a silhouette and "???". */
  unlocked: boolean;
}

/** The grid under a chip: the chip's games, each unlocked when met (or in dev mode). */
export function gridGames(
  chip: Chip,
  metGames: readonly string[],
  dev: boolean,
  games: readonly MinigameInfo[] = GALLERY_GAMES,
): GridGame[] {
  return games
    .filter((g) => chip === 'all' || g.category === chip)
    .map((info) => ({ info, unlocked: dev || metGames.includes(info.id) }));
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
  return popup.bars(settings).map((bar) => {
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

/** The most hikers a minigame plays with (the testing tab's Hikers setting). */
const MOST_HIKERS = 4;

/**
 * Who plays (10.2): in dev mode, the testing tab's hikers; otherwise the
 * pass's favorite and three more, the next in the pass's hiker list (Claude's
 * call: the list's order, so it's the same party each time).
 */
export function playHikerIds({
  dev,
  testing,
  favorite,
  pool,
}: {
  dev: boolean;
  testing: readonly string[];
  favorite: string;
  pool: readonly string[];
}): string[] {
  if (dev && testing.length) return [...testing];
  return [favorite, ...pool.filter((id) => id !== favorite)].slice(0, MOST_HIKERS);
}

/** The pass's party in a minigame: its favorite and three more, in their spots' colors (as in a run). */
export function partyHikers(pass: {
  favorite: string;
  record: Pick<TrailPass['record'], 'unlocked'>;
}): MinigameHiker[] {
  const ids = playHikerIds({
    dev: false,
    testing: [],
    favorite: pass.favorite,
    pool: passHikerIds(pass),
  });
  return ids.map((id, i) => minigameHiker(id, PARTY_COLORS[i]));
}
