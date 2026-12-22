/**
 * The Trading Post's screen (55-medium-fixes-caps-and-the-shop.md, sections
 * 10 and 23): the menu's Shop leaves for it, its layout and words, YOUR
 * HIKERS, buying's confirm and spending, and the background's shader with the
 * fake GL context.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { piecesFor } from '../../audio/music';
import { BALANCE } from '../../config/balance';
import { readyHikerIds } from '../../content/hikerLocks';
import SHOP_BODY from '../../shaders/shop-bg.frag?raw';
import { makePass, emptyPassList, type TrailPass } from '../../store/passes';
import { createPassStore } from '../../store/passStore';
import {
  canPay,
  costsOf,
  ownArt,
  ownLook,
  owns,
  shortBy,
  showArt,
  spend,
  type Price,
} from '../../store/shop';
import { memoryStorage } from '../../store/test/memoryStorage';
import { MENU_BUTTONS, menuPress } from '../menu/menuFlow';
import { MenuScreen } from '../menu/MenuScreen';
import { FRAGMENT_HEADER, hexToRgb, startShader } from '../select/background/backgroundGl';
import { fakeCanvas, fakeEnv, fakeGl } from '../select/background/test/fakeGl';
import { BuyConfirm } from './BuyConfirm';
import { SHOP_FRAGMENT_SOURCE, SHOP_UNIFORMS, shopShader } from './shopShader';
import { PriceButton } from './ShopButtons';
import { ShopContext } from './shopContext';
import { shopApiFor } from './test/shopApi';
import { buyQuestion, COSMETIC_CATEGORIES, SHOP_TABS } from './shopWords';
import { TradingPost } from './TradingPost';
import { yourHikers } from './yourHikers';

const NOW = '2026-12-08T15:00:00.000Z';
const noop = () => undefined;

function newPass(over: Partial<TrailPass> = {}): TrailPass {
  const input = { name: 'Claude', color: 'blue', favorite: 'finn' } as const;
  const made = makePass(emptyPassList(), input, { now: NOW, rand: () => 0.3 });
  if (!made.ok) throw new Error('no pass');
  return { ...made.pass, ...over };
}

describe('55 §10.1: the menu’s Shop', () => {
  it('loses COMING SOON, says PACKS, KEYS AND LOOKS and leaves the menu for the Trading Post', () => {
    const shop = MENU_BUTTONS.find((b) => b.id === 'shop')!;
    expect(shop.line).toBe('PACKS, KEYS AND LOOKS');
    expect('soon' in shop).toBe(false);
    expect(menuPress('shop')).toEqual({ leave: 'shop' });
    // The rest open their windows; Multiplayer opens pass and play's chooser (72, section 1).
    expect(menuPress('gallery')).toEqual({ step: 'gallery' });
    expect(menuPress('multi')).toEqual({ step: 'multiplayer' });
    const html = renderToStaticMarkup(
      createElement(MenuScreen, {
        pass: newPass(),
        intro: false,
        onContinue: noop,
        onNewHike: noop,
        onSwitchPass: noop,
        onShop: noop,
      }),
    );
    expect(html).toContain('aria-label="Shop"');
    expect(html).not.toContain('Shop: coming soon');
    expect(html).toContain('PACKS, KEYS AND LOOKS');
  });

  it('plays the shop’s own song, then the Andante until it has one (10.5)', () => {
    expect(piecesFor({ place: 'shop' })).toEqual(['shop', 'andante']);
  });
});

describe('55 §10.3: the layout', () => {
  const render = (pass: TrailPass, start?: 'packs' | 'art' | 'cosmetics') =>
    renderToStaticMarkup(
      createElement(TradingPost, { pass, onExit: noop, ...(start ? { start } : {}) }),
    );

  it('the kicker and title, the wallet’s four chips, and EXIT', () => {
    const html = render(newPass({ caps: { gold: 240, prism: 12 }, keys: { gold: 3, prism: 1 } }));
    expect(html).toContain('SHOP · CLAUDE');
    expect(html).toContain('Trading Post</h1>');
    expect(html).toContain('aria-label="240 golden caps"');
    expect(html).toContain('aria-label="12 prismatic caps"');
    expect(html).toContain('aria-label="3 golden keys"');
    expect(html).toContain('aria-label="1 prismatic keys"');
    expect(html).toMatch(/data-shop-exit="">EXIT</);
  });

  it('three tabs in the menu buttons’ style, each with its line and color; the open one is picked', () => {
    const html = render(newPass(), 'art');
    expect(SHOP_TABS.map((t) => [t.name, t.line, t.color])).toEqual([
      ['Packs & Keys', 'PACKS, BOXES AND KEYS', '#7A35C9'],
      ['Card Art', 'GOLDEN AND PRISMATIC CARDS', '#B8860B'],
      ['Cosmetics', 'FLAGS, TABLES AND MORE', '#2E7D6B'],
    ]);
    for (const t of SHOP_TABS) {
      expect(html).toContain(t.line);
      expect(html).toContain(`--c:${t.color}`);
    }
    expect(html).toMatch(/aria-selected="true" data-open="true" data-shop-tab="art"/);
    expect(html.match(/aria-selected="true"/g)).toHaveLength(1);
    // Card Art's heading and line, until its branch fills it.
    expect(html).toContain('Golden and prismatic versions of a hiker’s card');
  });

  it('YOUR HIKERS: how many of how many, faces, and its counts', () => {
    const pass = newPass({ packsOpened: 7, capsEarned: { gold: 612, prism: 4 } });
    const html = render(pass);
    const y = yourHikers(pass);
    expect(html).toContain('YOUR HIKERS');
    expect(html).toContain(`${y.have} of ${y.total}`);
    expect(html).toContain('Packs opened: 7');
    expect(html).toContain('Golden caps earned: 612');
    expect(html).toContain('Complete: 0');
    expect(html.match(/data-have="true"/g)).toHaveLength(y.have);
  });
});

describe('YOUR HIKERS', () => {
  it('counts the pass’s hikers (open from the start, or unlocked) of everyone who can be played', () => {
    const ready = readyHikerIds();
    const fresh = yourHikers(newPass());
    expect(fresh.total).toBe(ready.length);
    expect(fresh.have).toBe(BALANCE.keys.openFromStart.length);
    // The pass's own first.
    expect(fresh.faces.slice(0, fresh.have).every((f) => f.have)).toBe(true);
    const locked = ready.find((id) => !BALANCE.keys.openFromStart.includes(id))!;
    const p = newPass();
    const unlocked = yourHikers({ ...p, record: { ...p.record, unlocked: [locked] } });
    expect(unlocked.have).toBe(fresh.have + 1);
  });

  it('complete: hikers whose repeats are used up', () => {
    expect(BALANCE.packs.repeats).toBe(3);
    const y = yourHikers(newPass({ repeats: { mom: 3, finn: 2, duke: 3 } }));
    expect(y.complete).toBe(2);
  });
});

describe('55 §10.4: buying', () => {
  it('a price is one or two ways to pay; short is how many more', () => {
    expect(costsOf({ gold: 30 })).toEqual([{ kind: 'gold', n: 30 }]);
    expect(costsOf({ gold: 80, prism: 6 })).toEqual([
      { kind: 'gold', n: 80 },
      { kind: 'prism', n: 6 },
    ]);
    expect(costsOf({ prism: 8 })).toEqual([{ kind: 'prism', n: 8 }]);
    expect(shortBy({ gold: 18, prism: 0 }, { kind: 'gold', n: 30 })).toBe(12);
    expect(shortBy({ gold: 40, prism: 0 }, { kind: 'gold', n: 30 })).toBe(0);
    expect(canPay({ gold: 10, prism: 6 }, { gold: 80, prism: 6 })).toBe(true);
    expect(canPay({ gold: 10, prism: 5 }, { gold: 80, prism: 6 })).toBe(false);
  });

  it('spends the right caps, and refuses without enough', () => {
    const pass = newPass({ caps: { gold: 50, prism: 3 } });
    expect(spend(pass, { kind: 'gold', n: 30 })?.caps).toEqual({ gold: 20, prism: 3 });
    expect(spend(pass, { kind: 'prism', n: 3 })?.caps).toEqual({ gold: 50, prism: 0 });
    expect(spend(pass, { kind: 'gold', n: 51 })).toBeNull();
    expect(spend(pass, { kind: 'gold', n: 0 })).toBeNull();
  });

  it('the store pays and hands it over in one change, kept through a reload; nothing without enough', () => {
    const storage = memoryStorage();
    const store = createPassStore({ storage, now: () => NOW, rand: () => 0.3 });
    const made = store.make({ name: 'Claude', color: 'blue', favorite: 'finn' });
    if (!made.ok) throw new Error('no pass');
    const id = made.pass.id;
    const giveKey = (p: TrailPass) => ({ ...p, keys: { ...p.keys, gold: p.keys.gold + 1 } });
    expect(store.spend(id, { kind: 'gold', n: 50 }, giveKey)).toBe(true);
    const after = store.getSnapshot().list.passes[0]!;
    expect(after.caps.gold).toBe(BALANCE.goldenCaps.welcome - 50);
    expect(after.keys.gold).toBe(1);
    // Not enough: nothing spent, nothing given.
    expect(store.spend(id, { kind: 'gold', n: 50 }, giveKey)).toBe(false);
    expect(store.getSnapshot().list.passes[0]).toEqual(after);
    const again = createPassStore({ storage, now: () => NOW, rand: () => 0.3 });
    expect(again.getSnapshot().list.passes[0]).toMatchObject({
      caps: after.caps,
      keys: after.keys,
    });
  });

  it('the confirm asks with the price, BUY and CANCEL', () => {
    const html = renderToStaticMarkup(
      createElement(BuyConfirm, {
        purchase: { thing: 'a Random Hiker pack', price: { gold: 30 } },
        caps: { gold: 240, prism: 0 },
        onBuy: noop,
        onCancel: noop,
      }),
    );
    expect(html).toContain('Buy a Random Hiker pack for 30 golden caps?');
    expect(html).toMatch(/>BUY<\/button>/);
    expect(html).toMatch(/>CANCEL<\/button>/);
    expect(html).not.toContain('disabled');
    expect(buyQuestion('a golden key', [{ kind: 'gold', n: 1 }])).toBe(
      'Buy a golden key for 1 golden cap?',
    );
    expect(buyQuestion('a prismatic key', [{ kind: 'prism', n: 8 }])).toBe(
      'Buy a prismatic key for 8 prismatic caps?',
    );
  });

  it('a two-price thing asks with both, the short one greyed with its price (59 §10)', () => {
    const html = renderToStaticMarkup(
      createElement(BuyConfirm, {
        purchase: { thing: 'a Booster Box', price: { gold: 80, prism: 6 } },
        caps: { gold: 120, prism: 2 },
        onBuy: noop,
        onCancel: noop,
      }),
    );
    expect(html).toContain('Buy a Booster Box?');
    expect(html).toContain('BUY WITH 80 GOLDEN CAPS');
    expect(html).toContain('BUY WITH 6 PRISMATIC CAPS');
    expect(html).not.toContain('NEED');
    expect(html.match(/disabled=""/g)).toHaveLength(1);
    expect(html).toMatch(/>CANCEL<\/button>/);
  });
});

describe('55 §10.2: the background', () => {
  it('gets the WebGL2 header, and declares exactly the uniforms it’s given', () => {
    expect(SHOP_FRAGMENT_SOURCE.startsWith(FRAGMENT_HEADER)).toBe(true);
    expect(SHOP_FRAGMENT_SOURCE.endsWith(SHOP_BODY)).toBe(true);
    const declared = [...SHOP_BODY.matchAll(/^uniform \w+ (\w+);/gm)].map((m) => m[1]);
    expect(declared.sort()).toEqual([...SHOP_UNIFORMS].sort());
  });

  it('compiles on the shared loop with purple and red, its rays, pixels and cycle', () => {
    const gl = fakeGl();
    const bg = startShader(fakeCanvas(gl) as unknown as HTMLCanvasElement, fakeEnv(), shopShader());
    expect(bg).not.toBeNull();
    expect(gl.sources.at(-1)).toBe(SHOP_FRAGMENT_SOURCE);
    const S = BALANCE.ui.shop.background;
    expect(S).toMatchObject({ pixels: 150, rays: 10, cycleSec: 16, openDim: 0.55 });
    expect(gl.uniforms.get('uDeepA')).toEqual(hexToRgb('#160A28'));
    expect(gl.uniforms.get('uMidA')).toEqual(hexToRgb('#3A1766'));
    expect(gl.uniforms.get('uHiA')).toEqual(hexToRgb('#7A3FC0'));
    expect(gl.uniforms.get('uDeepB')).toEqual(hexToRgb('#24060E'));
    expect(gl.uniforms.get('uMidB')).toEqual(hexToRgb('#5E1426'));
    expect(gl.uniforms.get('uHiB')).toEqual(hexToRgb('#B4344C'));
    expect(gl.uniforms.get('uGlow')).toEqual(hexToRgb('#E9B44C'));
    expect(gl.uniforms.get('uPixels')).toBe(150);
    expect(gl.uniforms.get('uRays')).toBe(10);
    expect(gl.uniforms.get('uCycle')).toBe(16);
    expect(gl.uniforms.get('uDim')).toBe(1);
    // It opens resting on purple: the shader's mix is all purple when sin(2πt/cycle) = −1.
    const t0 = gl.uniforms.get('uTime') as number;
    expect(Math.sin((2 * Math.PI * t0) / S.cycleSec)).toBeCloseTo(-1);
  });

  it('under reduced motion: one still frame, held on purple', () => {
    const gl = fakeGl();
    const env = fakeEnv({ reducedMotion: true });
    startShader(fakeCanvas(gl) as unknown as HTMLCanvasElement, env, shopShader({ still: true }));
    expect(gl.draws).toBe(1);
    expect(env.queued()).toBe(0);
    expect(gl.uniforms.get('uDeepB')).toEqual(gl.uniforms.get('uDeepA'));
    expect(gl.uniforms.get('uMidB')).toEqual(gl.uniforms.get('uMidA'));
    expect(gl.uniforms.get('uHiB')).toEqual(gl.uniforms.get('uHiA'));
  });

  it('a pack opening draws it dimmed', () => {
    const gl = fakeGl();
    startShader(
      fakeCanvas(gl) as unknown as HTMLCanvasElement,
      fakeEnv({ reducedMotion: true }),
      shopShader({ dim: BALANCE.ui.shop.background.openDim }),
    );
    expect(gl.uniforms.get('uDim')).toBe(0.55);
  });

  it('runs and pauses like hiker select’s: frames while visible, none while hidden', () => {
    const gl = fakeGl();
    const env = fakeEnv();
    const bg = startShader(fakeCanvas(gl) as unknown as HTMLCanvasElement, env, shopShader())!;
    env.run(16);
    env.run(32);
    expect(gl.draws).toBe(3);
    env.hide(true);
    bg.refresh();
    expect(env.queued()).toBe(0);
    bg.stop();
  });
});

describe('the panes and their looks', () => {
  it('Cosmetics has its five category chips, FLAGS first (hats are gone: 76, section 2)', () => {
    const html = renderToStaticMarkup(
      createElement(TradingPost, { pass: newPass(), onExit: noop, start: 'cosmetics' }),
    );
    expect(COSMETIC_CATEGORIES.map((c) => c.label)).toEqual([
      'FLAGS',
      'TABLE SKINS',
      'PLAYER COLORS',
      'DEVICE COLORS',
      'PASS COVERS',
    ]);
    for (const c of COSMETIC_CATEGORIES) expect(html).toContain(`data-cosmetic-chip="${c.id}"`);
    expect(html).toMatch(/aria-selected="true" data-on="true" data-cosmetic-chip="flags"/);
    expect(html).toContain('data-category="flags"');
    expect(html).not.toContain('HATS');
  });

  it('a price shows its cap and number, greyed when short, never NEED (59 §10)', () => {
    const pass = newPass({ caps: { gold: 50, prism: 2 } });
    const tag = (price: Price) =>
      renderToStaticMarkup(
        createElement(
          ShopContext.Provider,
          { value: shopApiFor(pass) },
          createElement(PriceButton, { price, onBuy: noop }),
        ),
      );
    expect(tag({ gold: 40 })).toMatch(/<svg[^]*<\/svg>40<\/span>/);
    expect(tag({ gold: 40 })).not.toContain('disabled');
    expect(tag({ prism: 5 })).toContain('data-prism="true"');
    expect(tag({ prism: 5 })).toMatch(/<svg[^]*<\/svg>5<\/span>/);
    expect(tag({ prism: 5 })).not.toContain('NEED');
    expect(tag({ prism: 5 })).toContain('disabled');
    expect(tag({ prism: 5 })).toContain('data-short=""');
    // A short one-price confirm still says only the price.
    const short = renderToStaticMarkup(
      createElement(BuyConfirm, {
        purchase: { thing: 'a Lucky Pack', price: { gold: 45 } },
        caps: { gold: 10, prism: 0 },
        onBuy: noop,
        onCancel: noop,
      }),
    );
    expect(short).toMatch(/<svg[^]*<\/svg>45<\/button>/);
    expect(short).not.toContain('NEED');
  });

  it('owning a look, and a card’s art: owned once, dated, and shown only when owned', () => {
    const pass = newPass();
    const flag = ownLook(pass, 'flag:jollyRoger');
    expect(owns(flag, 'flag:jollyRoger')).toBe(true);
    expect(ownLook(flag, 'flag:jollyRoger')).toBe(flag);
    expect(showArt(pass, 'finn', 'gold')).toBe(pass);
    const gold = ownArt(pass, 'finn', 'gold', NOW);
    expect(gold.art.owned.finn).toEqual(['gold']);
    expect(gold.art.bought.finn).toEqual({ gold: NOW });
    expect(ownArt(gold, 'finn', 'gold', '2027-01-01')).toBe(gold);
    const shown = showArt(gold, 'finn', 'gold');
    expect(shown.art.shown.finn).toBe('gold');
    expect(showArt(shown, 'finn', null).art.shown.finn).toBeUndefined();
  });

  it('the store saves looks and the card shown', () => {
    const storage = memoryStorage();
    const store = createPassStore({ storage, now: () => NOW, rand: () => 0.3 });
    const made = store.make({ name: 'Claude', color: 'blue', favorite: 'finn' });
    if (!made.ok) throw new Error('no pass');
    const id = made.pass.id;
    store.setStyle(id, (s) => ({ ...s, flag: 'flag:jollyRoger', plantFlags: false }));
    expect(
      store.spend(id, { kind: 'gold', n: 50 }, (p, now) => ownArt(p, 'finn', 'gold', now)),
    ).toBe(true);
    store.showArt(id, 'finn', 'gold');
    const again = createPassStore({ storage, now: () => NOW, rand: () => 0.3 });
    const p = again.getSnapshot().list.passes[0]!;
    expect(p.style).toMatchObject({ flag: 'flag:jollyRoger', plantFlags: false });
    expect(p.art).toEqual({
      owned: { finn: ['gold'] },
      shown: { finn: 'gold' },
      bought: { finn: { gold: NOW } },
    });
  });
});
