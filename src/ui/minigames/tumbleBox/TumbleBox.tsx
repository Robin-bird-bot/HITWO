/**
 * Tumble Box on the GPS (98-new-games.md, section 3; mock-up
 * 98-tumble-box.png): tilt a ranger's puzzle box, slide over every acorn, and
 * drop out through the hatch.
 *
 * - **Tilt:** the arrows or WASD, or a swipe on the box. One made while
 *   things still slide comes next.
 * - **U** takes back a tilt, as often as the tier says. **R** starts the box
 *   over.
 * - **Out of time:** the box goes back, and its answer plays.
 * - **Online** (section 8) everyone's hikers are in one box, and the players
 *   take turns to tilt it.
 */
import { useEffect, useRef } from 'react';
import { BALANCE } from '../../../config/balance';
import { boardOf, canPlay, nextOf, solvedIt } from '../../../minigames/bank/run';
import { speedOf } from '../../../minigames/customMods';
import { prepNumber } from '../../../minigames/prepare';
import { playing } from '../../../minigames/quick/turns';
import { tumbleBoxBot, tumbleBoxSeatBot } from '../../../minigames/tumbleBox/bot';
import type { Way } from '../../../minigames/tumbleBox/box';
import {
  acornsGot,
  canRestart,
  canUndo,
  newTumbleBox,
  result,
  seatUp,
  tick,
  TUMBLE_BOX_RULES,
  type TumbleBoxState,
} from '../../../minigames/tumbleBox/logic';
import { useReducedMotion } from '../../app/useReducedMotion';
import { BankShell, type FootItem } from '../bank/BankShell';
import bank from '../bank/BankShell.module.css';
import { layer, type Paint } from '../coopGames/pixelCanvas';
import { useDemoBot, useDemoMode } from '../demo';
import { useFed } from '../fed';
import { useOnlinePlay, useSeats } from '../onlinePlay';
import { useGameGestures } from '../phone/useGameGestures';
import { usePhoneInput } from '../phone/usePhoneInput';
import { tierOf, type PuzzleRunProps } from '../puzzleProps';
import { useFixedLoop, useKeys, useReportOnce } from '../quick/useQuick';
import { useClockTicks, useFrameSounds, type FrameSound } from '../sound';
import { useMinigameColors } from '../useMinigameColor';
import { useSeatBots, useShared } from '../useShared';
import { boxLayer, drawTilt, drawTumbleBox, frameOf, middleOf, tableLayer, tiltAt } from './boxArt';
import { PHONE } from './phoneTumbleBox';

const TB = BALANCE.minigames.tumbleBox;
/** THE HATCH IS OPEN stays this long. */
const OPEN_SEC = 1.6;
const KEYS: Readonly<Record<string, Way>> = {
  ArrowUp: 0,
  ArrowRight: 1,
  ArrowDown: 2,
  ArrowLeft: 3,
  w: 0,
  d: 1,
  s: 2,
  a: 3,
};
const WAY_OF = { up: 0, right: 1, down: 2, left: 3 } as const;
const WORDS = ['up', 'right', 'down', 'left'] as const;

function heard(a: TumbleBoxState, b: TumbleBoxState): FrameSound[] {
  if (a.dealt.length !== b.dealt.length || (!a.answer && b.answer)) return [];
  const out: FrameSound[] = [];
  if (b.lean && b.lean.at !== a.lean?.at)
    out.push(b.did === a.did ? ['ui.dragNo', { volume: 0.5 }] : ['shuffle.slide', { volume: 0.7 }]);
  if (a.slide && !b.slide && !b.oops && !b.done) out.push(['blocks.land', { volume: 0.7 }]);
  if (acornsGot(b) > acornsGot(a)) out.push('mg.pop');
  if (b.openedAt !== null && a.openedAt === null) out.push(['compass.lock', { volume: 0.8 }]);
  if (b.fellAt.some((at, i) => at !== null && a.fellAt[i] === null)) out.push('dodge.crumbs');
  if (b.oops && !a.oops) out.push(b.oops.kind === 'bear' ? 'mg.bearUp' : 'dodge.hurt');
  return out;
}

export function TumbleBox({ settings, hikers, seed, onDone, still = false }: PuzzleRunProps) {
  const tier = tierOf(settings);
  const seats = useSeats();
  const [game, setGame] = useFed('game', () =>
    newTumbleBox(
      {
        tier,
        extraSec: prepNumber(settings, 'prep.extraSec'),
        extraUndos: prepNumber(settings, 'prep.undos'),
        seats,
      },
      hikers.map((h) => h.id),
      seed,
    ),
  );
  const shared = useShared(game, setGame, TUMBLE_BOX_RULES, speedOf(settings));
  const online = useOnlinePlay();
  const demo = useDemoMode();
  const running = !still && !game.over;
  useFixedLoop(running && !shared.on, setGame, tick);
  useReportOnce(game, still, onDone, result);
  useSeatBots(shared, game, game.over, tumbleBoxSeatBot);
  const byId = (id: string | undefined) => hikers.find((h) => h.id === id);
  const who = byId(boardOf(game));
  const phone = usePhoneInput(PHONE, { active: who });
  const calm = useReducedMotion();
  const sceneRef = useRef<HTMLDivElement>(null);
  const live = running && canPlay(game);

  const tilt = (way: Way) => live && shared.act({ k: 'tilt', way });
  const undo = () => live && shared.act({ k: 'undo' });
  const restart = () => live && shared.act({ k: 'restart' });
  useDemoBot(demo && running, game, tumbleBoxBot, (way) => {
    phone.mark({ kind: 'swipe', x: 160, y: 123, way: WORDS[way] });
    tilt(way);
  });
  useKeys(running, (k) => {
    if (k === 'u') undo();
    else if (k === 'r') restart();
    else if (KEYS[k] !== undefined) tilt(KEYS[k]);
    else return false;
    return true;
  });
  const swipes = useGameGestures(
    sceneRef,
    { onSwipe: (way) => tilt(WAY_OF[way as keyof typeof WAY_OF]) },
    { on: running && !demo, screen: true },
  );

  useClockTicks(game.answer ? null : game.clock, live);
  useFrameSounds(game, heard);

  const colors = useMinigameColors(hikers);
  const canvas = useRef<HTMLCanvasElement>(null);
  const layers = useRef<{ of: object; table: Paint; box: Paint; over: Paint } | null>(null);
  const f = frameOf(game.room.n);
  const inBox = game.together ? game.turns.order : [boardOf(game) ?? ''];
  // The arrow shows while it's leaning, and a moment after.
  const { lean } = game;
  const arrow = lean && (lean.till === null || game.age - lean.till < 0.15) ? lean.way : null;
  useEffect(() => {
    const c = canvas.current?.getContext('2d');
    if (!c) return;
    if (layers.current?.of !== game.room)
      layers.current = {
        of: game.room,
        table: layers.current?.table ?? tableLayer(),
        box: boxLayer(game, f),
        over: layer(f.side, f.side),
      };
    drawTumbleBox(c, {
      game,
      ...layers.current,
      frame: f,
      colors: inBox.map((id) => colors[id] ?? ''),
      calm,
    });
    if (arrow !== null) drawTilt(c, arrow);
  });

  const next = byId(nextOf(game));
  const up = online?.players.find((p) => p.seat === seatUp(game));
  const foot: FootItem[] = [
    game.together
      ? {
          key: 'board',
          text: `${seatUp(game) === shared.me ? 'YOUR' : `${up?.name ?? ''}’S`} TURN TO TILT · MOVES ${game.did.length}`,
          color: up?.color,
          lit: true,
        }
      : {
          key: 'board',
          text: `${who?.name ?? ''} · MOVES ${game.did.length}`,
          hiker: who,
          lit: true,
        },
    ...(next ? [{ key: 'next', text: `${next.name} NEXT`, hiker: next }] : []),
    ...(phone.on
      ? [{ key: 'undos', text: `UNDOS LEFT ${game.undos}` }]
      : [
          { key: 'how', text: 'ARROWS OR SWIPE TO TILT' },
          {
            key: 'undo',
            text: `U: UNDO (${game.undos})`,
            onPress: undo,
            disabled: !live || !canUndo(game),
          },
          {
            key: 'restart',
            text: 'R: RESTART',
            onPress: restart,
            disabled: !live || !canRestart(game),
          },
        ]),
  ];
  const waiting = !game.over && !playing(game.turns);
  const { oops, room } = game;
  const tagAt = (x: number, up = f.T / 2 + 1) => {
    const p = middleOf(f, room.n, x);
    return { left: Math.max(40, Math.min(280, p.x)), top: Math.max(34, p.y - up) };
  };
  return (
    <BankShell
      ref={sceneRef}
      still={still}
      name="TUMBLE BOX"
      tier={tier}
      meter={{
        label: `ACORNS ${acornsGot(game)} OF ${room.acorns.length}`,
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
      end={game.done && !game.answer && !game.over && !solvedIt(game) ? 'OUT OF TIME' : null}
      {...swipes}
    >
      <canvas ref={canvas} className={bank.board} width={320} height={240} />
      {arrow !== null && (
        <span
          className={bank.word}
          style={{ left: tiltAt(arrow).x, top: tiltAt(arrow).y + 13 }}
          aria-hidden
        >
          TILT
        </span>
      )}
      {oops && game.age - oops.at < TB.oopsSec && (
        <span className={`${bank.tag} ${bank.oops}`} style={tagAt(game.box.at[oops.who]!)}>
          {oops.kind === 'thorns' ? 'OUCH' : 'CAUGHT'}
        </span>
      )}
      {game.openedAt !== null && !oops && !game.done && game.age - game.openedAt < OPEN_SEC && (
        <span className={bank.tag} style={tagAt(room.hatch)}>
          THE HATCH IS OPEN
        </span>
      )}
    </BankShell>
  );
}
