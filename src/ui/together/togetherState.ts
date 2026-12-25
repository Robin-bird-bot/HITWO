/**
 * Play Together's players and screens (61-play-together-test.md, sections
 * 6.5 and 9): this computer's card from its pass, the pretend player's
 * colors, and when the test shows.
 */
import { DEFAULT_PLAYER_COLORS } from '../../content/playerColors';
import { readyHikerIds } from '../../content/hikerLocks';
import type { PlayerCard } from '../../net/protocol';
import type { SessionState } from '../../net/session';
import type { TrailPass } from '../../store/passes';
import { passColors } from '../../store/playerColors';

/** This computer's card and its spots' colors, from the pass picked on Who's Hiking? (or none). */
export function cardOf(pass: TrailPass | null): { card: PlayerCard; colors: string[] } {
  const spots = passColors(pass);
  // The color picked in the tent comes first, for the next room (87, section 2.3).
  const room = pass?.style.roomColor;
  const colors = room ? [room, ...spots.filter((c) => c !== room)] : spots;
  return {
    // An empty name reads as Player 1 or Player 2 (togetherWords.ts, `playerName`).
    card: { name: pass?.name ?? '', portrait: pass?.favorite ?? 'finn', colorId: colors[0]! },
    colors,
  };
}

/**
 * The pretend player's spots (§9): the four defaults starting from the
 * second, so a clash with the host's color moves it to the next free one.
 */
/**
 * The Locked hikers this pass can pick, for the host to check (87, section
 * 3): the ones it opened, or in dev mode every ready hiker.
 */
export const unlockedOf = (pass: TrailPass | null, dev: boolean): string[] =>
  dev ? readyHikerIds() : [...(pass?.record.unlocked ?? [])];

export const PRETEND_COLORS: readonly string[] = [
  ...DEFAULT_PLAYER_COLORS.slice(1),
  ...DEFAULT_PLAYER_COLORS.slice(0, 1),
];

/** The test shows now: playing it, or frozen under Lost the connection. */
export const showsTest = (s: SessionState): boolean =>
  s.screen === 'test' || (s.screen === 'lost' && s.lostOver === 'test');
