/**
 * Picture Puzzle on the GPS (docs/design/13-minigames-puzzles-2.md, section
 * 3; mockups 6-picture-puzzle.png and 10-picture-photos.png), in scene
 * units (320 × 240). Pictures are Wyatt's photos, 120 × 120, cut into 4 × 4
 * to 7 × 7 jigsaw pieces (94-practice-postcards-and-version.md, section 3;
 * mock-ups 94-postcards-tier*.png). JigsawArt.tsx draws them; a piece's square
 * is what's grabbed and dropped, not its tabs.
 *
 * - Drag the top piece of a pile onto any cell, or tap it and then tap a
 *   cell. Pieces in a grid can be dragged to another cell (they swap) or
 *   back onto any pile.
 * - Two hikers: two pictures side by side, one shared tray. With more,
 *   the next pair plays after.
 * - Tier I: a piece in its own spot clicks and locks, and a thumbnail of
 *   the finished picture shows. A finished picture glows and locks.
 * - Tiers I and II: an empty cell shows the outline of its piece.
 * - Tiers IV and V: pieces start turned. R turns the one in hand (or tapped),
 *   and a right-click any loose one; on a phone, TURN, or a second finger's
 *   tap while one's dragged.
 * - The first time a piece lands in its own spot, the clock gains time and
 *   "+2 S" shows over it.
 * - Online (88-minigames-online.md, section 6) every player moves pieces at
 *   once. A piece in someone's hand is outlined in their color, and nobody
 *   else can take it.
 */
import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from 'react';
import { BALANCE } from '../../../config/balance';
import { speedOf } from '../../../minigames/customMods';
import { holderOf } from '../../../minigames/hands';
import {
  picturePuzzleBot,
  picturePuzzleDemo,
  type PicturePuzzleTap,
} from '../../../minigames/picturePuzzle/bot';
import {
  BETWEEN_SEC,
  canGrab,
  carried,
  handOf,
  isGrid,
  isPictureName,
  lands,
  move,
  newPicturePuzzle,
  nextRound,
  PICTURE_PUZZLE_RULES,
  pieceAt,
  pileNow,
  playing,
  result,
  spotOf,
  tick,
  turn,
  type PicturePuzzleState,
  type Spot,
} from '../../../minigames/picturePuzzle/logic';
import { useDemoBot, useDemoMode } from '../demo';
import { HikerToken } from '../HikerToken';
import { PixelScreen } from '../PixelScreen';
import { clock, pickOf, tierOf, type PuzzleRunProps } from '../puzzleProps';
import { toScene } from '../sceneCoords';
import { mgSfx, useFrameSounds } from '../sound';
import ui from '../gpsUi.module.css';
import styles from './PicturePuzzle.module.css';
import { prepNumber } from '../../../minigames/prepare';
import { frameSec, useGameSpeedRef } from '../gameClock';
import { useKeys } from '../quick/useQuick';
import { BoardArt, PieceArt } from './JigsawArt';
import { PHONE, PHONE_TURNS } from './phonePicturePuzzle';
import { pictureArt, useJigsaw } from './useJigsaw';
import { pickPiece, usePieceTouch, type PieceShape } from '../phone/pieces';
import { usePhoneInput } from '../phone/usePhoneInput';
import { useOnlinePlay, useSeats } from '../onlinePlay';
import { useHeldAct, useSeatBots, useShared } from '../useShared';
import { useFed } from '../fed';

const PP = BALANCE.minigames.picturePuzzle;
const PICTURE = 120;
const FIXED = 1 / 60;

/** Where things are on the screen for a round: each grid's top-left, and each pile. */
function layout(s: PicturePuzzleState) {
  const two = s.grids.length === 2;
  const grids = two
    ? [
        { x: 34, y: 28 },
        { x: 166, y: 28 },
      ]
    : [{ x: 100, y: 28 }];
  const piece = PICTURE / s.grid;
  const trayTop = 164;
  const slot = 312 / s.piles.length;
  const piles = s.piles.map((_, k) => ({
    x: 4 + slot * k + (slot - piece - 10) / 2,
    // Clear of the hint, tabs and all.
    y: trayTop + 37 - piece / 2,
  }));
  return { grids, piles, piece, trayTop };
}

export function PicturePuzzle({ settings, hikers, seed, onDone, still = false }: PuzzleRunProps) {
  // On a phone (64-touch-reworks.md, section 11): the held piece is drawn [30 px] above the
  // finger, with a faint shadow where it'll land, and lands there; a finger on no piece
  // picks the nearest within [12 px]. The pieces keep their size.
  const pieceTouch = usePieceTouch();
  const lift = pieceTouch.lift;
  const tier = tierOf(settings);
  const gridPick = Number(pickOf(settings, 'grid'));
  const turnsPick = pickOf(settings, 'turns');
  const thumbPick = pickOf(settings, 'thumbnail');
  const picturePick = pickOf(settings, 'picture');
  const seats = useSeats();
  const [game, setGame] = useFed('game', () =>
    newPicturePuzzle(
      {
        ...(seats ? { seats } : {}),
        tier,
        grid: isGrid(gridPick) ? gridPick : 'auto',
        turns: turnsPick === 'on' ? true : turnsPick === 'off' ? false : 'auto',
        secPerPiece: typeof settings.secPerPiece === 'number' ? settings.secPerPiece : 'auto',
        rightSpotSec: typeof settings.rightSpot === 'number' ? settings.rightSpot : 'auto',
        picture: isPictureName(picturePick) ? picturePick : 'random',
        extraSec: prepNumber(settings, 'prep.extraSec'),
        corners: prepNumber(settings, 'prep.corners') > 0,
      },
      hikers.map((h) => h.id),
      seed,
    ),
  );
  // Phone mode: with turned pieces, TURN is in the right strip.
  const phone = usePhoneInput(game.turns ? PHONE_TURNS : PHONE);
  const sprite = useJigsaw(game);
  const shared = useShared(game, setGame, PICTURE_PUZZLE_RULES, speedOf(settings));
  const carry = useHeldAct(shared);
  const online = useOnlinePlay();
  useSeatBots(shared, game, game.phase === 'over', picturePuzzleBot);
  const sceneRef = useRef<HTMLDivElement>(null);
  /** A piece picked up: from where, and (while dragging) where the pointer is. */
  const [held, setHeld] = useFed<{
    id: number;
    from: Spot;
    pointer: number;
    at: { x: number; y: number };
    start: { x: number; y: number };
    moved: boolean;
    /** Online: it was in hand already (tapped before), so another tap lets go of it. */
    again: boolean;
  } | null>('held', null);
  const [picked, setPicked] = useFed<Spot | null>('picked', null);
  const reported = useRef(false);
  const byId = (id: string) => hikers.find((h) => h.id === id)!;
  const L = layout(game);
  const who = playing(game);
  const thumbnails = thumbPick === 'on' || (thumbPick !== 'off' && tier <= PP.thumbnailUpTo);

  // The round's clock: fixed steps, as fast as the screen draws.
  const running = !still && game.phase === 'play';
  // The game's clock: Slower Minigames slows it (56, section 9.7).
  const speed = useGameSpeedRef();
  useEffect(() => {
    if (!running || shared.on) return;
    let last = performance.now();
    let spare = 0;
    let frame = requestAnimationFrame(function loop(now) {
      spare = Math.min(0.25, spare + frameSec(now - last, speed.current));
      last = now;
      const steps = Math.floor(spare / FIXED);
      spare -= steps * FIXED;
      if (steps > 0) setGame((s) => tick(s, steps * FIXED));
      frame = requestAnimationFrame(loop);
    });
    return () => cancelAnimationFrame(frame);
  }, [running, setGame, shared.on, speed]);
  const left = game.timeLeft;
  const note =
    game.bonusNote && game.elapsed - game.bonusNote.at < PP.bonusNoteSec ? game.bonusNote : null;

  // A round ended: a moment to see it, then the next pair (or the results).
  useEffect(() => {
    if (still || shared.on || game.phase !== 'between') return;
    // real time: a pause between rounds, with no clock running.
    const id = window.setTimeout(() => {
      setPicked(null);
      setGame((s) => nextRound(s));
    }, BETWEEN_SEC * 1000);
    return () => window.clearTimeout(id);
  }, [game.phase, game.round, still, shared.on, setPicked, setGame]);
  const passed = who.filter((id) => game.results[id] === 'passed').map((id) => byId(id).name);
  const message =
    game.phase !== 'between'
      ? null
      : passed.length === who.length
        ? `${passed.join(' and ')}: done!`
        : passed.length
          ? `${passed.join(' and ')} finished. Time’s up for the rest.`
          : 'Time’s up';

  useEffect(() => {
    if (game.phase !== 'over' || still || reported.current) return;
    reported.current = true;
    onDone(result(game));
  }, [game, still, onDone]);

  // Online, everyone hears a piece lock.
  useFrameSounds(game, (a, b) =>
    shared.on && b.round === a.round && b.locked.some((l, id) => l && !a.locked[id])
      ? ['puzzle.snap']
      : shared.on && b.round === a.round && b.turned !== a.turned
        ? ['mg.turn']
        : [],
  );

  /** Online: the piece in this player's hand. One tapped and not moved stays where it lies. */
  const mine = shared.on ? handOf(game, shared.me) : null;
  const tapped = mine && !mine.at && !(held && held.id === mine.id) ? spotOf(game, mine.id) : null;
  /** The piece picked with a tap, to put down with the next one. */
  const selected = shared.on ? tapped : picked;
  /** The color of the other player who's holding a piece. */
  const holderColor = (id: number): string | undefined => {
    const seat = game.online ? holderOf(game.online.hands, id) : null;
    return seat === null || seat === shared.me
      ? undefined
      : online?.players.find((p) => p.seat === seat)?.color;
  };
  const edge = (id: number | null) => {
    const color = id === null ? undefined : holderColor(id);
    return color ? { outline: `1px solid ${color}`, outlineOffset: 0.5 } : {};
  };

  /** The spot under a scene point: a grid cell or a pile. */
  const spotAt = (p: { x: number; y: number }): Spot | null => {
    for (let picture = 0; picture < L.grids.length; picture++) {
      const g = L.grids[picture]!;
      const c = Math.floor((p.x - g.x) / L.piece);
      const r = Math.floor((p.y - g.y) / L.piece);
      if (c >= 0 && c < game.grid && r >= 0 && r < game.grid)
        return { kind: 'cell', picture, cell: r * game.grid + c };
    }
    for (let pile = 0; pile < L.piles.length; pile++) {
      const at = L.piles[pile]!;
      if (
        p.x >= at.x - 4 &&
        p.x <= at.x + L.piece + 10 &&
        p.y >= at.y - 4 &&
        p.y <= at.y + L.piece + 8
      )
        return { kind: 'pile', pile };
    }
    return null;
  };

  const doMove = (from: Spot, to: Spot) => {
    if (shared.on) {
      if (mine) shared.act({ k: 'put', id: mine.id, to });
      return;
    }
    const next = move(game, from, to);
    if (next === game) return;
    const id = pieceAt(game, from);
    if (id !== null && next.locked[id] && !game.locked[id]) mgSfx('puzzle.snap');
    setGame(next);
  };

  /** A quarter turn, clockwise. One that's in the air counts once it's put down. */
  const turnPiece = (id: number | null) => {
    if (id === null || !running) return;
    if (shared.on) {
      shared.act({ k: 'turn', id });
      return;
    }
    const next = turn(game, id, held?.id === id && held.moved);
    if (next === game) return;
    mgSfx('mg.turn');
    setGame(next);
  };
  const inHandOrPicked = held?.id ?? (selected ? pieceAt(game, selected) : null);
  useKeys(running && game.turns, (key) => {
    if (key !== 'r') return false;
    turnPiece(inHandOrPicked);
    return true;
  });
  /** A press while a piece is dragged: a second finger's turns it, and nothing else picks one up. */
  const busy = (e: ReactPointerEvent): boolean => {
    if (!held) return false;
    e.stopPropagation();
    if (e.pointerType === 'touch' && e.pointerId !== held.pointer) turnPiece(held.id);
    return true;
  };

  // The pop-up's demo: the bot taps a piece, turns it and taps its cell.
  const demo = useDemoMode();
  const middleOf = (s: Spot) => {
    const g = s.kind === 'cell' ? L.grids[s.picture]! : L.piles[s.pile]!;
    const [col, row] =
      s.kind === 'cell' ? [s.cell % game.grid, Math.floor(s.cell / game.grid)] : [0, 0];
    return { x: g.x + (col + 0.5) * L.piece, y: g.y + (row + 0.5) * L.piece };
  };
  useDemoBot(demo && running, game, picturePuzzleDemo, (a: PicturePuzzleTap) => {
    if (a.k === 'turn') {
      phone.mirror('turn', true);
      // real time: the demo's TURN stays lit a moment.
      window.setTimeout(() => phone.mirror('turn', false), 200);
      setGame((s) => turn(s, a.id));
      return;
    }
    phone.mark({ kind: 'tap', ...middleOf(a.k === 'pick' ? a.from : a.to) });
    if (a.k === 'put') setGame((s) => move(s, a.from, a.to));
    setPicked(a.k === 'pick' ? a.from : null);
  });

  const onDown = (e: ReactPointerEvent, from: Spot) => {
    // A right-click turns (onContextMenu); it doesn't pick up.
    if (busy(e) || e.button !== 0 || e.ctrlKey) return;
    if (!running || pieceAt(game, from) === null) return;
    const id = pieceAt(game, from)!;
    if (game.locked[id] || (shared.on && !canGrab(game, id, shared.me))) return;
    e.stopPropagation();
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    const at = toScene(sceneRef.current, e.clientX, e.clientY);
    setHeld({
      id,
      from,
      pointer: e.pointerId,
      at,
      start: at,
      moved: false,
      again: mine?.id === id,
    });
    // With another one picked, a tap here puts that one down.
    if (shared.on && !tapped) shared.act({ k: 'grab', id });
  };
  // On a phone, a finger on no piece (and nothing picked to put down) picks the nearest
  // movable one within [12 px]: a pile's top, or an unlocked piece in a picture.
  const onDownNear = (e: ReactPointerEvent) => {
    if (busy(e) || !pieceTouch.on || !running || selected) return;
    const p = toScene(sceneRef.current, e.clientX, e.clientY);
    const near: PieceShape<Spot>[] = [];
    game.grids.forEach((g, picture) => {
      const at = L.grids[picture]!;
      g.forEach((id, cell) => {
        if (id === null || game.locked[id] || carried(game, id)) return;
        near.push({
          id: { kind: 'cell', picture, cell },
          boxes: [
            {
              x: at.x + (cell % game.grid) * L.piece,
              y: at.y + Math.floor(cell / game.grid) * L.piece,
              w: L.piece,
              h: L.piece,
            },
          ],
        });
      });
    });
    game.piles.forEach((_, k) => {
      if (pileNow(game, k).length === 0) return;
      const at = L.piles[k]!;
      near.push({
        id: { kind: 'pile', pile: k },
        boxes: [{ x: at.x, y: at.y, w: L.piece, h: L.piece }],
      });
    });
    const hit = pickPiece(p, near, pieceTouch.reach);
    if (hit) onDown(e, hit.id);
  };
  const onMove = (e: ReactPointerEvent) => {
    if (!held || held.pointer !== e.pointerId) return;
    const at = toScene(sceneRef.current, e.clientX, e.clientY);
    const moved = held.moved || Math.hypot(at.x - held.start.x, at.y - held.start.y) > 3;
    setHeld({ ...held, at, moved });
    if (!shared.on || !moved) return;
    if (!held.moved && mine?.id !== held.id) shared.act({ k: 'grab', id: held.id });
    carry({ k: 'move', id: held.id, x: at.x, y: at.y - lift });
  };
  /** Where a dragged piece lands: the spot under it as drawn (lifted on a phone). */
  const landingOf = (at: { x: number; y: number }) => spotAt({ x: at.x, y: at.y - lift });
  const onUp = (e: ReactPointerEvent) => {
    if (held && held.pointer === e.pointerId) {
      const to = landingOf(toScene(sceneRef.current, e.clientX, e.clientY));
      if (shared.on) {
        // A drag puts it down. A tap keeps it in hand, or puts down the one picked before.
        const same = mine?.id === held.id;
        if (held.moved) shared.act({ k: 'put', id: held.id, to });
        else if (mine && !same) shared.act({ k: 'put', id: mine.id, to: held.from });
        else if (held.again) shared.act({ k: 'put', id: held.id, to: null });
        setHeld(null);
        return;
      }
      if (held.moved) {
        const away = !to || JSON.stringify(to) === JSON.stringify(held.from);
        // Let go where it was: one turned upright in hand counts now.
        if (away) setGame(lands(game, held.id));
        else doMove(held.from, to);
        setPicked(null);
      } else {
        // A tap: pick it up (or put it down where something else is selected).
        const same = selected && JSON.stringify(selected) === JSON.stringify(held.from);
        if (selected && !same) doMove(selected, held.from);
        setPicked(same || selected ? null : held.from);
      }
      setHeld(null);
      return;
    }
    // A tap on an empty cell or pile with a piece selected: put it there.
    if (selected && running) {
      const to = spotAt(toScene(sceneRef.current, e.clientX, e.clientY));
      if (to) doMove(selected, to);
      else if (mine) shared.act({ k: 'put', id: mine.id, to: null });
      setPicked(null);
    }
  };
  const onCancel = () => {
    if (mine && held?.id === mine.id) shared.act({ k: 'put', id: mine.id, to: null });
    setHeld(null);
  };

  const isSel = (s: Spot) => selected !== null && JSON.stringify(selected) === JSON.stringify(s);
  // Online it's only in this player's hand while the game says so (someone else may have been first).
  const heldId = !held?.moved
    ? null
    : !shared.on
      ? pieceAt(game, held.from)
      : mine?.id === held.id
        ? held.id
        : null;
  /** Pieces off the board, in someone's hand. */
  const away = (id: number) => id === heldId || carried(game, id);

  /** What helps with this tier's pieces (94, section 3.4). */
  const hint = game.turns
    ? pieceTouch.look
      ? 'TURN turns the piece you hold.'
      : 'R or right-click turns a piece.'
    : tier <= PP.outlinesUpTo
      ? 'The shapes show what fits where.'
      : 'Flat edges go around the outside.';

  return (
    <PixelScreen ref={sceneRef} measure={!still}>
      <div
        className={styles.play}
        onPointerDown={onDownNear}
        onContextMenu={(e) => {
          // A right-click turns a piece where it lies (or in hand). A finger's long press doesn't.
          e.preventDefault();
          if (pieceTouch.look || demo) return;
          const spot = spotAt(toScene(sceneRef.current, e.clientX, e.clientY));
          turnPiece(held?.id ?? (spot && pieceAt(game, spot)));
        }}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onCancel}
      >
        <div className={`${ui.box} ${styles.clock}`} data-low={left <= 10 || undefined}>
          {clock(left)}
        </div>

        {/* Each hiker's picture. */}
        {game.grids.map((g, picture) => {
          const at = L.grids[picture]!;
          const hiker = byId(who[picture]!);
          return (
            <div key={picture}>
              <span className={styles.label} style={{ left: at.x, top: at.y - 11 }}>
                <HikerToken
                  hiker={hiker}
                  size={8}
                  state={game.done[picture] ? 'safe' : 'waiting'}
                />
                <span className={ui.text}>{hiker.name}’s picture</span>
                {thumbnails && (
                  <span
                    className={styles.thumb}
                    style={{ backgroundImage: `url(${pictureArt(game.pictureOf[hiker.id]!)})` }}
                    aria-label="The finished picture"
                  />
                )}
              </span>
              <div
                className={styles.grid}
                data-done={game.done[picture] || undefined}
                style={{ left: at.x, top: at.y, width: PICTURE, height: PICTURE }}
              >
                <BoardArt
                  cells={JSON.stringify(g.map((id) => (id === null || away(id) ? null : id)))}
                  grid={game.grid}
                  cut={game.cuts[picture]!}
                  outlines={tier <= PP.outlinesUpTo}
                  sprite={sprite}
                />
                {g.map((id, cell) => {
                  const spot: Spot = { kind: 'cell', picture, cell };
                  const x = (cell % game.grid) * L.piece;
                  const y = Math.floor(cell / game.grid) * L.piece;
                  return (
                    <span
                      key={cell}
                      className={styles.cell}
                      data-selected={isSel(spot) || undefined}
                      style={{ left: x, top: y, width: L.piece, height: L.piece }}
                    >
                      {id !== null && !away(id) && (
                        <span
                          className={styles.piece}
                          data-locked={game.locked[id] || undefined}
                          style={{ width: L.piece, height: L.piece, ...edge(id) }}
                          onPointerDown={(e) => onDown(e, spot)}
                        />
                      )}
                    </span>
                  );
                })}
              </div>
            </div>
          );
        })}

        {/* The right-spot bonus, over its piece. */}
        {note && L.grids[note.picture] && (
          <span
            key={note.at}
            className={styles.bonus}
            role="status"
            style={{
              left: L.grids[note.picture]!.x + ((note.cell % game.grid) + 0.5) * L.piece,
              top: L.grids[note.picture]!.y + Math.floor(note.cell / game.grid) * L.piece,
            }}
          >
            +{note.sec} S
          </span>
        )}

        {/* The tray: piles where only the top piece shows. */}
        <div className={styles.tray} style={{ top: L.trayTop }}>
          <span className={`${ui.text} ${styles.trayWords}`}>{hint}</span>
        </div>
        {game.piles.map((_, k) => {
          const pile = pileNow(game, k);
          const at = L.piles[k]!;
          const spot: Spot = { kind: 'pile', pile: k };
          const top = pile.at(-1);
          const under = Math.min(3, Math.max(0, pile.length - 1));
          return (
            <span key={k} className={styles.pile} style={{ left: at.x, top: at.y }}>
              {Array.from({ length: under }, (_, d) => (
                <span
                  key={d}
                  className={styles.under}
                  style={{
                    left: (under - d) * 1.5,
                    top: (under - d) * 1.5,
                    width: L.piece,
                    height: L.piece,
                  }}
                />
              ))}
              {top !== undefined && top !== heldId ? (
                <>
                  <PieceArt id={top} grid={game.grid} sprite={sprite} />
                  <span
                    className={styles.piece}
                    data-selected={isSel(spot) || undefined}
                    style={{ width: L.piece, height: L.piece, ...edge(top) }}
                    onPointerDown={(e) => onDown(e, spot)}
                  />
                </>
              ) : (
                <span className={styles.empty} style={{ width: L.piece, height: L.piece }} />
              )}
              {pile.length > 0 && (
                <span className={`${ui.text} ${styles.count}`} style={{ left: L.piece + 7 }}>
                  x{pile.length}
                </span>
              )}
            </span>
          );
        })}

        {/* On a phone, a faint shadow where the dragged piece will land. */}
        {pieceTouch.on &&
          held?.moved &&
          heldId !== null &&
          (() => {
            const to = landingOf(held.at);
            if (!to) return null;
            const at =
              to.kind === 'pile'
                ? L.piles[to.pile]!
                : {
                    x: L.grids[to.picture]!.x + (to.cell % game.grid) * L.piece,
                    y: L.grids[to.picture]!.y + Math.floor(to.cell / game.grid) * L.piece,
                  };
            return (
              <span
                className={styles.shadow}
                style={{ left: at.x, top: at.y, width: L.piece, height: L.piece }}
              />
            );
          })()}

        {/* The others' pieces, in their colors. */}
        {Object.values(game.online?.hands ?? {}).map((h) =>
          h.at && h.id !== mine?.id ? (
            <span
              key={h.id}
              className={`${styles.piece} ${styles.dragging}`}
              style={{
                width: L.piece,
                height: L.piece,
                ...edge(h.id),
                left: h.at.x - L.piece / 2,
                top: h.at.y - L.piece / 2,
              }}
            >
              <PieceArt id={h.id} grid={game.grid} sprite={sprite} lifted />
            </span>
          ) : null,
        )}

        {/* The piece being dragged (drawn above the finger on a phone). */}
        {held?.moved && heldId !== null && (
          <span
            className={`${styles.piece} ${styles.dragging}`}
            style={{
              width: L.piece,
              height: L.piece,
              left: held.at.x - L.piece / 2,
              top: held.at.y - lift - L.piece / 2,
            }}
          >
            <PieceArt id={heldId} grid={game.grid} sprite={sprite} lifted />
            {game.turns && !pieceTouch.look && (
              <span
                className={`${ui.text} ${styles.turnTag}`}
                style={{ bottom: L.piece * (1 + PP.tab.knob + PP.tab.reach) + 1.5 }}
              >
                R: turn
              </span>
            )}
          </span>
        )}

        {message && (
          <div className={`${ui.box} ${styles.message}`} role="status">
            {message}
          </div>
        )}
      </div>
    </PixelScreen>
  );
}
