/** The encounter buttons (47-opportunities-and-new-challenges.md, section 15.4). */
import { describe, expect, it } from 'vitest';
import { fixtureGame, hiker, place } from '../../engine/test/fixtures';
import type { TrailShop } from '../../engine';
import { encountersFor } from './encounters';

const SHOP = { stock: [] } as unknown as TrailShop;

function on(tileId: string, setup?: (s: ReturnType<typeof fixtureGame>) => void) {
  const s = fixtureGame({ seed: 1 });
  place(s, 'ash', tileId);
  setup?.(s);
  return { s, ash: hiker(s, 'ash') };
}

describe('47 section 15.4: which encounter buttons show', () => {
  it('a plain tile: none', () => {
    const { s, ash } = on('L');
    expect(encountersFor(s, ash)).toEqual([]);
  });

  it('the Merchant and the Trader', () => {
    const m = on('L', (s) =>
      Object.assign(s.section.tiles.L!, { feature: 'merchant', shop: SHOP }),
    );
    expect(encountersFor(m.s, m.ash)).toEqual([
      { kind: 'merchant', label: 'VISIT THE MERCHANT', icon: 'bag' },
    ]);
    const t = on('L', (s) => Object.assign(s.section.tiles.L!, { feature: 'trader', shop: SHOP }));
    expect(encountersFor(t.s, t.ash).map((e) => e.label)).toEqual(['VISIT THE TRADER']);
  });

  it('the Infoboard on the trailhead, only while the biome has a pool', () => {
    const none = on('T', (s) => (s.section.pool = []));
    expect(encountersFor(none.s, none.ash)).toEqual([]);
    const { s, ash } = on('T', (x) => (x.section.pool = ['bee-attack']));
    expect(encountersFor(s, ash).map((e) => e.label)).toEqual(['READ THE INFOBOARD']);
  });

  it('a Trader on the trailhead: two buttons, side by side', () => {
    const { s, ash } = on('T', (x) => {
      x.section.pool = ['bee-attack'];
      Object.assign(x.section.tiles.T!, { feature: 'trader', shop: SHOP });
    });
    expect(encountersFor(s, ash).map((e) => e.kind)).toEqual(['trader', 'infoboard']);
  });

  it('a passed-out hiker gets none', () => {
    const { s, ash } = on('T', (x) => {
      x.section.pool = ['bee-attack'];
      Object.assign(x.section.tiles.T!, { feature: 'merchant', shop: SHOP });
    });
    ash.status = 'passedOut';
    expect(encountersFor(s, ash)).toEqual([]);
    expect(encountersFor(s, null)).toEqual([]);
  });

  it('Hot Springs with soaks left, for a hiker who hasn’t acted', () => {
    const { s, ash } = on('L', (x) => {
      x.section.tiles.L!.revealedCard = { cardId: 'hot-springs', tier: 1, scale: 1, soaks: 3 };
    });
    expect(encountersFor(s, ash)).toEqual([
      { kind: 'hotSprings', label: 'SOAK IN THE HOT SPRINGS · 3 LEFT', icon: 'flame' },
    ]);
    ash.acted = true;
    expect(encountersFor(s, ash)).toEqual([]);
  });
});
