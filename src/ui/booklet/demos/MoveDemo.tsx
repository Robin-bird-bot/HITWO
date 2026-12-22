/**
 * Movement (81-booklet-second-edition.md, section 7, `move`; remade by
 * 83-movement-crossroads-and-logjam.md, section 1): Wyatt on the booklet's
 * trail, moving exactly as a hiker does in a hike, with the hike's own code.
 *
 * - Drag him: the gold arrow follows, and the tile under him shows the cost.
 *   Dropped, he gets the game's move pop-up.
 * - Tap him, or his frame's portrait: the real wheel, with Move and Move All.
 * - MOVE ALL puts the others on his tile; HUNGRY takes his Appetite down to
 *   where Move All shuts off; NIGHT adds the night's Appetite.
 *
 * The demo's game is its own: nothing here touches the app's game.
 */
import { useContext, useMemo, useRef, useState } from 'react';
import { BALANCE } from '../../../config/balance';
import type { HikerId, LineKind, TileId } from '../../../engine';
import { boxOf } from '../../app/fromScreen';
import { useDrop } from '../../drag/drag';
import { MovePopover } from '../../game/MovePopover';
import { dragCostText, popupAction, type MovePreview } from '../../game/movePlan';
import { wheelActions } from '../../game/wheel';
import { PartyFrame } from '../../panels/PartyFrames';
import { STAT_META } from '../../panels/hikerInfo';
import { useStageSize } from '../../stage/StageContext';
import { BookBoard, type BookView } from './BookBoard';
import { BookWheel } from './BookWheel';
import { DemoButton, DemoButtons, DemoColumn, DemoLine, DemoWindow } from './DemoParts';
import { allWithWyatt, demoHiker, moveGame, withOthers, withoutOthers } from './demoState';
import type { DemoProps } from './index';
import { DemoWindowLayer, useDemoGame } from './kit';
import {
  costsNow,
  dropOn,
  fedOp,
  hungryOp,
  MOVE_WHEEL,
  pickAction,
  popupFor,
  REST,
  tapTile,
  tapWyatt,
  targetsNow,
  wyattHungry,
  type AskStep,
  type MoveStep,
} from './moveFlow';
import styles from './Demos.module.css';

/** The map a little smaller than in a hike, on the fork: every line shows, and the frame has its corner. */
const VIEW: BookView = { zoom: 0.8, tile: 't-d', dy: 95 };
const FRAME_SCALE = 0.62;

interface Point {
  x: number;
  y: number;
}

/** Where the pop-up points: above and below the tile, in the window layer's stage px. */
interface Anchor {
  above: Point;
  below: Point;
  view: { x: number; y: number; w: number; h: number };
}

const LINE_NAME: Record<LineKind, string> = {
  normal: 'Normal path',
  paved: 'Paved',
  steep: 'Steep',
  muddy: 'Muddy',
  rough: 'Rough',
};

/** What Wyatt's step took: "−1 Appetite, −1 Energy", or "nothing". */
function paidText(preview: MovePreview | null): string {
  const mine = preview?.rows.find((r) => r.hikerId === 'wyatt')?.changes ?? [];
  return mine.map((c) => `−${c.from - c.to} ${STAT_META[c.stat].label}`).join(', ') || 'nothing';
}

export function MoveDemo({ phone }: DemoProps) {
  const game = useDemoGame(moveGame);
  const { state } = game;
  const wyatt = demoHiker(state, 'wyatt');
  const [step, setStep] = useState<MoveStep>(REST);
  /** Where the pop-up points while it's up. */
  const [anchor, setAnchor] = useState<Anchor | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  /** The Appetite HUNGRY took him from, for FED. */
  const [before, setBefore] = useState<number | null>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const layer = useContext(DemoWindowLayer);
  const stage = useStageSize();
  const night = state.phase === 'night';
  const hungry = wyattHungry(state);
  const all = allWithWyatt(state);

  const { reach, reachable } = useMemo(() => {
    const targets = targetsNow(state, step);
    return {
      reach: new Map(targets.map((t) => [t.tileId, t.reason === null ? 'ok' : 'blocked'] as const)),
      reachable: targets.filter((t) => t.reason === null).map((t) => t.tileId),
    };
  }, [state, step]);
  const actions = useMemo(() => wheelActions(state, demoHiker(state, 'wyatt')), [state]);
  const costs = costsNow(state, step, reachable);

  const rest = () => setStep(REST);

  /** Where a tile is in the window layer's px, for the pop-up. */
  function anchorAt(id: TileId): Anchor | null {
    // The window layer is hidden while it's empty; it fills its parent exactly.
    const frame = layer?.parentElement ?? null;
    const tile = boxOf(boardRef.current?.querySelector(`[data-drop-arg="${id}"]`) ?? null);
    const room = boxOf(frame);
    if (!tile || !room || !frame || !room.width) return null;
    // The screen → the window layer's own (stage) px.
    const k = frame.offsetWidth / room.width;
    const x = (tile.left + tile.width / 2 - room.left) * k;
    return {
      above: { x, y: (tile.top - room.top) * k },
      below: { x, y: (tile.top + tile.height - room.top) * k },
      view: { x: 0, y: 0, w: frame.offsetWidth, h: frame.offsetHeight },
    };
  }

  /** The move pop-up for a tile. */
  const ask = (next: AskStep) => {
    const at = anchorAt(next.tile);
    setAnchor(at);
    setStep(at ? next : REST);
  };

  const popup = step.kind === 'ask' && anchor ? popupFor(state, step) : null;

  const go = (tileId: TileId, bring: HikerId[] | null) => {
    const line = state.section.lines.find(
      (l) => (l.a === wyatt.tileId && l.b === tileId) || (l.b === wyatt.tileId && l.a === tileId),
    );
    const paid = paidText(popup?.previewFor(bring) ?? null);
    // Moved, then ready to move again in the same phase.
    game.dispatchAll([
      popupAction(wyatt, tileId, bring),
      { type: 'debug', op: { kind: 'skipToPhase', phase: state.phase } },
    ]);
    rest();
    setSaid(
      `${line ? LINE_NAME[line.kind] : 'Moved'}${night ? ' at night' : ''}: Wyatt paid ${paid}.`,
    );
  };

  const tileDrop = useDrop('bookMoveTile', {
    accepts: (p, arg) => p.kind === 'hiker' && !!arg && reachable.includes(arg),
    onDrop: (p, arg) => {
      if (p.kind === 'hiker' && arg) ask(dropOn(arg));
    },
  });

  const openWheel = (id: HikerId) => setStep(id === 'wyatt' ? tapWyatt(step) : REST);

  return (
    <DemoColumn phone={phone} side innerRef={boardRef}>
      <BookBoard
        state={state}
        hikers={state.hikers}
        selectedId="wyatt"
        view={VIEW}
        reach={reach}
        onTile={(id) => ask(tapTile(step, id))}
        drop={(id) => tileDrop.props(id)}
        onToken={openWheel}
        canDrag={(h) => h.id === 'wyatt'}
        dragCost={(_, tileId) => dragCostText(state, wyatt, tileId)}
        {...(costs ? { costs } : {})}
        onEmpty={rest}
      >
        {(map) => (
          <>
            {step.kind === 'wheel' && (
              <BookWheel
                key={state.phase}
                actions={actions}
                at={map.at(wyatt.tileId)}
                scale={0.75}
                night={night}
                only={MOVE_WHEEL}
                onPick={(a) => setStep(pickAction(a.id))}
                onClose={rest}
              />
            )}
            <div className={styles.frameSpot} style={{ transform: `scale(${FRAME_SCALE})` }}>
              <PartyFrame state={state} hikerId="wyatt" onSelect={openWheel} />
            </div>
          </>
        )}
      </BookBoard>
      {popup && anchor && step.kind === 'ask' && (
        <DemoWindow clear onBackdrop={rest}>
          {/* The pop-up places itself on a stage-tall box (MovePopover's own maths). */}
          <div className={styles.popLayer} style={{ height: stage.height }}>
            <MovePopover
              key={`${step.tile}-${step.all}`}
              {...popup}
              above={anchor.above}
              below={anchor.below}
              view={anchor.view}
              onGo={(bring) => go(step.tile, bring)}
              onCancel={rest}
            />
          </div>
        </DemoWindow>
      )}
      <DemoLine>
        {said ??
          (night
            ? `Night: every step costs ${BALANCE.night.moveExtraAppetite} more Appetite.`
            : '')}
      </DemoLine>
      <DemoButtons>
        <DemoButton
          on={night}
          onClick={() => {
            rest();
            setSaid(null);
            game.dispatch({
              type: 'debug',
              op: { kind: 'skipToPhase', phase: night ? 'morning' : 'night' },
            });
          }}
        >
          {night ? 'DAY' : 'NIGHT'}
        </DemoButton>
        <DemoButton
          on={all}
          onClick={() => {
            rest();
            game.start(all ? withoutOthers(state) : withOthers(state));
          }}
        >
          {all ? 'ALONE' : 'MOVE ALL'}
        </DemoButton>
        <DemoButton
          on={hungry}
          onClick={() => {
            rest();
            setSaid(null);
            setBefore(hungry ? null : wyatt.stats.appetite);
            game.dispatch({ type: 'debug', op: hungry ? fedOp(before) : hungryOp() });
          }}
        >
          {hungry ? 'FED' : 'HUNGRY'}
        </DemoButton>
        <DemoButton
          onClick={() => {
            rest();
            setSaid(null);
            setBefore(null);
            game.reset();
          }}
        >
          RESET
        </DemoButton>
      </DemoButtons>
    </DemoColumn>
  );
}
