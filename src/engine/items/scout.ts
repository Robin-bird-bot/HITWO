/**
 * Map tools (37-item-tiers.md, section 7; 03-items.md before it).
 * Phase 12c: Binoculars show 3 challenges a tile could be (2 at Quality 5),
 * the Trail Camera looks, Linescan reveals a row, and the Drone Camera
 * reveals a tile and every tile around it.
 * "Adjacent" is the glossary's: connected to the hiker's tile by a line.
 * TODO(wyatt): "around you" (Minesweeper, Radar Scanner) and the Trampoline's
 * "next to you" read as every tile touching the hiker's on the grid.
 *
 * - Scanner, Radar Scanner: a red ! on tiles that hold a card.
 * - Security Camera: also its kind and tier (the card is picked now, not shown).
 * - Minesweeper, Linescan: how many of each kind, as numbers that fade away.
 * - Binoculars, Telescope: Look at the card (like Old Firewatch Tower).
 * - Camera, Drone Camera: Reveal it, and the tile's nodes too.
 * - Paver: a line from this tile one step better.
 * - Trampoline: hop to a tile beside this one, line or not, for no Appetite.
 * - Fire Flower: the card on an adjacent tile is gone, and the whole party
 *   gains its pass XP (59-injuries-slots-and-black-diamond.md, section 20).
 * - Poo Bag: the card on an adjacent tile drops a tier.
 * - Fib Social: a tile beside this one becomes a Challenge space.
 */
import { tierLabel } from '../../minigames/types';
import { ITEMS } from '../../content/items';
import { bringCarried, carryMoveReason } from '../actions/carry';
import { enterTile, tileEntryReason } from '../actions/common';
import { noteArrival } from '../challenges/trials';
import { peekTile, revealCardOn, revealTile, triggers } from '../challenges/reveal';
import { decoyChallenges, pickForTile, spaceTier } from '../challenges/pick';
import { burnedTier, everyonePassXp } from '../challenges/removedXp';
import { CARDS } from '../../content/challenges';
import { valueAt, type Quality } from './quality';
import { pick } from '../rng';
import { canActReason, fireRevealChallenge, guessOptions, type ItemUse } from '../effects';
import { pushEvent } from '../log';
import { checkInArrivals } from '../station/checkIn';
import { adjacentTileIds, besideTileIds, lineBetween } from '../map';
import type { GameState, Hiker, ItemId, LineKind, Tile, TileId } from '../types';

type MapUse = NonNullable<ItemUse['map']>;

const tileWord = (t: Tile) => (t.special ? 'that space' : 'that tile');

/** The tiles a map tool can pick right now. */
export function mapTargets(state: GameState, hiker: Hiker, map: MapUse): TileId[] {
  const tiles = Object.values(state.section.tiles);
  switch (map.pick) {
    case 'adjacent':
      return adjacentTileIds(state.section, hiker.tileId);
    case 'beside':
      return besideTileIds(state.section, hiker.tileId);
    case 'any':
      return tiles.filter((t) => !t.visited && t.kind === 'normal').map((t) => t.id);
    case 'row':
      return tiles.filter((t) => t.kind === 'normal').map((t) => t.id);
    default:
      return [];
  }
}

/** Unvisited trail tiles around the hiker, on the grid. */
const around = (state: GameState, hiker: Hiker) =>
  besideTileIds(state.section, hiker.tileId).filter((id) => {
    const t = state.section.tiles[id];
    return !!t && !t.visited && t.kind === 'normal';
  });

/** A tile and every tile around it on the grid, the ones nobody has reached (the Drone Camera). */
const areaOf = (state: GameState, tileId: TileId) =>
  [tileId, ...besideTileIds(state.section, tileId)].filter((id) => {
    const t = state.section.tiles[id];
    return !!t && !t.visited && t.kind === 'normal';
  });

/** Unvisited trail tiles in a row. */
const inRow = (state: GameState, row: number) =>
  Object.values(state.section.tiles)
    .filter((t) => t.row === row && !t.visited && t.kind === 'normal')
    .map((t) => t.id);

/** What a line becomes when paved: Steep, Muddy and Rough become normal, and normal becomes Paved. */
export const PAVED: Partial<Record<LineKind, LineKind>> = {
  steep: 'normal',
  muddy: 'normal',
  rough: 'normal',
  normal: 'paved',
};

/** Why this map tool can't be used this way right now, if it can't. */
export function mapUseReason(
  state: GameState,
  hiker: Hiker,
  map: MapUse,
  choice: string | undefined,
): string | undefined {
  if (map.pick) {
    if (!choice) return 'Pick a tile on the map.';
    if (!mapTargets(state, hiker, map).includes(choice)) {
      return map.pick === 'adjacent'
        ? 'Pick a tile connected to this one by a line.'
        : map.pick === 'beside'
          ? 'Pick a tile right next to this one.'
          : 'Pick a tile on the trail.';
    }
  }
  const tile = choice ? state.section.tiles[choice] : undefined;
  switch (map.does) {
    case 'scan':
    case 'kind':
    case 'look':
    case 'reveal':
    case 'guess':
    case 'revealArea':
    case 'remove':
    case 'lower':
      if (!tile) return 'Pick a tile on the map.';
      // The Drone Camera's tile can be one reached already, as long as one around it isn't.
      if (map.does === 'revealArea') {
        return areaOf(state, tile.id).length ? undefined : 'Every tile there has been reached.';
      }
      if (tile.visited) return 'Someone has already been there.';
      if (tile.kind !== 'normal') return 'Nothing to find there.';
      if (
        (map.does === 'look' || map.does === 'reveal' || map.does === 'guess') &&
        tile.revealedCard &&
        !tile.revealedCard.hidden
      ) {
        return 'Its card is already showing.';
      }
      if (map.does === 'guess' && tile.guess) return 'Binoculars already looked there.';
      if ((map.does === 'remove' || map.does === 'lower') && tile.scan?.has === false) {
        return `There’s no challenge on ${tileWord(tile)}.`;
      }
      if (map.does === 'lower') {
        const effective = spaceTier(state, tile);
        if (effective <= 1) return 'The challenge there is already Tier I.';
      }
      return undefined;
    case 'scanAround':
    case 'countAround':
      return around(state, hiker).length ? undefined : 'Every tile around here has been reached.';
    case 'countRow':
    case 'revealRow':
      if (!tile) return 'Pick a row on the map.';
      return inRow(state, tile.row).length ? undefined : 'Every tile in that row has been reached.';
    case 'pave': {
      const line = choice ? lineBetween(state.section, hiker.tileId, choice) : undefined;
      if (!line) return 'Pick a tile this one has a line to.';
      return PAVED[line.kind] ? undefined : 'That line is already Paved.';
    }
    case 'hop': {
      if (!tile) return 'Pick a tile next to this one.';
      // A hop is a move: whatever stops one stops it too (the plush rule, Frozen),
      // as with Jogging Shoes' free move and Commander's.
      const move = { type: 'move' as const, hikerId: hiker.id, toTileId: tile.id };
      return (
        canActReason(state, hiker, { action: move, role: 'actor', phase: state.phase }) ??
        tileEntryReason(state, tile.id) ??
        carryMoveReason(state, [hiker])
      );
    }
    case 'challengeSpace':
      if (!tile) return 'Pick a tile next to this one.';
      return challengeSpaceReason(tile);
  }
}

/** The spaces Fib Social can turn into a Challenge space: plain tiles, Opportunity and Choice spaces. */
const FIB_FROM: readonly (Tile['special'] | undefined)[] = [
  null,
  undefined,
  'opportunity',
  'choice',
];

/** Why this tile can't become a Challenge space (Fib Social), if it can't. */
export function challengeSpaceReason(tile: Tile): string | undefined {
  if (tile.kind !== 'normal') return 'That tile can’t hold a challenge.';
  if (tile.visited) return 'Someone has already been there.';
  if (tile.special === 'challenge') return 'That’s a challenge space already.';
  if (tile.wonder || !FIB_FROM.includes(tile.special)) return 'That space can’t change.';
  return undefined;
}

/**
 * A tile becomes a Challenge space (Fib Social): a challenge a tier higher
 * than the biome's, as on every Challenge space. A card already picked there
 * is picked again, and shown again if it was showing; what scouting knew is
 * known again.
 */
export function makeChallengeSpace(state: GameState, tileId: TileId, cause: string): void {
  const tile = state.section.tiles[tileId];
  if (!tile) return;
  const wasShown = !!tile.revealedCard && !tile.revealedCard.hidden;
  const scan = tile.scan;
  tile.special = 'challenge';
  delete tile.quiet;
  delete tile.opportunity;
  delete tile.revealedCard;
  delete tile.guess;
  if (wasShown) revealCardOn(state, tile.id, cause);
  if (scan) {
    const seen = peekTile(state, tile.id);
    tile.scan = scan.kind !== undefined ? seen : { has: seen.has };
  }
}

/** Counts by kind of the cards on these tiles (picking them now, unseen, to know). */
function countKinds(state: GameState, tileIds: readonly TileId[]) {
  const counts = { challenge: 0, opportunity: 0, trial: 0 };
  for (const id of tileIds) {
    const seen = peekTile(state, id);
    if (seen.has && seen.kind) counts[seen.kind] += 1;
  }
  return counts;
}

/** Uses a map tool. Returns words for the log ("Forest node revealed"). */
export function applyMapUse(
  state: GameState,
  hiker: Hiker,
  itemId: ItemId,
  map: MapUse,
  choice: string | undefined,
  quality?: Quality,
): string | undefined {
  const tile = choice ? state.section.tiles[choice] : undefined;
  const scout = (tileIds: TileId[], counts?: ReturnType<typeof countKinds>, row?: number) =>
    pushEvent(state, {
      kind: 'scouted',
      hikerId: hiker.id,
      itemId,
      tileIds,
      ...(counts ? { counts } : {}),
      ...(row !== undefined ? { row } : {}),
    });

  switch (map.does) {
    case 'scan': {
      if (!tile) return undefined;
      tile.scan = { ...tile.scan, has: !state.noChallenges && triggers(state, tile.id) };
      scout([tile.id]);
      return tile.scan.has ? 'a challenge is there' : 'nothing there';
    }
    case 'scanAround': {
      const ids = around(state, hiker);
      for (const id of ids) {
        const t = state.section.tiles[id];
        if (t) t.scan = { ...t.scan, has: !state.noChallenges && triggers(state, id) };
      }
      scout(ids);
      const found = ids.filter((id) => state.section.tiles[id]?.scan?.has).length;
      return `${found} of ${ids.length} tiles around hold a challenge`;
    }
    case 'kind': {
      if (!tile) return undefined;
      const seen = peekTile(state, tile.id);
      tile.scan = seen;
      scout([tile.id]);
      return seen.has ? `a Tier ${tierLabel(seen.tier ?? 1)} ${seen.kind}` : 'nothing there';
    }
    case 'countAround': {
      const ids = around(state, hiker);
      const counts = countKinds(state, ids);
      scout(ids, counts);
      return countWords(counts);
    }
    case 'countRow': {
      if (!tile) return undefined;
      const ids = inRow(state, tile.row);
      const counts = countKinds(state, ids);
      scout(ids, counts, tile.row);
      return countWords(counts);
    }
    case 'look':
    case 'reveal': {
      if (!tile) return undefined;
      const shown = revealCardOn(state, tile.id, ITEMS[itemId]?.name ?? 'a scouting tool', hiker);
      if (!shown) tile.scan = { has: false };
      if (map.does === 'reveal') for (const n of tile.nodes) n.revealed = true;
      return shown ? undefined : 'nothing there';
    }
    case 'revealRow':
    case 'revealArea': {
      if (!tile) return undefined;
      const ids = map.does === 'revealRow' ? inRow(state, tile.row) : areaOf(state, tile.id);
      const name = ITEMS[itemId]?.name ?? 'a scouting tool';
      let found = 0;
      for (const id of ids) {
        const t = state.section.tiles[id];
        if (!t) continue;
        const shown = revealCardOn(state, id, name, hiker);
        if (shown) found += 1;
        else if (!t.revealedCard) t.scan = { has: false };
        for (const n of t.nodes) n.revealed = true;
      }
      scout(ids, undefined, map.does === 'revealRow' ? tile.row : undefined);
      return `${found} challenge${found === 1 ? '' : 's'} revealed`;
    }
    case 'guess': {
      if (!tile) return undefined;
      let seen = peekTile(state, tile.id);
      // The hiker found a challenge: their traits hear of it first (Prepper II may drop it a tier).
      if (seen.has && seen.kind === 'challenge') {
        fireRevealChallenge(state, hiker, tile.id);
        seen = peekTile(state, tile.id);
      }
      const real = tile.revealedCard;
      // On a tile with no challenge, it says so (Claude's detail).
      if (!seen.has || seen.kind !== 'challenge' || !real) {
        tile.scan = { has: false };
        scout([tile.id]);
        return 'no challenge there';
      }
      const def = ITEMS[itemId];
      // Beautiful View (77, section 2.1): fewer when the hiker using them says so.
      const own = valueAt(def?.values?.options ?? 3, quality);
      const options = Math.max(1, Math.min(own, guessOptions(state, hiker, itemId) ?? own));
      const decoys = decoyChallenges(state, state.rng, tile, real.tier, real.cardId, options - 1);
      // The real one goes in at a random spot among the decoys.
      const at = decoys.length ? pick(state.rng, [...decoys.keys(), decoys.length]) : 0;
      const guess = [...decoys.slice(0, at), real.cardId, ...decoys.slice(at)];
      tile.guess = guess;
      scout([tile.id]);
      const names = guess.map((id) => CARDS[id]?.name ?? id);
      return `it could be ${names.slice(0, -1).join(', ')}${names.length > 1 ? ' or ' : ''}${names.at(-1)}`;
    }
    case 'pave': {
      const line = choice ? lineBetween(state.section, hiker.tileId, choice) : undefined;
      const next = line && PAVED[line.kind];
      if (!line || !next) return undefined;
      const was = line.kind;
      line.kind = next;
      return `a ${was} line is now ${next}`;
    }
    case 'hop': {
      if (!tile) return undefined;
      const from = hiker.tileId;
      const firstHere = !tile.visited;
      hiker.cameFrom = from;
      hiker.tileId = tile.id;
      const carried = bringCarried(state, [hiker], from).map((c) => c.id);
      const revealed = enterTile(state, tile.id);
      pushEvent(state, {
        kind: 'move',
        hikerId: hiker.id,
        from,
        to: tile.id,
        brought: [],
        ...(carried.length ? { carried } : {}),
        ...(revealed.length ? { revealed } : {}),
      });
      noteArrival(state, [hiker.id, ...carried], tile.id);
      checkInArrivals(state, [hiker.id, ...carried], tile.id);
      if (firstHere) revealTile(state, tile.id, [hiker.id, ...carried]);
      return undefined;
    }
    case 'remove': {
      if (!tile) return undefined;
      // Full XP for the challenge it burned away, for the whole party (59, section 20).
      const tier = burnedTier(state, tile);
      tile.quiet = true;
      delete tile.revealedCard;
      delete tile.together;
      tile.scan = { has: false };
      if (tier)
        everyonePassXp(state, tier, 'burned', ITEMS[itemId]?.name ?? 'Fire Flower', hiker.id);
      return 'the challenge there is gone';
    }
    case 'lower': {
      if (!tile) return undefined;
      lowerTileChallenge(state, tile.id, 'Poo Bag');
      return 'the challenge there is a tier lower';
    }
    case 'challengeSpace': {
      if (!tile) return undefined;
      makeChallengeSpace(state, tile.id, ITEMS[itemId]?.name ?? 'Fib Social');
      return 'it’s a challenge space now';
    }
  }
}

/**
 * A tile's challenge drops a tier, never below I (the Poo Bag; Prepper II).
 * Its card was picked at the old tier: it's picked again, and shown again if
 * it was showing.
 */
export function lowerTileChallenge(state: GameState, tileId: TileId, cause: string): void {
  const tile = state.section.tiles[tileId];
  if (!tile) return;
  const effective = spaceTier(state, tile);
  if (effective <= 1) return;
  tile.tierBonus = (tile.tierBonus ?? 0) - 1;
  // Each lowering shows as an arrow by its tier (Always Prepared IV; 58, section 4).
  tile.lowered = (tile.lowered ?? 0) + 1;
  const was = tile.revealedCard;
  // A card waiting on a tile already reached (Tiny): picked again in its place, still waiting.
  if (was?.waits) {
    const picked = pickForTile(state, state.rng, tile, []);
    if (!picked) return;
    tile.revealedCard = {
      cardId: picked.cardId,
      tier: picked.tier,
      scale: picked.scale,
      shownTier: picked.shownTier,
      ...(picked.alternative ? { alternative: picked.alternative } : {}),
      ...(was.hidden ? { hidden: true as const } : {}),
      waits: true,
    };
    for (const id of [picked.cardId, ...(picked.alternative ? [picked.alternative] : [])]) {
      if (!state.usedCards.includes(id)) state.usedCards.push(id);
    }
    return;
  }
  const wasShown = !!was && !was.hidden;
  const knewKind = tile.scan?.kind !== undefined;
  delete tile.revealedCard;
  if (wasShown) revealCardOn(state, tile.id, cause);
  else if (knewKind) tile.scan = peekTile(state, tile.id);
  // Shown without its tier (Always Prepared I) stays that way.
  const now = state.section.tiles[tileId]?.revealedCard;
  if (was?.tierHidden && now) now.tierHidden = true;
}

/** "2 challenges, 1 opportunity, 0 Trials". */
function countWords(c: { challenge: number; opportunity: number; trial: number }): string {
  const part = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
  return [
    part(c.challenge, 'challenge', 'challenges'),
    part(c.opportunity, 'opportunity', 'opportunities'),
    part(c.trial, 'Trial', 'Trials'),
  ].join(', ');
}
