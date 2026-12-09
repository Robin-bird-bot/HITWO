/**
 * Rafting on the GPS (docs/design/17-minigames-lanes.md, section 3),
 * overhauled on Dec 8 (57-minigame-changes.md, section 8), in scene units
 * (320 × 240): the river runs up the middle between grassy banks, coming
 * down at the pace; the party's raft sits in the bottom third and steers
 * freely across it. The river is pixel art drawn on a canvas each frame
 * (`raftingArt.ts`, ported from the mock-up `rafting_mock.py`); the dock
 * slides in at the top at the end. A bar on the right fills toward the dock.
 *
 * Steering: hold A D or ← →; or hold a side of the screen; or drag, and the
 * raft heads for the finger.
 */
import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from 'react';
import { asset } from '../../../config/assets';
import { BALANCE } from '../../../config/balance';
import { hikerColor } from '../../../content/characters';
import { slowerShare } from '../../../minigames/popups/common';
import { perHikerCounts, prepNumber } from '../../../minigames/prepare';
import { raftingBot } from '../../../minigames/rafting/bot';
import {
  aim,
  livesLeft,
  newRafting,
  result,
  ROW_KINDS,
  speedUp,
  steer,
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

const R = BALANCE.minigames.rafting;
const art = (f: string) => asset(`minigames/rafting/${f}`);

/** Player-facing words (56-game-text.md, Part E). */
const WORDS = {
  hint: 'A D OR ← → TO STEER · MISS EVERYTHING',
} as const;

/** How long the raft shakes after a splash through a chute, and how far a finger moves before it's a drag. */
const SHAKE_SEC = 0.35;
const DRAG_UNITS = 6;

type Dir = -1 | 0 | 1;

export function Rafting({ settings, hikers, seed, onDone, still = false }: PuzzleRunProps) {
  const tier = tierOf(settings);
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
      },
      hikers.map((h) => h.id),
      seed,
    ),
  );
  const sceneRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reduced = useReducedMotion();
  const byId = (id: string) => hikers.find((h) => h.id === id)!;

  const running = !still && !game.over;
  const demo = useDemoMode();
  useFixedLoop(running, setGame, tick);
  useReportOnce(game, still, onDone, result);

  // Steering: keys held, and a finger or the mouse held on a side (or dragged).
  const held = useRef({ left: false, right: false });
  const finger = useRef<{ id: number; x: number; side: Dir; dragged: boolean } | null>(null);
  const steerNow = () => {
    const f = finger.current;
    const keys: Dir = held.current.left === held.current.right ? 0 : held.current.left ? -1 : 1;
    setGame((s) => steer(s, f && !f.dragged ? f.side : keys));
  };
  useKeys(
    running && !demo,
    (key) => {
      if (key === 'ArrowLeft' || key === 'a') held.current.left = true;
      else if (key === 'ArrowRight' || key === 'd') held.current.right = true;
      else return false;
      steerNow();
      return true;
    },
    (key) => {
      if (key === 'ArrowLeft' || key === 'a') held.current.left = false;
      else if (key === 'ArrowRight' || key === 'd') held.current.right = false;
      else return;
      steerNow();
    },
  );
  const sceneX = (e: PointerEvent) => toScene(sceneRef.current, e.clientX, e.clientY).x;
  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (!running || demo) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const x = sceneX(e);
    finger.current = { id: e.pointerId, x, side: x < W / 2 ? -1 : 1, dragged: false };
    steerNow();
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const f = finger.current;
    if (!running || demo || !f || f.id !== e.pointerId) return;
    const x = sceneX(e);
    if (!f.dragged && Math.abs(x - f.x) < DRAG_UNITS) return;
    // A drag: the raft heads for the finger.
    if (!f.dragged) {
      f.dragged = true;
      steerNow();
    }
    setGame((s) => aim(s, x));
  };
  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    if (finger.current?.id !== e.pointerId) return;
    finger.current = null;
    setGame((s) => aim(s, null));
    steerNow();
  };

  // A paddle stroke when steering starts; a bump (a knock on a log), the whirlpool's pull, a splash.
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

  // The pop-up's demo: the bot aims, as a dragged finger would.
  useDemoBot(demo && running, game, raftingBot, (x) => setGame((s) => aim(s, x)));

  // The river, drawn each frame.
  const colors = livesLeft(game).map((id) => hikerColor(byId(id)));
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
    drawRiver(px, game, { t: reduced ? 0 : game.time, colors, raftShown, shake, reduced });
    ctx.putImageData(image, 0, 0);
  });
  // Let go of everything when the run ends.
  useEffect(() => {
    if (running) return;
    held.current = { left: false, right: false };
    finger.current = null;
  }, [running]);

  const toDock = game.distance - game.traveled;
  const alive = livesLeft(game);
  return (
    <PixelScreen ref={sceneRef} measure={!still}>
      <div
        className={styles.play}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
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
          <Bar value={game.traveled / game.distance} live />
        </div>
        <div className={`${ui.box} ${hud.tier}`}>TIER {TIER_LABELS[tier]}</div>

        {/* Lives (one per hiker; lost ones crossed out) and the speed. */}
        <div className={`${ui.box} ${hud.panel}`}>
          <span className={styles.lives}>
            <span>LIVES</span>
            {game.order.map((id) => (
              <span key={id} className={game.lost.includes(id) ? styles.lost : undefined}>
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
          <p className={styles.panelHint}>{WORDS.hint}</p>
        </div>
      </div>
    </PixelScreen>
  );
}
