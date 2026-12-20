/**
 * The other blank moments in a hike, fixed the same way (63-phone-patch.md,
 * section 8): the station's pictures load ahead, the tutorial's trail opens
 * on the loading screen, and the slots' maps, the hiker cards' art and the
 * posters fade in when they arrive instead of popping. There's no DOM here,
 * so the lists, the refs (on stand-in elements), the markup and the sources
 * are checked.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ASSETS } from '../../config/assets';
import { STATION_THEME_BY_ID } from '../../content/stations';
import { fixtureGame, run } from '../../engine/test/fixtures';
import { opensOnLoading } from '../../tutorial/setups';
import { HikerCard } from '../hikers/HikerCard';
import { Poster } from '../reveal/Poster';
import { shelfGoods } from '../station/shelf';
import { FOREST, stationArt, stationRoomArt } from '../station/stationArt';
import { isLoaded, whenLoaded } from './decode';
import { ART_FADE, ART_WAIT, bgFadeRef, imgFadeRef } from './fade';
import css from './FadeIn.module.css?raw';
import { loadingShown } from './loadingShown';
import gameScreen from '../game/GameScreen.tsx?raw';
import loadingScreen from './LoadingScreen.tsx?raw';
import preload from './preload.ts?raw';
import stationRoom from '../station/StationRoom.tsx?raw';
import counter from '../station/Counter.tsx?raw';
import shelfCss from '../station/Shelf.module.css?raw';
import tutorialApp from '../tutorial/TutorialApp.tsx?raw';
import slotsWindow from '../menu/SlotsWindow.tsx?raw';
import hikerCard from '../hikers/HikerCard.tsx?raw';
import artTab from '../gallery/ArtTab.tsx?raw';

/** A stand-in element: its attributes and its listeners. */
function stub(complete = false) {
  const attrs = new Set<string>();
  const on = new Map<string, () => void>();
  return {
    complete,
    attrs,
    fire: (type: string) => on.get(type)?.(),
    setAttribute: (name: string) => attrs.add(name),
    removeAttribute: (name: string) => attrs.delete(name),
    addEventListener: (type: string, f: () => void) => on.set(type, f),
  };
}
type Img = HTMLImageElement & ReturnType<typeof stub>;

/** An `Image` that loads when its src is set, a tick later. */
class FakeImage {
  static made = 0;
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  set src(_: string) {
    FakeImage.made += 1;
    setTimeout(() => this.onload?.(), 0);
  }
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('1. the station’s pictures load ahead', () => {
  const visit = run(fixtureGame({ seed: 5 }), {
    type: 'debug',
    op: { kind: 'openStation', themeId: 'finn' },
  }).station!;

  it('the room: the forest, the fireplace, the mantel and the special’s card', () => {
    // The computer's four layers, or the phone's (and Lighter's) one band (74, section 5.1).
    const room = stationRoomArt(false);
    for (const src of FOREST.layers) expect(room).toContain(src);
    expect(room).not.toContain(FOREST.phoneBand);
    expect(stationRoomArt(true)).toContain(FOREST.phoneBand);
    expect(stationRoomArt(true).some((s) => FOREST.layers.includes(s))).toBe(false);
    expect(room).toContain(ASSETS.itemCards.front);
    expect(room).toContain(ASSETS.resources.fish);
    expect(room.some((s) => s.includes('fireplace-stones'))).toBe(true);
  });

  it('this station: the room, its ranger (and the Businessman’s arm), and its shelf', () => {
    const finn = stationArt(STATION_THEME_BY_ID.finn, visit);
    expect(finn).toEqual(expect.arrayContaining(stationRoomArt()));
    expect(finn).toContain(ASSETS.shopkeeper(STATION_THEME_BY_ID.finn.shopkeeper.portrait));
    const goods = shelfGoods(visit).flatMap((g) => g.art ?? []);
    expect(goods.length).toBeGreaterThan(0);
    expect(finn).toEqual(expect.arrayContaining(goods));
    expect(new Set(finn).size).toBe(finn.length);
    const boss = STATION_THEME_BY_ID.businessman;
    expect(stationArt(boss)).toContain(ASSETS.shopkeeper(boss.shopkeeper.arm!));
  });

  it('the room loads after a biome’s own loading; the ranger as the check-in closes', () => {
    // After the biome's bar is full, and not waited for.
    expect(preload).toMatch(
      /onProgress\(1\);\s*\/\/[^\n]*\n[^]*?void loadImages\(stationRoomArt\(\)\);/,
    );
    // Before the spotlight starts, so it has the close, the sign and its hold.
    expect(gameScreen).toMatch(
      /change === 'station'[^]*?void loadImages\(stationArt\(theme, state\.station\)\);\s*spotlight\(/,
    );
  });

  it('one still loading when the wipe opens fades in', () => {
    // The forest's band and its layers, the stones, the mantel, the ranger, the arm.
    expect(stationRoom.match(/ref=\{imgFadeRef\}/g)?.length).toBe(6);
    expect(counter.match(/ref=\{imgFadeRef\}/g)?.length).toBe(3);
    // The shelf's own transition keeps the fade.
    expect(shelfCss).toMatch(/opacity var\(--fade-sec, 0\.2s\) ease-out;/);
  });
});

describe('2. the tutorial’s trail opens on the loading screen', () => {
  it('come to from another screen (or started there), not between subsections', () => {
    expect(opensOnLoading(null, 'game')).toBe(true);
    expect(opensOnLoading('pack', 'game')).toBe(true);
    expect(opensOnLoading('menu', 'game')).toBe(true);
    expect(opensOnLoading('game', 'game')).toBe(false);
    expect(opensOnLoading('game', 'menu')).toBe(false);
    expect(opensOnLoading(null, 'select')).toBe(false);
  });

  it('the game screen gets `entering`, and Ranger Finn waits behind the loading screen', () => {
    expect(tutorialApp).toMatch(/<GameScreen[^>]*entering=\{entering\}/);
    expect(tutorialApp).toMatch(/\{!loading && \(\s*<TutorialOverlay/);
    expect(loadingScreen).toMatch(/useLayoutEffect\(\(\) => loadingShown\.enter\(\), \[\]\)/);
  });

  it('the loading screen says it’s up while mounted, once', () => {
    expect(loadingShown.get()).toBe(false);
    const leave = loadingShown.enter();
    const leave2 = loadingShown.enter();
    expect(loadingShown.get()).toBe(true);
    leave();
    leave();
    expect(loadingShown.get()).toBe(true);
    leave2();
    expect(loadingShown.get()).toBe(false);
  });
});

describe('3. the slots’ maps', () => {
  it('load as the window opens; one that wasn’t in fades in', () => {
    expect(slotsWindow).toMatch(/loadPicture\(art\)\.then/);
    expect(slotsWindow).toMatch(/\{artIn && \(/);
    expect(slotsWindow).toMatch(/late \? `\$\{styles\.art\} \$\{FADE_IN\}`/);
  });
});

describe('4 and 5. art that fades in when it arrives', () => {
  it('one opacity transition, never an animation (the out-of-view pause can’t hold it)', () => {
    const art = css.slice(css.indexOf('.art {'), css.indexOf('}', css.indexOf('.art {')));
    expect(art).toMatch(/transition: opacity var\(--fade-sec, 0\.2s\) ease-out;/);
    expect(art).not.toMatch(/animation/);
    expect(css).toMatch(/\.art\[data-art-wait\] \{\s*opacity: 0 !important;/);
  });

  it('an <img> in already shows at once; one loading waits, then shows on load or error', () => {
    const ready = stub(true);
    imgFadeRef(ready as unknown as Img);
    expect(ready.attrs.has(ART_WAIT)).toBe(false);
    for (const end of ['load', 'error']) {
      const img = stub(false);
      imgFadeRef(img as unknown as Img);
      expect(img.attrs.has(ART_WAIT)).toBe(true);
      img.fire(end);
      expect(img.attrs.has(ART_WAIT)).toBe(false);
    }
    imgFadeRef(null);
  });

  it('a background waits for its file, one request per picture, one ref per picture', async () => {
    vi.stubGlobal('Image', FakeImage);
    const src = '/test/bg-fade.webp';
    expect(bgFadeRef(src)).toBe(bgFadeRef(src));
    const a = stub();
    const b = stub();
    bgFadeRef(src)(a as unknown as HTMLElement);
    bgFadeRef(src)(b as unknown as HTMLElement);
    expect(a.attrs.has(ART_WAIT)).toBe(true);
    expect(isLoaded(src)).toBe(false);
    await whenLoaded(src);
    await Promise.resolve();
    expect(FakeImage.made).toBe(1);
    expect(a.attrs.has(ART_WAIT)).toBe(false);
    expect(b.attrs.has(ART_WAIT)).toBe(false);
    // In now: a card drawn later shows it at once.
    const c = stub();
    bgFadeRef(src)(c as unknown as HTMLElement);
    expect(c.attrs.has(ART_WAIT)).toBe(false);
  });

  it('a hiker card’s watercolor, background and portrait', () => {
    const html = renderToStaticMarkup(createElement(HikerCard, { hikerId: 'finn' }));
    expect(html.split(ART_FADE).length - 1).toBe(3);
    expect(hikerCard.match(/ref=\{bgFadeRef\(data\.cardArt\.src\)\}/g)?.length).toBe(2);
    expect(hikerCard.match(/ref=\{imgFadeRef\}/g)?.length).toBe(2);
  });

  it('a poster, on the Gallery’s tiles and its Art wall', () => {
    const html = renderToStaticMarkup(
      createElement(Poster, {
        src: '/p.webp',
        id: 'x',
        name: 'X',
        kind: 'challenge',
        tier: 1,
      }),
    );
    expect(html).toContain(ART_FADE);
    // The tile draws the 400 × 600 thumb (71-phone-select-and-audit.md, section 2).
    expect(artTab).toMatch(/ref=\{imgFadeRef\}\s*className=\{ART_FADE\}\s*src=\{p\.thumb\}/);
  });
});
