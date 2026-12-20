/**
 * The lifted card's panel on Hiker Select's phone layout (71-phone-select-
 * and-audit.md, section 10.4; mock-up docs/mockups/dec19/select-solo-lift.png):
 * on paper, beside the card, top to bottom:
 *
 * 1. The name (Alfa Slab One, 28 px) and ✕ (48 px).
 * 2. The quote (Bitter italic, 17 px).
 * 3. `PICK A PATH`, then a 58 px row per path: the class's diamond, the
 *    class and the path, ✓ on the picked one (outlined in its class color),
 *    and ⓘ. A tap on the row picks the path, as its tab on the card does;
 *    ⓘ opens the path's words under the row, as the press-and-hold does.
 * 4. The morale type's pill, and PATHS (the Paths window, as today).
 * 5. ◂ TURN, ADD TO PARTY (or TAKE OUT, or PARTY'S FULL with its line),
 *    TURN ▸, all 58 tall. A Locked hiker has today's unlock ask there, and a
 *    WIP hiker its line.
 */
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { cardFor, pathTipFor, type CardPath } from '../../hikers/cardData';
import { MoralePill, PathTipText } from '../../hikers/HikerCard';
import { Icon } from '../../icons/Icon';
import { CLASS_GLYPHS } from '../../trails/glyphPaths';
import { Glyph } from '../../trails/classGlyphs';
import type { LiftButton } from '../liftButton';
import { PartyButton } from '../PartyButton';
import { liftPanelBox, pathWords } from './layout';
import { PATHS, PICK_A_PATH, readPath } from './words';
import styles from './PhoneSelect.module.css';

/** The PATHS button's glyph, the card's: a trail winding up. */
const PATHS_GLYPH = 'M4 18c4-1 4-11 8-12s4 9 8 8M4 18h.01M12 6h.01M20 14h.01';

/** Today's unlock ask (55, section 12), drawn in the panel's bottom row for a Locked hiker. */
export interface UnlockAskRow {
  /** `Unlock Cody for 3 golden keys?` */
  title: string;
  /** `You need 2 more golden keys.` */
  line?: string | undefined;
  confirm: { label: string; color: string; onClick(): void };
  /** USE A PRISMATIC KEY, when the pass has one. */
  more?: { label: string; onClick(): void } | undefined;
}

export function LiftPanel({
  width,
  hikerId,
  picked,
  canPick,
  onPick,
  button,
  onAdd,
  onTakeOut,
  onTurn,
  onPaths,
  onClose,
  ask,
  wip,
}: {
  /** The stage's width. */
  width: number;
  hikerId: string;
  /** The hiker's picked path. */
  picked: string | undefined;
  /** Can a row pick (an open hiker with Skill Trails)? */
  canPick: boolean;
  onPick(tree: string): void;
  button: LiftButton;
  onAdd(): void;
  onTakeOut(): void;
  onTurn(d: -1 | 1): void;
  /** PATHS: the Paths window (none without Skill Trails). */
  onPaths: (() => void) | null;
  onClose(): void;
  /** A Locked hiker: the unlock ask. */
  ask: UnlockAskRow | null;
  /** A WIP hiker: its line. */
  wip: string | null;
}) {
  const data = cardFor(hikerId);
  const [reading, setReading] = useState<string | null>(null);
  // A path's words, opened: brought into view in the panel's middle, which scrolls.
  const middleRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!reading) return;
    middleRef.current
      ?.querySelector(`[data-reading="${CSS.escape(reading)}"]`)
      ?.scrollIntoView({ block: 'nearest' });
  }, [reading]);
  if (!data) return null;
  const box = liftPanelBox(width);
  return (
    <section
      className={styles.panel}
      data-tut="lifted-card"
      data-lift-panel=""
      role="dialog"
      aria-label={data.name}
      style={{ left: box.left, top: box.top, width: box.width, height: box.height }}
    >
      <header className={styles.panelHead}>
        <h2 className={styles.panelName}>
          {/* A WIP hiker's card says WIP, and a Locked one's Locked: the panel says the same. */}
          {data.wip ? 'WIP' : data.name.toUpperCase()}
        </h2>
        <button type="button" className={styles.close} aria-label="Close" onClick={onClose}>
          <Icon name="x" size={26} strokeWidth={2.6} />
        </button>
      </header>
      {data.titleText && <p className={styles.quote}>“{data.titleText}”</p>}
      <div ref={middleRef} className={styles.middle}>
        <PathRows
          hikerId={hikerId}
          paths={data.paths}
          picked={picked}
          canPick={canPick}
          reading={reading}
          onPick={onPick}
          onRead={(id) => setReading((r) => (r === id ? null : id))}
        />
      </div>
      {(data.morale || onPaths) && (
        <div className={styles.chips}>
          {data.morale ? (
            <span className={styles.morale}>
              <MoralePill morale={data.morale} />
            </span>
          ) : (
            <span />
          )}
          {onPaths && (
            <button type="button" className={styles.paths} data-paths-button="" onClick={onPaths}>
              <Glyph path={PATHS_GLYPH} size={18} color="currentColor" strokeWidth={2.4} />
              {PATHS}
            </button>
          )}
        </div>
      )}
      <BottomRow
        button={button}
        ask={ask}
        wip={wip}
        onAdd={onAdd}
        onTakeOut={onTakeOut}
        onTurn={onTurn}
      />
    </section>
  );
}

/** `PICK A PATH` and a row per path, with the one being read open under its row. */
export function PathRows({
  hikerId,
  paths,
  picked,
  canPick,
  reading,
  onPick,
  onRead,
}: {
  hikerId: string;
  paths: readonly CardPath[];
  picked: string | undefined;
  canPick: boolean;
  /** The path whose words are open. */
  reading: string | null;
  onPick(tree: string): void;
  onRead(id: string): void;
}) {
  if (paths.length === 0) return null;
  return (
    <>
      <h3 className={styles.pick}>{PICK_A_PATH}</h3>
      {paths.map((p) => {
        const on = canPick && picked === p.id;
        const words = pathWords(p);
        const tip = reading === p.id ? pathTipFor(hikerId, p, on) : undefined;
        return (
          <div key={p.id} style={{ display: 'contents', '--pc': p.color } as CSSProperties}>
            <div className={styles.path} data-path={p.id} data-on={on || undefined}>
              <button
                type="button"
                className={styles.pathPick}
                role="radio"
                aria-checked={on}
                disabled={!canPick}
                data-pick-path={p.id}
                onClick={() => onPick(p.id)}
              >
                <span className={styles.diamond}>
                  {p.cls && (
                    <Glyph path={CLASS_GLYPHS[p.cls]} size={18} color="#ffffff" strokeWidth={2.4} />
                  )}
                </span>
                <span className={styles.pathWords}>
                  <em>{words.cls}</em>
                  <b>{words.name}</b>
                </span>
              </button>
              {on && (
                <span className={styles.tick} aria-hidden="true">
                  <Icon name="check" size={18} strokeWidth={3} />
                </span>
              )}
              {p.first && (
                <button
                  type="button"
                  className={styles.info}
                  aria-label={readPath(words.name)}
                  aria-expanded={reading === p.id}
                  data-read-path={p.id}
                  onClick={() => onRead(p.id)}
                >
                  i
                </button>
              )}
            </div>
            {tip && (
              <div className={styles.read} data-reading={p.id}>
                <PathTipText tip={tip} phone />
              </div>
            )}
          </div>
        );
      })}
    </>
  );
}

/** ◂ TURN · the party button · TURN ▸; or a Locked hiker's ask, or a WIP hiker's line. */
export function BottomRow({
  button,
  ask,
  wip,
  onAdd,
  onTakeOut,
  onTurn,
}: {
  button: LiftButton;
  ask: UnlockAskRow | null;
  wip: string | null;
  onAdd(): void;
  onTakeOut(): void;
  onTurn(d: -1 | 1): void;
}) {
  if (ask) {
    return (
      <div className={styles.ask} data-tut="unlock-ask">
        <p className={styles.askLine}>
          {ask.title}
          {ask.line && <small>{ask.line}</small>}
        </p>
        <div className={styles.askButtons}>
          <button
            type="button"
            className={styles.askButton}
            style={{ '--c': ask.confirm.color } as CSSProperties}
            data-ask-confirm=""
            onClick={ask.confirm.onClick}
          >
            {ask.confirm.label}
          </button>
          {ask.more && (
            <button
              type="button"
              className={styles.askButton}
              style={{ '--c': '#53636F' } as CSSProperties}
              onClick={ask.more.onClick}
            >
              {ask.more.label}
            </button>
          )}
        </div>
      </div>
    );
  }
  if (wip) return <p className={styles.wip}>{wip}</p>;
  return (
    <div className={styles.bottom}>
      <button
        type="button"
        className={styles.turn}
        data-sound="none"
        data-turn="left"
        onClick={() => onTurn(-1)}
      >
        ◂ TURN
      </button>
      <PartyButton button={button} minWidth={0} onAdd={onAdd} onTakeOut={onTakeOut} />
      <button
        type="button"
        className={styles.turn}
        data-sound="none"
        data-turn="right"
        onClick={() => onTurn(1)}
      >
        TURN ▸
      </button>
    </div>
  );
}
