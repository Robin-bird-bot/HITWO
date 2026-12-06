/**
 * Incoming Bike!'s moving pieces as crisp SVG pixels, in scene units
 * (50-gallery-mode-fixes-and-new-looks.md, section 10): the pines, a biker
 * and its dust, the key bubble with its rings, the hiker from behind, and the
 * hearts. Positions come from `art.ts`.
 */
import { SHAPES, type ShapeId } from '../../../minigames/incomingBike/shapes';
import { LCD_GREENS, MISTAKE_RED } from '../../../minigames/palette';
import { PixelSprite } from '../shell/PixelSprite';
import { ellipseRows, lineCells, ringRows, rrectRows } from '../shell/pixelShapes';
import {
  BIKER,
  BIKER_COLORS,
  BUBBLE_H,
  backColors,
  bikerAt,
  bubbleWidth,
  dustAt,
  HEART,
  HEART_OFF,
  HEART_ON,
  HEART_Y,
  heartXs,
  HIKER_BACK,
  innerRing,
  PINE_TRUNK_COLOR,
  pinePath,
  pinesAt,
  pineTrunk,
  RING_TRAVEL,
  type BikePlace,
} from './art';

const G = LCD_GREENS;

/** The rows of pines, `shift` rows nearer than the mock-up's. */
export function Pines({ shift }: { shift: number }) {
  return (
    <g shapeRendering="crispEdges">
      {pinesAt(shift).map((p, k) => (
        <g key={k} transform={`translate(${p.x} ${p.base})`}>
          <path d={pinePath(p.h)} fill={p.color} />
          <rect width={1} height={pineTrunk(p.h)} fill={PINE_TRUNK_COLOR} />
        </g>
      ))}
    </g>
  );
}

/** A biker riding at the hiker, with the dust off their wheel (`dust` 0: all of it). */
export function Biker({ place, dust }: { place: BikePlace; dust: number }) {
  const { x, y } = bikerAt(place);
  return (
    <g>
      <PixelSprite art={BIKER} colors={BIKER_COLORS} x={x} y={y} scale={place.scale} />
      <g shapeRendering="crispEdges">
        {dustAt(place, dust).map((d, k) => (
          <rect key={k} x={d.x} y={d.y} width={d.w} height={d.h} fill={G[9]} />
        ))}
      </g>
    </g>
  );
}

/** A shape to draw (on a phone), in a 12 × 12 box (a loop as a circle). */
function ShapeIcon({ id }: { id: ShapeId }) {
  if (id === 'loop') return <circle cx={6} cy={6} r={4} />;
  const step: Record<number, [number, number]> = {
    0: [1, 0],
    1: [1, 1],
    2: [0, 1],
    3: [-1, 1],
    4: [-1, 0],
    6: [0, -1],
    7: [1, -1],
  };
  const pts: [number, number][] = [[0, 0]];
  for (const d of SHAPES[id]) {
    const [x, y] = pts.at(-1)!;
    const [dx, dy] = step[d]!;
    pts.push([x + dx, y + dy]);
  }
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const w = Math.max(1, Math.max(...xs) - Math.min(...xs));
  const h = Math.max(1, Math.max(...ys) - Math.min(...ys));
  const k = 8 / Math.max(w, h);
  const ox = 6 - ((Math.max(...xs) + Math.min(...xs)) / 2) * k;
  const oy = 6 - ((Math.max(...ys) + Math.min(...ys)) / 2) * k;
  return <polyline points={pts.map(([x, y]) => `${ox + x * k},${oy + y * k}`).join(' ')} />;
}

/** What a keycap says. */
const KEY_LABEL: Readonly<Record<string, string>> = {
  ArrowUp: '↑',
  ArrowDown: '↓',
  ArrowLeft: '←',
  ArrowRight: '→',
};

/** Every other pixel of a ring: the ring before it starts closing (Binoculars). */
const dotted = (rows: readonly string[]) =>
  rows.map((row, j) => [...row].map((ch, i) => ((i + j) % 2 ? '.' : ch)).join(''));

/**
 * The key bubble over a biker (the mock-up's): its keys (or shapes) in a
 * light bubble, a fixed ring round it, and the closing ring outside that, in
 * the hiker's color, `left` of the way out (1 as it starts, 0 closed).
 * Before it starts (Binoculars) the ring is dotted. Pressed keys dim; a
 * crossed-out key (don't press it) has a red line through it.
 */
export function KeyBubble({
  cx,
  cy,
  signs,
  done,
  crossed,
  left,
  waiting,
  color,
}: {
  cx: number;
  cy: number;
  signs: readonly string[];
  done: number;
  crossed: boolean;
  left: number;
  waiting: boolean;
  color: string;
}) {
  const n = signs.length;
  const w = bubbleWidth(n);
  const x0 = cx - Math.floor(w / 2);
  const y0 = cy - BUBBLE_H / 2;
  const inner = innerRing(n);
  const r = Math.round(inner + RING_TRAVEL * Math.max(0, Math.min(1, left)));
  return (
    <g data-bubble={signs.join(' ')}>
      <PixelSprite art={ringRows(inner)} colors={{ o: G[1] }} x={cx - inner} y={cy - inner} />
      {waiting ? (
        <PixelSprite art={dotted(ringRows(r))} colors={{ o: G[1] }} x={cx - r} y={cy - r} />
      ) : (
        <g data-ring={r}>
          <PixelSprite art={ringRows(r)} colors={{ o: G[1] }} x={cx - r} y={cy - r} />
          <PixelSprite art={ringRows(r - 1)} colors={{ o: color }} x={cx - r + 1} y={cy - r + 1} />
        </g>
      )}
      <PixelSprite art={rrectRows(w, BUBBLE_H, 3)} colors={{ f: G[9], o: G[1] }} x={x0} y={y0} />
      {signs.map((sign, k) => {
        const kx = cx - 6 * (n - 1) + 12 * k;
        const ink = k < done ? G[6]! : G[1]!;
        return sign in SHAPES || sign === 'loop' ? (
          <g
            key={k}
            transform={`translate(${kx - 6} ${cy - 6})`}
            fill="none"
            stroke={ink}
            strokeWidth={1.4}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <ShapeIcon id={sign as ShapeId} />
          </g>
        ) : (
          <text
            key={k}
            x={kx}
            y={cy + 3}
            fontSize={8}
            textAnchor="middle"
            fill={ink}
            fontFamily="var(--font-pixel)"
          >
            {KEY_LABEL[sign] ?? sign.toUpperCase()}
          </text>
        );
      })}
      {crossed && (
        <g shapeRendering="crispEdges" data-crossed="true">
          {lineCells(x0 + 3, y0 + 3, x0 + w - 5, y0 + BUBBLE_H - 4).map(([x, y]) => (
            <rect key={`${x},${y}`} x={x} y={y} width={2} height={1} fill={MISTAKE_RED} />
          ))}
        </g>
      )}
    </g>
  );
}

/** The hiker from behind, in their color, with their shadow on the trail under them. */
export function BackHiker({
  color,
  x,
  y,
  shadowX,
}: {
  color: string;
  x: number;
  y: number;
  shadowX: number;
}) {
  return (
    <g>
      <PixelSprite art={ellipseRows(23, 7)} colors={{ f: G[7] }} x={shadowX - 4} y={186} />
      <PixelSprite art={HIKER_BACK} colors={backColors(color)} x={x} y={y} />
    </g>
  );
}

/** The hiker playing now's hearts, top right: `left` lit of `total`. */
export function Hearts({ total, left }: { total: number; left: number }) {
  return (
    <>
      {heartXs(total).map((x, k) => (
        <PixelSprite
          key={k}
          art={HEART}
          colors={k < left ? HEART_ON : HEART_OFF}
          x={x}
          y={HEART_Y}
        />
      ))}
    </>
  );
}
