/**
 * Unlocks in the shop and the Nightmare card (58-hikers-unlocks-and-crafters.md,
 * sections 13 to 17, tests in section 25): locked things show what earns them
 * and their progress, then their price and NEW; bought things stay owned; the
 * notice's words; the Nightmare card (fire in its window, not the watercolor;
 * the fire runs only while it's on screen, one card at a time), its red
 * portrait, the new flags' motion and the TrailMates' looks. And
 * 59-injuries-slots-and-black-diamond.md, sections 12 and 13: the Nightmare
 * card's steps in Card Art and the Black Diamond flags' words and looks.
 */
import { createElement, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { DEVICE_COLOR_BY_ID } from '../../content/deviceColors';
import { FLAG_BY_ID } from '../../content/flags';
import { cardUnlockId, type UnlockId } from '../../content/unlocks';
import { emptyPassList, makePass, type TrailPass } from '../../store/passes';
import { ownArt, ownLook } from '../../store/shop';
import { deviceVars } from '../cosmetics/deviceLook';
import swatchCss from '../cosmetics/DeviceSwatch.module.css?raw';
import { clothAt, clothOf, flagColors, flagMoves } from '../cosmetics/flagLook';
import {
  burnCard,
  FIRE_TURNS,
  fireStep,
  fireTurns,
  freshHeat,
  paintFire,
  type FireCanvas,
} from '../hikers/fire';
import { HikerCard } from '../hikers/HikerCard';
import cardCss from '../hikers/HikerCard.module.css?raw';
import { HikerPortrait } from '../hikers/HikerPortrait';
import portraitCss from '../hikers/HikerPortrait.module.css?raw';
import { MenuScreen } from '../menu/MenuScreen';
import gpsCss from '../minigames/PartyGps.module.css?raw';
import { CardArtPane } from './cardArt/CardArtPane';
import { versionState } from './cardArt/cardArt';
import { DeviceColorsCategory } from './cosmetics/DeviceColorsCategory';
import { FlagsCategory } from './cosmetics/FlagsCategory';
import { ShopContext } from './shopContext';
import { shopApiFor } from './test/shopApi';
import { DONT_COUNT, LOCKED, NEW_TAG, SHOP_UNLOCK_HOW, unlockNotice } from './unlockWords';

const NOW = '2026-12-09T10:00:00.000Z';
const noop = () => undefined;

function newPass(over: Partial<TrailPass> = {}): TrailPass {
  const made = makePass(
    emptyPassList(),
    { name: 'Claude', color: 'blue', favorite: 'finn' },
    { now: NOW, rand: () => 0.3 },
  );
  if (!made.ok) throw new Error('no pass');
  return { ...made.pass, caps: { gold: 999, prism: 99 }, ...over };
}

const shop = (pass: TrailPass, el: ReactElement) =>
  renderToStaticMarkup(createElement(ShopContext.Provider, { value: shopApiFor(pass) }, el));

/** A look's card, from its data-look to the next card. */
const cardOf = (html: string, id: string) => {
  const at = html.indexOf(`data-look="${id}"`);
  expect(at).toBeGreaterThan(-1);
  const next = html.indexOf('data-look="', at + 1);
  return html.slice(at, next < 0 ? undefined : next);
};

/** A Card Art version, from its data-version to the next. */
const versionOf = (html: string, foil: string) => {
  const at = html.indexOf(`data-version="${foil}"`);
  expect(at).toBeGreaterThan(-1);
  const next = html.indexOf('data-version="', at + 1);
  return html.slice(at, next < 0 ? undefined : next);
};

const earned = (ids: UnlockId[], fresh = false): Partial<TrailPass> => ({
  unlocks: ids,
  unlocksNew: fresh ? ids : [],
});

describe('58 §13: the words', () => {
  it('what earns each, as 58-game-text.md says it', () => {
    expect(SHOP_UNLOCK_HOW).toEqual({
      goldenFlag: 'A P on Medium or harder',
      diamondFlag: 'A P on Hard or harder',
      blackDiamondFlag: 'A hiker reaches The Embers on Black Diamond.',
      doubleBlackDiamondFlag: 'A hiker reaches The Blaze on Black Diamond.',
      nightmareConquerorFlag: 'Summit Black Diamond.',
      prismaticFlag: 'Unlock every hiker',
      prismaticDevice: 'See every minigame',
      goldenDevice: 'Summit Medium or harder without failing a minigame',
      nightmareDevice: 'Beat 20 Tier V minigames',
      // The covers you earn (62 §4.3; tests in animatedCovers.test.ts).
      goldenCover: 'Reach 10 summits',
      prismaticCover: 'Visit every biome',
      nightmareCover: 'Summit Black Diamond 3 times',
    });
    expect(DONT_COUNT).toBe('Custom hikes and the Gallery don’t count.');
  });

  it('the pass notice says what and how', () => {
    expect(unlockNotice('goldenFlag', 'medium')).toBe(
      'Unlocked in the shop: the Golden flag. You earned it: a P on Medium.',
    );
    expect(unlockNotice('diamondFlag', 'hard')).toBe(
      'Unlocked in the shop: the Diamond flag. You earned it: a P on Hard.',
    );
    expect(unlockNotice('nightmareDevice')).toBe(
      'Unlocked in the shop: the Nightmare TrailMate. You earned it: 20 Tier V wins.',
    );
    expect(unlockNotice(cardUnlockId('gold', 'duke'), 'easy')).toBe(
      'Unlocked in the shop: Duke’s Golden card. You earned it: a P on Easy with Duke.',
    );
    expect(unlockNotice(cardUnlockId('prism', 'duke'))).toBe(
      'Unlocked in the shop: Duke’s Prismatic card. You earned it: all 3 of Duke’s repeats.',
    );
    expect(unlockNotice(cardUnlockId('nightmare', 'finn'), 'blackDiamond')).toBe(
      'Unlocked in the shop: Finn’s Nightmare card. You earned it: a Black Diamond summit with Finn.',
    );
    // By its step (59 §12), and the Black Diamond flags by area (59 §13).
    expect(unlockNotice(cardUnlockId('nightmare', 'finn'), 'blackDiamond', 'embers')).toBe(
      'Unlocked in the shop: Finn’s Nightmare card. You earned it: reaching The Embers on Black Diamond with Finn.',
    );
    expect(unlockNotice(cardUnlockId('nightmare', 'finn'), 'blackDiamond', 'blaze')).toContain(
      'reaching The Blaze on Black Diamond with Finn',
    );
    expect(unlockNotice('blackDiamondFlag', 'blackDiamond')).toBe(
      'Unlocked in the shop: the Black Diamond flag. You earned it: a hiker reaching The Embers on Black Diamond.',
    );
    expect(unlockNotice('doubleBlackDiamondFlag', 'blackDiamond')).toBe(
      'Unlocked in the shop: the Double Black Diamond flag. You earned it: a hiker reaching The Blaze on Black Diamond.',
    );
    expect(unlockNotice('nightmareConquerorFlag', 'blackDiamond')).toBe(
      'Unlocked in the shop: the Nightmare Conqueror flag. You earned it: a Black Diamond summit.',
    );
  });
});

describe('58 §16: the flags in the shop', () => {
  it('locked: dimmed, LOCKED, what earns it, progress where there’s a count, and the line under them', () => {
    const html = shop(newPass(), createElement(FlagsCategory));
    const golden = cardOf(html, 'flag:goldenFlag');
    expect(golden).toContain('data-locked="true"');
    expect(golden).toContain(LOCKED);
    expect(golden).toContain('A P on Medium or harder');
    expect(golden).not.toContain('>150<');
    expect(cardOf(html, 'flag:prismaticFlag')).toMatch(/HIKERS \d+ OF \d+/);
    expect(html).toContain(DONT_COUNT);
    // The others are as they were.
    expect(cardOf(html, 'flag:pride')).not.toContain(LOCKED);
  });

  it('earned: its price, and NEW until it’s looked at', () => {
    const html = shop(newPass(earned(['goldenFlag'], true)), createElement(FlagsCategory));
    const golden = cardOf(html, 'flag:goldenFlag');
    expect(golden).not.toContain(LOCKED);
    expect(golden).toContain('>150<');
    expect(golden).toContain(`>${NEW_TAG}<`);
    const seen = shop(newPass(earned(['goldenFlag'])), createElement(FlagsCategory));
    expect(cardOf(seen, 'flag:goldenFlag')).not.toContain(`>${NEW_TAG}<`);
  });

  it('one already bought stays owned, earned or not', () => {
    const html = shop(ownLook(newPass(), 'flag:goldenFlag'), createElement(FlagsCategory));
    expect(cardOf(html, 'flag:goldenFlag')).toContain('EQUIP');
    expect(cardOf(html, 'flag:goldenFlag')).not.toContain(LOCKED);
  });

  it('Golden, Diamond, Prismatic and Nightmare Conqueror move; the Black Diamonds are still', () => {
    const colors = flagColors(null, '#E2683C');
    for (const id of [
      'goldenFlag',
      'diamondFlag',
      'prismaticFlag',
      'nightmareConquerorFlag',
    ] as const) {
      expect(flagMoves(id, colors)).toBe(true);
      expect(clothAt(id, colors, 0.2)).not.toEqual(clothAt(id, colors, 1.7));
    }
    expect(flagMoves('blackDiamondFlag', colors)).toBe(false);
    expect(flagMoves('doubleBlackDiamondFlag', colors)).toBe(false);
    expect(FLAG_BY_ID.goldenFlag.unlock).toBe('goldenFlag');
    expect(clothOf('blackDiamondFlag', colors)).toHaveLength(8);
  });

  it('59 §13: the two new flags, their prices, and their locks', () => {
    expect(FLAG_BY_ID.doubleBlackDiamondFlag).toMatchObject({
      name: 'Double Black Diamond',
      unlock: 'doubleBlackDiamondFlag',
    });
    expect(FLAG_BY_ID.nightmareConquerorFlag).toMatchObject({
      name: 'Nightmare Conqueror',
      unlock: 'nightmareConquerorFlag',
      anim: 'nightmareFlag',
    });
    // Two diamonds, side by side; the Conqueror's still look: black, a white peak, fire below.
    const colors = flagColors(null, '#E2683C');
    const two = clothOf('doubleBlackDiamondFlag', colors);
    expect(two[4]).toEqual([...'KKKKKWWKKKKK'].map((c) => (c === 'K' ? '#1d1a22' : '#fff6e4')));
    const still = clothOf('nightmareConquerorFlag', colors);
    expect(still[0]?.every((c) => c === '#1d1a22')).toBe(true);
    expect(still[1]?.[5]).toBe('#fff6e4');
    expect(still[7]?.[0]).toBe('#8E1626');
    // Moving: fire along the bottom.
    expect(clothAt('nightmareConquerorFlag', colors, 0.5)[7]).not.toEqual(still[7]);
    const flags = BALANCE.cosmetics.flags.price as Record<string, unknown>;
    expect(flags.doubleBlackDiamondFlag).toEqual({ prism: 10 });
    expect(flags.nightmareConquerorFlag).toEqual({ prism: 12 });
    const html = shop(newPass(), createElement(FlagsCategory));
    expect(cardOf(html, 'flag:blackDiamondFlag')).toContain(
      'A hiker reaches The Embers on Black Diamond.',
    );
    expect(cardOf(html, 'flag:doubleBlackDiamondFlag')).toContain(LOCKED);
    expect(cardOf(html, 'flag:doubleBlackDiamondFlag')).toContain(
      'A hiker reaches The Blaze on Black Diamond.',
    );
    expect(cardOf(html, 'flag:nightmareConquerorFlag')).toContain('Summit Black Diamond.');
    const earnedHtml = shop(
      newPass(earned(['nightmareConquerorFlag'], true)),
      createElement(FlagsCategory),
    );
    expect(cardOf(earnedHtml, 'flag:nightmareConquerorFlag')).toContain('>12<');
  });
});

describe('58 §17: the TrailMates in the shop', () => {
  it('Nightmare shows its Tier V wins; Golden and Prismatic what earns them', () => {
    const p = newPass();
    const html = shop(
      { ...p, record: { ...p.record, tierVWins: 12 } },
      createElement(DeviceColorsCategory),
    );
    expect(cardOf(html, 'device:nightmare')).toContain('TIER V WINS 12 OF 20');
    expect(cardOf(html, 'device:golden')).toContain(
      'Summit Medium or harder without failing a minigame',
    );
    expect(cardOf(html, 'device:prismatic')).toMatch(/MINIGAMES \d+ OF \d+/);
    expect(html).toContain(DONT_COUNT);
  });

  it('earned: the price; one bought before stays owned', () => {
    const html = shop(newPass(earned(['goldenDevice'], true)), createElement(DeviceColorsCategory));
    expect(cardOf(html, 'device:golden')).toContain('>150<');
    expect(cardOf(html, 'device:golden')).toContain(`>${NEW_TAG}<`);
    const bought = shop(
      ownLook(newPass(), 'device:prismatic'),
      createElement(DeviceColorsCategory),
    );
    expect(cardOf(bought, 'device:prismatic')).not.toContain(LOCKED);
  });

  it('Golden gleams and Nightmare glows, from balance, still under reduced motion', () => {
    expect(deviceVars(DEVICE_COLOR_BY_ID.golden)).toMatchObject({
      '--gleam-s': `${BALANCE.cosmetics.devices.goldenGleamSec}s`,
    });
    expect(deviceVars(DEVICE_COLOR_BY_ID.nightmare)).toMatchObject({
      '--breathe-s': `${BALANCE.cosmetics.devices.nightmareBreatheSec}s`,
      '--brand': '#ff3b30',
    });
    for (const css of [swatchCss, gpsCss]) {
      expect(css).toContain(".device[data-device='golden'] .body::before");
      expect(css).toContain(".device[data-device='nightmare'] .body::before");
      expect(css).toMatch(
        /prefers-reduced-motion: reduce\)\s*\{\s*\.device\[data-device\] \.body::before\s*\{\s*animation: none;/,
      );
    }
  });
});

describe('58 §14: the Card Art tab', () => {
  it('each card locked until earned: what earns it, with REPEATS for Prismatic', () => {
    const html = shop(newPass({ repeats: { finn: 2 } }), createElement(CardArtPane));
    expect(versionOf(html, 'gold')).toContain('data-state="locked"');
    expect(versionOf(html, 'gold')).toContain('A P with Finn in the party');
    expect(versionOf(html, 'prism')).toContain('All 3 of Finn’s repeats');
    expect(versionOf(html, 'prism')).toContain('REPEATS 2 OF 3');
    expect(versionOf(html, 'nightmare')).toContain('REACH THE EMBERS WITH FINN');
    expect(html).toContain(DONT_COUNT);
  });

  it('59 §12: earned at The Embers: 20 and the next steps, NEW, on the face too', () => {
    const id = cardUnlockId('nightmare', 'finn');
    expect(BALANCE.cardArt.nightmarePrice).toEqual({ embers: { prism: 20 }, blaze: { prism: 10 } });
    const html = shop(
      newPass({ ...earned([id], true), nightmareSteps: { finn: 'embers' } }),
      createElement(CardArtPane),
    );
    const nm = versionOf(html, 'nightmare');
    expect(nm).toContain('data-state="buy"');
    expect(nm).toContain('>20<');
    expect(nm).toContain('REACH THE BLAZE: 10 · SUMMIT: FREE');
    expect(nm).toContain(`>${NEW_TAG}<`);
    expect(html).toMatch(/data-art-hiker="finn"[^>]*>(?:(?!<\/button>).)*>NEW</s);
  });

  it('59 §12: earned at The Blaze: 10, and SUMMIT WITH FINN: FREE', () => {
    const id = cardUnlockId('nightmare', 'finn');
    const html = shop(
      newPass({ ...earned([id]), nightmareSteps: { finn: 'blaze' } }),
      createElement(CardArtPane),
    );
    const nm = versionOf(html, 'nightmare');
    expect(nm).toContain('>10<');
    expect(nm).not.toContain('>20<');
    expect(nm).toContain('SUMMIT WITH FINN: FREE');
    expect(nm).not.toContain('REACH THE BLAZE');
  });

  it('59 §12: given by a summit: owned, FREE: FINN SUMMITED BLACK DIAMOND, and NEW', () => {
    const id = cardUnlockId('nightmare', 'finn');
    const pass = ownArt(
      newPass({ ...earned([id], true), nightmareSteps: { finn: 'summit' } }),
      'finn',
      'nightmare',
      NOW,
    );
    const html = shop(pass, createElement(CardArtPane));
    const nm = versionOf(html, 'nightmare');
    expect(nm).not.toContain('data-state="buy"');
    expect(nm).toContain('FREE: FINN SUMMITED BLACK DIAMOND');
    expect(nm).toContain(`>${NEW_TAG}<`);
    expect(nm).not.toContain('SUMMIT WITH FINN');
    expect(html).toMatch(/data-art-hiker="finn"[^>]*>(?:(?!<\/button>).)*>NEW</s);
    // Bought before steps (no step kept): no FREE line.
    const bought = ownArt(newPass(earned([id])), 'finn', 'nightmare', NOW);
    expect(versionOf(shop(bought, createElement(CardArtPane)), 'nightmare')).not.toContain('FREE:');
  });

  it('anything already bought stays owned', () => {
    const pass = ownArt(newPass(), 'finn', 'gold', NOW);
    expect(versionState(pass, 'finn', 'gold')).toBe('owned');
    expect(versionState(pass, 'finn', 'prism')).toBe('locked');
  });
});

describe('58 §15: the Nightmare card', () => {
  const card = (foil: 'gold' | 'nightmare') =>
    renderToStaticMarkup(createElement(HikerCard, { hikerId: 'finn', side: 'front', foil }));

  it('its words, its fire in place of the watercolor, its red portrait and its embers', () => {
    const html = card('nightmare');
    expect(html).toMatch(/class="_paper_[^"]*"[^>]*data-foil="nightmare"/);
    expect(html).toContain('TRAIL POST · NO. 04 · NIGHTMARE');
    expect(html).toMatch(/data-foil="nightmare"[^>]*>NIGHTMARE</);
    // No watercolor in its window: the fire instead.
    expect(html).not.toMatch(/class="_wart_/);
    expect(html).toContain('data-fire="window"');
    expect(html).toContain('data-fire="paper"');
    expect(html).toContain('data-nightmare-tint=""');
    expect(html.match(/data-ember=""/g)).toHaveLength(BALANCE.cardArt.nightmare.embers);
    expect(html).toContain(`--nm-breathe:${BALANCE.cardArt.nightmare.breatheSec}s`);
    // Other cards have no fire.
    const gold = card('gold');
    expect(gold).not.toContain('data-fire');
    expect(gold).toMatch(/class="_wart_/);
  });

  it('the stylesheet styles it from the data attribute, and holds still under reduced motion', () => {
    for (const sel of [
      ".paper[data-foil='nightmare']",
      ".paper[data-foil='nightmare'] .eng",
      ".paper[data-foil='nightmare'] .win",
      ".paper[data-foil='nightmare'] .band",
      ".ribbon[data-foil='nightmare']",
      ".medal[data-foil='nightmare']",
    ])
      expect(cardCss).toContain(`${sel} {`);
    expect(cardCss).toContain('image-rendering: pixelated');
    const reduced = cardCss.slice(cardCss.lastIndexOf('@media (prefers-reduced-motion: reduce)'));
    expect(reduced).toContain(".paper[data-foil='nightmare']");
    expect(reduced).toContain('.ember');
    expect(cardCss).not.toContain('[class*=');
  });

  it('in the game, the portrait is red (a wash and a glow), without the glow when small', () => {
    const big = renderToStaticMarkup(
      createElement(HikerPortrait, { hikerId: 'finn', foil: 'nightmare' }),
    );
    expect(big).toContain('data-foil="nightmare"');
    expect(big).toContain('data-tint=""');
    expect(big).toContain('data-glow=""');
    expect(big).not.toContain('data-fire');
    const small = renderToStaticMarkup(
      createElement(HikerPortrait, { hikerId: 'finn', foil: 'nightmare', small: true }),
    );
    expect(small).not.toContain('data-glow');
    expect(portraitCss).toContain(".box[data-foil='nightmare'] .edge {");
  });
});

describe('58 §15: the fire', () => {
  /** A canvas that counts what's drawn on it. */
  const canvas = () => {
    const drawn: Uint8ClampedArray[] = [];
    const c: FireCanvas = {
      width: 0,
      height: 0,
      getContext: () => ({
        createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
        putImageData: (img) => void drawn.push(img.data.slice()),
      }),
    };
    return { c, drawn };
  };
  /** A clock whose frames run when told. */
  const clock = () => {
    let id = 0;
    const waiting = new Map<number, (t: number) => void>();
    let t = 0;
    return {
      raf: (f: (t: number) => void) => (waiting.set(++id, f), id),
      caf: (n: number) => void waiting.delete(n),
      rand: () => 0.42,
      tick(ms: number) {
        t += ms;
        const now = [...waiting];
        waiting.clear();
        for (const [, f] of now) f(t);
      },
      get waiting() {
        return waiting.size;
      },
    };
  };
  const W = BALANCE.cardArt.nightmare.window;

  const F = BALANCE.cardArt.nightmare.frameMs;

  it('runs every frameMs while it’s on screen, and stops when it’s gone', () => {
    const { c, drawn } = canvas();
    const k = clock();
    const turns = fireTurns();
    const stop = burnCard(turns, [[c, W]], false, k);
    expect([c.width, c.height]).toEqual([W.w, W.h]);
    // Lit with its still frame, then a frame every frameMs.
    expect(drawn).toHaveLength(1);
    k.tick(F);
    k.tick(10); // too soon: no new frame
    k.tick(F);
    expect(drawn).toHaveLength(3);
    expect(k.waiting).toBe(1);
    stop();
    expect(k.waiting).toBe(0);
    expect(turns.runner()).toBeNull();
    k.tick(1000);
    expect(drawn).toHaveLength(3);
  });

  it('under reduced motion: drawn once, flames risen, and nothing keeps running', () => {
    const { c, drawn } = canvas();
    const k = clock();
    const turns = fireTurns();
    burnCard(turns, [[c, W]], true, k);
    expect(drawn).toHaveLength(1);
    expect(k.waiting).toBe(0);
    expect(turns.runner()).toBeNull();
    // Some flame above the bottom row.
    const above = drawn[0]!.slice(0, (W.h - 1) * W.w * 4);
    expect(above.some((v, i) => i % 4 === 3 && v > 0)).toBe(true);
  });

  it('one at a time: two cards on screen, only the latest burns; when it goes, the other does', () => {
    const k = clock();
    const turns = fireTurns();
    const P = BALANCE.cardArt.nightmare.paper;
    // Each card has its window's fire and its paper's.
    const a = [canvas(), canvas()];
    const b = [canvas(), canvas()];
    const mount = (x: typeof a) =>
      burnCard(
        turns,
        [
          [x[0]!.c, W],
          [x[1]!.c, P],
        ],
        false,
        k,
      );
    const stopA = mount(a);
    const stopB = mount(b);
    // B came last: its two fires run; A holds its one still frame.
    expect(k.waiting).toBe(2);
    k.tick(F);
    k.tick(F);
    for (const x of a) expect(x.drawn).toHaveLength(1);
    for (const x of b) expect(x.drawn).toHaveLength(3);
    // B goes: A takes over, from where it stood.
    stopB();
    expect(k.waiting).toBe(2);
    k.tick(F);
    for (const x of a) expect(x.drawn).toHaveLength(2);
    for (const x of b) expect(x.drawn).toHaveLength(3);
    stopA();
    expect(k.waiting).toBe(0);
    expect(turns.runner()).toBeNull();
  });

  it('the turns: the latest card on screen runs; the app keeps one registry', () => {
    const turns = fireTurns();
    const [x, y, z] = [{}, {}, {}];
    let told = 0;
    const off = turns.subscribe(() => told++);
    turns.join(x);
    turns.join(y);
    turns.join(z);
    expect(turns.runner()).toBe(z);
    turns.leave(y);
    expect(turns.runner()).toBe(z);
    turns.leave(z);
    expect(turns.runner()).toBe(x);
    expect(told).toBe(5);
    off();
    turns.leave(x);
    expect(told).toBe(5);
    // Server-rendered cards never mount, so none took a turn.
    expect(FIRE_TURNS.runner()).toBeNull();
  });

  it('the bottom row stays hot, heat only falls as it rises, and alpha sets how strong', () => {
    const heat = freshHeat(W);
    let r = 0;
    const rand = () => (r = (r * 9301 + 49297) % 233280) / 233280;
    for (let i = 0; i < 60; i++) fireStep(heat, W, rand);
    const bottom = heat.slice((W.h - 1) * W.w);
    for (const v of bottom)
      expect(v).toBeGreaterThanOrEqual(W.heat - BALANCE.cardArt.nightmare.flicker);
    expect(Math.max(...heat)).toBeLessThanOrEqual(W.heat);
    expect(heat[0]).toBe(0); // the top stays clear: flames reach about halfway
    const out = new Uint8ClampedArray(heat.length * 4);
    paintFire(heat, out, 0.5);
    const lit = [...out].filter((v, i) => i % 4 === 3 && v > 0);
    expect(Math.max(...lit)).toBe(Math.round(255 * 0.5));
  });
});

describe('58 §13: the menu says what was unlocked', () => {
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

  it('small, with OK, only for unlock notices', () => {
    const p = newPass({
      notices: [
        { kind: 'unlock', id: 'goldenFlag', level: 'medium' },
        { kind: 'choicePacks', gold: 30 },
      ],
    });
    const html = menu(p);
    expect(html).toContain('data-unlock-notice=""');
    expect(html).toContain(unlockNotice('goldenFlag', 'medium'));
    expect(html).not.toContain('Choice');
    expect(menu(newPass())).not.toContain('data-unlock-notice');
  });
});
