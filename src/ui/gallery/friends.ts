/**
 * The Gallery with friends (88-minigames-online.md, section 8): what a game
 * that's on for everyone plays, worked out the same on every device from what
 * the host sent (`net/gallery.ts`).
 */
import { playerColor } from '../../content/playerColors';
import type { MinigameChallenge } from '../../content/minigameChallenges';
import { TILE_BY_KEY } from '../../minigames/galleryTiles';
import type { MinigameHiker, MinigameSettings } from '../../minigames/types';
import { galHike, type GalGame } from '../../net/gallery';
import { tierOf } from '../minigames/puzzleProps';
import { challengeFor, testHikers } from '../minigames/testPlay';
import type { MgRoom } from '../online/hike/mgFrame';
import { playerName } from '../together/togetherWords';
import { tilePoster } from './gallery';

/** The toggle's words (87-89-game-text.md, 88). */
export const PLAY_TOGETHER = 'PLAY TOGETHER';

export interface FriendsPlay {
  challenge: MinigameChallenge;
  hikers: MinigameHiker[];
  settings: MinigameSettings;
  room: MgRoom;
}

/** The game as this device's player (`me`, their seat) plays it. */
export function friendsPlay(game: GalGame, me: number): FriendsPlay | null {
  const tile = TILE_BY_KEY.get(game.tile);
  if (!tile) return null;
  const ids = game.turns.flatMap((t) => t.hikers);
  const settings = { ...game.settings, hikers: ids };
  const challenge = challengeFor(tile.info, settings, {
    name: tile.name,
    poster: tilePoster(tile, tierOf(settings)),
    opportunity: tile.kind === 'opportunity',
  });
  if (!challenge) return null;
  const players = game.players.map((p, i) => ({
    name: playerName(p, i + 1),
    colorId: playerColor(p.colorId).id,
  }));
  // Each player's hikers are in their color, as on a hike.
  const colors = game.turns.flatMap((t) => t.hikers.map(() => players[t.seat]!.colorId));
  return {
    challenge,
    hikers: testHikers(ids, 'madeUp', colors),
    settings,
    room: { me, seed: game.seed, players, out: [], hike: galHike(game) },
  };
}
