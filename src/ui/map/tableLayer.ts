/**
 * The wood table on the phone stage (70-phone-hike.md, section 11): its own layer, one tile
 * wider and taller than the map's box, moved by a transform. On the computer the table is the
 * viewport's background and moves by `background-position`; on the phone stage that repainted
 * the whole map every frame of a pan (about 330 ms of raster a second at 4× CPU), so here the
 * pattern stays put inside its layer and only the layer moves. Its size changes only with zoom.
 */

/** The table image's tile at zoom 1, in stage px (`tableAt` in MapView: 800 × 2 by 500 × 2). */
export const TABLE_TILE = { width: 1600, height: 1000 } as const;

export interface TableLayer {
  /** The layer's size and its pattern's tile, in stage px. */
  width: number;
  height: number;
  tileWidth: number;
  tileHeight: number;
  /** Where the layer sits: always within one tile up and left of the box's corner. */
  x: number;
  y: number;
}

/** Keeps `v` in (−size, 0], on the same pattern line. */
function wrap(v: number, size: number): number {
  if (!(size > 0)) return 0;
  const r = v % size;
  return r > 0 ? r - size : r;
}

/**
 * The layer for a camera: `origin` is where the world's (0, 0) lands in the map's box (stage
 * px), so a tile corner of the pattern sits there, as `background-position` puts it today.
 */
export function tableLayer(
  origin: { x: number; y: number },
  zoom: number,
  box: { width: number; height: number },
): TableLayer {
  const tileWidth = TABLE_TILE.width * zoom;
  const tileHeight = TABLE_TILE.height * zoom;
  return {
    width: box.width + tileWidth,
    height: box.height + tileHeight,
    tileWidth,
    tileHeight,
    x: wrap(origin.x, tileWidth),
    y: wrap(origin.y, tileHeight),
  };
}

/** The size last written to each element (the page may spell it differently when read back). */
const written = new WeakMap<HTMLElement, string>();

/** Writes a layer to its element: the transform every frame, the size only when it changed. */
export function writeTableLayer(el: HTMLElement, layer: TableLayer): void {
  el.style.transform = `translate(${layer.x}px, ${layer.y}px)`;
  const key = `${layer.tileWidth} ${layer.tileHeight} ${layer.width} ${layer.height}`;
  if (written.get(el) === key) return;
  written.set(el, key);
  el.style.backgroundSize = `${layer.tileWidth}px ${layer.tileHeight}px`;
  el.style.width = `${layer.width}px`;
  el.style.height = `${layer.height}px`;
}
