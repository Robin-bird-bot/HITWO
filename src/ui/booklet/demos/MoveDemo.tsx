/**
 * Movement (81-booklet-second-edition.md, section 7, `move`): Wyatt on the
 * booklet's trail, drawn as the hike draws it. A gold arrow on each line he
 * can take; a tap on one (or on its tile) opens the real action wheel around
 * him with only Move in it, its badge the step's real cost. Dragging him onto
 * a tile opens the game's own move pop-up. MOVE ALL puts the others on his
 * tile, and the wheel then has Move All too. NIGHT adds the night's Appetite.
 * The demo's game is its own: nothing here touches the app's game.
 */
import { useContext, useMemo, useRef, useState } from 'react';
import { BALANCE } from '../../../config/balance';
import {
  moveAllCost,
  moveCost,
  type HikerId,
  type LineKind,
  type StatAmounts,
  type TileId,
} from '../../../engine';
import { boxOf } from '../../app/fromScreen';
import { useDrop } from '../../drag/drag';
import { MovePopover } from '../../game/MovePopover';
import { moveTargets, movePreview } from '../../game/movePlan';
import { wheelActions, type WheelAction, type WheelCost } from '../../game/wheel';
import { PartyFrame } from '../../panels/PartyFrames';
import { useStageSize } from '../../stage/StageContext';
import { BookBoard, type BookView } from './BookBoard';
import { BookWheel } from './BookWheel';
import { DemoButton, DemoButtons, DemoColumn, DemoLine, DemoWindow } from './DemoParts';
import { DEMO_PARTY, demoHiker, trailGame } from './demoState';
import type { DemoProps } from './index';
import { DemoWindowLayer, useDemoGame } from './kit';
import styles from './Demos.module.css';

/** The map a little smaller than in a hike, on the fork: every line shows, and the frame has its corner. */
const VIEW: BookView = { zoom: 0.8, tile: 't-d', dy: 95 };
const FRAME_SCALE = 0.62;

/** The others, who come along with MOVE ALL. */
const OTHERS: readonly HikerId[] = DEMO_PARTY.filter((id) => id !== 'wyatt');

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

const COSTS = [
  { stat: 'appetite', icon: 'utensils' },
  { stat: 'energy', icon: 'zap' },
  { stat: 'morale', icon: 'heart' },
] as const;

/** "−1 Appetite, −1 Energy", or "nothing". */
function paidText(cost: StatAmounts | undefined): string {
  const parts = COSTS.filter(({ stat }) => (cost?.[stat] ?? 0) > 0).map(
    ({ stat }) => `−${cost![stat]} ${stat[0]!.toUpperCase()}${stat.slice(1)}`,
  );
  return parts.length ? parts.join(', ') : 'nothing';
}

/** The step's cost as the wheel's badge: "−1" with its icon, another beside it, or "Free". */
function badgeOf(cost: StatAmounts | undefined): WheelCost {
  const [first, ...also] = COSTS.filter(({ stat }) => (cost?.[stat] ?? 0) > 0).map(
    ({ stat, icon }) => ({ text: `−${cost![stat]}`, icon }),
  );
  return first ? { ...first, ...(also.length ? { also } : {}) } : { text: 'Free' };
}

/** The booklet's arrow: gold, with an ink edge, pointing up. */
function Arrow() {
  return (
    <svg viewBox="0 0 44 44" aria-hidden="true">
      <path
        d="M22 5 L37 22 H28.5 V38 H15.5 V22 H7 Z"
        fill="#E9B44C"
        stroke="#2B2420"
        strokeWidth="3"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function MoveDemo({ phone }: DemoProps) {
  const game = useDemoGame(trailGame);
  const { state } = game;
  const wyatt = demoHiker(state, 'wyatt');
  /** MOVE ALL: the others stand with Wyatt. */
  const [all, setAll] = useState(false);
  /** The step the wheel is open for. */
  const [aim, setAim] = useState<TileId | null>(null);
  /** The step a dropped token is asking about, and where its pop-up points. */
  const [dropped, setDropped] = useState<{ tile: TileId; anchor: Anchor } | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const layer = useContext(DemoWindowLayer);
  const stage = useStageSize();
  const night = state.phase === 'night';

  const { reach, reachable } = useMemo(() => {
    const targets = moveTargets(state, demoHiker(state, 'wyatt'), { kind: 'move' });
    const ok = targets.filter((t) => t.reason === null).map((t) => t.tileId);
    return {
      reach: new Map(targets.map((t) => [t.tileId, t.reason === null ? 'ok' : 'blocked'] as const)),
      reachable: ok,
    };
  }, [state]);
  const lineTo = (id: TileId) =>
    state.section.lines.find(
      (l) => (l.a === wyatt.tileId && l.b === id) || (l.b === wyatt.tileId && l.a === id),
    );

  const close = () => {
    setAim(null);
    setDropped(null);
  };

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

  const go = (tileId: TileId, together: boolean) => {
    const line = lineTo(tileId);
    const cost = together
      ? moveAllCost(state, 'wyatt', tileId, [...OTHERS])?.find((c) => c.hikerId === 'wyatt')?.cost
      : moveCost(state, 'wyatt', tileId);
    // Moved, then ready to move again in the same phase.
    game.dispatchAll([
      together
        ? { type: 'moveAll', hikerId: 'wyatt', toTileId: tileId, bring: [...OTHERS] }
        : { type: 'move', hikerId: 'wyatt', toTileId: tileId },
      { type: 'debug', op: { kind: 'skipToPhase', phase: state.phase } },
    ]);
    close();
    if (!together) setAll(false);
    setSaid(
      `${line ? LINE_NAME[line.kind] : 'Moved'}${night ? ' at night' : ''}: Wyatt paid ${paidText(cost)}.`,
    );
  };

  const tileDrop = useDrop('bookMoveTile', {
    accepts: (p, arg) => p.kind === 'hiker' && !!arg && reachable.includes(arg),
    onDrop: (p, arg) => {
      if (p.kind !== 'hiker' || !arg) return;
      setAim(null);
      const anchor = anchorAt(arg);
      setDropped(anchor && { tile: arg, anchor });
    },
  });

  /** The wheel's own buttons, with this step's cost on Move and Move All. */
  const actions = useMemo((): WheelAction[] => {
    if (!aim) return [];
    return wheelActions(state, demoHiker(state, 'wyatt')).map((a) => {
      if (a.id === 'move') return { ...a, cost: badgeOf(moveCost(state, 'wyatt', aim)) };
      if (a.id !== 'moveAll' || !a.ready) return a;
      const mine = moveAllCost(state, 'wyatt', aim, [...OTHERS])?.find(
        (c) => c.hikerId === 'wyatt',
      );
      return { ...a, cost: badgeOf(mine?.cost) };
    });
  }, [state, aim]);

  const shown = all ? state.hikers : [wyatt];
  const pick = (id: TileId) => {
    setDropped(null);
    setAim(id);
  };

  return (
    <DemoColumn phone={phone} side innerRef={boardRef}>
      <BookBoard
        state={state}
        hikers={shown}
        selectedId="wyatt"
        view={VIEW}
        reach={reach}
        onTile={pick}
        drop={(id) => tileDrop.props(id)}
        onToken={close}
        canDrag={(h) => h.id === 'wyatt'}
      >
        {(map) => (
          <>
            {!aim &&
              reachable.map((id) => {
                const line = lineTo(id);
                if (!line) return null;
                const at = map.line(line.id, wyatt.tileId);
                return (
                  <button
                    key={id}
                    type="button"
                    className={styles.arrow}
                    style={{ left: at.x, top: at.y, rotate: `${at.turn}deg` }}
                    aria-label={`Move along the ${LINE_NAME[line.kind].toLowerCase()} line`}
                    onClick={() => pick(id)}
                  >
                    <Arrow />
                  </button>
                );
              })}
            {aim && (
              <BookWheel
                key={`${aim}-${state.phase}-${all}`}
                actions={actions}
                at={map.at(wyatt.tileId)}
                scale={0.75}
                night={night}
                only={all ? ['move', 'moveAll'] : ['move']}
                onPick={(a) => go(aim, a.id === 'moveAll')}
                onClose={close}
              />
            )}
            <div className={styles.frameSpot} style={{ transform: `scale(${FRAME_SCALE})` }}>
              <PartyFrame state={state} hikerId="wyatt" />
            </div>
          </>
        )}
      </BookBoard>
      {dropped && (
        <DemoWindow clear onBackdrop={close}>
          {/* The pop-up places itself on a stage-tall box (MovePopover's own maths). */}
          <div className={styles.popLayer} style={{ height: stage.height }}>
            <MovePopover
              key={dropped.tile}
              hiker={wyatt}
              choices={[]}
              previewFor={() => movePreview(state, wyatt, { kind: 'move' }, dropped.tile)}
              above={dropped.anchor.above}
              below={dropped.anchor.below}
              view={dropped.anchor.view}
              onGo={() => go(dropped.tile, false)}
              onCancel={close}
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
            close();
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
            close();
            if (!all) {
              game.dispatch({ type: 'debug', op: { kind: 'gatherAt', tileId: wyatt.tileId } });
            }
            setAll(!all);
          }}
        >
          {all ? 'ALONE' : 'MOVE ALL'}
        </DemoButton>
        <DemoButton
          onClick={() => {
            close();
            setSaid(null);
            setAll(false);
            game.reset();
          }}
        >
          RESET
        </DemoButton>
      </DemoButtons>
    </DemoColumn>
  );
}
