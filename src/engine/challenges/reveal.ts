/**
 * Opening a challenge (01-design-doc.md, "Triggering"): the first hiker to
 * land on a tile triggers its card, once, however they got there. Only the
 * hikers on the tile then are affected.
 *
 * - Picking and rolling happen here, so a reload mid-challenge shows the same
 *   card with the same numbers.
 * - A tile landed on while another challenge is open (a hiker swept onto it)
 *   waits in a queue and opens next.
 */
import { BALANCE } from '../../config/balance';
import { ITEMS } from '../../content';
import { CARDS, CHALLENGES } from '../../content/challenges';
import { ENABLE_WONDERS } from '../../content/wonders';
import {
  bringsPastChance,
  fireRevealChallenge,
  hidesFrom,
  hikerHas,
  sitOutChance,
  skipsChallenges,
  moraleLuckOf,
} from '../effects';
import { pushEvent } from '../log';
import { pick, roll, weightedPick } from '../rng';
import type {
  GameState,
  Hiker,
  HikerId,
  OpenChallenge,
  QueuedReveal,
  ReplacedCard,
  RngState,
  Tile,
  TileId,
} from '../types';
import {
  extremeTier,
  gatePasses,
  notPlayableYet,
  pickForTile,
  playable,
  type Picked,
} from './pick';
import { togetherCard } from './pairs';
import { fitsTile, poolCards } from './pool';
import { rollCard } from './rolls';
import { revealWonder } from '../wonders/wonders';
import { pickTrialTargets } from './trials';
import type { CardDef, ChallengeDef } from './types';
import {
  meetMonster,
  monsterCard,
  monsterHikers,
  monsterTier,
  monsterWaits,
  type MonsterVersion,
} from './woodsMonster';
import { drawGifts } from './woodsMonsterGift';
import { WOODS_MONSTER_GIFT } from '../../content/minigameChallenges';
import { customHelper } from '../custom';
import { holdsArrivals } from '../coop';

/** Hikers on a tile who can be affected (not abandoned). */
function hikersHere(state: GameState, tileId: TileId, only?: readonly HikerId[]): Hiker[] {
  return state.hikers.filter(
    (h) =>
      h.tileId === tileId &&
      h.status !== 'abandoned' &&
      (only === undefined || only.includes(h.id)),
  );
}

/** A challenge of a given tier and node, for a card that starts another (Bear Country). */
function forcedPick(state: GameState, forced: NonNullable<QueuedReveal['forced']>) {
  const fits = CHALLENGES.filter(
    (c) =>
      c.tier === forced.tier &&
      (c.nodes === 'any' || c.nodes.includes(forced.node)) &&
      !notPlayableYet(c),
  );
  const fresh = fits.filter((c) => !state.usedCards.includes(c.id));
  const from = fresh.length ? fresh : fits;
  return from.length ? pick(state.rng, from) : undefined;
}

/** Does landing on this tile trigger a card? Not the trailhead, the checkpoint or a visited tile. */
export function triggers(state: GameState, tileId: TileId): boolean {
  const tile = state.section.tiles[tileId];
  if (!tile || tile.kind !== 'normal' || tile.quiet) return false;
  return !(tile.special && BALANCE.challenges.noCardOn.includes(tile.special));
}

/**
 * Called when hikers land on a tile nobody had landed on. Picks and rolls its
 * card and opens it, or queues the tile if a challenge is already open (or
 * reward crates are waiting).
 */
export function revealTile(
  state: GameState,
  tileId: TileId,
  hikerIds: readonly HikerId[],
  forced?: QueuedReveal['forced'],
  leaderId?: HikerId,
): void {
  // A Wonder never draws a card: landing there reveals it, even mid-challenge.
  // Wonders are switched off for now (Phase 10.6).
  if (ENABLE_WONDERS && state.section.tiles[tileId]?.wonder) {
    revealWonder(state, tileId);
    return;
  }
  if (state.noChallenges || !triggers(state, tileId)) return;
  // A challenge open, or reward crates or a Geocache waiting: it opens after.
  // Online, it waits for everyone's moves (87, section 4.4).
  if (state.challenge || state.crates || state.geoCache || holdsArrivals(state)) {
    // Online, hikers who land on one tile in a round face it together.
    const waiting = holdsArrivals(state) && !forced ? queuedHere(state, tileId) : undefined;
    if (waiting) {
      waiting.hikerIds = [...new Set([...waiting.hikerIds, ...hikerIds])];
      return;
    }
    state.challengeQueue = [
      ...(state.challengeQueue ?? []),
      {
        tileId,
        hikerIds: [...hikerIds],
        ...(forced ? { forced } : {}),
        ...(leaderId ? { leaderId } : {}),
      },
    ];
    return;
  }
  const tile = state.section.tiles[tileId];
  // A Trespasser's day: no card triggers for them, and they aren't part of one (Phase 10a).
  // TODO(wyatt): a tile a Trespasser lands on alone never triggers its card.
  // Prepper (Phase 10.7): a card already shown waits for the others; alone, it stays.
  const shown = !!tile && cardShown(tile);
  const here = hikersHere(state, tileId, hikerIds).filter(
    (h) => !skipsChallenges(state, h) && !(shown && hikerHas(state, h, 'skipsRevealed')),
  );
  if (!tile || !here.length) return;

  // A card placed with the pool, or revealed early (Old Firewatch Tower): it
  // opens now, with its numbers rolled now.
  if (tile.revealedCard && CARDS[tile.revealedCard.cardId]) swapIfGateFails(state, tileId, here);
  const early = tile.revealedCard;
  const stored = early && CARDS[early.cardId];
  if (early && stored) {
    // A spring left here waits for the encounter button, not a landing (47, section 7.8).
    if (stored.kind === 'opportunity' && stored.soaks && early.soaks !== undefined) return;
    // An opportunity left face up opens only for hikers who haven't used it (47, section 5.2).
    const fresh = early.usedBy ? here.filter((h) => !early.usedBy!.includes(h.id)) : here;
    if (!fresh.length) return;
    // The Woods Monster may be waiting instead (53-dec-7, section 17): asked
    // while the card is still on the tile, since a card shown there was seen.
    // Hidden and Tiny don't keep anyone from him (84, section 3.1).
    const monster = monsterWaits(state, tile, stored, early.alternative);
    if (monster && stored.kind !== 'trial') {
      delete tile.revealedCard;
      const replaced = {
        cardId: stored.id,
        tier: early.shownTier ?? early.tier,
        ...(early.version !== undefined ? { version: early.version } : {}),
      };
      openMonster(state, monster, replaced, stored, tileId, leaderId, fresh[0]?.id);
      return;
    }
    // Everyone here hides from it (Hidden): it stays, face up, for whoever comes next.
    if (stored.kind === 'challenge' && fresh.every((h) => hidesFrom(state, h))) {
      leaveShown(state, tileId, fresh, { ...early });
      return;
    }
    // Tiny (58, section 3): a hiker may sit it out; nobody left to face it, it waits.
    const tiny = tinyOut(state, stored, fresh);
    if (nobodyLeft(state, fresh, tiny)) {
      leaveWaiting(state, tileId, tiny, { ...early });
      return;
    }
    const facing = fresh.filter((h) => !tiny.some((t) => t.hikerId === h.id));
    delete tile.revealedCard;
    const faced = sitOut(state, stored, facing, leaderId);
    const out = [...tiny, ...faced.sitOut];
    // Two players' hikers on a pair tile: its co-op game, in the card's place (89, section 1).
    const together = togetherCard(state, tile, faced.ids);
    const pair = tile.together;
    delete tile.together;
    if (together) {
      openCard(state, together, tileId, faced.ids, {
        ...(out.length ? { sitOut: out } : {}),
        tier: early.tier,
        scale: early.scale,
        ...(early.shownTier ? { shownTier: early.shownTier } : {}),
        ...(pair?.version !== undefined ? { version: pair.version } : {}),
        ...(shown ? { faceUp: true } : {}),
      });
      markLeader(state, tileId, leaderId);
      return;
    }
    openCard(state, stored, tileId, faced.ids, {
      ...(out.length ? { sitOut: out } : {}),
      tier: early.tier,
      scale: early.scale,
      ...(early.shownTier ? { shownTier: early.shownTier } : {}),
      ...(early.alternative ? { alternative: early.alternative } : {}),
      ...(early.version !== undefined ? { version: early.version } : {}),
      ...(shown ? { faceUp: true } : {}),
      ...(early.usedBy ? { usedBy: early.usedBy } : {}),
    });
    markLeader(state, tileId, leaderId);
    return;
  }

  if (forced) {
    const card = forcedPick(state, forced);
    if (card)
      openCard(
        state,
        card,
        tileId,
        here.map((h) => h.id),
        { tier: forced.tier, scale: 1 },
      );
    return;
  }
  const picked = pickForTile(state, state.rng, tile, here);
  const card = picked && CARDS[picked.cardId];
  if (!picked || !card) return;
  const monster = monsterWaits(state, tile, card, picked.alternative);
  if (monster && card.kind !== 'trial') {
    const replaced = { cardId: card.id, tier: picked.shownTier };
    openMonster(state, monster, replaced, card, tileId, leaderId, here[0]?.id);
    return;
  }
  if (card.kind === 'challenge' && here.every((h) => hidesFrom(state, h))) {
    for (const id of [card.id, ...(picked.alternative ? [picked.alternative] : [])]) {
      if (!state.usedCards.includes(id)) state.usedCards.push(id);
    }
    leaveShown(state, tileId, here, {
      cardId: card.id,
      tier: picked.tier,
      scale: picked.scale,
      shownTier: picked.shownTier,
      ...(picked.alternative ? { alternative: picked.alternative } : {}),
    });
    return;
  }
  // Tiny: nobody left to face it, the card is placed here face down and waits.
  const tiny = tinyOut(state, card, here);
  if (nobodyLeft(state, here, tiny)) {
    for (const id of [card.id, ...(picked.alternative ? [picked.alternative] : [])]) {
      if (!state.usedCards.includes(id)) state.usedCards.push(id);
    }
    leaveWaiting(state, tileId, tiny, {
      cardId: card.id,
      tier: picked.tier,
      scale: picked.scale,
      shownTier: picked.shownTier,
      ...(picked.alternative ? { alternative: picked.alternative } : {}),
      hidden: true,
    });
    return;
  }
  const facing = here.filter((h) => !tiny.some((t) => t.hikerId === h.id));
  const faced = sitOut(state, card, facing, leaderId);
  const out = [...tiny, ...faced.sitOut];
  const together = togetherCard(state, tile, faced.ids);
  const pair = tile.together;
  delete tile.together;
  openCard(state, together ?? card, tileId, faced.ids, {
    ...(together
      ? {
          tier: picked.tier,
          scale: picked.scale,
          shownTier: picked.shownTier,
          ...(pair?.version !== undefined ? { version: pair.version } : {}),
        }
      : picked),
    ...(out.length ? { sitOut: out } : {}),
  });
  markLeader(state, tileId, leaderId);
}

type SitOut = NonNullable<OpenChallenge['sitOut']>;

/**
 * Tiny (58-hikers-unlocks-and-crafters.md, section 3): each hiker here who'd
 * face a challenge rolls their chance to sit it out (no pass, no fail, no XP).
 */
function tinyOut(state: GameState, card: CardDef, here: readonly Hiker[]): SitOut {
  if (card.kind !== 'challenge') return [];
  return here.flatMap((h) => {
    if (hidesFrom(state, h)) return [];
    const by = sitOutChance(state, h);
    return by && (by.chance >= 1 || roll(state.rng, by.chance))
      ? [{ hikerId: h.id, source: by.source }]
      : [];
  });
}

/** Everyone here sits it out (Tiny), or hides (Hidden), and at least one by Tiny. */
const nobodyLeft = (state: GameState, here: readonly Hiker[], tiny: SitOut) =>
  tiny.length > 0 &&
  here.every((h) => tiny.some((t) => t.hikerId === h.id) || !!hidesFrom(state, h));

/**
 * A challenge nobody faced (Tiny, alone): it doesn't trigger. Its card stays
 * on the tile as it was (face down if it was) and opens on the next landing.
 */
function leaveWaiting(
  state: GameState,
  tileId: TileId,
  tiny: SitOut,
  placed: NonNullable<Tile['revealedCard']>,
): void {
  const tile = state.section.tiles[tileId];
  if (!tile) return;
  tile.revealedCard = { ...placed, waits: true };
  for (const t of tiny) {
    const name = state.hikers.find((h) => h.id === t.hikerId)?.name ?? t.hikerId;
    pushEvent(state, {
      kind: 'trait',
      hikerId: t.hikerId,
      trait: t.source,
      text: `${name} sits this one out. The challenge stays here.`,
    });
  }
}

/**
 * The Woods Monster opens in place of a card (53-dec-7, section 17; 84), for
 * every active hiker in the party, wherever they are, and nobody sits it out.
 *
 * - **His Dodge:** one tier higher than the card (at most V), with its
 *   punishment. His rolls use the card's numbers.
 * - **His gift:** three gifts, drawn now from the tile's own stream.
 */
function openMonster(
  state: GameState,
  version: MonsterVersion,
  replaced: ReplacedCard,
  card: ChallengeDef,
  tileId: TileId,
  leaderId: HikerId | undefined,
  metBy: HikerId | undefined,
): void {
  const party = monsterHikers(state).map((h) => h.id);
  // Online, a tie over his gifts goes to the player whose hiker met him (87, section 4.7).
  const met = leaderId ?? metBy;
  meetMonster(state);
  if (version === 'gift') {
    const { tier, scale, shownTier } = playable(replaced.tier);
    openCard(state, WOODS_MONSTER_GIFT, tileId, party, { tier, scale, shownTier, replaced });
    const open: OpenChallenge | undefined = state.challenge;
    if (open) open.gifts = drawGifts(state, tileId);
    if (open && met && state.coop?.flow) open.metBy = met;
    return;
  }
  const { tier, scale, shownTier } = playable(monsterTier(replaced.tier));
  openCard(state, monsterCard(card), tileId, party, { tier, scale, shownTier, replaced });
  markLeader(state, tileId, leaderId);
}

/**
 * A challenge everyone on the tile hides from (Hidden; 55, section 31): its
 * card stays there, face up, for whoever comes next, and the log says why.
 */
function leaveShown(
  state: GameState,
  tileId: TileId,
  here: readonly Hiker[],
  placed: NonNullable<Tile['revealedCard']>,
): void {
  const tile = state.section.tiles[tileId];
  if (!tile) return;
  delete placed.hidden;
  tile.revealedCard = placed;
  for (const h of here) {
    const by = hidesFrom(state, h);
    if (by) pushEvent(state, { kind: 'trait', hikerId: h.id, trait: by.source, text: by.line });
  }
}

/**
 * Alpha Dog II (42-phase-12e.md, section 15): each hiker the leader brought
 * onto a challenge rolls the leader's chance not to face it. A hiker who
 * skips stays on the tile but sits the challenge out. A hiker who hides
 * (Hidden; 55, section 31) sits every challenge out.
 */
function sitOut(
  state: GameState,
  card: CardDef,
  here: readonly Hiker[],
  leaderId: HikerId | undefined,
): { ids: HikerId[]; sitOut: NonNullable<OpenChallenge['sitOut']> } {
  const hiding: NonNullable<OpenChallenge['sitOut']> =
    card.kind === 'challenge'
      ? here.flatMap((h) => {
          const by = hidesFrom(state, h);
          return by ? [{ hikerId: h.id, source: by.source, line: by.line }] : [];
        })
      : [];
  const facing = here.filter((h) => !hiding.some((x) => x.hikerId === h.id));
  const all = { ids: facing.map((h) => h.id), sitOut: hiding };
  const leader = leaderId ? facing.find((h) => h.id === leaderId) : undefined;
  if (!leader || card.kind !== 'challenge') return all;
  const chance = bringsPastChance(state, leader);
  if (chance <= 0) return all;
  const out = facing.filter((h) => h !== leader && (chance >= 1 || roll(state.rng, chance)));
  if (!out.length) return all;
  return {
    ids: facing.filter((h) => !out.includes(h)).map((h) => h.id),
    sitOut: [...hiding, ...out.map((h) => ({ hikerId: h.id, source: 'Alpha Dog' }))],
  };
}

/**
 * A placed card whose gate nobody could know ahead fails when the hikers
 * land (no Dog here for the Dog Waste Zone, nobody without clothing for
 * Sunburn): another pool card that fits the tile plays instead, and the
 * tile's placement moves to it (25-challenges-on-the-map.md, section 1).
 */
function swapIfGateFails(state: GameState, tileId: TileId, here: readonly Hiker[]): void {
  const tile = state.section.tiles[tileId];
  const placed = tile?.revealedCard;
  const card = placed && CARDS[placed.cardId];
  if (!tile || !placed || !card || card.kind !== 'challenge') return;
  if (playsHere(state, card, here)) return;
  const tier = placed.shownTier ?? placed.tier;
  const other = poolCards(state).find(
    (c) => c.id !== card.id && fitsTile(c, state, tile, tier) && playsHere(state, c, here),
  );
  if (!other) return;
  tile.revealedCard = { ...placed, cardId: other.id };
  delete tile.revealedCard.version;
}

/** Do this card's gates pass now, and does it judge anyone here? */
function playsHere(state: GameState, card: ChallengeDef, here: readonly Hiker[]): boolean {
  if (!(card.gates ?? []).every((g) => gatePasses(g, state, here))) return false;
  if (card.who === 'noClothing') return here.some((h) => !wearsAnything(h));
  return true;
}

const wearsAnything = (h: Hiker) =>
  Object.values(h.inventory.equipped).some((i) => i && ITEMS[i.itemId]?.type === 'clothes');

/** The challenge just opened on this tile was led onto by this hiker's Move All (Alpha Dog). */
function markLeader(state: GameState, tileId: TileId, leaderId: HikerId | undefined): void {
  const open = state.challenge;
  if (leaderId && open?.tileId === tileId) open.leaderId = leaderId;
}

/** Opens a card on a tile: rolls its numbers and marks it used in this section. */
export function openCard(
  state: GameState,
  card: CardDef,
  tileId: TileId,
  hikerIds: readonly HikerId[],
  picked: Pick<Picked, 'tier' | 'scale' | 'alternative'> & {
    shownTier?: number;
    /**
     * Open it as if the tile were this space, or (null) no challenge space
     * (the debug panel); left out, the tile's own.
     */
    space?: 'challenge' | 'extreme' | null;
    version?: number;
    sitOut?: OpenChallenge['sitOut'];
    /** Its card was face up on the map before anyone landed (47, section 3.1). */
    faceUp?: boolean;
    /** An opportunity's hikers who've used it already (47, section 5.2). */
    usedBy?: HikerId[];
    /** The Woods Monster took this card's place (53-dec-7, section 17). */
    replaced?: ReplacedCard;
  },
): void {
  // The Woods Monster comes for the hikers he's told, wherever they are (84, section 3.1).
  const here = picked.replaced
    ? state.hikers.filter((h) => hikerIds.includes(h.id))
    : hikersHere(state, tileId, hikerIds);
  const tile = state.section.tiles[tileId];
  // A challenge's numbers follow the tile's tier (24-challenges-reset.md, sections 2 and 4).
  const at = picked.shownTier ?? picked.tier;
  const own = (h: Hiker) => moraleLuckOf(state, h);
  const rolls = rollCard(state.rng, card, here, picked.scale, undefined, at, own);
  // Hot Springs: its soaks, rolled as it's found ("4 SOAKS" on the card).
  const soaks = card.kind === 'opportunity' && card.soaks ? rollSoaks(state.rng) : undefined;
  if (soaks !== undefined) rolls.x = { ...rolls.x, soaks };
  // A Choice space rolls both, so each shows its real numbers before the pick.
  const other = picked.alternative ? CARDS[picked.alternative] : undefined;
  // A challenge space's or an extreme space's challenge opens the reward crates when passed.
  const space =
    picked.space !== undefined
      ? picked.space
      : tile?.special === 'challenge' || tile?.special === 'extreme'
        ? tile.special
        : null;
  const special = card.kind === 'challenge' && space ? space : undefined;
  const extraTiers = special === 'extreme' && tile ? extremeTier(state, tile).added : undefined;
  const open: OpenChallenge = {
    cardId: card.id,
    tileId,
    tier: picked.tier,
    scale: picked.scale,
    ...(picked.shownTier ? { shownTier: picked.shownTier } : {}),
    hikerIds: here.map((h) => h.id),
    rolls,
    ...(special ? { special } : {}),
    ...(extraTiers !== undefined ? { extraTiers } : {}),
    ...(other
      ? {
          alternative: {
            cardId: other.id,
            rolls: rollCard(state.rng, other, here, picked.scale, undefined, at, own),
          },
        }
      : {}),
    ...(picked.version !== undefined ? { version: picked.version } : {}),
    ...(picked.sitOut?.length ? { sitOut: picked.sitOut } : {}),
    ...(picked.faceUp ? { faceUp: true as const } : {}),
    ...(picked.usedBy?.length ? { usedBy: picked.usedBy } : {}),
    ...(soaks !== undefined ? { soaks } : {}),
    ...(picked.replaced ? { replaced: picked.replaced } : {}),
  };
  const targets = card.kind === 'trial' ? pickTrialTargets(state, card, tileId) : undefined;
  if (targets) open.trial = targets;
  state.challenge = open;
  for (const id of [card.id, ...(other ? [other.id] : [])]) {
    if (!state.usedCards.includes(id)) state.usedCards.push(id);
  }
  pushEvent(state, {
    kind: 'challengeOpened',
    cardId: card.id,
    ...(picked.version !== undefined ? { version: picked.version } : {}),
    tileId,
    tier: at,
    ...(picked.faceUp ? { faceUp: true as const } : {}),
    ...(picked.replaced ? { replaced: picked.replaced } : {}),
  });
}

/** A new hot spring's soaks: 3–8 by the weights, 4 the most likely and 8 rare (47, section 7.8). */
export function rollSoaks(rng: RngState): number {
  const W = BALANCE.opportunities.hotSprings.soaks;
  return weightedPick(
    rng,
    Object.entries(W).map(([n, weight]) => ({ item: Number(n), weight })),
  );
}

/** A tile's place in the queue, if hikers landed there already and it hasn't opened. */
const queuedHere = (state: GameState, tileId: TileId): QueuedReveal | undefined =>
  state.challengeQueue?.find((q) => q.tileId === tileId && !q.forced);

/**
 * Does landing here now open its card, or (online) join the hikers who landed
 * here this round and wait for it to open (87, section 4.4)?
 */
export const opensFor = (state: GameState, tile: Tile | undefined): boolean =>
  !!tile && (opensOnArrival(tile) || (holdsArrivals(state) && !!queuedHere(state, tile.id)));

/** After a challenge is resolved (and its crates claimed): open the next queued tile, if any. */
export function openNext(state: GameState): void {
  while (
    !state.challenge &&
    !state.crates &&
    !state.geoCache &&
    !holdsArrivals(state) &&
    state.challengeQueue?.length
  ) {
    const [next, ...rest] = state.challengeQueue;
    if (rest.length) state.challengeQueue = rest;
    else delete state.challengeQueue;
    if (next) revealTile(state, next.tileId, next.hikerIds, next.forced, next.leaderId);
  }
}

/**
 * Custom's Map Revealed (56-custom-black-diamond-and-shop.md, section 9.7): a
 * new section starts with every tile's nodes shown and its card picked and
 * shown (a Mystery space stays "?"). Quiet: no log line for each tile.
 */
export function revealWholeMap(state: GameState): void {
  if (!customHelper(state, 'mapRevealed')) return;
  for (const tile of Object.values(state.section.tiles)) {
    for (const n of tile.nodes) n.revealed = true;
    if (tile.special === 'mystery') continue;
    if (!tile.revealedCard) peekTile(state, tile.id);
    if (tile.revealedCard?.hidden) delete tile.revealedCard.hidden;
  }
}

/**
 * Reveals a tile's card before anyone lands there (Old Firewatch Tower): it's
 * picked now and shown on the map, and opens as usual when someone arrives.
 * Returns the card (or Wonder) id, or nothing if the tile has nothing to show.
 *
 * A Wonder's tile reveals the Wonder instead (Nov 6 update, 3a).
 */
export function revealCardOn(
  state: GameState,
  tileId: TileId,
  cause: string,
  by?: Hiker,
): string | undefined {
  const tile = state.section.tiles[tileId];
  if (ENABLE_WONDERS && tile?.wonder) {
    return revealWonder(state, tileId, cause) ? tile.wonder.id : undefined;
  }
  if (!tile || tile.visited || !triggers(state, tileId)) return undefined;
  // A Mystery space stays "?" until someone lands there (47, section 15.6).
  if (tile.special === 'mystery') return undefined;
  // Picked already but not shown (a Security Camera): show it now.
  if (tile.revealedCard?.hidden) {
    delete tile.revealedCard.hidden;
    const { cardId, version } = tile.revealedCard;
    pushEvent(state, {
      kind: 'revealedCard',
      tileId,
      cardId,
      ...(version !== undefined ? { version } : {}),
      cause,
    });
    return revealedBy(state, tileId, tile.revealedCard.cardId, by);
  }
  if (tile.revealedCard) return undefined;
  const picked = pickForTile(state, state.rng, tile, []);
  if (!picked) return undefined;
  tile.revealedCard = {
    cardId: picked.cardId,
    tier: picked.tier,
    scale: picked.scale,
    shownTier: picked.shownTier,
    ...(picked.alternative ? { alternative: picked.alternative } : {}),
  };
  for (const id of [picked.cardId, ...(picked.alternative ? [picked.alternative] : [])]) {
    if (!state.usedCards.includes(id)) state.usedCards.push(id);
  }
  pushEvent(state, { kind: 'revealedCard', tileId, cardId: picked.cardId, cause });
  return revealedBy(state, tileId, picked.cardId, by);
}

/**
 * A hiker revealed a challenge: their traits hear of it (Prepper II may drop
 * it a tier, which picks its card again). Returns the card now on the tile.
 */
function revealedBy(state: GameState, tileId: TileId, cardId: string, by?: Hiker): string {
  if (!by || CARDS[cardId]?.kind !== 'challenge') return cardId;
  fireRevealChallenge(state, by, tileId);
  return state.section.tiles[tileId]?.revealedCard?.cardId ?? cardId;
}

/**
 * Does landing here open a card? A tile nobody has reached, or one whose shown
 * card is still waiting: a Prepper landed there alone (Phase 10.7).
 */
export const opensOnArrival = (tile: {
  visited?: boolean;
  revealedCard?: { hidden?: true; waits?: true };
}) => !tile.visited || cardShown(tile) || !!tile.revealedCard?.waits;

/** Is this tile's early card shown on the map (not just picked by a scouting tool)? */
export const cardShown = (tile: { revealedCard?: { hidden?: true } }) =>
  !!tile.revealedCard && !tile.revealedCard.hidden;

/**
 * What a tile nobody has reached holds, for the scouting tools: a card or
 * not, and its kind and tier. Knowing the kind means picking the card now,
 * without showing it; it opens as usual when someone lands there.
 */
export function peekTile(
  state: GameState,
  tileId: TileId,
  /** The stream to pick with: the game's own, or one of its own (a Trail Sign's). */
  rng: RngState = state.rng,
): { has: boolean; kind?: 'challenge' | 'opportunity' | 'trial'; tier?: number } {
  const tile = state.section.tiles[tileId];
  if (!tile || tile.visited || state.noChallenges || !triggers(state, tileId))
    return { has: false };
  if (!tile.revealedCard) {
    const picked = pickForTile(state, rng, tile, []);
    if (!picked) return { has: false };
    tile.revealedCard = {
      cardId: picked.cardId,
      tier: picked.tier,
      scale: picked.scale,
      shownTier: picked.shownTier,
      ...(picked.alternative ? { alternative: picked.alternative } : {}),
      hidden: true,
    };
    for (const id of [picked.cardId, ...(picked.alternative ? [picked.alternative] : [])]) {
      if (!state.usedCards.includes(id)) state.usedCards.push(id);
    }
  }
  const card = CARDS[tile.revealedCard.cardId];
  return card
    ? {
        has: true,
        kind: card.kind,
        tier: tile.revealedCard.shownTier ?? tile.revealedCard.tier,
      }
    : { has: false };
}
