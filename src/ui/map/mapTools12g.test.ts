/**
 * The map in Phase 12g (44-phase-12g.md, test 8 and section 8.2): a click on
 * a token always selects that hiker, and the tools strip moves, sticks to
 * edges (standing up on the sides) and shows only the tools picked. The
 * dragging itself was checked in the browser.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import tokensSource from './HikerTokens.tsx?raw';
import mapViewSource from './MapView.tsx?raw';
import {
  dropAt,
  HOME_LAYOUT,
  isUpright,
  MAP_TOOLS,
  placeTools,
  readLayout,
  toggleTool,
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
  it('dropped within 60 px of an edge, the strip sticks to it 14 px in', () => {
    const T = BALANCE.ui.mapTools;
    expect(T).toMatchObject({ edgePx: 60, insetPx: 14 });
    expect(dropAt({ x: A.x + 30, y: 400, ...SIZE }).edge).toBe('left');
    expect(dropAt({ x: A.x + A.w - SIZE.w - 20, y: 400, ...SIZE }).edge).toBe('right');
    expect(dropAt({ x: 600, y: A.y + 10, ...SIZE }).edge).toBe('top');
    expect(dropAt({ x: 600, y: A.y + A.h - SIZE.h - 40, ...SIZE }).edge).toBe('bottom');
    expect(dropAt({ x: 600, y: 400, ...SIZE }).edge).toBeNull();
    // Stuck to the left edge, 14 px in, standing up.
    expect(placeTools({ x: 0, y: 400, edge: 'left' }, { w: 60, h: 420 })).toEqual({
      left: A.x + 14,
      top: 400,
    });
    expect(isUpright('left') && isUpright('right')).toBe(true);
    expect(isUpright('top') || isUpright('bottom') || isUpright(null)).toBe(false);
  });

  it('it never leaves the map’s area', () => {
    const p = placeTools({ x: -500, y: 5000, edge: null }, SIZE);
    expect(p.left).toBe(A.x + 14);
    expect(p.top).toBe(A.y + A.h - SIZE.h - 14);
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
    const at = { x: A.x + 14, y: 300, edge: 'left' as const };
    const back = readLayout(writeLayout({ ...layout, at }));
    expect(back).toEqual({ at, hidden: ['legend', 'zoom'] });
    expect(readLayout(writeLayout({ ...layout, hidden: [...MAP_TOOLS] })).hidden).toHaveLength(5);
    // Anything unreadable: home, with every tool.
    expect(readLayout('{oops')).toEqual(HOME_LAYOUT);
    expect(readLayout('')).toEqual(HOME_LAYOUT);
    expect(readLayout('{"hidden":["legend","nope"],"at":{"x":"a"}}')).toEqual({
      at: null,
      hidden: ['legend'],
    });
  });
});
