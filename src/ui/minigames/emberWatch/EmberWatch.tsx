/**
 * Ember Watch on the GPS (48-hikers-games-and-gallery.md, section 9.6): a
 * camp below a smoking cone at night. Embers streak down at the tents;
 * the hiker throws water from the bucket, and each splash rings out.
 * On a phone (60-phone-controls.md, section 8.7), a tap aims and throws
 * there at once. With AIM: STICK (63-phone-patch.md, section 11) the AIM
 * stick moves the aim and a held THROW keeps throwing there.
 */
import { useEffect, useRef, useState } from 'react';
import { BALANCE } from '../../../config/balance';
import { emberWatchBot } from '../../../minigames/emberWatch/bot';
import {
  GROUND,
  moveAim,
  newEmberWatch,
  result,
  splashR,
  tentsAllowed,
  throwAt,
  tick,
} from '../../../minigames/emberWatch/logic';
import { extraLivesOf } from '../../../minigames/customMods';
import { g, RED } from '../../../minigames/greens';
import { prepNumber } from '../../../minigames/prepare';
import { current, playing, turnWord } from '../../../minigames/quick/turns';
import { useDemoBot, useDemoMode } from '../demo';
import { usePhoneInput } from '../phone';
import { tierOf, type PuzzleRunProps } from '../puzzleProps';
import { toScene } from '../sceneCoords';
import { mgSfx } from '../sound';
import { useFixedLoop, useKeys, useReportOnce } from '../quick/useQuick';
import { GameShell, Scene } from '../shell/GameShell';
import {
  EMBER_AIM_BOX,
  EMBER_WATCH_PHONE,
  emberWatchPhoneHint,
  throwAtAim,
} from './phoneEmberWatch';
import { aimWay } from '../phone/aim';
import { hintFor } from '../phone/scheme';
import { useAimStick } from '../phone/useAimStick';
import { HikerFigure } from '../shell/HikerFigure';

const EW = BALANCE.minigames.emberWatch;
const BUCKET = { x: 160, y: GROUND + 8 };
const AIM_STEP = 7;

export function EmberWatch({ settings, hikers, seed, onDone, still = false }: PuzzleRunProps) {
  const tier = tierOf(settings);
  const [game, setGame] = useState(() =>
    newEmberWatch(
      {
        tier,
        splashExtra: prepNumber(settings, 'prep.splash'),
        extraLives: extraLivesOf(settings),
      },
      hikers.map((h) => h.id),
      seed,
    ),
  );
  const sceneRef = useRef<HTMLDivElement>(null);
  const running = !still && !game.over;
  const demo = useDemoMode();
  useFixedLoop(running, setGame, tick);
  useReportOnce(game, still, onDone, result);
  const who = current(game.turns);
  const byId = (id: string) => hikers.find((h) => h.id === id)!;

  const phone = usePhoneInput(EMBER_WATCH_PHONE);
  /** A throw at `p`; a phone's tap aims there too (no pointer moved it). */
  const fire = (p: { x: number; y: number }, aimThere = false) => {
    const out = throwAt(game, p.x, p.y);
    if (out === game) return;
    mgSfx('crossing.splash', { volume: 0.6 });
    setGame(aimThere ? { ...out, aim: p } : out);
  };
  useKeys(
    running,
    (k) => {
      const d =
        k === 'ArrowLeft' || k === 'a'
          ? [-AIM_STEP, 0]
          : k === 'ArrowRight' || k === 'd'
            ? [AIM_STEP, 0]
            : k === 'ArrowUp' || k === 'w'
              ? [0, -AIM_STEP]
              : k === 'ArrowDown' || k === 's'
                ? [0, AIM_STEP]
                : null;
      if (d) {
        setGame((s) => moveAim(s, d[0]!, d[1]!));
        return true;
      }
      if (k === ' ') {
        fire(game.aim);
        return true;
      }
      return false;
    },
    undefined,
    true,
  );
  useDemoBot(demo && running, game, emberWatchBot, fire);
  // AIM: STICK (63, section 11): the stick moves the game's own aim; THROW throws there.
  const stickAim = phone.on && aimWay(phone.choice) === 'stick';
  const latest = useRef(game);
  useEffect(() => {
    latest.current = game;
  });
  useAimStick({
    phone,
    on: stickAim && running && !demo,
    mark: () => latest.current.aim,
    setMark: (p) => {
      latest.current = { ...latest.current, aim: p };
      setGame((s) => ({ ...s, aim: p }));
    },
    box: EMBER_AIM_BOX,
    fire: () => {
      const s = latest.current;
      // The game's own wait between throws: a held THROW throws as soon as it allows.
      if (throwAtAim(s) === s) return;
      mgSfx('crossing.splash', { volume: 0.6 });
      setGame((x) => throwAtAim(x));
    },
    repeat: true,
  });
  // The pop-up's demo lights THROW as the bot throws.
  const botThrew = demo && game.time - game.lastThrow < BALANCE.phone.reaction.mirrorSec;
  useEffect(() => {
    phone.mirror('throw', botThrew);
  }, [phone, botThrew]);

  const name = who ? byId(who).name.toUpperCase() : '';
  const lost = game.standing.filter((x) => !x).length;
  const allowed = tentsAllowed(game);

  return (
    <GameShell
      ref={sceneRef}
      still={still}
      name="EMBER WATCH"
      tier={tier}
      meter={{
        label: `TENTS ${game.standing.filter(Boolean).length}/${EW.tents.length}`,
        value: game.standing.filter(Boolean).length / EW.tents.length,
      }}
      hint={
        phone.on
          ? (hintFor(EMBER_WATCH_PHONE, phone.choice) ?? emberWatchPhoneHint(allowed))
          : `CLICK TO THROW WATER. LOSE NO MORE THAN ${allowed} TENT${allowed === 1 ? '' : 'S'}.`
      }
      banner={!game.over && who && !playing(game.turns) ? `${name}, YOUR WATCH` : null}
      hikers={hikers}
      word={(id) => turnWord(game.turns, id)}
      active={game.over ? undefined : who}
      onPointerMove={(e) => {
        if (!running || demo || stickAim) return;
        const p = toScene(sceneRef.current, e.clientX, e.clientY);
        setGame((s) => ({ ...s, aim: p }));
      }}
      onPointerDown={(e) => {
        if (!running || demo || stickAim) return;
        e.preventDefault();
        fire(toScene(sceneRef.current, e.clientX, e.clientY), phone.on);
      }}
    >
      <Scene>
        <rect width={320} height={240} fill={g(1)} />
        <path d="M70 120 l50 -70 h20 l50 70z" fill={g(0)} />
        <path d="M120 50 q10 -14 20 0" stroke={RED} strokeWidth={1} fill="none" opacity={0.6} />
        <rect x={0} y={GROUND} width={320} height={44} fill={g(2)} />
        {/* The tents. */}
        {EW.tents.map((x, k) =>
          game.standing[k] ? (
            <g key={k}>
              <path
                d={`M${x - 16} ${GROUND} L${x} ${GROUND - 20} L${x + 16} ${GROUND}z`}
                fill={g(5)}
                stroke={g(8)}
                strokeWidth={0.8}
              />
              <path
                d={`M${x} ${GROUND - 20} V${GROUND} M${x - 4} ${GROUND} L${x} ${GROUND - 9} L${x + 4} ${GROUND}`}
                stroke={g(2)}
                strokeWidth={0.8}
                fill="none"
              />
            </g>
          ) : (
            <g key={k}>
              <path d={`M${x - 16} ${GROUND} l6 -6 l6 3 l4 -7 l5 6 l6 -2 l5 6z`} fill={g(0)} />
              <path
                d={`M${x} ${GROUND - 10} q-4 -8 2 -14 q4 -6 -2 -12`}
                stroke={g(4)}
                strokeWidth={2}
                fill="none"
                opacity={0.6}
              />
            </g>
          ),
        )}
        {/* Embers and their trails. */}
        {game.embers.map((e) => (
          <g key={e.id}>
            <path
              d={`M${e.x - e.vx * 0.3} ${e.y - e.vy * 0.3} L${e.x} ${e.y}`}
              stroke={RED}
              strokeWidth={1.2}
              opacity={0.5}
            />
            <circle cx={e.x} cy={e.y} r={e.kind === 'split' ? 3.4 : 2.4} fill={RED} />
            <circle cx={e.x} cy={e.y} r={1} fill={g(9)} />
          </g>
        ))}
        {/* Water in the air, then the splash. */}
        {game.splashes.map((sp, k) => {
          const age = game.time - sp.at;
          if (age < EW.throwSec) {
            const f = age / EW.throwSec;
            const x = BUCKET.x + (sp.x - BUCKET.x) * f;
            const y = BUCKET.y + (sp.y - BUCKET.y) * f - Math.sin(Math.PI * f) * 30;
            return <circle key={k} cx={x} cy={y} r={2} fill={g(8)} />;
          }
          const r = splashR(sp, game.time, game.splash);
          return r > 0 ? (
            <g key={k}>
              <circle cx={sp.x} cy={sp.y} r={r} fill={g(8)} opacity={0.25} />
              <circle cx={sp.x} cy={sp.y} r={r} fill="none" stroke={g(9)} strokeWidth={1} />
            </g>
          ) : null;
        })}
        {game.puffs.map((p, k) => {
          const age = game.time - p.at;
          return (
            <circle
              key={k}
              cx={p.x}
              cy={p.y - age * 12}
              r={2 + age * 6}
              fill={p.out ? g(7) : g(3)}
              opacity={1 - age}
            />
          );
        })}
        {who && (
          <HikerFigure
            hiker={byId(who)}
            x={BUCKET.x - 12}
            y={GROUND + 18}
            scale={1.4}
            pose="stand"
          />
        )}
        <rect
          x={BUCKET.x - 4}
          y={BUCKET.y + 2}
          width={8}
          height={7}
          fill={g(6)}
          stroke={g(8)}
          strokeWidth={0.6}
        />
        {playing(game.turns) && !game.waveOver && (
          <g stroke={g(9)} strokeWidth={0.8}>
            <circle cx={game.aim.x} cy={game.aim.y} r={5} fill="none" />
            <path
              d={`M${game.aim.x - 8} ${game.aim.y} h4 M${game.aim.x + 4} ${game.aim.y} h4 M${game.aim.x} ${game.aim.y - 8} v4 M${game.aim.x} ${game.aim.y + 4} v4`}
            />
          </g>
        )}
        {game.waveOver && (
          <text
            x={160}
            y={40}
            fontSize={7}
            textAnchor="middle"
            fill={lost > allowed ? RED : g(9)}
            fontFamily="var(--font-pixel)"
          >
            {lost > allowed ? `${lost} TENT${lost === 1 ? '' : 'S'} BURNED` : 'CAMP SAVED!'}
          </text>
        )}
      </Scene>
    </GameShell>
  );
}
