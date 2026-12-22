/**
 * Movement (78-the-booklet.md, section 6.1, `move`): a little trail of 6
 * tiles with one line of each kind and a fork, drawn with the map's real
 * tiles, lines and tokens. Drag Wyatt (or tap a gold tile) and the game's
 * own move pop-up shows what it costs; GO moves him through the real move
 * rules. NIGHT switches the phase (every move +1 Appetite); RESET starts over.
 * The demo's game is its own: nothing here touches the app's game.
 */
import { useContext, useRef, useState, type CSSProperties } from 'react';
import { BALANCE } from '../../../config/balance';
import { moveCost, type LineKind, type StatAmounts } from '../../../engine';
import { boxOf } from '../../app/fromScreen';
import { useDrop } from '../../drag/drag';
import { HikerPortrait } from '../../hikers/HikerPortrait';
import { hikerColor } from '../../../content/characters';
import { tileLook } from '../../map/looks';
import { HEX } from '../../map/mapLayout';
import { HikerTokens } from '../../map/HikerTokens';
import { MapTile } from '../../map/MapTile';
import { LineBadges, TrailLines } from '../../map/TrailLines';
import { MovePopover } from '../../game/MovePopover';
import { moveTargets, movePreview } from '../../game/movePlan';
import { StatBar } from '../../panels/StatBar';
import { useStageSize } from '../../stage/StageContext';
import { Board, DemoButton, DemoButtons, DemoColumn, DemoLine, DemoWindow } from './DemoParts';
import { demoHiker, MOVE_TILES, moveGame } from './demoState';
import type { DemoProps } from './index';
import { DemoWindowLayer, useDemoGame } from './kit';
import styles from './Demos.module.css';

/**
 * The board: the trail, and Wyatt's frame in the free corner beside the
 * trailhead. The pop-up opens over the booklet at its full size, pointing at
 * the tile (the board itself is scaled down, a lot on a phone).
 */
const BOARD = { w: 700, h: 500 };
/** Where the world's (0, 0) sits on the board: the top row's centre. */
const ORIGIN = { x: BOARD.w / 2, y: 100 };
const WORLD = { minX: -400, maxX: 400, minY: -100, maxY: 420 };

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

/** "−1 Appetite, −1 Energy", or "nothing". */
function paidText(cost: StatAmounts | undefined): string {
  const parts = (['appetite', 'energy', 'morale'] as const)
    .filter((stat) => (cost?.[stat] ?? 0) > 0)
    .map((stat) => `−${cost![stat]} ${stat[0]!.toUpperCase()}${stat.slice(1)}`);
  return parts.length ? parts.join(', ') : 'nothing';
}

export function MoveDemo({ phone }: DemoProps) {
  const game = useDemoGame(moveGame);
  const { state } = game;
  const wyatt = demoHiker(state, 'wyatt');
  const [pending, setPendingId] = useState<string | null>(null);
  const [anchor, setAnchor] = useState<Anchor | null>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const layer = useContext(DemoWindowLayer);
  const [said, setSaid] = useState<string | null>(null);
  const stage = useStageSize();
  const night = state.phase === 'night';

  const targets = moveTargets(state, wyatt, { kind: 'move' });
  const reachOf = (id: string) => {
    const t = targets.find((x) => x.tileId === id);
    return t ? (t.reason === null ? 'ok' : 'blocked') : undefined;
  };
  const reachable = targets.filter((t) => t.reason === null).map((t) => t.tileId);

  function setPending(id: string | null) {
    setPendingId(id);
    // The window layer is hidden while it's empty; it fills its parent exactly.
    const frame = layer?.parentElement ?? null;
    const board = boxOf(boardRef.current);
    const room = boxOf(frame);
    if (!id || !board || !room || !frame || !room.width) {
      setAnchor(null);
      return;
    }
    // Board units → the screen → the window layer's own (stage) px.
    const k = frame.offsetWidth / room.width;
    const s = board.width / BOARD.w;
    const at = (x: number, y: number) => ({
      x: (board.left + x * s - room.left) * k,
      y: (board.top + y * s - room.top) * k,
    });
    const c = center(id);
    setAnchor({
      above: at(c.x, c.y - HEX.h / 2),
      below: at(c.x, c.y + HEX.h / 2),
      view: { x: 0, y: 0, w: frame.offsetWidth, h: frame.offsetHeight },
    });
  }

  const go = (tileId: string) => {
    const line = state.section.lines.find(
      (l) => (l.a === wyatt.tileId && l.b === tileId) || (l.b === wyatt.tileId && l.a === tileId),
    );
    const cost = moveCost(state, 'wyatt', tileId);
    // Moved, then ready to move again in the same phase.
    game.dispatchAll([
      { type: 'move', hikerId: 'wyatt', toTileId: tileId },
      { type: 'debug', op: { kind: 'skipToPhase', phase: state.phase } },
    ]);
    setPending(null);
    setSaid(
      `${line ? LINE_NAME[line.kind] : 'Moved'}${night ? ' at night' : ''}: Wyatt paid ${paidText(cost)}.`,
    );
  };

  const tileDrop = useDrop('bookMoveTile', {
    accepts: (p, arg) => p.kind === 'hiker' && !!arg && reachable.includes(arg),
    onDrop: (p, arg) => {
      if (p.kind === 'hiker' && arg) setPending(arg);
    },
  });

  const pendingTile = pending ? state.section.tiles[pending] : undefined;
  const center = (id: string) => {
    const t = state.section.tiles[id]!;
    // The grid's own placing (mapLayout's tileCenter), with the top row at 0.
    return { x: ORIGIN.x + t.col * 128, y: ORIGIN.y + (2 - t.row) * 152 };
  };

  return (
    <DemoColumn phone={phone}>
      <Board width={BOARD.w} height={BOARD.h} className={styles.map}>
        <div ref={boardRef} className={styles.moveBoard} data-night={night || undefined}>
          <div className={styles.world} style={{ left: ORIGIN.x, top: ORIGIN.y }}>
            <TrailLines
              section={state.section}
              bounds={WORLD}
              from={wyatt.tileId}
              reachable={reachable}
            />
            {MOVE_TILES.map((id) => {
              const tile = state.section.tiles[id]!;
              const reach = reachOf(id);
              return (
                <MapTile
                  key={id}
                  tile={tile}
                  at={{ x: tile.col * 128, y: (2 - tile.row) * 152 }}
                  look={tileLook(state.section, tile, wyatt.tileId)}
                  currentColor={hikerColor(wyatt)}
                  reach={reach}
                  onClick={reach === 'ok' ? setPending : undefined}
                  drop={tileDrop.props(id)}
                />
              );
            })}
            <LineBadges section={state.section} />
            <HikerTokens
              section={state.section}
              hikers={[wyatt]}
              selectedId="wyatt"
              onSelect={() => setPending(null)}
              canDrag={() => true}
              night={night}
            />
          </div>
          <div className={styles.moveFrame} style={{ '--c': hikerColor(wyatt) } as CSSProperties}>
            <HikerPortrait
              hikerId="wyatt"
              view="face"
              aspect={1}
              art="list"
              foil={null}
              style={{ width: 72, height: 72, borderRadius: 10 }}
            />
            <div className={styles.moveBars}>
              <b>{wyatt.name.toUpperCase()}</b>
              <StatBar stat="appetite" value={wyatt.stats.appetite} showNumber size="regular" />
              <StatBar stat="energy" value={wyatt.stats.energy} showNumber size="regular" />
              <StatBar stat="morale" value={wyatt.stats.morale} showNumber size="regular" />
            </div>
          </div>
        </div>
      </Board>
      {pending && pendingTile && anchor && (
        <DemoWindow clear onBackdrop={() => setPending(null)}>
          {/* The pop-up places itself on a stage-tall box (MovePopover's own maths). */}
          <div className={styles.popLayer} style={{ height: stage.height }}>
            <MovePopover
              key={pending}
              hiker={wyatt}
              choices={[]}
              previewFor={() => movePreview(state, wyatt, { kind: 'move' }, pending)}
              above={anchor.above}
              below={anchor.below}
              view={anchor.view}
              onGo={() => go(pending)}
              onCancel={() => setPending(null)}
            />
          </div>
        </DemoWindow>
      )}
      <DemoLine>
        {said ??
          (night
            ? `Night: every move costs ${BALANCE.night.moveExtraAppetite} more Appetite.`
            : ' ')}
      </DemoLine>
      <DemoButtons>
        <DemoButton
          on={night}
          onClick={() => {
            setPending(null);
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
          onClick={() => {
            setPending(null);
            setSaid(null);
            game.reset();
          }}
        >
          RESET
        </DemoButton>
      </DemoButtons>
    </DemoColumn>
  );
}
