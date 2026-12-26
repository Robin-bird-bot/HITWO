/**
 * Sun Spark on the GPS (98-new-games.md, section 2; mock-up
 * 98-sun-spark.png): the sun low beside the board, its beam, and the pieces
 * that turn it.
 *
 * - **Click near a side** of a piece to push it one square that way; a
 *   mirror's middle flips it. Under the pointer a piece shows its four arrows,
 *   the one a click would use lit, and one just outside its square works too.
 * - **Keys:** TAB picks a piece, the arrows move it, SPACE flips a mirror,
 *   U undoes.
 * - **Out of time:** the screen has dimmed with the sun, and the board's
 *   answer plays.
 * - **Online** (section 8) it's one board. A piece under someone else's
 *   pointer is outlined in their color.
 */
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { boardOf, canPlay, nextOf, solvedIt } from '../../../minigames/bank/run';
import { speedOf } from '../../../minigames/customMods';
import { prepNumber } from '../../../minigames/prepare';
import { playing } from '../../../minigames/quick/turns';
import { sunSparkBot } from '../../../minigames/sunSpark/bot';
import {
  beamOf,
  canMove,
  firesLit,
  isLit,
  newSunSpark,
  playable,
  result,
  smoke,
  SUN_SPARK_RULES,
  tick,
  type Move,
  type SunSparkState,
} from '../../../minigames/sunSpark/logic';
import { useReducedMotion } from '../../app/useReducedMotion';
import { BankShell, type FootItem } from '../bank/BankShell';
import bank from '../bank/BankShell.module.css';
import type { Paint } from '../coopGames/pixelCanvas';
import { useDemoBot, useDemoMode } from '../demo';
import { useFed } from '../fed';
import { useOnlinePlay, useSeats } from '../onlinePlay';
import { usePhoneInput } from '../phone/usePhoneInput';
import { tierOf, type PuzzleRunProps } from '../puzzleProps';
import { useFixedLoop, useKeys, useReportOnce } from '../quick/useQuick';
import { toScene } from '../sceneCoords';
import { useClockTicks, useFrameSounds, useMgLoop, mgSfx, type FrameSound } from '../sound';
import { useHeldAct, useShared } from '../useShared';
import { PHONE } from './phoneSunSpark';
import { drawSun98, frameOf, groundLayer, pointAt, type Pointed } from './sunArt';

/** LIT! stays over a fire this long. */
const LIT_SEC = 1.4;

function heard(a: SunSparkState, b: SunSparkState): FrameSound[] {
  if (a.dealt.length !== b.dealt.length || !!a.answer !== !!b.answer) return [];
  const out: FrameSound[] = [];
  if (b.last && b.last !== a.last) {
    const { kind } = b.pieces[b.last.piece]!;
    out.push(
      kind === 'mirror'
        ? ['compass.ratchet', { volume: 0.8 }]
        : kind === 'glass'
          ? ['puzzle.snap', { volume: 0.6 }]
          : ['blocks.land', { volume: 0.6 }],
    );
  }
  if (firesLit(b) > firesLit(a)) out.push('dodge.flame');
  return out;
}

export function SunSpark({ settings, hikers, seed, onDone, still = false }: PuzzleRunProps) {
  const tier = tierOf(settings);
  const seats = useSeats();
  const [game, setGame] = useFed('game', () =>
    newSunSpark(
      {
        tier,
        extraSec: prepNumber(settings, 'prep.extraSec'),
        hint: prepNumber(settings, 'prep.hint') > 0,
        together: !!seats,
      },
      hikers.map((h) => h.id),
      seed,
    ),
  );
  const shared = useShared(game, setGame, SUN_SPARK_RULES, speedOf(settings));
  const point = useHeldAct(shared);
  const online = useOnlinePlay();
  const demo = useDemoMode();
  const running = !still && !game.over;
  useFixedLoop(running && !shared.on, setGame, tick);
  useReportOnce(game, still, onDone, result);
  const byId = (id: string | undefined) => hikers.find((h) => h.id === id);
  const who = byId(boardOf(game));
  const phone = usePhoneInput(PHONE, { active: who });
  const calm = useReducedMotion();
  const sceneRef = useRef<HTMLDivElement>(null);
  const [over, setOver] = useState<Pointed | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const [bump, setBump] = useState<{ piece: number; move: Move; at: number } | null>(null);
  const live = running && canPlay(game);
  const f = frameOf(game);

  const go = ({ piece, move }: { piece: number; move: Move }) => {
    if (!live) return;
    if (!canMove(game, piece, move)) {
      mgSfx('ui.dragNo', { volume: 0.6 });
      setBump({ piece, move, at: game.time });
      return;
    }
    shared.act({ k: 'move', piece, move });
  };
  const undo = () => live && shared.act({ k: 'undo' });
  useDemoBot(demo && running, game, sunSparkBot, (d) => {
    const p = game.pieces[d.piece]!;
    phone.mark({ kind: 'tap', x: f.x + (p.c + 0.5) * f.T, y: f.y + (p.r + 0.5) * f.T });
    go(d);
  });
  useKeys(running, (k, e) => {
    if (k === 'u') {
      undo();
      return true;
    }
    if (k === 'Tab') {
      const can = game.pieces.flatMap((p, i) => (playable(p) ? [i] : []));
      const at = picked === null ? (e.shiftKey ? 0 : -1) : can.indexOf(picked);
      setPicked(can[(at + (e.shiftKey ? -1 : 1) + can.length) % can.length] ?? null);
      return true;
    }
    const move: Move | undefined = (
      { ArrowUp: 0, ArrowRight: 1, ArrowDown: 2, ArrowLeft: 3, ' ': 'flip' } as const
    )[k];
    if (move === undefined || picked === null) return false;
    go({ piece: picked, move });
    return true;
  });

  const at = (e: ReactPointerEvent) =>
    live && !demo ? pointAt(game, f, toScene(sceneRef.current, e.clientX, e.clientY)) : null;
  const look = (now: Pointed | null) => {
    setOver((was) => (was?.piece === now?.piece && was?.move === now?.move ? was : now));
    if (shared.on) point({ k: 'over', piece: now?.piece ?? null });
  };

  useClockTicks(game.answer ? null : game.clock, live);
  useFrameSounds(game, heard);
  const beam = beamOf(game);
  const up = running && playing(game.turns);
  useMgLoop('ui.tmHum', up && beam.hot, 0.5);
  const burning = game.tinder.some((_, i) => smoke(game, i) > 0);
  useMgLoop('amb.fire', up && burning, firesLit(game) ? 0.6 : 0.3);

  const canvas = useRef<HTMLCanvasElement>(null);
  const ground = useRef<{ of: object; pic: Paint } | null>(null);
  useEffect(() => {
    const c = canvas.current?.getContext('2d');
    if (!c) return;
    if (ground.current?.of !== game.rocks)
      ground.current = { of: game.rocks, pic: groundLayer(game, f) };
    drawSun98(c, {
      game,
      ground: ground.current.pic,
      frame: f,
      time: game.time,
      calm,
      over: live ? over : null,
      picked: live ? picked : null,
      bump: bump && { ...bump, since: game.time - bump.at },
      others: (online?.players ?? []).flatMap((p) => {
        const hand = p.seat === shared.me ? undefined : game.hands[p.seat];
        return hand ? [{ piece: hand.id, color: p.color }] : [];
      }),
    });
  });

  const next = byId(nextOf(game));
  const fires = `FIRES ${firesLit(game)} OF ${game.tinder.length}`;
  const foot: FootItem[] = [
    {
      key: 'board',
      text: `${game.together ? 'EVERYONE’S' : `${who?.name ?? ''}’S`} BOARD · ${fires}`,
      hiker: game.together ? undefined : who,
      lit: true,
    },
    ...(next ? [{ key: 'next', text: `${next.name} NEXT`, hiker: next }] : []),
    ...(phone.on
      ? []
      : [{ key: 'undo', text: 'U: UNDO', onPress: undo, disabled: !live || !game.did.length }]),
  ];
  const waiting = !game.over && !playing(game.turns);
  return (
    <BankShell
      ref={sceneRef}
      still={still}
      name="SUN SPARK"
      tier={tier}
      meter={{
        label: 'SUNSET',
        value: game.answer ? 0 : game.clock / game.sec,
        live: true,
      }}
      hint={PHONE.hint!}
      hikers={hikers}
      active={game.over || game.together ? undefined : who?.id}
      results={game.turns.done}
      foot={foot}
      banner={waiting && who ? `${who.name}, YOUR TURN` : null}
      note={game.answer ? 'HERE’S HOW' : null}
      end={game.done && !game.answer && !game.over && !solvedIt(game) ? 'THE SUN SET' : null}
      onPointerDown={(e) => {
        const p = at(e);
        look(p);
        if (!p) return;
        setPicked(null);
        if (p.move !== null) go({ piece: p.piece, move: p.move });
      }}
      onPointerMove={(e) => e.pointerType === 'mouse' && look(at(e))}
      onPointerUp={(e) => e.pointerType !== 'mouse' && look(null)}
      onPointerCancel={() => look(null)}
      onPointerLeave={() => look(null)}
    >
      <canvas ref={canvas} className={bank.board} width={320} height={240} />
      {game.tinder.map((t, i) =>
        isLit(game, i) && game.age - game.litAt[i]! < LIT_SEC ? (
          <span
            key={i}
            className={bank.tag}
            style={{ left: f.x + (t.c + 0.5) * f.T, top: Math.max(34, f.y + t.r * f.T - 6) }}
          >
            LIT!
          </span>
        ) : null,
      )}
    </BankShell>
  );
}
