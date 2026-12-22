/**
 * Player colors, the new flags and the card art's portraits
 * (56-custom-black-diamond-and-shop.md, sections 19–21 and 27, "Shop"):
 *
 * - the 50 colors in order (with 58's gems and 59's brighter solids and
 *   weather colors), their prices, looks and shine;
 * - buying one, picking it for a spot in Hiker Select, and swapping;
 * - a new hike's hikers carry the shade and the `colorId`, and an old save
 *   without one loads;
 * - token rings are gone, paid back once, with a notice the Trading Post
 *   shows and clears;
 * - the colors where they show (map tokens, party frames, Hiker Select's
 *   tags, the shop's PLAYER COLORS);
 * - the 18 new flags, the three that move, and Party Color in a moving color;
 * - Golden and Prismatic portraits.
 *
 * Tests run in Node: markup by `renderToStaticMarkup`, and stylesheets by
 * `?raw` imports.
 */
import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { STARTING_PARTY } from '../../content/characters';
import { FLAG_BY_ID, FLAG_PALETTE, FLAGS, PARTY_LETTER, PASS_LETTER } from '../../content/flags';
import {
  colorCosmetic,
  DEFAULT_PLAYER_COLORS,
  PLAYER_COLORS,
  playerColor,
} from '../../content/playerColors';
import { createGame } from '../../engine/newGame';
import { deserialize, SAVE_VERSION, serialize } from '../../engine/save';
import { fixtureGame } from '../../engine/test/fixtures';
import {
  emptyPassList,
  makePass,
  normalizePass,
  PASS_VERSION,
  PASSES_KEY,
  type TrailPass,
} from '../../store/passes';
import { createPassStore } from '../../store/passStore';
import { ownedColors, passColors, readColors, swapColor } from '../../store/playerColors';
import { ownArt, ownLook, showArt } from '../../store/shop';
import { memoryStorage } from '../../store/test/memoryStorage';
import { passStore } from '../app/gameStore';
import { HikerCard } from '../hikers/HikerCard';
import cardCss from '../hikers/HikerCard.module.css?raw';
import { HikerPortrait } from '../hikers/HikerPortrait';
import portraitCss from '../hikers/HikerPortrait.module.css?raw';
import { HikerLooksContext, looksOf } from '../hikers/hikerLooks';
import { HikerTokens } from '../map/HikerTokens';
import { HikerSelect } from '../select/HikerSelect';
import { startingParty } from '../select/selection';
import looksCss from '../shop/cosmetics/Looks.module.css?raw';
import colorsShopCss from '../shop/cosmetics/PlayerColors.module.css?raw';
import { PlayerColorsCategory } from '../shop/cosmetics/PlayerColorsCategory';
import { ShopContext } from '../shop/shopContext';
import { ringRefundLine } from '../shop/shopWords';
import { shopApiFor } from '../shop/test/shopApi';
import { TradingPost } from '../shop/TradingPost';
import { clothAt, clothOf, flagColors, flagMoves } from './flagLook';
import { partyPixel, shinePixel } from './flagMotion';
import colorCss from './PlayerColor.module.css?raw';
import { colorBar } from './playerColorBar';
import { PlayerRing } from './playerColorLook';

/** The eight gems (58, section 18), in the shop's order. */
const GEMS = ['diamond', 'emerald', 'ruby', 'sapphire', 'amethyst', 'topaz', 'opal', 'onyx'];

const NOW = '2026-12-08T15:00:00.000Z';
const DEC = '2026-12-07T10:00:00.000Z';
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

/** A pass store in memory with this pass picked. */
function storeWith(pass: TrailPass) {
  const storage = memoryStorage({
    [PASSES_KEY]: JSON.stringify({ passVersion: PASS_VERSION, passes: [pass], last: pass.id }),
  });
  const store = createPassStore({ storage, now: () => NOW, rand: () => 0.3 });
  store.pick(pass.id);
  return { store, storage, active: () => store.getSnapshot().active! };
}

// ── The colors ──────────────────────────────────────────────────────────────

describe('56 §19.1 The 50 player colors', () => {
  it('in order, the four defaults first and free, the solids at 40 golden', () => {
    expect(PLAYER_COLORS.map((c) => c.name)).toEqual([
      'Orange',
      'Blue',
      'Yellow',
      'Purple',
      'Light Blue',
      'Pink',
      'Red',
      'Green',
      'Mint',
      'Teal',
      'Lime',
      'Coral',
      'Lavender',
      'Navy',
      'Brown',
      'White',
      'Charcoal',
      'Cherry',
      'Cobalt',
      'Kelly Green',
      'Hot Pink',
      'Tangerine',
      'Sunflower',
      'Violet',
      'Aqua',
      'Fiery',
      'Frost',
      'Galaxy',
      'Toxic',
      'Lava Lamp',
      'Electric',
      'Neon',
      'Ocean',
      'Aurora',
      'Rain',
      'Thunderstorm',
      'Heat Wave',
      'Snow',
      'Wind',
      'Trippy',
      'Diamond',
      'Emerald',
      'Ruby',
      'Sapphire',
      'Amethyst',
      'Topaz',
      'Opal',
      'Onyx',
      'Gold',
      'Holographic',
      'Prismatic',
    ]);
    const price = BALANCE.cosmetics.colors.price as Record<string, unknown>;
    for (const id of DEFAULT_PLAYER_COLORS) expect(price[id]).toBeUndefined();
    for (const c of PLAYER_COLORS.filter((c) => !c.look && !DEFAULT_PLAYER_COLORS.includes(c.id)))
      expect(price[c.id]).toEqual({ gold: 40 });
    // The defaults are today's four party colors.
    expect(DEFAULT_PLAYER_COLORS.map((id) => playerColor(id).shade)).toEqual([
      '#E2683C',
      '#4A8FD4',
      '#EBC04A',
      '#A06CC9',
    ]);
  });

  it('every animated color is priced in prismatic caps; Gold, Holographic and Prismatic are last; they and the gems shine', () => {
    const price = BALANCE.cosmetics.colors.price as Record<
      string,
      { gold?: number; prism?: number }
    >;
    const animated = PLAYER_COLORS.filter((c) => c.look);
    // 25, and Thunderstorm (62 §5.2).
    expect(animated).toHaveLength(26);
    for (const c of animated) {
      expect(price[c.id]?.prism).toBeGreaterThan(0);
      expect(price[c.id]?.gold).toBeUndefined();
    }
    expect(PLAYER_COLORS.slice(-3).map((c) => c.id)).toEqual(['gold', 'holo', 'prismatic']);
    expect(PLAYER_COLORS.filter((c) => c.shine).map((c) => c.id)).toEqual([
      ...GEMS,
      'gold',
      'holo',
      'prismatic',
    ]);
    expect(price.trippy).toEqual({ prism: 5 });
    expect(price.gold).toEqual({ prism: 6 });
    expect(price.holo).toEqual({ prism: 7 });
    expect(price.prismatic).toEqual({ prism: 8 });
  });

  it('a look per animated color, still under reduced motion, and dark ink on the light colors', () => {
    for (const c of PLAYER_COLORS.filter((c) => c.look))
      expect(colorCss).toContain(`.fill[data-look='${c.look}']`);
    expect(colorCss).toMatch(
      /@media \(prefers-reduced-motion: reduce\) \{\s*\.fill\[data-look\] \{\s*animation: none;/,
    );
    expect(
      PLAYER_COLORS.filter((c) => c.light)
        .map((c) => c.name)
        .sort(),
    ).toEqual([
      'Diamond',
      'Frost',
      'Holographic',
      'Light Blue',
      'Lime',
      'Mint',
      'Opal',
      'Snow',
      'Sunflower',
      'Topaz',
      'White',
      'Yellow',
    ]);
    expect(colorBar('white')['data-ink']).toBe('dark');
    expect(colorBar('navy')['data-ink']).toBeUndefined();
    // A bar in a moving color: its look and loop; the three with a shine, their gleam.
    const fiery = colorBar('fiery');
    expect(fiery['data-look']).toBe('fiery');
    expect(fiery.style).toMatchObject({ '--loop': '0.7s' });
    expect(fiery['data-shine']).toBeUndefined();
    expect(colorBar('gold')['data-shine']).toBe('');
    expect(colorBar('gold').style).toMatchObject({ '--gleam': '2.6s' });
  });

  it('a ring: the glint and four sparkles on a shiny color, none on a small token', () => {
    const ring = (colorId: 'gold' | 'fiery', small = false) =>
      renderToStaticMarkup(createElement(PlayerRing, { colorId, width: 3, small }));
    const gold = ring('gold');
    expect(gold).toContain('data-ring-color="gold"');
    expect(gold).toContain('data-glint');
    expect(gold.match(/data-spark/g)).toHaveLength(BALANCE.cosmetics.colors.shine.sparkles);
    expect(ring('gold', true)).not.toContain('data-spark');
    expect(ring('fiery')).not.toContain('data-glint');
    expect(ring('fiery')).not.toContain('data-spark');
  });
});

describe('59 §14 Twelve new colors: eight brighter solids and four weather colors', () => {
  const SOLIDS = {
    cherry: '#E3192E',
    cobalt: '#1E5BFF',
    kelly: '#14A83A',
    hotPink: '#FF2E93',
    tangerine: '#FF7A00',
    sunflower: '#FFC400',
    violet: '#8A3CFF',
    aqua: '#00C2DC',
  } as const;
  // With Thunderstorm after Rain (62 §5.2; its own tests in weatherColors.test.ts).
  const WEATHER = {
    rain: 'rain',
    thunderstorm: 'thunderstorm',
    heatWave: 'heatwave',
    snow: 'snow',
    wind: 'wind',
  } as const;

  it('the solids after Charcoal at 40 golden; the weather colors after Aurora at 4 prismatic', () => {
    const price = BALANCE.cosmetics.colors.price as Record<string, unknown>;
    const ids = PLAYER_COLORS.map((c) => c.id);
    expect(ids.slice(ids.indexOf('charcoal') + 1, ids.indexOf('charcoal') + 9)).toEqual(
      Object.keys(SOLIDS),
    );
    for (const [id, shade] of Object.entries(SOLIDS)) {
      const c = playerColor(id as keyof typeof SOLIDS);
      expect(c.shade).toBe(shade);
      expect(c.look).toBeUndefined();
      expect(price[id]).toEqual({ gold: 40 });
    }
    expect(ids.slice(ids.indexOf('aurora') + 1, ids.indexOf('trippy'))).toEqual(
      Object.keys(WEATHER),
    );
    for (const [id, look] of Object.entries(WEATHER)) {
      const c = playerColor(id as keyof typeof WEATHER);
      expect(c.look).toBe(look);
      expect(c.keys!.length).toBeGreaterThanOrEqual(4);
      expect(price[id]).toEqual({ prism: 4 });
    }
    expect(playerColor('heatWave').shade).toBe('#F0642A');
  });

  it('each weather color moves on its loop from balance, and stands still under reduced motion', () => {
    // Rain's, Thunderstorm's and Heat Wave's are Dec 11's (62 §5.4).
    const loops = {
      rain: '0.62s',
      thunderstorm: '0.5s',
      heatWave: '1.6s',
      snow: '2.4s',
      wind: '0.9s',
    } as const;
    for (const [id, loop] of Object.entries(loops)) {
      const bar = colorBar(id as keyof typeof loops);
      expect(bar['data-look']).toBe(WEATHER[id as keyof typeof WEATHER]);
      expect(bar.style).toMatchObject({ '--loop': loop });
    }
    for (const kf of ['rain', 'thunder', 'heat', 'haze', 'snow', 'wind'])
      expect(colorCss).toContain(`@keyframes ${kf} {`);
    expect(colorBar('heatWave').style).toMatchObject({ '--loop2': '1.3s' });
    expect(colorBar('snow')['data-ink']).toBe('dark');
    expect(colorBar('sunflower')['data-ink']).toBe('dark');
    expect(colorBar('cherry')['data-ink']).toBeUndefined();
  });

  it('on the Party Color flag: a still look, and a moving one that changes', () => {
    for (const id of Object.keys(WEATHER)) {
      const c = playerColor(id as keyof typeof WEATHER);
      const still = partyPixel(c, 3, 2, 0, true);
      expect(still).toMatch(/^#[0-9a-f]{6}$/i);
      const colors = flagColors(null, c.shade, c.id);
      expect(clothOf('partyColor', colors)).toHaveLength(8);
      expect(flagMoves('partyColor', colors)).toBe(true);
      expect(clothAt('partyColor', colors, 0.1)).not.toEqual(clothAt('partyColor', colors, 0.35));
    }
    // Heat Wave's still look: gold at the top to red at the bottom, under its dashes (62 §5.5).
    const heat = playerColor('heatWave');
    const row = (y: number) =>
      Array.from({ length: 12 }, (_, x) => partyPixel(heat, x, y, 0, true));
    expect(row(0)).toContain('#ffd27a');
    expect(row(7)).toContain('#b8301a');
  });
});

// ── Spots, buying and picking ───────────────────────────────────────────────

describe('56 §19.3 The spots’ colors: bought in the shop, picked in Hiker Select', () => {
  it('a new pass: orange, blue, yellow, purple, owned by everyone', () => {
    const p = newPass();
    expect(p.style.colors).toEqual(['orange', 'blue', 'yellow', 'purple']);
    expect(passColors(p)).toEqual(['orange', 'blue', 'yellow', 'purple']);
    expect(ownedColors(p).map((c) => c.id)).toEqual(['orange', 'blue', 'yellow', 'purple']);
    expect(passColors(null)).toEqual([...DEFAULT_PLAYER_COLORS]);
  });

  it('buying a color adds it to the cosmetics; picking it sets the spot; one another spot has swaps them', () => {
    const { store, active } = storeWith(newPass({ caps: { gold: 100, prism: 10 } }));
    const id = active().id;
    // Not owned: picking it does nothing.
    store.setSpotColor(id, 1, 'pink');
    expect(active().style.colors).toEqual(['orange', 'blue', 'yellow', 'purple']);
    expect(store.spend(id, { kind: 'gold', n: 40 }, (p) => ownLook(p, colorCosmetic('pink')))).toBe(
      true,
    );
    expect(active().cosmetics).toContain('color:pink');
    expect(active().caps.gold).toBe(60);
    store.setSpotColor(id, 1, 'pink');
    expect(active().style.colors).toEqual(['orange', 'pink', 'yellow', 'purple']);
    // Player 3 takes pink: Player 2 gets yellow.
    store.setSpotColor(id, 2, 'pink');
    expect(active().style.colors).toEqual(['orange', 'yellow', 'pink', 'purple']);
    expect(swapColor(['orange', 'blue', 'yellow', 'purple'], 0, 'orange')).toEqual([
      'orange',
      'blue',
      'yellow',
      'purple',
    ]);
  });

  it('read leniently: unknown, unowned or doubled colors fall back to the spot’s default', () => {
    const owned = (id: string) => id === 'pink' || DEFAULT_PLAYER_COLORS.includes(id as never);
    expect(readColors(['pink', 'pink', 'gold', 7], owned)).toEqual([
      'pink',
      'blue',
      'yellow',
      'purple',
    ]);
    expect(readColors(['blue', 'orange'], owned)).toEqual(['blue', 'orange', 'yellow', 'purple']);
    // Orange is on spot 3 already: spot 1 takes the first default that's free.
    expect(readColors([null, 'blue', 'orange', 'purple'], owned)).toEqual([
      'yellow',
      'blue',
      'orange',
      'purple',
    ]);
    expect(readColors('x', owned)).toEqual(['orange', 'blue', 'yellow', 'purple']);
  });

  it('Hiker Select: each spot’s tag in its color, with ▾; IN PARTY in the spot’s color', () => {
    const html = renderToStaticMarkup(
      createElement(HikerSelect, {
        remembered: { party: ['finn', null, 'mom', null], starts: {} },
        colors: {
          spots: ['gold', 'blue', 'white', 'purple'],
          owned: ['orange', 'blue', 'yellow', 'purple', 'white', 'gold'],
          onPick: noop,
          onShop: noop,
        },
        onStart: noop,
        onBack: noop,
      }),
    );
    for (const n of [1, 2, 3, 4]) expect(html).toContain(`data-spot-color="${n}"`);
    // Player 1 is Gold: its tag moves with a shine, and the spot's edge moves round it.
    const tag1 = html.slice(
      html.indexOf('data-spot-color="1"') - 400,
      html.indexOf('data-spot-color="1"'),
    );
    expect(tag1).toContain('data-look="gold"');
    expect(tag1).toContain('data-shine=""');
    expect(html).toMatch(/HIKER 1<span[^>]*>▾<\/span>/);
    // Player 3 is White: dark ink.
    const tag3 = html.slice(
      html.indexOf('data-spot-color="3"') - 400,
      html.indexOf('data-spot-color="3"'),
    );
    expect(tag3).toContain('data-ink="dark"');
    // IN PARTY on Finn's and Mom's list cards, in their spots' colors.
    expect(html).toMatch(/data-player-color="gold"[^>]*>IN PARTY/);
    expect(html).toMatch(/data-player-color="white"[^>]*>IN PARTY/);
  });

  it('a new hike’s hikers carry the shade and colorId; an old save without colorId loads', () => {
    const setups = startingParty(['finn', 'mom', null, null], {}, [
      'prismatic',
      'navy',
      'yellow',
      'purple',
    ]);
    expect(setups.map((h) => [h.color, h.colorId])).toEqual([
      [playerColor('prismatic').shade, 'prismatic'],
      [playerColor('navy').shade, 'navy'],
    ]);
    // Without the pass's colors: the defaults, as before.
    expect(startingParty(['finn', 'mom', null, null]).map((h) => h.colorId)).toEqual([
      'orange',
      'blue',
    ]);
    const s = createGame({
      seed: 9,
      hikers: STARTING_PARTY.map((h, i) => ({
        ...h,
        color: playerColor(i === 0 ? 'gold' : 'teal').shade,
        colorId: i === 0 ? 'gold' : 'teal',
      })),
    });
    expect(s.hikers[0]!.colorId).toBe('gold');
    expect(s.hikers[0]!.color).toBe(playerColor('gold').shade);
    const back = deserialize(serialize(s));
    expect(back.ok && back.state.hikers[0]!.colorId).toBe('gold');
    // An old save: no colorId, plain colors.
    expect(SAVE_VERSION).toBeGreaterThanOrEqual(59);
    const old = JSON.parse(serialize(fixtureGame()));
    for (const h of old.hikers) delete h.colorId;
    const loaded = deserialize(JSON.stringify({ ...old, saveVersion: 58 }));
    expect(loaded.ok).toBe(true);
    if (loaded.ok) {
      expect(loaded.state.hikers.every((h) => h.colorId === undefined)).toBe(true);
      expect(loaded.state.hikers.every((h) => typeof h.color === 'string')).toBe(true);
    }
  });
});

// ── Token rings are gone ────────────────────────────────────────────────────

describe('56 §19.2 Token rings are gone: their caps come back, once', () => {
  const ringed = () => {
    const p = newPass({ caps: { gold: 5, prism: 1 } });
    return {
      ...JSON.parse(JSON.stringify(p)),
      cosmetics: ['ring:trailRope', 'flag:jollyRoger', 'ring:aurora'],
      style: { ...p.style, ring: 'ring:aurora' },
    };
  };

  it('Trail Rope and Aurora: 40 golden and 5 prismatic back, no style.ring, and a notice', () => {
    const p = normalizePass(ringed())!;
    expect(p.caps).toEqual({ gold: 45, prism: 6 });
    expect(p.cosmetics).toEqual(['flag:jollyRoger']);
    expect(p.style).not.toHaveProperty('ring');
    expect(p.notices).toEqual([{ kind: 'rings', gold: 40, prism: 5 }]);
    // Again (a reload): nothing more.
    const again = normalizePass(JSON.parse(JSON.stringify(p)))!;
    expect(again.caps).toEqual({ gold: 45, prism: 6 });
    expect(again.notices).toEqual([{ kind: 'rings', gold: 40, prism: 5 }]);
    expect(PASS_VERSION).toBeGreaterThanOrEqual(2);
    // Pine Wreath and Campfire are 60 golden each.
    const two = normalizePass({
      ...ringed(),
      cosmetics: ['ring:pineWreath', 'ring:campfire'],
    })!;
    expect(two.caps).toEqual({ gold: 125, prism: 1 });
    // A pass that never had a ring: no notice.
    expect(normalizePass(JSON.parse(JSON.stringify(newPass())))!.notices).toBeUndefined();
  });

  it('the words: golden caps, and the prismatic ones when there are any', () => {
    expect(ringRefundLine(40, 0)).toBe(
      'Token rings are gone, so their caps are back in your wallet: +40 golden caps.',
    );
    expect(ringRefundLine(40, 5)).toBe(
      'Token rings are gone, so their caps are back in your wallet: +40 golden caps and +5 prismatic caps.',
    );
  });

  it('the Trading Post says it on the next visit, and the pass forgets it', () => {
    const p = normalizePass(ringed())!;
    const { store, active } = storeWith(p);
    expect(active().notices).toHaveLength(1);
    const html = renderToStaticMarkup(createElement(TradingPost, { pass: active(), onExit: noop }));
    expect(html).toContain('data-shop-notice="rings"');
    expect(html).toContain(ringRefundLine(40, 5));
    store.clearNotices(active().id);
    expect(active().notices).toBeUndefined();
    const later = renderToStaticMarkup(
      createElement(TradingPost, { pass: active(), onExit: noop }),
    );
    expect(later).not.toContain('data-shop-notice');
    // Hiker Select's MORE IN THE SHOP ▸ opens Cosmetics on PLAYER COLORS.
    const colors = renderToStaticMarkup(
      createElement(TradingPost, {
        pass: active(),
        start: 'cosmetics',
        cosmetic: 'colors',
        onExit: noop,
      }),
    );
    expect(colors).toContain('data-category="colors"');
  });
});

// ── Where they show ─────────────────────────────────────────────────────────

describe('56 §19.5 Where the colors show', () => {
  let passId = '';
  beforeEach(() => {
    const made = passStore.make({ name: 'Claude', color: 'blue', favorite: 'finn' });
    if (!made.ok) throw new Error('no pass');
    passId = made.pass.id;
  });
  afterEach(() => passStore.remove(passId));

  const tokens = (colorIds: (string | undefined)[]) => {
    const s = fixtureGame({ seed: 3 });
    const hikers = s.hikers.map((h, i) => {
      const id = colorIds[i];
      return id ? { ...h, colorId: id as never, color: playerColor(id).shade } : h;
    });
    return renderToStaticMarkup(
      createElement(HikerTokens, { section: s.section, hikers, selectedId: null, onSelect: noop }),
    );
  };

  it('map tokens: an animated color moves round the token; a solid one is the plain ring', () => {
    const moving = tokens(['gold', 'pink']);
    expect(moving).toContain('data-ring-color="gold"');
    expect(moving).toContain('data-moving-color="true"');
    expect(moving).not.toContain('data-ring-color="pink"');
    const plain = tokens([]);
    expect(plain).not.toContain('data-ring-color');
    expect(plain).not.toContain('data-moving-color');
  });

  it('the shop’s PLAYER COLORS: 50 cards, ANIMATED and SHINE tags, OWNED or a price, and TRY IT', () => {
    const shop = (pass: TrailPass) =>
      renderToStaticMarkup(
        createElement(
          ShopContext.Provider,
          { value: shopApiFor(pass, { buy: noop }) },
          createElement(PlayerColorsCategory),
        ),
      );
    const html = shop(newPass({ caps: { gold: 500, prism: 20 } }));
    expect(html).toContain('data-category="colors"');
    const cards = html.match(/data-look="color:\w+"/g) ?? [];
    // 50, and Thunderstorm (62 §5.2).
    expect(cards).toHaveLength(51);
    expect(html.match(/data-color-tag="animated"/g)).toHaveLength(26);
    expect(html.match(/data-color-tag="shine"/g)).toHaveLength(11);
    const cardOf = (id: string) => {
      const at = html.indexOf(`data-look="color:${id}"`);
      const next = html.indexOf('data-look="color:', at + 1);
      return html.slice(at, next < 0 ? undefined : next);
    };
    expect(cardOf('orange')).toContain('OWNED');
    expect(cardOf('pink')).toContain('>40<');
    expect(cardOf('prismatic')).toContain('>8<');
    expect(cardOf('gold')).toContain('SHINE');
    expect(html).toContain('TRY IT · ORANGE');
    // Four across, never wider than the grid, so no card hides under TRY IT.
    expect(colorsShopCss).toMatch(
      /\.grid\[data-scroll\] \{[^}]*grid-template-columns: repeat\(4, minmax\(0, 1fr\)\)/,
    );
    expect(looksCss).toMatch(/\.grid \{[^}]*min-width: 0;/);
    for (const n of [1, 2, 3, 4]) expect(html).toContain(`TRY ON PLAYER ${n}`);
    expect(html).toContain('data-color-preview="map"');
    expect(html).toContain('data-color-preview="frame"');
    expect(html).toContain('data-color-flag');
    // Orange is Player 1's already.
    expect(html).toContain('EQUIPPED');
    expect(html).not.toContain('USE FOR PLAYER');
  });
});

// ── Flags ───────────────────────────────────────────────────────────────────

const NEW_FLAGS = [
  'cherries',
  'pride',
  'sunflower',
  'moonAndStars',
  'clover',
  'snowflake',
  'heart',
  'smiley',
  'campfire',
  'fish',
  'american',
  'canadian',
  'swiss',
  'german',
  'mexican',
  'fiery',
  'tieDye',
  'icy',
] as const;

describe('56 §20 New flags', () => {
  it('18 after Rainbow, each 8 rows of 12 known letters, with a price', () => {
    // The flags you unlock come after them (58, section 16).
    const ids = FLAGS.filter((f) => !f.unlock).map((f) => f.id);
    expect(ids.slice(ids.indexOf('rainbow') + 1)).toEqual([...NEW_FLAGS]);
    const price = BALANCE.cosmetics.flags.price as Record<
      string,
      { gold?: number; prism?: number }
    >;
    for (const id of NEW_FLAGS) {
      const f = FLAG_BY_ID[id];
      expect(f.px).toHaveLength(8);
      for (const row of f.px) {
        expect(row).toHaveLength(12);
        for (const ch of row)
          expect(ch === PARTY_LETTER || ch === PASS_LETTER || ch in FLAG_PALETTE).toBe(true);
      }
      expect(price[id]).toBeDefined();
    }
    expect(price.cherries).toEqual({ gold: 60 });
    expect(price.mexican).toEqual({ gold: 60 });
  });

  it('Fiery, Tie Dye and Icy move, and cost prismatic caps; still under reduced motion', () => {
    const price = BALANCE.cosmetics.flags.price as Record<
      string,
      { gold?: number; prism?: number }
    >;
    expect(FLAGS.filter((f) => f.anim && !f.unlock).map((f) => [f.id, f.anim])).toEqual([
      ['fiery', 'fiery'],
      ['tieDye', 'tieDye'],
      ['icy', 'icy'],
    ]);
    for (const id of ['fiery', 'tieDye', 'icy'] as const) expect(price[id]).toEqual({ prism: 4 });
    const colors = flagColors(null, '#E2683C');
    for (const id of ['fiery', 'tieDye', 'icy'] as const) {
      expect(flagMoves(id, colors)).toBe(true);
      expect(clothAt(id, colors, 0.1)).not.toEqual(clothAt(id, colors, 0.9));
    }
    expect(flagMoves('pride', colors)).toBe(false);
    // The still look is the design itself.
    expect(clothOf('icy', colors)[0]![0]).toBe(FLAG_PALETTE[FLAG_BY_ID.icy.px[0]![0]!]);
  });

  it('Party Color takes the leader’s color; a moving one moves, with the shine on Gold', () => {
    const solid = flagColors(null, playerColor('pink').shade, 'pink');
    expect(flagMoves('partyColor', solid)).toBe(false);
    expect(clothOf('partyColor', solid).flat()).toContain(playerColor('pink').shade);
    const gold = flagColors(null, playerColor('gold').shade, 'gold');
    expect(flagMoves('partyColor', gold)).toBe(true);
    // Flags without the party's letter don't move in it.
    expect(flagMoves('pride', gold)).toBe(false);
    const frames = [0.2, 0.7, 1.3].map((t) => clothAt('partyColor', gold, t).flat().join());
    expect(new Set(frames).size).toBe(3);
    // The glint passes: somewhere on the cloth turns white at some moment.
    const white = [0, 0.5, 1, 1.5, 2].some((t) =>
      clothAt('partyColor', gold, t).flat().includes('#ffffff'),
    );
    expect(white).toBe(true);
    expect(shinePixel(0, 0, 4 / 6)).toBe('#ffffff');
    // Still under reduced motion: one look, the same each time.
    const c = playerColor('fiery');
    expect(partyPixel(c, 3, 2, 0, true)).toBe(partyPixel(c, 3, 2, 5, true));
  });
});

// ── Card art: the cooler Prismatic card ─────────────────────────────────────

describe('56 §21.1 The Prismatic card, cooler', () => {
  const card = (foil: 'gold' | 'prism') => {
    const p = showArt(ownArt(newPass(), 'finn', foil, DEC), 'finn', foil);
    return renderToStaticMarkup(
      createElement(
        HikerLooksContext.Provider,
        { value: looksOf(p) },
        createElement(HikerCard, { hikerId: 'finn', side: 'front' }),
      ),
    );
  };

  it('the rainbow over the portrait, five sparkles and its timings; none of it on Golden', () => {
    const html = card('prism');
    expect(html).toContain('data-prism-tint');
    expect(html.match(/data-spark=""/g)).toHaveLength(BALANCE.cardArt.prism.sparkles);
    expect(html).toContain(`--prism-paper:${BALANCE.cardArt.prism.paperSec}s`);
    expect(html).toContain(`--prism-medal:${BALANCE.cardArt.prism.medalSec}s`);
    const gold = card('gold');
    expect(gold).not.toContain('data-prism-tint');
    expect(gold).not.toContain('data-spark');
    // Held still under reduced motion: no sparkles, nothing turning.
    expect(cardCss).toMatch(/\.paper\[data-still\] \.spark,/);
    expect(cardCss).toContain('@keyframes medalTurn');
    expect(cardCss).toMatch(
      /\.paper\[data-foil='prism'\] \.hdr,\s*\.paper\[data-foil='prism'\] \.ft \{[^}]*background-clip: text/,
    );
  });
});

// ── Card art: portraits that match ──────────────────────────────────────────

describe('56 §21.2 Golden and Prismatic portraits', () => {
  const looking = (foil: 'gold' | 'prism' | null, el: ReactNode) => {
    let p = newPass();
    if (foil) p = showArt(ownArt(p, 'finn', foil, DEC), 'finn', foil);
    return renderToStaticMarkup(
      createElement(HikerLooksContext.Provider, { value: looksOf(p) }, el),
    );
  };
  const portrait = (props: Partial<Parameters<typeof HikerPortrait>[0]> = {}) =>
    createElement(HikerPortrait, { hikerId: 'finn', ...props });

  it('with Golden shown, the gold look and its gleam', () => {
    const html = looking('gold', portrait());
    expect(html).toContain('data-foil="gold"');
    expect(html).toContain('data-gleam');
    expect(html).toContain(`--gold-gleam:${BALANCE.cardArt.portrait.goldGleamSec}s`);
  });

  it('with Prismatic shown, the rainbow masked to the portrait, the gleam and the sheen', () => {
    const html = looking('prism', portrait());
    expect(html).toContain('data-foil="prism"');
    expect(html).toContain('data-tint');
    expect(html).toContain('data-sheen');
    expect(html).toMatch(/mask-image:url\(&quot;[^&]*finn[^&]*&quot;\)/);
  });

  it('with Standard, as now; and a 30 px token has no gleam or sheen', () => {
    const plain = looking(null, portrait());
    expect(plain).not.toContain('data-foil');
    expect(plain).not.toContain('data-gleam');
    const small = looking('gold', portrait({ style: { width: 30, height: 30 } }));
    expect(small).toContain('data-foil="gold"');
    expect(small).not.toContain('data-gleam');
    const tiny = looking('prism', portrait({ small: true }));
    expect(tiny).toContain('data-tint');
    expect(tiny).not.toContain('data-sheen');
    expect(tiny).not.toContain('data-gleam');
    // `foil` overrides the pass's: null is plain.
    expect(looking('gold', portrait({ foil: null }))).not.toContain('data-foil');
    // The stylesheet: none under 40 px or reduced motion.
    expect(portraitCss).toContain('@container (max-width: 39.98px)');
    expect(portraitCss).toMatch(/prefers-reduced-motion[^}]*\.goldGleam/);
  });
});
