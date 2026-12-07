/**
 * How Hard?'s trail map (54-difficulty-storm-and-food.md, section 5.3): the
 * land in one of three looks, the three trails from the trailhead to the
 * summit, and the picked one solid in its level's color with its start.
 *
 * Switching the length slides the start along the trail; switching levels
 * draws the new trail in from its start. Both are instant with reduced motion.
 */
import { useLayoutEffect, useRef } from 'react';
import { BALANCE } from '../../config/balance';
import { DIFFICULTY, type HikeLength } from '../../config/difficulty';
import {
  MAP_AREAS,
  MAP_SIZE,
  MAP_TRAILS,
  NORMAL_START,
  SUMMIT,
  TRAILHEAD,
  TRAIL_TAGS,
  type MapTrailId,
} from '../../content/howHardTrails';
import type { TrailMapLook } from '../app/lookSettings';
import { MarkShape } from './LevelMark';
import { pathOf, startIndex, trailMapImage } from './trailPaths';

const T = BALANCE.ui.howHard;
const IDS: readonly MapTrailId[] = ['easy', 'medium', 'hard'];
const CREAM = '#FFF8EA';
const INK = '#2B2520';

interface Props {
  picked: MapTrailId;
  length: HikeLength;
  look: TrailMapLook;
  reduced: boolean;
}

export function TrailMap({ picked, length, look, reduced }: Props) {
  const bold = look !== 'painted';
  const { width: W, height: H } = MAP_SIZE;
  const words = bold ? { fill: '#4A3A2A', stroke: CREAM } : { fill: CREAM, stroke: '#2B3A2A' };
  const others = IDS.filter((id) => id !== picked);
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      width="100%"
      style={{ display: 'block' }}
      role="img"
      aria-label={`Trail map: the ${DIFFICULTY[picked].name} trail${startIndex(picked, length) ? ', starting in Biome 2' : ''}`}
    >
      <image href={trailMapImage(look)} x={0} y={0} width={W} height={H} />
      {MAP_AREAS.map((a) => (
        <text
          key={a.text}
          x={a.at[0]}
          y={a.at[1]}
          textAnchor="middle"
          fill={words.fill}
          stroke={words.stroke}
          strokeWidth={3}
          paintOrder="stroke"
          style={{ font: '700 12px var(--font-body)', letterSpacing: 2.5 }}
        >
          {a.text}
        </text>
      ))}
      {others.map((id) => (
        <OtherTrail key={id} id={id} bold={bold} />
      ))}
      <PickedTrail key={picked} id={picked} length={length} bold={bold} reduced={reduced} />
      <text
        x={TRAILHEAD[0] - 52}
        y={TRAILHEAD[1] + 46}
        fill={words.fill}
        stroke={words.stroke}
        strokeWidth={3}
        paintOrder="stroke"
        style={{ font: '700 11px var(--font-body)', letterSpacing: 2 }}
      >
        TRAILHEAD
      </text>
      <path
        d={`M${SUMMIT[0]},${SUMMIT[1]} V${SUMMIT[1] - 30} l18,5 l-18,6`}
        fill="#C1502E"
        stroke={INK}
        strokeWidth={2}
        strokeLinejoin="round"
      />
      <circle cx={SUMMIT[0]} cy={SUMMIT[1]} r={5} fill={INK} />
      <text
        x={852}
        y={58}
        textAnchor="end"
        fill={words.fill}
        stroke={words.stroke}
        strokeWidth={3}
        paintOrder="stroke"
        style={{ font: '700 12px var(--font-body)', letterSpacing: 2 }}
      >
        THE SUMMIT
      </text>
    </svg>
  );
}

/** A trail not picked: grey dots and a grey tag. */
function OtherTrail({ id, bold }: { id: MapTrailId; bold: boolean }) {
  const d = pathOf(id);
  return (
    <g>
      {!bold && (
        <path
          d={d}
          fill="none"
          stroke={CREAM}
          strokeOpacity={0.55}
          strokeWidth={7}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      <path
        d={d}
        fill="none"
        stroke={bold ? '#9C8C74' : '#8E8778'}
        strokeWidth={bold ? 5 : 4}
        strokeDasharray={bold ? '0.1 9' : '0.1 8'}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <TrailTag id={id} fill="#8E8778" bold={bold} on={false} />
    </g>
  );
}

/**
 * The picked trail: dotted in its color before the start, solid after it,
 * with the start marker and YOU START HERE. A new trail draws itself in; a
 * new length slides the start.
 */
function PickedTrail({
  id,
  length,
  bold,
  reduced,
}: {
  id: MapTrailId;
  length: HikeLength;
  bold: boolean;
  reduced: boolean;
}) {
  const color = DIFFICULTY[id].color;
  const d = pathOf(id);
  const lead =
    NORMAL_START[id] > 0 ? pathOf(id, MAP_TRAILS[id].slice(0, NORMAL_START[id] + 1)) : null;
  const fullRef = useRef<SVGPathElement>(null);
  const leadRef = useRef<SVGPathElement>(null);
  const casingRef = useRef<SVGPathElement>(null);
  const lineRef = useRef<SVGPathElement>(null);
  const markerRef = useRef<SVGGElement>(null);
  // Where the solid part starts (along the trail), and how much of the rest is drawn in (0 to 1).
  const now = useRef<{ start: number; drawn: number } | null>(null);

  // The solid line and the marker are set here, straight on the SVG, before each paint.
  useLayoutEffect(() => {
    const full = fullRef.current;
    const total = full?.getTotalLength?.() ?? 4000;
    const show = (start: number, drawn: number) => {
      now.current = { start, drawn };
      for (const el of [casingRef.current, lineRef.current]) {
        el?.setAttribute(
          'stroke-dasharray',
          `${Math.max(0.01, (total - start) * drawn)} ${total * 2}`,
        );
        el?.setAttribute('stroke-dashoffset', String(-start));
      }
      const at = full?.getPointAtLength?.(start) ?? { x: TRAILHEAD[0], y: TRAILHEAD[1] };
      markerRef.current?.setAttribute('transform', `translate(${at.x},${at.y})`);
    };
    const target = startIndex(id, length) > 0 ? (leadRef.current?.getTotalLength?.() ?? 0) : 0;
    const was = now.current;
    if (reduced) {
      show(target, 1);
      return;
    }
    // A new trail starts at its start and draws in; a new length slides the start.
    const s0 = was ? was.start : target;
    const d0 = was ? was.drawn : 0;
    const ms = (was ? T.slideSec : T.drawInSec) * 1000;
    show(s0, d0);
    const t0 = performance.now();
    let raf = 0;
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / ms);
      const e = 1 - (1 - k) ** 3;
      show(s0 + (target - s0) * e, d0 + (1 - d0) * e);
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [id, length, reduced]);

  return (
    <g>
      {lead && <path ref={leadRef} d={lead} fill="none" stroke="none" />}
      {/* the whole trail dotted in its color: what's before the start stays dotted */}
      <path
        d={d}
        fill="none"
        stroke={CREAM}
        strokeOpacity={0.6}
        strokeWidth={7}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        ref={fullRef}
        d={d}
        fill="none"
        stroke={color}
        strokeOpacity={0.75}
        strokeWidth={4.5}
        strokeDasharray="0.1 8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* the solid part: its dashes are set by the effect above */}
      <path
        ref={casingRef}
        d={d}
        fill="none"
        stroke={CREAM}
        strokeWidth={10}
        strokeLinecap="round"
        strokeLinejoin="round"
        visibility={bold ? 'hidden' : undefined}
      />
      <path
        ref={lineRef}
        d={d}
        fill="none"
        stroke={color}
        strokeWidth={bold ? 7 : 5.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <TrailTag id={id} fill={color} bold={bold} on />
      <g ref={markerRef}>
        <circle r={11} fill={CREAM} stroke={INK} strokeWidth={2} />
        <MarkShape level={id} x={0} y={0} s={6} fill={color} />
        <g transform="translate(14,-36)">
          <rect width={118} height={20} rx={3} fill={INK} />
          <text
            x={59}
            y={14}
            textAnchor="middle"
            fill="#FFF6E4"
            style={{ font: '400 11px var(--font-pixel)', letterSpacing: 1.5 }}
          >
            YOU START HERE
          </text>
        </g>
      </g>
    </g>
  );
}

/** A trail's tag: a pointed banner (painted), or a square sign with the name beside it (bold). */
function TrailTag({
  id,
  fill,
  bold,
  on,
}: {
  id: MapTrailId;
  fill: string;
  bold: boolean;
  on: boolean;
}) {
  const [x, y] = TRAIL_TAGS[id];
  const name = DIFFICULTY[id].name;
  if (bold) {
    return (
      <g opacity={on ? 1 : 0.8}>
        <rect
          x={x - 15}
          y={y - 15}
          width={30}
          height={30}
          rx={4}
          fill={fill}
          stroke={CREAM}
          strokeWidth={2.5}
        />
        <MarkShape level={id} x={x} y={y} s={7.5} fill={CREAM} />
        <text
          x={x + 22}
          y={y + 6}
          fill={on ? INK : '#6E5A44'}
          stroke={CREAM}
          strokeWidth={4}
          paintOrder="stroke"
          style={{ font: '400 17px var(--font-slab)' }}
        >
          {name}
        </text>
      </g>
    );
  }
  const text = name.toUpperCase();
  const w = text.length * 8.6 + 40;
  const h = 22;
  const pts = [
    [x - w / 2, y],
    [x - w / 2 + 9, y - h / 2],
    [x + w / 2 - 9, y - h / 2],
    [x + w / 2, y],
    [x + w / 2 - 9, y + h / 2],
    [x - w / 2 + 9, y + h / 2],
  ]
    .map((p) => p.join(','))
    .join(' ');
  return (
    <g opacity={on ? 1 : 0.72}>
      <polygon points={pts} fill={fill} stroke={CREAM} strokeWidth={2} />
      <MarkShape level={id} x={x - w / 2 + 20} y={y} s={5} fill={CREAM} />
      <text
        x={x + 8}
        y={y + 4.5}
        textAnchor="middle"
        fill={CREAM}
        style={{ font: '700 12px var(--font-body)', letterSpacing: 1.2 }}
      >
        {text}
      </text>
    </g>
  );
}
