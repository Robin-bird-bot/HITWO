/**
 * Device colors and pass covers (55-medium-fixes-caps-and-the-shop.md,
 * section 16.1): each look shows where it should when it's bought and on
 * (the minigame GPS, the trail pass and the menu's chip), and the defaults
 * show when it isn't: Trail Green (today's TrailMate) and today's cover. Plus
 * each category's cards and preview. Token rings are gone (56, section 19.2;
 * their tests are in `playerColors.test.ts`).
 *
 * Tests run in Node: the GPS reads the app's pass store (in memory); the
 * pass and the menu take the pass as a prop.
 */
import { createElement, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { DEFAULT_DEVICE, DEVICE_COLOR_BY_ID, DEVICE_COLORS } from '../../content/deviceColors';
import { isAnimatedCover, PASS_COVERS } from '../../content/passCovers';
import { emptyPassList, makePass, type TrailPass } from '../../store/passes';
import { ownLook } from '../../store/shop';
import { passStore } from '../app/gameStore';
import { MenuScreen } from '../menu/MenuScreen';
import { gpsTurned } from '../minigames/gpsLayout';
import { PartyGps } from '../minigames/PartyGps';
import gpsCss from '../minigames/PartyGps.module.css?raw';
import { DeviceColorsCategory } from '../shop/cosmetics/DeviceColorsCategory';
import { PASS_COLOR_COVER } from '../shop/cosmetics/lookWords';
import { PassCoversCategory } from '../shop/cosmetics/PassCoversCategory';
import { ShopContext } from '../shop/shopContext';
import { EQUIP, EQUIPPED } from '../shop/shopWords';
import { LOCKED } from '../shop/unlockWords';
import { TrailPassCard } from '../who/TrailPassCard';
import { coverBackground, coverOf, equippedCover } from './coverLook';
import { deviceVars, equippedDevice } from './deviceLook';
import { wearing, withEquipped, type LookKind } from './equip';
import { shopApiFor } from '../shop/test/shopApi';

const NOW = '2026-12-08T15:00:00.000Z';
const noop = () => undefined;

function newPass(over: Partial<TrailPass> = {}): TrailPass {
  const made = makePass(
    emptyPassList(),
    { name: 'Claude', color: 'blue', favorite: 'finn' },
    { now: NOW, rand: () => 0.3 },
  );
  if (!made.ok) throw new Error('no pass');
  return { ...made.pass, ...over };
}

/** A pass that has a look on without owning it: still the default. */
const unbought = (kind: LookKind, key: string): TrailPass => {
  const p = newPass();
  return { ...p, style: withEquipped(p.style, kind, key) };
};

/** The app's pass store with a new pass on, for the places that read it. */
function appPass() {
  let passId = '';
  beforeEach(() => {
    const made = passStore.make({ name: 'Claude', color: 'blue', favorite: 'finn' });
    if (!made.ok) throw new Error('no pass');
    passId = made.pass.id;
  });
  afterEach(() => passStore.remove(passId));
  return {
    /** Buys a look as the shop does (a cap from the welcome gift, then ownLook). */
    buy: (kind: LookKind, key: string) =>
      expect(
        passStore.spend(passId, { kind: 'gold', n: 1 }, (p) => ownLook(p, `${kind}:${key}`)),
      ).toBe(true),
    wear: (kind: LookKind, key: string | undefined) =>
      passStore.setStyle(passId, (s) => withEquipped(s, kind, key)),
  };
}

// ── Device colors ───────────────────────────────────────────────────────────

describe('55 §16.1 Device colors: the minigame GPS’s shell and buttons', () => {
  const app = appPass();
  const gps = () =>
    renderToStaticMarkup(
      createElement(PartyGps, {
        turned: true,
        slot: { left: 100, top: 100, width: 300, height: 400 },
        layout: gpsTurned(false),
        mode: 'game',
        showContent: true,
        moved: true,
        playing: true,
        content: null,
      }),
    );

  it('Trail Green (owned) and six to buy, with their prices; three are unlocked first (58, §17)', () => {
    expect(DEVICE_COLORS.map((d) => d.name)).toEqual([
      'Trail Green',
      'Safety Orange',
      'Glacier',
      'Midnight',
      'Prismatic',
      'Golden',
      'Nightmare',
    ]);
    expect(BALANCE.cosmetics.devices.price).toEqual({
      safetyOrange: { gold: 60 },
      glacier: { gold: 60 },
      midnight: { gold: 60 },
      prismatic: { prism: 6 },
      golden: { gold: 150 },
      nightmare: { prism: 10 },
    });
    expect(DEVICE_COLORS.filter((d) => d.unlock).map((d) => [d.id, d.unlock])).toEqual([
      ['prismatic', 'prismaticDevice'],
      ['golden', 'goldenDevice'],
      ['nightmare', 'nightmareDevice'],
    ]);
  });

  it('default: Trail Green, today’s TrailMate (the CSS’s own colors)', () => {
    const html = gps();
    expect(html).toContain(`data-device="${DEFAULT_DEVICE}"`);
    expect(html).not.toContain('--shell');
    expect(deviceVars(DEVICE_COLOR_BY_ID[DEFAULT_DEVICE])).toEqual({});
    // Today's colors are the fallbacks, so Trail Green looks as it always has.
    const green = DEVICE_COLOR_BY_ID.trailGreen;
    expect(gpsCss).toContain(
      `var(--shell, linear-gradient(180deg, ${green.shell[0]} 0%, ${green.shell[1]} 100%))`,
    );
    expect(gpsCss).toContain(`var(--brand, ${green.brand})`);
    expect(gpsCss).toContain(`var(--button, ${green.button})`);
  });

  it('a color that isn’t bought is Trail Green', () => {
    app.wear('device', 'safetyOrange');
    expect(equippedDevice(passStore.getSnapshot().active).id).toBe(DEFAULT_DEVICE);
    expect(gps()).toContain(`data-device="${DEFAULT_DEVICE}"`);
  });

  it('each bought color: on the GPS’s shell, TRAILMATE, knob and buttons', () => {
    for (const d of DEVICE_COLORS.filter((x) => x.id !== DEFAULT_DEVICE)) {
      app.buy('device', d.id);
      app.wear('device', d.id);
      const html = gps();
      expect(html).toContain(`data-device="${d.id}"`);
      expect(html).toContain(`--shell:linear-gradient(`);
      for (const c of d.shell) expect(html).toContain(c);
      expect(html).toContain(`--brand:${d.brand}`);
      expect(html).toContain(`--button:${d.button}`);
      expect(html).toContain(`--cap:radial-gradient(`);
    }
    // Back to Trail Green.
    app.wear('device', undefined);
    expect(gps()).toContain(`data-device="${DEFAULT_DEVICE}"`);
    expect(gps()).not.toContain('--shell');
  });
});

// ── Pass covers ─────────────────────────────────────────────────────────────

describe('55 §16.1 Pass covers: the trail pass on Who’s Hiking? and the menu’s chip', () => {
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
  /** The menu's pass chip, from its button to the end of its tag. */
  const chip = (html: string) => {
    const at = html.indexOf('data-tut="pass-chip"');
    return html.slice(html.lastIndexOf('<button', at), html.indexOf('</button>', at));
  };

  it('the four drawn covers first, with their prices (the nine that move: animatedCovers.test.ts)', () => {
    expect(PASS_COVERS.slice(0, 4).map((c) => c.name)).toEqual([
      'Ranger Stripes',
      'Topo Map',
      'Night Sky',
      'Sunset',
    ]);
    expect(BALANCE.cosmetics.covers.price).toMatchObject({
      rangerStripes: { gold: 80 },
      topoMap: { gold: 80 },
      nightSky: { gold: 100 },
      sunset: { prism: 5 },
    });
  });

  it('default: today’s cover on the pass and the chip', () => {
    const p = newPass();
    expect(coverOf(p)).toBeUndefined();
    expect(card(p)).toContain('TRAIL PASS');
    expect(card(p)).not.toContain('data-cover');
    const c = chip(menu(p));
    expect(c).toContain('SWITCH PASS');
    expect(c).not.toContain('data-cover');
    expect(c).not.toContain('background:');
  });

  it('a cover that isn’t bought is today’s', () => {
    const p = unbought('cover', 'nightSky');
    expect(equippedCover(p)).toBeUndefined();
    expect(card(p)).not.toContain('data-cover');
    expect(chip(menu(p))).not.toContain('data-cover');
  });

  it('each bought cover: on the top of the pass and on the chip', () => {
    for (const cover of PASS_COVERS) {
      const p = wearing(newPass(), 'cover', cover.id);
      expect(p.cosmetics).toContain(`cover:${cover.id}`);
      const pass = card(p);
      expect(pass).toContain(`data-cover="${cover.id}"`);
      expect(pass).toMatch(/data-cover="\w+" style="background:/);
      const c = chip(menu(p));
      expect(c).toContain(`data-cover="${cover.id}"`);
      expect(c).toContain('background:');
      expect(c).toContain('SWITCH PASS');
    }
  });

  it('each cover is drawn: stripes in code, the others as pictures, the pass color kept', () => {
    for (const cover of PASS_COVERS) {
      if (isAnimatedCover(cover)) continue;
      const bg = coverBackground(cover);
      if (cover.id === 'rangerStripes') {
        expect(bg).toContain('repeating-linear-gradient(-55deg');
        expect(bg).toContain(cover.colors.dark);
        expect(bg).toContain(cover.colors.pin);
      } else {
        expect(bg).toContain('data:image/svg+xml,');
      }
      // Every cover but Sunset keeps the pass's color: a strip, or the ground.
      expect(bg.includes('var(--c)')).toBe(cover.id !== 'sunset');
    }
    // The same every time (the stars and contours are seeded).
    expect(coverBackground(PASS_COVERS[1]!)).toBe(coverBackground(PASS_COVERS[1]!));
  });
});

// ── The three categories ───────────────────────────────────────────────────

describe('55 §16.1 The DEVICE COLORS and PASS COVERS categories', () => {
  const shop = (pass: TrailPass, body: ReactElement) =>
    renderToStaticMarkup(
      createElement(ShopContext.Provider, { value: shopApiFor(pass, { buy: noop }) }, body),
    );
  /** A card's markup, from its data-look to the next card. */
  const cardOf = (html: string, id: string) => {
    const at = html.indexOf(`data-look="${id}"`);
    expect(at).toBeGreaterThan(-1);
    const next = html.indexOf('data-look="', at + 1);
    return html.slice(at, next < 0 ? undefined : next);
  };
  /** A pass with the caps for every look, so each card shows its price. */
  const rich = () => newPass({ caps: { gold: 500, prism: 10 } });
  const owning = (kind: LookKind, key: string) => {
    const p = ownLook(rich(), `${kind}:${key}`);
    return { ...p, style: withEquipped(p.style, kind, key) };
  };

  it('DEVICE COLORS: Trail Green equipped, three to buy, three to unlock first, and the big device', () => {
    const html = shop(rich(), createElement(DeviceColorsCategory));
    expect(html).toContain('data-category="devices"');
    expect(cardOf(html, 'device:trailGreen')).toContain(EQUIPPED);
    expect(cardOf(html, 'device:safetyOrange')).toContain('>60<');
    // Prismatic is unlocked first (58, section 17), then bought.
    expect(cardOf(html, 'device:prismatic')).toContain(LOCKED);
    expect(cardOf(html, 'device:prismatic')).not.toContain('data-prism="true"');
    const open = shop(
      { ...rich(), unlocks: ['prismaticDevice'] },
      createElement(DeviceColorsCategory),
    );
    expect(cardOf(open, 'device:prismatic')).toContain('data-prism="true"');
    expect(html).toContain('data-device-preview="trailGreen"');
    for (const d of DEVICE_COLORS)
      expect(cardOf(html, `device:${d.id}`)).toContain(`data-device="${d.id}"`);
    const on = shop(owning('device', 'glacier'), createElement(DeviceColorsCategory));
    expect(cardOf(on, 'device:glacier')).toContain(EQUIPPED);
    expect(cardOf(on, 'device:trailGreen')).toContain(EQUIP);
    expect(cardOf(on, 'device:trailGreen')).not.toContain(EQUIPPED);
    expect(on).toContain('data-device-preview="glacier"');
  });

  it('PASS COVERS: Pass Color equipped, four to buy, and the whole pass', () => {
    const html = shop(rich(), createElement(PassCoversCategory));
    expect(html).toContain('data-category="covers"');
    expect(cardOf(html, 'cover:none')).toContain(PASS_COLOR_COVER);
    expect(cardOf(html, 'cover:none')).toContain(EQUIPPED);
    expect(cardOf(html, 'cover:nightSky')).toContain('>100<');
    expect(cardOf(html, 'cover:sunset')).toContain('data-prism="true"');
    expect(html).toContain('data-cover-preview="none"');
    // Each cover's card shows the pass in it, though it isn't bought.
    for (const c of PASS_COVERS)
      expect(cardOf(html, `cover:${c.id}`)).toContain(`data-cover="${c.id}"`);
    const on = shop(owning('cover', 'topoMap'), createElement(PassCoversCategory));
    expect(cardOf(on, 'cover:topoMap')).toContain(EQUIPPED);
    expect(on).toContain('data-cover-preview="topoMap"');
  });
});
