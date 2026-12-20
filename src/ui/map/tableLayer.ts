/**
 * The wood table on the phone stage (70-phone-hike.md, section 11): its own layer, a little
 * wider and taller than the map's box, moved by a transform. On the computer the table is the
 * viewport's background and moves by `background-position`; on the phone stage that repainted
 * the whole map every frame of a pan (about 330 ms of raster a second at 4× CPU), so here the
 * pattern stays put inside its layer and only the layer moves.
 *
 * Bounded (74-stamps-daily-and-pass-and-play.md, section 5.2): the layer was the box plus one
 * tile at the current zoom, so zooming in grew it to 42–53 megapixels on a phone (the likely
 * crash). Now its slack past the box is at most one tile at the phone's start zoom, so it's
 * never bigger than it is when a hike starts:
 * - **A tile that fits the slack** (the start zoom and out): the layer moves by the camera,
 *   wrapped to a tile, as before. It never repaints.
 * - **A bigger tile** (zoomed in): the pattern sits at `background-position` inside the layer
 *   and the layer moves by the camera; when the box would leave the layer, it re-bases (back to
 *   the middle, and the pattern by as much): one repaint for every half slack of panning.
 */
import { BALANCE } from '../../config/balance';

/** The table image's tile at zoom 1, in stage px (`tableAt` in MapView: 800 × 2 by 500 × 2). */
export const TABLE_TILE = { width: 1600, height: 1000 } as const;

/** The most the layer reaches past the box: one tile at the phone's start zoom. */
export const TABLE_SLACK = {
  width: TABLE_TILE.width * BALANCE.phone.hike.zoom.start,
  height: TABLE_TILE.height * BALANCE.phone.hike.zoom.start,
} as const;

export interface TableLayer {
  /** The layer's size and its pattern's tile, in stage px. */
  width: number;
  height: number;
  tileWidth: number;
  tileHeight: number;
  /** Where the layer sits: always within its slack up and left of the box's corner. */
  x: number;
  y: number;
  /** Where a tile corner of the pattern sits in the layer (0 while a tile fits the slack). */
  bgX: number;
  bgY: number;
}

/** Keeps `v` in (−size, 0], on the same pattern line. */
function wrap(v: number, size: number): number {
  if (!(size > 0)) return 0;
  const r = v % size;
  return r > 0 ? r - size : r;
}

/** The value on `v`'s line (every `period`) nearest `target`. */
const nearest = (v: number, period: number, target: number): number =>
  v + period * Math.round((target - v) / period);

/** One direction: the slack, where the layer sits, and where its pattern's corner is. */
function axis(
  origin: number,
  tile: number,
  cap: number,
  prev: { at: number; bg: number; tile: number } | null,
): { slack: number; at: number; bg: number } {
  if (tile <= cap) return { slack: tile, at: wrap(origin, tile), bg: 0 };
  // Keep the pattern where it is in the layer and move the layer with the camera…
  if (prev && prev.tile === tile) {
    const at = nearest(origin - prev.bg, tile, prev.at);
    if (at >= -cap && at <= 0) return { slack: cap, at, bg: prev.bg };
  }
  // …until the box would leave it: back to the middle, and the pattern moves instead.
  const at = -cap / 2;
  return { slack: cap, at, bg: wrap(origin - at, tile) };
}

/**
 * The layer for a camera: `origin` is where the world's (0, 0) lands in the map's box (stage
 * px), so a tile corner of the pattern sits there, as `background-position` puts it today.
 * `prev` is the layer last written: zoomed in, the layer keeps its pattern while it can.
 */
export function tableLayer(
  origin: { x: number; y: number },
  zoom: number,
  box: { width: number; height: number },
  prev?: TableLayer | null,
): TableLayer {
  const tileWidth = TABLE_TILE.width * zoom;
  const tileHeight = TABLE_TILE.height * zoom;
  const ax = axis(
    origin.x,
    tileWidth,
    TABLE_SLACK.width,
    prev ? { at: prev.x, bg: prev.bgX, tile: prev.tileWidth } : null,
  );
  const ay = axis(
    origin.y,
    tileHeight,
    TABLE_SLACK.height,
    prev ? { at: prev.y, bg: prev.bgY, tile: prev.tileHeight } : null,
  );
  return {
    width: box.width + ax.slack,
    height: box.height + ay.slack,
    tileWidth,
    tileHeight,
    x: ax.at,
    y: ay.at,
    bgX: ax.bg,
    bgY: ay.bg,
  };
}

/** The layer last written to each element. */
const written = new WeakMap<HTMLElement, TableLayer>();

/**
 * Places the table layer for a camera and writes it to its element: the transform every frame,
 * the pattern's place only when it re-bases, the size only when the zoom or box changes.
 */
export function placeTable(
  el: HTMLElement,
  origin: { x: number; y: number },
  zoom: number,
  box: { width: number; height: number },
): TableLayer {
  const before = written.get(el);
  const layer = tableLayer(origin, zoom, box, before);
  el.style.transform = `translate(${layer.x}px, ${layer.y}px)`;
  if (!before || before.bgX !== layer.bgX || before.bgY !== layer.bgY)
    el.style.backgroundPosition = `${layer.bgX}px ${layer.bgY}px`;
  if (
    !before ||
    before.tileWidth !== layer.tileWidth ||
    before.tileHeight !== layer.tileHeight ||
    before.width !== layer.width ||
    before.height !== layer.height
  ) {
    el.style.backgroundSize = `${layer.tileWidth}px ${layer.tileHeight}px`;
    el.style.width = `${layer.width}px`;
    el.style.height = `${layer.height}px`;
  }
  written.set(el, layer);
  return layer;
}
