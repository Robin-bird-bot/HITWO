/**
 * The music (32-audio-system.md, section 5): which piece and version play
 * where, and how a change is made. Pure, so the timing can be tested; the
 * player (`musicPlayer.ts`) does what these say with Web Audio.
 *
 * - A piece has `bpm`, `beatsPerBar`, `bars` and named versions (`day`,
 *   `night`, `rain`, `snow` for a biome; `trailmate` and `cabinet` for
 *   packing). All of a piece's versions start together and loop on the same
 *   length; a change inside a piece only changes their volumes ([8 s] at
 *   dusk and dawn, [4 s] for weather).
 * - A new piece starts on the current one's next bar line and crossfades
 *   over [2 s].
 * - A piece with no files plays nothing, and the next piece in line plays
 *   instead. The UNDERTALE placeholders (40-music-placeholders.md) are all
 *   `ut-*` files: deleting them and their manifest entries falls back to
 *   what played before.
 */
import { BALANCE } from '../config/balance';
import type { BiomeId, WeatherId } from '../engine';
import { MINIGAME_BY_ID } from '../minigames/catalog';
import type { MinigameCategory, Tier } from '../minigames/types';
import { BIOMES, type BaseBiome } from '../content/biomes';
import { AREAS, areaDef } from '../content/areas';

const M = BALANCE.audio.music;

export interface Piece {
  bpm: number;
  beatsPerBar: number;
  /** The bars in its loop. */
  bars: number;
  /** Where the first beat falls (s); bar lines count from it (36-phase-12b.md, section 9). */
  firstBeat?: number;
  /**
   * An intro: it plays once from the start, then loops from `loopStart` to
   * `loopEnd` (s). Without them it loops from 0 to `bars` bars.
   */
  loopStart?: number;
  loopEnd?: number;
  /** Version name → file (a base name: `.ogg` or `.mp3` is added, like the sounds). */
  versions: Readonly<Record<string, string>>;
}

export interface MusicManifest {
  pieces: Readonly<Record<string, Piece>>;
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const positive = (v: unknown): v is number => typeof v === 'number' && v > 0;

/** Reads `public/assets/audio/music/manifest.json`, leaving out any piece that's incomplete. */
export function parseMusicManifest(raw: unknown): MusicManifest {
  const pieces: Record<string, Piece> = {};
  const list = isRecord(raw) && isRecord(raw.pieces) ? raw.pieces : {};
  for (const [id, p] of Object.entries(list)) {
    if (!isRecord(p) || !positive(p.bpm) || !positive(p.beatsPerBar) || !positive(p.bars)) continue;
    if (!isRecord(p.versions)) continue;
    const versions = Object.fromEntries(
      Object.entries(p.versions).filter((e): e is [string, string] => typeof e[1] === 'string'),
    );
    if (!Object.keys(versions).length) continue;
    const at = (v: unknown) => (typeof v === 'number' && v >= 0 ? v : undefined);
    const firstBeat = at(p.firstBeat);
    const loopStart = at(p.loopStart);
    const loopEnd = at(p.loopEnd);
    const loop =
      loopStart !== undefined && loopEnd !== undefined && loopEnd > loopStart
        ? { loopStart, loopEnd }
        : {};
    pieces[id] = {
      bpm: p.bpm,
      beatsPerBar: p.beatsPerBar,
      bars: p.bars,
      ...(firstBeat !== undefined ? { firstBeat } : {}),
      ...loop,
      versions,
    };
  }
  return { pieces };
}

/** A bar's length, and the loop's (s). */
export const barSeconds = (p: Piece): number => (p.beatsPerBar * 60) / p.bpm;
export const loopSeconds = (p: Piece): number => p.bars * barSeconds(p);

/** Where the loop starts and ends in the file (s): after the intro, or the whole piece. */
export function loopRange(p: Piece): { start: number; end: number } {
  if (p.loopStart !== undefined && p.loopEnd !== undefined) {
    return { start: p.loopStart, end: p.loopEnd };
  }
  return { start: 0, end: loopSeconds(p) };
}

/**
 * The first bar line at or after `now`, for a piece that started at
 * `startedAt` (s). In the intro, bar lines count from `firstBeat`; in the
 * loop, from `loopStart` (the loop's join is a bar line).
 */
export function nextBarLine(p: Piece, startedAt: number, now: number): number {
  if (now <= startedAt) return startedAt;
  const bar = barSeconds(p);
  const { start, end } = loopRange(p);
  const first = p.firstBeat ?? 0;
  // The loop's bar lines: from its start when it has an intro, else from the first beat.
  const origin = p.loopStart ?? first;
  const up = (from: number, t: number) => from + Math.ceil((t - from) / bar - 1e-9) * bar;
  const elapsed = now - startedAt;
  if (elapsed < start) {
    return startedAt + (elapsed <= first ? first : Math.min(start, up(first, elapsed)));
  }
  if (elapsed < end) return startedAt + Math.min(end, up(origin, elapsed));
  // Looping: where in the file it is now, to the loop's next bar line.
  const pos = start + ((elapsed - end) % (end - start));
  return now + (up(origin, pos) - pos);
}

export type MusicPlace =
  | 'none'
  | 'title'
  /** The one-button opportunities' window (47-opportunities-and-new-challenges.md, section 4.2). */
  | 'opportunity'
  /** The Trading Post (55-medium-fixes-caps-and-the-shop.md, section 10.5). */
  | 'shop'
  | 'select'
  | 'packing'
  | 'loading'
  | 'trail'
  | 'station'
  | 'wonder'
  | 'briefing'
  | 'minigame'
  | 'nightEvent'
  | 'summit'
  | 'over';

export interface MusicScene {
  place: MusicPlace;
  biome?: BiomeId;
  /** Black Diamond's area reached (56-custom-black-diamond-and-shop.md, section 16). */
  area?: number;
  night?: boolean;
  weather?: WeatherId;
  /** Packing: the machine's look. */
  look?: 'trailmate' | 'cabinet';
  /**
   * Silence at once, fading over this many seconds, not on the next bar
   * line: the station's jukebox turned off (36-phase-12b.md, section 6).
   */
  stopSec?: number;
  /** A minigame: which one, its tier (none counts as Tier I) and whether it's a Dodge boss. */
  game?: string;
  tier?: Tier;
  boss?: boolean;
  /** The Woods Monster's gift: The Woods Welcome in place of The Woods Await (91, section 2.2). */
  gift?: true;
  /** A night event's group. */
  group?: 'nuisance' | 'danger' | 'eerie';
  /**
   * Start now, not on the next bar line (47, section 4.2): the card reveal's
   * "!" already silenced the old piece, so the game's piece starts as the
   * card finishes flipping.
   */
  immediate?: true;
  /** With `immediate`: what's playing stops at once, with no fade (the Woods Monster; 84, section 6). */
  cut?: true;
}

/**
 * Each slot's music; a biome without its own plays its slot's first biome's
 * (Claude's call): the Painted Hills and the Autumn Hardwoods play the Boreal
 * Forest's (45-biome-songs.md, section 4.1).
 */
const BASE_PIECE: Record<BaseBiome, string> = {
  meadow: 'meadow',
  borealForest: 'borealForest',
  alpine: 'alpine',
};
/**
 * A biome that plays another biome's songs instead of its own
 * (51-past-hikes-pop-up-shops-and-trail-signs.md, section 8): the Painted
 * Hills play the High Desert's, day and night. Weather songs still win.
 */
export const SHARES_SONG: Partial<Record<BiomeId, BiomeId>> = { paintedHills: 'highDesert' };

/** A biome's own piece (its id, or the one it shares), then its slot's, when they differ. */
export const biomePieces = (id: BiomeId): string[] => {
  const own = SHARES_SONG[id] ?? id;
  const base = BASE_PIECE[BIOMES[id].base];
  return own === base ? [own] : [own, base];
};

/**
 * The Nightmare Lands' pieces (56, section 16): on Black Diamond, the area
 * reached's; on a Custom hike's Nightmare Lands, the Embers'. They win over
 * the weather's songs (Claude's call: the three grow more epic by area).
 * With no files yet, the Boreal Forest's songs play (its base).
 */
export function areaPieces(biome: BiomeId, area: number | undefined): string[] {
  if (biome !== 'nightmareLands') return [];
  return [areaDef(area ?? 1).music];
}

const NIGHT_PIECE = { nuisance: 'nightNuisance', danger: 'nightDanger', eerie: 'nightEerie' };

/**
 * Each weather's song on the trail (40-music-placeholders.md, section 4.1).
 * It wins over the biome's own rain or snow version, and falls back to the
 * biome's piece when it has no files. Rain from `M.highRainFrom` on plays
 * Premonition first.
 */
const WEATHER_PIECE: Partial<Record<WeatherId, string>> = {
  rain: 'weatherRain',
  snow: 'weatherSnow',
  wind: 'weatherWind',
  heatwave: 'weatherHeat',
};
const HIGH_RAIN_PIECE = 'weatherRainHigh';

/** A weather's pieces in this biome, best first (none for clear). */
function weatherPieces(biome: BiomeId, weather: WeatherId | undefined): string[] {
  const own = weather ? WEATHER_PIECE[weather] : undefined;
  if (!own) return [];
  // Biome 3 and up (any of its options) plays Premonition first in the rain.
  const high = weather === 'rain' && BIOMES[biome].slot >= BIOMES[M.highRainFrom].slot;
  return high ? [HIGH_RAIN_PIECE, own] : [own];
}

/**
 * Each minigame group's piece (34-music.md: Quick Draw for quick reaction
 * games, Thinking Cap for calm ones, Run For It for movement and Dodge).
 * TODO(wyatt): the groups follow the testing tab's categories for now.
 */
const GROUP_PIECE: Record<MinigameCategory, string> = {
  move: 'runForIt',
  reaction: 'quickDraw',
  rhythm: 'quickDraw',
  luck: 'quickDraw',
  puzzle: 'thinkingCap',
  memory: 'thinkingCap',
  search: 'thinkingCap',
  // It's Showtime! (47-opportunities-and-new-challenges.md, section 4).
  opportunity: 'opportunity',
  // The co-op games (89-co-op-games.md): working something out together, unless `COOP_ACTION` says so.
  together: 'thinkingCap',
};

/** The co-op games that are on the move play the action songs (89). TODO(wyatt): Claude's call. */
const COOP_ACTION: readonly string[] = [
  'trailCrew',
  'supplyLine',
  'canoeCarry',
  'coverMe',
  'bearBreakfast',
];

/** Games with a piece of their own (each falls back to its group's). */
const OWN_PIECE: Readonly<Record<string, readonly string[]>> = {
  // Spookwave for the spooky games, before their own future songs (47, section 4.2).
  spookyGhost: ['spooky', 'lightsOut'],
  abandonedStation: ['spooky'],
  creepyStation: ['spooky'],
  raccoonShuffle: ['shellGame'],
  fallenBranch: ['shanty'],
  // It's Showtime! for the opportunity games.
  roccoShellGame: ['opportunity', 'shellGame'],
  resourceMemory: ['opportunity'],
  snakeSlots: ['opportunity'],
  pineconePlinko: ['opportunity'],
  goneFishin: ['opportunity'],
  fireflyCatch: ['opportunity'],
};

/**
 * Games with no music (Birdsong is listening; Campfire Sing-Along's hits
 * play its own song, 48 section 9.4).
 */
const SILENT_GAMES: readonly string[] = ['birdsong', 'campfireSingAlong'];

/**
 * The songs that grow with the tier (40-music-placeholders.md, section 4.2):
 * each tier plays the piece of the highest tier listed at or below it.
 * Dodge has its own row; the rest go by category.
 */
type TierRow = 'dodge' | 'puzzle' | 'action';
const TIER_PIECES: Record<TierRow, Partial<Record<Tier, string>>> = {
  dodge: { 1: 'dodgeI', 3: 'dodgeIII', 4: 'dodgeIV' },
  puzzle: { 1: 'puzzleI', 3: 'puzzleIII' },
  action: { 1: 'actionI', 2: 'actionII', 3: 'actionIII' },
};
const TIER_ROW: Record<MinigameCategory, TierRow> = {
  puzzle: 'puzzle',
  memory: 'puzzle',
  search: 'puzzle',
  move: 'action',
  reaction: 'action',
  rhythm: 'action',
  luck: 'action',
  // Opportunities have no tier songs: they play their group's (tierPiece skips them).
  opportunity: 'action',
  together: 'puzzle',
};

/** A game's piece for its tier, if its row has one (no tier counts as Tier I). */
function tierPiece(game: string, category: MinigameCategory, tier: Tier = 1): string | undefined {
  if (category === 'opportunity') return undefined;
  const own = game === 'dodge' ? 'dodge' : COOP_ACTION.includes(game) ? 'action' : undefined;
  const row = TIER_PIECES[own ?? TIER_ROW[category]];
  for (let t = tier; t >= 1; t--) {
    const piece = row[t as Tier];
    if (piece) return piece;
  }
  return undefined;
}

/**
 * The pieces a minigame could play, best first: its own, The Woods Await for
 * the Woods Monster (84-woods-monster-entrance-gift-and-song.md, section 6)
 * or The Woods Welcome for his gift (91, section 2.2), its tier's, then its
 * group's.
 */
export function minigamePieces(game: string, boss = false, tier?: Tier, gift = false): string[] {
  if (SILENT_GAMES.includes(game)) return [];
  const category = MINIGAME_BY_ID.get(game)?.category;
  const byTier = category ? tierPiece(game, category, tier) : undefined;
  return [
    ...(OWN_PIECE[game] ?? []),
    ...(boss && game === 'dodge' ? (gift ? ['woodsWelcome', 'woodsAwait'] : ['woodsAwait']) : []),
    ...(byTier ? [byTier] : []),
    ...(category ? [COOP_ACTION.includes(game) ? 'runForIt' : GROUP_PIECE[category]] : []),
  ];
}

/** The pieces a scene could play, best first. */
export function piecesFor(scene: MusicScene): string[] {
  switch (scene.place) {
    case 'none':
      return [];
    case 'trail':
      return scene.biome
        ? [
            ...areaPieces(scene.biome, scene.area),
            ...weatherPieces(scene.biome, scene.weather),
            ...biomePieces(scene.biome),
          ]
        : [];
    // The wacky places play Wyatt's Andante until they have a song of their own (section 12).
    case 'packing':
      return ['packing', 'andante'];
    case 'select':
    case 'station':
    case 'briefing':
    case 'opportunity':
    case 'shop':
      return [scene.place, 'andante'];
    case 'minigame':
      return scene.game ? minigamePieces(scene.game, scene.boss, scene.tier, scene.gift) : [];
    case 'nightEvent':
      return scene.group ? [NIGHT_PIECE[scene.group]] : [];
    default:
      return [scene.place];
  }
}

/** The versions a scene wants, best first. */
function versionsFor(scene: MusicScene): string[] {
  if (scene.place === 'packing') return [scene.look ?? 'trailmate', 'trailmate', 'cabinet'];
  const out: string[] = [];
  if (scene.weather === 'rain') out.push('rain');
  if (scene.weather === 'snow') out.push('snow');
  out.push(scene.night ? 'night' : 'day', 'day');
  return out;
}

export interface MusicChoice {
  piece: string;
  version: string;
}

/** What plays for a scene: the first of its pieces that has files, and its best version. */
export function chooseMusic(scene: MusicScene, manifest: MusicManifest): MusicChoice | null {
  for (const id of piecesFor(scene)) {
    const piece = manifest.pieces[id];
    if (!piece) continue;
    const names = Object.keys(piece.versions);
    const version = versionsFor(scene).find((v) => v in piece.versions) ?? names[0];
    if (version) return { piece: id, version };
  }
  return null;
}

/** How long a change of version takes: dusk and dawn are slow; weather is quicker. */
export function versionFade(from: string, to: string): number {
  const weather = (v: string) => v === 'rain' || v === 'snow';
  return weather(from) || weather(to) ? M.fade.weather : M.fade.dayNight;
}

/** Each version's volume: the one playing at 1, the rest silent. */
export function volumesFor(piece: Piece, version: string): Record<string, number> {
  return Object.fromEntries(Object.keys(piece.versions).map((v) => [v, v === version ? 1 : 0]));
}

/** What's playing now. */
export interface NowPlaying {
  piece: string;
  version: string;
  /** When its versions started (s, the audio clock). */
  startedAt: number;
}

/**
 * How far into the playing piece the music is (s), at audio time `now`: null
 * with nothing playing, before it starts, or when it's another piece
 * (46-menu-and-trail-passes.md, section 4.7: the menu's intro runs on it).
 */
export function positionOf(
  playing: Pick<NowPlaying, 'piece' | 'startedAt'> | null,
  now: number,
  piece?: string,
): number | null {
  if (!playing || (piece !== undefined && playing.piece !== piece)) return null;
  return now >= playing.startedAt ? now - playing.startedAt : null;
}

export type MusicPlan =
  | { kind: 'keep' }
  | { kind: 'versions'; volumes: Record<string, number>; fade: number }
  | {
      kind: 'start';
      piece: string;
      version: string;
      /** When the new piece's versions all start (s). */
      at: number;
      volumes: Record<string, number>;
      fade: number;
    }
  | { kind: 'stop'; at: number; fade: number };

/**
 * What to do to go from what's playing to what's wanted: nothing, change
 * the versions' volumes, start a piece (on the next bar line if one is
 * playing), or stop (on the next bar line, or at once over `stopSec`).
 */
export function planMusic(
  playing: NowPlaying | null,
  want: MusicChoice | null,
  manifest: MusicManifest,
  now: number,
  stopSec?: number,
  /** Start now (the card reveal's game piece), with no crossfade: the old one was already stopped. */
  immediate = false,
): MusicPlan {
  const current = playing && manifest.pieces[playing.piece];
  if (!want) {
    if (!playing || !current) return { kind: 'keep' };
    if (stopSec !== undefined) return { kind: 'stop', at: now, fade: stopSec };
    return { kind: 'stop', at: nextBarLine(current, playing.startedAt, now), fade: M.fade.piece };
  }
  const piece = manifest.pieces[want.piece];
  if (!piece) return { kind: 'keep' };
  if (playing && playing.piece === want.piece) {
    if (playing.version === want.version) return { kind: 'keep' };
    return {
      kind: 'versions',
      volumes: volumesFor(piece, want.version),
      fade: versionFade(playing.version, want.version),
    };
  }
  return {
    kind: 'start',
    piece: want.piece,
    version: want.version,
    at: playing && current && !immediate ? nextBarLine(current, playing.startedAt, now) : now,
    volumes: volumesFor(piece, want.version),
    fade: playing && !immediate ? M.fade.piece : 0,
  };
}

/** Black Diamond's songs, one per area (91, section 2.1): the weather never touches them. */
const AREA_PIECES: ReadonlySet<string> = new Set(AREAS.map((a) => a.music));

/**
 * The weather's touch on whatever is playing: a filter sweep in wind, a
 * wobble in heat. Off while that weather's own song is the piece
 * (40-music-placeholders.md, section 4.1), so they don't fight it, and off
 * for Black Diamond's songs (91, section 2.1).
 */
export function weatherEffects(
  weather: WeatherId | undefined,
  piece?: string,
): {
  sweep: boolean;
  wobble: boolean;
} {
  const ownSong =
    piece !== undefined &&
    ((weather !== undefined && WEATHER_PIECE[weather] === piece) || AREA_PIECES.has(piece));
  return {
    sweep: weather === 'wind' && !ownSong,
    wobble: weather === 'heatwave' && !ownSong,
  };
}

/** The playback rate for a minigame clock with this many seconds left (or none). */
export const hurryRate = (secondsLeft: number | null): number =>
  secondsLeft !== null && secondsLeft > 0 && secondsLeft <= M.hurry.lastSec ? M.hurry.rate : 1;

/** Decibels as a gain. */
export const dbToGain = (db: number): number => Math.pow(10, db / 20);
