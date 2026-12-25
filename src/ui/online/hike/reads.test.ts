/** The party windows a device has read (87-online-co-op.md, section 4.7). */
import { describe, expect, it } from 'vitest';
import { viewFor } from '../../../engine/online';
import { end, game, play } from '../../../engine/online/testing';
import type { GameState } from '../../../engine';
import { nextRead, strayWindow } from './reads';

/** The night's recap is open for both players. */
function atRecap(): GameState {
  let s = game();
  for (let i = 0; i < 8 && s.coop!.camp !== 'open'; i += 1) s = play(s, end(0), end(1));
  expect(s.coop!.camp).toBe('open');
  return s;
}
const recap = (s: GameState) => `recap:${s.day}`;

describe('what a read window does next', () => {
  it('nothing with nothing read', () => {
    expect(nextRead(viewFor(game(), 0), [])).toBeNull();
  });

  it('presses CONTINUE for the window that’s open, and forgets it once that’s in', () => {
    const s = atRecap();
    const w = recap(s);
    expect(nextRead(viewFor(s, 1), [w])).toEqual({ window: w, do: 'press' });
    const pressed = play(s, [1, { type: 'partyContinue', player: 1, window: w }]);
    expect(nextRead(viewFor(pressed, 1), [w])).toEqual({ window: w, do: 'drop' });
    // The other player hasn't read theirs.
    expect(nextRead(viewFor(pressed, 0), [w])).toEqual({ window: w, do: 'press' });
  });

  it('waits its turn behind the window that’s open for everyone', () => {
    const s = atRecap();
    expect(nextRead(viewFor(s, 0), ['storm:9'])).toEqual({ window: 'storm:9', do: 'wait' });
  });

  it('a recap that’s over is dropped', () => {
    expect(nextRead(viewFor(game(), 0), ['recap:1'])).toEqual({ window: 'recap:1', do: 'drop' });
  });
});

describe('a window only the others’ screens show', () => {
  const waiting = (): GameState => {
    const s = structuredClone(game());
    s.coop!.readyFor = 'storm:3';
    s.coop!.ready = [0];
    return s;
  };

  it('is this device’s to continue too, unless it’s showing or done', () => {
    const s = waiting();
    expect(strayWindow(viewFor(s, 1), [])).toBe('storm:3');
    expect(strayWindow(viewFor(s, 1), ['storm:3'])).toBeNull();
    expect(strayWindow(viewFor(s, 0), [])).toBeNull();
    s.coop!.closed = 'storm:3';
    expect(strayWindow(viewFor(s, 1), [])).toBeNull();
  });
});
