/**
 * Co-op's columns on the score board (72-pass-and-play.md, section 8;
 * 92-co-op-shared-grade.md, section 2): over the rows, the BY PLAYER / BY
 * HIKER switch, THE PARTY, and a chip for each column in its player's color;
 * in each row, each column's own number with its share of the party's, and
 * under the party's number a small bar of everyone's shares. The rows, the
 * letters and the grade are the party's. The summit screen and the safe
 * board both use these.
 *
 * On the summit screen a row's `--in` (0 to 1) counts its cells and bars in,
 * and `--stack` the party's bar after them. Without them, all shown.
 */
import type { CSSProperties, ReactNode } from 'react';
import { playerColor } from '../../content/playerColors';
import { rowShares, sharePercent, type CoopColumn, type HikerColumn } from '../../engine/coopScore';
import type { RowId } from '../../engine/score';
import {
  BOARD_NOTES,
  columnHead,
  coopCell,
  hikerHead,
  PARTY_HEAD,
  shareWords,
  SIDE_WORDS,
  type BoardSide,
} from '../coop/coopWords';
import styles from './SummitScreen.module.css';

type Column = CoopColumn | HikerColumn;
const keyOf = (c: Column) => ('hikerId' in c ? c.hikerId : c.player);

/** A column's chip: its player's color, and dark words on a light one. */
const chipStyle = (c: Column): CSSProperties => {
  const color = playerColor(c.colorId);
  return { background: color.shade, color: color.light ? '#2b2140' : '#ffffff' };
};

/** The heads over the rows: the switch (when there's more than one side), THE PARTY, the chips. */
export function CoopHead({
  cols,
  side,
  onSide,
}: {
  cols: readonly Column[];
  side: BoardSide;
  /** None: only BY PLAYER is known (a Past Hike from before hikers' columns were kept). */
  onSide?: ((side: BoardSide) => void) | undefined;
}) {
  return (
    <div className={styles.coopHead} data-coop-head="">
      {onSide ? (
        // The screen behind it skips on a click; the switch doesn't.
        <div className={styles.sides} role="group" onClick={(e) => e.stopPropagation()}>
          {(['player', 'hiker'] as const).map((s) => (
            <button key={s} type="button" aria-pressed={s === side} onClick={() => onSide(s)}>
              {SIDE_WORDS[s]}
            </button>
          ))}
        </div>
      ) : (
        <span />
      )}
      <span className={styles.coopParty}>{PARTY_HEAD}</span>
      {cols.map((c) => (
        <span key={keyOf(c)} className={styles.coopChip} style={chipStyle(c)}>
          {'hikerId' in c ? hikerHead(c) : columnHead(c, cols.length)}
        </span>
      ))}
    </div>
  );
}

/** The party's cell: its number (`children`), and under it everyone's shares side by side. */
export function PartyCell({
  cols,
  row,
  children,
}: {
  cols: readonly Column[];
  row: RowId;
  children: ReactNode;
}) {
  const split = rowShares(cols, row);
  return (
    <div className={styles.partyCell}>
      {children}
      {split && (
        <div className={styles.stack} data-stack="" aria-hidden="true">
          {cols.map((c, i) =>
            split.shares[i]! > 0 ? (
              <i
                key={keyOf(c)}
                style={{ flexGrow: split.shares[i], background: playerColor(c.colorId).shade }}
              />
            ) : null,
          )}
          {split.shared > 0 && <i data-shared="" style={{ flexGrow: split.shared }} />}
        </div>
      )}
    </div>
  );
}

/** Each column's cell in one row: its number, and its share as a bar and a percent. */
export function CoopCells({ cols, row }: { cols: readonly Column[]; row: RowId }) {
  const split = rowShares(cols, row);
  return (
    <>
      {cols.map((c, i) => {
        const cell = coopCell(c, row);
        const share = split?.shares[i];
        return (
          <div
            key={keyOf(c)}
            className={styles.coopCell}
            data-cell=""
            data-team={cell.main === 'team' || undefined}
          >
            {cell.main}
            {cell.small && <small> {cell.small}</small>}
            {share !== undefined && (
              <>
                <div className={styles.share} data-share="" aria-hidden="true">
                  <i
                    style={{ width: `${share * 100}%`, background: playerColor(c.colorId).shade }}
                  />
                </div>
                <span className={styles.percent}>{shareWords(sharePercent(share))}</span>
              </>
            )}
          </div>
        );
      })}
    </>
  );
}

/** The board's foot: whose the grade is, beside the overall (`children`). */
export function CoopFoot({ side, children }: { side: BoardSide; children: ReactNode }) {
  return (
    <div className={styles.coopFoot}>
      <p className={styles.coopNote}>{BOARD_NOTES[side]}</p>
      {children}
    </div>
  );
}
