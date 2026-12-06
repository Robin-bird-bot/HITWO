/**
 * Corral's new look (50-gallery-mode-fixes-and-new-looks.md, section 10): the
 * fenced meadow fitted to the code's box, trampled grass for the roped-off
 * cells with the old rope line round them, the rope with its stakes, and a
 * proper elk and fox.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { CORRAL, defaultSettings } from '../../../minigames/catalog';
import { COLS, FENCE, newCorral, OPEN, ROWS } from '../../../minigames/corral/logic';
import { minigameHiker } from '../../../minigames/hikers';
import { Corral } from './Corral';
import {
  CELL,
  claimedEdge,
  CORRAL_ART,
  ELK_COLORS,
  FOX_COLORS,
  ropeLine,
  trampled,
  trampledRects,
  X0,
  Y0,
} from './corralArt';

const HIKERS = ['finn', 'mom'].map((id) => minigameHiker(id));
const at = (x: number, y: number) => y * COLS + x;

const still = (tier: number) =>
  renderToStaticMarkup(
    createElement(Corral, {
      settings: { ...defaultSettings(CORRAL), tier },
      hikers: HIKERS,
      seed: 2,
      onDone: () => {},
      still: true,
    }),
  );

/** A fresh meadow with cells 1–5 across, 1–3 down roped off (top-left). */
function claimedCorner(): Uint8Array {
  const cells = new Uint8Array(newCorral({ tier: 1 }, ['finn'], 1).cells);
  for (let y = 1; y <= 3; y++) for (let x = 1; x <= 5; x++) cells[at(x, y)] = FENCE;
  return cells;
}

describe('Corral’s new look (50, section 10)', () => {
  it('the art fits the meadow’s box in the code (x 32 to 288, y 30 to 190)', () => {
    expect([X0, Y0, X0 + COLS * CELL, Y0 + ROWS * CELL]).toEqual([32, 30, 288, 190]);
  });

  it('the still draws the woods and meadow, the fence over the trampled ground, the elk and the hiker', () => {
    const html = still(1);
    const bg = html.indexOf(`href="${CORRAL_ART.background}"`);
    const ground = html.indexOf('fill="url(#corral-trampled-');
    const fence = html.indexOf(`href="${CORRAL_ART.fence}"`);
    expect(bg).toBeGreaterThan(-1);
    expect(ground).toBeGreaterThan(bg);
    expect(fence).toBeGreaterThan(ground);
    expect(html).toMatch(/<pattern id="corral-trampled-[^"]+"/);
    expect(html).toContain(`fill="${ELK_COLORS.b}"`);
    expect(html).toContain(`fill="${HIKERS[0]!.color}"`);
  });

  it('from Tier III a fox runs the fence, in the greens', () => {
    const html = still(3);
    expect(html).toContain(`fill="${FOX_COLORS.b}"`);
  });

  it('roped-off cells are trampled, and so is the fence beside them', () => {
    const cells = claimedCorner();
    const t = trampled(cells);
    // 15 roped-off cells, the 5 fence cells above them, the 3 beside them and the corner.
    expect(t.reduce((n, v) => n + v, 0)).toBe(15 + 5 + 3 + 1);
    expect(t[at(0, 0)]).toBe(1);
    expect(t[at(6, 0)]).toBe(0);
    expect(t[at(6, 1)]).toBe(0);
    // A fresh meadow has none.
    expect(trampled(newCorral({ tier: 1 }, ['finn'], 1).cells).some((v) => v)).toBe(false);
  });

  it('the trampled ground runs row by row, out to the fence', () => {
    const rects = trampledRects(trampled(claimedCorner()));
    expect(rects).toHaveLength(4);
    for (const r of rects) expect([r.x, r.w]).toEqual([X0, 6 * CELL]);
  });

  it('the old rope line runs where the roped-off ground meets the open meadow', () => {
    const cells = claimedCorner();
    const edge = claimedEdge(cells, trampled(cells));
    // Down its right side (3 cells) and along its bottom (5 cells).
    expect(edge).toHaveLength(8);
    expect(edge).toContainEqual({ x: X0 + 5 * CELL + CELL - 1, y: Y0 + 2 * CELL, h: CELL });
    expect(edge).toContainEqual({ x: X0 + 3 * CELL, y: Y0 + 3 * CELL + CELL - 1, w: CELL });
    expect(cells[at(6, 2)]).toBe(OPEN);
  });

  it('the rope being laid runs from the fence through each cell, staked where it turns', () => {
    const from = { x: 10, y: ROWS - 1 };
    const rope = [at(10, ROWS - 2), at(10, ROWS - 3), at(11, ROWS - 3), at(12, ROWS - 3)];
    const line = ropeLine(from, rope);
    expect(line.stakes).toEqual([
      { x: X0 + 10 * CELL + 2 - 1, y: Y0 + (ROWS - 3) * CELL + 2 - 3, w: 3, h: 5 },
    ]);
    expect(line.dark.length + line.light.length).toBe(4 * CELL + 1);
    expect(line.shade).toHaveLength(4 * CELL);
    expect(ropeLine(null, [])).toEqual({ dark: [], light: [], shade: [], stakes: [] });
  });
});
