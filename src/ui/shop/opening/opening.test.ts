/**
 * Opening a pack (55-medium-fixes-caps-and-the-shop.md, sections 14 and 23):
 * the words, the rays' color turning from the pack's to the rarity's, where the
 * cards float, the face-down card, a pack waiting to be ripped and a Booster
 * Box's own view (its packs, the ones opened and who was kept).
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../../config/balance';
import { PACK_TYPES, PACKS, RARITY_COLORS } from '../../../content/packs';
import { emptyPassList, makePass, type TrailPass, type UnopenedPack } from '../../../store/passes';
import { ShopContext } from '../shopContext';
import { shopApiFor } from '../test/shopApi';
import { CardBack } from './CardBack';
import {
  BACK_TO_SHOP,
  bundleLine,
  LEAVE,
  OPEN,
  OPENED,
  packLine,
  RIP_LINE,
  typeBanner,
  youKept,
} from './openingWords';
import { PackOpening } from './PackOpening';
import { hexRgb, rarityRgb, rayColor, rayMix, sizeOf } from './rays';
import { CAM_END, cardLayout, STAGE } from './scene';

const NOW = '2026-12-08T15:00:00.000Z';

function newPass(unopened: UnopenedPack[]): TrailPass {
  const made = makePass(
    emptyPassList(),
    { name: 'Claude', color: 'blue', favorite: 'finn' },
    { now: NOW, rand: () => 0.3 },
  );
  if (!made.ok) throw new Error('no pass');
  return { ...made.pass, unopened };
}

const opening = (pass: TrailPass, index = 0) =>
  renderToStaticMarkup(
    createElement(
      ShopContext.Provider,
      { value: shopApiFor(pass, { opening: index }) },
      createElement(PackOpening, {
        pass,
        index,
        onPhase: () => undefined,
        onClose: () => undefined,
      }),
    ),
  );

describe('the opening words', () => {
  it("counts a bundle's packs, and stops asking for the next once all are opened", () => {
    expect(bundleLine(3, 1)).toBe('3 RANDOM PACKS · 1 OF 3 OPENED · PICK THE NEXT ONE');
    expect(bundleLine(2, 2)).toBe('2 RANDOM PACKS · ALL OPENED');
  });

  it('names who was kept', () => {
    expect(youKept(['Kai'])).toBe('YOU KEPT KAI');
    expect(youKept(['Scarlet', 'Duke'])).toBe('YOU KEPT SCARLET AND DUKE');
  });

  it("gives a typed pack its type's banner, the Variant Pack VARIANTS, and the rest none", () => {
    const family = PACK_TYPES.family[0]!;
    expect(typeBanner('randomFamily', family.id)).toBe(family.banner);
    expect(typeBanner('variant', undefined)).toBe('VARIANTS');
    expect(typeBanner('randomHiker', undefined)).toBeNull();
    expect(typeBanner('mega', undefined)).toBeNull();
  });

  it('puts the pack and its type in the corner while the cards float', () => {
    const cls = PACK_TYPES.class[0]!;
    expect(packLine('randomClass', cls.id)).toBe(`RANDOM CLASS · ${cls.banner}`);
    expect(packLine('mega', undefined)).toBe('MEGA PACK');
  });
});

describe("the rays' color", () => {
  const pack = hexRgb(PACKS.mega.color);
  const sec = BALANCE.ui.shop.opening.build.legendary.sec;

  it("keeps the pack's own color for the first part of the build", () => {
    const hold = BALANCE.ui.shop.opening.colorHold * sec;
    expect(rayMix(0, sec)).toBe(0);
    expect(rayMix(hold, sec)).toBe(0);
    expect(rayColor(pack, rarityRgb('legendary'), hold * 0.5, sec)).toEqual(pack);
  });

  it("turns all the way to the best card's rarity by the climax", () => {
    expect(rayMix(sec, sec)).toBe(1);
    expect(rayColor(pack, rarityRgb('legendary'), sec, sec)).toEqual(
      hexRgb(RARITY_COLORS.legendary),
    );
    const mid = rayMix(sec * 0.75, sec);
    expect(mid).toBeGreaterThan(0);
    expect(mid).toBeLessThan(1);
  });

  it('grows with the rarity', () => {
    expect(sizeOf('common')).toBe(1);
    expect(sizeOf('rare')).toBeCloseTo(1.22);
    expect(sizeOf('epic')).toBeCloseTo(1.44);
    expect(sizeOf('legendary')).toBeCloseTo(1.66);
  });
});

describe('where the cards float', () => {
  it('puts three cards in a centered row', () => {
    const three = cardLayout(3);
    expect(three.map((c) => Math.round(c.x + c.w / 2))).toEqual([504, 800, 1096]);
  });

  it.each([2, 3, 5])('keeps %i cards on the stage without overlapping', (n) => {
    const cards = cardLayout(n);
    expect(cards).toHaveLength(n);
    for (const [i, c] of cards.entries()) {
      // Above the pack: on the stage once the camera has risen.
      const top = c.y + CAM_END;
      expect(c.x).toBeGreaterThanOrEqual(0);
      expect(c.x + c.w).toBeLessThanOrEqual(STAGE.w);
      expect(top).toBeGreaterThanOrEqual(0);
      expect(top + c.h).toBeLessThanOrEqual(STAGE.h);
      const next = cards[i + 1];
      if (next) expect(next.x).toBeGreaterThanOrEqual(c.x + c.w);
    }
  });
});

describe('the face-down card', () => {
  it('shows the Trail Post back', () => {
    const html = renderToStaticMarkup(createElement(CardBack, { scale: 0.5 }));
    expect(html).toContain('HIKE IN THE WOODS');
    expect(html).toContain('TRAIL POST');
    expect(html).toContain('<svg');
  });
});

describe('a pack waiting to be ripped', () => {
  it('shows the pack with how to rip it', () => {
    const html = opening(newPass([{ pack: 'randomHiker' }]));
    expect(html).toContain('data-phase="idle"');
    expect(html).toContain(RIP_LINE);
    expect(html).not.toContain('data-hiker-card');
  });

  it('shows nothing for an empty place in the tray', () => {
    expect(opening(newPass([]))).toBe('');
  });
});

describe('a Booster Box, open', () => {
  it('shows its packs, each with OPEN, and LEAVE', () => {
    const html = opening(
      newPass([{ pack: 'boosterBox', inside: ['randomHiker', 'randomClass', 'randomFamily'] }]),
    );
    expect(html).toContain(PACKS.boosterBox.name);
    expect(html).toContain(bundleLine(3, 0));
    expect(html.match(/data-bundle-open="\d"/g)).toHaveLength(3);
    expect(html).toContain(LEAVE);
    expect(html).not.toContain(BACK_TO_SHOP);
  });

  it('dims an opened pack with who was kept, and waits for a ripped one first', () => {
    const html = opening(
      newPass([
        {
          pack: 'boosterBox',
          inside: ['randomFamily'],
          draw: { pack: 'randomClass', cards: ['kai', 'coco', 'anni'] },
          done: [{ pack: 'randomHiker', kept: ['kai'] }],
        },
      ]),
    );
    expect(html).toContain(OPENED);
    expect(html).toContain(youKept(['Kai']));
    expect(html).toContain(bundleLine(3, 1));
    // The ripped pack can be opened; the other waits until it's done.
    expect(html).toMatch(/data-bundle-open="ripped"(?![^>]*disabled)/);
    expect(html).toMatch(/data-bundle-open="0"[^>]*disabled/);
  });

  it('offers BACK TO THE SHOP once every pack is opened', () => {
    const html = opening(
      newPass([
        {
          pack: 'boosterSet',
          inside: [],
          done: [
            { pack: 'randomHiker', kept: ['kai'] },
            { pack: 'randomFamily', kept: ['anni'] },
          ],
        },
      ]),
    );
    expect(html).toContain(BACK_TO_SHOP);
    expect(html).not.toContain(LEAVE);
    expect(html).not.toContain(`>${OPEN}<`);
    expect(html).toContain(bundleLine(2, 2));
  });
});
