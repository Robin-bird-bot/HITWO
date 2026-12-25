/**
 * `<html data-lighter>` (68-hike-lag-and-crashes.md, sections 3 and 6): set
 * while Lighter effects are on and cleared when they're off, and never on
 * the Trading Post. The hook's effect runs here at once, on a stand-in page.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import appSource from '../../App.tsx?raw';
import selectSource from '../select/HikerSelect.tsx?raw';
import { LIGHTER_SETTING, lighter, setDevice } from '../app/device';
import { lighterPageOn, markLighterPage, useLighterPage, type PageRoot } from './lighterPage';

// Effects run as the component draws (there's no page to mount on here).
vi.mock('react', async (original) => {
  const react = await original<typeof import('react')>();
  return { ...react, useEffect: (effect: () => void) => void effect() };
});

afterEach(() => {
  vi.unstubAllGlobals();
  LIGHTER_SETTING.set('auto');
  setDevice('computer');
});

/** A page whose `<html>` is a stand-in. */
function fakePage(): PageRoot {
  const root: PageRoot = { dataset: {} };
  vi.stubGlobal('document', { documentElement: root });
  return root;
}

function Probe({ tradingPost }: { tradingPost: boolean }) {
  useLighterPage(tradingPost);
  return null;
}
const draw = (tradingPost = false) => renderToStaticMarkup(createElement(Probe, { tradingPost }));

describe('68 §3: html[data-lighter]', () => {
  it('is on with Lighter effects, except on the Trading Post', () => {
    expect(lighterPageOn(true, false)).toBe(true);
    expect(lighterPageOn(false, false)).toBe(false);
    expect(lighterPageOn(true, true)).toBe(false);
    expect(lighterPageOn(false, true)).toBe(false);
  });

  it('is set and taken off the page’s root', () => {
    const root: PageRoot = { dataset: { device: 'phone' } };
    markLighterPage(root, true);
    expect(root.dataset).toEqual({ device: 'phone', lighter: '' });
    markLighterPage(root, false);
    expect(root.dataset).toEqual({ device: 'phone' });
    expect('lighter' in root.dataset).toBe(false);
  });

  it('follows the setting: AUTO in Phone mode, ON and OFF', () => {
    const root = fakePage();
    draw();
    // AUTO on a computer: off.
    expect(root.dataset.lighter).toBeUndefined();
    setDevice('phone');
    expect(lighter()).toBe(true);
    draw();
    expect(root.dataset.lighter).toBe('');
    LIGHTER_SETTING.set('off');
    draw();
    expect(root.dataset.lighter).toBeUndefined();
    setDevice('computer');
    LIGHTER_SETTING.set('on');
    draw();
    expect(root.dataset.lighter).toBe('');
  });

  it('comes off on the Trading Post, and back after it', () => {
    const root = fakePage();
    LIGHTER_SETTING.set('on');
    draw();
    expect(root.dataset.lighter).toBe('');
    draw(true);
    expect(root.dataset.lighter).toBeUndefined();
    draw();
    expect(root.dataset.lighter).toBe('');
  });

  it('the app marks the page with the Trading Post as its exception', () => {
    expect(appSource).toMatch(/useLighterPage\(screen === 'shop'\)/);
  });

  it('Hiker Select’s chosen spots and lifted card are marked to keep moving', () => {
    // This player's own: another player's cards online stay still.
    expect(selectSource).toMatch(
      /className=\{styles\.spot\}[^>]*data-keep-moving=\{mine \? '' : undefined\}/,
    );
    expect(selectSource).toMatch(/className=\{styles\.liftBox\}[^>]*data-keep-moving=""/);
  });
});
