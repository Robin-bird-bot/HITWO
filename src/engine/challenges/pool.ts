/**
 * The biome's challenge pool, placed when the section is made
 * (docs/design/25-challenges-on-the-map.md, section 1). The Trail Infoboard
 * and Game Sight need to know what each tile holds ahead of time.
 *
 * 1. Each challenge tile's tier is rolled as before (`rolledTier`: fixed by
 *    the run, the section and the tile). A Challenge space plays one higher,
 *    an extreme space 2 or more higher (`spaceTier`).
 * 2. **The pool:** challenge tiles ÷ [1.6], rounded up, at least [5] and at
 *    most [10] cards (44-phase-12g.md, section 10; was ÷ 2.5, 3 to 7): only
 *    cards whose nodes fit one of the section's challenge tiles and whose
 *    "From" tier is at most the highest tier there; snow-only cards only on
 *    a snowy section. Cards that were in the last biome's pool are picked
 *    last. Cost cards make up a share of it by biome (none for now).
 * 3. **Placing:** every challenge tile gets a pool card that fits it,
 *    spread so each card gets a tile when the tiles allow (the most
 *    constrained tiles first, then the card with the fewest tiles). A card
 *    goes on at most [2] tiles (3 only when nothing else fits), and two
 *    tiles joined by a trail line don't get the same card when another
 *    fitting one is left. A tile no pool card fits gets a fitting card from
 *    outside, which joins the pool. Choice spaces get two different cards.
 * 4. **Stored on the tile,** hidden (`tile.revealedCard` with `hidden`):
 *    landing there opens it (its numbers rolled then), and scouting shows it.
 *
 * A minigame card's version (Trail Blocked!'s tree or rockslide) is picked
 * here too, by the tile. Gates nobody can know ahead (a Dog on the tile,
 * the afternoon) pass now and are checked on landing (see reveal.ts).
 *
 * Its own RNG (seeded by the run and the section), so placing never shifts
 * the run's other rolls.
 */
import { BALANCE } from '../../config/balance';
import { CARDS, CHALLENGES } from '../../content/challenges';
import { biomeStage } from '../areas';
import { seedRng, shuffle } from '../rng';
import type { GameState, RngState, Tile } from '../types';
import { customTwist } from '../custom';
import { isOneGame } from './gamesOff';
import { playsHere, versionFits, versionOff } from './gamesOff';
import { placePairs } from './pairs';
import { notPlayableYet, playable, spaceTier, TOP_TIER } from './pick';
import { pickSignTargets } from './trailSign';
import type { ChallengeDef, Gate } from './types';

const PB = BALANCE.challenges.pool;

/** A small, steady hash (FNV-1a), to seed the section's placing. */
function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** The tiles that hold a challenge: plain challenge tiles, Choice and Challenge spaces. */
export function challengeTiles(state: GameState): Tile[] {
  return Object.values(state.section.tiles)
    .filter(
      (t) =>
        t.kind === 'normal' &&
        !t.quiet &&
        !t.opportunity &&
        !t.wonder &&
        !t.visited &&
        t.special !== 'opportunity' &&
        // A Mystery space rolls its own when someone lands (47, section 15.6).
        t.special !== 'mystery' &&
        !(t.special && BALANCE.challenges.noCardOn.includes(t.special)),
    )
    .sort((a, b) => a.row - b.row || a.col - b.col);
}

/**
 * The next section's challenge tiers, counted, as its pool will place them
 * once the party moves on (What's ahead at the station, 43-phase-12f.md,
 * section 3). Tiers are rolled by the run, the section and the tile, so
 * this is what they'll be.
 */
export function nextSectionTiers(state: GameState): Map<number, number> {
  const next = state.station?.next;
  const counts = new Map<number, number>();
  if (!next) return counts;
  const view: GameState = { ...state, section: next, sectionIndex: state.sectionIndex + 1 };
  for (const t of challengeTiles(view)) {
    const tier = placedTier(view, t);
    counts.set(tier, (counts.get(tier) ?? 0) + 1);
  }
  return counts;
}

/** The tier a tile's challenge plays at (I to V): a Challenge space one higher, an extreme one 2 or more. */
export function placedTier(state: GameState, tile: Tile): number {
  return Math.max(1, Math.min(TOP_TIER, spaceTier(state, tile)));
}

/** Gates that can be checked ahead: snow. The rest (a Dog here, the afternoon) pass for now. */
function gateAhead(gate: Gate, state: GameState): boolean {
  return gate === 'snow' ? !!state.snowy : true;
}

const nodesFit = (card: ChallengeDef, tile: Tile) =>
  card.nodes === 'any' || tile.nodes.some((n) => n.type !== 'caps' && card.nodes.includes(n.type));

/** Can this card go on this tile (at its tier), as far as anyone can tell ahead? */
export function fitsTile(card: ChallengeDef, state: GameState, tile: Tile, tier: number): boolean {
  if (card.kind !== 'challenge' || notPlayableYet(card) || card.risk) return false;
  // A card for one biome fits nowhere else (47-opportunities-and-new-challenges.md,
  // section 9.3); in Custom's Random Mode, anywhere (56, section 9.7).
  const random = !!customTwist(state, 'randomMode');
  // A daily's One Game (74, section 4.4): its cards go on any challenge tile.
  const one = isOneGame(state, card);
  if (card.biomes && !random && !one && !card.biomes.includes(state.section.biome)) return false;
  if (card.tier > tier) return false;
  if (!one && !nodesFit(card, tile)) return false;
  // A Custom hike's minigames switched off (56, section 9.5).
  if (!playsHere(state, card, tile, tier)) return false;
  return (card.gates ?? []).every((g) => gateAhead(g, state));
}

/** The cards that may be in a pool at all (the testing tool can keep it to minigames). */
function candidates(state: GameState): ChallengeDef[] {
  return CHALLENGES.filter((c) => !state.testing?.minigamesOnly || !!c.minigame);
}

/**
 * A minigame card's version on this tile: the versions that fit its nodes,
 * tier and snow; among node-specific ones, one at random; otherwise the
 * first that fits. Undefined for a card without versions.
 */
export function pickVersion(
  card: ChallengeDef,
  state: Pick<GameState, 'snowy' | 'custom'>,
  tile: Pick<Tile, 'nodes'>,
  tier: number,
  rng: RngState,
): number | undefined {
  const versions = card.minigame?.versions;
  if (!versions?.length) return undefined;
  const fitting = versions
    .map((v, i) => ({ v, i }))
    .filter(({ v }) => versionFits(v, state, tile, tier));
  // A Custom hike's versions switched off are skipped (56, section 9.5).
  const on = fitting.filter(({ i }) => !versionOff(state, card, i));
  const ok = on.length ? on : fitting;
  const byNode = ok.filter(({ v }) => v.nodes);
  if (byNode.length) return shuffle(rng, byNode)[0]!.i;
  if (ok[0]) return ok[0].i;
  // Nothing fits: the first version (the first that's on, on a Custom hike).
  return Math.max(
    0,
    versions.findIndex((_, i) => !versionOff(state, card, i)),
  );
}

/** Which biome of the run this is (0, 1 or 2), for the cost-card share. */
function biomeIndex(state: GameState): number {
  // The section's place in the run, whichever biome it is (43-phase-12f.md,
  // section 4); on a one-biome hike, the area reached (56, section 18.2).
  return Math.max(0, Math.min(2, biomeStage(state)));
}

/**
 * Picks the section's pool and places it on its challenge tiles. Tiles that
 * already hold a card (scouted, or placed before) keep it.
 */
export function placePool(state: GameState): void {
  const rng = seedRng(hash(`${state.seed}|${state.sectionIndex}|pool`));
  const tiles = challengeTiles(state).filter((t) => !t.revealedCard);
  const tierOf = new Map(tiles.map((t) => [t.id, placedTier(state, t)]));
  // Fresh cards first: the last biome's pool goes to the back (a stable sort keeps the shuffle).
  const last = new Set(state.lastPool ?? []);
  const fresh = (list: readonly ChallengeDef[]) =>
    [...list].sort((a, b) => Number(last.has(a.id)) - Number(last.has(b.id)));
  const all = candidates(state);
  // Cards that fit at least one of the tiles, at its tier.
  const usable = all.filter((c) => tiles.some((t) => fitsTile(c, state, t, tierOf.get(t.id)!)));

  // Each card's tiles, and a matching of cards to tiles: a card joins the
  // pool only if every pool card can still have a tile of its own (it may
  // move a card already seated to another of that card's tiles).
  const fitsOf = (c: ChallengeDef) => tiles.filter((t) => fitsTile(c, state, t, tierOf.get(t.id)!));
  const holder = new Map<string, ChallengeDef>();
  const seat = (card: ChallengeDef, seen: Set<string>): boolean => {
    for (const t of fitsOf(card)) {
      if (seen.has(t.id)) continue;
      seen.add(t.id);
      const there = holder.get(t.id);
      if (!there || seat(there, seen)) {
        holder.set(t.id, card);
        return true;
      }
    }
    return false;
  };

  // The pool: a share of cost cards by biome, the rest minigames.
  const size = Math.max(PB.min, Math.min(PB.max, Math.ceil(tiles.length / PB.tilesPerCard)));
  const share = PB.costShare[biomeIndex(state)] ?? PB.costShare[PB.costShare.length - 1]!;
  const wantCost = state.testing?.minigamesOnly ? 0 : Math.round(size * share);
  const pool: ChallengeDef[] = [];
  const fill = (from: readonly ChallengeDef[], upTo: number) => {
    for (const c of fresh(shuffle(rng, from))) {
      if (pool.length >= upTo) return;
      if (!pool.includes(c) && seat(c, new Set())) pool.push(c);
    }
  };
  // The biome's own cards first, so each biome reliably shows them (47, section
  // 9.3). Custom's Random Mode ignores the biome (56, section 9.7).
  if (!customTwist(state, 'randomMode')) {
    fill(
      usable.filter((c) => c.biomes?.includes(state.section.biome)),
      size,
    );
  }
  fill(
    usable.filter((c) => !c.minigame),
    wantCost,
  );
  fill(
    usable.filter((c) => !!c.minigame),
    size,
  );
  // Short of one kind: fill up from the other.
  fill(usable, size);
  const first = holder;

  // Then the other tiles: the most constrained first; each gets the fitting pool card with the fewest tiles.
  const count = new Map<string, number>(pool.map((c) => [c.id, 0]));
  for (const card of first.values()) count.set(card.id, 1);
  const fitting = (t: Tile, list: readonly ChallengeDef[]) =>
    list.filter((c) => fitsTile(c, state, t, tierOf.get(t.id)!));
  const order = shuffle(rng, tiles).sort(
    (a, b) => fitting(a, pool).length - fitting(b, pool).length,
  );
  // Each tile's card so far, and the tiles a trail line joins it to.
  const placed = new Map<string, string>(
    [...first.entries()].map(([tileId, card]) => [tileId, card.id]),
  );
  const joined = new Map<string, string[]>();
  for (const line of state.section.lines) {
    joined.set(line.a, [...(joined.get(line.a) ?? []), line.b]);
    joined.set(line.b, [...(joined.get(line.b) ?? []), line.a]);
  }
  const besides = (t: Tile) =>
    new Set((joined.get(t.id) ?? []).flatMap((id) => placed.get(id) ?? []));
  const uses = (c: ChallengeDef) => count.get(c.id) ?? 0;
  const pickFor = (t: Tile, not?: string): ChallengeDef | undefined => {
    const near = besides(t);
    const inPool = fitting(t, pool).filter((c) => c.id !== not);
    const outside = fitting(t, all).filter((c) => c.id !== not && !pool.includes(c));
    // The rules, loosened one at a time: at most [2] tiles a card, no
    // neighbours alike, then a card from outside, then a third tile.
    const tries: [readonly ChallengeDef[], boolean][] = [
      [inPool.filter((c) => uses(c) < PB.maxTiles && !near.has(c.id)), false],
      [outside.filter((c) => !near.has(c.id)), true],
      [inPool.filter((c) => uses(c) < PB.maxTiles), false],
      [outside, true],
      [inPool.filter((c) => uses(c) <= PB.maxTiles && !near.has(c.id)), false],
      [inPool, false],
    ];
    const [options, joins] = tries.find(([list]) => list.length > 0) ?? [[], false];
    if (!options.length) return undefined;
    let card: ChallengeDef;
    if (joins) {
      // Nothing in the pool will do: a fitting card from outside joins it (a fresh one first).
      card = fresh(shuffle(rng, options))[0]!;
      pool.push(card);
      count.set(card.id, 0);
    } else {
      const least = Math.min(...options.map(uses));
      card = shuffle(
        rng,
        options.filter((c) => uses(c) === least),
      )[0]!;
    }
    count.set(card.id, uses(card) + 1);
    return card;
  };
  for (const t of order) {
    const card = first.get(t.id) ?? pickFor(t);
    if (!card) continue;
    placed.set(t.id, card.id);
    const shown = tierOf.get(t.id)!;
    const { tier, scale } = playable(shown);
    const second = t.special === 'choice' ? pickFor(t, card.id) : undefined;
    const version = pickVersion(card, state, t, shown, rng);
    t.revealedCard = {
      cardId: card.id,
      tier,
      scale,
      shownTier: shown,
      ...(second ? { alternative: second.id } : {}),
      ...(version !== undefined ? { version } : {}),
      hidden: true,
    };
  }
  state.section.pool = pool.map((c) => c.id);
  // An online hike's pair tiles (89, section 1): last, so a hike alone rolls the same as ever.
  placePairs(state, rng, tiles);
  // The Trail Signs pick their tiles from the cards just placed (their own stream).
  pickSignTargets(state);
}

/** The section's pool cards (the Infoboard's posters), in order. */
export const poolCards = (state: GameState): ChallengeDef[] =>
  (state.section.pool ?? [])
    .map((id) => CARDS[id])
    .filter((c): c is ChallengeDef => !!c && c.kind === 'challenge');
