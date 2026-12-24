/**
 * Pass and play's columns on the score board (72-pass-and-play.md, section 8;
 * mock-up `coop-score.png`): over the rows, THE PARTY and a chip for each
 * player in their color; in each row, each player's own number. The board's
 * rows, letters and grade stay the team's. The summit screen and the safe
 * board both use these.
 */
import type { CSSProperties } from 'react';
import { playerColor } from '../../content/playerColors';
import type { CoopColumn } from '../../engine/coopScore';
import type { RowId } from '../../engine/score';
import { coopCell, columnHead, PARTY_HEAD } from '../coop/coopWords';
import styles from './SummitScreen.module.css';

/** A player's chip: their color, and dark words on a light one. */
const chipStyle = (c: CoopColumn): CSSProperties => {
  const color = playerColor(c.colorId);
  return { background: color.shade, color: color.light ? '#2b2140' : '#ffffff' };
};

/** The heads over the rows: THE PARTY, then each player's chip. */
export function CoopHead({ cols }: { cols: readonly CoopColumn[] }) {
  return (
    <div className={styles.coopHead} data-coop-head="">
      <span />
      <span className={styles.coopParty}>{PARTY_HEAD}</span>
      {cols.map((c) => (
        <span key={c.player} className={styles.coopChip} style={chipStyle(c)}>
          {columnHead(c, cols.length)}
        </span>
      ))}
    </div>
  );
}

/** Each player's cell in one row. `shown` false keeps them hidden until the row counts. */
export function CoopCells({
  cols,
  row,
  shown = true,
}: {
  cols: readonly CoopColumn[];
  row: RowId;
  shown?: boolean;
}) {
  return (
    <>
      {cols.map((c) => {
        const cell = coopCell(c, row);
        return (
          <div
            key={c.player}
            className={styles.coopCell}
            data-cell=""
            data-team={cell.main === 'team' || undefined}
            style={shown ? undefined : { opacity: 0 }}
          >
            {cell.main}
            {cell.small && <small> {cell.small}</small>}
          </div>
        );
      })}
    </>
  );
}
