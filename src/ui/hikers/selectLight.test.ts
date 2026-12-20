/**
 * Hiker Select without the lag (66-hiker-select-light.md, section 8): the
 * art sizes and their small copies, Lighter's still and flat list cards, the
 * fade in place of the iris, and the card's moving colors moved by transform.
 * The tests run without a browser; the frames a second were measured in
 * Chrome (the PR has the numbers).
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it } from 'vitest';
import { lockOf } from '../../content/hikerLocks';
import { ROSTER } from '../../content/roster';
import { LIGHTER_SETTING } from '../app/device';
import selectSource from '../select/HikerSelect.tsx?raw';
import { HikerSelect } from '../select/HikerSelect';
import { spotlightSteps } from '../transition/transition';
import { backgroundFile, cardArtFor, sceneFor } from './cardData';
import { HikerCard } from './HikerCard';
import css from './HikerCard.module.css?raw';
import { portraitArt, portraitFile } from './portraitArt';

const html = (props: Parameters<typeof HikerCard>[0]) =>
  renderToStaticMarkup(createElement(HikerCard, props));

/** The images, as data URLs (read when the tests are built). */
const PORTRAITS = import.meta.glob<string>('/public/assets/portraits/*.png', {
  query: '?inline',
  import: 'default',
  eager: true,
});
const PORTRAITS_LIST = import.meta.glob<string>('/public/assets/portraits/list/*.webp', {
  query: '?inline',
  import: 'default',
  eager: true,
});
const BACKGROUNDS_LIST = import.meta.glob<string>('/public/assets/cards/list/*.webp', {
  query: '?inline',
  import: 'default',
  eager: true,
});
const BACKGROUNDS = import.meta.glob<string>(
  [
    '/public/assets/backgrounds/{239-forest-misty,241-mountains-blue,266-pine-forest-dense}.webp',
    '/public/assets/cards/backgrounds/*.webp',
  ],
  { query: '?inline', import: 'default', eager: true },
);
const nameOf = (path: string) => path.slice(path.lastIndexOf('/') + 1).replace(/\.\w+$/, '');

/** An image's width and height from its header (PNG, or WebP's three kinds). */
function sizeOf(dataUrl: string | undefined, what: string): { w: number; h: number } {
  if (!dataUrl) throw new Error(`missing: ${what}`);
  const bin = atob(dataUrl.slice(dataUrl.indexOf(',') + 1, dataUrl.indexOf(',') + 1 + 64));
  const b = new DataView(Uint8Array.from(bin, (c) => c.charCodeAt(0)).buffer);
  const text = (at: number, n: number) =>
    String.fromCharCode(...Array.from({ length: n }, (_, i) => b.getUint8(at + i)));
  const u24 = (at: number) =>
    b.getUint8(at) | (b.getUint8(at + 1) << 8) | (b.getUint8(at + 2) << 16);
  if (text(1, 3) === 'PNG') return { w: b.getUint32(16), h: b.getUint32(20) };
  const kind = text(12, 4);
  if (kind === 'VP8X') return { w: 1 + u24(24), h: 1 + u24(27) };
  if (kind === 'VP8L') {
    const bits = b.getUint32(21, true);
    return { w: 1 + (bits & 0x3fff), h: 1 + ((bits >>> 14) & 0x3fff) };
  }
  if (kind === 'VP8 ')
    return { w: b.getUint16(26, true) & 0x3fff, h: b.getUint16(28, true) & 0x3fff };
  throw new Error(`not a PNG or WebP: ${what}`);
}
const shape = ({ w, h }: { w: number; h: number }) => w / h;

/** Whether an image keeps transparency, from its header: PNG with alpha, or WebP with an alpha flag. */
function hasAlpha(dataUrl: string | undefined): boolean {
  if (!dataUrl) return false;
  const start = dataUrl.indexOf(',') + 1;
  const bin = atob(dataUrl.slice(start, start + 64));
  const byte = (at: number) => bin.charCodeAt(at);
  if (bin.slice(1, 4) === 'PNG') return byte(25) === 4 || byte(25) === 6;
  const kind = bin.slice(12, 16);
  if (kind === 'VP8X') return (byte(20) & 0x10) !== 0;
  if (kind === 'VP8L') return (byte(24) & 0x10) !== 0;
  return false;
}

/** The screen with four hikers chosen, every card built (no page: a server render). */
function screenWithFour(): string {
  const open = ROSTER.map((h) => h.id).filter((id) => lockOf(id, [], true) === 'open');
  return renderToStaticMarkup(
    createElement(HikerSelect, {
      remembered: { party: open.slice(0, 4), starts: {} } as never,
      keys: { unlocked: [], dev: true, wallet: null, onUnlock: () => {} },
      onStart: () => {},
      onBack: () => {},
    }),
  );
}

afterEach(() => {
  LIGHTER_SETTING.set('auto');
});

describe('the art sizes (66, section 4)', () => {
  it('list art is the small copies; full art is the originals', () => {
    expect(portraitArt('finn', 'list')).toMatchObject({ src: '/assets/portraits/list/finn.webp' });
    expect(portraitArt('finn')).toMatchObject({ src: '/assets/portraits/finn.png' });
    expect(sceneFor('dog', 'list')).toBe('/assets/cards/list/239-forest-misty.webp');
    expect(sceneFor('dog')).toBe('/assets/backgrounds/239-forest-misty.webp');
    expect(cardArtFor('finn', 'list').src).toBe('/assets/cards/list/forest-mist.webp');
    expect(cardArtFor('finn').src).toBe('/assets/cards/backgrounds/forest-mist.webp');
  });

  it('the lifted card’s scene has a 1600 × 1000 copy; a missing one falls back (71, section 2)', () => {
    expect(sceneFor('dog', 'lift')).toBe('/assets/cards/lift/239-forest-misty.webp');
    expect(backgroundFile('backgrounds/266-pine-forest-dense.webp', 'lift')).toBe(
      '/assets/cards/lift/266-pine-forest-dense.webp',
    );
    expect(backgroundFile('backgrounds/nowhere.webp', 'lift')).toBe(
      '/assets/backgrounds/nowhere.webp',
    );
  });

  it('a missing list copy falls back to the full file', () => {
    expect(portraitFile('nobody', 'list')).toBe('/assets/portraits/nobody.png');
    expect(backgroundFile('backgrounds/nowhere.webp', 'list')).toBe(
      '/assets/backgrounds/nowhere.webp',
    );
  });

  it('the portrait decodes off the main thread, at either size', () => {
    expect(html({ hikerId: 'finn', art: 'list' })).toMatch(
      /<img [^>]*src="\/assets\/portraits\/list\/finn\.webp"[^>]*decoding="async"/,
    );
    expect(html({ hikerId: 'finn' })).toMatch(
      /<img [^>]*src="\/assets\/portraits\/finn\.png"[^>]*decoding="async"/,
    );
  });

  it('list cards and the chosen four use the small art; nothing on the screen uses the originals', () => {
    const page = screenWithFour();
    expect(page).toContain('/assets/portraits/list/');
    expect(page).toContain('/assets/cards/list/');
    expect(page).not.toMatch(/\/assets\/portraits\/[^/"]+\.png/);
    expect(page).not.toContain('/assets/cards/backgrounds/');
    expect(page).not.toContain('/assets/backgrounds/');
  });

  it('the lifted card uses its big art once decoded, the list art until then (71, section 2)', () => {
    const at = selectSource.indexOf('className={styles.liftCard}');
    const card = selectSource.lastIndexOf('<HikerCard', at);
    expect(card).toBeGreaterThan(0);
    expect(selectSource.slice(card, at)).toContain("art={artReady ? 'lift' : 'list'}");
    expect(selectSource).toContain("sizedArt(cardFor(lifted.hikerId), 'lift')");
    expect(selectSource).toContain('decodeFirst(bigArt).then(rise)');
  });

  it('every portrait has a list copy 400 px wide (or its own width), the same shape within 1%', () => {
    const full = Object.keys(PORTRAITS);
    expect(full.length).toBeGreaterThanOrEqual(45);
    for (const path of full) {
      const f = nameOf(path);
      const big = sizeOf(PORTRAITS[path], path);
      const small = sizeOf(PORTRAITS_LIST[`/public/assets/portraits/list/${f}.webp`], `${f} list`);
      expect(small.w, f).toBe(Math.min(400, big.w));
      expect(Math.abs(shape(small) / shape(big) - 1), f).toBeLessThanOrEqual(0.01);
    }
  });

  it('a list copy keeps its original’s transparency', () => {
    const pairs: [string, string | undefined, string | undefined][] = [
      ...Object.keys(PORTRAITS).map((p): [string, string | undefined, string | undefined] => [
        p,
        PORTRAITS[p],
        PORTRAITS_LIST[`/public/assets/portraits/list/${nameOf(p)}.webp`],
      ]),
      ...Object.keys(BACKGROUNDS_LIST).map(
        (p): [string, string | undefined, string | undefined] => [
          p,
          BACKGROUNDS[Object.keys(BACKGROUNDS).find((o) => nameOf(o) === nameOf(p)) ?? ''],
          BACKGROUNDS_LIST[p],
        ],
      ),
    ];
    expect(pairs.filter(([, full]) => hasAlpha(full)).length).toBeGreaterThan(40);
    for (const [what, full, small] of pairs) {
      if (hasAlpha(full)) expect(hasAlpha(small), what).toBe(true);
    }
  });

  it('the seven backgrounds have list copies 800 px wide, the same shape within 1%', () => {
    const small = Object.keys(BACKGROUNDS_LIST);
    expect(small).toHaveLength(7);
    for (const path of small) {
      const f = nameOf(path);
      const original = Object.keys(BACKGROUNDS).find((p) => nameOf(p) === f);
      expect(original, f).toBeDefined();
      const a = sizeOf(BACKGROUNDS_LIST[path], path);
      expect(a.w, f).toBe(800);
      expect(
        Math.abs(shape(a) / shape(sizeOf(BACKGROUNDS[original!], f)) - 1),
        f,
      ).toBeLessThanOrEqual(0.01);
    }
  });
});

describe('Lighter effects on the list (66, sections 5 and 6)', () => {
  it('a list card holds still, with no 3D: no flipper, the tilt still', () => {
    const card = html({ hikerId: 'finn', art: 'list', lite: true, scale: 0.8 });
    expect(card).toContain('data-lite="true"');
    expect(card).toMatch(/data-tilt="true" class="_tilt_\w+" data-still="true"/);
    expect(card).not.toContain('_flipper_');
    // Golden, prismatic and Nightmare cards hold still too (the glare hides), with no sparkles or embers.
    for (const foil of ['gold', 'prism', 'nightmare'] as const) {
      const shiny = html({ hikerId: 'finn', art: 'list', lite: true, foil });
      expect(shiny, foil).toMatch(/class="_paper_\w+"[^>]*data-still="true"/);
      expect(shiny, foil).not.toMatch(/_spark_|_ember_/);
    }
    // Without Lighter, the same card is the turning one.
    expect(html({ hikerId: 'finn', scale: 0.8 })).toContain('_flipper_');
  });

  it('every moving part of a card is stopped on a still or Lighter list card, but the shine sweep', () => {
    const flat = css.replace(/\/\*[\s\S]*?\*\//g, '');
    // Each selector with a running animation, outside the reduced-motion blocks.
    const running = new Set<string>();
    for (const m of flat.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      if (/animation:\s*(?!none\b)\S/.test(m[2]!)) {
        for (const s of m[1]!.split(',')) running.add(s.trim().replace(/\s+/g, ' '));
      }
    }
    // What stops each one (a rule that pauses it, ends it, or hides it).
    const stoppedBy: Record<string, string> = {
      '.eng[data-drift]::before': '.card[data-lite] .eng::before',
      '.win[data-drift]::before': '.card[data-lite] .win::before',
      '.morShift': '.card[data-lite] .morShift',
      '.morGlare::before': '.card[data-lite] .morGlare::before',
      ".paper[data-foil='prism']::before": ".paper[data-still][data-foil='prism']::before",
      '.prismStripes': '.paper[data-still] .prismStripes',
      ".paper[data-foil='prism'] .eng::before":
        ".paper[data-still][data-foil='prism'] .eng::before",
      ".paper[data-foil='prism'] .win::before":
        ".paper[data-still][data-foil='prism'] .win::before",
      '.prismTint::before': '.paper[data-still] .prismTint::before',
      '.prismGleam::before': '.paper[data-still] .prismGleam',
      ".paper[data-foil='prism'] .band::before":
        ".paper[data-still][data-foil='prism'] .band::before",
      '.spark': '.paper[data-still] .spark',
      ".paper[data-foil='prism'] .sheen::before": '.paper[data-still] .sheen::before',
      '.glare::before': '.paper[data-still] .glare',
      ".medal[data-foil='prism']::before": '.medal[data-still]::before',
      ".paper[data-foil='nightmare']": ".paper[data-still][data-foil='nightmare']",
      '.ember': '.paper[data-still] .ember',
    };
    // Still moving: the shine across a card dropped back in the list, and a tooltip's fade in.
    const keeps = new Set(['[data-sweep] .glint', '.pathTip']);
    expect([...running].filter((s) => !stoppedBy[s] && !keeps.has(s))).toEqual([]);
    for (const [moving, stop] of Object.entries(stoppedBy)) {
      const rule = [...flat.matchAll(/([^{}]+)\{([^{}]*)\}/g)].find((m) =>
        m[1]!.split(',').some((s) => s.trim().replace(/\s+/g, ' ') === stop),
      );
      expect(rule, `${moving} is stopped by ${stop}`).toBeDefined();
      expect(rule![2], stop).toMatch(/animation: none|animation-play-state: paused|display: none/);
    }
  });

  it('a list card has no drop-shadow filters: the portrait stands on an ellipse', () => {
    const lite = css.slice(
      css.indexOf('.card[data-lite] .cutout'),
      css.indexOf('.card[data-away]'),
    );
    expect(lite).toContain('filter: none;');
    expect(lite).not.toContain('drop-shadow');
    expect(lite).toMatch(/\.card\[data-lite\] \.win:has\(\.cutout\)::after \{[^}]*radial-gradient/);
  });

  it('on Hiker Select, Lighter makes the list cards still; the chosen four keep moving', () => {
    LIGHTER_SETTING.set('on');
    const page = screenWithFour();
    const lite = (page.match(/data-lite="true"/g) ?? []).length;
    expect(lite).toBeGreaterThan(20);
    // The chosen four's cards in their spots are full cards.
    const spots = page.split('data-lift-key="spot-').slice(1);
    expect(spots).toHaveLength(4);
    for (const spot of spots) {
      expect(spot.slice(0, spot.indexOf('</button>'))).not.toContain('data-lite');
    }
    LIGHTER_SETTING.set('off');
    expect(screenWithFour()).not.toContain('data-lite');
  });

  it('the screen change is a fade of the black, with the iris’s sounds; the sign stays', () => {
    const steps = spotlightSteps({ cover: 1500, lighter: true });
    expect(steps.map((s) => s.kind)).toEqual(['fade', 'change', 'wait', 'fade']);
    expect(steps[0]).toMatchObject({ to: 1, sound: 'trans.irisIn' });
    expect(steps[3]).toMatchObject({ to: 0, sound: 'trans.irisOut' });
    expect(spotlightSteps({ cover: 1500, lighter: true, sign: true }).map((s) => s.kind)).toEqual(
      spotlightSteps({ cover: 1500, sign: true }).map((s) => s.kind),
    );
  });
});

describe('the moving colors move by transform (66, section 2)', () => {
  it('no @keyframes in the card’s CSS animates background-position', () => {
    const frames = [...css.matchAll(/@keyframes\s+([\w-]+)\s*\{((?:[^{}]*\{[^{}]*\})*[^{}]*)\}/g)];
    expect(frames.length).toBeGreaterThan(10);
    for (const [, name, body] of frames) {
      expect(body, name).not.toContain('background-position');
    }
  });

  it('the drift, the morale pill’s shift and glare, and the prismatic layers slide by transform', () => {
    const frame = (name: string) => {
      const at = css.indexOf(`@keyframes ${name} {`);
      return css.slice(at, css.indexOf('\n}\n', at));
    };
    for (const name of [
      'drift',
      'holoShift',
      'holoGlare',
      'prismPaper',
      'prismStripes',
      'prismPanel',
      'prismWindow',
      'prismTint',
      'prismGleam',
      'prismBand',
      'foilSheen',
    ]) {
      expect(frame(name), name).toContain('transform: translate');
    }
  });
});
