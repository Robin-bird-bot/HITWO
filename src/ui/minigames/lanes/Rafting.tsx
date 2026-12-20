/**
 * Rafting on the GPS (docs/design/17-minigames-lanes.md, section 3),
 * overhauled on Dec 8 (57-minigame-changes.md, section 8), in scene units
 * (320 × 240): the river runs up the middle between grassy banks, coming
 * down at the pace; the party's raft sits in the bottom third and steers
 * freely across it. The river is pixel art drawn on a canvas each frame
 * (`raftingArt.ts`, ported from the mock-up `rafting_mock.py`); the dock
 * slides in at the top at the end. A bar on the right fills toward the dock.
 *
 * Paddling (Dec 9, 58-hikers-unlocks-and-crafters.md, section 20): each
 * press of A or D (← or →) is a stroke that way; holding a key is one stroke.
 * On a phone, a tap on a side of the screen. The raft keeps drifting, so a
 * narrow gap takes quick strokes back and forth. Each stroke dips the paddle
 * on the side it pushes from, with a small splash.
 *
 * Pass and play (72-pass-and-play.md, section 7.3): the DOCK bar is cut into
 * the players' parts of the river, and the other player's hikers wait after
 * the current player's in LIVES, dimmed.
 */
import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from 'react';
import { asset } from '../../../config/assets';
import { BALANCE } from '../../../config/balance';
import { hikerColor } from '../../../content/characters';
import { slowerShare } from '../../../minigames/popups/common';
import { perHikerCounts, prepNumber } from '../../../minigames/prepare';
import { raftingBot } from '../../../minigames/rafting/bot';
import {
  livesLeft,
  newRafting,
  result,
  ROW_KINDS,
  speedUp,
  stroke,
  tick,
  type RaftingState,
} from '../../../minigames/rafting/logic';
import { TIER_LABELS } from '../../../minigames/types';
import { useReducedMotion } from '../../app/useReducedMotion';
import { Bar } from '../Bar';
import { useDemoBot, useDemoMode } from '../demo';
import ui from '../gpsUi.module.css';
import hud from '../hud.module.css';
import { HikerToken } from '../HikerToken';
import { PixelScreen } from '../PixelScreen';
import { tierOf, type PuzzleRunProps } from '../puzzleProps';
import { useFixedLoop, useKeys, useReportOnce } from '../quick/useQuick';
import { toScene } from '../sceneCoords';
import { useFrameSounds, type FrameSound } from '../sound';
import styles from './Lanes.module.css';
import { drawRiver, H, Pixels, W } from './raftingArt';
import { useMinigameColors } from '../useMinigameColor';
import { usePhoneInput } from '../phone';
import { usePhoneHintLine } from '../phone/playTouch';
import { RAFTING_PHONE } from './phoneLanes';
import { inPart, partFirst, resumeRun } from '../../../minigames/coop';
import { useCoopOwners, useCoopWait } from '../coopPlay';
import { CoopTimerBar } from '../CoopTimerBar';

const R = BALANCE.minigames.rafting;
const art = (f: string) => asset(`minigames/rafting/${f}`);

/** Player-facing words (58-game-text.md, "Rafting"). */
const WORDS = {
  hint: 'TAP A OR D TO PADDLE · THE RAFT KEEPS DRIFTING',
} as const;

/** How long the raft shakes after a splash through a chute. */
const SHAKE_SEC = 0.35;

/** A key's stroke: left or right, or none. */
const KEY_WAY: Readonly<Record<string, -1 | 1>> = { ArrowLeft: -1, a: -1, ArrowRight: 1, d: 1 };

export function Rafting({ settings, hikers, seed, onDone, still = false }: PuzzleRunProps) {
  const tier = tierOf(settings);
  const coopOwners = useCoopOwners();
  const [game, setGame] = useState(() =>
    newRafting(
      {
        tier,
        distance: typeof settings.distance === 'number' ? settings.distance : 'auto',
        ...(ROW_KINDS.some((k) => k === settings.only)
          ? { only: ROW_KINDS.find((k) => k === settings.only)! }
          : {}),
        extraLives: perHikerCounts(settings, 'prep.lives'),
        slower: slowerShare(prepNumber(settings, 'prep.slower')),
        sturdy: prepNumber(settings, 'prep.sturdy') > 0,
        // Pass and play (72, section 7.3): the river split between the players.
        ...(coopOwners ? { coop: coopOwners } : {}),
      },
      hikers.map((h) => h.id),
      seed,
    ),
  );
  // Pass and play: a new part stands still until the handoff's CONTINUE (and its 3-2-1).
  useCoopWait(game.coop, () => setGame((g) => (g.coop ? { ...g, coop: resumeRun(g.coop) } : g)));
  const sceneRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reduced = useReducedMotion();
  const byId = (id: string) => hikers.find((h) => h.id === id)!;
  // The hikers on the raft in their party colors this frame (58, section 19).
  const colorNow = useMinigameColors(hikers);

  const running = !still && !game.over;
  const demo = useDemoMode();
  useFixedLoop(running, setGame, tick);
  useReportOnce(game, still, onDone, result);

  // Paddling: each press is a stroke (a key held is one: no repeats), and a tap on a side.
  const paddle = (dir: -1 | 1) => setGame((s) => stroke(s, dir));
  useKeys(running && !demo, (key) => {
    const dir = Object.hasOwn(KEY_WAY, key) ? KEY_WAY[key] : undefined;
    if (dir === undefined) return false;
    paddle(dir);
    return true;
  });
  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (!running || demo) return;
    const x = toScene(sceneRef.current, e.clientX, e.clientY).x;
    paddle(x < W / 2 ? -1 : 1);
  };

  // A paddle stroke; a bump (a knock on a log), the whirlpool's pull, a splash.
  useFrameSounds(game, (a, b) => {
    const out: FrameSound[] = [];
    if (b.strokes > a.strokes) out.push('raft.paddle');
    if (b.bump && b.bump !== a.bump)
      out.push(b.bump.kind === 'log' ? ['raft.log', { rate: R.sounds.logRate }] : 'raft.bump');
    const pulled = (s: RaftingState) => s.things.filter((th) => th.pulled).length;
    if (pulled(b) > pulled(a)) out.push(['raft.whirl', { rate: R.sounds.whirlRate }]);
    if (b.splashAt !== a.splashAt) out.push('raft.splash');
    return out;
  });

  // The pop-up's demo: the bot paddles, a stroke at a time.
  useDemoBot(demo && running, game, raftingBot, paddle);

  // Phone mode (60, section 8): ◀ PADDLE and PADDLE ▶ in the strips hold the
  // arrow keys (a stroke a press); a tap on a side still paddles. In the demo
  // the bot's stroke lights its paddle for a moment.
  const phone = usePhoneInput(RAFTING_PHONE);
  const hint = usePhoneHintLine(phone, WORDS.hint, RAFTING_PHONE.hint!);
  const botLit =
    demo && game.lastStroke && game.time - game.lastStroke.at < R.stroke.dipSec
      ? game.lastStroke.dir
      : 0;
  useEffect(() => {
    phone.mirror('left', botLit === -1);
    phone.mirror('right', botLit === 1);
  }, [phone, botLit]);

  // The river, drawn each frame.
  const colors = livesLeft(game).map((id) => colorNow[id] ?? hikerColor(byId(id)));
  // The paddle dips on the side it pushes from (the right side to go left), for a moment;
  // under reduced motion it holds the dip, the splash still.
  const sinceStroke = game.lastStroke ? game.time - game.lastStroke.at : Infinity;
  const dip =
    game.lastStroke && sinceStroke < R.stroke.dipSec
      ? {
          side: game.lastStroke.dir === 1 ? (-1 as const) : (1 as const),
          k: reduced ? 0.5 : sinceStroke / R.stroke.dipSec,
        }
      : null;
  const safe = game.safeFor > 0;
  const raftShown = !safe || reduced || Math.floor(game.time / 0.1) % 2 === 0;
  const splashing = !reduced && game.time - game.splashAt < SHAKE_SEC;
  const shake = splashing ? (Math.floor(game.time * 30) % 2 ? 1 : -1) : 0;
  const pixels = useRef<{ image: ImageData; px: Pixels } | null>(null);
  useLayoutEffect(() => {
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    if (!pixels.current) {
      const image = ctx.createImageData(W, H);
      pixels.current = { image, px: new Pixels(new Uint32Array(image.data.buffer)) };
    }
    const { image, px } = pixels.current;
    drawRiver(px, game, { t: reduced ? 0 : game.time, colors, raftShown, shake, reduced, dip });
    ctx.putImageData(image, 0, 0);
  });
  const toDock = game.distance - game.traveled;
  const alive = livesLeft(game);
  return (
    <PixelScreen ref={sceneRef} measure={!still}>
      <div
        className={styles.play}
        onPointerDown={onPointerDown}
        onContextMenu={(e) => e.preventDefault()}
      >
        <canvas
          ref={canvasRef}
          className={styles.thing}
          width={W}
          height={H}
          aria-label={`The river: ${alive.length} on the raft`}
          style={{ left: 0, top: 0, width: W, height: H, imageRendering: 'pixelated' }}
        />

        {/* The dock, sliding in at the top at the end. */}
        {toDock < H && (
          <img
            className={`${ui.sprite} ${styles.thing}`}
            src={art('dock.png')}
            alt="The dock"
            draggable={false}
            style={{ left: 100, top: R.raftY - toDock - 30, width: 120, height: 22 }}
          />
        )}

        {/* How far to the dock. */}
        <span className={styles.progress} aria-label="How far to the dock">
          <span style={{ height: `${Math.min(1, game.traveled / game.distance) * 100}%` }} />
        </span>

        {/* The top HUD. */}
        <div className={`${ui.box} ${hud.name}`}>RAFTING</div>
        <div className={`${ui.box} ${hud.meter}`}>
          <span>DOCK</span>
          {game.coop && game.coop.parts.length > 1 ? (
            // Pass and play: cut into the players' parts of the river (72, section 7.3).
            <CoopTimerBar run={game.coop} at={game.traveled} />
          ) : (
            <Bar value={game.traveled / game.distance} live />
          )}
        </div>
        <div className={`${ui.box} ${hud.tier}`}>TIER {TIER_LABELS[tier]}</div>

        {/* Lives (one per hiker; lost ones crossed out) and the speed. */}
        <div className={`${ui.box} ${hud.panel}`}>
          <span className={styles.lives}>
            <span>LIVES</span>
            {/* In pass and play the other player's hikers wait after, dimmed (72, section 7.3). */}
            {partFirst(game.coop, game.order).map((id) => (
              <span
                key={id}
                className={game.lost.includes(id) ? styles.lost : undefined}
                data-waiting={!inPart(game.coop, id) || undefined}
              >
                <HikerToken
                  hiker={byId(id)}
                  size={10}
                  state={game.lost.includes(id) ? 'out' : 'waiting'}
                />
              </span>
            ))}
          </span>
          <span className={styles.speed}>
            SPEED ×{speedUp(game).toFixed(2)}
            {speedUp(game) > 1 ? ' · RAPIDS: FASTER FOR THE REST' : ''}
          </span>
          {hint.inScene && <p className={styles.panelHint}>{hint.text}</p>}
        </div>
      </div>
    </PixelScreen>
  );
}
