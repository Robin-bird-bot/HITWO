/**
 * The nine pass covers that move (62-posters-covers-and-colors.md, section
 * 4; tests in section 7): listed after Sunset with their prices, each drawn
 * as a box of layers and a strip behind the words of the trail pass's top,
 * the menu's pass chip and the shop's previews, still under reduced motion;
 * and the three earned first, locked on the shelf with their goal and
 * progress until earned (their rules: `store/coverUnlocks.test.ts`). The
 * Nightmare is the more epic one of 63-phone-patch.md, section 17 (tests in
 * section 19): twelve layers and the strip.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { BIOME_IDS } from '../../content/biomes';
import {
  isAnimatedCover,
  isPassCoverId,
  PASS_COVER_BY_ID,
  PASS_COVERS,
  type AnimatedCoverId,
} from '../../content/passCovers';
import { emptyPassList, makePass, normalizePass, type TrailPass } from '../../store/passes';
import { ownLook } from '../../store/shop';
import { MenuScreen } from '../menu/MenuScreen';
import menuCss from '../menu/MenuScreen.module.css?raw';
import { PassCoversCategory } from '../shop/cosmetics/PassCoversCategory';
import { ShopContext } from '../shop/shopContext';
import { EQUIP } from '../shop/shopWords';
import { shopApiFor } from '../shop/test/shopApi';
import {
  DONT_COUNT,
  LOCKED,
  NEW_TAG,
  SHOP_UNLOCK_HOW,
  shopProgress,
  unlockNotice,
} from '../shop/unlockWords';
import passCss from '../who/TrailPass.module.css?raw';
import { TrailPassCard } from '../who/TrailPassCard';
import { CoverArt } from './CoverArt';
import { COVER_LAYERS } from './coverLayers';
import { coverBackground, coverOf } from './coverLook';
import coversCss from './covers.css?raw';
import { wearing } from './equip';

const NOW = '2026-12-11T10:00:00.000Z';
const noop = () => undefined;

const NINE: readonly AnimatedCoverId[] = [
  'aurora',
  'galaxy',
  'ocean',
  'campfire',
  'snowfall',
  'lavaLamp',
  'golden',
  'prismatic',
  'nightmare',
];

function newPass(over: Partial<TrailPass> = {}): TrailPass {
  const made = makePass(
    emptyPassList(),
    { name: 'Claude', color: 'blue', favorite: 'finn' },
    { now: NOW, rand: () => 0.3 },
  );
  if (!made.ok) throw new Error('no pass');
  return { ...made.pass, ...over };
}

/** One cover's box, from its `cvArt` span to the strip that ends it. */
const boxOf = (html: string, id: string) => {
  const at = html.indexOf(`class="cvArt" data-cv="${id}"`);
  expect(at).toBeGreaterThan(-1);
  return html.slice(at, html.indexOf('cvStrip', at) + 'cvStrip'.length);
};

describe('62 §4.1 The nine covers that move', () => {
  it('after Sunset, in order, with their names', () => {
    const ids = PASS_COVERS.map((c) => c.id);
    expect(ids.slice(ids.indexOf('sunset') + 1)).toEqual([...NINE]);
    expect(NINE.map((id) => PASS_COVER_BY_ID[id].name)).toEqual([
      'Aurora',
      'Galaxy',
      'Ocean',
      'Campfire',
      'Snowfall',
      'Lava Lamp',
      'Golden',
      'Prismatic',
      'Nightmare',
    ]);
    for (const id of NINE) expect(isAnimatedCover(PASS_COVER_BY_ID[id])).toBe(true);
    expect(PASS_COVERS.filter(isAnimatedCover)).toHaveLength(9);
  });

  it('their prices: the six at 4 prismatic; Golden 150 golden, Prismatic 10, Nightmare 12', () => {
    const price = BALANCE.cosmetics.covers.price;
    for (const id of NINE.slice(0, 6)) expect(price[id]).toEqual({ prism: 4 });
    expect(price.golden).toEqual({ gold: 150 });
    expect(price.prismatic).toEqual({ prism: 10 });
    expect(price.nightmare).toEqual({ prism: 12 });
  });

  it('an unknown cover id (a newer save) is not a cover, nor is an object’s own key', () => {
    for (const id of NINE) expect(isPassCoverId(id)).toBe(true);
    expect(isPassCoverId('sparkleUnicorn')).toBe(false);
    expect(isPassCoverId('constructor')).toBe(false);
    const p = wearing(newPass(), 'cover', 'sparkleUnicorn');
    expect(coverOf(p)).toBeUndefined();
  });
});

describe('62 §4.2 How they’re drawn', () => {
  it('each is a cvArt box with its layers, bottom to top, then the strip', () => {
    for (const id of NINE) {
      const html = renderToStaticMarkup(createElement(CoverArt, { id }));
      const layers = COVER_LAYERS[id].map((classes) => ['cvL', ...classes].join(' '));
      expect(html).toBe(
        `<span class="cvArt" data-cv="${id}" aria-hidden="true">` +
          layers.map((c) => `<span class="${c}"></span>`).join('') +
          '<span class="cvL cvStrip"></span></span>',
      );
    }
  });

  it('the layers match the stylesheet: each has its picture, and each picture a layer', () => {
    for (const id of NINE) {
      expect(coversCss).toContain(`.cvArt[data-cv='${id}'] {`);
      const own = new Set(COVER_LAYERS[id].flat());
      for (const cls of own) expect(coversCss).toContain(`.cvArt[data-cv='${id}'] .${cls} {`);
      const styled = [
        ...coversCss.matchAll(new RegExp(`\\.cvArt\\[data-cv='${id}'\\] \\.(\\w+)`, 'g')),
      ];
      for (const m of styled) expect(own.has(m[1]!)).toBe(true);
    }
  });

  it('the stylesheet: the box behind the words, the strip in the pass’s color, cv keyframes, still under reduced motion', () => {
    expect(coversCss).toMatch(/\.cvArt \{[^}]*z-index: -1;/);
    expect(coversCss).toMatch(/\.cvArt \.cvStrip \{[^}]*var\(--c\)/);
    const kfs = [...coversCss.matchAll(/@keyframes (\w+)/g)].map((m) => m[1]!);
    expect(kfs.length).toBeGreaterThan(20);
    for (const kf of kfs) expect(kf.startsWith('cv')).toBe(true);
    // Every layer, and the box itself (Prismatic's rainbow), holds still.
    const reduced = coversCss.split('@media (prefers-reduced-motion: reduce)').slice(1).join('');
    expect(reduced).toMatch(/\.cvArt \.cvL \{\s*animation: none !important;/);
    expect(reduced).toMatch(/\.cvArt \{\s*animation: none !important;/);
  });

  it('under the box, a plain dark fill: no picture, no pass color', () => {
    for (const id of NINE) {
      const bg = coverBackground(PASS_COVER_BY_ID[id]);
      expect(bg).toMatch(/^#[0-9a-f]{6}$/i);
    }
  });

  it('the pass’s top and the menu’s chip isolate it; the pass’s ring stays hidden, its words shadowed', () => {
    expect(passCss).toMatch(/\.hd \{[^}]*isolation: isolate;/);
    expect(passCss).toMatch(/\.hd\[data-cover\]::after \{\s*display: none;/);
    expect(passCss).toMatch(/\.hd\[data-cover\] \{\s*text-shadow:/);
    const chip = /\.passChip\[data-cover\] \{([^}]*)\}/.exec(menuCss)?.[1] ?? '';
    expect(chip).toContain('position: relative;');
    expect(chip).toContain('overflow: hidden;');
    expect(chip).toContain('isolation: isolate;');
  });
});

describe('63 §17 The Nightmare, more epic', () => {
  /** `dec11-cover-layers-v2.json`'s Nightmare, bottom to top. */
  const TWELVE = ['cl', 'cl2', 'ey', 'fl', 'cg', 'er', 'vo', 'lv', 'em', 'rk', 'fg', 'vg'];
  const rule = (sel: string) => {
    const at = coversCss.indexOf(`${sel} {`);
    expect(at).toBeGreaterThan(-1);
    return coversCss.slice(at, coversCss.indexOf('\n}', at));
  };

  it('renders its twelve layers, bottom to top, then the strip', () => {
    expect(COVER_LAYERS.nightmare.map((classes) => classes.join(' '))).toEqual(TWELVE);
    const html = renderToStaticMarkup(createElement(CoverArt, { id: 'nightmare' }));
    const spans = [...html.matchAll(/<span class="cvL ([\w ]+)"><\/span>/g)].map((m) => m[1]);
    expect(spans).toEqual([...TWELVE, 'cvStrip']);
  });

  it('the first Nightmare’s cracks are gone, and its old eyes’ blink with them', () => {
    expect(coversCss).not.toContain(".cvArt[data-cv='nightmare'] .ck");
    expect(coversCss).not.toContain('cvBlink');
  });

  it('a red sky; smoke drifting two ways; lightning; eyes that open and blink; sparks bursting; lava and the crater pulsing; flames licking; the vignette breathing', () => {
    const nm = ".cvArt[data-cv='nightmare']";
    expect(rule(nm)).toContain('linear-gradient(180deg, #140204');
    expect(rule(`${nm} .cl`)).toContain('animation: cvDrift3 26s linear infinite;');
    expect(rule(`${nm} .cl2`)).toContain('animation: cvDrift4 18s linear infinite;');
    expect(rule(`${nm} .fl`)).toContain('animation: cvFlash 7s linear infinite;');
    expect(rule(`${nm} .ey`)).toContain('animation: cvEyes 6s ease-in-out infinite;');
    expect(rule(`${nm} .er`)).toContain('animation: cvErupt 1.2s linear infinite;');
    expect(rule(`${nm} .cg`)).toContain('animation: cvPulse 1.1s');
    expect(rule(`${nm} .lv`)).toContain('animation: cvPulse 0.7s');
    expect(rule(`${nm} .em`)).toContain('animation: cvRise 3.4s');
    expect(rule(`${nm} .fg`)).toContain('animation: cvLick 0.4s');
    expect(rule(`${nm} .vg`)).toContain('animation: cvPulse 2.2s');
    // The volcano and the rocks are pictures that hold still.
    expect(rule(`${nm} .vo`)).not.toContain('animation');
    expect(rule(`${nm} .rk`)).not.toContain('animation');
  });

  it('its five new keyframes are in the sheet, and every keyframe there is used', () => {
    const kfs = [...coversCss.matchAll(/@keyframes (\w+)/g)].map((m) => m[1]!);
    for (const kf of ['cvDrift3', 'cvDrift4', 'cvFlash', 'cvErupt', 'cvEyes']) {
      expect(kfs).toContain(kf);
    }
    const rules = coversCss.replace(/@keyframes \w+ \{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, '');
    for (const kf of kfs) expect(rules).toMatch(new RegExp(`animation:[^;]*\\b${kf}\\b`));
  });

  it('the other eight covers are as they were', () => {
    expect(COVER_LAYERS.aurora).toEqual([['s1'], ['s2'], ['c1'], ['c2'], ['rg']]);
    expect(COVER_LAYERS.golden).toEqual([['em'], ['sp'], ['gl']]);
    expect(COVER_LAYERS.prismatic).toEqual([['ln'], ['sp'], ['gl']]);
    expect(Object.keys(COVER_LAYERS)).toEqual([...NINE]);
  });

  it('on a trail pass: the box first in its top, all twelve, behind TRAIL PASS and the name', () => {
    const html = renderToStaticMarkup(
      createElement(TrailPassCard, {
        pass: wearing(newPass(), 'cover', 'nightmare'),
        now: new Date(NOW),
        inkDate: '',
      }),
    );
    const top = html.slice(html.indexOf('data-cover="nightmare"'));
    expect(top.indexOf('class="cvArt" data-cv="nightmare"')).toBeLessThan(
      top.indexOf('TRAIL PASS'),
    );
    const box = boxOf(html, 'nightmare');
    for (const cls of TWELVE) expect(box).toContain(`class="cvL ${cls}"`);
    expect(PASS_COVER_BY_ID.nightmare).toMatchObject({
      name: 'Nightmare',
      unlock: 'nightmareCover',
    });
    expect(BALANCE.cosmetics.covers.price.nightmare).toEqual({ prism: 12 });
  });
});

describe('62 §4.2 Where: the trail pass and the menu’s pass chip', () => {
  const card = (pass: TrailPass) =>
    renderToStaticMarkup(createElement(TrailPassCard, { pass, now: new Date(NOW), inkDate: '' }));
  const menu = (pass: TrailPass) =>
    renderToStaticMarkup(
      createElement(MenuScreen, {
        pass,
        intro: false,
        onContinue: noop,
        onNewHike: noop,
        onSwitchPass: noop,
        onShop: noop,
      }),
    );
  const chip = (html: string) => {
    const at = html.indexOf('data-tut="pass-chip"');
    return html.slice(html.lastIndexOf('<button', at), html.indexOf('</button>', at));
  };

  it('Aurora on the trail pass: the box first in its top, behind TRAIL PASS and the name', () => {
    const html = card(wearing(newPass(), 'cover', 'aurora'));
    const top = html.slice(html.indexOf('data-cover="aurora"'));
    expect(top.indexOf('class="cvArt" data-cv="aurora"')).toBeGreaterThan(-1);
    expect(top.indexOf('class="cvArt"')).toBeLessThan(top.indexOf('TRAIL PASS'));
    expect(boxOf(html, 'aurora')).toContain('class="cvL rg"');
  });

  it('Nightmare on the menu’s chip, before the portrait and the name', () => {
    const c = chip(menu(wearing(newPass(), 'cover', 'nightmare')));
    expect(c).toContain('data-cover="nightmare"');
    expect(c.indexOf('data-cv="nightmare"')).toBeLessThan(c.indexOf('SWITCH PASS'));
    expect(boxOf(c, 'nightmare')).toContain('class="cvL ey"');
  });

  it('a drawn cover, or none, has no box', () => {
    expect(card(wearing(newPass(), 'cover', 'sunset'))).not.toContain('cvArt');
    expect(card(newPass())).not.toContain('cvArt');
    expect(chip(menu(newPass()))).not.toContain('cvArt');
  });
});

describe('62 §4.3 Golden, Prismatic and Nightmare: earned, then bought', () => {
  const shop = (pass: TrailPass) =>
    renderToStaticMarkup(
      createElement(
        ShopContext.Provider,
        { value: shopApiFor(pass, { buy: noop }) },
        createElement(PassCoversCategory),
      ),
    );
  const cardOf = (html: string, id: string) => {
    const at = html.indexOf(`data-look="cover:${id}"`);
    expect(at).toBeGreaterThan(-1);
    const next = html.indexOf('data-look="', at + 1);
    return html.slice(at, next < 0 ? undefined : next);
  };
  /** A Past Hike as a stored pass keeps it. */
  const hike = (seed: number, biome: string, over: { level?: string; summit?: boolean } = {}) => ({
    seed,
    ended: NOW,
    level: over.level ?? 'medium',
    biomes: [biome],
    reached: 1,
    summit: over.summit ?? true,
    card: { rows: [], overall: 'B', average: 80, partial: false },
    party: [{ id: 'finn', name: 'Finn', family: 'human', color: '#fff', characterId: 'finn' }],
    ...(over.level === 'blackDiamond'
      ? { blackDiamond: { climbed: 24, beaten: 0, crafted: 0, of: 24 }, trail: 2 }
      : {}),
  });
  /**
   * 7 summits (one on Black Diamond) and 9 biomes: six summits, two hikes
   * that stopped short, and the Black Diamond summit in the Nightmare Lands.
   */
  const partWay = (): TrailPass => {
    const p = JSON.parse(JSON.stringify(newPass({ caps: { gold: 500, prism: 20 } })));
    p.record.pastHikes = [
      ...BIOME_IDS.slice(0, 6).map((b, i) => hike(i + 1, b)),
      hike(7, BIOME_IDS[6]!, { summit: false }),
      hike(8, BIOME_IDS[7]!, { summit: false }),
      hike(9, 'nightmareLands', { level: 'blackDiamond' }),
    ];
    return normalizePass(p)!;
  };

  it('the words: what earns each, its progress, and the notice', () => {
    expect(SHOP_UNLOCK_HOW.goldenCover).toBe('Reach 10 summits');
    expect(SHOP_UNLOCK_HOW.prismaticCover).toBe('Visit every biome');
    expect(SHOP_UNLOCK_HOW.nightmareCover).toBe('Summit Black Diamond 3 times');
    expect(shopProgress('goldenCover', { n: 7, of: 10 })).toBe('SUMMITS 7 OF 10');
    expect(shopProgress('prismaticCover', { n: 9, of: 12 })).toBe('BIOMES 9 OF 12');
    expect(shopProgress('nightmareCover', { n: 1, of: 3 })).toBe('BLACK DIAMOND SUMMITS 1 OF 3');
    expect(unlockNotice('goldenCover')).toBe(
      'Unlocked in the shop: the Golden pass cover. You earned it: 10 summits.',
    );
    expect(unlockNotice('prismaticCover')).toBe(
      'Unlocked in the shop: the Prismatic pass cover. You earned it: every biome visited.',
    );
    expect(unlockNotice('nightmareCover', 'blackDiamond')).toBe(
      'Unlocked in the shop: the Nightmare pass cover. You earned it: 3 Black Diamond summits.',
    );
    expect(PASS_COVER_BY_ID.golden).toMatchObject({ unlock: 'goldenCover' });
    expect(PASS_COVER_BY_ID.prismatic).toMatchObject({ unlock: 'prismaticCover' });
    expect(PASS_COVER_BY_ID.nightmare).toMatchObject({ unlock: 'nightmareCover' });
    expect(NINE.slice(0, 6).every((id) => !('unlock' in PASS_COVER_BY_ID[id]))).toBe(true);
  });

  it('locked on the shelf: LOCKED, what earns it and the progress, no price, and the line under them', () => {
    const p = partWay();
    expect(p.unlocks).not.toContain('goldenCover');
    const html = shop(p);
    const golden = cardOf(html, 'golden');
    expect(golden).toContain('data-locked="true"');
    expect(golden).toContain(LOCKED);
    expect(golden).toContain('Reach 10 summits');
    expect(golden).toContain('SUMMITS 7 OF 10');
    expect(golden).not.toContain('>150<');
    const prismatic = cardOf(html, 'prismatic');
    expect(prismatic).toContain('Visit every biome');
    expect(prismatic).toContain('BIOMES 9 OF 12');
    const nightmare = cardOf(html, 'nightmare');
    expect(nightmare).toContain('Summit Black Diamond 3 times');
    expect(nightmare).toContain('BLACK DIAMOND SUMMITS 1 OF 3');
    expect(html).toContain(DONT_COUNT);
    // The six to buy aren't locked, and each card shows its pass moving.
    for (const id of NINE.slice(0, 6)) {
      expect(cardOf(html, id)).not.toContain(LOCKED);
      expect(cardOf(html, id)).toContain('>4<');
    }
    for (const id of NINE) expect(cardOf(html, id)).toContain(`data-cv="${id}"`);
  });

  it('earned: its price and NEW until looked at; bought: owned, locked or not', () => {
    const fresh = shop({ ...partWay(), unlocks: ['goldenCover'], unlocksNew: ['goldenCover'] });
    const golden = cardOf(fresh, 'golden');
    expect(golden).not.toContain(LOCKED);
    expect(golden).toContain('>150<');
    expect(golden).toContain(`>${NEW_TAG}<`);
    expect(cardOf(fresh, 'nightmare')).toContain(LOCKED);
    const seen = shop({ ...partWay(), unlocks: ['goldenCover'], unlocksNew: [] });
    expect(cardOf(seen, 'golden')).not.toContain(`>${NEW_TAG}<`);
    const bought = shop(ownLook(partWay(), 'cover:nightmare'));
    expect(cardOf(bought, 'nightmare')).toContain(EQUIP);
    expect(cardOf(bought, 'nightmare')).not.toContain(LOCKED);
    // All earned or bought: no line under them.
    const all = shop({
      ...partWay(),
      unlocks: ['goldenCover', 'prismaticCover', 'nightmareCover'],
      unlocksNew: [],
    });
    expect(all).not.toContain(DONT_COUNT);
  });
});
