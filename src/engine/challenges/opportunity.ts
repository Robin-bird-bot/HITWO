/**
 * Opportunities, rebuilt (47-opportunities-and-new-challenges.md, sections 5
 * and 7): everyone on the tile takes part, each hiker keeps their own
 * winnings, and each hiker can use a tile's opportunity once.
 *
 * - **A minigame opportunity** ends with `resolveMinigameOpportunity`: the
 *   game's `wins` go to each hiker (resources into their own pack, stats and
 *   conditions onto them, caps to the party purse, items rolled here), what
 *   Snake Slots took for spins and the caps Citro Tub's extra picks cost
 *   come out first, and a `gained` line is
 *   logged per hiker. No pass or fail: no challenge count, and no XP but
 *   the XP a game gives as a prize (Cocoa Counter's top prize: 53,
 *   section 18), which is a reward's (gainXp, into the party bar).
 * - **A one-button opportunity** is pressed per hiker (`pressButton`), and
 *   `closeOpportunity` (DONE) closes it: Secret Tunnel's hikers go through
 *   then.
 * - **One use each:** when it closes, the card stays face up on the tile
 *   (`usedBy`) until every hiker in the party has used it. A hiker who lands
 *   there later and hasn't gets it; one who has passes through.
 * - **Hot Springs** (7.8) has soaks for anyone instead: a `soak` is the
 *   hiker's action for the phase, and the spring is gone at none.
 */
import { BALANCE } from '../../config/balance';
import { CARDS } from '../../content';
import { RESOURCES } from '../../content/resources';
import { addCondition } from '../conditions';
import { gainCaps } from '../effects';
import { resourceCount, resourceLimit } from '../inventory';
import { cardSource } from '../injuries';
import { pushEvent } from '../log';
import { countGameBeaten, countOpportunity } from '../stampCounts';
import { changeStat } from '../stats';
import { gainXp } from '../xp';
import type { GameState, Hiker, HikerId, OpenChallenge, ResourceId } from '../types';
import { phaseActionReason, spendAction } from '../actions/common';
import { applyEffects } from './applyEffects';
import { openMinigameCard, spendPrepare, validatePrepSpend, type PrepSpend } from './minigame';
import { openNext, revealTile } from './reveal';
import { challengeHikers, openCardDef } from './resolve';
import type { ChallengeDef, Effect } from './types';

/** An item a game wins, rolled here (src/minigames/types.ts, ItemPrize). */
export type OpportunityItem =
  'any' | 'tier3' | 'shelter' | 'gear' | 'trailMix' | 'ofTier' | 'tierUp';

/** What a hiker won in an opportunity game (src/minigames/types.ts, Win). */
export interface OpportunityWin {
  resources?: string[];
  energy?: number;
  appetite?: number;
  morale?: number;
  caps?: number;
  items?: OpportunityItem[];
  /** The Quality of the `ofTier` items (Cairn Stacker's Big prize; 50, section 4). */
  itemQuality?: number;
  /** The tier of the `tierUp` items: the card's + 1 at most (Cocoa Counter's top prize). */
  itemTier?: number;
  /** Party XP (Cocoa Counter's top prize; 53, section 18). */
  xp?: number;
  conditions?: { id: string; length: number; unit: 'phases' | 'days' }[];
  /** Resources the game took as a stake (Snake Slots' spins), by id, one each. */
  paid?: string[];
  /** Caps paid from the party purse (Citro Tub's extra picks, 48 section 6.12). */
  capsPaid?: number;
}

export interface ResolveOpportunityAction {
  type: 'resolveMinigameOpportunity';
  wins: Record<HikerId, OpportunityWin>;
  /** The order the hikers played in. */
  order?: HikerId[];
  /** What Prepare used (Hiker Dice's), spent as a challenge's is. */
  spent?: PrepSpend[];
}

export interface CloseOpportunityAction {
  type: 'closeOpportunity';
}

export interface SoakAction {
  type: 'soak';
  hikerId: HikerId;
}

/** The items each prize means, as `gainItem` takes them. */
const ITEM_EFFECT: Record<Exclude<OpportunityItem, 'ofTier' | 'tierUp'>, Effect> = {
  any: { op: 'gainItem' },
  tier3: { op: 'gainItem', tier3: true },
  shelter: { op: 'gainItem', itemType: 'shelter' },
  gear: { op: 'gainItem', itemTypes: ['tool', 'clothes'], orBlueprint: true },
  trailMix: { op: 'gainItem', itemId: 'trailMix' },
};

/**
 * A prize's item: an item of the card's tier (the tier it shows) is Tier IV
 * at most while Tier V items are placeholders (49, section 5.3). One a tier
 * up (Cocoa Counter's top prize, 53 section 18) is the card's tier + 1, or
 * the tier the game says if that's lower, and Tier IV at most too.
 */
function itemEffect(
  item: OpportunityItem,
  open: OpenChallenge,
  quality?: number,
  itemTier?: number,
): Effect {
  if (item !== 'ofTier' && item !== 'tierUp') return ITEM_EFFECT[item];
  const shown = open.shownTier ?? open.tier;
  const most = Math.min(BALANCE.opportunities.itemTierMax, item === 'tierUp' ? shown + 1 : shown);
  const tier = item === 'tierUp' && itemTier ? Math.min(most, Math.round(itemTier)) : most;
  return {
    op: 'gainItem',
    tier: Math.max(1, tier),
    ...(quality ? { quality } : {}),
  };
}

const isResource = (id: string): id is ResourceId => RESOURCES.some((r) => r.id === id);

/** Is the open card an opportunity? */
export function openOpportunity(open: OpenChallenge | undefined): ChallengeDef | undefined {
  const card = open && openCardDef(open);
  return card?.kind === 'opportunity' ? card : undefined;
}

/** Counts of each id: ["wood","wood","fish"] → wood 2, fish 1. */
function tally(ids: readonly string[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const id of ids) out.set(id, (out.get(id) ?? 0) + 1);
  return out;
}

// ── Minigame opportunities ────────────────────────────────────────────────

export function validateResolveOpportunity(
  state: GameState,
  action: ResolveOpportunityAction,
): string | undefined {
  const open = state.challenge;
  const card = openMinigameCard(open);
  if (!open || !card || card.kind !== 'opportunity') return 'There’s no minigame opportunity open.';
  const here = new Map(challengeHikers(state, open).map((h) => [h.id, h]));
  // Caps paid (Citro Tub's extra picks) come from the party purse, all together.
  const caps = Object.values(action.wins).map((w) => w.capsPaid ?? 0);
  if (caps.some((n) => n < 0 || !Number.isInteger(n))) return 'That isn’t a number of caps.';
  if (caps.reduce((a, b) => a + b, 0) > state.caps) return 'The party doesn’t have the caps.';
  const prepared = validatePrepSpend([...here.values()], action.spent ?? []);
  if (prepared) return prepared;
  for (const [id, win] of Object.entries(action.wins)) {
    const h = here.get(id);
    if (!h) return 'Only hikers on this tile can win here.';
    if ((win.resources ?? []).some((r) => !isResource(r))) return 'That isn’t a resource.';
    // Snake Slots' spins: they must still have what they bet.
    for (const [r, n] of tally(win.paid ?? [])) {
      if (!isResource(r) || (h.inventory.resources[r] ?? 0) < n) {
        const name = RESOURCES.find((x) => x.id === r)?.name ?? r;
        return `${h.name} doesn’t have ${n} ${name} to pay.`;
      }
    }
  }
  return undefined;
}

/** Gives a hiker what they won, and logs it. */
export function giveWin(
  state: GameState,
  card: ChallengeDef,
  open: OpenChallenge,
  h: Hiker,
  win: OpportunityWin,
): void {
  const cause = card.name;
  // The stake comes out first (Snake Slots).
  const paid = (win.paid ?? []).filter(isResource);
  for (const [r, n] of tally(paid)) {
    const id = r as ResourceId;
    h.inventory.resources[id] = Math.max(0, (h.inventory.resources[id] ?? 0) - n);
  }
  if (paid.length) {
    pushEvent(state, {
      kind: 'lost',
      hikerId: h.id,
      resources: paid,
      items: [],
      cause: `${cause}: spins`,
    });
  }
  // Caps paid from the party purse (Citro Tub's extra picks).
  const capsPaid = Math.min(state.caps, Math.max(0, win.capsPaid ?? 0));
  if (capsPaid > 0) {
    state.caps -= capsPaid;
    pushEvent(state, {
      kind: 'lost',
      hikerId: h.id,
      resources: [],
      items: [],
      caps: capsPaid,
      cause,
    });
  }
  // Resources into their own pack, as far as it has room.
  const wanted = (win.resources ?? []).filter(isResource);
  const room = Math.max(0, resourceLimit(state, h) - resourceCount(h));
  const got = wanted.slice(0, room);
  for (const id of got) h.inventory.resources[id] = (h.inventory.resources[id] ?? 0) + 1;
  const noRoom = wanted.length - got.length;
  const caps = win.caps ? gainCaps(state, win.caps) : 0;
  if (got.length || noRoom > 0 || caps) {
    pushEvent(state, {
      kind: 'gained',
      hikerId: h.id,
      resources: got,
      items: [],
      ...(caps ? { caps } : {}),
      ...(noRoom > 0 ? { noRoom } : {}),
      cause,
    });
  }
  for (const stat of ['energy', 'appetite', 'morale'] as const) {
    const n = win[stat] ?? 0;
    if (n) changeStat(state, h, stat, n, cause);
  }
  for (const c of win.conditions ?? []) addCondition(state, h, c.id, c.length, c.unit, cause);
  // Party XP, as a card's reward gives it (bonuses and all), into the party bar.
  const xp = Math.max(0, Math.floor(win.xp ?? 0));
  if (xp > 0) gainXp(state, h, xp, 'reward', cause);
  const items = (win.items ?? [])
    .map((i) => itemEffect(i, open, win.itemQuality, win.itemTier))
    .filter(Boolean);
  if (items.length) {
    applyEffects(
      state,
      {
        card,
        source: cardSource(card),
        tileId: open.tileId,
        targets: [h],
        onTile: [h],
        rolls: open.rolls,
      },
      items,
    );
  }
}

export function applyResolveOpportunity(state: GameState, action: ResolveOpportunityAction): void {
  const open = state.challenge;
  const card = openMinigameCard(open);
  if (!open || !card) throw new Error('applyResolveOpportunity: no minigame opportunity open');
  const here = challengeHikers(state, open);
  const order = action.order ?? here.map((h) => h.id);
  const played = [...here].sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
  spendPrepare(state, here, action.spent ?? [], `${card.name}: Prepare`);
  for (const h of played) {
    const win = action.wins[h.id];
    if (win) giveWin(state, card, open, h, win);
    countOpportunity(state, h.id);
  }
  // The stamps (74, section 3.4): an opportunity's game counts as a minigame beaten.
  countGameBeaten(
    state,
    card.minigame!.game,
    played.map((h) => h.id),
  );
  // Everyone on the tile took part, won or not.
  closeOpportunity(
    state,
    open,
    card,
    here.map((h) => h.id),
  );
}

// ── Closing, and one use each ─────────────────────────────────────────────

/**
 * Closes an opportunity: these hikers have used it. It stays face up on the
 * tile while anyone in the party hasn't; Hot Springs stays while it has
 * soaks. Then the next queued tile opens.
 */
export function closeOpportunity(
  state: GameState,
  open: OpenChallenge,
  card: ChallengeDef,
  used: readonly HikerId[],
): void {
  const usedBy = [...new Set([...(open.usedBy ?? []), ...used])];
  const tile = state.section.tiles[open.tileId];
  const placed = {
    cardId: card.id,
    tier: open.tier,
    scale: open.scale,
    ...(open.shownTier ? { shownTier: open.shownTier } : {}),
  };
  if (tile && card.soaks) {
    if ((open.soaks ?? 0) > 0) tile.revealedCard = { ...placed, soaks: open.soaks };
  } else if (tile) {
    const party = state.hikers.filter((h) => h.status !== 'abandoned');
    if (party.some((h) => !usedBy.includes(h.id))) tile.revealedCard = { ...placed, usedBy };
  }
  delete state.challenge;
  openNext(state);
}

export function validateCloseOpportunity(state: GameState): string | undefined {
  const open = state.challenge;
  const card = openOpportunity(open);
  if (!open || !card) return 'There’s no opportunity open.';
  if (card.minigame) return 'Play the game first.';
  return undefined;
}

/** DONE: Secret Tunnel's hikers go through together, and the card closes. */
export function applyCloseOpportunity(state: GameState): void {
  const open = state.challenge;
  const card = openOpportunity(open);
  if (!open || !card) throw new Error('applyCloseOpportunity: no opportunity open');
  const here = challengeHikers(state, open);
  const going = here.filter((h) => open.going?.includes(h.id));
  const entered = going.length
    ? applyEffects(
        state,
        {
          card,
          source: cardSource(card),
          tileId: open.tileId,
          targets: going,
          onTile: here,
          rolls: open.rolls,
        },
        card.reward ?? [],
      ).entered
    : [];
  closeOpportunity(state, open, card, open.usedBy ?? []);
  for (const e of entered) revealTile(state, e.tileId, e.hikerIds);
}

// ── Hot Springs ───────────────────────────────────────────────────────────

/** The spring a hiker could soak in now: the open one on their tile, or the one left there. */
function springFor(state: GameState, h: Hiker): { card: ChallengeDef; soaks: number } | undefined {
  const open = state.challenge;
  if (open) {
    const card = openOpportunity(open);
    if (!card?.soaks || open.tileId !== h.tileId) return undefined;
    return { card, soaks: open.soaks ?? 0 };
  }
  const placed = state.section.tiles[h.tileId]?.revealedCard;
  const card = placed && CARDS[placed.cardId];
  if (!placed || !card || card.kind !== 'opportunity' || !card.soaks) return undefined;
  return { card, soaks: placed.soaks ?? 0 };
}

/** Soaks left in the spring on this tile (the open one, or the one left there), if any. */
export function soaksHere(state: GameState, h: Hiker): number | undefined {
  return springFor(state, h)?.soaks;
}

export function validateSoak(state: GameState, action: SoakAction): string | undefined {
  const h = state.hikers.find((x) => x.id === action.hikerId);
  const reason = phaseActionReason(state, h, action);
  if (reason || !h) return reason ?? 'No such hiker.';
  const spring = springFor(state, h);
  if (!spring) return 'There’s no hot spring here.';
  if (spring.soaks <= 0) return 'The spring is gone.';
  return undefined;
}

/** A soak: the hiker's action for the phase, for 2 Energy, 3 Morale and Refreshed. */
export function applySoak(state: GameState, action: SoakAction): void {
  const h = state.hikers.find((x) => x.id === action.hikerId);
  const spring = h && springFor(state, h);
  if (!h || !spring) throw new Error('applySoak: no spring');
  const open = state.challenge;
  const rolls = open?.rolls ?? { x: {}, y: {}, includes: {}, luck: 0 };
  applyEffects(
    state,
    {
      card: spring.card,
      source: cardSource(spring.card),
      tileId: h.tileId,
      targets: [h],
      onTile: [h],
      rolls,
    },
    spring.card.reward ?? [],
  );
  spendAction(state, h);
  // A soak is an opportunity played (the stamps, 74, section 3.4).
  countOpportunity(state, h.id);
  pushEvent(state, { kind: 'soaked', hikerId: h.id, cardId: spring.card.id });
  const left = spring.soaks - 1;
  if (open) {
    open.soaks = left;
    open.usedBy = [...new Set([...(open.usedBy ?? []), h.id])];
    return;
  }
  const tile = state.section.tiles[h.tileId];
  if (!tile?.revealedCard) return;
  if (left > 0) tile.revealedCard.soaks = left;
  else delete tile.revealedCard;
}
