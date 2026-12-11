/**
 * Campfire Sing-Along on the GPS (48-hikers-games-and-gallery.md, section
 * 9.4): the party round a fire at night. Three lanes of sparks fall to the
 * line over the flames; each hit plays the next note of the tune, on the
 * hiker's own instrument (50, section 7), which the strip shows.
 */
import { useRef, useState } from 'react';
import { BALANCE } from '../../../config/balance';
import { singAlongBot } from '../../../minigames/campfireSingAlong/bot';
import {
  INSTRUMENT_WORDS,
  newSingAlong,
  noteSound,
  result,
  strum,
  tick,
  verseAccuracy,
} from '../../../minigames/campfireSingAlong/logic';
import { g, RED } from '../../../minigames/greens';
import { current, playing, turnWord } from '../../../minigames/quick/turns';
import { useDemoBot, useDemoMode } from '../demo';
import { tierOf, type PuzzleRunProps } from '../puzzleProps';
import { toScene } from '../sceneCoords';
import { mgSfx } from '../sound';
import { useFixedLoop, useKeys, useReportOnce } from '../quick/useQuick';
import { GameShell, Scene } from '../shell/GameShell';
import { HikerFigure } from '../shell/HikerFigure';
import quick from '../quick/Quick.module.css';
import { PHONE } from './phoneCampfireSingAlong';
import { usePhoneInput } from '../phone/usePhoneInput';

const CF = BALANCE.minigames.campfireSingAlong;
const LANE_X = [124, 160, 196];
const TOP = 28;
const HIT_Y = 148;
const GLYPH = ['←', '↓', '→'];
const KEYS: Readonly<Record<string, number>> = {
  ArrowLeft: 0,
  a: 0,
  ArrowDown: 1,
  s: 1,
  ArrowRight: 2,
  d: 2,
};
const WORD = { perfect: 'PERFECT!', good: 'GOOD', miss: 'MISS' } as const;

export function CampfireSingAlong({
  settings,
  hikers,
  seed,
  onDone,
  still = false,
}: PuzzleRunProps) {
  const phone = usePhoneInput(PHONE);
  const tier = tierOf(settings);
  const [game, setGame] = useState(() =>
    newSingAlong(
      { tier },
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

  const hit = (lane: number) => {
    const out = strum(game, lane);
    if (out === game) return;
    mgSfx(noteSound(game.instruments[current(game.turns) ?? ''] ?? 'beeps', lane, out.hits));
    setGame(out);
  };
  useKeys(running, (k) => {
    const lane = KEYS[k];
    if (lane === undefined) return false;
    hit(lane);
    return true;
  });
  useDemoBot(demo && running, game, singAlongBot, hit);

  const name = who ? byId(who).name.toUpperCase() : '';
  const acc = verseAccuracy(game.notes.filter((n) => n.judged));
  const fall = (HIT_Y - TOP) / CF.fallSec;
  const flicker = Math.sin(game.time * 13) * 1.5;

  return (
    <GameShell
      ref={sceneRef}
      still={still}
      name="CAMPFIRE SING-ALONG"
      tier={tier}
      meter={{ label: `IN TUNE ${Math.round(acc * 100)}%`, value: acc }}
      hint={phone.on ? PHONE.hint : 'PRESS ← ↓ → (OR A S D) AS EACH NOTE REACHES THE LINE.'}
      banner={!game.over && who && !playing(game.turns) ? `${name}, YOUR VERSE` : null}
      hikers={hikers}
      word={(id) => turnWord(game.turns, id)}
      extra={(id) =>
        game.instruments[id] && (
          <span className={quick.slotNote}>{INSTRUMENT_WORDS[game.instruments[id]]}</span>
        )
      }
      active={game.over ? undefined : who}
      onPointerDown={(e) => {
        if (!running || demo) return;
        e.preventDefault();
        const p = toScene(sceneRef.current, e.clientX, e.clientY);
        hit(p.x < 142 ? 0 : p.x < 178 ? 1 : 2);
      }}
    >
      <Scene>
        <rect width={320} height={240} fill={g(1)} />
        {[
          [30, 20],
          [70, 44],
          [250, 30],
          [290, 56],
          [100, 18],
          [220, 14],
        ].map(([x, y], k) => (
          <circle
            key={k}
            cx={x}
            cy={y}
            r={0.8}
            fill={g(8)}
            opacity={0.5 + 0.5 * Math.sin(game.time * 2 + k)}
          />
        ))}
        <path d="M0 166 q60 -24 120 -10 q50 10 90 -4 q60 -16 110 6 v78 h-320z" fill={g(0)} />
        {/* The lanes and the line. */}
        {LANE_X.map((x, k) => (
          <g key={k}>
            <path
              d={`M${x} ${TOP} V${HIT_Y}`}
              stroke={g(3)}
              strokeWidth={0.8}
              strokeDasharray="2 3"
            />
            <circle cx={x} cy={HIT_Y} r={8} fill="none" stroke={g(6)} strokeWidth={1.2} />
            <text
              x={x}
              y={HIT_Y + 2.5}
              fontSize={7}
              textAnchor="middle"
              fill={g(6)}
              fontFamily="var(--font-pixel)"
            >
              {GLYPH[k]}
            </text>
          </g>
        ))}
        {/* The fire. */}
        <path d={`M140 196 l40 0 l-6 -6 l-28 0z`} fill={g(3)} />
        <path
          d={`M146 192 q4 ${-14 + flicker} 14 ${-22 - flicker} q10 ${10 + flicker} 14 22z`}
          fill={g(7)}
          opacity={0.9}
        />
        <path d={`M152 192 q3 -8 8 ${-12 + flicker} q5 6 8 12z`} fill={g(9)} />
        {/* The party round the fire. */}
        {hikers.map((h, k) => {
          const side = k % 2 === 0 ? -1 : 1;
          const x = 160 + side * (46 + Math.floor(k / 2) * 26);
          return (
            <g key={h.id} opacity={h.id === who ? 1 : 0.7}>
              <HikerFigure hiker={h} x={x} y={198} scale={1.5} flip={side > 0} pose="stand" />
            </g>
          );
        })}
        {/* The notes. */}
        {playing(game.turns) &&
          !game.done &&
          game.notes.map((n, k) => {
            if (n.judged) return null;
            const y = HIT_Y - (n.t - game.verse) * fall;
            if (y < TOP - 8 || y > HIT_Y + 14) return null;
            const x = LANE_X[n.lane]!;
            return (
              <g key={k}>
                <circle cx={x} cy={y} r={7} fill={g(8)} opacity={0.25} />
                <circle cx={x} cy={y} r={5} fill={g(9)} />
                <text
                  x={x}
                  y={y + 2.3}
                  fontSize={6}
                  textAnchor="middle"
                  fill={g(1)}
                  fontFamily="var(--font-pixel)"
                >
                  {GLYPH[n.lane]}
                </text>
              </g>
            );
          })}
        {game.flashes.map((f, k) => {
          const age = game.time - f.at;
          if (age > 0.5) return null;
          return (
            <text
              key={k}
              x={LANE_X[f.lane]}
              y={HIT_Y - 14 - age * 20}
              fontSize={5.5}
              textAnchor="middle"
              fill={f.judge === 'miss' ? RED : g(9)}
              opacity={1 - age / 0.5}
              fontFamily="var(--font-pixel)"
            >
              {WORD[f.judge]}
            </text>
          );
        })}
        {game.done && who && (
          <text
            x={160}
            y={70}
            fontSize={7}
            textAnchor="middle"
            fill={g(9)}
            fontFamily="var(--font-pixel)"
          >
            {Math.round((game.accuracy[who] ?? 0) * 100)}% IN TUNE
            {game.wins[who]?.morale ? `: +${game.wins[who]!.morale} MORALE` : ''}
          </text>
        )}
      </Scene>
    </GameShell>
  );
}
