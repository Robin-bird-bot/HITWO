/**
 * Opening a pack (55-medium-fixes-caps-and-the-shop.md, sections 14 and 23):
 * the words, the rays' color turning from the pack's to the rarity's, where the
 * cards float, the face-down card, a pack waiting to be ripped and a Booster
 * Box's own view (its packs, the ones opened and who was kept). And 56
 * (sections 22, 23 and 27): choosing, COLLECT and DONE, a repeat's face once
 * it has paid, and the Choice packs' note. And 59 (section 11): repeats pay a
 * little as they turn, or are cashed in (CASH IN), the Mini Pack cashing in
 * both.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../../config/balance';
import { rarityOf } from '../../../content/hikerLocks';
import { PACK_TYPES, PACKS, RARITY_COLORS } from '../../../content/packs';
import { packPool } from '../../../store/packs';
import {
  cardOf,
  collectRepeat,
  keepHikers,
  rewardFor,
  turnPayFor,
} from '../../../store/packOpening';
import {
  emptyPassList,
  makePass,
  normalizePass,
  type TrailPass,
  type UnopenedPack,
} from '../../../store/passes';
import { choicePacksLine } from '../shopWords';
import { ShopContext } from '../shopContext';
import { TradingPost } from '../TradingPost';
import { shopApiFor } from '../test/shopApi';
import { CardBack } from './CardBack';
import {
  BACK_TO_SHOP,
  bundleLine,
  CASH_IN_TIP,
  completeLine,
  FOOT,
  hikerName,
  LEAVE,
  OPEN,
  OPENED,
  packLine,
  revealWords,
  RIP_LINE,
  TURN_LINE,
  typeBanner,
  youKept,
} from './openingWords';
import { PackOpening } from './PackOpening';
import openingCss from './PackOpening.module.css?raw';
import packRipSource from './PackRip.tsx?raw';
import { RepeatFace } from './PackRip';
import shopCss from '../TradingPost.module.css?raw';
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

describe('56 §23.1 and 59 §11: choosing a new hiker, or a repeat to cash in', () => {
  const words = (o: Partial<Parameters<typeof revealWords>[0]>) =>
    revealWords({ phase: 'choose', mini: false, fresh: 1, cashable: 0, chosen: null, ...o });

  it('says to turn them over, that repeats pay a little, then to choose a new hiker or cash in', () => {
    const line =
      'TURN THEM OVER · REPEATS PAY A LITTLE AS THEY TURN · THEN CHOOSE 1: A NEW HIKER, OR CASH IN A REPEAT';
    expect(words({ phase: 'turn' })).toEqual({
      title: 'Choose 1 New Hiker',
      sub: line,
      button: null,
    });
    expect(TURN_LINE).toBe(line);
    expect(FOOT).toBe(
      'REPEATS PAY A LITTLE AS THEY TURN, OR CASH ONE IN FOR MORE · EACH HIKER CAN REPEAT 3 TIMES',
    );
    expect(CASH_IN_TIP).toBe(
      'Take this repeat’s full pay instead of a new hiker. It counts toward their Prismatic card either way.',
    );
  });

  it('takes the chosen new hiker, or cashes in the chosen repeat; it waits for the click', () => {
    expect(words({}).title).toBe('Choose 1 New Hiker');
    expect(words({}).button).toBeNull();
    expect(words({ chosen: 'Kai' }).button).toBe('TAKE KAI');
    expect(words({ cashable: 1, chosen: 'Duke', chosenRepeat: true }).button).toBe('CASH IN');
    // The buttons end with the game's own triangle (63-phone-patch.md, section 5.1).
    expect(packRipSource).toContain('{words.button} <Tri dir="right" />');
    expect(packRipSource).toContain('{CASH_IN} <Tri dir="right" />');
  });

  it('a pack of only repeats: All Repeats, pick 1 to cash in', () => {
    expect(words({ fresh: 0, cashable: 2 })).toEqual({
      title: 'All Repeats',
      sub: 'PICK 1 REPEAT TO CASH IN',
      button: null,
    });
    expect(words({ fresh: 0, cashable: 2, chosen: 'Duke', chosenRepeat: true }).button).toBe(
      'CASH IN',
    );
  });

  it('with nothing to choose: All Repeats and COLLECT; the Mini Pack keeps both, or is DONE', () => {
    expect(words({ fresh: 0 })).toEqual({ title: 'All Repeats', sub: '', button: 'COLLECT' });
    expect(words({ mini: true, fresh: 1 })).toMatchObject({
      title: 'You Get Both',
      button: 'TAKE BOTH',
    });
    expect(words({ mini: true, fresh: 0 })).toMatchObject({
      title: 'All Repeats',
      button: 'DONE',
    });
    // The Mini Pack says nothing while its cards turn, as before.
    expect(words({ phase: 'turn', mini: true })).toEqual({ title: '', sub: '', button: null });
  });
});

/** Markup's text, tags taken out. */
const textOf = (html: string): string => html.replace(/<[^>]+>/g, '');

describe('56 §23.1 and 59 §11: a repeat once it has turned', () => {
  const pool = packPool(newPass([]));
  const own = (repeats: Record<string, number>, ids: string[], pack = 'randomHiker'): TrailPass => {
    const p = newPass([{ pack: pack as UnopenedPack['pack'], draw: { cards: ids } }]);
    return { ...p, repeats, record: { ...p.record, unlocked: ids } };
  };

  it('shows REPEAT n OF 3 · +5, its filled pip, and under it CASH IN: 20', () => {
    const id = pool.find((h) => rarityOf(h.id) === 'common')!.id;
    const out = collectRepeat(own({ [id]: 1 }, [id]), 0, id)!;
    const html = renderToStaticMarkup(
      createElement(RepeatFace, { card: { ...out.card, paid: true } }),
    );
    const turn = turnPayFor('common', 2).gold!;
    const full = rewardFor('common', 2).gold!;
    expect(textOf(html)).toContain(`REPEAT 2 OF 3 · +${turn}`);
    expect(textOf(html)).toContain(`CASH IN: ${full}`);
    // With its icon, and no plus sign.
    expect(html).toMatch(/data-cash-in="">CASH IN: <b[^>]*><span><svg[^]*<\/svg>\d+<\/span>/);
    expect(textOf(html)).not.toContain('COLLECTED');
    // Set lines, each kept whole: on one it was wider than a card.
    expect(openingCss).toMatch(/\.repLine \{\s*white-space: nowrap;/);
    expect(openingCss).toMatch(/\.repStep\[data-collected\] \{[^}]*flex-direction: column;/);
    expect(openingCss).toMatch(/\.cashIn \{[^}]*white-space: nowrap;/);
    expect(html).toContain('data-paid="true"');
    expect(html.match(/data-on="true"/g)).toHaveLength(2);
    expect(html.match(/data-new="true"/g)).toHaveLength(1);
    expect(html).not.toContain('data-next');
    expect(html).not.toContain('LAST REPEAT');
    expect(html).not.toContain('is complete!');
  });

  it('cashed in (chosen, or a Mini Pack’s): REPEAT n OF 3 · CASHED IN +20, no CASH IN line', () => {
    const id = pool.find((h) => rarityOf(h.id) === 'common')!.id;
    const mini = collectRepeat(own({ [id]: 1 }, [id, pool[0]!.id], 'mini'), 0, id)!;
    const html = renderToStaticMarkup(
      createElement(RepeatFace, { card: { ...mini.card, paid: true } }),
    );
    expect(textOf(html)).toContain(`REPEAT 2 OF 3 · CASHED IN +${rewardFor('common', 2).gold}`);
    expect(html).not.toContain('data-cash-in');
    expect(html).toContain('data-cashed="true"');
    // Chosen to cash in, in a pack that isn't the Mini Pack.
    const p = own({ [id]: 1 }, [id]);
    const turned = collectRepeat(p, 0, id)!.pass;
    const kept = keepHikers(turned, 0, [id])!;
    const face = renderToStaticMarkup(createElement(RepeatFace, { card: kept.cashed!.card }));
    expect(textOf(face)).toContain(`REPEAT 2 OF 3 · CASHED IN +${rewardFor('common', 2).gold}`);
  });

  it('CASH IN ▶ has its tooltip, and a long-press doesn’t cash in', () => {
    expect(packRipSource).toContain('useTooltip(CASH_IN_TIP');
    expect(packRipSource).toContain('data-opening-button="cash-in"');
    expect(packRipSource).toMatch(/BALANCE\.ui\.longPressMs/);
    // Repeats can be chosen; one picked dims the rest.
    expect(openingCss).toMatch(/\.card\[data-choosable\]:hover \.ring/);
    expect(openingCss).toMatch(
      /\.room\[data-picked\] \.card:not\(\[data-chosen\]\) \{[^}]*brightness/,
    );
  });

  it('a last repeat: the gold edge, LAST REPEAT, and the hiker is complete', () => {
    const id = pool.find((h) => rarityOf(h.id) === 'rare')!.id;
    const out = collectRepeat(own({ [id]: 2 }, [id]), 0, id)!;
    const html = renderToStaticMarkup(
      createElement(RepeatFace, { card: { ...out.card, paid: true } }),
    );
    expect(cardOf(out.pass, id)).toMatchObject({ step: 0, counted: 3 });
    expect(html).toMatch(/data-last="true"/);
    expect(html).toContain('LAST REPEAT');
    expect(textOf(html)).toContain(`REPEAT 3 OF 3 · +${turnPayFor('rare', 3).gold}`);
    expect(html).toContain(
      renderToStaticMarkup(createElement('i', null, completeLine(hikerName(id)))).slice(3, -4),
    );
    expect(completeLine('Kai')).toBe("Kai is complete! They won't be in packs any more.");
    expect(html.match(/data-on="true"/g)).toHaveLength(3);
  });
});

describe('56 §23: the wallet during the reveal', () => {
  it('stands in a column at the right edge, clear of the centered title (no EXIT taking room)', () => {
    expect(shopCss).toMatch(/\.screen\[data-opening\] \.exit \{\s*display: none;/);
    expect(shopCss).toMatch(/\.screen\[data-opening\] \.wallet \{[^}]*flex-direction: column;/);
    expect(shopCss).toMatch(/\.screen\[data-opening='turn'\] > \.topRight/);
    // Right of the widest row of cards: the Mega Pack's last card ends by x 1378.
    const mega = cardLayout(5);
    expect(mega[4]!.x + mega[4]!.w).toBeLessThan(1400);
  });
});

describe('56 §22.2: the Choice packs’ note', () => {
  it('says the unopened ones were paid back, on the Trading Post’s next visit', () => {
    expect(choicePacksLine(45)).toBe(
      'Choice packs are gone, so your unopened ones were paid back: +45 golden caps.',
    );
    const pass = normalizePass({
      ...JSON.parse(JSON.stringify(newPass([]))),
      unopened: [{ pack: 'choiceClass', type: 'class:hardy' }],
    })!;
    const html = renderToStaticMarkup(
      createElement(TradingPost, { pass, onExit: () => undefined }),
    );
    expect(html).toContain('data-shop-notice="choicePacks"');
    expect(html).toContain(choicePacksLine(45));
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

  it('an all-repeats pack in it is just OPENED: no one was kept', () => {
    const html = opening(
      newPass([
        {
          pack: 'boosterSet',
          inside: ['randomFamily'],
          done: [{ pack: 'randomHiker', kept: [] }],
        },
      ]),
    );
    expect(html).toContain(OPENED);
    expect(html).not.toContain('YOU KEPT');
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
