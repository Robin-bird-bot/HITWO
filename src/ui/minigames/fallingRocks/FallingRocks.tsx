/**
 * Falling Rocks on the GPS (docs/design/23-minigames-final.md, section 2;
 * mockup 41-falling-rocks.png), in scene units (320 × 240): a side view of
 * a ledge trail across a mountainside, with two overhangs. Dust at the top
 * marks where a rock will fall, and its shadow grows on the trail until it
 * lands. Boulders rumble at an edge ("<<<"), then roll the whole trail.
 *
 * Hold → or D (or the right half of the screen) to walk; ← or A (or the
 * left half) to back up; let go to stop. On a phone (60-phone-controls.md,
 * section 8) the WALK stick holds → and ←.
 */
import { useRef, type PointerEvent as ReactPointerEvent } from 'react';
import { useFrameSounds, type FrameSound } from '../sound';
import { asset } from '../../../config/assets';
import { BALANCE } from '../../../config/balance';
import { fallingRocksBot } from '../../../minigames/fallingRocks/bot';
import { ghostOf } from '../../../minigames/fallingRocks/ghost';
import {
  boulderX,
  halfOf,
  newFallingRocks,
  result,
  setDir,
  shadowGrowth,
  tick,
  underOverhang,
  walker,
  type Rock,
} from '../../../minigames/fallingRocks/logic';
import { slowerShare } from '../../../minigames/popups/common';
import { perHikerCounts, prepNumber } from '../../../minigames/prepare';
import { turnWord } from '../../../minigames/quick/turns';
import { TIER_LABELS } from '../../../minigames/types';
import { useDemoBot, useDemoMode } from '../demo';
import { Bar } from '../Bar';
import { GhostLayer, Ghosts } from '../Ghosts';
import { useOnlinePlay } from '../onlinePlay';
import { PixelScreen } from '../PixelScreen';
import { pickOf, tierOf, type PuzzleRunProps } from '../puzzleProps';
import { toScene } from '../sceneCoords';
import { tintKey, useTintedArt } from '../tintArt';
import ui from '../gpsUi.module.css';
import hud from '../hud.module.css';
import q from '../quick/Quick.module.css';
import { TurnBar } from '../quick/TurnBar';
import { useFixedLoop, useKeys, useReportOnce } from '../quick/useQuick';
import { usePhoneInput } from '../phone';
import { usePhoneHintLine } from '../phone/playTouch';
import {
  FALLING_ROCKS_PHONE,
  pressWay,
  releaseWay,
  wayOf,
  type HeldWays,
} from './phoneFallingRocks';
import styles from './FallingRocks.module.css';
import { useFed } from '../fed';

/** The hint (it names no key: the same on a phone, in the left strip). */
const HINT =
  'WALK OR STOP UNDER THE SHADOWS. OVERHANGS ARE SAFE FROM EVERYTHING, EVEN THE BOULDERS.';

const F = BALANCE.minigames.fallingRocks;
const art = (f: string) => asset(`minigames/falling-rocks/${f}`);
const HIKER_FILES = ['hiker-stand.png', 'hiker-walk-1.png', 'hiker-walk-2.png'].map(
  (f) => `minigames/sleeping-bear/${f}`,
);
/** The slope art's top on screen; the trail's left end and the hikers' feet on it. */
const BG_TOP = 22;
const TRAIL_X = 10;
const FEET = BG_TOP + 118;
const ROCK_ART = {
  s: { file: 'rock-s.png', w: 15, h: 12 },
  m: { file: 'rock-m.png', w: 24, h: 19 },
  l: { file: 'rock-l.png', w: 36, h: 28 },
};

export function FallingRocks({ settings, hikers, seed, onDone, still = false }: PuzzleRunProps) {
  const tier = tierOf(settings);
  const play = useOnlinePlay();
  const bouldersPick = pickOf(settings, 'boulders');
  const [game, setGame] = useFed('game', () =>
    newFallingRocks(
      {
        tier,
        lives: typeof settings.lives === 'number' ? settings.lives : 'auto',
        boulders: bouldersPick === 'on' || bouldersPick === 'off' ? bouldersPick : 'auto',
        // Prepare (23-minigames-final.md, section 10).
        extraLives: perHikerCounts(settings, 'prep.lives'),
        slower: slowerShare(prepNumber(settings, 'prep.slower')),
        extraWarnSec: prepNumber(settings, 'prep.warn'),
        oneMap: !!play?.oneMap,
      },
      hikers.map((h) => h.id),
      seed,
    ),
  );
  const demo = useDemoMode();
  const running = !still && !game.over;
  useFixedLoop(running, setGame, tick);
  useReportOnce(game, still, onDone, result);
  // A rumble as a boulder (or a slide) warns, a whistle as a rock falls, a thud as it lands.
  useFrameSounds(game, (a, b) => {
    const out: FrameSound[] = [];
    for (const h of b.hazards) {
      const crossed = (t: number) => a.time < t && b.time >= t;
      if (h.kind === 'boulder' && crossed(h.warnAt)) out.push('rocks.rumble');
      if (h.kind === 'rock' && crossed(h.warnAt)) out.push('rocks.fall');
      if (h.kind === 'rock' && crossed(h.landAt)) out.push('rocks.impact');
    }
    // On one map there are rocks all along the trail: one sound for the ones at the same moment.
    return play?.oneMap ? [...new Set(out)] : out;
  });
  const sceneRef = useRef<HTMLDivElement>(null);
  const byId = (id: string) => hikers.find((h) => h.id === id);
  const tints = useTintedArt(HIKER_FILES, [
    ...hikers.map((h) => h.color),
    ...(play?.oneMap ? play.players.map((p) => p.color) : []),
  ]);
  const hikerArt = (k: number, color: string) =>
    tints[tintKey(HIKER_FILES[k]!, color)] ?? asset(HIKER_FILES[k]!);

  const walk = (dir: -1 | 0 | 1) => running && setGame((s) => setDir(s, dir));
  // The keys held: letting one go keeps the other walking (64-touch-reworks.md, section 10).
  const held = useRef<HeldWays>([]);
  const wayKey = (key: string): -1 | 1 | null =>
    key === 'ArrowRight' || key === 'd' ? 1 : key === 'ArrowLeft' || key === 'a' ? -1 : null;
  useKeys(
    running,
    (key) => {
      const way = wayKey(key);
      if (way === null) return false;
      held.current = pressWay(held.current, way);
      walk(wayOf(held.current));
      return true;
    },
    (key) => {
      const way = wayKey(key);
      if (way === null) return;
      held.current = releaseWay(held.current, way);
      walk(wayOf(held.current));
    },
  );
  // Phone mode: the WALK stick's keys, or the two tall buttons (BUTTONS); the demo moves
  // the knob or lights the button as the bot walks.
  const who = walker(game);
  const phone = usePhoneInput(FALLING_ROCKS_PHONE, who ? { active: byId(who) } : {});
  useDemoBot(demo && running, game, fallingRocksBot, (d) => {
    phone.mirror('walk', { x: d, y: 0 });
    phone.mirror('backUp', d < 0);
    phone.mirror('walkOn', d > 0);
    setGame((s) => setDir(s, d));
  });
  const hint = usePhoneHintLine(phone, HINT, HINT);
  const onDown = (e: ReactPointerEvent) => {
    if (!running || demo) return;
    e.preventDefault();
    const p = toScene(sceneRef.current, e.clientX, e.clientY);
    walk(p.x >= 160 ? 1 : -1);
  };

  const color = who ? (byId(who)?.color ?? '#d3dfaf') : '#d3dfaf';
  const hx = TRAIL_X + game.x;
  const blinking = game.time < game.safeUntil && Math.floor(game.time * 10) % 2 === 0;
  const frame = game.dir !== 0 ? 1 + (Math.floor(game.time * 6) % 2) : 0;
  const safe = underOverhang(game.x);
  const across = game.turns.order.filter((id) => game.turns.done[id] === true).length;
  const word = (id: string) => {
    if (game.out.includes(id)) return 'OUT';
    if (game.turns.done[id]) return 'ACROSS';
    const w = turnWord(game.turns, id);
    return w === 'NOW' ? 'CROSSING' : w;
  };

  const drawRock = (r: Rock) => {
    const x = TRAIL_X + r.x;
    const half = halfOf(r.size);
    const a = ROCK_ART[r.size];
    const g = shadowGrowth(r, game.time);
    const since = game.time - r.landAt;
    const fallFrom = 0.65;
    // Falling in the last third of the warning, then bouncing off the ledge and away.
    const y =
      since >= 0
        ? FEET - a.h + since * 60 + since * since * 300
        : g > fallFrom
          ? 30 + ((g - fallFrom) / (1 - fallFrom)) ** 2 * (FEET - a.h - 30)
          : null;
    return (
      <span key={r.id}>
        {g < 0.7 && since < 0 && (
          <img
            className={`${ui.sprite} ${styles.dust}`}
            src={art('dust.png')}
            alt=""
            draggable={false}
            style={{ left: x - 11, top: 26 }}
          />
        )}
        {since < 0 && (
          <span
            className={styles.shadow}
            style={{ left: x - half * g, top: FEET - 1.5, width: 2 * half * g }}
          />
        )}
        {y !== null && (
          <img
            className={`${ui.sprite} ${styles.rock}`}
            src={art(a.file)}
            alt=""
            draggable={false}
            style={{
              left: x - a.w / 2 + (since > 0 ? since * 40 : 0),
              top: y,
              opacity: since > 0 ? Math.max(0, 1 - since / F.bounceSec) : 1,
            }}
          />
        )}
      </span>
    );
  };

  return (
    <PixelScreen ref={sceneRef} measure={!still}>
      <div
        className={q.play}
        {...(phone.on
          ? {}
          : {
              onPointerDown: onDown,
              onPointerUp: () => !demo && walk(0),
              onPointerCancel: () => !demo && walk(0),
              onPointerLeave: () => !demo && walk(0),
            })}
        onContextMenu={(e) => e.preventDefault()}
      >
        <img
          className={`${ui.sprite} ${styles.bg}`}
          src={art('slope.png')}
          alt=""
          draggable={false}
        />
        {safe && who && (
          <span className={`${ui.text} ${styles.safe}`} style={{ left: hx }}>
            SAFE
          </span>
        )}

        {game.hazards.map((h) => {
          if (h.kind === 'rock') return drawRock(h);
          const bx = TRAIL_X + boulderX(h, game.time);
          const rolling = game.time >= h.rollAt;
          return (
            <span key={h.id}>
              {!rolling && (
                <span className={q.word} style={{ left: h.dir === 1 ? 24 : 296, top: FEET - 18 }}>
                  {h.dir === 1 ? '>>>' : '<<<'}
                </span>
              )}
              {rolling && (
                <img
                  className={`${ui.sprite} ${styles.rock}`}
                  src={art('rock-l.png')}
                  alt=""
                  draggable={false}
                  style={{
                    left: bx - 18,
                    top: FEET - 28,
                    transform: `rotate(${((game.time - h.rollAt) * h.speed * 3 * h.dir) % 360}deg)`,
                  }}
                />
              )}
            </span>
          );
        })}

        {/* Online, the others on the same trail. */}
        <GhostLayer>
          <Ghosts
            mine={ghostOf(game)}
            nameAt={(o) => ({ x: TRAIL_X + o.x, y: FEET - 16 })}
            draw={(o, c) => (
              <image
                href={hikerArt(o.moving ? 1 + (Math.floor(game.time * 6) % 2) : 0, c)}
                x={o.left ? -(TRAIL_X + o.x) - 5 : TRAIL_X + o.x - 5}
                y={FEET - 13}
                width={10}
                height={13}
                transform={o.left ? 'scale(-1 1)' : undefined}
                style={{ imageRendering: 'pixelated' }}
              />
            )}
          />
        </GhostLayer>
        {who && (
          <img
            className={`${ui.sprite} ${styles.hiker}`}
            data-blink={blinking || undefined}
            src={hikerArt(frame, color)}
            alt=""
            draggable={false}
            style={{
              left: hx - 5,
              top: FEET - 13,
              transform: game.dir === -1 ? 'scaleX(-1)' : undefined,
            }}
          />
        )}
        {game.lastHit && game.time - game.lastHit.at < 0.8 && (
          <span className={q.word} style={{ left: TRAIL_X + game.lastHit.x, top: FEET - 22 }}>
            OW!
          </span>
        )}

        {hint.inScene && <p className={`${ui.muted} ${q.hint}`}>{hint.text}</p>}

        {/* The top HUD. */}
        <div className={`${ui.box} ${hud.name}`}>FALLING ROCKS</div>
        <div className={`${ui.box} ${hud.meter}`}>
          <span>
            ACROSS {across} OF {game.turns.order.length}
          </span>
          <Bar value={game.x / F.length} live />
        </div>
        <div className={`${ui.box} ${hud.tier}`}>TIER {TIER_LABELS[tier]}</div>
        <TurnBar
          hikers={hikers}
          word={word}
          active={game.over ? undefined : who}
          extra={(id) => (
            <span className={styles.pips} aria-label={`${game.lives[id] ?? 0} lives`}>
              {Array.from({ length: Math.max(0, game.lives[id] ?? 0) }, (_, k) => (
                <span key={k} style={{ background: byId(id)?.color }} />
              ))}
            </span>
          )}
        />
      </div>
    </PixelScreen>
  );
}
