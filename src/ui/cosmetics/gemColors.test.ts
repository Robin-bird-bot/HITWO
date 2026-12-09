/**
 * The eight gem colors (58-hikers-unlocks-and-crafters.md, section 18):
 * Diamond, Emerald, Ruby, Sapphire, Amethyst, Topaz, Opal and Onyx, after
 * Trippy and before Gold, each [6] prismatic caps, each with the shine; cut
 * facets with a gleam, Opal's hues turning; dark words on Diamond, Opal and
 * Topaz; facets by pixel on the Party Color flag; still under reduced motion.
 *
 * Tests run in Node: markup by `renderToStaticMarkup`, stylesheets by `?raw`.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { PLAYER_COLORS, playerColor, type PlayerColorId } from '../../content/playerColors';
import { emptyPassList, makePass, type TrailPass } from '../../store/passes';
import { PlayerColorsCategory } from '../shop/cosmetics/PlayerColorsCategory';
import { ShopContext } from '../shop/shopContext';
import { shopApiFor } from '../shop/test/shopApi';
import { clothAt, clothOf, flagColors, flagMoves } from './flagLook';
import { partyPixel } from './flagMotion';
import colorCss from './PlayerColor.module.css?raw';
import { colorBar, colorVars } from './playerColorBar';
import { PlayerRing } from './playerColorLook';

const GEMS: readonly PlayerColorId[] = [
  'diamond',
  'emerald',
  'ruby',
  'sapphire',
  'amethyst',
  'topaz',
  'opal',
  'onyx',
];

/** The table in section 18: each gem's still shade and its five facets, light to dark. */
const TABLE: Readonly<Partial<Record<PlayerColorId, [string, string[]]>>> = {
  diamond: ['#d8f3ff', ['#ffffff', '#e6f8ff', '#b9e3f7', '#8cc4e2', '#5f9cc4']],
  emerald: ['#2bb673', ['#b9f5d4', '#4fd08f', '#1f9d5c', '#127443', '#0a4d2c']],
  ruby: ['#d6203f', ['#ffc2cc', '#f2506a', '#d6203f', '#a0122c', '#62091b']],
  sapphire: ['#2a5fd6', ['#c4d8ff', '#5b8cf2', '#2a5fd6', '#1a3fa0', '#0d2463']],
  amethyst: ['#9a4fd6', ['#ecd3ff', '#c08af2', '#9a4fd6', '#6f2aa8', '#431a6b']],
  topaz: ['#f2a33a', ['#fff1c4', '#ffd27a', '#f2a33a', '#c9761c', '#8a4a0e']],
  onyx: ['#2a2730', ['#8a8494', '#4a4552', '#2a2730', '#18161c', '#0b0a0d']],
};

function newPass(over: Partial<TrailPass> = {}): TrailPass {
  const made = makePass(
    emptyPassList(),
    { name: 'Claude', color: 'blue', favorite: 'finn' },
    { now: '2026-12-09T10:00:00.000Z', rand: () => 0.3 },
  );
  if (!made.ok) throw new Error('no pass');
  return { ...made.pass, ...over };
}

describe('58 §18 Gem colors', () => {
  it('all eight are in the shop in order, after Trippy and before Gold, each [6] prismatic, with the shine', () => {
    const ids = PLAYER_COLORS.map((c) => c.id);
    const at = ids.indexOf('trippy');
    expect(ids.slice(at, at + 10)).toEqual(['trippy', ...GEMS, 'gold']);
    expect(ids.slice(-3)).toEqual(['gold', 'holo', 'prismatic']);
    const price = BALANCE.cosmetics.colors.price as Record<string, unknown>;
    for (const id of GEMS) {
      const c = playerColor(id);
      expect(price[id]).toEqual({ prism: 6 });
      expect(c.shine).toBe(true);
      expect(c.look).toBe(id === 'opal' ? 'opal' : 'gem');
      expect(c.facets).toHaveLength(5);
    }
    // Shades and facets as the table gives them.
    for (const [id, [shade, facets]] of Object.entries(TABLE)) {
      expect(playerColor(id).shade).toBe(shade);
      expect(playerColor(id).facets).toEqual(facets);
    }
    expect(playerColor('opal').shade).toBe('#e8eef6');
    // Dark words on Diamond, Opal and Topaz only.
    expect(GEMS.filter((id) => playerColor(id).light)).toEqual(['diamond', 'topaz', 'opal']);
  });

  it('the shop: each gem card says ANIMATED and SHINE, with its price', () => {
    const html = renderToStaticMarkup(
      createElement(
        ShopContext.Provider,
        { value: shopApiFor(newPass({ caps: { gold: 0, prism: 20 } }), { buy: () => undefined }) },
        createElement(PlayerColorsCategory),
      ),
    );
    const cardOf = (id: string) => {
      const at = html.indexOf(`data-look="color:${id}"`);
      const next = html.indexOf('data-look="color:', at + 1);
      return html.slice(at, next < 0 ? undefined : next);
    };
    for (const id of GEMS) {
      const card = cardOf(id);
      expect(card).toContain(`>${playerColor(id).name}<`);
      expect(card).toContain('data-color-tag="animated"');
      expect(card).toContain('data-color-tag="shine"');
      expect(card).toContain('>6<');
    }
  });

  it('cut facets: a conic gradient of the five with a gleam every [2.8] s; Opal’s hues every [5] s', () => {
    expect(colorCss).toMatch(/\.fill\[data-look='gem'\] \{[^}]*conic-gradient\(/);
    expect(colorCss).toMatch(/\.fill\[data-look='gem'\] \{[\s\S]*?var\(--g5\)/);
    expect(colorCss).toMatch(/\.fill\[data-look='opal'\] \{[^}]*opalHues var\(--loop2/);
    expect(colorCss).toContain('@keyframes opalHues');
    const ruby = colorVars(playerColor('ruby'));
    expect(ruby).toMatchObject({
      '--loop': '2.8s',
      '--g1': '#ffc2cc',
      '--g5': '#62091b',
    });
    expect(colorVars(playerColor('opal'))).toMatchObject({ '--loop': '2.8s', '--loop2': '5s' });
    // Reduced motion: every look holds (the facets, still), and no shine.
    expect(colorCss).toMatch(
      /@media \(prefers-reduced-motion: reduce\) \{\s*\.fill\[data-look\] \{\s*animation: none;/,
    );
  });

  it('the shine: the ring’s glint and sparkles, the gleam on tags and frames, dark ink on the light three', () => {
    for (const id of GEMS) {
      const ring = renderToStaticMarkup(createElement(PlayerRing, { colorId: id, width: 3 }));
      expect(ring).toContain('data-glint');
      expect(ring.match(/data-spark/g)).toHaveLength(BALANCE.cosmetics.colors.shine.sparkles);
      const bar = colorBar(id);
      expect(bar['data-shine']).toBe('');
      expect(bar['data-look']).toBe(id === 'opal' ? 'opal' : 'gem');
      expect(bar['data-ink']).toBe(playerColor(id).light ? 'dark' : undefined);
    }
  });

  it('the Party Color flag: facets by pixel and the glint band; Opal’s hues turn; still under reduced motion', () => {
    const ruby = playerColor('ruby');
    const colors = flagColors(null, ruby.shade, 'ruby');
    expect(flagMoves('partyColor', colors)).toBe(true);
    // Still: the facets, by pixel (more than one), and the same each time.
    const still = clothOf('partyColor', colors).flat();
    const facets = new Set(ruby.facets);
    const shown = new Set(still.filter((px) => facets.has(px)));
    expect(shown.size).toBeGreaterThan(2);
    expect(partyPixel(ruby, 3, 2, 0, true)).toBe(partyPixel(ruby, 3, 2, 7, true));
    // Moving: the glint passes over the facets.
    const white = [0, 0.5, 1, 1.5, 2, 2.5].some((t) =>
      clothAt('partyColor', colors, t).flat().includes('#ffffff'),
    );
    expect(white).toBe(true);
    // Opal's hues turn with time; still, they hold.
    const opal = playerColor('opal');
    expect(partyPixel(opal, 4, 4, 0, false)).not.toBe(partyPixel(opal, 4, 4, 1.2, false));
    expect(partyPixel(opal, 4, 4, 0, true)).toBe(partyPixel(opal, 4, 4, 3, true));
    // A full turn takes Opal's [5] s.
    const turn = BALANCE.cosmetics.colors.loopSec.opalHues;
    expect(partyPixel(opal, 4, 4, 0.4, false)).toBe(partyPixel(opal, 4, 4, 0.4 + turn, false));
  });
});
