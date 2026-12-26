/**
 * Campfire Sing-Along on the GPS (48-hikers-games-and-gallery.md, section
 * 9.4): the party round a fire at night. Three lanes of sparks fall to the
 * line over the flames; each hit plays the next note of the tune, on the
 * hiker's own instrument (50, section 7), which the strip shows.
 *
 * On a phone (63-phone-patch.md, section 13) the scene splits into three
 * equal thirds, one per lane, with a big pad along the bottom of each that
 * shows the lane's mark and lights on a tap.
 *
 * Online (88-minigames-online.md, section 2) everyone sings at once, each
 * with their own lanes on their own screen. The others' instruments are
 * heard, more quietly, and a spark goes up over them as they hit a note.
 */
import { useEffect, useMemo, useRef } from 'react';
import { BALANCE } from '../../../config/balance';
import { singAlongBot } from '../../../minigames/campfireSingAlong/bot';
import {
  INSTRUMENT_WORDS,
  newSingAlong,
  noteSound,
  SING_ALONG_RULES,
  songResult,
  strum,
  tick,
  verseAccuracy,
  type SingAlongState,
} from '../../../minigames/campfireSingAlong/logic';
import { speedOf } from '../../../minigames/customMods';
import { g, RED } from '../../../minigames/greens';
import { current, playing, turnWord } from '../../../minigames/quick/turns';
import { useDemoBot, useDemoMode } from '../demo';
import { tierOf, type PuzzleRunProps } from '../puzzleProps';
import { toScene } from '../sceneCoords';
import { mgSfx, useFrameSounds } from '../sound';
import { useFixedLoop, useKeys, useReportOnce } from '../quick/useQuick';
import { useParts, useSeatBots } from '../useShared';
import { GameShell, Scene } from '../shell/GameShell';
import { HikerFigure } from '../shell/HikerFigure';
import quick from '../quick/Quick.module.css';
import { laneAt, padFor, PHONE } from './phoneCampfireSingAlong';
import { usePhoneInput } from '../phone/usePhoneInput';
import { useFed } from '../fed';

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

/** Everyone's parts, as the end of the game reports them. */
const resultOf = (song: { all: readonly SingAlongState[] }) => songResult(song.all);
/** The sound of a part's latest hit. */
const hitSound = (s: SingAlongState, lane: number) =>
  noteSound(s.instruments[current(s.turns) ?? ''] ?? 'beeps', lane, s.hits);
/** A part's latest hit note, or none. */
const lastHit = (s: SingAlongState) => s.flashes.findLast((f) => f.judge !== 'miss');

/** Online: a spark up from someone else singing, as they hit a note. */
function Spark({ part, x }: { part: SingAlongState; x: number }) {
  const hit = lastHit(part);
  const age = hit ? part.time - hit.at : 1;
  if (age > 0.4) return null;
  return <circle cx={x} cy={172 - age * 24} r={2.4} fill={g(9)} opacity={1 - age / 0.4} />;
}

export function CampfireSingAlong({
  settings,
  hikers,
  seed,
  onDone,
  still = false,
}: PuzzleRunProps) {
  const phone = usePhoneInput(PHONE);
  const tier = tierOf(settings);
  const order = hikers.map((h) => h.id);
  // Online, each player sings their own hikers' part.
  const {
    game,
    setGame,
    playing: inIt,
    peers,
    all,
    over,
    shared,
  } = useParts(
    (ids, part, of) =>
      newSingAlong({ tier, ...(of > 1 ? { party: { order, part } } : {}) }, ids, seed),
    order,
    SING_ALONG_RULES,
    speedOf(settings),
  );
  const sceneRef = useRef<HTMLDivElement>(null);
  const running = !still && !game.over && inIt;
  const demo = useDemoMode();
  useFixedLoop(running && !shared.on, setGame, tick);
  const song = useMemo(() => ({ over, all }), [over, all]);
  useReportOnce(song, still, onDone, resultOf);
  const who = current(game.turns);
  const byId = (id: string) => hikers.find((h) => h.id === id)!;

  // The pad a tap (or the demo's bot) last played lights for a moment (Claude's call: [0.15 s]).
  const [lit, setLit] = useFed<{ lane: number; n: number } | null>('lit', null);
  useEffect(() => {
    if (!lit) return;
    // real time: how long the pad stays lit, not a rule.
    const id = window.setTimeout(() => setLit(null), BALANCE.phone.bigger.singAlongLitSec * 1000);
    return () => window.clearTimeout(id);
  }, [lit, setLit]);
  const hit = (lane: number) => {
    if (phone.on) setLit((l) => ({ lane, n: (l?.n ?? 0) + 1 }));
    const out = strum(game, lane);
    if (out === game) return;
    mgSfx(hitSound(out, lane));
    shared.act({ lane, verse: game.turns.at, t: game.verse });
  };
  useKeys(running, (k) => {
    const lane = KEYS[k];
    if (lane === undefined) return false;
    hit(lane);
    return true;
  });
  useDemoBot(demo && running, game, singAlongBot, hit);
  // Online, it also sings for someone who's gone.
  useSeatBots(shared, peers, over, (parts, seat, mem, rng) => {
    const part = parts.find((p) => p.seat === seat)?.game;
    const lane = part ? singAlongBot(part, mem, rng) : null;
    return lane === null ? null : { lane, verse: part!.turns.at, t: part!.verse };
  });
  // The others' notes, more quietly.
  useFrameSounds(peers, (a, b) =>
    b.flatMap(({ game: g }, k) => {
      const hit = g.hits > (a[k]?.game.hits ?? 0) && lastHit(g);
      if (!hit) return [];
      const volume = BALANCE.online.minigames.campfireSingAlong.otherVolume;
      return [[hitSound(g, hit.lane), { volume }] as const];
    }),
  );

  const name = who ? byId(who).name.toUpperCase() : '';
  const acc = verseAccuracy(game.notes.filter((n) => n.judged));
  const fall = (HIT_Y - TOP) / CF.fallSec;
  const flicker = Math.sin(game.time * 13) * 1.5;
  // Everyone singing now: online, one for each player.
  const singing = all.flatMap((p) => (p.over ? [] : (current(p.turns) ?? [])));
  const partOf = (id: string) => all.find((p) => p.turns.order.includes(id)) ?? game;
  const word = (id: string) => {
    const w = turnWord(partOf(id).turns, id);
    return w === 'PASSED' && !over ? 'DONE' : w;
  };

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
      word={word}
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
        hit(laneAt(p.x, phone.on));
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
        {/* A phone's pads, one a third wide along the bottom, under the fire and the party. */}
        {phone.on &&
          LANE_X.map((_, k) => {
            const pad = padFor(k);
            const on = lit?.lane === k;
            return (
              <g key={`pad${k}`} data-pad={k} data-lit={on || undefined}>
                <rect
                  x={pad.x + 2}
                  y={pad.y + 2}
                  width={pad.w - 4}
                  height={pad.h - 4}
                  rx={4}
                  fill={on ? g(7) : g(2)}
                  opacity={on ? 0.75 : 0.45}
                  stroke={on ? g(9) : g(5)}
                  strokeWidth={1}
                />
                <text
                  x={pad.x + pad.w / 2}
                  y={pad.y + pad.h - 10}
                  fontSize={14}
                  textAnchor="middle"
                  fill={on ? g(1) : g(8)}
                  fontFamily="var(--font-pixel)"
                >
                  {GLYPH[k]}
                </text>
              </g>
            );
          })}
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
              {h.id !== who && singing.includes(h.id) && <Spark part={partOf(h.id)} x={x} />}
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
