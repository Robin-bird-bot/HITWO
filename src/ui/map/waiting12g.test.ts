/** Traveller II's waiting card on the map (44-phase-12g.md, section 13). */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { fixtureGame } from '../../engine/test/fixtures';
import { MapTile } from './MapTile';
import { waitingOf } from './waiting';

describe('a card waiting for a hiker', () => {
  it('the map knows the tile and the hiker’s name', () => {
    const s = fixtureGame();
    expect(waitingOf(s)).toEqual({});
    s.waiting = { hikerId: 'ash', tileId: 'L' };
    expect(waitingOf(s)).toEqual({ waiting: { tileId: 'L', name: s.hikers[0]!.name } });
  });

  it('its icon shows on the visited tile, with a WAITING tag', () => {
    const s = fixtureGame();
    const tile = { ...s.section.tiles.L!, visited: true as const };
    tile.revealedCard = { cardId: 'blisters', tier: 1, scale: 1 };
    const html = (waiting?: string) =>
      renderToStaticMarkup(
        createElement(MapTile, {
          tile,
          at: { x: 0, y: 0 },
          look: 'current',
          ...(waiting ? { waiting } : {}),
        }),
      );
    expect(html()).not.toContain('WAITING');
    const shown = html('Anni');
    expect(shown).toContain('WAITING');
    expect(shown).toContain('it happens if Anni stays here');
  });
});
