/**
 * Hiker Dice on the GPS (49-tutorial-gallery-and-rewards.md, section 5.5):
 * the six faces in a row of boxes across the top, luckiest on the left,
 * with the red and purple ones in their real colors and the box the die
 * lands on lit. A big pixel die tumbles on a camp table in the middle, with
 * ROLL on its left and STOP on its right (STOP after the first roll). Under
 * the table, each hiker's pot: a row of prize icons with counts.
 */
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { BALANCE } from '../../../config/balance';
import { RESOURCE_BY_ID } from '../../../content/resources';
import type { ResourceId } from '../../../engine/types';
import { g, RED } from '../../../minigames/greens';
import { hikerDiceBot, type DiceAction } from '../../../minigames/hikerDice/bot';
import {
  canRoll,
  canStop,
  FACES,
  newHikerDice,
  potIcons,
  potOf,
  redFaces,
  redsIn,
  result,
  roll,
  rollsPerRedIn,
  stop,
  tick,
  type Face,
  type FaceState,
  type HikerDiceState,
} from '../../../minigames/hikerDice/logic';
import { resourcePool, type Prize } from '../../../minigames/prizes/prizes';
import { current, playing, turnWord } from '../../../minigames/quick/turns';
import { useReducedMotion } from '../../app/useReducedMotion';
import { useDemoBot, useDemoMode } from '../demo';
import ui from '../gpsUi.module.css';
import { HikerToken } from '../HikerToken';
import { tierOf, type PuzzleRunProps } from '../puzzleProps';
import { mgSfx } from '../sound';
import { useFixedLoop, useKeys, useReportOnce } from '../quick/useQuick';
import { GameShell, Scene } from '../shell/GameShell';
import styles from './HikerDice.module.css';

const HD = BALANCE.minigames.hikerDice;
/** The purple face (a wipe out). */
const PURPLE = '#7B3FA8';
const LIGHT = '#F4F8DC';

/** The row of faces across the top. */
const BOX = { w: 44, h: 30, gap: 4, top: 24 };
const BOX_X0 = 160 - (FACES.length * BOX.w + (FACES.length - 1) * BOX.gap) / 2;
/** The die: its front's center and size. */
const DIE = { x: 160, y: 84, size: 44, depth: 8 };

const FACE_WORD: Readonly<Record<Face, string>> = {
  item: 'ITEM',
  double: '×2',
  energy: 'ENERGY',
  appetite: 'APPETITE',
  resource: 'RESOURCE',
  morale: 'MORALE',
};
/** The red and purple faces' names (49-game-text.md). */
const BAD_WORD = { red: 'BUST', purple: 'WIPE OUT' } as const;
const BAD_FILL = { red: RED, purple: PURPLE } as const;

/** A face's picture, drawn around (0, 0), about 14 across. */
function FaceShape({ face, ink }: { face: Face; ink: string }) {
  switch (face) {
    case 'item':
      // A backpack.
      return (
        <>
          <rect x={-5.5} y={-4.5} width={11} height={11} rx={2.5} fill={ink} />
          <path d="M-5 -1 q5 -5 10 0" fill="none" stroke={LIGHT} strokeWidth={1} />
          <rect x={-3} y={1.5} width={6} height={3.5} rx={0.8} fill={LIGHT} opacity={0.6} />
          <path d="M-2.5 -4.5 q2.5 -3 5 0" fill="none" stroke={ink} strokeWidth={1.4} />
        </>
      );
    case 'double':
      return (
        <text
          x={0}
          y={4}
          fontSize={11}
          textAnchor="middle"
          fill={ink}
          fontFamily="var(--font-pixel)"
        >
          ×2
        </text>
      );
    case 'energy':
      // A lightning bolt.
      return <path d="M1.5 -7 L-5 1 H-0.5 L-1.5 7 L5 -1 H0.5 Z" fill={ink} />;
    case 'appetite':
      // An apple.
      return (
        <>
          <circle cx={-2} cy={1.5} r={4.6} fill={ink} />
          <circle cx={2} cy={1.5} r={4.6} fill={ink} />
          <path d="M0 -3 q0.5 -3 3 -4" fill="none" stroke={ink} strokeWidth={1.2} />
        </>
      );
    case 'resource':
      // A log, end on.
      return (
        <>
          <rect x={-6.5} y={-3.5} width={11} height={7} rx={3.5} fill={ink} />
          <ellipse cx={4.5} cy={0} rx={2.6} ry={3.5} fill={LIGHT} opacity={0.7} />
          <ellipse cx={4.5} cy={0} rx={1} ry={1.4} fill={ink} />
        </>
      );
    case 'morale':
      // A smile.
      return (
        <>
          <circle cx={0} cy={0} r={6} fill={ink} />
          <circle cx={-2.2} cy={-1.6} r={0.9} fill={LIGHT} />
          <circle cx={2.2} cy={-1.6} r={0.9} fill={LIGHT} />
          <path d="M-3 1.2 q3 3 6 0" fill="none" stroke={LIGHT} strokeWidth={1} />
        </>
      );
  }
}

/** A red or purple face: a cross. */
function BadShape() {
  return (
    <path
      d="M-5 -5 L5 5 M5 -5 L-5 5"
      stroke={LIGHT}
      strokeWidth={2.4}
      strokeLinecap="round"
      fill="none"
    />
  );
}

/** One box in the row: the face's picture and word, lit when the die is on it. */
function FaceBox({
  face,
  state,
  k,
  lit,
}: {
  face: Face;
  state: FaceState;
  k: number;
  lit: boolean;
}) {
  const x = BOX_X0 + k * (BOX.w + BOX.gap);
  const bad = state === 'prize' ? null : state;
  const fill = bad ? BAD_FILL[bad] : lit ? g(9) : g(7);
  return (
    <g>
      {lit && (
        <rect
          x={x - 2}
          y={BOX.top - 2}
          width={BOX.w + 4}
          height={BOX.h + 4}
          rx={4}
          fill="none"
          stroke={bad ? LIGHT : g(9)}
          strokeWidth={1.5}
        />
      )}
      <rect
        x={x}
        y={BOX.top}
        width={BOX.w}
        height={BOX.h}
        rx={3}
        fill={fill}
        stroke={lit ? g(0) : g(2)}
        strokeWidth={lit ? 1.2 : 0.8}
      />
      <g transform={`translate(${x + BOX.w / 2} ${BOX.top + 11})`}>
        {bad ? <BadShape /> : <FaceShape face={face} ink={g(1)} />}
      </g>
      <text
        x={x + BOX.w / 2}
        y={BOX.top + BOX.h - 4}
        fontSize={4.4}
        textAnchor="middle"
        fill={bad ? LIGHT : g(1)}
        fontFamily="var(--font-pixel)"
      >
        {bad ? BAD_WORD[bad] : FACE_WORD[face]}
      </text>
    </g>
  );
}

/** The big pixel die: a cube with its face on the front. */
function Die({ game, reduced }: { game: HikerDiceState; reduced: boolean }) {
  const { x, y, size, depth } = DIE;
  const half = size / 2;
  const rolling = game.phase === 'rolling';
  const k = rolling ? Math.min(1, game.phaseTime / HD.tumbleSec) : 1;
  // Tumbling: it rocks and hops, settling as it lands (still with reduced motion).
  const angle = rolling && !reduced ? (1 - k) * 22 * Math.sin(game.phaseTime * 32) : 0;
  const hop = rolling && !reduced ? -Math.abs(Math.sin(k * Math.PI * 3)) * 12 * (1 - k) : 0;
  // While it tumbles the faces flash past; then it shows where it landed.
  const showing: number | null = rolling
    ? reduced
      ? null
      : Math.floor(game.phaseTime * 14) % FACES.length
    : game.face;
  const state: FaceState = showing === null ? 'prize' : (game.faces[showing] ?? 'prize');
  const landed = !rolling && showing !== null;
  const bad = landed && state !== 'prize' ? state : null;
  let front: ReactNode;
  if (showing === null) {
    front = (
      <text
        x={0}
        y={7}
        fontSize={20}
        textAnchor="middle"
        fill={g(1)}
        fontFamily="var(--font-pixel)"
      >
        ?
      </text>
    );
  } else if (bad) {
    front = (
      <g transform="scale(1.8)">
        <BadShape />
      </g>
    );
  } else {
    front = (
      <g transform="scale(2)">
        <FaceShape face={FACES[showing]!} ink={g(1)} />
      </g>
    );
  }
  return (
    <g transform={`translate(0 ${hop}) rotate(${angle} ${x} ${y})`}>
      {/* The top and the side, for the cube. */}
      <path
        d={`M${x - half} ${y - half} l${depth} ${-depth} h${size} l${-depth} ${depth} z`}
        fill={g(7)}
        stroke={g(1)}
        strokeWidth={1}
      />
      <path
        d={`M${x + half} ${y - half} l${depth} ${-depth} v${size} l${-depth} ${depth} z`}
        fill={g(5)}
        stroke={g(1)}
        strokeWidth={1}
      />
      <rect
        x={x - half}
        y={y - half}
        width={size}
        height={size}
        rx={4}
        fill={bad ? BAD_FILL[bad] : g(9)}
        stroke={g(1)}
        strokeWidth={1.2}
      />
      <g transform={`translate(${x} ${y})`}>{front}</g>
    </g>
  );
}

/** A small face picture in the HTML pots. */
function PotIcon({ face }: { face: Face }) {
  return (
    <svg viewBox="-7.5 -7.5 15 15" aria-hidden="true">
      <FaceShape face={face} ink={g(1)} />
    </svg>
  );
}

const resourceName = (id: string) =>
  (RESOURCE_BY_ID.get(id as ResourceId)?.name ?? id).toUpperCase();

/** What just landed, in words: "+2 ENERGY", "+1 WOOD", "+2 ITEMS". */
function landedWords(prizes: readonly Prize[]): string {
  const items = prizes.filter((p) => p.kind === 'item').length;
  if (items) return `+${items} ITEM${items === 1 ? '' : 'S'}`;
  const p = prizes[0];
  if (p?.kind === 'stat') return `+${p.n} ${p.stat.toUpperCase()}`;
  if (p?.kind === 'resources' && p.ids[0]) return `+${p.ids.length} ${resourceName(p.ids[0])}`;
  return '';
}

export function HikerDice({ settings, hikers, seed, onDone, still = false }: PuzzleRunProps) {
  const tier = tierOf(settings);
  const [game, setGame] = useState(() =>
    newHikerDice(
      { tier, reds: redsIn(settings), rollsPerRed: rollsPerRedIn(settings) },
      hikers.map((h) => h.id),
      resourcePool(settings),
      seed,
    ),
  );
  const sceneRef = useRef<HTMLDivElement>(null);
  const running = !still && !game.over;
  const demo = useDemoMode();
  const reduced = useReducedMotion();
  useFixedLoop(running, setGame, tick);
  useReportOnce(game, still, onDone, result);
  const who = current(game.turns);
  const byId = (id: string) => hikers.find((h) => h.id === id)!;
  const name = who ? byId(who).name.toUpperCase() : '';

  // The die's landing: a prize, ×2, a bust or a wipe out.
  const seen = useRef(game.phase);
  useEffect(() => {
    const was = seen.current;
    seen.current = game.phase;
    if (still || was === game.phase) return;
    if (game.phase === 'landed') mgSfx(game.last ? 'mg.point' : 'mg.pop');
    else if (game.phase === 'bust') mgSfx('mg.wrong');
    else if (game.phase === 'wipe') mgSfx('mg.punish');
  }, [game.phase, game.last, still]);

  const act = (a: DiceAction) => {
    if (a === 'roll' ? !canRoll(game) : !canStop(game)) return;
    mgSfx(a === 'roll' ? 'card.shuffle' : 'res.caps');
    setGame((s) => (a === 'roll' ? roll(s) : stop(s)));
  };
  useKeys(running, (k) => {
    if (k === ' ') act('roll');
    else if (k === 'Enter') act('stop');
    else return false;
    return true;
  });
  useDemoBot(demo && running, game, hikerDiceBot, act);

  const turnOn = !game.over && playing(game.turns);
  const choosing = turnOn && ['ready', 'rolling', 'landed'].includes(game.phase);
  const btn = (label: string, x: number, a: DiceAction, off: boolean) => (
    <button
      type="button"
      className={ui.button}
      disabled={demo || !running || off}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={() => act(a)}
      style={{ position: 'absolute', left: x, top: 74, width: 64, height: 20, fontSize: 7 }}
    >
      {label}
    </button>
  );

  // The lit box: where the die landed, or the faces flashing past as it tumbles.
  const lit =
    game.phase === 'rolling'
      ? reduced
        ? null
        : Math.floor(game.phaseTime * 14) % FACES.length
      : game.phase === 'ready'
        ? null
        : game.face;
  const status =
    game.phase === 'wipe' || (game.over && game.wiped)
      ? 'WIPE OUT! Everyone loses their winnings.'
      : game.over
        ? ''
        : game.phase === 'bust'
          ? `BUST! ${name} loses their winnings.`
          : game.phase === 'kept'
            ? `${name} keeps their winnings.`
            : game.phase === 'landed'
              ? game.last
                ? landedWords(game.last)
                : `×${game.multiplier}`
              : '';
  const statusFill =
    game.phase === 'wipe' || game.wiped ? PURPLE : game.phase === 'bust' ? RED : g(1);
  const reds = redFaces(game);
  const row = Math.min(15, 62 / Math.max(1, hikers.length));

  return (
    <GameShell
      ref={sceneRef}
      still={still}
      name="HIKER DICE"
      tier={tier}
      meter={{ label: `RED FACES: ${reds}`, value: reds / FACES.length }}
      hint="ROLL: SPACE OR CLICK · STOP: ENTER"
      banner={!game.over && who && !playing(game.turns) ? `${name}, YOUR TURN` : null}
      hikers={hikers}
      word={(id) =>
        game.wiped ? 'WIPE OUT' : game.bust.includes(id) ? 'BUST' : turnWord(game.turns, id)
      }
      active={game.over ? undefined : who}
      overlay={
        <>
          {choosing && btn('ROLL', 36, 'roll', !canRoll(game))}
          {choosing && game.rolls > 0 && btn('STOP', 220, 'stop', !canStop(game))}
          <div className={styles.pots} style={{ '--row': `${row}px` } as CSSProperties}>
            {hikers.map((h) => {
              const now = !game.over && who === h.id;
              const icons = potIcons(potOf(game, h.id));
              const bust = game.bust.includes(h.id);
              return (
                <div key={h.id} className={styles.pot} data-now={now || undefined}>
                  <HikerToken hiker={h} size={Math.min(9, row - 3)} />
                  <span className={`${ui.text} ${styles.potName}`}>{h.name}</span>
                  <span
                    key={now ? `n${game.prizes}` : 'done'}
                    className={styles.icons}
                    data-fresh={(now && game.prizes > 0 && !reduced) || undefined}
                  >
                    {icons.map((p) => (
                      <span key={`${p.face}${p.resource ?? ''}`} className={styles.icon}>
                        <PotIcon face={p.face} />
                        <span className={ui.text}>{p.n}</span>
                        {p.resource && (
                          <span className={`${ui.muted} ${styles.res}`}>
                            {resourceName(p.resource)}
                          </span>
                        )}
                      </span>
                    ))}
                    {now && game.multiplier > 1 && (
                      <span className={`${ui.text} ${styles.times}`}>×{game.multiplier}</span>
                    )}
                  </span>
                  {(game.wiped || bust) && (
                    <span
                      className={`${ui.text} ${styles.state}`}
                      data-kind={game.wiped ? 'wipe' : 'bust'}
                    >
                      {game.wiped ? 'WIPE OUT' : 'BUST'}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </>
      }
    >
      <Scene>
        <rect width={320} height={240} fill={g(8)} />
        {FACES.map((f, k) => (
          <FaceBox key={f} face={f} state={game.faces[k] ?? 'prize'} k={k} lit={lit === k} />
        ))}
        {/* The camp table the die rolls on. */}
        <rect x={92} y={108} width={136} height={7} rx={1.5} fill={g(4)} stroke={g(1)} />
        <path d="M100 115 v4 M220 115 v4" stroke={g(2)} strokeWidth={2.5} />
        <Die game={game} reduced={reduced} />
        {game.multiplier > 1 && game.phase !== 'rolling' && (
          <g>
            <rect x={242} y={56} width={20} height={13} rx={3} fill={g(1)} />
            <text
              x={252}
              y={65.5}
              fontSize={7}
              textAnchor="middle"
              fill={g(9)}
              fontFamily="var(--font-pixel)"
            >
              ×{game.multiplier}
            </text>
          </g>
        )}
        <text
          x={160}
          y={126}
          fontSize={5.5}
          textAnchor="middle"
          fill={statusFill}
          fontFamily="var(--font-pixel)"
        >
          {status.toUpperCase()}
        </text>
      </Scene>
    </GameShell>
  );
}
