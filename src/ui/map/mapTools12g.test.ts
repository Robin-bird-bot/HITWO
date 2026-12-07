/**
 * The map in Phase 12g (44-phase-12g.md, test 8 and section 8.2): a click on
 * a token always selects that hiker, and the tools strip moves, sticks to
 * edges and shows only the tools picked. Dec 7 (53, section 2): anywhere on
 * the stage, always flat, and hidden by its ×. The dragging itself was
 * checked in the browser.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import tokensSource from './HikerTokens.tsx?raw';
import mapViewSource from './MapView.tsx?raw';
import gameScreenSource from '../game/GameScreen.tsx?raw';
import controlsSource from './MapControls.tsx?raw';
import {
  dropAt,
  HOME_LAYOUT,
  MAP_TOOLS,
  placeTools,
  readLayout,
  toggleTool,
  withStripOff,
  writeLayout,
} from './mapTools';

const A = BALANCE.ui.mapTools.area;
const SIZE = { w: 400, h: 56 };

describe('44 test 8: a click on a hiker’s token always selects them', () => {
  it('the tokens never pick a tile; modifier keys add to the group', () => {
    expect(tokensSource).not.toContain('pickTile');
    expect(mapViewSource).not.toContain('pickTile');
    expect(tokensSource).toContain(
      'onSelect(h.id, e.shiftKey || e.ctrlKey || e.metaKey || undefined)',
    );
  });
});

describe('44 section 8.2: the tools move and toggle', () => {
  it('dropped within 60 px of the top or bottom, the strip sticks there 14 px in', () => {
    const T = BALANCE.ui.mapTools;
    expect(T).toMatchObject({ edgePx: 60, insetPx: 14 });
    expect(dropAt({ x: 600, y: A.y + 10, ...SIZE }).edge).toBe('top');
    expect(dropAt({ x: 600, y: A.y + A.h - SIZE.h - 40, ...SIZE }).edge).toBe('bottom');
    expect(dropAt({ x: 600, y: 400, ...SIZE }).edge).toBeNull();
    expect(placeTools({ x: 600, y: 3, edge: 'top' }, SIZE)).toEqual({ left: 600, top: A.y + 14 });
  });

  it('53 section 2: near a side it stays where it’s dropped, flat (it never stands up)', () => {
    expect(dropAt({ x: A.x + 10, y: 400, ...SIZE }).edge).toBeNull();
    expect(dropAt({ x: A.x + A.w - SIZE.w - 10, y: 400, ...SIZE }).edge).toBeNull();
    expect(placeTools({ x: A.x + 30, y: 400, edge: null }, SIZE)).toEqual({ left: 30, top: 400 });
    expect(controlsSource).not.toContain('upright');
  });

  it('53 section 2: it goes anywhere on the 1600 × 1000 stage, and never off it', () => {
    expect(A).toEqual({ x: 0, y: 0, w: 1600, h: 1000 });
    // Over the party panel (left) and the turn panel (right).
    expect(placeTools({ x: 20, y: 300, edge: null }, SIZE)).toEqual({ left: 20, top: 300 });
    expect(placeTools({ x: 1180, y: 300, edge: null }, SIZE)).toEqual({ left: 1180, top: 300 });
    const p = placeTools({ x: -500, y: 5000, edge: null }, SIZE);
    expect(p.left).toBe(14);
    expect(p.top).toBe(1000 - SIZE.h - 14);
    const q = placeTools({ x: 5000, y: -50, edge: null }, SIZE);
    expect(q).toEqual({ left: 1600 - SIZE.w - 14, top: 14 });
  });

  it('53 section 2: it’s drawn after the party frames, so it sits above them', () => {
    const frames = gameScreenSource.lastIndexOf('<PartyFrames');
    const strip = gameScreenSource.indexOf('<MapControls');
    expect(strip).toBeGreaterThan(frames);
    expect(strip).toBeLessThan(gameScreenSource.indexOf('<ActionWheel'));
  });

  it('53 section 2: the × hides the whole strip; Settings shows it again; remembered', () => {
    const off = withStripOff(HOME_LAYOUT, true);
    expect(readLayout(writeLayout(off)).off).toBe(true);
    expect(readLayout(writeLayout(withStripOff(off, false))).off).toBe(false);
    // Nothing renders while it's off, grip included.
    expect(controlsSource).toContain('if (layout.off) return null;');
    expect(controlsSource).toContain('Hide the map tools. Turn them back on in Settings.');
  });

  it('an older layout that stood up on a side is read lying flat where it was', () => {
    const old = '{"at":{"x":344,"y":300,"edge":"left"},"hidden":["zoom"]}';
    expect(readLayout(old)).toEqual({
      at: { x: 344, y: 300, edge: null },
      hidden: ['zoom'],
      off: false,
    });
  });

  it('home is bottom centre, where 12e put it', () => {
    const p = placeTools(null, SIZE);
    expect(p.left + SIZE.w / 2).toBe(BALANCE.ui.mapTools.home.centreX);
    expect(p.top + SIZE.h).toBe(1000 - BALANCE.ui.mapTools.home.bottomPx);
  });

  it('each tool can be left off; PUT BACK and HIDE ALL; remembered as JSON', () => {
    let layout = toggleTool(HOME_LAYOUT, 'legend');
    layout = toggleTool(layout, 'zoom');
    expect(layout.hidden).toEqual(['legend', 'zoom']);
    expect(toggleTool(layout, 'zoom').hidden).toEqual(['legend']);
    const at = { x: 400, y: A.y + 14, edge: 'top' as const };
    const back = readLayout(writeLayout({ ...layout, at }));
    expect(back).toEqual({ at, hidden: ['legend', 'zoom'], off: false });
    expect(readLayout(writeLayout({ ...layout, hidden: [...MAP_TOOLS] })).hidden).toHaveLength(5);
    // Anything unreadable: home, with every tool.
    expect(readLayout('{oops')).toEqual(HOME_LAYOUT);
    expect(readLayout('')).toEqual(HOME_LAYOUT);
    expect(readLayout('{"hidden":["legend","nope"],"at":{"x":"a"}}')).toEqual({
      at: null,
      hidden: ['legend'],
      off: false,
    });
  });
});
