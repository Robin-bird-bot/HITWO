/**
 * Token rings, device colors and pass covers (55-medium-fixes-caps-and-the-shop.md,
 * section 16.1): each look shows where it should when it's bought and on
 * (the map's tokens, the minigame GPS, the trail pass and the menu's chip),
 * and the defaults show when it isn't: no ring, Trail Green (today's
 * TrailMate) and today's cover. Plus each category's cards and preview.
 *
 * Tests run in Node: the map's tokens and the GPS read the app's pass store
 * (in memory); the pass and the menu take the pass as a prop.
 */
import { createElement, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { DEFAULT_DEVICE, DEVICE_COLOR_BY_ID, DEVICE_COLORS } from '../../content/deviceColors';
import { PASS_COVERS } from '../../content/passCovers';
import { TOKEN_RINGS } from '../../content/tokenRings';
import { fixtureGame } from '../../engine/test/fixtures';
import { emptyPassList, makePass, type TrailPass } from '../../store/passes';
import { ownLook } from '../../store/shop';
import { passStore } from '../app/gameStore';
import { HikerTokens } from '../map/HikerTokens';
import { MenuScreen } from '../menu/MenuScreen';
import { gpsTurned } from '../minigames/gpsLayout';
import { PartyGps } from '../minigames/PartyGps';
import gpsCss from '../minigames/PartyGps.module.css?raw';
import { DeviceColorsCategory } from '../shop/cosmetics/DeviceColorsCategory';
import { NO_RING, PASS_COLOR_COVER } from '../shop/cosmetics/lookWords';
import { PassCoversCategory } from '../shop/cosmetics/PassCoversCategory';
import { TokenRingsCategory } from '../shop/cosmetics/TokenRingsCategory';
import { ShopContext } from '../shop/shopContext';
import { EQUIP, EQUIPPED } from '../shop/shopWords';
import { TrailPassCard } from '../who/TrailPassCard';
import { coverBackground, coverOf, equippedCover } from './coverLook';
import { deviceVars, equippedDevice } from './deviceLook';
import { wearing, withEquipped, type LookKind } from './equip';
import { equippedRing, ringGap, ringGeometry, ringOf } from './ringLook';
import { TokenRing } from './TokenRing';
import ringCss from './TokenRing.module.css?raw';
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

// ── Token rings ─────────────────────────────────────────────────────────────

describe('55 §16.1 Token rings: round the party’s tokens on the map', () => {
  const app = appPass();
  const tokens = (selectedId: string | null = null) => {
    const s = fixtureGame({ seed: 3 });
    return renderToStaticMarkup(
      createElement(HikerTokens, {
        section: s.section,
        hikers: s.hikers,
        selectedId,
        onSelect: noop,
      }),
    );
  };

  it('the four rings, with their prices; Campfire flickers and Aurora shifts', () => {
    expect(TOKEN_RINGS.map((r) => r.name)).toEqual([
      'Trail Rope',
      'Pine Wreath',
      'Campfire',
      'Aurora',
    ]);
    expect(BALANCE.cosmetics.rings.price).toEqual({
      trailRope: { gold: 40 },
      pineWreath: { gold: 60 },
      campfire: { gold: 60 },
      aurora: { prism: 5 },
    });
    const motion = Object.fromEntries(
      TOKEN_RINGS.map((r) => [r.id, 'motion' in r ? r.motion : undefined]),
    );
    expect(motion).toEqual({
      trailRope: undefined,
      pineWreath: undefined,
      campfire: 'flicker',
      aurora: 'shift',
    });
  });

  it('default: no ring on any token', () => {
    const html = tokens();
    expect(html).toContain('data-token=');
    expect(html).not.toContain('data-ring');
    expect(ringOf(passStore.getSnapshot().active)).toBeUndefined();
  });

  it('a ring that isn’t bought is no ring', () => {
    app.wear('ring', 'campfire');
    expect(equippedRing(passStore.getSnapshot().active)).toBeUndefined();
    expect(tokens()).not.toContain('data-ring');
  });

  it('each bought ring: on every token, drawn round it', () => {
    const count = fixtureGame({ seed: 3 }).hikers.filter((h) => h.status !== 'abandoned').length;
    for (const ring of TOKEN_RINGS) {
      app.buy('ring', ring.id);
      app.wear('ring', ring.id);
      const html = tokens();
      expect(html.split(`data-ring="${ring.id}"`)).toHaveLength(count + 1);
      expect(html.split(`data-ring-look="${ring.id}"`)).toHaveLength(count + 1);
      if ('motion' in ring) expect(html).toContain(`data-motion="${ring.motion}"`);
      else expect(html).not.toContain('data-motion');
    }
    // Back to none.
    app.wear('ring', undefined);
    expect(tokens()).not.toContain('data-ring');
  });

  it('the ring sits just outside the color ring, and outside the cream one when selected', () => {
    expect(ringGap(false, false)).toBe(3);
    expect(ringGap(false, true)).toBe(2);
    expect(ringGap(true, false)).toBe(6);
    const g = ringGeometry(40, 3);
    expect(g.inner).toBe(23);
    expect(g.width).toBe(Math.round(40 * BALANCE.cosmetics.rings.look.width));
    expect(g.outer).toBe(g.inner + g.width);
    expect(g.box).toBeGreaterThan(2 * g.outer);
    expect(g.offset).toBe((g.box - 40) / 2);
    // Never a click: the ring is aria-hidden and takes no pointer.
    const html = renderToStaticMarkup(
      createElement(TokenRing, { ring: TOKEN_RINGS[0]!, size: 40, gap: 3 }),
    );
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain(`left:-${g.offset}px`);
    expect(ringCss).toMatch(/\.ring \{[^}]*pointer-events: none/);
  });

  it('both moving rings are still under reduced motion', () => {
    expect(ringCss).toMatch(
      /@media \(prefers-reduced-motion: reduce\) \{\s*\.a,\s*\.b,\s*\.spin \{\s*animation: none;/,
    );
    const L = BALANCE.cosmetics.rings.look;
    const fire = renderToStaticMarkup(
      createElement(TokenRing, { ring: TOKEN_RINGS[2]!, size: 40, gap: 3 }),
    );
    expect(fire).toContain(`--flicker:${L.flickerSec}s`);
    expect(fire).toMatch(/<g class="_a_\w+"/);
    const aurora = renderToStaticMarkup(
      createElement(TokenRing, { ring: TOKEN_RINGS[3]!, size: 40, gap: 3 }),
    );
    expect(aurora).toContain(`--shift:${L.shiftSec}s`);
    expect(aurora).toMatch(/<g class="_spin_\w+"/);
  });
});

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

  it('Trail Green (owned) and four to buy, with their prices', () => {
    expect(DEVICE_COLORS.map((d) => d.name)).toEqual([
      'Trail Green',
      'Safety Orange',
      'Glacier',
      'Midnight',
      'Prismatic',
    ]);
    expect(BALANCE.cosmetics.devices.price).toEqual({
      safetyOrange: { gold: 60 },
      glacier: { gold: 60 },
      midnight: { gold: 60 },
      prismatic: { prism: 6 },
    });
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

  it('the four covers, with their prices', () => {
    expect(PASS_COVERS.map((c) => c.name)).toEqual([
      'Ranger Stripes',
      'Topo Map',
      'Night Sky',
      'Sunset',
    ]);
    expect(BALANCE.cosmetics.covers.price).toEqual({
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

describe('55 §16.1 The TOKEN RINGS, DEVICE COLORS and PASS COVERS categories', () => {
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

  it('TOKEN RINGS: No Ring equipped, four to buy, and the map preview', () => {
    const html = shop(rich(), createElement(TokenRingsCategory));
    expect(html).toContain('data-category="rings"');
    expect(cardOf(html, 'ring:none')).toContain(NO_RING);
    expect(cardOf(html, 'ring:none')).toContain(EQUIPPED);
    expect(cardOf(html, 'ring:trailRope')).toContain('>40<');
    expect(cardOf(html, 'ring:aurora')).toContain('data-prism="true"');
    expect(html).toContain('data-ring-preview="none"');
    // Each ring's card shows a token in it.
    for (const r of TOKEN_RINGS)
      expect(cardOf(html, `ring:${r.id}`)).toContain(`data-ring-look="${r.id}"`);
    const on = shop(owning('ring', 'campfire'), createElement(TokenRingsCategory));
    expect(cardOf(on, 'ring:campfire')).toContain(EQUIPPED);
    expect(cardOf(on, 'ring:none')).toContain(EQUIP);
    expect(cardOf(on, 'ring:none')).not.toContain(EQUIPPED);
    expect(on).toContain('data-ring-preview="campfire"');
  });

  it('DEVICE COLORS: Trail Green equipped, four to buy, and the big device', () => {
    const html = shop(rich(), createElement(DeviceColorsCategory));
    expect(html).toContain('data-category="devices"');
    expect(cardOf(html, 'device:trailGreen')).toContain(EQUIPPED);
    expect(cardOf(html, 'device:safetyOrange')).toContain('>60<');
    expect(cardOf(html, 'device:prismatic')).toContain('data-prism="true"');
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
