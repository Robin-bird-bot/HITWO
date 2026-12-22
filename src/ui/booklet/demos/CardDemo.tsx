/**
 * Meet the Hikers (78-the-booklet.md, section 6.1, `card`): Mom's real hiker
 * card from Hiker Select. A tap lifts it; then a tap on its left or right
 * side turns it, with the same side lights, arrows and turning as Hiker
 * Select's lifted card (`turnSideAt`, `cardLift`). A tap beside it puts it
 * back. The chips switch hikers: Mom (a human), Finn (a dog), and a cat or
 * plush hiker if this pass has one open, else Pearl. The pass is only read.
 */
import { useState, type CSSProperties, type MouseEvent } from 'react';
import { sfx } from '../../../audio/engine';
import { BALANCE } from '../../../config/balance';
import { lockOf } from '../../../content/hikerLocks';
import { ROSTER, ROSTER_BY_ID } from '../../../content/roster';
import { usePasses } from '../../app/gameStore';
import { fromScreen, fromScreenBox } from '../../app/fromScreen';
import { debugEnabled } from '../../debug/debugEnabled';
import { CARD_H, CARD_W, HikerCard } from '../../hikers/HikerCard';
import { turnSideAt, type TurnSide } from '../../select/liftSides';
import select from '../../select/HikerSelect.module.css';
import { Board, DemoColumn, DemoLine } from './DemoParts';
import type { DemoProps } from './index';
import styles from './Demos.module.css';

const L = BALANCE.ui.cardLift;
/** The card in the list, and lifted (the board is the lifted card with a margin). */
const LIST_SCALE = 0.55;
const BOARD = { w: CARD_W + 60, h: CARD_H + 40 };
/** Both centred on the board. */
const placed = (scale: number) =>
  `translate(${(BOARD.w - CARD_W * scale) / 2}px, ${(BOARD.h - CARD_H * scale) / 2}px) scale(${scale})`;
const IN_LIST = placed(LIST_SCALE);
const LIFTED = placed(1);

export function CardDemo({ phone }: DemoProps) {
  const unlocked = usePasses().active?.record.unlocked ?? [];
  const dev = debugEnabled();
  // A cat or plush hiker this pass has open, else Pearl.
  const third =
    ROSTER.find(
      (h) => (h.family === 'cat' || h.family === 'plush') && lockOf(h.id, unlocked, dev) === 'open',
    )?.id ?? 'pearl';
  const chips = ['mom', 'finn', third];
  const [hikerId, setHikerId] = useState('mom');
  const [lifted, setLifted] = useState(false);
  const [turn, setTurn] = useState(0);
  const [side, setSide] = useState<TurnSide | null>(null);

  const sideOf = (e: { clientX: number; clientY: number; target: EventTarget }, card: Element) => {
    const r = fromScreenBox(card.getBoundingClientRect());
    const x = fromScreen(e.clientX, e.clientY).x;
    return turnSideAt(e.target as Element, (x - r.left) / r.width, L.side.share);
  };
  const press = (e?: MouseEvent<HTMLDivElement>) => {
    if (!lifted) {
      setLifted(true);
      return;
    }
    const at = e ? sideOf(e, e.currentTarget) : 'right';
    if (!at) return;
    sfx('select.flip');
    setTurn((t) => t + (at === 'left' ? -180 : 180));
  };
  const putBack = () => {
    setLifted(false);
    setTurn(0);
    setSide(null);
  };
  const back = Math.abs(Math.round(turn / 180)) % 2 === 1;
  const name = ROSTER_BY_ID.get(hikerId)?.name ?? hikerId;

  return (
    <DemoColumn phone={phone}>
      <Board width={BOARD.w} height={BOARD.h}>
        <div className={styles.cardTable} onClick={() => lifted && putBack()}>
          <div
            className={`${select.liftBox} ${styles.cardLift}`}
            data-side={(lifted && side) || undefined}
            data-lifted={lifted || undefined}
            style={
              {
                width: CARD_W,
                height: CARD_H,
                transform: lifted ? LIFTED : IN_LIST,
                '--lift-ms': `${L.liftMs}ms`,
                '--light': L.side.light,
                '--arrow': `${L.side.arrowPx}px`,
                '--fade': `${L.side.fadeSec}s`,
              } as CSSProperties
            }
            onClick={(e) => e.stopPropagation()}
          >
            <HikerCard
              key={hikerId}
              hikerId={hikerId}
              art={lifted ? 'lift' : 'list'}
              turn={turn}
              onPress={press}
              className={select.liftCard}
              rootProps={{
                onPointerMove: (e) => lifted && setSide(sideOf(e, e.currentTarget)),
                onPointerLeave: () => setSide(null),
              }}
            />
            <span className={select.sideLight} data-at="left" aria-hidden="true" />
            <span className={select.sideLight} data-at="right" aria-hidden="true" />
          </div>
        </div>
      </Board>
      <div className={styles.chips} role="group" aria-label="Hikers">
        {chips.map((id) => (
          <button
            key={id}
            type="button"
            className={styles.chip}
            data-on={hikerId === id || undefined}
            aria-pressed={hikerId === id}
            onClick={() => {
              setHikerId(id);
              putBack();
            }}
          >
            {(ROSTER_BY_ID.get(id)?.name ?? id).toUpperCase()}
          </button>
        ))}
      </div>
      <DemoLine>
        {!lifted
          ? `${name}’s card, as in Hiker Select. Tap it to lift it.`
          : back
            ? `${name}’s back: their paths and the steps on each.`
            : `${name}’s front: their traits and Morale type. Tap a side to turn it.`}
      </DemoLine>
    </DemoColumn>
  );
}
