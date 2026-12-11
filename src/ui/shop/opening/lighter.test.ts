/**
 * Opening a pack with Lighter effects (63-phone-patch.md, section 3): the
 * dust and light canvases at half size (scaled once, so the drawing doesn't
 * change), half the motes and sparks and two fewer ribbons, and no moving
 * filters. With it off, everything is as before.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BALANCE } from '../../../config/balance';
import { RARITIES, type Rarity } from '../../../content/hikerLocks';
import { emptyPassList, makePass, type TrailPass, type UnopenedPack } from '../../../store/passes';
import { LIGHTER_SETTING } from '../../app/device';
import { ShopContext } from '../shopContext';
import { shopApiFor } from '../test/shopApi';
import { PackOpening } from './PackOpening';
import openingCss from './PackOpening.module.css?raw';
import { cardLook } from './cardLook';
import { burstCount, moteCount, ribbonCount, riseCount, shareOf } from './rays';
import { canvasScale, canvasSize, Scene, type SceneEls } from './scene';

const L = BALANCE.phone.lighter;

function passWith(unopened: UnopenedPack[]): TrailPass {
  const made = makePass(
    emptyPassList(),
    { name: 'Claude', color: 'blue', favorite: 'finn' },
    { now: '2026-12-08T15:00:00.000Z', rand: () => 0.3 },
  );
  if (!made.ok) throw new Error('no pass');
  return { ...made.pass, unopened };
}

const opening = (unopened: UnopenedPack[]) => {
  const pass = passWith(unopened);
  return renderToStaticMarkup(
    createElement(
      ShopContext.Provider,
      { value: shopApiFor(pass, { opening: 0 }) },
      createElement(PackOpening, {
        pass,
        index: 0,
        onPhase: () => undefined,
        onClose: () => undefined,
      }),
    ),
  );
};

afterEach(() => {
  LIGHTER_SETTING.set('auto');
  vi.unstubAllGlobals();
});

describe('the numbers', () => {
  it('are in balance.ts: [30] fps, half size, [½] motes and sparks, [2] fewer ribbons', () => {
    expect(L).toMatchObject({
      fps: 30,
      canvasScale: 0.5,
      motes: 0.5,
      sparks: 0.5,
      ribbonsFewer: 2,
    });
    expect(BALANCE.ui.shop.opening.bits).toEqual({
      motes: 70,
      burstPerRank: 14,
      rise: 2,
      ribbons: 2,
      ribbonsMore: 2,
    });
  });
});

describe('63 §3: fewer bits', () => {
  it('a share comes out exactly, the part left over by chance', () => {
    expect(shareOf(14, 1, 0.99)).toBe(14);
    expect(shareOf(14, 0.5, 0.99)).toBe(7);
    expect(shareOf(3, 0.5, 0.2)).toBe(2);
    expect(shareOf(3, 0.5, 0.7)).toBe(1);
    // Over every roll, 1.5 on average.
    const rolls = Array.from({ length: 100 }, (_, i) => (i + 0.5) / 100);
    const mean = rolls.reduce((n, r) => n + shareOf(3, 0.5, r), 0) / rolls.length;
    expect(mean).toBeCloseTo(1.5);
  });

  it('half the motes', () => {
    expect(moteCount(false)).toBe(70);
    expect(moteCount(true)).toBe(35);
  });

  it('half the sparks, as a card turns and as they rise', () => {
    RARITIES.forEach((r: Rarity, rank) => {
      expect(burstCount(r, 1, false, 0.5)).toBe((rank + 1) * 14);
      expect(burstCount(r, 1, true, 0.5)).toBe((rank + 1) * 7);
      expect(burstCount(r, 2, true, 0.5)).toBe((rank + 1) * 14);
      expect(riseCount(r, false, 0.99)).toBe(2 + rank);
      // Half of 2 + rank a frame, on average.
      const rolls = Array.from({ length: 100 }, (_, i) => (i + 0.5) / 100);
      const mean = rolls.reduce((n, roll) => n + riseCount(r, true, roll), 0) / rolls.length;
      expect(mean).toBeCloseTo((2 + rank) / 2);
    });
  });

  it('two fewer ribbons: Common has none', () => {
    expect(RARITIES.map((r) => ribbonCount(r, false))).toEqual([2, 3, 4, 4]);
    expect(RARITIES.map((r) => ribbonCount(r, true))).toEqual([0, 1, 2, 2]);
  });
});

describe('63 §3: the canvases at half size', () => {
  it('800 × 500 with Lighter effects, 1600 × 1000 without', () => {
    expect(canvasScale(true)).toBe(0.5);
    expect(canvasSize(true)).toEqual({ w: 800, h: 500 });
    expect(canvasScale(false)).toBe(1);
    expect(canvasSize(false)).toEqual({ w: 1600, h: 1000 });
  });

  it('the pack waiting to be ripped draws them at half size, and CSS keeps them stage-sized', () => {
    LIGHTER_SETTING.set('on');
    const html = opening([{ pack: 'randomHiker' }]);
    expect(html).toContain('data-lighter="true"');
    expect(html.match(/<canvas[^>]*width="800" height="500"/g)).toHaveLength(2);
    expect(html).not.toContain('width="1600"');
    expect(openingCss).toMatch(/\.dust,\s*\.fx \{[^}]*width: 1600px;\s*height: 1000px;/);
  });

  it('without Lighter effects, as before', () => {
    LIGHTER_SETTING.set('off');
    const html = opening([{ pack: 'randomHiker' }]);
    expect(html).not.toContain('data-lighter');
    expect(html.match(/<canvas[^>]*width="1600" height="1000"/g)).toHaveLength(2);
    expect(html).not.toContain('data-pack-light');
  });

  it("the scene sets the canvases' scale, so the drawing is in stage px either way", () => {
    vi.stubGlobal('requestAnimationFrame', () => 1);
    vi.stubGlobal('cancelAnimationFrame', () => undefined);
    // The canvas keeps its transform between scenes, as a real one does: React's StrictMode
    // builds a second Scene on the same canvas in dev, which must not halve it again.
    const scene = (lighter: boolean, times = 1) => {
      let m = [1, 0, 0, 1, 0, 0];
      const ctx = {
        scale: (x: number, y: number) => (m = [m[0]! * x, 0, 0, m[3]! * y, 0, 0]),
        setTransform: (...v: number[]) => (m = v),
      };
      const canvas = { getContext: () => ctx };
      const el = { addEventListener() {}, removeEventListener() {}, style: {} };
      const els = {
        room: el,
        world: el,
        dim: el,
        dust: canvas,
        fx: canvas,
        pack: el,
        lid: el,
        halo: el,
        line: el,
        prog: el,
        dot: el,
      } as unknown as SceneEls;
      for (let i = 0; i < times; i++) {
        const s = new Scene(
          els,
          { rip: () => null, phase: () => undefined, card: () => null },
          { packColor: [1, 2, 3], reduced: false, lighter },
        );
        s.stop();
      }
      return m;
    };
    expect(scene(true)).toEqual([0.5, 0, 0, 0.5, 0, 0]);
    expect(scene(true, 2)).toEqual([0.5, 0, 0, 0.5, 0, 0]);
    expect(scene(false)).toEqual([1, 0, 0, 1, 0, 0]);
  });
});

describe('63 §3: no moving filters', () => {
  it('the cards: no rims and no blur, a gradient glow in the rarity’s color', () => {
    for (const r of RARITIES) {
      const look = cardLook(r, true);
      expect(look.back).toBeUndefined();
      expect(look.front).toBeUndefined();
      expect(JSON.stringify(look)).not.toMatch(/filter|blur|drop-shadow/);
      if (look.glow) expect(look.glow).toHaveProperty('--glow');
    }
    expect(cardLook('common', true).glow).toBeNull();
    expect(openingCss).toMatch(
      /\.room\[data-lighter\] \.glow \{[^}]*radial-gradient\(closest-side, var\(--glow\)[^}]*will-change: opacity;/,
    );
  });

  it('on a computer the cards keep their rims and blurred glow', () => {
    const rare = cardLook('rare', false);
    expect(rare.front?.filter).toMatch(/drop-shadow/);
    expect(rare.back?.filter).toMatch(/drop-shadow/);
    expect(rare.glow?.filter).toMatch(/blur\(\d+px\)/);
    expect(cardLook('common', false).front?.filter).toBe('none');
  });

  it('the pack: a gradient glow and a soft dark ellipse, moving with it, in place of its filters', () => {
    LIGHTER_SETTING.set('on');
    const html = opening([{ pack: 'randomHiker' }]);
    const pack = html.slice(html.indexOf('data-pack="randomHiker"'));
    expect(pack.indexOf('data-pack-light="glow"')).toBeLessThan(pack.indexOf('data-pack-art'));
    expect(pack.indexOf('data-pack-light="shadow"')).toBeLessThan(pack.indexOf('data-pack-art'));
    expect(html).not.toMatch(/filter:/);
    expect(openingCss).toMatch(/\.room\[data-lighter\] \.pack \{\s*filter: none;/);
    expect(openingCss).toMatch(/\.room\[data-lighter\] \.pack:focus-visible \{\s*filter: none;/);
    expect(openingCss).toMatch(/\.room\[data-lighter\] \.tearLine \{\s*filter: none;/);
    expect(openingCss).toMatch(/\.packShadow \{[^}]*radial-gradient\(closest-side, rgba\(0, 0, 0/);
  });

  it('the cards not chosen dim under a dark layer that fades, not a brightness filter', () => {
    expect(openingCss).toMatch(
      /\.room\[data-lighter\]\[data-picked\] \.card:not\(\[data-chosen\]\) \{\s*filter: none;/,
    );
    expect(openingCss).toMatch(/\.shade \{[^}]*background: #000;[^}]*transition: opacity/);
    expect(openingCss).toMatch(
      /\.room\[data-lighter\]\[data-picked\] \.card:not\(\[data-chosen\]\) \.shade \{\s*opacity: 0\.45;/,
    );
    // A computer keeps today's dimming.
    expect(openingCss).toMatch(
      /\.room\[data-picked\] \.card:not\(\[data-chosen\]\) \{\s*filter: brightness\(0\.55\);/,
    );
  });

  it('a bundle’s packs float without filters; an opened one holds still', () => {
    LIGHTER_SETTING.set('on');
    const html = opening([
      { pack: 'boosterBox', inside: ['randomHiker', 'randomClass', 'randomFamily'] },
    ]);
    expect(html).toContain('data-lighter="true"');
    expect(html.match(/data-pack-light="glow"/g)).toHaveLength(3);
    expect(html.match(/data-pack-light="shadow"/g)).toHaveLength(3);
    expect(openingCss).toMatch(/\.room\[data-lighter\] \.bundleArt \{[^}]*filter: none;/);
    expect(openingCss).toMatch(
      /\.room\[data-lighter\] \.bundlePack\[data-opened\] \.bundleArt \{[^}]*animation: none;/,
    );
  });
});
