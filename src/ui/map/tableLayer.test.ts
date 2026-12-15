import { describe, expect, it } from 'vitest';
import { TABLE_TILE, tableLayer } from './tableLayer';

describe('the phone stage table layer (70-phone-hike.md, section 11)', () => {
  const box = { width: 954, height: 440 };

  it('puts a tile corner where the world origin lands, within one tile up and left', () => {
    for (const zoom of [0.3, 0.64, 1.4]) {
      for (const ox of [-5000, -1024, -1, 0, 0.5, 333.3, 1024, 7777]) {
        for (const oy of [-3000, -640, 0, 12.25, 640, 4321]) {
          const l = tableLayer({ x: ox, y: oy }, zoom, box);
          expect(l.tileWidth).toBeCloseTo(TABLE_TILE.width * zoom);
          expect(l.tileHeight).toBeCloseTo(TABLE_TILE.height * zoom);
          expect(l.x).toBeGreaterThan(-l.tileWidth - 1e-9);
          expect(l.x).toBeLessThanOrEqual(0);
          expect(l.y).toBeGreaterThan(-l.tileHeight - 1e-9);
          expect(l.y).toBeLessThanOrEqual(0);
          // Same pattern line as background-position at the origin.
          const kx = (ox - l.x) / l.tileWidth;
          const ky = (oy - l.y) / l.tileHeight;
          expect(Math.abs(kx - Math.round(kx))).toBeLessThan(1e-6);
          expect(Math.abs(ky - Math.round(ky))).toBeLessThan(1e-6);
        }
      }
    }
  });

  it('always covers the whole box', () => {
    for (const ox of [-1500, -1, 0, 1, 800, 2000]) {
      const l = tableLayer({ x: ox, y: ox / 2 }, 0.64, box);
      expect(l.x + l.width).toBeGreaterThanOrEqual(box.width);
      expect(l.y + l.height).toBeGreaterThanOrEqual(box.height);
    }
  });

  it("keeps its size while panning, so a pan doesn't repaint it", () => {
    const a = tableLayer({ x: 10, y: 20 }, 0.64, box);
    const b = tableLayer({ x: 410, y: -180 }, 0.64, box);
    expect([b.width, b.height, b.tileWidth, b.tileHeight]).toEqual([
      a.width,
      a.height,
      a.tileWidth,
      a.tileHeight,
    ]);
  });
});
