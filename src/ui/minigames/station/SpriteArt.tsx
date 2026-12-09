/**
 * The stations' pixel art pieces (57-minigame-changes.md, section 2.4): the
 * baked floor layer over the station's cells, and one sprite off the sheet.
 */
import { BALANCE } from '../../../config/balance';
import { CELL_PX } from '../../../minigames/station/art';
import type { Plan } from '../../../minigames/station/plan';
import type { StationSprites } from './stationSprites';

const ST = BALANCE.minigames.station;

const PIXELATED = { imageRendering: 'pixelated' } as const;

/** The baked floor layer over the station's cells. */
export function FloorLayer({
  plan,
  href,
  x,
  y,
}: {
  plan: Plan;
  href: string;
  x: number;
  y: number;
}) {
  return (
    <image
      href={href}
      x={x}
      y={y}
      width={plan.cols * ST.cell}
      height={plan.rows * ST.cell}
      preserveAspectRatio="none"
      style={PIXELATED}
    />
  );
}

/** One sprite off the sheet at a spot (scene units), 1 art pixel to a scene unit at 8-unit cells. */
export function Sprite({
  sprites,
  name,
  x,
  y,
  opacity,
}: {
  sprites: StationSprites;
  name: string;
  x: number;
  y: number;
  opacity?: number;
}) {
  const b = sprites.atlas[name];
  if (!b) return null;
  const k = ST.cell / CELL_PX;
  return (
    <svg
      x={x}
      y={y}
      width={b.w * k}
      height={b.h * k}
      viewBox={`${b.x} ${b.y} ${b.w} ${b.h}`}
      preserveAspectRatio="none"
      overflow="hidden"
      {...(opacity !== undefined && opacity < 1 ? { opacity } : {})}
    >
      <image href={sprites.url} width={sprites.width} height={sprites.height} style={PIXELATED} />
    </svg>
  );
}
