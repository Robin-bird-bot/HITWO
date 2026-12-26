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
 *
 * Online (88-minigames-online.md, section 6) everyone packs the pack that's
 * up together. A piece in someone's hand moves and turns on every screen,
 * edged in their color, and nobody else can take it.
 */
import { useRef, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';
import { asset } from '../../../config/assets';
import { BALANCE } from '../../../config/balance';
import { speedOf } from '../../../minigames/customMods';
import { packItUpBot, packItUpSeatBot, type PackAction } from '../../../minigames/packItUp/bot';
import {
  canTake,
  fits,
  handOf,
  newPackItUp,
  PACK_IT_UP_RULES,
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
import { useOnlinePlay, useSeats } from '../onlinePlay';
import { mgSfx, useClockTicks, useFrameSounds } from '../sound';
import { useHeldAct, useSeatBots, useShared } from '../useShared';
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
import { useFed } from '../fed';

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
  const seats = useSeats();
  const [game, setGame] = useFed('game', () =>
    newPackItUp(
      {
        ...(seats ? { seats } : {}),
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
  const shared = useShared(game, setGame, PACK_IT_UP_RULES, speedOf(settings));
  const carry = useHeldAct(shared);
  const online = useOnlinePlay();
  useFixedLoop(running && !shared.on, setGame, tick);
  useReportOnce(game, still, onDone, result);
  const sceneRef = useRef<HTMLDivElement>(null);
  /**
   * The piece held: by its cell `k` (in its cells' order, which a turn keeps), the
   * finger at (x, y), which finger it is, its turn when picked (the tray keeps its
   * place in that shape), and where it sat in the pack. On a phone it lifts once the
   * finger moves (or a second finger turns it); until then it stays where it was.
   */
  const [drag, setDrag] = useFed<{
    id: number;
    k: number;
    x: number;
    y: number;
    finger: number;
    rot0: number;
    from: { col: number; row: number } | null;
    lifted: boolean;
  } | null>('drag', null);
  const [picked, setPicked] = useFed<number | null>('picked', null);
  // Online it's in this player's hand only while the game says so (someone else may have been first).
  const inHand = drag && (!shared.on || handOf(game, shared.me)?.id === drag.id) ? drag : null;
  /** Online: what the others hold, and in whose color. */
  const others = (online?.players ?? []).flatMap((p) => {
    const h = p.seat === shared.me ? null : handOf(game, p.seat);
    return h ? [{ ...h, color: p.color }] : [];
  });
  const inOthers = (id: number) => others.some((h) => h.id === id);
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
  useSeatBots(shared, game, game.over, packItUpSeatBot);
  // Online, everyone hears a piece go in or turn.
  useFrameSounds(game, (a, b) => {
    if (!shared.on) return [];
    if (b.turns.at !== a.turns.at) return b.turns.done[packer(a) ?? ''] ? ['pack.drop'] : [];
    const was = new Map(a.pieces.map((p) => [p.id, p]));
    const now = (f: (p: Piece, old: Piece) => boolean) =>
      b.pieces !== a.pieces && b.pieces.some((p) => was.has(p.id) && f(p, was.get(p.id)!));
    return [
      ...(now((p, old) => !!p.at && p.at !== old.at) ? ['pack.drop'] : []),
      ...(now((p, old) => p.rot !== old.rot) ? ['pack.rotate'] : []),
    ];
  });
  const turnPiece = (id: number | null, by: 1 | 3 = 1) => {
    if (id === null || !running) return;
    if (shared.on) {
      shared.act({ k: 'turn', id, by });
      return;
    }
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
  // One that someone else has just taken out of the pack has no place in it yet.
  const out = game.pieces.filter(
    (p) =>
      p.at === null && p.id !== game.sacked && !others.some((h) => h.id === p.id && h.out === true),
  );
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
    if (shared.on && !canTake(game, p.id, shared.me)) return;
    const pt = scene(e);
    if (shared.on) shared.act({ k: 'grab', id: p.id, cell: k, x: pt.x, y: pt.y });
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
    if (shared.on) carry({ k: 'move', id: drag.id, x: pt.x, y: pt.y });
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
    if (shared.on) {
      const l = landing(d, game);
      const back = d.from && pieceTouch.on ? { back: d.from } : {};
      if (l) shared.act({ k: 'put', id: d.id, at: l.overPack ? l.at : null, ...back });
      return;
    }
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
      if (shared.on) shared.act({ k: 'let', id: d.id });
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
      if (!p.at || inOthers(p.id)) continue;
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
      if (inOthers(p.id)) return;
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
    if (d.from) {
      if (shared.on) shared.act({ k: 'out', id: d.id });
      else setGame((s) => takeOut(s, d.id));
    }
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
        if (shared.on) shared.act({ k: 'grab', id: p.id, cell: hit.box, x: at.x, y: at.y });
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
        const next = far > BALANCE.phone.gesture.tapPx ? liftHeld(moved) : moved;
        setDrag(next);
        if (shared.on && next.lifted) carry({ k: 'move', id: drag.id, x: at.x, y: at.y - lift });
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
          if (shared.on) shared.act({ k: 'let', id: drag.id });
          if (drag.from) turnPiece(drag.id);
          return;
        }
        drop({ ...drag, x: at.x, y: at.y });
      },
    },
    4,
    true,
  );

  const drawPiece = (
    p: Piece,
    x: number,
    y: number,
    size: number,
    grab: boolean,
    /** Online: whose hand it's in, by their color. */
    holder?: string,
  ) => {
    const cells = turned(p.cells, p.rot);
    const w = Math.max(...cells.map((c) => c.col)) + 1;
    const h = Math.max(...cells.map((c) => c.row)) + 1;
    return (
      <span
        key={p.id}
        className={styles.piece}
        data-picked={(picked === p.id && !demo && !holder) || undefined}
        data-held={!!holder || undefined}
        style={
          {
            left: x,
            top: y,
            width: w * size,
            height: h * size,
            ...(holder ? { '--holder': holder } : {}),
          } as CSSProperties
        }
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
          .filter((p) => p.at && !(p.id === inHand?.id && inHand.lifted) && !inOthers(p.id))
          .map((p) =>
            drawPiece(p, gridX + p.at!.col * cell, gridY + p.at!.row * cell, cell, !phone.on),
          )}
        {/* The place kept in the pack for a piece someone else picked up from it. */}
        {game.pieces
          .filter((p) => p.at && inOthers(p.id))
          .flatMap((p) =>
            turned(p.cells, p.rot).map((c, k) => (
              <span
                key={`kept-${p.id}-${k}`}
                className={styles.shadow}
                style={{
                  left: gridX + (p.at!.col + c.col) * cell,
                  top: gridY + (p.at!.row + c.row) * cell,
                  width: cell,
                  height: cell,
                }}
              />
            )),
          )}
        {/* On a phone, a faint shadow where the held piece will land. */}
        {pieceTouch.on &&
          inHand?.lifted &&
          (() => {
            const p = game.pieces.find((x) => x.id === inHand.id);
            const l = landing(inHand, game);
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
              .filter((p) => !(p.id === inHand?.id && inHand.lifted) && !inOthers(p.id))
              .map((p, k) => {
                const t = inTray(p, k);
                return drawPiece(p, t.x, t.y, t.size, false);
              })
          : shared.on
            ? // The rest keep their places while pieces are in hand.
              out.map((p, k) =>
                p.id === inHand?.id || inOthers(p.id)
                  ? null
                  : drawPiece(p, slotOf(k).x, slotOf(k).y, trayCell(out.length), true),
              )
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

        {/* The others' pieces, in their colors. */}
        {others.map((h) => {
          const p = game.pieces.find((x) => x.id === h.id);
          if (!p) return null;
          const top = heldTopLeft(p.cells, p.rot, h.cell, h, cell, 0);
          return drawPiece(p, top.x, top.y, cell, false, h.color);
        })}
        {/* The piece being dragged, at the pack's cell size (lifted above the finger on a phone). */}
        {inHand?.lifted &&
          (() => {
            const p = game.pieces.find((x) => x.id === inHand.id);
            if (!p) return null;
            const top = heldTopLeft(p.cells, p.rot, inHand.k, inHand, cell, lift);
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
