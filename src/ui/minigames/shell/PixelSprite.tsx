/**
 * Pixel sprites as crisp SVG rects (50-gallery-mode-fixes-and-new-looks.md,
 * section 10), for the Dec 6 looks: the mock-ups' rows and palettes drawn in
 * scene units, so hikers keep their own colors. Text stays SVG text.
 */
import type { MinigameHiker } from '../../../minigames/types';
import {
  CHUNKY_HIKER,
  hikerColors,
  pixelRuns,
  type PixelArt,
  type PixelColors,
} from './pixelSprites';
import { useMinigameColor } from '../useMinigameColor';

/** A sprite with its (x, y) where the art's `ox`, `oy` say (top-left for bare rows). */
export function PixelSprite({
  art,
  colors,
  x,
  y,
  scale = 1,
  flip = false,
  opacity,
}: {
  art: PixelArt | readonly string[];
  colors: PixelColors;
  x: number;
  y: number;
  scale?: number;
  flip?: boolean;
  opacity?: number;
}) {
  // Flipped, it's mirrored in the same box.
  const rows = 'rows' in art ? art.rows : art;
  const ox = 'rows' in art ? art.ox : 0;
  const oy = 'rows' in art ? art.oy : 0;
  return (
    <g
      transform={`translate(${x - ox * scale} ${y - oy * scale})${scale !== 1 ? ` scale(${scale})` : ''}`}
      shapeRendering="crispEdges"
      opacity={opacity}
    >
      {pixelRuns(rows, colors, flip).map((r) => (
        <rect key={`${r.x},${r.y}`} x={r.x} y={r.y} width={r.w} height={1} fill={colors[r.ch]} />
      ))}
    </g>
  );
}

/**
 * The mock-ups' chunky hiker in the hiker's color, at the mock-ups' (x, y):
 * the hat brim's left edge. `flip` faces them the other way.
 */
export function PixelHiker({
  hiker,
  x,
  y,
  armUp = false,
  scale = 1,
  flip = false,
  opacity,
}: {
  hiker: Pick<MinigameHiker, 'color' | 'colorId'>;
  x: number;
  y: number;
  armUp?: boolean;
  scale?: number;
  flip?: boolean;
  opacity?: number;
}) {
  // An animated party color moves (58-hikers-unlocks-and-crafters.md, section 19).
  const color = useMinigameColor(hiker);
  return (
    <PixelSprite
      art={CHUNKY_HIKER[armUp ? 'armUp' : 'armDown']}
      colors={hikerColors(color)}
      x={x}
      y={y}
      scale={scale}
      flip={flip}
      {...(opacity !== undefined ? { opacity } : {})}
    />
  );
}
