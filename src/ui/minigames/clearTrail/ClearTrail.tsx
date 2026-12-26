/**
 * Clear the Trail on the GPS (98-new-games.md, section 5; mock-up
 * 98-clear-the-trail.png): push the boulders into the holes and the logs
 * across the creeks, then walk out.
 *
 * - **Walk:** the arrows or WASD; on a phone the WALK stick, or a swipe for
 *   one square. Walking into something pushes it.
 * - **U** takes back the last push and the steps since, and **R** puts the
 *   trail back. Both are free.
 * - **Out of time:** the trail goes back, and its answer plays.
 * - **Online** (section 8) everyone's on one trail. The big boulder takes two,
 *   there's no UNDO, and R is held for [2] s.
 */
import { useEffect, useRef } from 'react';
import { boardOf, canPlay, nextOf, solvedIt } from '../../../minigames/bank/run';
import { clearTrailBot, clearTrailSeatBot } from '../../../minigames/clearTrail/bot';
import {
  aloneAt,
  canRestart,
  canUndo,
  CLEAR_TRAIL_RULES,
  heldBack,
  newClearTrail,
  result,
  several,
  tick,
  type ClearTrailState,
} from '../../../minigames/clearTrail/logic';
import { inPlace, placesOf, type Trail } from '../../../minigames/clearTrail/trail';
import { standing, type Way } from '../../../minigames/coopGames/walk';
import { speedOf } from '../../../minigames/customMods';
import { prepNumber } from '../../../minigames/prepare';
import { playing } from '../../../minigames/quick/turns';
import { useReducedMotion } from '../../app/useReducedMotion';
import { BankShell, type FootItem } from '../bank/BankShell';
import bank from '../bank/BankShell.module.css';
import { Bar } from '../Bar';
import { type Paint } from '../coopGames/pixelCanvas';
import { stickFor, useWalk } from '../coopGames/useWalk';
import { useDemoBot, useDemoMode } from '../demo';
import { useFed } from '../fed';
import ui from '../gpsUi.module.css';
import { useSeats } from '../onlinePlay';
import { useGameGestures } from '../phone/useGameGestures';
import { usePhoneInput } from '../phone/usePhoneInput';
import { sendKey } from '../phone/useVirtualKeys';
import { tierOf, type PuzzleRunProps } from '../puzzleProps';
import { useFixedLoop, useKeys, useReportOnce } from '../quick/useQuick';
import { useClockTicks, useFrameSounds, type FrameSound } from '../sound';
import { useMinigameColors } from '../useMinigameColor';
import { useSeatBots, useShared } from '../useShared';
import styles from './ClearTrail.module.css';
import { PHONE } from './phoneClearTrail';
import { drawTrail, groundLayer, middleOf } from './trailArt';

/** THE WAY IS CLEAR stays this long. */
const CLEAR_SEC = 1.8;
const ARROW = { up: 'ArrowUp', right: 'ArrowRight', down: 'ArrowDown', left: 'ArrowLeft' } as const;
const NOBODY = standing({ x: 0, y: 0 });

function heard(a: ClearTrailState, b: ClearTrailState): FrameSound[] {
  if (a.dealt.length !== b.dealt.length || (!a.answer && b.answer)) return [];
  const out: FrameSound[] = [];
  if (b.walkers.some((w, i) => w.t < a.walkers[i]!.t)) out.push(['foot.dirt', { volume: 0.35 }]);
  b.pieces.forEach((p, i) => {
    const was = a.pieces[i]!;
    // (Taken back, or put back: no push.)
    if (p.at === was.at || p.at < was.at) return;
    if (p.kind === 'log')
      out.push(p.done ? ['crossing.splash', { volume: 0.8 }] : ['raft.log', { volume: 0.5 }]);
    else out.push(p.done ? 'blocks.land' : ['act.scavenge.mountain', { volume: 0.4 }]);
  });
  if (b.clearAt !== null && a.clearAt === null) out.push('trans.sign');
  if (aloneAt(b) && !aloneAt(a)) out.push(['ui.dragNo', { volume: 0.6 }]);
  return out;
}

export function ClearTrail({ settings, hikers, seed, onDone, still = false }: PuzzleRunProps) {
  const tier = tierOf(settings);
  const seats = useSeats();
  const [game, setGame] = useFed('game', () =>
    newClearTrail(
      {
        tier,
        extraSec: prepNumber(settings, 'prep.extraSec'),
        hint: prepNumber(settings, 'prep.hint') > 0,
        seats,
      },
      hikers.map((h) => h.id),
      seed,
    ),
  );
  const shared = useShared(game, setGame, CLEAR_TRAIL_RULES, speedOf(settings));
  const demo = useDemoMode();
  const running = !still && !game.over;
  useFixedLoop(running && !shared.on, setGame, tick);
  useReportOnce(game, still, onDone, result);
  useSeatBots(shared, game, game.over, clearTrailSeatBot);
  const byId = (id: string | undefined) => hikers.find((h) => h.id === id);
  const who = byId(boardOf(game));
  const phone = usePhoneInput(PHONE, { active: who });
  const calm = useReducedMotion();
  const sceneRef = useRef<HTMLDivElement>(null);
  const live = running && canPlay(game);
  const seat = shared.on ? shared.me : 0;
  const mine = game.walkers.findIndex((w) => w.seat === seat);
  const together = several(game);

  const undo = () => live && shared.act({ k: 'undo' });
  const back = (on: boolean) => {
    if (together) shared.act({ k: 'back', on });
    else if (on && live) shared.act({ k: 'restart' });
  };
  useDemoBot(demo && running, game, clearTrailBot, (ways) => {
    phone.mirror('walk', stickFor(ways));
    shared.act({ k: 'go', ways });
  });
  useWalk({
    playing: live && mine >= 0,
    walker: game.walkers[mine] ?? NOBODY,
    time: game.time,
    stick: phone.on,
    go: (ways: readonly Way[]) => shared.act({ k: 'go', ways }),
    onKey: () => false,
  });
  useKeys(
    running,
    (k) => {
      if (k === 'u') undo();
      else if (k === 'r') back(true);
      else return false;
      return true;
    },
    (k) => {
      if (k === 'r' && together) back(false);
    },
  );
  // A swipe is a key pressed and let go: one square.
  const swipes = useGameGestures(
    sceneRef,
    {
      onSwipe: (way) => {
        const key = ARROW[way as keyof typeof ARROW];
        if (!key) return;
        sendKey(key, true);
        sendKey(key, false);
      },
    },
    { on: running && !demo },
  );

  useClockTicks(game.answer ? null : game.clock, live);
  useFrameSounds(game, heard);

  const colorOf = useMinigameColors(hikers);
  const canvas = useRef<HTMLCanvasElement>(null);
  const ground = useRef<{ of: Trail; paint: Paint } | null>(null);
  useEffect(() => {
    const c = canvas.current?.getContext('2d');
    if (!c) return;
    if (ground.current?.of !== game.trail)
      ground.current = { of: game.trail, paint: groundLayer(game.trail) };
    drawTrail(c, {
      game,
      ground: ground.current.paint,
      colors: game.walkers.map((w) => colorOf[w.hiker] ?? ''),
      mine: together && live ? mine : -1,
      calm,
    });
  });

  const next = byId(nextOf(game));
  const holding = heldBack(game);
  const foot: FootItem[] = [
    ...game.walkers.map((w, i) => ({
      key: w.hiker,
      text: `${byId(w.hiker)?.name ?? ''} · PUSH`,
      hiker: byId(w.hiker),
      lit: i === mine,
    })),
    ...(next ? [{ key: 'next', text: `${next.name} NEXT`, hiker: next }] : []),
    ...(phone.on
      ? []
      : together
        ? [{ key: 'restart', text: 'HOLD R: RESTART', onHold: back, disabled: !live }]
        : [
            { key: 'undo', text: 'U: UNDO', onPress: undo, disabled: !live || !canUndo(game) },
            {
              key: 'restart',
              text: 'R: RESTART',
              onPress: () => back(true),
              disabled: !live || !canRestart(game),
            },
          ]),
  ];
  const waiting = !game.over && !playing(game.turns);
  const tagAt = (x: number, y: number) => {
    const p = middleOf(game.trail, { x, y });
    return { left: Math.max(44, Math.min(276, p.x)), top: Math.max(34, p.y - 11) };
  };
  const alone = aloneAt(game);
  const { trail, clearAt } = game;
  return (
    <BankShell
      ref={sceneRef}
      still={still}
      name="CLEAR THE TRAIL"
      tier={tier}
      meter={{
        label: `IN PLACE ${inPlace(game.pieces)} OF ${placesOf(trail, game.pieces)}`,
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
      {alone && (
        <span className={bank.tag} style={tagAt(alone.x, alone.y)}>
          NEEDS TWO
        </span>
      )}
      {clearAt !== null && !game.done && game.age - clearAt < CLEAR_SEC && (
        <span className={bank.tag} style={tagAt(trail.exit.x, trail.exit.y - 1)}>
          THE WAY IS CLEAR
        </span>
      )}
      {together && live && holding > 0 && (
        <div className={`${ui.box} ${styles.back}`} role="status">
          HOLD TO PUT THE TRAIL BACK
          <Bar value={holding} />
        </div>
      )}
    </BankShell>
  );
}
