/**
 * The nine pass covers that move (62-posters-covers-and-colors.md, section
 * 4; tests in section 7): listed after Sunset with their prices, each drawn
 * as a box of layers and a strip behind the words of the trail pass's top,
 * the menu's pass chip and the shop's previews, still under reduced motion.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import {
  isAnimatedCover,
  isPassCoverId,
  PASS_COVER_BY_ID,
  PASS_COVERS,
  type AnimatedCoverId,
} from '../../content/passCovers';
import { emptyPassList, makePass, type TrailPass } from '../../store/passes';
import { MenuScreen } from '../menu/MenuScreen';
import menuCss from '../menu/MenuScreen.module.css?raw';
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
