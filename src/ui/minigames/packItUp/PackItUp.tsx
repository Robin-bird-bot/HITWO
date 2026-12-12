/**
 * Pack It Up on the GPS (docs/design/23-minigames-final.md, section 8;
 * mockup 47-pack-it-up.png), in scene units (320 × 240): the torn pack on
 * the left (torn cells dark, with a crack), the gear still to pack in a
 * tray on the right. Each piece is drawn as its cells with its gear
 * picture.
 *
 * Drag a piece into the pack (it snaps to the grid); drag it back out to
 * take it back. Turn it with R, a right-click, or the TURN button (it
 * turns the piece picked last). In Phone mode (60-phone-controls.md,
 * section 8) TURN is in the right strip, and a tap on a placed piece turns
 * it too.
 *
 * On a phone (64-touch-reworks.md, sections 11 and 12): the tray's pieces at
 * ¾ of the pack's cell, packed by shape in rows (tray.ts); a finger picks
 * the piece whose cells it lands on, or the nearest within [12 px]; the held
 * piece is drawn [30 px] above the finger at the pack's size, with a faint
 * shadow where it'll land, and lands where it's drawn; and while it's held a
 * second finger's swipe (anywhere, the strips too) turns it about the held
 * cell (held.ts). The drag is the first finger's alone.
 */
import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { asset } from '../../../config/assets';
import { BALANCE } from '../../../config/balance';
import { packItUpBot, type PackAction } from '../../../minigames/packItUp/bot';
import {
  fits,
  newPackItUp,
  packer,
  place,
  result,
  takeOut,
  tick,
  turn,
  turned,
  type Piece,
} from '../../../minigames/packItUp/logic';
import { prepNumber } from '../../../minigames/prepare';
import { turnWord } from '../../../minigames/quick/turns';
import { TIER_LABELS } from '../../../minigames/types';
import { useDemoBot, useDemoMode } from '../demo';
import { Bar } from '../Bar';
import { PixelScreen } from '../PixelScreen';
import { clock, pickOf, tierOf, type PuzzleRunProps } from '../puzzleProps';
import { toScene } from '../sceneCoords';
import { mgSfx, useClockTicks } from '../sound';
import ui from '../gpsUi.module.css';
import hud from '../hud.module.css';
import q from '../quick/Quick.module.css';
import { TurnBar } from '../quick/TurnBar';
import { useFixedLoop, useKeys, useReportOnce } from '../quick/useQuick';
import { classifyGesture, type Sample } from '../phone/gestures';
import { usePlayerTouch } from '../phone/playTouch';
import { pickPiece, usePieceTouch, type PieceShape } from '../phone/pieces';
import type { ScenePoint } from '../phone/useGameGestures';
import { PHONE, PHONE_HINT } from './phonePackItUp';
import { usePhoneHint, usePhoneInput } from '../phone/usePhoneInput';
import { heldTopLeft, landingAt, turnBy } from './held';
import { PACK_TRAY, packCell, trayLayout, trayRoom } from './tray';
import styles from './PackItUp.module.css';
import { fromScreen } from '../../app/fromScreen';

const art = (f: string) => asset(`minigames/pack-it-up/${f}.png`);
const PU = BALANCE.minigames.packItUp;
const TP = BALANCE.phone.touch.pieces.packItUp;
/** The tray on the right, and a tray cell's size. */
const TRAY = PACK_TRAY;
/** A tray cell's size: bigger when there are fewer pieces left (three to a row). */
const trayCell = (n: number) => (n <= 6 ? 10 : n <= 9 ? 8 : 7);

export function PackItUp({ settings, hikers, seed, onDone, still = false }: PuzzleRunProps) {
  const tier = tierOf(settings);
  const sizePick = pickOf(settings, 'pack');
  const size = /^\d+x\d+$/.test(sizePick)
    ? (sizePick.split('x').map(Number) as [number, number])
    : 'auto';
  const [game, setGame] = useState(() =>
    newPackItUp(
      {
        tier,
        size,
        spare: typeof settings.spare === 'number' ? settings.spare : 'auto',
        // Prepare (23-minigames-final.md, section 10).
        extraSec: prepNumber(settings, 'prep.extraSec'),
        extraSpare: prepNumber(settings, 'prep.backpack'),
        mended: prepNumber(settings, 'prep.mend'),
        sack: prepNumber(settings, 'prep.sack') > 0,
      },
      hikers.map((h) => h.id),
      seed,
    ),
  );
  const demo = useDemoMode();
  const running = !still && !game.over;
  useFixedLoop(running, setGame, tick);
  useReportOnce(game, still, onDone, result);
  const sceneRef = useRef<HTMLDivElement>(null);
  /**
   * The piece held: by its cell `k` (in its cells' order, which a turn keeps), the
   * finger at (x, y), which finger it is, its turn when picked (the tray keeps its
   * place in that shape), and where it sat in the pack. On a phone it lifts once the
   * finger moves (or a second finger turns it); until then it stays where it was.
   */
  const [drag, setDrag] = useState<{
    id: number;
    k: number;
    x: number;
    y: number;
    finger: number;
    rot0: number;
    from: { col: number; row: number } | null;
    lifted: boolean;
  } | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const who = packer(game);

  // The pack: cells as big as fit on the left.
  const cell = packCell(game.cols, game.rows);
  const gridW = game.cols * cell;
  const gridH = game.rows * cell;
  const gridX = 18 + Math.floor((140 - gridW) / 2);
  const gridY = 30 + Math.floor((150 - gridH) / 2);

  // Phone mode: TURN in the strip (it's R); the demo lights it as the bot turns.
  const phone = usePhoneInput(PHONE);
  const hintInStrip = usePhoneHint(PHONE_HINT);
  // On a phone: bigger tray pieces, lifted and easier to pick (64, section 11).
  const pieceTouch = usePieceTouch();
  const lift = pieceTouch.lift;
  const act = (a: PackAction) => {
    if (a.kind === 'turn') {
      phone.mirror('turn', true);
      // real time: the demo's TURN stays lit a moment.
      window.setTimeout(() => phone.mirror('turn', false), 250);
      mgSfx('pack.rotate');
      setGame((s) => turn(s, a.id));
    } else
      setGame((s) => {
        const out = place(s, a.id, a.at);
        if (out !== s) mgSfx('pack.drop');
        return out;
      });
  };
  useDemoBot(demo && running, game, packItUpBot, act);
  const turnPiece = (id: number | null, by: 1 | 3 = 1) => {
    if (id === null || !running) return;
    mgSfx('pack.rotate');
    setGame((s) => turn(s, id, by));
  };
  useClockTicks(game.timeLeft, running);
  useKeys(running, (key) => {
    if (key !== 'r') return false;
    turnPiece(drag?.id ?? picked);
    return true;
  });

  // The tray's slots: the pieces still out, three to a row.
  const out = game.pieces.filter((p) => p.at === null && p.id !== game.sacked);
  const slotOf = (k: number) => ({
    x: TRAY.x + 8 + (k % 3) * (trayCell(out.length) * 4 + 6),
    y: TRAY.y + 14 + Math.floor(k / 3) * (trayCell(out.length) * 4 + 6),
  });
  // On a phone (and its demo): packed by shape in rows at ¾ of the pack's cell. A piece
  // picked from the tray keeps its place (in its shape when picked) until it's let go.
  const shapeOf = (p: Piece) => {
    const cells = turned(p.cells, drag?.id === p.id && !drag.from ? drag.rot0 : p.rot);
    return {
      id: p.id,
      cols: Math.max(...cells.map((c) => c.col)) + 1,
      rows: Math.max(...cells.map((c) => c.row)) + 1,
    };
  };
  const tray = pieceTouch.look
    ? trayLayout(
        out.filter((p) => !(drag?.id === p.id && drag.from)).map(shapeOf),
        cell,
        trayRoom(TRAY, game.sacked !== null ? TP.sackLine : undefined),
      )
    : null;
  /** Where a tray piece is drawn, and at what cell size. */
  const inTray = (p: Piece, k: number) =>
    tray
      ? { ...(tray.at.get(p.id) ?? { x: TRAY.x, y: TRAY.y }), size: tray.size }
      : { ...slotOf(k), size: trayCell(out.length) };

  // Phone mode: a tap on a placed piece turns it.
  const touch = useRef<{ samples: Sample[]; placed: boolean } | null>(null);
  // A tap is told from a drag by the finger's own timing (the event's time stamp).
  const sample = (e: ReactPointerEvent): Sample => ({
    ...fromScreen(e.clientX, e.clientY),
    t: e.timeStamp,
  });

  const scene = (e: ReactPointerEvent) => toScene(sceneRef.current, e.clientX, e.clientY);
  const startDrag = (e: ReactPointerEvent, p: Piece, k: number) => {
    if (!running || demo) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.button === 2) return turnPiece(p.id);
    const pt = scene(e);
    setPicked(p.id);
    setDrag({
      id: p.id,
      k,
      x: pt.x,
      y: pt.y,
      finger: e.pointerId,
      rot0: p.rot,
      from: p.at,
      lifted: true,
    });
    touch.current = { samples: [sample(e)], placed: p.at !== null };
  };
  const onMove = (e: ReactPointerEvent) => {
    if (!drag || e.pointerId !== drag.finger) return;
    const pt = scene(e);
    setDrag({ ...drag, x: pt.x, y: pt.y });
    touch.current?.samples.push(sample(e));
  };
  /** Where the held piece lands, and whether it's over the pack (from where it's drawn). */
  const landing = (d: NonNullable<typeof drag>, s: { pieces: readonly Piece[] }) => {
    const p = s.pieces.find((x) => x.id === d.id);
    if (!p) return null;
    const at = landingAt(p.cells, p.rot, d.k, d, cell, lift, { x: gridX, y: gridY });
    const drawnY = d.y - lift;
    const overPack =
      d.x >= gridX - cell &&
      d.x <= gridX + gridW + cell &&
      drawnY >= gridY - cell &&
      drawnY <= gridY + gridH + cell;
    return { at, overPack };
  };
  const drop = (d: NonNullable<typeof drag>) => {
    setGame((s) => {
      const l = landing(d, s);
      if (!l) return s;
      if (l.overPack && fits(s, d.id, l.at)) {
        mgSfx('pack.drop');
        return place(s, d.id, l.at);
      }
      // Over the pack but not fitting: it goes back where it was (out if it was out).
      if (l.overPack) return d.from && pieceTouch.on ? place(s, d.id, d.from) : s;
      return takeOut(s, d.id);
    });
  };
  const onUp = (e: ReactPointerEvent) => {
    if (!drag || e.pointerId !== drag.finger) return;
    const d = drag;
    setDrag(null);
    const t = touch.current;
    touch.current = null;
    if (phone.on && t?.placed && classifyGesture([...t.samples, sample(e)])?.kind === 'tap') {
      turnPiece(d.id);
      return;
    }
    drop(d);
  };

  // --- On a phone (64-touch-reworks.md, sections 11 and 12) ---------------------
  // Every piece a finger could pick, by its cells: the pack's, then the tray's (drawn on top).
  const pickable = (): PieceShape<number>[] => {
    const shapes: PieceShape<number>[] = [];
    for (const p of game.pieces) {
      if (!p.at) continue;
      const at = p.at;
      shapes.push({
        id: p.id,
        boxes: turned(p.cells, p.rot).map((c) => ({
          x: gridX + (at.col + c.col) * cell,
          y: gridY + (at.row + c.row) * cell,
          w: cell,
          h: cell,
        })),
      });
    }
    out.forEach((p, k) => {
      const t = inTray(p, k);
      shapes.push({
        id: p.id,
        boxes: turned(p.cells, p.rot).map((c) => ({
          x: t.x + c.col * t.size,
          y: t.y + c.row * t.size,
          w: t.size,
          h: t.size,
        })),
      });
    });
    return shapes;
  };
  // A placed piece held still is taken out of the pack once it lifts (it's in the air).
  const liftHeld = (d: NonNullable<typeof drag>) => {
    if (d.lifted) return d;
    if (d.from) setGame((s) => takeOut(s, d.id));
    return { ...d, lifted: true };
  };
  // A tap (not a drag) is told by the kit: it comes just before that finger's onUp.
  const tapped = useRef(false);
  const fingerTouch = usePlayerTouch(
    sceneRef,
    phone,
    running,
    {
      onDown(at: ScenePoint, finger: number) {
        // The first finger picks; a second one only turns (onSwipe).
        if (drag) return;
        const hit = pickPiece(at, pickable(), pieceTouch.reach);
        const p = hit && game.pieces.find((x) => x.id === hit.id);
        if (!hit || !p) return;
        setPicked(p.id);
        setDrag({
          id: p.id,
          k: hit.box,
          x: at.x,
          y: at.y,
          finger,
          rot0: p.rot,
          from: p.at,
          lifted: false,
        });
      },
      onDrag(_by, at, far, finger) {
        if (!drag || finger !== drag.finger) return;
        const moved = { ...drag, x: at.x, y: at.y };
        setDrag(far > BALANCE.phone.gesture.tapPx ? liftHeld(moved) : moved);
      },
      onSwipe(way, _at, finger) {
        // A second finger's swipe turns the held piece a quarter, about the held cell.
        if (!drag || finger === drag.finger) return;
        const by = turnBy(way);
        if (by === null) return;
        setDrag(liftHeld(drag));
        turnPiece(drag.id, by);
      },
      onTap() {
        tapped.current = true;
      },
      onDoubleTap() {
        tapped.current = true;
      },
      onUp(at, finger) {
        const tap = tapped.current;
        tapped.current = false;
        if (!drag || finger !== drag.finger) return;
        setDrag(null);
        // A tap on a placed piece turns it, as today.
        if (tap && !drag.lifted) {
          if (drag.from) turnPiece(drag.id);
          return;
        }
        drop({ ...drag, x: at.x, y: at.y });
      },
    },
    4,
    true,
  );

  const drawPiece = (p: Piece, x: number, y: number, size: number, grab: boolean) => {
    const cells = turned(p.cells, p.rot);
    const w = Math.max(...cells.map((c) => c.col)) + 1;
    const h = Math.max(...cells.map((c) => c.row)) + 1;
    return (
      <span
        key={p.id}
        className={styles.piece}
        data-picked={(picked === p.id && !demo) || undefined}
        style={{ left: x, top: y, width: w * size, height: h * size }}
      >
        {cells.map((c, k) => {
          // A dark outline only on the piece's outside edges (42-phase-12e.md, section 3).
          const has = (dc: number, dr: number) =>
            cells.some((o) => o.col === c.col + dc && o.row === c.row + dr);
          const item = p.items[k];
          return (
            <span
              key={k}
              className={styles.cell}
              data-top={!has(0, -1) || undefined}
              data-left={!has(-1, 0) || undefined}
              data-right={!has(1, 0) || undefined}
              data-bottom={!has(0, 1) || undefined}
              style={{
                left: c.col * size,
                top: c.row * size,
                width: size,
                height: size,
                background: PU.shades[p.shade] ?? PU.shades[0],
              }}
              onPointerDown={grab ? (e) => startDrag(e, p, k) : undefined}
              onContextMenu={(e) => e.preventDefault()}
            >
              {item && (
                <img
                  className={`${ui.sprite} ${styles.item}`}
                  src={art(`items/${item}`)}
                  alt=""
                  draggable={false}
                />
              )}
            </span>
          );
        })}
      </span>
    );
  };

  const word = (id: string) => {
    const w = turnWord(game.turns, id);
    return w === 'NOW' ? 'PACKING' : w === 'DONE' || w === 'PASSED' ? 'PACKED' : w;
  };

  return (
    <PixelScreen ref={sceneRef} measure={!still}>
      <div
        className={q.play}
        {...(pieceTouch.on
          ? fingerTouch
          : { onPointerMove: onMove, onPointerUp: onUp, onPointerLeave: onUp })}
        onContextMenu={(e) => e.preventDefault()}
      >
        {/* The pack. */}
        <span
          className={styles.pack}
          style={{ left: gridX - 8, top: gridY - 16, width: gridW + 16, height: gridH + 24 }}
        />
        {game.torn.map((torn, i) => {
          const c = i % game.cols;
          const r = Math.floor(i / game.cols);
          return (
            <span
              key={i}
              className={styles.slot}
              data-torn={torn || undefined}
              style={{ left: gridX + c * cell, top: gridY + r * cell, width: cell, height: cell }}
            />
          );
        })}
        {game.pieces
          .filter((p) => p.at && !(p.id === drag?.id && drag.lifted))
          .map((p) =>
            drawPiece(p, gridX + p.at!.col * cell, gridY + p.at!.row * cell, cell, !phone.on),
          )}
        {/* On a phone, a faint shadow where the held piece will land. */}
        {pieceTouch.on &&
          drag?.lifted &&
          (() => {
            const p = game.pieces.find((x) => x.id === drag.id);
            const l = landing(drag, game);
            if (!p || !l?.overPack || !fits(game, p.id, l.at)) return null;
            return turned(p.cells, p.rot).map((c, k) => (
              <span
                key={`shadow-${k}`}
                className={styles.shadow}
                style={{
                  left: gridX + (l.at.col + c.col) * cell,
                  top: gridY + (l.at.row + c.row) * cell,
                  width: cell,
                  height: cell,
                }}
              />
            ));
          })()}
        <span
          className={`${ui.text} ${styles.note}`}
          style={{ left: gridX - 8, top: gridY + gridH + 12, width: gridW + 16 }}
        >
          TORN SPOTS CAN’T HOLD ANYTHING
        </span>

        {/* The tray. */}
        <div
          className={`${ui.box} ${styles.tray}`}
          style={{ left: TRAY.x, top: TRAY.y, width: TRAY.w, height: TRAY.h }}
        >
          <span className={styles.trayTitle}>STILL TO PACK</span>
        </div>
        {tray
          ? out
              .filter((p) => !(p.id === drag?.id && drag.lifted))
              .map((p, k) => {
                const t = inTray(p, k);
                return drawPiece(p, t.x, t.y, t.size, false);
              })
          : out
              .filter((p) => p.id !== drag?.id)
              .map((p, k) => drawPiece(p, slotOf(k).x, slotOf(k).y, trayCell(out.length), true))}
        {/* On a phone TURN is in the strip. */}
        {!phone.on && (
          <button
            type="button"
            className={`${ui.button} ${styles.turn}`}
            onClick={() => turnPiece(picked)}
            disabled={!running || demo || picked === null}
          >
            TURN (R)
          </button>
        )}
        {game.sacked !== null && (
          <span className={`${ui.muted} ${styles.sack}`}>THE BIGGEST PIECE IS IN THE SACK</span>
        )}

        {/* The piece being dragged, at the pack's cell size (lifted above the finger on a phone). */}
        {drag?.lifted &&
          (() => {
            const p = game.pieces.find((x) => x.id === drag.id);
            if (!p) return null;
            const top = heldTopLeft(p.cells, p.rot, drag.k, drag, cell, lift);
            return drawPiece(p, top.x, top.y, cell, false);
          })()}

        {!hintInStrip && (
          <p className={`${ui.muted} ${q.hint}`}>
            DRAG GEAR INTO THE PACK. EVERYTHING HAS TO FIT BEFORE TIME RUNS OUT.
          </p>
        )}

        {/* The top HUD. */}
        <div className={`${ui.box} ${hud.name}`}>PACK IT UP</div>
        <div className={`${ui.box} ${hud.meter}`}>
          <span>TIME {clock(Math.ceil(game.timeLeft))}</span>
          <Bar value={game.timeLeft / game.timeSec} live />
        </div>
        <div className={`${ui.box} ${hud.tier}`}>TIER {TIER_LABELS[tier]}</div>
        <TurnBar hikers={hikers} word={word} active={game.over ? undefined : who} />
      </div>
    </PixelScreen>
  );
}
