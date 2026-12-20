import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { TABLE_SLACK, TABLE_TILE, tableLayer, type TableLayer } from './tableLayer';

describe('the phone stage table layer (70-phone-hike.md, section 11)', () => {
  const box = { width: 954, height: 440 };

  it('puts a tile corner where the world origin lands, within one tile up and left', () => {
    for (const zoom of [0.3, 0.64, 1.4]) {
      for (const ox of [-5000, -1024, -1, 0, 0.5, 333.3, 1024, 7777]) {
        for (const oy of [-3000, -640, 0, 12.25, 640, 4321]) {
          const l = tableLayer({ x: ox, y: oy }, zoom, box);
          expect(l.tileWidth).toBeCloseTo(TABLE_TILE.width * zoom);
          expect(l.tileHeight).toBeCloseTo(TABLE_TILE.height * zoom);
          expect(l.x).toBeGreaterThanOrEqual(-Math.min(l.tileWidth, TABLE_SLACK.width) - 1e-9);
          expect(l.x).toBeLessThanOrEqual(0);
          expect(l.y).toBeGreaterThanOrEqual(-Math.min(l.tileHeight, TABLE_SLACK.height) - 1e-9);
          expect(l.y).toBeLessThanOrEqual(0);
          // Same pattern line as background-position at the origin.
          const kx = (ox - l.x - l.bgX) / l.tileWidth;
          const ky = (oy - l.y - l.bgY) / l.tileHeight;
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

  // Spec 74, section 5.2: zoomed in, the layer used to grow to 42–53 megapixels on a phone.
  it('is never bigger than at the start zoom, however far in it zooms', () => {
    const start = tableLayer({ x: 0, y: 0 }, BALANCE.phone.hike.zoom.start, box);
    for (const zoom of [0.3, 0.64, 1, 1.4, 3]) {
      for (const ox of [-3000, -1, 0, 777]) {
        const l = tableLayer({ x: ox, y: ox / 3 }, zoom, box);
        expect(l.width).toBeLessThanOrEqual(start.width + 1e-9);
        expect(l.height).toBeLessThanOrEqual(start.height + 1e-9);
      }
    }
  });

  /** A pan, frame by frame: the layers written, and how often the pattern moved in its layer. */
  const pan = (zoom: number, steps: number, dx: number, dy: number) => {
    let prev: TableLayer | null = null;
    let rebases = 0;
    const layers: { l: TableLayer; ox: number; oy: number }[] = [];
    for (let i = 0; i < steps; i++) {
      const ox = 123 + i * dx;
      const oy = -45 + i * dy;
      const l: TableLayer = tableLayer({ x: ox, y: oy }, zoom, box, prev);
      if (prev && (l.bgX !== prev.bgX || l.bgY !== prev.bgY)) rebases++;
      layers.push({ l, ox, oy });
      prev = l;
    }
    return { layers, rebases };
  };

  it('zoomed in: covers the box with the pattern on its line through every re-base', () => {
    const { layers } = pan(1.4, 400, 37.5, -21.25);
    for (const { l, ox, oy } of layers) {
      expect(l.x).toBeLessThanOrEqual(0);
      expect(l.x + l.width).toBeGreaterThanOrEqual(box.width);
      expect(l.y).toBeLessThanOrEqual(0);
      expect(l.y + l.height).toBeGreaterThanOrEqual(box.height);
      const kx = (ox - l.x - l.bgX) / l.tileWidth;
      const ky = (oy - l.y - l.bgY) / l.tileHeight;
      expect(Math.abs(kx - Math.round(kx))).toBeLessThan(1e-6);
      expect(Math.abs(ky - Math.round(ky))).toBeLessThan(1e-6);
    }
  });

  it('zoomed in: a pan repaints it only once every half slack', () => {
    // 400 frames of 37.5 px: 15,000 px sideways, so at most one re-base per 512 px.
    const { rebases } = pan(1.4, 400, 37.5, 0);
    expect(rebases).toBeGreaterThan(0);
    expect(rebases).toBeLessThanOrEqual(Math.ceil((400 * 37.5) / (TABLE_SLACK.width / 2)));
    // At the start zoom the tile fits the slack: it never repaints.
    expect(pan(BALANCE.phone.hike.zoom.start, 400, 37.5, 12).rebases).toBe(0);
  });
});
