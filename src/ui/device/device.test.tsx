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
import { BALANCE } from '../../config/balance';
import pickCss from './DevicePick.module.css?raw';
import { DevicePick } from './DevicePick';
import { PICK_CHOICES, PICK_FOOT, pickKey } from './pickHalves';
import { paintLaptop, paintPhone } from './deviceIcons';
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

/** Each half's button, in order. */
const halvesOf = (html: string) =>
  [...html.matchAll(/<button[^>]*>.*?<\/button>/g)].map((m) => m[0]);

describe('How are you playing? (60 section 1, in 62 section 3’s split look)', () => {
  it('says the game text’s words: two halves, OR between, the bottom line; no plate', () => {
    const html = pickHtml();
    for (const words of [
      '>COMPUTER<',
      '>MOUSE AND KEYBOARD<',
      '>PHONE<',
      '>TOUCH, HELD SIDEWAYS<',
      '>OR<',
      '>CLICK OR TAP A SIDE · YOU CAN SWITCH ANY TIME IN SETTINGS<',
    ]) {
      expect(html).toContain(words);
    }
    expect(PICK_FOOT).toBe('CLICK OR TAP A SIDE · YOU CAN SWITCH ANY TIME IN SETTINGS');
    // The plate is gone.
    expect(html).not.toContain('BEFORE WE START');
    expect(html).not.toContain('How are you playing?');
  });

  it('each half is a button for screen readers, with its pixel icon, name and line', () => {
    const [computer, phone] = halvesOf(pickHtml());
    expect(halvesOf(pickHtml())).toHaveLength(2);
    expect(computer).toContain('aria-label="Computer: mouse and keyboard"');
    expect(phone).toContain('aria-label="Phone: touch, held sideways"');
    expect(computer).toMatch(/COMPUTER.*MOUSE AND KEYBOARD/);
    expect(phone).toMatch(/PHONE.*TOUCH, HELD SIDEWAYS/);
    // The pixel laptop and phone: crisp squares, hidden from screen readers.
    for (const half of [computer!, phone!]) {
      expect(half.match(/<svg/g)).toHaveLength(1);
      expect(half).toContain('shape-rendering="crispEdges"');
      expect(half).toContain('aria-hidden="true"');
    }
    expect(PICK_CHOICES.map((c) => c.pixels)).toEqual([paintLaptop(), paintPhone()]);
  });

  it('lights neither the very first time, then the last pick with LAST TIME', () => {
    // Both pills are kept in place, hidden, so the names line up.
    const first = pickHtml();
    expect(first).not.toContain('data-last');
    expect(first.match(/>LAST TIME</g)).toHaveLength(2);
    expect(first.match(/data-hidden="true"/g)).toHaveLength(2);
    setDevice('phone');
    const [computer, phone] = halvesOf(pickHtml());
    expect(phone).toContain('data-last="true"');
    expect(phone).toMatch(/<i [^>]*>LAST TIME<\/i>/);
    expect(phone).not.toContain('data-hidden');
    expect(computer).not.toContain('data-last');
    expect(computer).toMatch(/<i [^>]*data-hidden="true"[^>]*>LAST TIME<\/i>/);
    setDevice('computer');
    const [c2, p2] = halvesOf(pickHtml());
    expect(c2).toContain('data-last="true"');
    expect(c2).not.toContain('data-hidden');
    expect(p2).toContain('data-hidden="true"');
  });

  it('the arrows light a half; Enter or Space picks the last pick unless a half has the focus', () => {
    expect(pickKey('ArrowLeft', null, false)).toEqual({ light: 'computer' });
    expect(pickKey('ArrowUp', 'phone', true)).toEqual({ light: 'computer' });
    expect(pickKey('ArrowRight', null, false)).toEqual({ light: 'phone' });
    expect(pickKey('ArrowDown', 'computer', false)).toEqual({ light: 'phone' });
    expect(pickKey('Enter', 'phone', false)).toEqual({ pick: 'phone' });
    expect(pickKey(' ', 'computer', false)).toEqual({ pick: 'computer' });
    // The very first time there's no last pick; a focused half takes its own key.
    expect(pickKey('Enter', null, false)).toBeNull();
    expect(pickKey('Enter', 'phone', true)).toBeNull();
    expect(pickKey('a', 'phone', false)).toBeNull();
  });

  it('the line runs from [16%] to [84%], and the other half dims to [50%] (balance)', () => {
    const html = pickHtml();
    expect(BALANCE.phone.pick).toMatchObject({ lineFrom: 0.16, lineTo: 0.84, dim: 0.5 });
    expect(html).toContain('--line-start:16%');
    expect(html).toContain('--line-end:16%');
    expect(html).toContain('--dim:0.5');
    expect(pickCss).toMatch(
      /\.halves\[data-lit\] \.half:not\(\[data-lit\]\) \{\s*opacity: var\(--dim\)/,
    );
    expect(pickCss).toMatch(/top: var\(--line-start\);\s*bottom: var\(--line-end\)/);
  });

  it('held upright, the halves stack with the line across', () => {
    expect(pickCss).toMatch(/\.screen\[data-upright\] \.halves \{\s*flex-direction: column/);
    expect(pickCss).toMatch(
      /\.screen\[data-upright\] \.line \{\s*left: var\(--line-start\);\s*right: var\(--line-end\)/,
    );
    expect(DevicePick.toString()).toMatch(/data-upright/);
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
      /<GameSpeed\.Provider value=\{counting \|\| upright \|\| still \? 0 : speedOf\(settings\)\}>/,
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
