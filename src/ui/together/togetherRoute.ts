/**
 * Where Play Together is (61-play-together-test.md, section 6.1; out of debug
 * with 87-online-co-op.md): the `#play-together` route. The menu's
 * Multiplayer opens it; closing it (BACK or Esc on the first screen) takes
 * the route off the address, and the menu is back. `#debug-together` still
 * opens it, for the testing links below.
 */
import { hashParams } from '../app/useHash';

export const TOGETHER_HASH = '#play-together';
const HASHES = [TOGETHER_HASH, '#debug-together'];

/** The address is Play Together, with or without `?…`. */
export const isTogetherHash = (hash: string): boolean =>
  HASHES.some((h) => hash === h || hash.startsWith(`${h}?`));

/** From the menu: opens it. */
export function openTogether(): void {
  window.location.hash = TOGETHER_HASH.slice(1);
}

/** BACK or Esc on the first screen: the route comes off the address, and the screen under it is back. */
export function closeTogether(): void {
  window.history.replaceState(
    window.history.state,
    '',
    window.location.pathname + window.location.search,
  );
  window.dispatchEvent(new HashChangeEvent('hashchange'));
}

/**
 * For testing and screenshots (§11), after `?`:
 * - `pretend=1` starts with the pretend player, straight to the lobby;
 * - `test=1` starts the test as soon as the lobby is up (with `pretend=1`);
 * - `numbers=1` opens the `N` box in the test;
 * - `quiet=N` has the pretend player stop answering N seconds into the test
 *   (Lost the connection 5 seconds after);
 * - `show=…` shows one screen as it looks, with made-up players and no link
 *   (canned.ts lists them), and `hover=host` or `hover=join` lights a half
 *   of the first one; `details=1` opens the Details panel on it, filled in.
 */
export interface TogetherParams {
  pretend: boolean;
  test: boolean;
  numbers: boolean;
  quiet: number | null;
  show: string | null;
  hover: 'host' | 'join' | null;
  details: boolean;
}

export function togetherParams(hash: string): TogetherParams {
  const p = hashParams(hash);
  const quiet = Number(p.get('quiet'));
  const hover = p.get('hover');
  return {
    pretend: p.get('pretend') === '1',
    test: p.get('test') === '1',
    numbers: p.get('numbers') === '1',
    quiet: p.has('quiet') && Number.isFinite(quiet) && quiet >= 0 ? quiet : null,
    show: p.get('show'),
    hover: hover === 'host' || hover === 'join' ? hover : null,
    details: p.get('details') === '1',
  };
}

/**
 * Where the other computer opens the game (§6.3): this page's address, or null on this computer's own dev server (the other computer
 * needs its Network address instead).
 */
export function openAddress(loc: {
  hostname: string;
  host: string;
  pathname: string;
}): string | null {
  if (['localhost', '127.0.0.1', '[::1]', '::1'].includes(loc.hostname)) return null;
  return `${loc.host}${loc.pathname}`;
}
