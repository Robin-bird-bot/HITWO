/**
 * Setting up a pass and play hike (72-pass-and-play.md, sections 1 and 2):
 * the players' first colors, the spots' owners, each pass's hikers (74,
 * section 1.3), START HIKE's rule and the run's hikers with their players. Pure.
 */
import type { PlayerColorId } from '../../content/playerColors';
import type { CoopOrder, CoopPlayer, PlayerIndex } from '../../engine/coop';
import type { HikerSetup } from '../../engine/newGame';
import type { TrailPass } from '../../store/passes';
import { passColors } from '../../store/playerColors';
import { remove, spotOf, type Fits, type Party } from '../select/selection';

/** The setup carried from the menu to the hike: player 2's pass and the order. */
export interface CoopPick {
  p2: string;
  order: CoopOrder;
}

/** Spots 1–2 are player 1's, 3–4 player 2's (section 2). */
export const START_OWNERS: readonly PlayerIndex[] = [0, 0, 1, 1];

/**
 * Each player's first color: their pass's Player 1 color. Player 2 takes
 * their Player 2 color when player 1 already has it (no two the same).
 */
export function firstColors(
  p1: Pick<TrailPass, 'style'>,
  p2: Pick<TrailPass, 'style'>,
): [PlayerColorId, PlayerColorId] {
  const a = passColors(p1)[0] ?? 'orange';
  const own = passColors(p2);
  const b = own.find((c) => c !== a) ?? (a === 'blue' ? 'orange' : 'blue');
  return [a, own[0] === a ? b : (own[0] ?? b)];
}

type Unlocks = { record: { unlocked: readonly string[] } } | null | undefined;

/**
 * Hiker Select's unlocks (74, section 1.3): `either`, a card not greyed out
 * (unlocked on either pass), and `each`, every pass's own for its spots.
 */
export function coopUnlocks(
  p1: Unlocks,
  p2: Unlocks,
): { either: string[]; each: [readonly string[], readonly string[]] } {
  const a = p1?.record.unlocked ?? [];
  const b = p2?.record.unlocked ?? [];
  return { either: [...new Set([...a, ...b])], each: [a, b] };
}

/** Whether a player has this hiker (their pass's unlocks, the starters, dev mode). */
export type HasHiker = (player: PlayerIndex, id: string) => boolean;

/** A hiker fits a spot when the spot's player has them (74, section 1.3). */
export const spotFitsOf =
  (owners: readonly PlayerIndex[], has: HasHiker): Fits =>
  (id, spot) =>
    has(owners[spot] ?? 0, id);

/**
 * A spot handed to `player` with its tag: the spot's hiker comes out when
 * that player doesn't have them (`out`, for the toast).
 */
export function handOver(
  party: Party,
  owners: readonly PlayerIndex[],
  spot: number,
  player: PlayerIndex,
  has: HasHiker,
): { party: Party; owners: PlayerIndex[]; out: string | null } {
  const next = owners.map((o, i) => (i === spot ? player : o));
  const id = party[spot];
  return id && !has(player, id)
    ? { party: remove(party, spot), owners: next, out: id }
    : { party, owners: next, out: null };
}

/**
 * A drop on a spot refused (74, section 1.3): the hiker who can't go where
 * they'd land, and the player who doesn't have them, or null when it fits.
 * A swap checks the hiker it sends back to the other spot too.
 */
export function refusalOf(
  party: Party,
  owners: readonly PlayerIndex[],
  id: string,
  spot: number,
  has: HasHiker,
): { hiker: string; player: PlayerIndex } | null {
  const player = owners[spot] ?? 0;
  if (!has(player, id)) return { hiker: id, player };
  const from = spotOf(party, id);
  const other = party[spot];
  if (from >= 0 && other && !has(owners[from] ?? 0, other)) {
    return { hiker: other, player: owners[from] ?? 0 };
  }
  return null;
}

/** The toast when a hiker can't go in a spot, or comes out of one (74-game-text.md). */
export const notUnlockedWords = (hiker: string, player: string): string =>
  `${hiker} isn’t unlocked on ${player}’s pass.`;

/** START HIKE needs a hiker for each player (section 2). */
export function eachHasHiker(
  party: readonly (string | null)[],
  owners: readonly PlayerIndex[],
): boolean {
  const has = (p: PlayerIndex) => party.some((id, i) => id && (owners[i] ?? 0) === p);
  return has(0) && has(1);
}

/** The spots' colors: each spot wears its player's (online, one that's nobody's is never worn). */
export const spotColorsOf = (
  owners: readonly (PlayerIndex | null)[],
  colors: readonly PlayerColorId[],
): PlayerColorId[] => owners.map((o) => (o === null ? null : colors[o]) ?? 'orange');

/** The run's hikers with their players: `startingParty` skips empty spots, so each is found by its spot. */
export function withPlayers(
  hikers: readonly HikerSetup[],
  party: readonly (string | null)[],
  owners: readonly PlayerIndex[],
): HikerSetup[] {
  return hikers.map((h) => ({ ...h, player: owners[party.indexOf(h.id)] ?? 0 }));
}

/** The two players for `createGame`: each pass's id and name, and their color. */
export function coopPlayers(
  p1: Pick<TrailPass, 'id' | 'name'>,
  p2: Pick<TrailPass, 'id' | 'name'>,
  colors: readonly [PlayerColorId, PlayerColorId],
): [CoopPlayer, CoopPlayer] {
  return [
    { passId: p1.id, name: p1.name, colorId: colors[0] },
    { passId: p2.id, name: p2.name, colorId: colors[1] },
  ];
}

/** A color the other player has is taken (section 2). */
export const takenBy = (
  colors: readonly [PlayerColorId, PlayerColorId],
  player: PlayerIndex,
  id: PlayerColorId,
): boolean => colors.some((c, p) => p !== player && c === id);

/**
 * The hike's co-op setup from the passes and the run's hikers: each player's
 * color is the one their hikers wear. Player 2's pass gone (deleted mid-setup):
 * they play under the name picked, and only player 1's pass gets the hike.
 */
export function coopStart(
  p1: Pick<TrailPass, 'id' | 'name' | 'style'>,
  pick: CoopPick,
  hikers: readonly HikerSetup[],
  p2?: Pick<TrailPass, 'id' | 'name' | 'style'> | null,
): { players: [CoopPlayer, CoopPlayer]; order: CoopOrder } {
  const colorOf = (p: PlayerIndex): PlayerColorId | undefined =>
    hikers.find((h) => (h.player ?? 0) === p)?.colorId;
  const two = p2 ?? { id: pick.p2, name: 'Player 2', style: p1.style };
  const first = firstColors(p1, two);
  return {
    players: coopPlayers(p1, two, [colorOf(0) ?? first[0], colorOf(1) ?? first[1]]),
    order: pick.order,
  };
}
