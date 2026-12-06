/**
 * The Team Builder (49-tutorial-gallery-and-rewards.md, section 4.2): a
 * parchment window over Hiker Select.
 *
 * - **Top:** YOUR TEAM's four big spots (a blank spot is any class) and PICK
 *   MY TEAM.
 * - **Middle:** PRE-MADE and CUSTOM, four lineups each. Clicking a lineup
 *   rings it and copies it into the big spots (they follow it while it's
 *   ringed).
 * - **Bottom:** the 20 classes. Drag one onto any spot; drag a spot's card off
 *   (or its ×) to empty it. A spot's card dropped on another spot moves there.
 * - Pre-made lineups go back when the window closes; custom ones are kept on
 *   the pass as they change. × or Esc changes nothing else.
 */
import { useState, type CSSProperties } from 'react';
import { CLASS_COLORS, CLASS_NAMES } from '../../content/classes';
import { CLASS_IDS, type ClassId } from '../../engine/types';
import { useDrag, useDrop, type DropProps } from '../drag/drag';
import { ParchWindow } from '../parchment/ParchWindow';
import parch from '../parchment/parchment.module.css';
import { Glyph } from '../trails/classGlyphs';
import { CLASS_GLYPHS } from '../trails/glyphPaths';
import {
  CUSTOM_NAMES,
  dropClass,
  editBuilder,
  openBuilder,
  PREMADE_NAMES,
  ringRow,
  yoursOf,
  type BuilderState,
  type Lineup,
  type TeamBuilds,
} from './teamBuilder';
import { inkOn } from './teamColors';
import styles from './TeamBuilder.module.css';

type Size = 'big' | 'small' | 'strip';

/** A class card: its color, glyph and name. */
function ClassCard({ cls, size }: { cls: ClassId; size: Size }) {
  const color = CLASS_COLORS[cls];
  return (
    <span
      className={`${styles.card} ${styles[size]}`}
      style={{ '--c': color, '--ink': inkOn(color) } as CSSProperties}
    >
      <Glyph
        path={CLASS_GLYPHS[cls]}
        size={size === 'big' ? 56 : size === 'strip' ? 22 : 20}
        strokeWidth={size === 'big' ? 1.8 : 2.2}
      />
      <span className={styles.cardName}>{CLASS_NAMES[cls]}</span>
    </span>
  );
}

/** One spot of a lineup (or of YOUR TEAM): a drop target, and a drag source when filled. */
function LineupSpot({
  arg,
  cls,
  size,
  drop,
  onClear,
}: {
  arg: string;
  cls: ClassId | null;
  size: 'big' | 'small';
  drop: DropProps;
  onClear(): void;
}) {
  const drag = useDrag(
    cls ? { kind: 'class', cls, from: arg } : null,
    cls ? <ClassCard cls={cls} size="small" /> : null,
  );
  return (
    <span className={`${styles.spot} ${styles[size]}`} data-team-spot={arg} {...drop} {...drag}>
      {cls ? (
        <>
          <ClassCard cls={cls} size={size} />
          <button
            type="button"
            className={styles.clear}
            aria-label={`Take ${CLASS_NAMES[cls]} off`}
            data-sound="select.remove"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onClear();
            }}
          >
            ×
          </button>
        </>
      ) : size === 'big' ? (
        <span className={styles.any}>ANY CLASS</span>
      ) : null}
    </span>
  );
}

/** A class in the strip at the bottom: drag it onto a spot. */
function StripCard({ cls }: { cls: ClassId }) {
  const drag = useDrag({ kind: 'class', cls }, <ClassCard cls={cls} size="small" />);
  return (
    <span className={styles.stripCard} data-team-class={cls} {...drag}>
      <ClassCard cls={cls} size="strip" />
    </span>
  );
}

export function TeamBuilderWindow({
  builds,
  onSaveBuilds,
  onPick,
  onClose,
}: {
  /** The pass's CUSTOM lineups. */
  builds: TeamBuilds;
  onSaveBuilds(builds: TeamBuilds): void;
  /** PICK MY TEAM, with the big spots' lineup. */
  onPick(lineup: Lineup): void;
  onClose(): void;
}) {
  const [state, setState] = useState<BuilderState>(() => openBuilder(builds));
  const yours = yoursOf(state);
  /** Every change: custom lineups are kept on the pass as they change. */
  const change = (next: BuilderState) => {
    if (next === state) return;
    setState(next);
    if (next.custom !== state.custom) onSaveBuilds(next.custom);
  };
  const clear = (arg: string) => change(editBuilder(state, [[arg, null]]));

  const spots = useDrop('teamSpot', {
    accepts: (p) => p.kind === 'class',
    onDrop: (p, arg) => {
      if (p.kind === 'class' && arg) change(dropClass(state, p.cls, p.from, arg));
    },
  });
  // A spot's card dropped anywhere but a spot: that spot empties.
  const off = useDrop('teamOff', {
    accepts: (p) => p.kind === 'class' && !!p.from,
    onDrop: (p) => {
      if (p.kind === 'class') change(dropClass(state, p.cls, p.from, null));
    },
  });

  const lineupRow = (col: 'premade' | 'custom', i: number, name: string, line: Lineup) => {
    const key = `${col}:${i}`;
    return (
      <div
        key={key}
        className={styles.row}
        data-team-row={key}
        data-ringed={state.ringed === key || undefined}
        role="button"
        tabIndex={0}
        aria-pressed={state.ringed === key}
        aria-label={name}
        onClick={() => change(ringRow(state, key))}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            change(ringRow(state, key));
          }
        }}
      >
        <span className={`${parch.pix} ${styles.rowName}`}>{name}</span>
        <span className={styles.rowSpots}>
          {line.map((cls, s) => (
            <LineupSpot
              key={s}
              arg={`${key}:${s}`}
              cls={cls}
              size="small"
              drop={spots.props(`${key}:${s}`)}
              onClear={() => clear(`${key}:${s}`)}
            />
          ))}
        </span>
      </div>
    );
  };

  return (
    <div className={styles.offLayer} {...off.props()}>
      <ParchWindow
        kicker="CHOOSE YOUR HIKERS"
        title="Team Builder"
        box={{ left: 120, top: 40, width: 1360, height: 920 }}
        onClose={onClose}
      >
        <div className={styles.body} data-tut="team-builder">
          <section className={styles.yours}>
            <span className={`${parch.pix} ${styles.label}`}>YOUR TEAM</span>
            <div className={styles.bigSpots}>
              {yours.map((cls, s) => (
                <LineupSpot
                  key={s}
                  arg={`yours:${s}`}
                  cls={cls}
                  size="big"
                  drop={spots.props(`yours:${s}`)}
                  onClear={() => clear(`yours:${s}`)}
                />
              ))}
            </div>
            <button
              type="button"
              className={`${parch.btn} ${parch.go} ${styles.pick}`}
              style={{ '--c': '#2E7D6B' } as CSSProperties}
              data-team-pick
              data-tut="team-pick"
              data-sound="select.go"
              onClick={() => onPick(yours)}
            >
              PICK MY TEAM
            </button>
          </section>

          <section className={styles.lineups}>
            <div className={styles.column}>
              <span className={`${parch.pix} ${styles.label}`}>PRE-MADE</span>
              {state.premade.map((line, i) =>
                lineupRow('premade', i, PREMADE_NAMES[i] ?? '', line),
              )}
            </div>
            <div className={styles.column}>
              <span className={`${parch.pix} ${styles.label}`}>CUSTOM</span>
              {state.custom.map((line, i) => lineupRow('custom', i, CUSTOM_NAMES[i] ?? '', line))}
            </div>
          </section>

          <section className={styles.classes} data-tut="team-classes">
            <span className={`${parch.pix} ${styles.label}`}>DRAG A CLASS ONTO A LINEUP</span>
            <div className={styles.classStrip}>
              {CLASS_IDS.map((cls) => (
                <StripCard key={cls} cls={cls} />
              ))}
            </div>
          </section>
        </div>
      </ParchWindow>
    </div>
  );
}
