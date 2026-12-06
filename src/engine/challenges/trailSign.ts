/**
 * The Trail Sign (51-past-hikes-pop-up-shops-and-trail-signs.md, section 6):
 * "Reveals the challenges on certain tiles, visible only while a hiker
 * stands on it."
 *
 * - **Its tiles** are picked when the biome is made: 1 to 3 tiles anywhere
 *   in it that hold a card (a placed challenge, or an opportunity), never the
 *   trailhead, the checkpoint, a Mystery space or the sign itself. They're
 *   picked with a stream of their own (the run's seed, the section and the
 *   tile), so every seed's map and cards stay as they were.
 * - **While a hiker stands on it,** those tiles' cards show face up on the
 *   map. It's a look, not a reveal: the cards stay hidden in the state, so
 *   rules that care about "revealed" (Prepper, Scout…) don't count it.
 * - **On arrival**, an opportunity it shows gets its card picked (unseen, as
 *   Goggle Maps does, with the sign's own stream), and a `signLook` event
 *   lists the cards, so their posters count as seen on the pass.
 */
import { BALANCE } from '../../config/balance';
import { pushEvent } from '../log';
import { hashText, pick, seedRng, shuffle } from '../rng';
import type { GameState, HikerId, Tile, TileId } from '../types';
import { peekTile, triggers } from './reveal';

const TS = BALANCE.trail.trailSign;

/** A tile the sign can show: one that holds a card (or will: an opportunity). */
function showable(state: GameState, t: Tile, sign: Tile): boolean {
  return (
    t.id !== sign.id &&
    t.kind === 'normal' &&
    t.special !== 'mystery' &&
    t.special !== 'trailSign' &&
    !t.wonder &&
    !t.visited &&
    triggers(state, t.id) &&
    (!!t.revealedCard || !!t.opportunity || t.special === 'opportunity')
  );
}

/** One sign's tiles, from its own stream: 1 to 3 (fewer if the biome has fewer). */
export function signTargetsFor(state: GameState, sign: Tile): TileId[] {
  const rng = seedRng(hashText(`${state.seed}|${state.sectionIndex}|${sign.id}|sign`));
  const count = pick(rng, TS.picks);
  const options = Object.values(state.section.tiles)
    .filter((t) => showable(state, t, sign))
    .sort((a, b) => a.row - b.row || a.col - b.col);
  return shuffle(rng, options)
    .slice(0, count)
    .map((t) => t.id)
    .sort();
}

/** Picks every Trail Sign's tiles in the section (after its cards are placed). */
export function pickSignTargets(state: GameState): void {
  for (const t of Object.values(state.section.tiles)) {
    if (t.special !== 'trailSign') {
      delete t.signTargets;
      continue;
    }
    t.signTargets = signTargetsFor(state, t);
  }
}

/** The signs an active hiker stands on. */
function signsInUse(state: GameState): Tile[] {
  const here = new Set(state.hikers.filter((h) => h.status === 'active').map((h) => h.tileId));
  return Object.values(state.section.tiles).filter(
    (t) => t.special === 'trailSign' && !!t.signTargets?.length && here.has(t.id),
  );
}

/**
 * The tiles a sign shows right now, each with the sign showing it: the
 * targets of every sign a hiker stands on, while nobody has reached them and
 * their card is picked.
 */
export function signShown(state: GameState): Map<TileId, TileId> {
  const shown = new Map<TileId, TileId>();
  for (const sign of signsInUse(state)) {
    for (const id of sign.signTargets ?? []) {
      const t = state.section.tiles[id];
      if (!t || t.visited || !t.revealedCard || shown.has(id)) continue;
      shown.set(id, sign.id);
    }
  }
  return shown;
}

/** Each sign showing tiles right now, with its tiles in order (for the map's banner and lines). */
export function signsShowing(state: GameState): { signId: TileId; targets: TileId[] }[] {
  const by = new Map<TileId, TileId[]>();
  for (const [id, sign] of signShown(state)) by.set(sign, [...(by.get(sign) ?? []), id]);
  return [...by].map(([signId, targets]) => ({ signId, targets }));
}

/** Does a Trail Sign show this tile's card right now? */
export const shownBySign = (state: GameState, tileId: TileId): boolean =>
  signShown(state).has(tileId);

/**
 * Hikers arrived on a tile: on a Trail Sign, it shows its tiles. Picks the
 * cards of opportunities it shows that have none yet (its own stream), and
 * logs the cards so their posters count as seen.
 */
export function signArrival(state: GameState, hikerIds: readonly HikerId[], tileId: TileId): void {
  const sign = state.section.tiles[tileId];
  if (sign?.special !== 'trailSign' || !sign.signTargets?.length || !hikerIds.length) return;
  const rng = seedRng(hashText(`${state.seed}|${state.sectionIndex}|${sign.id}|signPeek`));
  const cards: { tileId: TileId; cardId: string; version?: number }[] = [];
  for (const id of sign.signTargets) {
    const t = state.section.tiles[id];
    if (!t || t.visited) continue;
    if (!t.revealedCard) peekTile(state, id, rng);
    const c = t.revealedCard;
    if (!c) continue;
    cards.push({
      tileId: id,
      cardId: c.cardId,
      ...(c.version !== undefined ? { version: c.version } : {}),
    });
  }
  if (!cards.length) return;
  pushEvent(state, { kind: 'signLook', tileId, hikerIds: [...hikerIds], cards });
}
