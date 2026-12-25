/**
 * What leaving one hiker behind for good means, in one line: the confirm asks
 * with it, and so does the party's vote online (87-online-co-op.md, section 4.7).
 */
import type { GameState, Hiker } from '../../engine';
import { hikersOnTile, resourceCount } from '../../engine';

/** What abandoning the hike means for this hiker: they go for good, with everything they carry. */
export function abandonMessage(state: GameState, h: Hiker): string {
  const items = h.inventory.bag.length + Object.keys(h.inventory.equipped).length;
  const resources = resourceCount(h);
  const carried = [
    items ? `${items} item${items === 1 ? '' : 's'}` : '',
    resources ? `${resources} resource${resources === 1 ? '' : 's'}` : '',
  ].filter(Boolean);
  const others = hikersOnTile(state, h.tileId).some((o) => o.id !== h.id);
  const take = carried.length
    ? ` They take everything they carry (${carried.join(' and ')}).${
        !others
          ? ''
          : h.status === 'passedOut'
            ? ' Others on their tile can take things first.'
            : ' They can give things to someone on their tile first.'
      }`
    : '';
  return `${h.name} leaves the party for good.${take} This can’t be undone.`;
}
