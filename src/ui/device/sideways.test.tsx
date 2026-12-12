/**
 * Full screen and sideways (63-phone-patch.md, sections 15, 16 and 19):
 * Android's full screen and landscape lock on the Phone tap, PLAY SIDEWAYS
 * ANYWAY on the turn screen, its settings, following the phone, the turned
 * page's stylesheet, and Settings → Controls' rows.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import appSource from '../../App.tsx?raw';
import globalCss from '../../styles/global.css?raw';
import { BALANCE } from '../../config/balance';
import {
  fullScreenSideways,
  SIDEWAYS_SETTING,
  SIDEWAYS_TURN_SETTING,
  type FullScreenPage,
} from '../app/device';
import { pointFrom, pointTo, viewOf, type ScreenTurn } from '../app/fromScreen';
import { sideOf } from '../minigames/floorIsLava/phoneFloorIsLava';
import { heldTopLeft } from '../minigames/packItUp/held';
import { unitPxOf } from '../minigames/phone/pieces';
import { ControlsSettings } from '../panels/ControlsSettings';
import { stopsForTurn } from './heldUpright';
import {
  askMotion,
  followingMotion,
  motionNow,
  playSideways,
  playsSideways,
  readGamma,
  shownWay,
  turnOf,
  turnOtherWay,
  wayFromGamma,
} from './sideways';
import { TurnSideways } from './TurnSideways';

// The settings read device stores; rendered here they use the same snapshot on the "server".
vi.mock('react', async (original) => {
  const react = await original<typeof import('react')>();
  return {
    ...react,
    useSyncExternalStore: <T,>(sub: (l: () => void) => () => void, get: () => T) =>
      react.useSyncExternalStore(sub, get, get),
  };
});

// The turn screen as the phone held upright sees it.
vi.mock('./heldUpright', async (original) => ({
  ...(await original<typeof import('./heldUpright')>()),
  useHeldUpright: () => true,
}));

/** React's escapes, read back. */
const text = (html: string) => html.replace(/&#x27;/g, "'").replace(/&amp;/g, '&');

const flush = () => new Promise((done) => setTimeout(done, 0));

describe('Android: full screen and sideways on the Phone tap (section 15)', () => {
  const ANDROID =
    'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36';
  const IPHONE =
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
  const page = (over: Partial<FullScreenPage> = {}) => {
    const calls: string[] = [];
    const p: FullScreenPage = {
      userAgent: ANDROID,
      maxTouchPoints: 5,
      requestFullscreen: () => {
        calls.push('fullscreen');
        return Promise.resolve();
      },
      lockLandscape: () => {
        calls.push('lock');
        return Promise.resolve();
      },
      ...over,
    };
    return { p, calls };
  };

  it('asks for full screen, then locks the screen sideways', async () => {
    const { p, calls } = page();
    await fullScreenSideways(p);
    expect(calls).toEqual(['fullscreen', 'lock']);
  });

  it('asks for full screen inside the tap (before anything waits)', () => {
    const { p, calls } = page();
    void fullScreenSideways(p);
    expect(calls).toEqual(['fullscreen']);
  });

  it('fails silently: a refusal or a throw, at either step', async () => {
    const refused = page({
      requestFullscreen: () => Promise.reject(new Error('no')),
      lockLandscape: () => {
        throw new Error('no');
      },
    });
    await expect(fullScreenSideways(refused.p)).resolves.toBeUndefined();
    const thrown = page({
      requestFullscreen: () => {
        throw new Error('no');
      },
    });
    await expect(fullScreenSideways(thrown.p)).resolves.toBeUndefined();
    // Still tries the lock (an installed app may lock without full screen).
    expect(thrown.calls).toEqual(['lock']);
    const missing = page({ requestFullscreen: undefined, lockLandscape: undefined });
    await expect(fullScreenSideways(missing.p)).resolves.toBeUndefined();
  });

  it('does nothing on an iPhone, nor on a screen without touch', async () => {
    const iphone = page({ userAgent: IPHONE });
    await fullScreenSideways(iphone.p);
    expect(iphone.calls).toEqual([]);
    const computer = page({ maxTouchPoints: 0 });
    await fullScreenSideways(computer.p);
    expect(computer.calls).toEqual([]);
    // Outside a browser (these tests), nothing.
    await expect(fullScreenSideways()).resolves.toBeUndefined();
  });
});

describe('PLAY SIDEWAYS ANYWAY: the turn screen (section 16)', () => {
  const html = () => text(renderToStaticMarkup(createElement(TurnSideways)));

  it('has the button and its small line under the words', () => {
    const h = html();
    expect(h).toMatch(/<button[^>]*>PLAY SIDEWAYS ANYWAY<\/button>/);
    expect(h).toContain("For when the screen won't turn (rotation lock).");
    // Under the turn screen's own words.
    expect(h.indexOf('HIKE IN THE WOODS PLAYS HELD SIDEWAYS')).toBeLessThan(
      h.indexOf('PLAY SIDEWAYS ANYWAY'),
    );
  });

  it('its tap turns sideways on, and asks for motion inside the tap', async () => {
    SIDEWAYS_SETTING.set('unset');
    SIDEWAYS_TURN_SETTING.set('left');
    let asked = 0;
    playSideways(() => {
      asked += 1;
      return Promise.resolve(true);
    });
    expect(asked).toBe(1);
    expect(SIDEWAYS_SETTING.get()).toBe('on');
    await flush();
    // Allowed: it follows the phone.
    expect(SIDEWAYS_TURN_SETTING.get()).toBe('follow');
  });

  it('not allowed, or no sensor: as if the phone’s top is to the left', async () => {
    SIDEWAYS_TURN_SETTING.set('follow');
    playSideways(() => Promise.resolve(false));
    await flush();
    expect(SIDEWAYS_SETTING.get()).toBe('on');
    expect(SIDEWAYS_TURN_SETTING.get()).toBe('left');
    expect(shownWay('left', motionNow())).toBe('left');
    expect(turnOf('left')).toBe(90);
    expect(turnOf('right')).toBe(-90);
  });

  it('asks an iPhone (granted or not, never throwing), and a browser that doesn’t ask is allowed', async () => {
    await expect(askMotion(() => Promise.resolve('granted'))).resolves.toBe(true);
    await expect(askMotion(() => Promise.resolve('denied'))).resolves.toBe(false);
    await expect(askMotion(() => Promise.reject(new Error('no gesture')))).resolves.toBe(false);
    await expect(
      askMotion(() => {
        throw new Error('no');
      }),
    ).resolves.toBe(false);
    // No asking and no sensor API at all (these tests): not allowed.
    await expect(askMotion(null)).resolves.toBe(false);
  });
});

describe('following the phone (section 16)', () => {
  const D = BALANCE.phone.sideways.gammaDeg;

  it('reads which way the phone is held from gamma, and turns over when it does', () => {
    // Held up straight, its top to the left: gamma −90.
    expect(wayFromGamma(-90, 'right')).toBe('left');
    expect(wayFromGamma(-D, 'right')).toBe('left');
    expect(wayFromGamma(89, 'left')).toBe('right');
    expect(wayFromGamma(D, 'left')).toBe('right');
    // Flat on a table (or upright), it keeps the way it was.
    expect(wayFromGamma(0, 'left')).toBe('left');
    expect(wayFromGamma(D - 1, 'left')).toBe('left');
    expect(wayFromGamma(-(D - 1), 'right')).toBe('right');
    expect(wayFromGamma(null, 'right')).toBe('right');
    expect(wayFromGamma(Number.NaN, 'left')).toBe('left');
  });

  it('a reading starts the following, and its way turns the game', () => {
    expect(motionNow()).toEqual({ reading: false, way: 'left' });
    readGamma(null);
    expect(motionNow().reading).toBe(false);
    readGamma(70);
    expect(motionNow()).toEqual({ reading: true, way: 'right' });
    expect(shownWay('follow', motionNow())).toBe('right');
    expect(followingMotion('follow', motionNow())).toBe(true);
    // A way picked in Settings doesn't follow the phone.
    expect(shownWay('left', motionNow())).toBe('left');
    expect(followingMotion('left', motionNow())).toBe(false);
    readGamma(-80);
    expect(shownWay('follow', motionNow())).toBe('left');
  });

  it('plays turned only once picked, in Phone mode, held upright, with it on', () => {
    expect(playsSideways(true, true, true, 'on')).toBe(true);
    expect(playsSideways(false, true, true, 'on')).toBe(false);
    expect(playsSideways(true, false, true, 'on')).toBe(false);
    expect(playsSideways(true, true, false, 'on')).toBe(false);
    expect(playsSideways(true, true, true, 'off')).toBe(false);
    expect(playsSideways(true, true, true, 'unset')).toBe(false);
    // Playing sideways, nothing stops for the turn screen.
    expect(stopsForTurn(true, 393, 852, true)).toBe(false);
    expect(stopsForTurn(true, 393, 852, false)).toBe(true);
  });
});

describe('the settings (sections 16 and 18)', () => {
  it('are this browser’s: hitwo.sideways and its turn', () => {
    expect(SIDEWAYS_SETTING.key).toBe('hitwo.sideways');
    expect(SIDEWAYS_TURN_SETTING.key).toBe('hitwo.sidewaysTurn');
    const store = new Map<string, string>();
    const storage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    };
    // Never used yet: no row in Settings.
    expect(SIDEWAYS_SETTING.read(storage)).toBe('unset');
    expect(SIDEWAYS_TURN_SETTING.read(storage)).toBe('left');
    SIDEWAYS_SETTING.write(storage, 'on');
    SIDEWAYS_TURN_SETTING.write(storage, 'right');
    expect(store.get('hitwo.sideways')).toBe('on');
    expect(SIDEWAYS_SETTING.read(storage)).toBe('on');
    expect(SIDEWAYS_TURN_SETTING.read(storage)).toBe('right');
    store.set('hitwo.sideways', 'sideways?');
    expect(SIDEWAYS_SETTING.read(storage)).toBe('unset');
  });

  it('Turn it the other way flips a picked way', () => {
    SIDEWAYS_TURN_SETTING.set('left');
    turnOtherWay();
    expect(SIDEWAYS_TURN_SETTING.get()).toBe('right');
    turnOtherWay();
    expect(SIDEWAYS_TURN_SETTING.get()).toBe('left');
  });

  it('Settings → Controls: the row once it’s been used, and Turn it the other way while motion isn’t read', () => {
    const html = () => text(renderToStaticMarkup(createElement(ControlsSettings)));
    SIDEWAYS_SETTING.set('unset');
    expect(html()).not.toContain('Play sideways when the screen');
    expect(html()).not.toContain('Turn it the other way');
    SIDEWAYS_SETTING.set('on');
    SIDEWAYS_TURN_SETTING.set('left');
    const on = html();
    expect(on).toContain("Play sideways when the screen won't turn");
    expect(on).toMatch(/aria-label="Play sideways when the screen won't turn"/);
    expect(on).toMatch(/aria-checked="true"[^>]*>ON</);
    expect(on).toMatch(/aria-checked="false"[^>]*>OFF</);
    expect(on).toContain('>Turn it the other way</button>');
    // Following the phone's readings: not needed.
    readGamma(-80);
    SIDEWAYS_TURN_SETTING.set('follow');
    expect(html()).not.toContain('Turn it the other way');
    // OFF: the row stays, the button goes.
    SIDEWAYS_TURN_SETTING.set('left');
    SIDEWAYS_SETTING.set('off');
    const off = html();
    expect(off).toMatch(/aria-checked="true"[^>]*>OFF</);
    expect(off).not.toContain('Turn it the other way');
  });
});

describe('the turned page (section 16)', () => {
  it('the App turns the page once the pick is made', () => {
    expect(appSource).toMatch(/useSidewaysPage\(picked\);/);
  });

  it('draws the body in a box the window’s height wide and its width tall, turned and placed', () => {
    const css = globalCss.replace(/\s+/g, ' ');
    expect(css).toMatch(
      /html\[data-turn\] body \{ position: fixed; left: 0; top: 0; width: var\(--turn-w\); height: var\(--turn-h\); transform-origin: 0 0; \}/,
    );
    expect(css).toContain(
      "html[data-turn='90'] body { transform: translate(var(--turn-h), 0) rotate(90deg); }",
    );
    expect(css).toContain(
      "html[data-turn='-90'] body { transform: translate(0, var(--turn-w)) rotate(-90deg); }",
    );
    expect(css).toContain('html[data-turn] #root { height: 100%; }');
  });

  it('turned, the screen’s halves and “above the finger” are the player’s (64, sections 9 and 11)', () => {
    // An iPhone 15 held upright (393 × 852), played sideways either way.
    for (const turn of [90, -90] as const) {
      const T: ScreenTurn = { turn, width: 393, height: 852 };
      const view = viewOf(T, 393, 852);
      expect(view).toEqual({ width: 852, height: 393 });
      // The phone layer lays the game out on the turned box, as on a phone held sideways.
      const safe = { top: 0, left: 59, right: 59, bottom: 21 };
      expect(unitPxOf({ ...view, safe })).toBe(unitPxOf({ width: 852, height: 393, safe }));
      // The player's right: the app's right edge, wherever it is on the glass.
      const right = pointTo(T, 800, 200);
      const left = pointTo(T, 50, 200);
      const sceneX = (p: { x: number; y: number }) => (pointFrom(T, p.x, p.y).x / 852) * 320;
      expect(sideOf(sceneX(right))).toBe(1);
      expect(sideOf(sceneX(left))).toBe(-1);
      // A held piece is drawn above the finger: toward the app's top edge on the glass.
      const finger = { x: 400, y: 200 };
      const top = heldTopLeft([{ col: 0, row: 0 }], 0, 0, finger, 10, 19);
      const drawn = pointTo(T, top.x + 5, top.y + 5);
      const under = pointTo(T, finger.x, finger.y);
      const appTop = pointTo(T, finger.x, 0);
      const toward = (a: { x: number; y: number }, b: { x: number; y: number }) =>
        Math.hypot(a.x - b.x, a.y - b.y);
      expect(toward(drawn, appTop)).toBeCloseTo(toward(under, appTop) - 19);
    }
  });

  it('turns the safe areas with it: the phone’s top is the app’s left (clockwise) or right', () => {
    const css = globalCss.replace(/\s+/g, ' ');
    expect(css).toContain(
      "html[data-turn='90'] { --safe-top: env(safe-area-inset-right); --safe-right: env(safe-area-inset-bottom); --safe-bottom: env(safe-area-inset-left); --safe-left: env(safe-area-inset-top); }",
    );
    expect(css).toContain(
      "html[data-turn='-90'] { --safe-top: env(safe-area-inset-left); --safe-right: env(safe-area-inset-top); --safe-bottom: env(safe-area-inset-right); --safe-left: env(safe-area-inset-bottom); }",
    );
  });
});
