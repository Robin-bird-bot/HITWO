/**
 * Honey Beekout on the GPS (47-opportunities-and-new-challenges.md, section
 * 8.2; 48-hikers-games-and-gallery.md, section 6.7): comb at the top, the
 * honey dipper at the bottom in the playing hiker's color, and a bee for the
 * ball. Move with the pointer (or ← →); click, tap or Space launches a bee
 * waiting on the dipper. Catch the honey jars before the clock runs out.
 * On a phone (60-phone-controls.md, section 8): drag anywhere and the
 * dipper follows your finger; LAUNCH in the right strip, or a tap.
 *
 * - The bottom bar shows each hiker's chances left; a drop costs one.
 * - Bricks darken the tougher they are; swap bricks have arrows, bee bricks
 *   stripes, honey bricks a jar.
 */
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { BALANCE } from '../../../config/balance';
import { beekoutBot } from '../../../minigames/beekout/bot';
import {
  aim,
  beekoutWord,
  chancesOf,
  current,
  launch,
  newBeekout,
  playing,
  result,
  steer,
  tick,
  type Block,
} from '../../../minigames/beekout/logic';
import { extraLivesOf } from '../../../minigames/customMods';
import { g, RED } from '../../../minigames/greens';
import { useDemoBot, useDemoMode } from '../demo';
import { tierOf, type PuzzleRunProps } from '../puzzleProps';
import { toScene } from '../sceneCoords';
import { mgSfx, useClockTicks } from '../sound';
import { Squares } from '../quick/TurnBar';
import { useFixedLoop, useKeys, useReportOnce } from '../quick/useQuick';
import { usePhoneInput } from '../phone';
import { usePlayerTouch } from '../phone/playTouch';
import { GameShell, Scene } from '../shell/GameShell';
import { BEEKOUT_PHONE } from './phoneBeekout';
import { useFed } from '../fed';

const BK = BALANCE.minigames.beekout;

/** A brick's fill: darker the more hits it has left (honey stays light enough to read). */
function brickFill(b: Block): string {
  const tough = Math.max(0, b.hits - 1);
  if (b.kind === 'honey') return g(9 - tough);
  if (b.kind === 'bee') return g(5 - tough);
  return g(4 - tough);
}

function BeeArt({ x, y, t, small = false }: { x: number; y: number; t: number; small?: boolean }) {
  const flap = Math.sin(t * 40) > 0 ? 2.5 : 1.5;
  return (
    <g transform={small ? `translate(${x} ${y}) scale(0.75) translate(${-x} ${-y})` : undefined}>
      <ellipse cx={x - 1.5} cy={y - 3} rx={2} ry={flap} fill={g(9)} />
      <ellipse cx={x + 1.5} cy={y - 3} rx={2} ry={flap} fill={g(9)} />
      <ellipse cx={x} cy={y} rx={3.6} ry={2.8} fill={g(1)} />
      <path
        d={`M${x - 1} ${y - 2.6} v5.2 M${x + 1.2} ${y - 2.6} v5.2`}
        stroke={g(6)}
        strokeWidth={0.8}
      />
    </g>
  );
}

export function Beekout({ settings, hikers, seed, onDone, still = false }: PuzzleRunProps) {
  const tier = tierOf(settings);
  const [game, setGame] = useFed('game', () =>
    newBeekout(
      { tier, extraLives: extraLivesOf(settings) },
      hikers.map((h) => h.id),
      seed,
    ),
  );
  const sceneRef = useRef<HTMLDivElement>(null);
  const held = useRef({ left: false, right: false });
  const running = !still && !game.over;
  const demo = useDemoMode();
  useFixedLoop(running, setGame, tick);
  useReportOnce(game, still, onDone, result);
  useClockTicks(still ? null : game.clock, running);
  const who = current(game);
  const byId = (id: string) => hikers.find((h) => h.id === id)!;

  // A sound for what just happened.
  const lastAt = game.events.at(-1)?.at ?? -1;
  useEffect(() => {
    if (!running || lastAt < 0) return;
    const now = game.events.filter((e) => e.at === lastAt).map((e) => e.kind);
    if (now.includes('sting')) mgSfx('dodge.hurt');
    else if (now.includes('jar')) mgSfx('res.food');
    else if (now.includes('swap')) mgSfx('dodge.whoosh', { volume: 0.6 });
    else if (now.includes('bee')) mgSfx('dodge.bees', { volume: 0.5 });
    else if (now.includes('break')) mgSfx('pots.shard', { volume: 0.5 });
    else if (now.includes('hit')) mgSfx('pots.shard', { volume: 0.25 });
    // Only when a new event comes in.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastAt]);

  const onMove = (e: ReactPointerEvent) => {
    if (!running || demo) return;
    const p = toScene(sceneRef.current, e.clientX, e.clientY);
    setGame((s) => aim(s, p.x));
  };
  const onDown = (e: ReactPointerEvent) => {
    if (!running || demo) return;
    onMove(e);
    setGame((s) => launch(s));
  };
  const update = () =>
    setGame((s) => steer(s, (held.current.right ? 1 : 0) - (held.current.left ? 1 : 0)));
  useKeys(
    running,
    (k) => {
      if (k === 'ArrowLeft' || k === 'a') held.current.left = true;
      else if (k === 'ArrowRight' || k === 'd') held.current.right = true;
      else if (k === ' ') {
        setGame((s) => launch(s));
        return true;
      } else return false;
      update();
      return true;
    },
    (k) => {
      if (k === 'ArrowLeft' || k === 'a') held.current.left = false;
      else if (k === 'ArrowRight' || k === 'd') held.current.right = false;
      else return;
      update();
    },
  );
  // A phone: the dipper follows a finger anywhere; a tap launches (so does LAUNCH, as Space).
  const phone = usePhoneInput(BEEKOUT_PHONE);
  const touch = usePlayerTouch(sceneRef, phone, running, {
    onDown: (at) => setGame((s) => aim(s, at.x)),
    onDrag: (_by, at) => setGame((s) => aim(s, at.x)),
    onTap: () => setGame((s) => launch(s)),
  });
  // The demo's bot lights LAUNCH as it launches (a phone's pop-up).
  const [botLaunch, setBotLaunch] = useState<number | null>(null);
  useDemoBot(
    demo && running,
    game,
    (s, mem, rng) => beekoutBot(s, mem, rng),
    (a) => {
      if (a === 'launch') {
        setBotLaunch(game.time);
        setGame((s) => launch(s));
      } else setGame((s) => aim(s, a.x));
    },
  );
  const launchLit =
    demo && botLaunch !== null && game.time - botLaunch < BALANCE.phone.reaction.mirrorSec;
  useEffect(() => {
    phone.mirror('launch', launchLit);
  }, [phone, launchLit]);

  const color = who ? byId(who).color : g(3);
  const name = who ? byId(who).name.toUpperCase() : '';
  const recent = (kind: string, sec = 0.8) =>
    game.events.filter((e) => e.kind === kind && game.time - e.at < sec);
  const swapped = recent('swap', 1.2).length > 0;
  const banner = game.over
    ? game.won
      ? 'ALL THE HONEY!'
      : game.lost === 'time'
        ? 'TIME’S UP'
        : game.lost === 'honey'
          ? 'NOT ENOUGH HONEY LEFT'
          : 'EVERYONE GOT STUNG'
    : who && !playing(game)
      ? `STUNG! ${name}, YOUR TURN`
      : swapped && who
        ? `SWAP! ${name} TAKES THE DIPPER`
        : null;
  const clock = Math.ceil(game.clock);

  return (
    <GameShell
      ref={sceneRef}
      still={still}
      name="HONEY BEEKOUT"
      tier={tier}
      meter={{
        label: `HONEY ${game.caught}/${game.need} · ${Math.floor(clock / 60)}:${String(clock % 60).padStart(2, '0')}`,
        value: game.caught / game.need,
      }}
      hint={
        phone.on
          ? BEEKOUT_PHONE.hint
          : 'BOUNCE THE BEE TO BREAK THE COMB. CATCH THE HONEY JARS BEFORE TIME RUNS OUT. EACH BEE YOU DROP COSTS A CHANCE.'
      }
      banner={banner}
      hikers={hikers}
      word={(id) => beekoutWord(game, id)}
      extra={(id) => (
        <Squares
          total={chancesOf(game)}
          lit={game.chances[id] ?? 0}
          label={`${game.chances[id] ?? 0} chances left`}
          color={byId(id).color}
        />
      )}
      active={game.over ? undefined : who}
      {...(phone.on ? touch : { onPointerDown: onDown, onPointerMove: onMove })}
    >
      <Scene>
        <rect width={320} height={240} fill={g(8)} />
        <rect
          x={BK.field.left}
          y={BK.field.top}
          width={BK.field.right - BK.field.left}
          height={BK.field.bottom - BK.field.top}
          fill={g(7)}
        />
        {/* The comb. */}
        {game.blocks.map((b, k) =>
          b.hits <= 0 ? null : (
            <g key={k}>
              <rect
                x={b.x}
                y={b.y}
                width={BK.block.w}
                height={BK.block.h}
                rx={1.5}
                fill={brickFill(b)}
                stroke={g(1)}
                strokeWidth={0.6}
              />
              {b.kind === 'honey' && (
                <path
                  d={`M${b.x + 11} ${b.y + 2} h6 v5 h-6z M${b.x + 12} ${b.y + 1} h4`}
                  fill="none"
                  stroke={g(1)}
                  strokeWidth={0.8}
                />
              )}
              {b.kind === 'bee' && (
                <path
                  d={`M${b.x + 4} ${b.y + 4.5} h20`}
                  stroke={g(1)}
                  strokeWidth={2}
                  strokeDasharray="3 2"
                />
              )}
              {b.kind === 'swap' && (
                <path
                  d={`M${b.x + 8} ${b.y + 3} h12 l-2.5 -1.6 M${b.x + 20} ${b.y + 6} h-12 l2.5 1.6`}
                  fill="none"
                  stroke={g(9)}
                  strokeWidth={0.8}
                />
              )}
              {b.kind === 'comb' && (
                <path
                  d={`M${b.x + 7} ${b.y + 2} l3 2.5 l-3 2.5 l-3 -2.5z M${b.x + 21} ${b.y + 2} l3 2.5 l-3 2.5 l-3 -2.5z`}
                  fill="none"
                  stroke={g(5)}
                  strokeWidth={0.6}
                />
              )}
            </g>
          ),
        )}
        {/* Jars falling. */}
        {game.jars.map((j, k) => (
          <g key={k}>
            <rect
              x={j.x - 3.5}
              y={j.y - 4}
              width={7}
              height={8}
              rx={1.5}
              fill={g(9)}
              stroke={g(1)}
              strokeWidth={0.8}
            />
            <rect x={j.x - 4} y={j.y - 5.5} width={8} height={2} fill={g(1)} />
          </g>
        ))}
        {/* The dipper. */}
        <rect
          x={game.paddle - game.paddleW / 2}
          y={BK.paddleY}
          width={game.paddleW}
          height={5}
          rx={2.5}
          fill={color}
          stroke={g(0)}
          strokeWidth={0.8}
        />
        {game.bees.map((b, k) => (
          <BeeArt key={k} x={b.x} y={b.y} t={game.time + k} small={!!b.brick} />
        ))}
        {recent('grow').map((e, k) => (
          <text
            key={`g${k}`}
            x={e.x}
            y={e.y - 6}
            fontSize={5}
            textAnchor="middle"
            fill={g(1)}
            fontFamily="var(--font-pixel)"
          >
            HONEY HERE NOW
          </text>
        ))}
        {recent('jar').map((e, k) => (
          <text
            key={`j${k}`}
            x={e.x}
            y={e.y - 8 - (game.time - e.at) * 10}
            fontSize={5}
            textAnchor="middle"
            fill={g(1)}
            fontFamily="var(--font-pixel)"
          >
            {`+HONEY +${BK.jarSec} S`}
          </text>
        ))}
        {recent('miss').map((e, k) => (
          <text
            key={`m${k}`}
            x={e.x}
            y={e.y - 6}
            fontSize={5}
            textAnchor="middle"
            fill={RED}
            fontFamily="var(--font-pixel)"
          >
            SPLAT
          </text>
        ))}
      </Scene>
    </GameShell>
  );
}
