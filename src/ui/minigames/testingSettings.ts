/**
 * The Minigame testing tab's settings, remembered on this device (Phase
 * 10.8). Only this one key is ever written: the tab never touches the saved
 * hike. A missing, broken or out-of-range value falls back to the defaults.
 */
import { MINIGAME_BY_ID, cleanSettings, defaultSettings } from '../../minigames/catalog';
import type { MinigameSettings } from '../../minigames/types';
import type { StorageLike } from '../../store/autosave';

export const TESTING_KEY = 'hike-in-the-woods/minigame-testing';

/** The hikers the testing tab offers: the playable ones, in the art's order. */
export const TEST_HIKERS: readonly string[] = [
  'finn',
  'ellie',
  'mom',
  'wyatt',
  'gdog',
  'grandpaWink',
];

type Stored = Partial<Record<string, Partial<Record<string, unknown>>>>;

/** Where the stored settings say which of the drops below they've had. */
const MARK = '_version';
const VERSION = 2;

/**
 * Settings dropped once, when the games under them changed: the old Citro
 * Tub's, on the testing tab and on its Gallery tile (which plays Gone
 * Fishin's game now), and the Gone Fishin' card's tile, which is gone
 * (77-new-hikers-citro-tub-and-sounds.md, section 6.4).
 */
const DROPPED: readonly string[] = ['citroTub', 'citro-tub', 'gone-fishin'];

function readAll(storage: StorageLike | undefined): Stored {
  try {
    const text = storage?.getItem(TESTING_KEY);
    const data: unknown = text ? JSON.parse(text) : {};
    if (!data || typeof data !== 'object' || Array.isArray(data)) return {};
    const all = { ...(data as Stored) };
    if (all[MARK]?.v !== VERSION) {
      for (const key of DROPPED) delete all[key];
      all[MARK] = { v: VERSION };
    }
    return all;
  } catch {
    return {};
  }
}

/** A minigame's remembered settings, made valid. */
export function readTestingSettings(
  storage: StorageLike | undefined,
  minigameId: string,
): MinigameSettings {
  const info = MINIGAME_BY_ID.get(minigameId);
  if (!info) return {};
  const given = readAll(storage)[minigameId];
  return given ? cleanSettings(info, given, TEST_HIKERS) : defaultSettings(info);
}

/**
 * What dev mode remembered for a Minigame Gallery tile, made valid, or
 * nothing when it has none yet (so the tile's own settings stay).
 */
export function readTileSettings(
  storage: StorageLike | undefined,
  minigameId: string,
  key: string,
): MinigameSettings | undefined {
  const info = MINIGAME_BY_ID.get(minigameId);
  const given = readAll(storage)[key];
  return info && given ? cleanSettings(info, given, TEST_HIKERS) : undefined;
}

/** Remembers a minigame's settings (and nothing else): by `key`, a Gallery tile's. */
export function writeTestingSettings(
  storage: StorageLike | undefined,
  minigameId: string,
  settings: MinigameSettings,
  key: string = minigameId,
): void {
  try {
    const all = readAll(storage);
    storage?.setItem(TESTING_KEY, JSON.stringify({ ...all, [key]: settings }));
  } catch {
    // Not remembered this time; the tab still works.
  }
}

export function browserStorage(): StorageLike | undefined {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}
