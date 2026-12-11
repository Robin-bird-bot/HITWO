/**
 * Incoming Bike!'s moving pieces as crisp SVG pixels, in scene units
 * (50-gallery-mode-fixes-and-new-looks.md, section 10): the pines, a biker
 * and its dust, the key bubble with its rings, the hiker from behind, and the
 * hearts. Positions come from `art.ts`.
 */
import {
  DOUBLE_TAP,
  isGestureSign,
  type GestureSign,
} from '../../../minigames/incomingBike/gestures';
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

/**
 * A phone's gesture in a 12 × 12 box (60 §8.4, the mock-up
 * `biker-phone-bubbles.png`): a swipe's arrow with two motion lines behind
 * its tail, or the double tap's target.
 */
function GestureIcon({ sign, ink }: { sign: GestureSign; ink: string }) {
  if (sign === DOUBLE_TAP)
    return (
      <g>
        <circle cx={6} cy={6} r={4.6} fill="none" stroke={ink} strokeWidth={1.3} />
        <circle cx={6} cy={6} r={2.4} fill={ink} />
      </g>
    );
  const turn = { up: 0, right: 90, down: 180, left: 270 }[sign];
  return (
    <g transform={`rotate(${turn} 6 6)`} fill={ink} shapeRendering="crispEdges">
      <path d="M6 0.5 10.5 5H7.5V8.5H4.5V5H1.5Z" />
      <rect x={4.5} y={9.5} width={3} height={0.9} />
      <rect x={4.5} y={11} width={3} height={0.9} />
    </g>
  );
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
 * The key bubble over a biker (the mock-up's): its keys (or a phone's
 * gestures: swipes, a double tap, swipes in a row numbered under them) in a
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
  // The double tap's target takes two places (its 2X beside it).
  const double = signs.length === 1 && signs[0] === DOUBLE_TAP;
  const n = double ? 2 : signs.length;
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
        return isGestureSign(sign) ? (
          <g key={k} transform={`translate(${kx - 6} ${cy - 6})`} data-gesture={sign}>
            <GestureIcon sign={sign} ink={ink} />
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
      {double && (
        <text
          x={cx + 6}
          y={cy + 3}
          fontSize={7}
          textAnchor="middle"
          fill={G[1]}
          fontFamily="var(--font-pixel)"
        >
          2X
        </text>
      )}
      {/* Swipes in a row: numbered 1 2 (3) under them, in order. */}
      {signs.length > 1 &&
        signs.map((_, k) => (
          <text
            key={`n${k}`}
            x={cx - 6 * (n - 1) + 12 * k}
            y={cy + BUBBLE_H / 2 + 7}
            fontSize={6}
            textAnchor="middle"
            fill={k < done ? G[6] : G[1]}
            fontFamily="var(--font-pixel)"
            data-order={k + 1}
          >
            {k + 1}
          </text>
        ))}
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
