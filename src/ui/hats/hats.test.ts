/**
 * Hats (55-medium-fixes-caps-and-the-shop.md, sections 17 and 23): wearing
 * per hiker and slot saved per pass, variants can't, anchors from
 * portraits.json, a hat's box for a known anchor, every non-variant portrait
 * has anchors, and the shop's HATS category.
 */
import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { canWearHats, hatCosmetic, HATS, type HatId } from '../../content/hats';
import { ROSTER } from '../../content/roster';
import { hatsOn, ownsHat, putOn, takeOff, tryOn, wearing } from '../../store/hats';
import {
  emptyPassList,
  makePass,
  PASS_VERSION,
  PASSES_KEY,
  type TrailPass,
} from '../../store/passes';
import { createPassStore } from '../../store/passStore';
import { ownLook } from '../../store/shop';
import { memoryStorage } from '../../store/test/memoryStorage';
import { HikerCard } from '../hikers/HikerCard';
import { HikerLooksContext, looksOf } from '../hikers/hikerLooks';
import { HikerPortrait } from '../hikers/HikerPortrait';
import { HatsCategory } from '../shop/cosmetics/HatsCategory';
import { HATS_LINE, VARIANTS_NO_HATS } from '../shop/cosmetics/hatWords';
import { ShopContext } from '../shop/shopContext';
import {
  anchorsOf,
  PORTRAITS_JSON,
  portraitFileOf,
  portraitsJsonText,
  SEED_ANCHORS,
  type Anchor,
} from './hatAnchors';
import { hatBox, hatBoxes, inPixels, PICTURE_ASPECT, pointedTilt, sizedWidth } from './hatFit';
import { HatLayer } from './HatLayer';
import { shopApiFor } from '../shop/test/shopApi';

const NOW = '2026-12-08T15:00:00.000Z';
const hat = (id: HatId) => HATS.find((h) => h.id === id)!;

function newPass(over: Partial<TrailPass> = {}): TrailPass {
  const input = { name: 'Claude', color: 'blue', favorite: 'pearl' } as const;
  const made = makePass(emptyPassList(), input, { now: NOW, rand: () => 0.3 });
  if (!made.ok) throw new Error('no pass');
  return { ...made.pass, ...over };
}

/** A pass that owns these hats. */
const owning = (ids: HatId[], over: Partial<TrailPass> = {}) =>
  ids.reduce((p, id) => ownLook(p, hatCosmetic(id)), newPass(over));

const withLooks = (pass: TrailPass, el: ReactNode) =>
  renderToStaticMarkup(createElement(HikerLooksContext.Provider, { value: looksOf(pass) }, el));

/** The hats in rendered markup, in drawing order. */
const hatsIn = (html: string) => [...html.matchAll(/data-hat="(\w+)"/g)].map((m) => m[1]);

describe('55 §17.1: wearing hats, per hiker and slot, per pass', () => {
  it('one on the head and one on the face; a new head hat replaces the old', () => {
    let pass = owning(['pirateHat', 'sunglasses', 'crown']);
    let style = putOn(pass.style, pass, 'pearl', 'crown');
    style = putOn(style, pass, 'pearl', 'sunglasses');
    style = putOn(style, pass, 'finn', 'pirateHat');
    pass = { ...pass, style };
    expect(hatsOn(pass, 'pearl')).toEqual({ head: 'crown', face: 'sunglasses' });
    expect(hatsOn(pass, 'finn')).toEqual({ head: 'pirateHat' });
    expect(hatsOn(pass, 'mom')).toBeNull();

    pass = { ...pass, style: putOn(pass.style, pass, 'pearl', 'pirateHat') };
    expect(hatsOn(pass, 'pearl')).toEqual({ head: 'pirateHat', face: 'sunglasses' });
    expect(wearing(pass, 'pirateHat', ['mom', 'finn', 'pearl'])).toEqual(['finn', 'pearl']);

    pass = { ...pass, style: takeOff(pass.style, 'pearl', 'sunglasses') };
    expect(hatsOn(pass, 'pearl')).toEqual({ head: 'pirateHat' });
    pass = { ...pass, style: takeOff(pass.style, 'pearl', 'pirateHat') };
    expect(hatsOn(pass, 'pearl')).toBeNull();
    expect(pass.style.hats.pearl).toBeUndefined();
    // Taking off a hat that isn't on changes nothing.
    expect(takeOff(pass.style, 'finn', 'crown')).toBe(pass.style);
  });

  it('needs the hat owned, and only in its own place', () => {
    const pass = owning(['pirateHat']);
    expect(ownsHat(pass, 'pirateHat')).toBe(true);
    expect(ownsHat(pass, 'crown')).toBe(false);
    expect(putOn(pass.style, pass, 'pearl', 'crown')).toBe(pass.style);
    // A saved hat the pass doesn't own, or in the wrong place, isn't worn.
    const odd = {
      ...pass,
      style: { ...pass.style, hats: { pearl: { head: 'crown', face: 'pirateHat' } } },
    };
    expect(hatsOn(odd, 'pearl')).toBeNull();
  });

  it('trying on is free and changes nothing saved', () => {
    const pass = owning(['pirateHat']);
    const worn = hatsOn({ ...pass, style: putOn(pass.style, pass, 'pearl', 'pirateHat') }, 'pearl');
    expect(tryOn(worn, 'crown')).toEqual({ head: 'crown' });
    expect(tryOn(worn, 'sunglasses')).toEqual({ head: 'pirateHat', face: 'sunglasses' });
    expect(tryOn(null, 'crown')).toEqual({ head: 'crown' });
    expect(worn).toEqual({ head: 'pirateHat' });
  });

  it('through the store: saved on its pass, kept through a reload, not on another pass', () => {
    const a = owning(['pirateHat', 'sunglasses']);
    const b = { ...owning(['pirateHat']), id: 'p_otherpass0', no: 2, name: 'Other' };
    const storage = memoryStorage({
      [PASSES_KEY]: JSON.stringify({ passVersion: PASS_VERSION, passes: [a, b], last: a.id }),
    });
    const store = createPassStore({ storage, now: () => NOW, rand: () => 0.3 });
    store.pick(a.id);
    store.setStyle(a.id, (s) => putOn(s, a, 'pearl', 'pirateHat'));
    store.setStyle(a.id, (s) => putOn(s, a, 'pearl', 'sunglasses'));

    const again = createPassStore({ storage, now: () => NOW, rand: () => 0.3 });
    const passes = again.getSnapshot().list.passes;
    const pa = passes.find((p) => p.id === a.id)!;
    const pb = passes.find((p) => p.id === b.id)!;
    expect(pa.style.hats).toEqual({ pearl: { head: 'pirateHat', face: 'sunglasses' } });
    expect(hatsOn(pa, 'pearl')).toEqual({ head: 'pirateHat', face: 'sunglasses' });
    expect(hatsOn(pb, 'pearl')).toBeNull();
  });
});

describe('55 §17.1: variants don’t wear hats', () => {
  const variants = ROSTER.filter((h) => h.variantOf);

  it('no variant can wear one, and putting one on does nothing', () => {
    expect(variants.length).toBeGreaterThan(0);
    const pass = owning(['pirateHat', 'sunglasses', 'crown']);
    for (const v of variants) {
      expect(canWearHats(v.id)).toBe(false);
      expect(putOn(pass.style, pass, v.id, 'crown')).toBe(pass.style);
      const saved = { ...pass, style: { ...pass.style, hats: { [v.id]: { head: 'crown' } } } };
      expect(hatsOn(saved, v.id)).toBeNull();
    }
    expect(canWearHats('finn')).toBe(true);
    expect(canWearHats('nobody')).toBe(false);
  });

  it('a variant’s layer, portrait and card draw no hat, even when asked', () => {
    const v = variants.find((h) => h.portrait)!;
    expect(
      renderToStaticMarkup(createElement(HatLayer, { hikerId: v.id, worn: { head: 'crown' } })),
    ).toBe('');
    expect(
      renderToStaticMarkup(
        createElement(HikerPortrait, { hikerId: v.id, hats: { head: 'crown' } }),
      ),
    ).not.toContain('data-hat');
    expect(
      renderToStaticMarkup(
        createElement(HikerCard, { hikerId: v.id, side: 'front', hat: { head: 'crown' } }),
      ),
    ).not.toContain('data-hat');
  });
});

describe('55 §17.2: anchors, from portraits.json', () => {
  it('reads each portrait’s hat from portraits.json', () => {
    expect(SEED_ANCHORS.pearl).toEqual({
      head: [[0.493, 0.44, 0.33, 12]],
      eyes: [0.6, 0.616, 0.2, 15],
    });
    expect(SEED_ANCHORS['boss-and-gracie']!.head).toHaveLength(2);
    for (const [file, entry] of Object.entries(PORTRAITS_JSON)) {
      expect(SEED_ANCHORS[file.replace(/\.png$/, '')]).toEqual(entry.hat);
    }
    expect(portraitFileOf('pearl')).toBe('pearl');
    expect(anchorsOf('pearl')).toEqual(SEED_ANCHORS.pearl);
  });

  it('every non-variant portrait has anchors, and no variant’s does', () => {
    const own = ROSTER.filter((h) => h.portrait && !h.variantOf);
    expect(own.length).toBeGreaterThanOrEqual(32);
    for (const h of own) expect(SEED_ANCHORS[h.portrait!], h.id).toBeDefined();
    for (const h of ROSTER.filter((x) => x.portrait && x.variantOf)) {
      expect(SEED_ANCHORS[h.portrait!], h.id).toBeUndefined();
    }
  });

  it('COPY JSON gives back portraits.json with the anchors', () => {
    expect(JSON.parse(portraitsJsonText(SEED_ANCHORS))).toEqual(PORTRAITS_JSON);
    const moved = {
      ...SEED_ANCHORS,
      pearl: { head: [[0.51234, 0.4, 0.3, 7.04]] as Anchor[], eyes: SEED_ANCHORS.pearl!.eyes },
    };
    const out = JSON.parse(portraitsJsonText(moved)) as typeof PORTRAITS_JSON;
    expect(out['pearl.png']!.hat!.head).toEqual([[0.512, 0.4, 0.3, 7]]);
    expect(out['pearl.png']!.faceY).toBe(PORTRAITS_JSON['pearl.png']!.faceY);
  });
});

describe('55 §17.2: a hat’s box', () => {
  it('is right for a known anchor', () => {
    const anchor: Anchor = [0.5, 0.2, 0.3, 10];
    const fit = BALANCE.cosmetics.hats.fit.pirateHat;
    const box = hatBox(hat('pirateHat'), anchor);
    const width = 0.3 * fit.width;
    const height = width * (562 / 600) * PICTURE_ASPECT;
    expect(box.width).toBeCloseTo(width, 9);
    expect(box.height).toBeCloseTo(height, 9);
    expect(box.left).toBeCloseTo(0.5 - width / 2, 9);
    // The base sinks `sink` of the hat's height into the head, and turns round that point.
    expect(box.top).toBeCloseTo(0.2 - (1 - fit.sink) * height, 9);
    expect(box.origin).toBeCloseTo(1 - fit.sink, 9);
    expect(box.tilt).toBe(10);
    // In pixels, on a picture 750 wide: the anchor's point is at (375, 124).
    const px = inPixels(box, 0, 0, 750);
    expect(px.left + px.width / 2).toBeCloseTo(375, 6);
    expect(px.top + px.height * box.origin).toBeCloseTo(124, 6);
  });

  it('centers the sunglasses on the eyes', () => {
    const box = hatBox(hat('sunglasses'), [0.4, 0.5, 0.2, 0]);
    expect(box.left + box.width / 2).toBeCloseTo(0.4, 9);
    expect(box.top + box.height / 2).toBeCloseTo(0.5, 9);
    expect(box.width).toBeCloseTo(0.2 * BALANCE.cosmetics.hats.fit.sunglasses.width, 9);
  });

  it('draws the face hat first, then a head hat on every head', () => {
    const boss = SEED_ANCHORS['boss-and-gracie']!;
    const boxes = hatBoxes(boss, { head: 'crown', face: 'sunglasses' });
    expect(boxes.map((b) => b.id)).toEqual(['sunglasses', 'crown', 'crown']);
    const html = renderToStaticMarkup(
      createElement(HatLayer, {
        hikerId: 'pearl',
        worn: { head: 'pirateHat', face: 'sunglasses' },
      }),
    );
    expect(hatsIn(html)).toEqual(['sunglasses', 'pirateHat']);
    expect(renderToStaticMarkup(createElement(HatLayer, { hikerId: 'pearl', worn: null }))).toBe(
      '',
    );
  });

  it('the Hat Fitter’s corner sizes from the middle, and its dot tilts toward the pointer', () => {
    const crown = hat('crown');
    const fit = BALANCE.cosmetics.hats.fit.crown.width;
    // 120 px right of the anchor on a 600 px picture: the crown is 240 px wide.
    expect(sizedWidth(crown, [0.5, 0.3, 0.3, 0], 120, 40, 600)).toBeCloseTo(240 / 600 / fit, 9);
    // Tilted 90°, the hat's width runs down the picture.
    expect(sizedWidth(crown, [0.5, 0.3, 0.3, 90], 5, 120, 600)).toBeCloseTo(240 / 600 / fit, 9);
    expect(pointedTilt(0, -50)).toBeCloseTo(0, 9);
    expect(pointedTilt(50, -50)).toBeCloseTo(45, 9);
    expect(pointedTilt(-50, -50)).toBeCloseTo(-45, 9);
    expect(pointedTilt(0, 50)).toBeCloseTo(180, 9);
  });
});

describe('55 §17.2: where hats show', () => {
  const pass = (() => {
    const p = owning(['pirateHat', 'sunglasses']);
    return {
      ...p,
      style: putOn(putOn(p.style, p, 'pearl', 'pirateHat'), p, 'pearl', 'sunglasses'),
    };
  })();

  it('the card and the portraits that ask wear the pass’s hats', () => {
    const card = withLooks(pass, createElement(HikerCard, { hikerId: 'pearl', side: 'front' }));
    expect(hatsIn(card)).toEqual(['sunglasses', 'pirateHat']);
    const face = withLooks(pass, createElement(HikerPortrait, { hikerId: 'pearl', hats: true }));
    expect(hatsIn(face)).toEqual(['sunglasses', 'pirateHat']);
    // Not asked (the pack reveal), or none given: no hats.
    expect(withLooks(pass, createElement(HikerPortrait, { hikerId: 'pearl' }))).not.toContain(
      'data-hat',
    );
    expect(
      withLooks(pass, createElement(HikerCard, { hikerId: 'pearl', side: 'front', hat: null })),
    ).not.toContain('data-hat');
    // Someone not wearing any.
    expect(
      withLooks(pass, createElement(HikerPortrait, { hikerId: 'finn', hats: true })),
    ).not.toContain('data-hat');
  });
});

describe('55 §17.4: the HATS category', () => {
  const shop = (pass: TrailPass) =>
    renderToStaticMarkup(
      createElement(ShopContext.Provider, { value: shopApiFor(pass) }, createElement(HatsCategory)),
    );

  it('shows each hat’s place and price or OWNED, the picked hiker wearing it, and who wears it now', () => {
    const p = owning(['pirateHat'], {
      record: { ...newPass().record, unlocked: ['pearl', 'agilityFinn'] },
    });
    const pass = { ...p, style: putOn(p.style, p, 'pearl', 'pirateHat') };
    const html = shop(pass);
    expect(html).toContain('TRY IT ON · PIRATE HAT');
    expect(html).toContain('HEAD');
    expect(html).toContain('FACE');
    expect(html).toContain('OWNED');
    expect(html).toContain(String(BALANCE.cosmetics.hats.price.sunglasses.gold));
    expect(html).toContain(HATS_LINE.replace('’', '&#x27;').slice(0, 20));
    expect(html).toContain('PUT IT ON PEARL');
    expect(html).toContain('TAKE IT OFF');
    expect(html).toContain('WEARING NOW: PEARL');
    // Pearl is already wearing it: PUT IT ON is off, TAKE IT OFF is on.
    expect(html).toMatch(/disabled=""[^>]*data-hat-action="put"/);
    expect(html).not.toMatch(/disabled=""[^>]*data-hat-action="off"/);
    // A variant's face is grey and can't be picked.
    expect(html).toMatch(/data-variant="true"[^>]*data-try-hiker="agilityFinn"/);
    expect(html).toContain(VARIANTS_NO_HATS.replace('’', '&#x27;').slice(0, 8));
  });

  it('nobody wears a hat the pass doesn’t own, and PUT IT ON needs it owned', () => {
    const html = shop(newPass());
    expect(html).toContain('WEARING NOW: NOBODY');
    expect(html).toMatch(/disabled=""[^>]*data-hat-action="put"/);
  });
});
