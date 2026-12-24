/**
 * Planned moves on the map (87-online-co-op.md, sections 4.3 and 4.6), on
 * every device as they're planned: the arrow and cost chip of a real move,
 * dotted, in the player's color, with a WAITING tag. A hiker another player
 * has been asked for has a grey one, with their name and REQUESTED. A player
 * takes their own back with its ✕.
 */
import { useId, type CSSProperties } from 'react';
import type { GameState, Section, TileId } from '../../../engine';
import { ownerOf } from '../../../engine/coop';
import { usePlacer } from '../../map/illustrated/geometryContext';
import { HEX } from '../../map/mapLayout';
import { WAITING_TAG } from '../onlineWords';
import { meOf, planMarks, type PlanMark } from '../trail';
import styles from './onlineHike.module.css';

const GREY = '#b9b3a4';

export function PlanArrows({
  state,
  section,
  onCancel,
}: {
  state: GameState;
  section: Section;
  onCancel(mark: PlanMark): void;
}) {
  const place = usePlacer(section);
  const id = `plan-head-${useId().replaceAll(':', '')}`;
  const marks = planMarks(state);
  if (!marks.length) return null;
  const me = meOf(state);
  const at = (tileId: TileId) => {
    const t = section.tiles[tileId];
    return t ? place.center(t) : null;
  };
  // Tags of moves to one tile stack under it.
  const byTile = new Map<TileId, PlanMark[]>();
  for (const m of marks) byTile.set(m.to, [...(byTile.get(m.to) ?? []), m]);
  // Two arrows along one line sit side by side.
  const side = new Map<string, number>();
  return (
    <>
      <svg className={styles.plans} width="1" height="1" aria-hidden="true" data-plans="">
        {marks.map((m, i) => {
          const a = at(m.from);
          const b = at(m.to);
          if (!a || !b) return null;
          const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
          const n = side.get(`${m.from}>${m.to}`) ?? 0;
          side.set(`${m.from}>${m.to}`, n + 1);
          const off = (n % 2 ? -1 : 1) * Math.ceil(n / 2) * 12;
          const [ux, uy] = [(b.x - a.x) / len, (b.y - a.y) / len];
          const p = (d: number) => ({ x: a.x + ux * d - uy * off, y: a.y + uy * d + ux * off });
          const from = p(Math.min(34, len / 4));
          const to = p(Math.max(len - 34, len / 2));
          const color = m.color ?? GREY;
          return (
            <g key={m.key} data-plan={m.key} data-asked={m.asked ? '' : undefined}>
              <marker
                id={`${id}-${i}`}
                viewBox="0 0 10 10"
                refX="6"
                refY="5"
                markerWidth="4.6"
                markerHeight="4.6"
                orient="auto"
              >
                <path d="M0 0 L10 5 L0 10 z" fill={color} stroke="#2b2520" strokeWidth="0.8" />
              </marker>
              <line className={styles.planEdge} x1={from.x} y1={from.y} x2={to.x} y2={to.y} />
              <line
                className={styles.planLine}
                x1={from.x}
                y1={from.y}
                x2={to.x}
                y2={to.y}
                stroke={color}
                markerEnd={`url(#${id}-${i})`}
              />
            </g>
          );
        })}
      </svg>
      {[...byTile].map(([tileId, list]) => {
        const c = at(tileId);
        if (!c) return null;
        return (
          <div
            key={tileId}
            className={styles.planTags}
            style={{ left: c.x, top: c.y + HEX.h / 2 - 10 }}
          >
            {list.map((m) => (
              <Tag
                key={m.key}
                mark={m}
                onCancel={
                  !m.asked && ownerOf(state, m.hikers[0]!) === me ? () => onCancel(m) : undefined
                }
                names={m.hikers
                  .map((h) => state.hikers.find((x) => x.id === h)?.name ?? h)
                  .join(', ')}
              />
            ))}
          </div>
        );
      })}
    </>
  );
}

function Tag({
  mark,
  names,
  onCancel,
}: {
  mark: PlanMark;
  names: string;
  onCancel?: (() => void) | undefined;
}) {
  return (
    <div
      className={styles.planTag}
      data-asked={mark.asked ? '' : undefined}
      style={{ '--c': mark.color ?? GREY } as CSSProperties}
    >
      <b>{mark.asked ?? WAITING_TAG}</b>
      {mark.cost && <span>{mark.cost}</span>}
      {onCancel && (
        <button
          type="button"
          aria-label={`Cancel ${names}’s planned move`}
          data-sound="cancel"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            onCancel();
          }}
        >
          ✕
        </button>
      )}
    </div>
  );
}
