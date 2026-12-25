/**
 * Crossing on the GPS (docs/design/17-minigames-lanes.md, section 1;
 * mockups 1-road-crossing.png, 2-river-crossing-mix.png and
 * 3-critter-crossing.png), in scene units (320 × 240): Frogger, top-down.
 * The start (grass) at the bottom with the hikers waiting, the lanes, and
 * the goal (grass) at the top with a TRAIL sign. One hiker crosses at a
 * time; each press, tap or swipe hops one tile. On a phone
 * (60-phone-controls.md, section 8): a swipe hops that way, a tap hops
 * forward (phoneLanes.ts). Online (88-minigames-online.md, section 2)
 * everyone crosses at once: the others' hikers are see-through.
 */
import { useEffect, useRef } from 'react';
import { asset } from '../../../config/assets';
import { BALANCE } from '../../../config/balance';
import {
  CROSSING_RULES,
  crossingHiker,
  hikerAt,
  newCrossing,
  result,
  tick,
  turtleState,
  VERSIONS,
  type CrossingVersion,
  type Lane,
  type Thing,
} from '../../../minigames/crossing/logic';
import { speedOf } from '../../../minigames/customMods';
import { mergeResults } from '../../../minigames/mergeResults';
import { TIER_LABELS } from '../../../minigames/types';
import { PixelHeart } from '../../icons/PixelHeart';
import { art as dodgeArt } from '../dodge/parts/drawTypes';
import { outKey, useTinted } from '../dodge/tint';
import { Bar } from '../Bar';
import { PixelScreen } from '../PixelScreen';
import { pickOf, tierOf, type PuzzleRunProps } from '../puzzleProps';
import { playSound, useFrameSounds, type FrameSound } from '../sound';
import ui from '../gpsUi.module.css';
import hud from '../hud.module.css';
import styles from './Lanes.module.css';
import { useLaneInput } from './useLaneInput';
import { useCoopActive } from '../coopPlay';
import { usePhoneInput } from '../phone';
import { usePhoneHintLine, usePlayerTouch } from '../phone/playTouch';
import { CROSSING_PHONE, crossingHop } from './phoneLanes';
import { slowerShare } from '../../../minigames/popups/common';
import { perHikerCounts, prepNumber } from '../../../minigames/prepare';
import { stripIds } from '../quick/strip';
import { frameSec, useGameSpeedRef } from '../gameClock';
import { SEE_THROUGH } from '../onlinePlay';
import { useParts } from '../useShared';

const C = BALANCE.minigames.crossing;
const FIXED = 1 / 120;
/** Online: how far apart the players' hikers start (two tiles). */
const APART = 2 * C.row;
const art = (f: string) => asset(`minigames/crossing/${f}`);

/** Each thing's height (the art's), to sit it in its row. */
const HEIGHT: Readonly<Record<string, number>> = {
  car: 16,
  truck: 16,
  rv: 18,
  logger: 18,
  deer: 26,
  turkey: 20,
  raccoon: 14,
  rabbit: 12,
};

const STATE_WORD = {
  waiting: 'WAITING',
  crossing: 'CROSSING',
  across: 'ACROSS',
  out: 'OUT',
} as const;

const num = (v: unknown): 'auto' | number => (typeof v === 'number' ? v : 'auto');

export function Crossing({ settings, hikers, seed, onDone, still = false }: PuzzleRunProps) {
  const tier = tierOf(settings);
  const picked = pickOf(settings, 'version');
  const version: CrossingVersion = VERSIONS.some((v) => v.id === picked)
    ? (picked as CrossingVersion)
    : 'road';
  const { game, setGame, playing, peers, all, over, shared } = useParts(
    (ids, k, of) =>
      newCrossing(
        {
          version,
          tier,
          lives: num(settings.lives),
          attemptSec: num(settings.time),
          extraLives: perHikerCounts(settings, 'prep.lives'),
          slower: slowerShare(prepNumber(settings, 'prep.slower')),
          ...(of > 1 ? { startX: 160 + (k - (of - 1) / 2) * APART } : {}),
        },
        ids,
        seed,
      ),
    hikers.map((h) => h.id),
    CROSSING_RULES,
    speedOf(settings),
  );
  const sceneRef = useRef<HTMLDivElement>(null);
  const reported = useRef(false);
  const tints = useTinted(hikers.map((h) => h.color));
  const byId = (id: string) => hikers.find((h) => h.id === id)!;
  const info = VERSIONS.find((v) => v.id === game.version) ?? VERSIONS[0]!;

  const running = !still && !game.over && playing;
  const ticking = running && !shared.on;
  // Pass and play (72, section 7.2): the device passes before the other player's hiker.
  useCoopActive(game.over ? undefined : crossingHiker(game));
  // The game's clock: Slower Minigames slows it (56, section 9.7).
  const speed = useGameSpeedRef();
  useEffect(() => {
    if (!ticking) return;
    let last = performance.now();
    let spare = 0;
    let frame = requestAnimationFrame(function loop(now) {
      spare = Math.min(0.25, spare + frameSec(now - last, speed.current));
      last = now;
      const steps = Math.floor(spare / FIXED);
      spare -= steps * FIXED;
      if (steps > 0) {
        setGame((s) => {
          let out = s;
          for (let i = 0; i < steps && !out.over; i++) out = tick(out, FIXED);
          return out;
        });
      }
      frame = requestAnimationFrame(loop);
    });
    return () => cancelAnimationFrame(frame);
  }, [ticking, speed, setGame]);

  // A hit's sound.
  const hitAt = game.lastHit?.at;
  useEffect(() => {
    if (hitAt !== undefined && !still) playSound('hit');
  }, [hitAt, still]);
  // Each hop, cars whooshing past the hiker's row, a honk at a slow hiker who gets hit,
  // and a splash in the river.
  useFrameSounds(game, (a, b) => {
    const out: FrameSound[] = [];
    if (b.hop && b.hop !== a.hop) out.push('crossing.hop');
    if (b.lastHit && b.lastHit !== a.lastHit) {
      if (b.lastHit.why === 'water') out.push('crossing.splash');
      if (b.lastHit.why === 'hit' && b.lanes[b.row - 1]?.kind === 'road') out.push('crossing.horn');
    }
    for (const r of [b.row - 1, b.row, b.row + 1]) {
      const was = a.lanes[r - 1];
      const now = b.lanes[r - 1];
      if (!was || !now || now.kind !== 'road') continue;
      now.things.forEach((t, k) => {
        const before = was.things[k];
        if (!before) return;
        const side = (x: number) => Math.sign(x + t.w / 2 - b.x);
        if (side(before.x) !== side(t.x) && Math.abs(t.x - before.x) < t.w) {
          out.push(['crossing.car', { pan: Math.max(-0.6, Math.min(0.6, (b.x - 160) / 260)) }]);
        }
      });
    }
    return out;
  });

  useEffect(() => {
    if (!over || still || reported.current) return;
    // real time: the pause after the game ends, before the results.
    const id = window.setTimeout(() => {
      reported.current = true;
      onDone(mergeResults(all.map(result)));
    }, 1200);
    return () => window.clearTimeout(id);
  }, [over, all, still, onDone]);

  // Online, this player's line may be done while the others still cross: the traffic goes on.
  const world = all.find((g) => !g.over) ?? game;
  // The board, centered between the top HUD and the hint line.
  const rowsPx = game.rows * C.row;
  const top = Math.round(112 - rowsPx / 2);
  const rowY = (row: number) => top + (game.rows - 1 - row) * C.row;
  const at = hikerAt(game);
  const input = useLaneInput({
    enabled: running,
    sceneRef,
    anchor: () => ({ x: at.x, y: rowY(at.row) + 8 }),
    onDir: (d) => shared.act({ hop: d }),
  });
  // Phone mode (60, section 8): a swipe hops that way, a tap hops forward.
  const phone = usePhoneInput(CROSSING_PHONE);
  const touch = usePlayerTouch(sceneRef, phone, running, {
    onSwipe: (way) => shared.act({ hop: crossingHop({ kind: 'swipe', way }) }),
    onTap: () => shared.act({ hop: crossingHop({ kind: 'tap' }) }),
  });
  const hint = usePhoneHintLine(
    phone,
    'ARROWS OR WASD TO HOP · TAP OR SWIPE THE WAY TO GO',
    CROSSING_PHONE.hint!,
  );

  const water = Math.floor(world.time / 0.5) % 2 === 0 ? 'tile-water-1.png' : 'tile-water-2.png';
  const rowTile = (lane: Lane | undefined, k: number) => {
    if (!lane) return 'tile-grass.png';
    if (lane.kind === 'river') return water;
    if (lane.kind === 'bank') return 'tile-bank.png';
    if (lane.kind === 'critter') return 'tile-grass.png';
    return world.lanes[k - 1]?.kind === 'road' ? 'tile-road-line.png' : 'tile-road.png';
  };
  const walking = Math.floor(world.time / 0.2) % 2 === 0 ? 1 : 2;

  const drawThing = (lane: Lane, th: Thing, y: number, key: string) => {
    const flip = lane.dir < 0 ? styles.flip : '';
    if (th.kind === 'log' || th.kind === 'turtles') {
      const n = th.pieces ?? 1;
      return Array.from({ length: n }, (_, i) => {
        const file =
          th.kind === 'turtles'
            ? `turtle-${turtleState(th, world.time)}.png`
            : i === 0
              ? 'log-left.png'
              : i === n - 1
                ? 'log-right.png'
                : 'log-mid.png';
        return (
          <img
            key={`${key}-${i}`}
            className={`${ui.sprite} ${styles.thing}`}
            src={art(file)}
            alt=""
            draggable={false}
            style={{ left: th.x + i * 16, top: y + 1, width: 16, height: 14 }}
          />
        );
      });
    }
    const h = HEIGHT[th.kind] ?? 16;
    const critter = lane.kind === 'critter';
    const file = critter
      ? `critter-${th.kind}-${th.stopUntil ? 1 : walking}.png`
      : `vehicle-${th.kind}.png`;
    return (
      <img
        key={key}
        className={`${ui.sprite} ${styles.thing} ${flip}`}
        src={art(file)}
        alt=""
        draggable={false}
        style={{ left: th.x, top: critter ? y + 15 - h : y + (16 - h) / 2, width: th.w, height: h }}
      />
    );
  };

  const who = crossingHiker(game);
  const waiting = all.flatMap((g) => g.line.filter((id) => g.status[id] === 'waiting'));
  const across = all.flatMap((g) => g.order.filter((id) => g.status[id] === 'across'));
  /** Whose copy a hiker's in. */
  const partOf = (id: string) => all.find((g) => g.order.includes(id)) ?? game;
  const recentHit = game.lastHit && game.time - game.lastHit.at < 0.6 ? game.lastHit : null;

  return (
    <PixelScreen ref={sceneRef} measure={!still}>
      <div
        className={styles.play}
        {...(phone.on
          ? touch
          : { onPointerDown: input.onPointerDown, onPointerUp: input.onPointerUp })}
        onContextMenu={(e) => e.preventDefault()}
      >
        {/* The rows: the start, the lanes, the goal. */}
        {Array.from({ length: game.rows }, (_, row) => (
          <span
            key={row}
            className={styles.row}
            style={{
              top: rowY(row),
              backgroundImage: `url(${art(rowTile(world.lanes[row - 1], row - 1))})`,
            }}
          />
        ))}
        <span
          className={`${ui.text} ${styles.sign}`}
          style={{ left: 160, top: rowY(game.rows - 1) - 6 }}
        >
          TRAIL
        </span>

        {/* What's in the lanes. */}
        {world.lanes.map((lane, k) =>
          lane.things.map((th, j) => drawThing(lane, th, rowY(k + 1), `${k}-${j}`)),
        )}

        {/* The hikers: waiting at the start, across at the goal, and the one crossing. */}
        {waiting.map((id, k) => (
          <img
            key={id}
            className={`${ui.sprite} ${styles.hiker}`}
            src={tints[byId(id).color] ?? dodgeArt('person.png')}
            alt=""
            draggable={false}
            style={{ left: 6 + k * 12, top: rowY(0) + 2 }}
          />
        ))}
        {across.map((id, k) => (
          <img
            key={id}
            className={`${ui.sprite} ${styles.hiker}`}
            src={tints[byId(id).color] ?? dodgeArt('person.png')}
            alt=""
            draggable={false}
            style={{ left: 304 - k * 12, top: rowY(game.rows - 1) + 2 }}
          />
        ))}
        {peers.map(({ game: g, seat }) => {
          const id = crossingHiker(g);
          if (!id) return null;
          const p = hikerAt(g);
          return (
            <img
              key={seat}
              className={`${ui.sprite} ${styles.hiker}`}
              data-hop={g.hop ? '' : undefined}
              src={tints[byId(id).color] ?? dodgeArt('person.png')}
              alt={`${byId(id).name} crossing`}
              draggable={false}
              style={{ left: p.x - 5, top: rowY(p.row) + 2, opacity: SEE_THROUGH }}
            />
          );
        })}
        {who && (
          <img
            className={`${ui.sprite} ${styles.hiker}`}
            data-hop={game.hop ? '' : undefined}
            src={tints[byId(who).color] ?? dodgeArt('person.png')}
            alt={`${byId(who).name} crossing`}
            draggable={false}
            style={{ left: at.x - 5, top: rowY(at.row) + 2 }}
          />
        )}
        {recentHit && (
          <span className={hud.pop} style={{ left: 160, top: 100, color: '#c8423a' }}>
            {recentHit.why === 'water'
              ? 'SPLASH!'
              : recentHit.why === 'time'
                ? 'TOO SLOW'
                : 'OUCH!'}
          </span>
        )}
        {hint.inScene && <p className={`${ui.muted} ${styles.hint}`}>{hint.text}</p>}

        {/* The top HUD: who's crossing, and their time. */}
        <div className={`${ui.box} ${hud.name}`}>{info.hud}</div>
        <div className={`${ui.box} ${hud.meter}`}>
          <span>
            {who ? `${byId(who).name.toUpperCase()} ${Math.ceil(game.attemptLeft)}S` : 'DONE'}
          </span>
          <Bar value={game.attemptLeft / game.attemptSec} live />
        </div>
        <div className={`${ui.box} ${hud.tier}`}>TIER {TIER_LABELS[tier]}</div>

        {/* Each hiker: lives, and how they're doing. */}
        <div className={`${ui.box} ${hud.panel}`}>
          <span className={styles.slots}>
            {/* The hiker crossing now leads (50, section 2). */}
            {[...stripIds(game.order, who), ...peers.flatMap((p) => p.game.order)].map((id) => (
              <span
                key={id}
                className={styles.slot}
                data-active={(!still && crossingHiker(partOf(id)) === id) || undefined}
                data-out={partOf(id).status[id] === 'out' || undefined}
              >
                <img
                  className={ui.sprite}
                  src={
                    (partOf(id).status[id] === 'out' ? tints[outKey(byId(id).color)] : undefined) ??
                    tints[byId(id).color] ??
                    dodgeArt('person.png')
                  }
                  alt=""
                  draggable={false}
                />
                <span className={styles.slotName}>
                  {byId(id).name.toUpperCase()}{' '}
                  <span className={styles.hearts}>
                    {Array.from({ length: partOf(id).startLives[id] ?? game.maxLives }, (_, i) => (
                      <span key={i} data-lit={i < (partOf(id).lives[id] ?? 0) || undefined}>
                        <PixelHeart flat />
                      </span>
                    ))}
                  </span>
                </span>
                <span className={styles.slotState}>{STATE_WORD[partOf(id).status[id]!]}</span>
              </span>
            ))}
          </span>
        </div>
      </div>
    </PixelScreen>
  );
}
