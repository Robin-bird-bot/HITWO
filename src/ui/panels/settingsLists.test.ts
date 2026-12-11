/**
 * Settings: less in a hike (53-dec-7-fixes-games-and-dodge-weather.md,
 * section 3). The ☰ menu in a hike keeps Sound, Screen, Trait warnings, Move
 * on, Map style, Night light, Weather effects, Skip crafting's reveal and Map
 * tools; the main menu's Settings (and the packing screen's) keep them all.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import packingSource from '../packing/PackingScreen.tsx?raw';
import { SettingsBody } from './TopBar';

// The settings read device stores; rendered here they use the same snapshot on the "server".
vi.mock('react', async (original) => {
  const react = await original<typeof import('react')>();
  return {
    ...react,
    useSyncExternalStore: <T>(sub: (l: () => void) => () => void, get: () => T, server?: () => T) =>
      react.useSyncExternalStore(sub, get, server ?? get),
  };
});

const render = (list: 'hike' | 'all') =>
  renderToStaticMarkup(createElement(SettingsBody, { list }));

/** Where each setting's name first shows, or -1. */
const at = (html: string, name: string) => html.indexOf(`>${name}<`);

const IN_A_HIKE = [
  'Controls',
  'Screen',
  'Trait warnings',
  'Map style',
  'Night light',
  'Weather effects',
  'Map tools',
] as const;
const MENU_ONLY = [
  'Actions',
  'Scavenge reveal',
  'Crafting look',
  'Loading screen',
  'Packing machine',
] as const;

describe('the in-hike Settings', () => {
  const html = render('hike');

  it('keep the settings a hike needs, in order', () => {
    const places = IN_A_HIKE.map((n) => at(html, n));
    expect(places.every((p) => p >= 0)).toBe(true);
    expect([...places].sort((a, b) => a - b)).toEqual(places);
    expect(html).toContain('Move on when everyone has acted');
    expect(html).toContain('Skip crafting’s reveal');
    // Skip crafting's reveal comes before Map tools.
    expect(html.indexOf('Skip crafting’s reveal')).toBeLessThan(at(html, 'Map tools'));
  });

  it('leave out the packing machine, the loading screen and the looks, and say where they went', () => {
    for (const n of MENU_ONLY) expect(at(html, n)).toBe(-1);
    expect(html).toContain(
      'More choices (packing machine, loading screen, looks) are in the main menu’s Settings.',
    );
  });

  it('MAP TOOLS: SHOW · HIDDEN', () => {
    expect(html).toContain('aria-label="Map tools"');
    expect(html).toMatch(/>Show<\/button>.*>Hidden<\/button>/s);
  });
});

describe('the main menu’s Settings', () => {
  const html = render('all');

  it('keep everything, and gain Weather effects and Map tools', () => {
    for (const n of [...IN_A_HIKE, ...MENU_ONLY]) expect(at(html, n)).toBeGreaterThan(-1);
    expect(html).not.toContain('More choices');
  });

  it('the packing screen, before the hike, lists them all too', () => {
    const menu = packingSource.indexOf('<MenuButton');
    expect(packingSource.slice(menu, menu + 120)).toContain('list="all"');
  });
});

describe('Settings → Controls (60-phone-controls.md, section 2)', () => {
  it.each(['hike', 'all'] as const)(
    'the %s list has Playing on, Joysticks and Stick size',
    (list) => {
      const html = render(list);
      expect(html).toMatch(
        /aria-label="Playing on".*>Computer<\/button>.*>Phone<\/button>.*Phone: touch controls, held sideways\./s,
      );
      expect(html).toMatch(
        /aria-label="Joysticks".*>Fixed<\/button>.*>Float<\/button>.*Fixed: always in the corners\. Float: where your thumb lands\./s,
      );
      expect(html).toMatch(/aria-label="Stick size".*>Normal<\/button>.*>Big<\/button>/s);
    },
  );

  it.each(['hike', 'all'] as const)(
    'the %s list has Lighter effects: AUTO, ON, OFF and its line (63 §1)',
    (list) => {
      const html = render(list);
      expect(html).toContain('>Lighter effects<');
      expect(html).toMatch(
        /aria-label="Lighter effects".*>AUTO<\/button>.*>ON<\/button>.*>OFF<\/button>.*· Smoother on phones\. AUTO turns it on in Phone mode\./s,
      );
      // AUTO is lit by default.
      expect(html).toMatch(/aria-checked="true"[^>]*>AUTO</);
    },
  );
});
