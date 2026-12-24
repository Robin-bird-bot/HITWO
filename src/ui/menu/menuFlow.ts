/**
 * The menu's flow (46-menu-and-trail-passes.md, sections 1.1, 4.6 and 5):
 * which window is open, and what each hike slot shows and allows in Pick a
 * Trail Slot. Pure, so it can be tested without a page.
 */
import { DIFFICULTY, type DifficultyId, type HikeLength } from '../../config/difficulty';
import { AREAS } from '../../content/areas';
import { BIOMES, biome } from '../../content/biomes';
import { biomeStage, hasAreaLooks } from '../../engine/areas';
import {
  isHikeOver,
  summitReached,
  type GameState,
  type LoadFailure,
  type LoadResult,
} from '../../engine';
import { isOnline } from '../../engine/coop';
import { customHardness, shownHardness } from '../../engine/custom';
import { runBiomes } from '../../engine/run';
import { hikeScore } from '../../engine/score';
import {
  SLOT_INDEXES,
  type SlotIndex,
  type SlotInfo,
  type SlotPlace,
  type TrailPass,
} from '../../store/passes';
import { DAILY_THEME_BY_ID } from '../../content/dailies';
import { dateWords, olderTryWords, type DailyTry } from '../daily/dailyWords';
import { whenWords } from '../who/passWords';

export type MenuWindow =
  | 'modes'
  | 'slotsContinue'
  | 'slotsNew'
  | 'howHard'
  | 'custom'
  | 'settings'
  | 'manage'
  | 'galleryPick'
  | 'gallery'
  | 'pastHikes'
  | 'multi'
  | 'coopTurns'
  | 'daily'
  | null;
export type MenuEvent =
  | 'continue'
  | 'singleplayer'
  | 'standard'
  | 'howHard'
  | 'customMode'
  | 'customHike'
  | 'settings'
  | 'manage'
  | 'gallery'
  | 'galleryTab'
  | 'pastHikes'
  | 'multiplayer'
  | 'coopTurns'
  | 'coopSlots'
  | 'daily'
  | 'back'
  | 'close';

/**
 * The next window: Continue → Pick a Trail Slot (continue); Singleplayer →
 * How Do You Hike?; Standard → Pick a Trail Slot (new); Settings' Manage
 * passes → Manage Passes. Gallery → What Do You Want to See?, whose buttons
 * open the Gallery on Stamps or Art, or Past Hikes (51-past-hikes-pop-up-
 * shops-and-trail-signs.md, section 1.3); their BACK returns to the chooser
 * (49-tutorial-gallery-and-rewards.md, section 1.1). Its Minigames
 * leave the menu for the Minigame Gallery's own mode (50, section 1.1), as
 * does the dev-only Minigame testing link. Back from a new hike's slots
 * returns to the modes. How Do You Hike?'s Tutorial opens the booklet over
 * the menu, leaving the window as it is (78-the-booklet.md, section 8). A new hike's
 * slot opens How Hard?, whose Back returns to the slots (54-difficulty-
 * storm-and-food.md, section 5.1). Custom opens Pick a Trail Slot too, and
 * its slot opens the Custom Hike window in How Hard?'s place, whose Back
 * returns to the slots (56-custom-black-diamond-and-shop.md, section 1).
 */
export function menuStep(win: MenuWindow, event: MenuEvent): MenuWindow {
  switch (event) {
    // Pass and play (72, section 1): Multiplayer's chooser; player 2's pass (its own
    // screen) opens How do you take turns?, whose NEXT opens player 1's slots.
    case 'multiplayer':
      return 'multi';
    case 'coopTurns':
      return 'coopTurns';
    case 'coopSlots':
      return win === 'coopTurns' ? 'slotsNew' : win;
    case 'continue':
      return 'slotsContinue';
    case 'singleplayer':
      return 'modes';
    case 'standard':
    case 'customMode':
      return win === 'modes' ? 'slotsNew' : win;
    case 'howHard':
      return win === 'slotsNew' ? 'howHard' : win;
    case 'customHike':
      return win === 'slotsNew' ? 'custom' : win;
    // The Daily Challenge (74, section 4.1): its window, whose Back returns to the modes.
    case 'daily':
      return win === 'modes' ? 'daily' : win;
    case 'settings':
      return 'settings';
    case 'manage':
      return 'manage';
    case 'gallery':
      return 'galleryPick';
    case 'galleryTab':
      return win === 'galleryPick' ? 'gallery' : win;
    case 'pastHikes':
      return win === 'galleryPick' ? 'pastHikes' : win;
    case 'back':
      return win === 'howHard' || win === 'custom'
        ? 'slotsNew'
        : win === 'slotsNew' || win === 'daily'
          ? 'modes'
          : win === 'gallery' || win === 'pastHikes'
            ? 'galleryPick'
            : null;
    case 'close':
      return null;
  }
}

/** The menu's six buttons (section 4.6). */
export const MENU_BUTTONS = [
  { id: 'continue', label: 'Continue', color: '#C1502E', line: '' },
  {
    id: 'single',
    label: 'Singleplayer',
    color: '#2E7D6B',
    // Endless left and the Daily came in (74-stamps-daily-and-pass-and-play.md, sections 2 and 4);
    // the Tutorial moved to the menu (90-tutorial-on-the-main-menu.md).
    line: 'STANDARD · CUSTOM · DAILY',
  },
  // Pass and play (72-pass-and-play.md, section 1).
  { id: 'multi', label: 'Multiplayer', color: '#7A5AA6', line: 'PASS AND PLAY ON ONE DEVICE' },
  // The Tutorial opens the booklet over the menu (78-the-booklet.md, section 8), right
  // under Singleplayer and Multiplayer (90-tutorial-on-the-main-menu.md, section 1).
  {
    id: 'tutorial',
    label: 'Tutorial',
    color: '#8B5E3C',
    line: 'THE WHOLE GAME, ONE PAGE AT A TIME',
  },
  // The Trading Post (55-medium-fixes-caps-and-the-shop.md, section 10.1): its own mode.
  { id: 'shop', label: 'Shop', color: '#D99A2B', line: 'PACKS, KEYS AND LOOKS' },
  {
    id: 'gallery',
    label: 'Gallery',
    color: '#2F6FA8',
    line: 'CARDS, CHALLENGES AND RANGERS YOU’VE MET',
  },
  { id: 'settings', label: 'Settings', color: '#53636F', line: 'SOUND, CONTROLS AND SAVES' },
] as const;

export type MenuButtonId = (typeof MENU_BUTTONS)[number]['id'];

/**
 * What a menu button does: opens a window, leaves the menu for a mode of its
 * own (the Trading Post, 55-medium-fixes-caps-and-the-shop.md, section
 * 10.1), or shakes and says COMING SOON.
 */
export type MenuPress =
  { soon: true } | { step: MenuEvent } | { leave: 'shop' } | { open: 'booklet' };

export function menuPress(id: MenuButtonId): MenuPress {
  const b = MENU_BUTTONS.find((x) => x.id === id);
  if (b && 'soon' in b && b.soon) return { soon: true };
  switch (id) {
    case 'continue':
      return { step: 'continue' };
    case 'single':
      return { step: 'singleplayer' };
    case 'gallery':
      return { step: 'gallery' };
    case 'settings':
      return { step: 'settings' };
    case 'shop':
      return { leave: 'shop' };
    case 'multi':
      return { step: 'multiplayer' };
    case 'tutorial':
      return { open: 'booklet' };
  }
}

/**
 * The modes (section 5.1): Standard, Custom (56, section 1) and the Daily
 * Challenge (74, section 4). The Tutorial moved to the menu's own button
 * (90-tutorial-on-the-main-menu.md).
 */
export const MODES = [
  {
    id: 'standard',
    name: 'Standard',
    color: '#2E7D6B',
    // 54-game-text.md, "How Do You Hike?".
    line: 'Two or three biomes to the summit, as hard as you pick.',
  },
  {
    id: 'custom',
    name: 'Custom',
    color: '#53636F',
    // 56-game-text.md, "How Do You Hike?".
    line: 'Change the rules: biomes, challenges, weather, minigames, items and more.',
  },
  {
    // The Daily Challenge (74, section 4.1) in Challenges' place; its line names today's theme.
    id: 'daily',
    name: 'Daily Challenge',
    color: '#7A5AA6',
    line: 'A new themed hike every day. Today: {Theme}.',
  },
] as const;

/** The daily's row line with today's theme in it. */
export const dailyModeLine = (theme: string): string =>
  `A new themed hike every day. Today: ${theme}.`;

/** The daily row's right label (74-game-text.md, "Menu"). */
export type DailyModeState = 'play' | 'continue' | 'done';
export const DAILY_MODE_SIDE: Record<DailyModeState, string> = {
  play: 'PLAY TODAY',
  continue: 'CONTINUE',
  done: 'DONE TODAY ✓',
};

// ------------------------------------------------------------ the slots

/** What a slot that can't be read says (the old title's notices, section 3.6). */
export const LOAD_NOTICES: Record<LoadFailure, string | null> = {
  empty: null,
  corrupt: 'This hike couldn’t be read, so it can’t be continued.',
  tooNew: 'This hike is from a newer version of the game. Reload the page to get it.',
  unsupported: 'This hike is from an older version and can’t continue.',
};

export type SlotKind = 'empty' | 'hike' | 'over' | 'broken';

export interface SlotView {
  slot: SlotIndex;
  kind: SlotKind;
  /** The slot's game, when it can be read. */
  state: GameState | null;
  /** Why it can't be read. */
  problem: LoadFailure | null;
  info: SlotInfo | null;
}

/** Each of a pass's slots, read through `peek` (the pass store's, without opening them). */
export function slotViews(pass: TrailPass, peek: (slot: SlotIndex) => LoadResult): SlotView[] {
  return SLOT_INDEXES.map((slot) => {
    const info = pass.slots[slot];
    const read = peek(slot);
    if (read.ok) {
      return {
        slot,
        kind: isHikeOver(read.state) ? 'over' : 'hike',
        state: read.state,
        problem: null,
        info,
      };
    }
    if (read.reason === 'empty')
      return { slot, kind: 'empty', state: null, problem: null, info: null };
    return { slot, kind: 'broken', state: null, problem: read.reason, info };
  });
}

/** An online hike's players (87-online-co-op.md, section 7), the host first; null for any other. */
export const onlineNames = (
  v: Pick<SlotView, 'info' | 'state'> & Partial<Pick<SlotView, 'kind'>>,
): readonly string[] | null =>
  v.info?.online ??
  (v.state && isOnline(v.state) ? v.state.coop!.players.map((p) => p.name) : null);

/** Continuing an online hike without the others (87, section 7; WAIT FOR PLAYERS comes with its room). */
export const PLAY_ALONE = {
  title: 'Play on alone?',
  message: 'You take every hiker, and it becomes a single-player hike.',
  yes: 'PLAY ON ALONE',
  no: 'Back',
} as const;

/**
 * The one of the 3 slots Continue starts on: the last-played unfinished one,
 * else the first unfinished. (With the daily slot's try: `continuePlace`.)
 */
export function continueSlot(pass: TrailPass, views: readonly SlotView[]): SlotView | null {
  const last =
    pass.lastSlot === null || pass.lastSlot === 'daily' ? undefined : views[pass.lastSlot];
  if (last?.kind === 'hike') return last;
  return views.find((v) => v.kind === 'hike') ?? null;
}

/**
 * What Continue starts on (82-woods-monster-citro-tub-and-fixes.md, section
 * 5): the last hike played, the daily slot's unfinished try too; else a slot's
 * unfinished hike; else the daily's try. Null: nothing to continue.
 */
export function continuePlace(
  pass: TrailPass,
  views: readonly SlotView[],
  daily: DailyTry | null,
): SlotPlace | null {
  if (daily && pass.lastSlot === 'daily') return 'daily';
  return continueSlot(pass, views)?.slot ?? (daily ? 'daily' : null);
}

/** Continue's line: SLOT 2 · BOREAL FOREST · DAY 4. */
export const continueLine = (view: SlotView): string =>
  view.state
    ? `SLOT ${view.slot + 1} · ${biome(view.state.section.biome).caps} · DAY ${view.state.day}`
    : `SLOT ${view.slot + 1}`;

export type SlotMode = 'continue' | 'new';

/** Continue picks only an unfinished hike; a new hike can go in any slot. */
export const canPick = (view: SlotView, mode: SlotMode): boolean =>
  mode === 'new' || view.kind === 'hike';

/**
 * The slot selected when the window opens (section 5.2). Continue: the last
 * played. New: the first empty one, else the first finished (or unreadable)
 * one, else the one started longest ago (Claude's reading of "played longest
 * ago": a slot only knows when it started).
 */
export function startSlot(
  pass: TrailPass,
  views: readonly SlotView[],
  mode: SlotMode,
): SlotIndex | null {
  if (mode === 'continue') return continueSlot(pass, views)?.slot ?? null;
  const empty = views.find((v) => v.kind === 'empty');
  if (empty) return empty.slot;
  const done = views.find((v) => v.kind === 'over' || v.kind === 'broken');
  if (done) return done.slot;
  const oldest = [...views].sort((a, b) =>
    (a.info?.started ?? '').localeCompare(b.info?.started ?? ''),
  )[0];
  return oldest?.slot ?? 0;
}

/** The main button: Continue Hike, Start Here, or Replace (which asks first). */
export function mainAction(
  view: SlotView | undefined,
  mode: SlotMode,
): 'continue' | 'start' | 'replace' | null {
  if (!view) return null;
  if (mode === 'continue') return view.kind === 'hike' ? 'continue' : null;
  return view.kind === 'hike' ? 'replace' : 'start';
}

/** The Daily's card's tag in Continue's slots: TODAY'S DAILY, or an earlier day's (Claude's call). */
export const dailyTag = (daily: DailyTry): string =>
  daily.older ? `DAILY · ${dateWords(daily.dayKey)}` : 'TODAY’S DAILY';

const PHASE = { morning: 'MORNING', afternoon: 'AFTERNOON', night: 'NIGHT' } as const;

/** A hike's score letter so far, once a challenge has been faced. */
function scoreSoFar(state: GameState): string | null {
  return state.score && state.score.faced > 0 ? hikeScore(state).overall : null;
}

/** A biome's name on a slot's card: "The Meadow", "Boreal Forest". */
export const slotBiomeName = (id: string): string => {
  const b = biome(id);
  return b.tag.startsWith('THE ') ? `The ${b.name}` : b.name;
};

export interface SlotCard {
  title: string;
  line: string;
  /**
   * BIOME 2 OF 3: done ones, then the current one. On the Nightmare Lands'
   * one long trail, its areas: AREA 2 OF 3 (56, section 11.3).
   */
  progress: { done: number; of: number; word?: 'AREA' } | null;
}

/** The words on a slot's card (section 5.2). */
export function slotCard(view: SlotView): SlotCard {
  const s = view.state;
  if (view.kind === 'broken')
    return { title: 'Can’t Be Read', line: 'CAN’T BE READ', progress: null };
  if (!s) return { title: 'Start Here', line: 'AN EMPTY SLOT', progress: null };
  const score = scoreSoFar(s);
  if (view.kind === 'over') {
    const letter = hikeScore(s).overall;
    return {
      title: slotBiomeName(s.section.biome),
      line: `${summitReached(s) ? 'SUMMIT REACHED' : 'HIKE OVER'} · SCORE ${letter}`,
      progress: null,
    };
  }
  return {
    title: slotBiomeName(s.section.biome),
    line: `DAY ${s.day} · ${PHASE[s.phase]}${score ? ` · SCORE ${score}` : ''}`,
    // Endless goes on past the trail's end: no count (56, section 15).
    progress: s.endless
      ? null
      : hasAreaLooks(s)
        ? { done: biomeStage(s), of: AREAS.length, word: 'AREA' }
        : { done: s.sectionIndex, of: runBiomes(s).length },
  };
}

/** The footer's middle line: SLOT 2 · STARTED NOV 30 · LAST PLAYED TODAY. */
export function slotFootLine(view: SlotView | undefined, pass: TrailPass, now: Date): string {
  if (!view) return '';
  const head = `SLOT ${view.slot + 1}`;
  if (view.kind === 'empty') return `${head} · EMPTY`;
  const parts = [head];
  if (view.info) parts.push(`STARTED ${whenWords(view.info.started, now)}`);
  if (pass.lastSlot === view.slot && pass.lastPlayed) {
    parts.push(`LAST PLAYED ${whenWords(pass.lastPlayed, now)}`);
  }
  return parts.join(' · ');
}

/** The words on the Daily's card: its theme, then as a slot's (82, section 5). */
export function dailyCard(daily: DailyTry): SlotCard {
  const s = daily.state;
  return {
    ...slotCard({ slot: 0, kind: 'hike', state: s, problem: null, info: null }),
    title: DAILY_THEME_BY_ID.get(s.daily?.themeId ?? '')?.name ?? 'Daily Challenge',
  };
}

/** The footer's middle line with the Daily's card picked. */
export function dailyFootLine(daily: DailyTry, pass: TrailPass, now: Date): string {
  const parts = daily.older ? [olderTryWords(daily.dayKey)] : [dailyTag(daily)];
  if (pass.lastSlot === 'daily' && pass.lastPlayed) {
    parts.push(`LAST PLAYED ${whenWords(pass.lastPlayed, now)}`);
  }
  return parts.join(' · ');
}

/** Which still a slot's art shows: its hike's biome, or that biome's slot's first (no still yet). */
export function slotArtBiome(
  view: Pick<SlotView, 'slot' | 'state'>,
  stills: readonly string[],
): string {
  const id =
    view.state?.section.biome ?? (['meadow', 'borealForest', 'alpine'] as const)[view.slot];
  return stills.includes(id) ? id : BIOMES[id].base;
}

/**
 * What Do You Want to See? (49-tutorial-gallery-and-rewards.md, section 1.1):
 * the Gallery chooser's four buttons, each opening the Gallery on its tab,
 * and Past Hikes last (51, section 1.3).
 */
export const GALLERY_CHOICES = [
  {
    id: 'minigames',
    name: 'Minigames',
    line: 'Every game you’ve met. Play any of them, at any tier.',
    color: '#2E7D6B',
  },
  {
    id: 'stamps',
    name: 'Stamps',
    line: 'Achievements in five tiers. Earn them, collect their caps, show them on your pass.',
    color: '#7A5AA6',
  },
  {
    id: 'art',
    name: 'Art',
    line: 'Posters of the cards you’ve seen on the trail. More art to come.',
    color: '#D99A2B',
  },
  {
    id: 'past',
    name: 'Past Hikes',
    line: 'Every hike this pass finished, with its score board.',
    color: '#B5533C',
  },
] as const;

/**
 * A Custom hike's hardness as its slot shows it (56, section 8): from the
 * slot's info, else from its game; null for a Standard hike.
 */
export function slotHardness(view: Pick<SlotView, 'info' | 'state'>): number | null {
  if (view.info?.mode === 'custom' && view.info.hardness !== undefined) return view.info.hardness;
  const rules = view.state?.custom;
  return rules ? shownHardness(customHardness(rules)) : null;
}

/** A Custom hike's trail-slot tag (56-game-text.md, "During and after"): `CUSTOM · HARDNESS 1.4`. */
export const customTag = (hardness: number): string => `CUSTOM · HARDNESS ${hardness.toFixed(1)}`;

/**
 * A slot's level tag (54-game-text.md, "Pick a Trail Slot"): `EASY`,
 * `MEDIUM · FULL`, `HARD`, `◆ BLACK DIAMOND`, and past the summit
 * `◆ BLACK DIAMOND · ENDLESS` (56-game-text.md, "Endless"). A slot from
 * before levels is Medium at full length.
 */
export function levelTag(
  difficulty: DifficultyId,
  length: HikeLength = 'full',
  endless = false,
): string {
  const d = DIFFICULTY[difficulty];
  const name = d.name.toUpperCase();
  if (difficulty === 'blackDiamond') return `${d.mark} ${name}${endless ? ' · ENDLESS' : ''}`;
  return d.lengths.includes('normal') && length === 'full' ? `${name} · FULL` : name;
}
