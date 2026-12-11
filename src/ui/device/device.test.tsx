/**
 * How are you playing?, the turn screen and the Safari tip
 * (60-phone-controls.md, sections 1, 3, 4 and 14).
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import appSource from '../../App.tsx?raw';
import indexHtml from '../../../index.html?raw';
import manifest from '../../../public/manifest.webmanifest?raw';
import playStage from '../minigames/PlayStage.tsx?raw';
import { frameSec } from '../minigames/gameClock';
import { setDevice } from '../app/device';
import { DevicePick } from './DevicePick';
import { HomeScreenTip } from './HomeScreenTip';
import { isIosSafari, showsHomeTip } from './homeTip';
import { isUpright, stopsForTurn } from './heldUpright';

// The settings read device stores; rendered here they use the same snapshot on the "server".
vi.mock('react', async (original) => {
  const react = await original<typeof import('react')>();
  return {
    ...react,
    useSyncExternalStore: <T,>(
      sub: (l: () => void) => () => void,
      get: () => T,
      server?: () => T,
    ) => react.useSyncExternalStore(sub, get, server ?? get),
  };
});

const pickHtml = () => renderToStaticMarkup(createElement(DevicePick, { onPicked: () => {} }));

describe('How are you playing? (section 1)', () => {
  it('says the game text’s words, with the two choices and their icons', () => {
    const html = pickHtml();
    for (const words of [
      'BEFORE WE START',
      'How are you playing?',
      'Computer',
      'MOUSE AND KEYBOARD',
      'Phone',
      'TOUCH, HELD SIDEWAYS',
      'YOU CAN SWITCH ANY TIME IN SETTINGS · CONTROLS',
    ]) {
      expect(html).toContain(words);
    }
    expect(html.match(/<svg/g)?.length).toBe(2);
  });

  it('lights neither the very first time, then the last pick with LAST TIME', () => {
    expect(pickHtml()).not.toContain('LAST TIME');
    expect(pickHtml()).not.toContain('data-last');
    setDevice('phone');
    const html = pickHtml();
    expect(html.match(/LAST TIME/g)?.length).toBe(1);
    // The tag sits on the Phone button.
    expect(html.indexOf('LAST TIME')).toBeGreaterThan(html.indexOf('MOUSE AND KEYBOARD'));
    setDevice('computer');
    const again = pickHtml();
    expect(again.indexOf('LAST TIME')).toBeLessThan(again.indexOf('MOUSE AND KEYBOARD'));
  });

  it('comes first every launch, before Who’s Hiking, unless the URL says the device', () => {
    expect(appSource).toMatch(/useState\(\(\) => deviceFromThisUrl\(\) !== null\)/);
    const pick = appSource.indexOf('if (!devicePicked) return <DevicePick');
    expect(pick).toBeGreaterThan(-1);
    expect(pick).toBeLessThan(appSource.indexOf('<WhosHiking'));
    // The tap wakes the sound (Safari needs a tap first).
    expect(DevicePick.toString()).toMatch(/audio\.unlock\(\)/);
  });
});

describe('held upright (section 3)', () => {
  it('is a screen taller than wide, and only stops the game in Phone mode', () => {
    expect(isUpright(393, 852)).toBe(true);
    expect(isUpright(852, 393)).toBe(false);
    expect(isUpright(500, 500)).toBe(false);
    expect(stopsForTurn(true, 393, 852)).toBe(true);
    expect(stopsForTurn(false, 393, 852)).toBe(false);
    expect(stopsForTurn(true, 852, 393)).toBe(false);
  });

  it('pauses a running minigame (game speed 0) and resumes it when the phone turns back', () => {
    expect(playStage).toMatch(/const upright = useHeldUpright\(\);/);
    expect(playStage).toMatch(
      /<GameSpeed\.Provider value=\{counting \|\| upright \? 0 : speedOf\(settings\)\}>/,
    );
    // At speed 0 no game time passes; turned back, it runs at its own speed again.
    expect(frameSec(1000, 0)).toBe(0);
    expect(frameSec(1000, 1)).toBe(1);
  });

  it('shows the turn screen only once the pick is made', () => {
    expect(appSource).toMatch(/\{picked && <TurnSideways \/>\}/);
  });
});

describe('iPhone and Safari (section 4)', () => {
  const IPHONE =
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
  const CHROME_IOS =
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0 Mobile/15E148 Safari/604.1';
  const MAC =
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15';

  it('the tip shows only in Safari on iOS, in Phone mode, not from the Home Screen, until turned off', () => {
    expect(isIosSafari(IPHONE, 'iPhone', 5)).toBe(true);
    expect(isIosSafari(CHROME_IOS, 'iPhone', 5)).toBe(false);
    expect(isIosSafari(MAC, 'MacIntel', 0)).toBe(false);
    // An iPad says it's a Mac, but has touch points.
    expect(isIosSafari(MAC, 'MacIntel', 5)).toBe(true);
    // Chrome on a Mac with touch (or touch emulation) is not an iPad.
    const MAC_CHROME =
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
    expect(isIosSafari(MAC_CHROME, 'MacIntel', 5)).toBe(false);
    const at = { phone: true, iosSafari: true, standalone: false, never: false };
    expect(showsHomeTip(at)).toBe(true);
    expect(showsHomeTip({ ...at, phone: false })).toBe(false);
    expect(showsHomeTip({ ...at, iosSafari: false })).toBe(false);
    expect(showsHomeTip({ ...at, standalone: true })).toBe(false);
    expect(showsHomeTip({ ...at, never: true })).toBe(false);
  });

  it('says the game text’s words, with GOT IT and DON’T SHOW AGAIN', () => {
    const html = renderToStaticMarkup(createElement(HomeScreenTip, { onClose: () => {} }));
    expect(html).toContain(
      '<b>Play full screen:</b> tap Share, then <b>Add to Home Screen</b>. Open the game from there.',
    );
    expect(html).toContain(
      'A Home Screen game keeps its own saves: use your save code to bring your pass over.',
    );
    expect(html).toContain('>GOT IT<');
    expect(html).toContain('>DON’T SHOW AGAIN<');
  });

  it('has a manifest and the Home Screen tags, under /HITWO/', () => {
    const m = JSON.parse(manifest) as Record<string, unknown>;
    expect(m.name).toBe('Hike in the Woods');
    expect(m.display).toBe('standalone');
    expect(m.orientation).toBe('landscape');
    expect(m.background_color).toBe('#1D2220');
    expect(m.start_url).toBe('/HITWO/');
    expect((m.icons as { src: string }[]).map((i) => i.src)).toEqual([
      '/HITWO/icon-192.png',
      '/HITWO/icon-512.png',
    ]);
    // Vite puts /HITWO/ in front of these when it builds.
    expect(indexHtml).toContain('<link rel="manifest" href="/manifest.webmanifest" />');
    expect(indexHtml).toContain('<link rel="apple-touch-icon" href="/apple-touch-icon.png" />');
    expect(indexHtml).toContain('<meta name="apple-mobile-web-app-capable" content="yes" />');
    expect(indexHtml).toContain(
      '<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />',
    );
    expect(indexHtml).toContain('viewport-fit=cover');
  });
});
