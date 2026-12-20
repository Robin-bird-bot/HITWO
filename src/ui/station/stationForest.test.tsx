/**
 * The station's window without the crash (74-stamps-daily-and-pass-and-play.md,
 * section 5.1): the computer's four layers cut to the band with their filters
 * baked in, and one baked band in the phone layout or under Lighter.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { STATION_THEME_BY_ID } from '../../content/stations';
import { LIGHTER_SETTING } from '../app/device';
import { BAND_SECONDS, StationRoom } from './StationRoom';
import { FOREST, forestArt, forestBandOn } from './stationArt';
import roomSource from './StationRoom.tsx?raw';
import css from './StationScreen.module.css?raw';

const room = () =>
  renderToStaticMarkup(
    createElement(StationRoom, { theme: STATION_THEME_BY_ID.finn!, checkpoint: 1 }),
  );
const count = (html: string, s: string) => html.split(s).length - 1;

afterEach(() => LIGHTER_SETTING.set('auto'));

describe('the station’s window (74, section 5.1)', () => {
  it('uses the baked pictures: four 1600 × 400 layers, or the one band', () => {
    expect(FOREST.layers).toHaveLength(4);
    FOREST.layers.forEach((src, i) => expect(src).toMatch(`station/forest-${i}.webp`));
    expect(FOREST.phoneBand).toMatch('station/forest-band.webp');
    expect(forestArt(false)).toEqual(FOREST.layers);
    expect(forestArt(true)).toEqual([FOREST.phoneBand]);
  });

  it('the band in the phone layout or under Lighter; the layers otherwise', () => {
    expect(forestBandOn(false, false)).toBe(false);
    expect(forestBandOn(true, false)).toBe(true);
    expect(forestBandOn(false, true)).toBe(true);
  });

  it('on the computer: four drifting layers, image and mirror twice, no filters', () => {
    LIGHTER_SETTING.set('off');
    const html = room();
    for (const src of FOREST.layers) expect(count(html, `src="${src}"`)).toBe(4);
    expect(html).not.toContain(FOREST.phoneBand);
    expect(html).not.toContain('filter');
  });

  it('under Lighter: one drifting band, shown twice, at the middle layers’ speed', () => {
    LIGHTER_SETTING.set('on');
    const html = room();
    expect(count(html, `src="${FOREST.phoneBand}"`)).toBe(2);
    for (const src of FOREST.layers) expect(html).not.toContain(src);
    expect(html).not.toContain('filter');
    const { farSeconds, nearSeconds } = BALANCE.ui.stationDrift;
    expect(BAND_SECONDS).toBe((farSeconds + nearSeconds) / 2);
    expect(html).toContain(`animation-duration:${BAND_SECONDS}s`);
  });

  it('the forest is the window’s 1600 × 400 band, with no filters left in its styles', () => {
    expect(roomSource).not.toMatch(/filter/);
    const block = (sel: string) => css.match(new RegExp(`\\n${sel} \\{([^}]*)\\}`))?.[1] ?? '';
    expect(block('\\.forest')).toMatch(/top: 0;/);
    expect(block('\\.forest')).toMatch(/height: 400px;/);
    expect(block('\\.drift')).toMatch(/height: 400px;/);
    expect(block('\\.drift img')).toMatch(/height: 400px;/);
    expect(css).toMatch(/\.drift\[data-band\] img \{\s*width: 3200px;/);
    // Reduced motion still holds it still.
    expect(css).toMatch(/prefers-reduced-motion: reduce\)\s*\{\s*\.drift,/);
  });
});
