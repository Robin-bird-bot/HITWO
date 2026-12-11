/**
 * The Trading Post's rays hold one still frame behind a pack opening
 * (63-phone-patch.md, section 2), on every device. There's no page here, so
 * React's effects are run by hand: opening a pack covers the background, and
 * closing it uncovers it.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { emptyPassList, makePass, type TrailPass } from '../../../store/passes';
import { startShader } from '../../select/background/backgroundGl';
import { backgroundCovered, onBackgroundCover } from '../../select/background/cover';
import { fakeCanvas, fakeEnv, fakeGl } from '../../select/background/test/fakeGl';
import { ShopContext } from '../shopContext';
import { shopShader } from '../shopShader';
import { shopApiFor } from '../test/shopApi';
import { PackOpening } from './PackOpening';

const h = vi.hoisted(() => ({
  effects: [] as (() => void | (() => void))[],
}));

vi.mock('react', async (original) => {
  const react = await original<typeof import('react')>();
  return {
    ...react,
    useEffect: (run: () => void | (() => void)) => {
      h.effects.push(run);
    },
  };
});

function pass(): TrailPass {
  const made = makePass(
    emptyPassList(),
    { name: 'Claude', color: 'blue', favorite: 'finn' },
    { now: '2026-12-08T15:00:00.000Z', rand: () => 0.3 },
  );
  if (!made.ok) throw new Error('no pass');
  return { ...made.pass, unopened: [{ pack: 'randomHiker' }] };
}

/** Opens the tray's first pack; returns what closing it does. */
function openPack(): () => void {
  h.effects = [];
  const p = pass();
  renderToStaticMarkup(
    createElement(
      ShopContext.Provider,
      { value: shopApiFor(p, { opening: 0 }) },
      createElement(PackOpening, {
        pass: p,
        index: 0,
        onPhase: () => undefined,
        onClose: () => undefined,
      }),
    ),
  );
  const cleanups = h.effects.map((run) => run()).filter((c) => typeof c === 'function');
  return () => cleanups.forEach((c) => c());
}

describe('63 §2: paused behind a pack opening', () => {
  it('opening a pack covers the background; closing it uncovers it', () => {
    expect(backgroundCovered()).toBe(false);
    const close = openPack();
    expect(backgroundCovered()).toBe(true);
    close();
    expect(backgroundCovered()).toBe(false);
  });

  it('the rays stop drawing while it’s open, and run again once it closes', () => {
    const gl = fakeGl();
    const env = fakeEnv({ covered: backgroundCovered });
    const rays = startShader(fakeCanvas(gl) as unknown as HTMLCanvasElement, env, shopShader())!;
    const off = onBackgroundCover(rays.refresh);
    env.run(0);
    env.run(16);
    const close = openPack();
    expect(env.queued()).toBe(0);
    const still = gl.draws;
    env.run(1000);
    env.run(2000);
    expect(gl.draws).toBe(still);
    close();
    expect(env.queued()).toBe(1);
    env.run(3000);
    expect(gl.draws).toBe(still + 1);
    off();
    rays.stop();
  });
});
