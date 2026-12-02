/**
 * How a path looks on the illustrated map (Phase 10.5, section 7; gen11.py →
 * path_svg), as SVG stroke layers in world pixels:
 *
 * - a soft cream track under every path (wider and stronger under paved);
 * - unwalked: gray, dashed for normal, dotted for steep, muddy and rough,
 *   solid for paved;
 * - walked: the first walker's party color, 15% wider, with a thin dark
 *   outline. A walked normal path turns solid; dotted ones stay dotted, so
 *   their cost still shows; paved stays solid.
 */
import { MAP_STYLE, u } from '../../../config/mapStyle';
import type { LineKind } from '../../../engine';

export interface PathStroke {
  color: string;
  width: number;
  opacity?: number;
  dash?: string;
  cap: 'round' | 'butt';
}

const P = MAP_STYLE.paths;

export const isDotted = (kind: LineKind) =>
  kind === 'steep' || kind === 'muddy' || kind === 'rough';

/**
 * The Marshland's boardwalk (43-phase-12f.md, section 7), for a paved path:
 * a shadow on the ground, posts out to each side, a dark plank bed, the
 * planks laid across it with a little grain, and nails. Walked: a thin line
 * of the walker's color down the middle.
 */
function boardwalkStrokes(walker: string | undefined): PathStroke[] {
  const B = P.boardwalk;
  const k = u(1);
  const d = ([a, b]: readonly [number, number]) => `${(a * k).toFixed(1)} ${(b * k).toFixed(1)}`;
  return [
    { color: B.shadow, opacity: B.shadowOpacity, width: B.shadowWidth * k, cap: 'butt' },
    { color: B.post, width: B.postWidth * k, dash: d(B.postDash), cap: 'butt' },
    { color: B.bed, width: B.bedWidth * k, cap: 'butt' },
    { color: B.plank, width: B.plankWidth * k, dash: d(B.plankDash), cap: 'butt' },
    { color: B.grain, opacity: 0.8, width: B.grainWidth * k, dash: d(B.grainDash), cap: 'butt' },
    { color: B.nail, opacity: 0.55, width: 1.4 * k, dash: d(B.nailDash), cap: 'butt' },
    ...(walker
      ? [{ color: walker, opacity: 0.95, width: B.walkedWidth * k, cap: 'round' as const }]
      : []),
  ];
}

export function pathStrokes(
  kind: LineKind,
  walker: string | undefined,
  routes = false,
  /** The section's biome draws paved paths as boardwalks (the Marshland). */
  boardwalk = false,
): PathStroke[] {
  const k = u(1);
  if (kind === 'paved' && boardwalk) return boardwalkStrokes(walker);
  if (kind === 'paved') {
    return [
      {
        color: P.track.color,
        opacity: P.pavedTrack.opacity,
        width: P.pavedTrack.width * k,
        cap: 'round',
      },
      ...(walker
        ? [
            {
              color: P.outline.color,
              opacity: 0.45,
              width: (P.pavedWidth + 2.3) * k,
              cap: 'round' as const,
            },
          ]
        : []),
      { color: walker ?? P.gray, width: P.pavedWidth * k, cap: 'round' },
    ];
  }
  const dotted = isDotted(kind);
  const dash = dotted
    ? `0.1 ${(P.dotGap * k).toFixed(1)}`
    : walker
      ? undefined
      : `${(P.dash[0] * k).toFixed(1)} ${(P.dash[1] * k).toFixed(1)}`;
  const width = (dotted ? P.dotWidth : P.width) * k * (walker ? 1 + P.walkedWider : 1);
  const cap = dotted || walker ? 'round' : 'butt';
  return [
    {
      color: P.track.color,
      opacity: routes ? 0.25 : P.track.opacity,
      width: P.track.width * k,
      cap: 'round',
    },
    ...(walker
      ? [
          {
            color: P.outline.color,
            opacity: P.outline.opacity,
            width: width + P.outline.extra * k,
            ...(dash ? { dash } : {}),
            cap,
          } as PathStroke,
        ]
      : []),
    { color: walker ?? P.gray, width, ...(dash ? { dash } : {}), cap },
  ];
}
