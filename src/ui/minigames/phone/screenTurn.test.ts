/**
 * Played sideways anyway (63-phone-patch.md, section 16): the page turns in a
 * layout effect, before a phone layer that mounts with it has subscribed. The
 * layer must still get the turned size at once, not the upright one until the
 * next resize (found in the checking pass: Dodge opened turned drew its scene
 * for an upright screen, its stick off the edge).
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NOT_TURNED, setScreenTurn } from '../../app/fromScreen';
import { watchPhoneScreen } from './screen';

describe('63 §16: a phone layer that mounts with the turn', () => {
  afterEach(() => {
    setScreenTurn(NOT_TURNED);
    vi.unstubAllGlobals();
  });

  it('is told the turned size at once, though the page turned before it subscribed', () => {
    vi.stubGlobal('window', {
      innerWidth: 393,
      innerHeight: 852,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    });
    // The layout effect turns the page first…
    setScreenTurn({ turn: 90, width: 393, height: 852 });
    // …then the layer subscribes.
    const seen: Array<{ width: number; height: number }> = [];
    const stop = watchPhoneScreen((s) => seen.push({ width: s.width, height: s.height }));
    expect(seen).toEqual([{ width: 852, height: 393 }]);
    // And it still hears later turns.
    setScreenTurn(NOT_TURNED);
    expect(seen.at(-1)).toEqual({ width: 393, height: 852 });
    stop();
    setScreenTurn({ turn: -90, width: 393, height: 852 });
    expect(seen).toHaveLength(2);
  });
});
