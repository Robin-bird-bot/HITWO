import { ROSTER_BY_ID, type RosterHiker } from './roster';

/**
 * Tests only: WIP hikers (no Skill Trails yet), as the next new hiker will be.
 * Every hiker has Skill Trails since Dec 22 (85-holiday-hikers-skill-
 * trails.md), so the WIP cards and locks need a stand-in.
 */

/** Makes a hiker on the roster WIP again. Gives back the way to undo it. */
export function makeWip(id: string): () => void {
  const h = ROSTER_BY_ID.get(id) as { wip?: true } | undefined;
  if (!h) throw new Error(`No hiker ${id}`);
  h.wip = true;
  return () => {
    delete h.wip;
  };
}

/** A made-up WIP hiker (Lelf's entry under another id), for the cards, which are kept by id. */
export const NEW_HIKER = 'someoneNew';
export function addWipHiker(): void {
  const lelf = ROSTER_BY_ID.get('lelf');
  if (!lelf) throw new Error('No Lelf');
  const all = ROSTER_BY_ID as Map<string, RosterHiker>;
  all.set(NEW_HIKER, { ...lelf, id: NEW_HIKER, name: 'Someone New', wip: true });
}
