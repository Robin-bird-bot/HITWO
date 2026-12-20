/**
 * Setting up a pass and play hike (72-pass-and-play.md, sections 1 and 2):
 * the players' first colors, the spots' owners, START HIKE's rule and the
 * run's hikers with their players. Pure.
 */
import type { PlayerColorId } from '../../content/playerColors';
import type { CoopOrder, CoopPlayer, PlayerIndex } from '../../engine/coop';
import type { HikerSetup } from '../../engine/newGame';
import type { TrailPass } from '../../store/passes';
import { passColors } from '../../store/playerColors';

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

/** Hiker Select's unlocked hikers: unlocked on either pass (section 2). */
export function unlockedOnEither(
  p1: { record: { unlocked: readonly string[] } } | null | undefined,
  p2: { record: { unlocked: readonly string[] } } | null | undefined,
): string[] {
  return [...new Set([...(p1?.record.unlocked ?? []), ...(p2?.record.unlocked ?? [])])];
}

/** START HIKE needs a hiker for each player (section 2). */
export function eachHasHiker(
  party: readonly (string | null)[],
  owners: readonly PlayerIndex[],
): boolean {
  const has = (p: PlayerIndex) => party.some((id, i) => id && (owners[i] ?? 0) === p);
  return has(0) && has(1);
}

/** The spots' colors: each spot wears its player's. */
export const spotColorsOf = (
  owners: readonly PlayerIndex[],
  colors: readonly [PlayerColorId, PlayerColorId],
): PlayerColorId[] => owners.map((o) => colors[o]);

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
): boolean => colors[(1 - player) as PlayerIndex] === id;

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
