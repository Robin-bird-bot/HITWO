/**
 * Playing a minigame outside a hike (the Minigame testing tab, and the
 * Gallery's game pages: 48-hikers-games-and-gallery.md, section 10.2): the
 * challenge it opens as, and the hikers with their test packs. Both hand
 * these to `MinigameFlow` in test mode; nothing touches the saved hike.
 */
import {
  GUN_BEAR_ATTACK,
  testChallenge,
  type MinigameChallenge,
} from '../../content/minigameChallenges';
import { DEFAULT_PLAYER_COLORS, type PlayerColorId } from '../../content/playerColors';
import { spotHiker, testPacks, type TestPacks } from '../../minigames/hikers';
import type { MinigameHiker, MinigameInfo, MinigameSettings } from '../../minigames/types';
import { tierOf } from './puzzleProps';

/** The card a Gallery tile plays (50-gallery-mode-fixes-and-new-looks.md, section 1.3). */
export interface TestCard {
  name: string;
  poster?: string | undefined;
  opportunity?: boolean;
}

/**
 * The challenge a playable minigame opens in test mode: Bear Country for
 * Dodge with Bear with a Gun (21-minigames-dodge-camp.md, section 0); for
 * the rest, a plain one with their name. A Gallery tile's card gives it its
 * name and poster (and OPPORTUNITY for an opportunity's).
 */
export function challengeFor(
  info: MinigameInfo,
  settings: MinigameSettings,
  card?: TestCard,
): MinigameChallenge | undefined {
  if (info.status !== 'ready') return undefined;
  const base: MinigameChallenge =
    info.id === 'dodge' && settings.animal === 'gunBear'
      ? { ...GUN_BEAR_ATTACK, tier: tierOf(settings) }
      : testChallenge(info, tierOf(settings));
  if (!card) return base;
  return {
    ...base,
    name: card.name,
    ...(card.poster ? { poster: card.poster } : {}),
    ...(card.opportunity ? { kind: 'opportunity' as const } : {}),
  };
}

/** The testing tab's Packs, remembered on this device. */
const PACKS_KEY = 'hike-in-the-woods/minigame-packs';
const PACK_SEED = 20261126;
export const PACK_CHOICES: readonly { id: TestPacks; label: string }[] = [
  { id: 'madeUp', label: 'Made-up' },
  { id: 'empty', label: 'Empty' },
  { id: 'lots', label: 'Lots' },
];

export function readPacks(): TestPacks {
  try {
    const v = window.localStorage.getItem(PACKS_KEY);
    return v === 'empty' || v === 'lots' ? v : 'madeUp';
  } catch {
    return 'madeUp';
  }
}

export function writePacks(packs: TestPacks): void {
  try {
    window.localStorage.setItem(PACKS_KEY, packs);
  } catch {
    // Remembering it is only a convenience.
  }
}

/**
 * The hikers who play, with what they carry, in their spots' player colors
 * (58, section 19): the pass's in the Gallery; the four default colors, in
 * order, in the testing tab.
 */
export function testHikers(
  ids: readonly string[],
  packs: TestPacks,
  colors: readonly PlayerColorId[] = DEFAULT_PLAYER_COLORS,
): MinigameHiker[] {
  return ids.map((id, i) => {
    const pack = testPacks(packs, PACK_SEED, id);
    return { ...spotHiker(id, i, colors), pack: pack.resources, items: pack.items };
  });
}
