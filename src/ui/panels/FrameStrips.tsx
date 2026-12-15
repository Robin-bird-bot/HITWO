/**
 * The strips beside the party frames (42-phase-12e.md, section 1): a paper
 * strip slides out to the right of a hiker's frame with the source on a tag
 * and a chip per thing, then the chips fly into the frame (gains) or the strip
 * fades (losses). Several for one hiker queue; different hikers' show at the
 * same time. Hovering one keeps it open.
 */
import { useEffect, useRef, useState, type RefObject } from 'react';
import { sfx } from '../../audio/engine';
import { BALANCE } from '../../config/balance';
import type { GameState, HikerId } from '../../engine';
import { hikerColor } from '../../content/characters';
import { Icon } from '../icons/Icon';
import { useReducedMotion } from '../app/useReducedMotion';
import { stripHoldMs, stripsFrom, type Strip } from './gainStrips';
import styles from './FrameStrips.module.css';

const S = BALANCE.ui.strips;

interface Shown extends Strip {
  /** 'in' while it holds, 'out' while its chips fly in or it fades. */
  stage: 'in' | 'out';
  /** Beside its frame, in stage pixels. */
  top: number;
}

/** New strips from the log, queued per hiker. Starts from the log as it is (no replays on load). */
function useStripQueue(state: GameState) {
  const seen = useRef(state.log.at(-1)?.id ?? -1);
  const [queue, setQueue] = useState<Strip[]>([]);
  useEffect(() => {
    const fresh = state.log.filter((e) => e.id > seen.current);
    if (!fresh.length) return;
    seen.current = fresh.at(-1)!.id;
    const strips = stripsFrom(state, fresh);
    if (strips.length) setQueue((q) => [...q, ...strips]);
  }, [state]);
  return [queue, setQueue] as const;
}

export function FrameStrips({
  state,
  column,
  left,
}: {
  state: GameState;
  /** The frames' column: each frame is found by `data-frame` inside it. */
  column: RefObject<HTMLElement | null>;
  /** Where the strips start across, stage px (the phone layout's strip is narrower: 70, section 4). */
  left?: number;
}) {
  const reduced = useReducedMotion();
  const [queue, setQueue] = useStripQueue(state);
  const [shown, setShown] = useState<Shown[]>([]);
  const [hover, setHover] = useState<string | null>(null);

  // Each hiker's next strip comes up once their last is gone, a moment apart.
  useEffect(() => {
    const busy = new Set(shown.map((s) => s.hikerId));
    const next = queue.filter(
      (s, i) => !busy.has(s.hikerId) && queue.findIndex((o) => o.hikerId === s.hikerId) === i,
    );
    if (!next.length) return;
    /** Where a hiker's frame is, under the column's scroll. */
    const topOf = (id: HikerId): number => {
      const col = column.current;
      const el = col?.querySelector<HTMLElement>(`[data-frame="${id}"]`);
      return col && el ? col.offsetTop + el.offsetTop - col.scrollTop : 0;
    };
    const t = window.setTimeout(
      () => {
        setQueue((q) => q.filter((s) => !next.includes(s)));
        setShown((all) => [
          ...all,
          ...next.map((s) => ({ ...s, stage: 'in' as const, top: topOf(s.hikerId) })),
        ]);
        for (const s of next) {
          if (s.loss) continue;
          sfx('shuffle.slide', { volume: 0.4 });
          s.chips.forEach((_, i) =>
            sfx('mg.tick', { volume: 0.3, delay: 0.12 + i * (S.perChipMs / 1000) }),
          );
        }
      },
      shown.length ? S.gapMs : 0,
    );
    return () => window.clearTimeout(t);
  }, [queue, shown, setQueue, column]);

  // Each holds, then goes out, then is gone. A hovered one waits.
  useEffect(() => {
    const timers = shown.map((s) => {
      if (s.key === hover) return 0;
      const ms = s.stage === 'in' ? stripHoldMs(s) : reduced ? 0 : S.outMs;
      return window.setTimeout(() => {
        setShown((all) =>
          s.stage === 'in'
            ? all.map((x) => (x.key === s.key ? { ...x, stage: 'out' } : x))
            : all.filter((x) => x.key !== s.key),
        );
      }, ms);
    });
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [shown, hover, reduced]);

  const colorOf = (id: HikerId) => {
    const h = state.hikers.find((x) => x.id === id);
    return h ? hikerColor(h) : undefined;
  };
  return (
    <div
      className={styles.layer}
      aria-live="polite"
      style={left === undefined ? undefined : { left }}
    >
      {shown.map((s) => (
        <div
          key={s.key}
          className={styles.strip}
          data-loss={s.loss || undefined}
          data-stage={s.stage}
          style={{ top: s.top + 10 }}
          onPointerEnter={() => setHover(s.key)}
          onPointerLeave={() => setHover((h) => (h === s.key ? null : h))}
        >
          <span
            className={styles.tag}
            style={s.loss ? undefined : { background: colorOf(s.hikerId) }}
          >
            {s.source}
          </span>
          {s.chips.map((c, i) => (
            <span
              key={c.key}
              className={styles.chip}
              data-no-room={c.noRoom || undefined}
              style={{ '--i': i } as React.CSSProperties}
              title={c.name}
            >
              {c.image ? (
                <img src={c.image} alt="" />
              ) : c.icon ? (
                <Icon name={c.icon} size={24} strokeWidth={2.5} />
              ) : (
                <span className={styles.dot} />
              )}
              <b className={styles.badge}>
                {c.noRoom ? '' : c.count > 0 ? '+' : '−'}
                {Math.abs(c.count)}
              </b>
              {c.noRoom && <small>No room</small>}
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}
