/**
 * Dodge on the GPS (docs/design/12-minigames-dodge.md; mockups
 * docs/mockups/minigames/dodge/1-bees.png to 15-woods-monster-ritual.png),
 * in scene units (320 × 240).
 *
 * - **Top:** the animal's name, a SURVIVE bar emptying as time runs down,
 *   and the tier.
 * - **The animal's portrait** above the box (in the Stampede, whoever is
 *   attacking; the Woods Monster with his two cultists, and his long arms
 *   reaching out from behind his head); **the box** below it, where the
 *   party's sprite (tinted in the active hiker's color) dodges.
 * - **Attacks** are drawn in layers: warnings and shadows under the sprite,
 *   attacks over it, squirrels and swords outside the box, and every "!" and
 *   warning arrow on top of everything (the HUDs included), so none is ever
 *   hidden. In the dark, the box's warnings are drawn again over it.
 * - **Bottom:** each hiker with their hearts; the active one outlined, out
 *   ones greyed with a red slash; "NEXT SWITCH IN 2S".
 * - **Show hitboxes** (testing): every hit shape outlined.
 *
 * Controls: WASD or the arrow keys; a floating joystick where a finger (or
 * the mouse) goes down. In Phone mode (60-phone-controls.md, section 8.3):
 * the left strip's MOVE stick, or DRAG anywhere like a trackpad, as picked
 * on the pop-up (phoneDodge.ts); in the pop-up's demo the bot moves the
 * stick's knob.
 *
 * Online (88-minigames-online.md, section 2) every player is in the box, each
 * on their own device: the others are drawn see-through in their color with
 * their name, and the game's clock runs from the moment everyone starts, so
 * the attacks come at the same time on every device (useOthers.ts). A player
 * whose hikers are all out watches the rest.
 */
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { mgVoice, useFrameSounds, useMgLoop, type FrameSound } from '../sound';
import { dodgeFrameSounds } from './dodgeSounds';
import { BALANCE } from '../../../config/balance';
import { ANIMALS, EAGLE_NAMES, EAGLE_VERSIONS, isAnimal } from '../../../minigames/dodge/animals';
import { darkness } from '../../../minigames/dodge/attacks/monster';
import {
  effectiveBox,
  hitShapes,
  isDodgeFloor,
  isDodgeWalls,
  isDodgeWeather,
  joystickVector,
  keysToVector,
  newDodge,
  nextInLine,
  onIce,
  onSand,
  rainSlick,
  slowed,
  result,
  switches,
  type AnimalId,
  type Attacker,
  type AttackId,
  type Box,
  type DodgeState,
  type EagleVersion,
  type Point,
} from '../../../minigames/dodge/logic';
import { dodgeLevelPick } from '../../../minigames/catalog';
import { FIXED, MOST_STEPS, run } from '../../../minigames/dodge/clock';
import { playTogether, withOthers } from '../../../minigames/dodge/together';
import { speedOf } from '../../../minigames/customMods';
import { dodgeBot } from '../../../minigames/dodge/bot';
import { slowerShare } from '../../../minigames/popups/common';
import { perHikerCounts, prepNumber } from '../../../minigames/prepare';
import type { OtherSprite } from '../../../minigames/dodge/types';
import { TIER_LABELS, type MinigameHiker, type MinigameSettings } from '../../../minigames/types';
import { useReducedMotion } from '../../app/useReducedMotion';
import { PixelHeart } from '../../icons/PixelHeart';
import { PixelScreen } from '../PixelScreen';
import { pickOf, tierOf, type PuzzleRunProps } from '../puzzleProps';
import { scenePerPx, toScene } from '../sceneCoords';
import ui from '../gpsUi.module.css';
import { Floor } from './Floor';
import { WindChip } from './WindChip';
import { boosted } from '../../../minigames/dodge/weather';
import { Hitboxes } from './Hitboxes';
import { PartsLayer } from './parts/drawParts';
import { art, type DrawCtx } from './parts/drawTypes';
import { Portraits } from './Portraits';
import { floatOffset } from './portraitMotion';
import { outKey, useTinted } from './tint';
import { useDemoBot, useDemoMode } from '../demo';
import { SurviveMeter } from './SurviveMeter';
import styles from './Dodge.module.css';
import { FireWalls } from './FireWalls';
import { stripOrder } from '../quick/strip';
import { HOT_FLOOR_PX, HOT_FLOOR_TILE } from '../shell/magma';
import { frameSec, useCountingIn, useGameSpeedRef } from '../gameClock';
import { useGameGestures, usePhoneInput } from '../phone';
import { addDrag, dragInput, PHONE } from './phoneDodge';
import { fromScreen } from '../../app/fromScreen';
import { inPart, resumeRun } from '../../../minigames/coop';
import { useCoopOwners, useCoopWait } from '../coopPlay';
import { CoopTimerBar } from '../CoopTimerBar';
import { useOnlinePlay, type OnlinePlayer } from '../onlinePlay';
import { useDodgeOnline } from './useOthers';
import { useFed } from '../fed';

/** The Floor pick, when it names a floor ('auto' leaves it to the animal). */
const floorOf = (v: string) => (isDodgeFloor(v) ? { floor: v } : {});

/** The Weather pick (53, section 9): the day's in a run, MORE SETTINGS' in the Gallery. */
const weatherOf = (v: string) => (isDodgeWeather(v) ? { weather: v } : {});

/** The Walls pick (56, section 10.3): fire in the Nightmare Lands, MORE SETTINGS' in the Gallery. */
const wallsOf = (v: string) => (isDodgeWalls(v) ? { walls: v } : {});

const D = BALANCE.minigames.dodge;

const numberOr = (settings: MinigameSettings, id: string): 'auto' | number => {
  const v = settings[id];
  return typeof v === 'number' ? v : 'auto';
};

/** Speed Racer (Dec 5): each hiker's share faster, from "hikerId:share,…". */
function fasterOf(settings: MinigameSettings): Record<string, number> {
  const v = settings.faster;
  const out: Record<string, number> = {};
  if (typeof v !== 'string') return out;
  for (const pair of v.split(',')) {
    const [id, n] = pair.split(':');
    const share = Number(n);
    if (id && share > 0) out[id] = share;
  }
  return out;
}

export function Dodge({ settings, hikers, seed, onDone, still = false }: PuzzleRunProps) {
  const reduced = useReducedMotion();
  const demo = useDemoMode();
  const sceneRef = useRef<HTMLDivElement>(null);
  /** In the pop-up's demo, the bot's direction instead of the player's. */
  const botMove = useRef<Point>({ x: 0, y: 0 });
  const chosen = pickOf(settings, 'animal');
  const animal: AnimalId = isAnimal(chosen) ? chosen : 'bees';
  const showHitboxes = pickOf(settings, 'hitboxes') === 'on';
  const overlapPick = pickOf(settings, 'overlaps');
  const overlaps = overlapPick === 'off' || overlapPick === 'on' ? overlapPick : 'auto';
  const coopOwners = useCoopOwners();
  const onlinePlay = useOnlinePlay();
  const [game, setGame] = useFed('game', () => {
    const own = newDodge(
      {
        animal,
        tier: tierOf(settings),
        level: dodgeLevelPick(settings),
        attack: (pickOf(settings, 'attack') || 'all') as AttackId | 'all',
        overlaps,
        lives: numberOr(settings, 'lives'),
        lengthSec: numberOr(settings, 'length'),
        switchSec: numberOr(settings, 'switch'),
        // Prepare (20-challenge-popup.md, section 7).
        extraLives: perHikerCounts(settings, 'prep.lives'),
        // Speed Racer (Dec 5): "hikerId:share,…" from the challenge.
        faster: fasterOf(settings),
        slower: slowerShare(prepNumber(settings, 'prep.slower')),
        fewerBees: prepNumber(settings, 'prep.smoke'),
        warnExtra: prepNumber(settings, 'prep.smoke') * D.smokeWarnSec,
        shorter: prepNumber(settings, 'prep.bearSpray'),
        sandbags: prepNumber(settings, 'prep.sandbags') > 0,
        antSlow: prepNumber(settings, 'prep.salt'),
        grip: prepNumber(settings, 'prep.grip') > 0,
        // The floor (47, section 9.2; sand: 52, section 2): from the biome in a
        // run, or the testing tab's Floor.
        ...floorOf(pickOf(settings, 'floor')),
        // The weather on top of it (53, section 9).
        ...weatherOf(pickOf(settings, 'weather')),
        // The walls (56, section 10.3).
        ...wallsOf(pickOf(settings, 'walls')),
        // The testing tab's Version (the Eagle only): Auto follows the level.
        eagleVersion: (EAGLE_VERSIONS as readonly string[]).includes(
          pickOf(settings, 'eagleVersion'),
        )
          ? (pickOf(settings, 'eagleVersion') as EagleVersion)
          : 'auto',
        // Pass and play (72, section 7.3): the clock split between the players.
        ...(coopOwners ? { coop: coopOwners } : {}),
      },
      hikers.map((h) => h.id),
      seed,
    );
    // Online: everyone's in it at once.
    return onlinePlay?.mode === 'each'
      ? playTogether(own, {
          seed,
          me: onlinePlay.me,
          seats: onlinePlay.players.map((p) => p.seat),
        })
      : own;
  });
  // Pass and play: a new part stands still until the handoff's CONTINUE (and its 3-2-1).
  useCoopWait(game.coop, () => setGame((g) => (g.coop ? { ...g, coop: resumeRun(g.coop) } : g)));
  // The portraits' motion (the float, the idle bob and the blink).
  const motion = pickOf(settings, 'motion') !== 'off';
  const keys = useRef(new Set<string>());
  const stick = useRef<{ id: number; start: Point; now: Point; startScene: Point } | null>(null);
  const [joy, setJoy] = useState<{ base: Point; knob: Point } | null>(null);
  const reported = useRef(false);
  const tints = useTinted(hikers.map((h) => h.color));
  const byId = (id: string) => hikers.find((h) => h.id === id)!;

  const counting = useCountingIn();
  // Phone mode (60, section 8.3): the MOVE stick, or DRAG on the game.
  const phone = usePhoneInput(PHONE, { active: byId(game.active) });
  const phoneRef = useRef(phone);
  useEffect(() => {
    phoneRef.current = phone;
  });
  const dragging = phone.on && !demo && !still && phone.choice === 'drag';
  /** DRAG: how far the finger has moved that the heart hasn't walked yet (scene units). */
  const pending = useRef<Point>({ x: 0, y: 0 });
  const drag = useGameGestures(
    sceneRef,
    {
      onDrag: (by) => {
        pending.current = addDrag(
          pending.current,
          by,
          D.moveSpeed * BALANCE.phone.dodge.dragCatchUpSec,
        );
      },
      // Lifting leaves the heart where it is.
      onUp: () => {
        pending.current = { x: 0, y: 0 };
      },
    },
    { on: dragging && !counting },
  );

  // The keyboard: WASD and the arrow keys, held down (never in the demo, nor
  // while it counts in: 59, section 4).
  useEffect(() => {
    if (still || demo || counting) return;
    const watched = new Set([
      'ArrowUp',
      'ArrowDown',
      'ArrowLeft',
      'ArrowRight',
      'w',
      'a',
      's',
      'd',
      'W',
      'A',
      'S',
      'D',
    ]);
    const down = (e: KeyboardEvent) => {
      if (!watched.has(e.key)) return;
      e.preventDefault();
      keys.current.add(e.key);
    };
    const up = (e: KeyboardEvent) => keys.current.delete(e.key);
    const blur = () => keys.current.clear();
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
    };
  }, [still, demo, counting]);

  // The game loop: fixed steps, as fast as the screen draws.
  const running = !game.over && !still;
  useDodgeSounds(game, running, hikers);
  // The game's clock: Slower Minigames slows it (56, section 9.7).
  const speed = useGameSpeedRef();
  // Online, it's the time since everyone started, whatever this screen drew.
  const online = useDodgeOnline(game);
  const onlineRef = useRef(online);
  useEffect(() => {
    onlineRef.current = online;
  });
  const made = useRef(0);
  const pace = speedOf(settings);
  useEffect(() => {
    if (!running) return;
    let last = performance.now();
    let spare = 0;
    let frame = requestAnimationFrame(function loop(now) {
      spare = Math.min(0.25, spare + frameSec(now - last, speed.current));
      last = now;
      const s = stick.current;
      // How many fixed steps are due, worked out here so the state update itself stays pure.
      const net = onlineRef.current;
      const behind = net ? net.stepsBy(pace) - made.current : Math.floor(spare / FIXED);
      const steps = net ? Math.min(MOST_STEPS, behind) : behind;
      if (net) made.current += Math.max(0, steps);
      spare -= steps * FIXED;
      const ph = phoneRef.current;
      let input: Point;
      if (demo) {
        input = botMove.current;
        // The pop-up's demo on a phone: the bot moves the MOVE stick's knob.
        ph.mirror('move', input);
      } else if (ph.on && ph.choice === 'drag') {
        const walked = dragInput(pending.current, steps * FIXED, D.moveSpeed);
        pending.current = walked.rest;
        input = walked.input;
      } else if (ph.on && ph.stick('move').push > 0) {
        input = ph.stick('move');
      } else {
        input = s ? joystickVector(s.start, s.now).move : keysToVector(keys.current);
      }
      if (steps > 0) {
        setGame((g) =>
          run(
            net && g.together ? withOthers(g, net.others(g.together.others)) : g,
            steps,
            input,
            behind,
          ),
        );
      }
      frame = requestAnimationFrame(loop);
    });
    return () => cancelAnimationFrame(frame);
  }, [running, demo, speed, pace, setGame]);
  useDemoBot(demo && running, game, dodgeBot, (v) => {
    botMove.current = v;
  });

  // The end: a moment to see it, then the results.
  useEffect(() => {
    if (!game.over || still || reported.current) return;
    // real time: the pause after the game ends, before the results.
    const id = window.setTimeout(() => {
      reported.current = true;
      onDone(result(game));
    }, 900);
    return () => window.clearTimeout(id);
  }, [game, still, onDone]);

  // The floating joystick: where a finger (or the mouse) goes down, outside the HUD.
  const onDown = (e: ReactPointerEvent) => {
    if (still || demo || stick.current) return;
    const p = toScene(sceneRef.current, e.clientX, e.clientY);
    if (p.y < 26 || p.y > 206) return;
    const client = fromScreen(e.clientX, e.clientY);
    stick.current = { id: e.pointerId, start: client, now: client, startScene: p };
    setJoy({ base: p, knob: p });
  };
  const onMove = (e: ReactPointerEvent) => {
    const s = stick.current;
    if (!s || s.id !== e.pointerId) return;
    s.now = fromScreen(e.clientX, e.clientY);
    const perPx = scenePerPx(sceneRef.current);
    const v = joystickVector(s.start, s.now);
    setJoy({
      base: s.startScene,
      knob: {
        x: s.startScene.x + (v.knob.x - s.start.x) * perPx,
        y: s.startScene.y + (v.knob.y - s.start.y) * perPx,
      },
    });
  };
  const onUp = (e: ReactPointerEvent) => {
    if (stick.current?.id !== e.pointerId) return;
    stick.current = null;
    setJoy(null);
  };

  const box = effectiveBox(game);
  const boxLeft = box.cx - box.w / 2;
  const boxTop = box.cy - box.h / 2;
  const left = Math.max(0, game.lengthSec - game.time);
  const next = nextInLine(game, game.active);
  const blinking = switches(game) && game.switchIn <= D.blinkSec && !game.over;
  const phase = Math.floor(game.time / 0.15) % 2 === 1;
  const color = byId(blinking && phase && next ? next : game.active)?.color ?? '#d3dfaf';
  const safe = game.safeFor > 0;
  // Sliding on ice: marks trail the sprite while it moves.
  // Online: out, and watching the others.
  const watching = !!game.together?.out;
  const slideSpeed = watching ? 1 : Math.hypot(game.vel.x, game.vel.y) || 1;
  const sliding = slideSpeed > 8 && (onIce(game) || rainSlick(game));
  // The hot floor (48, section 6.2): a turn's burst leaves a short trail of heat.
  const bursting = !!game.hot && game.time < (game.burstUntil ?? -1) && slideSpeed > 8;
  // On sand (52, section 2): small puffs behind the sprite while it moves.
  const puffing = slideSpeed > 4 && !onIce(game) && onSand(game);
  // A heat wave (53, section 9.4): a sun spot's burst leaves a gold trail; a sweat drop now and then.
  const golden = boosted(game) && slideSpeed > 4;
  const H = D.weather.heat;
  const sweat =
    game.weather === 'heatwave' && !watching ? (game.time % H.sweatEverySec) / H.sweatSec : 1;
  const recentHit = game.lastHit && game.time - game.lastHit.at < 0.7 ? game.lastHit : null;
  const beeFrame = Math.floor(game.time / D.bees.frameSec) % 2 === 0 ? 'bee-1.png' : 'bee-2.png';
  const ctx: DrawCtx = {
    time: game.time,
    animal,
    pos: game.pos,
    box,
    left: boxLeft,
    right: boxLeft + box.w,
    top: boxTop,
    bottom: boxTop + box.h,
    beeFrame,
    reduced,
    portraitDy: motion && !reduced && animal === 'monster' ? floatOffset('monster', game.time) : 0,
  };

  // The Woods Monster's Darkness: how dark the box is now.
  const dark = game.parts.reduce(
    (most, p) => (p.kind === 'dark' ? Math.max(most, darkness(p, game.time)) : most),
    0,
  );
  const light = D.darkness.light;

  return (
    <PixelScreen ref={sceneRef} measure={!still}>
      <div
        className={styles.play}
        // On a phone the strip's stick or DRAG moves the heart; elsewhere the floating joystick.
        {...(phone.on
          ? drag
          : {
              onPointerDown: onDown,
              onPointerMove: onMove,
              onPointerUp: onUp,
              onPointerCancel: onUp,
            })}
      >
        {/* The top HUD. */}
        <div className={`${ui.box} ${styles.name}`}>
          {animal === 'eagle' ? EAGLE_NAMES[game.eagle] : ANIMALS[animal].hud}
        </div>
        <SurviveMeter
          share={left / game.lengthSec}
          {...(animal === 'monster' ? { secs: Math.ceil(left) } : {})}
        >
          {game.coop && game.coop.parts.length > 1 ? (
            // Pass and play: cut into the players' parts, filling as it goes (72, section 7.3).
            <CoopTimerBar run={game.coop} at={game.lengthSec - left} />
          ) : undefined}
        </SurviveMeter>
        <div className={`${ui.box} ${styles.tier}`}>TIER {TIER_LABELS[game.hudTier]}</div>

        {/* The Woods Monster's long arms reach out from behind his head. */}
        <PartsLayer parts={game.parts} layer="behind" ctx={ctx} />
        <Portraits
          animal={animal}
          showing={game.showing}
          motion={motion && !reduced}
          time={game.time}
          seed={seed}
          tier={game.hudTier}
          box={box}
          glaring={game.parts.some((p) => p.kind === 'glare' && game.time < p.activeAt)}
        />

        {/* The box: everything inside it is clipped to it, drawn in scene units. */}
        <div
          className={styles.box}
          data-ice={game.ice || undefined}
          data-hot={game.hot || undefined}
          data-fire={game.fireWalls || undefined}
          style={{
            left: boxLeft,
            top: boxTop,
            width: box.w,
            height: box.h,
            ...(game.hot
              ? {
                  backgroundImage: `url(${HOT_FLOOR_TILE})`,
                  backgroundSize: `${HOT_FLOOR_PX}px ${HOT_FLOOR_PX}px`,
                }
              : {}),
          }}
        >
          <div className={styles.inside} style={{ left: -boxLeft, top: -boxTop }}>
            {/* Fire walls (56, section 10.3), along the inside of the box where it is now. */}
            {game.fireWalls && (
              <div
                className={styles.fireWallsAt}
                style={{ left: boxLeft, top: boxTop, width: box.w, height: box.h }}
              >
                <FireWalls w={box.w} h={box.h} reduced={reduced} />
              </div>
            )}
            {/* The sand, where the box is now: one smooth shape that stretches with it. */}
            <Floor game={game} box={box} seed={seed} reduced={reduced} />
            <svg className={styles.svg} viewBox="0 0 320 240" aria-hidden="true">
              <PartsLayer parts={game.parts} layer="svg" ctx={ctx} />
            </svg>
            <PartsLayer parts={game.parts} layer="under" ctx={ctx} />
            {/* On ice, little slide marks trail the sprite. */}
            {sliding &&
              [1, 2, 3].map((k) => (
                <span
                  key={k}
                  className={styles.slide}
                  style={{
                    left: game.pos.x - (game.vel.x / slideSpeed) * k * 3 - 1,
                    top: game.pos.y + 5 - (game.vel.y / slideSpeed) * k * 3,
                    opacity: 0.6 - k * 0.15,
                  }}
                />
              ))}
            {puffing &&
              Array.from({ length: D.sand.puffs }, (_, k) => {
                // Each puff grows and fades as it drifts back; still ones under reduced motion.
                const f = reduced
                  ? (k + 1) / (D.sand.puffs + 1)
                  : (game.time / D.sand.puffSec + k / D.sand.puffs) % 1;
                const [d0, d1] = D.sand.puffDrift;
                const [s0, s1] = D.sand.puffSize;
                const back = d0 + (d1 - d0) * f;
                const size = s0 + (s1 - s0) * f;
                return (
                  <span
                    key={k}
                    className={styles.puff}
                    data-puff
                    style={{
                      left: game.pos.x - (game.vel.x / slideSpeed) * back - size / 2,
                      top: game.pos.y + 5 - (game.vel.y / slideSpeed) * back - size / 2,
                      width: size,
                      height: size,
                      opacity: 0.8 * (1 - f),
                    }}
                  />
                );
              })}
            {golden &&
              [1, 2, 3, 4].map((k) => (
                <span
                  key={k}
                  className={styles.gold}
                  data-gold
                  style={{
                    left: game.pos.x - (game.vel.x / slideSpeed) * k * 3 - 1,
                    top: game.pos.y + 2 - (game.vel.y / slideSpeed) * k * 3,
                    opacity: 0.9 - k * 0.18,
                  }}
                />
              ))}
            {bursting &&
              [1, 2, 3, 4].map((k) => (
                <span
                  key={k}
                  className={styles.burst}
                  style={{
                    left: game.pos.x - (game.vel.x / slideSpeed) * k * 3 - 1,
                    top: game.pos.y - (game.vel.y / slideSpeed) * k * 3,
                    opacity: 0.8 - k * 0.16,
                  }}
                />
              ))}
            {/* Online: the other players', see-through, with their names. */}
            {game.together && online && (
              <OtherSprites others={game.together.others} players={online.play.players} box={box} />
            )}
            {/* The party's sprite, in the active hiker's color. */}
            {!watching && (
              <img
                className={`${ui.sprite} ${styles.person}`}
                data-safe={safe || undefined}
                src={tints[color] ?? art('person.png')}
                alt=""
                draggable={false}
                style={{ left: game.pos.x - 5, top: game.pos.y - 6 }}
              />
            )}
            {sweat < 1 && (
              <span
                className={styles.sweat}
                data-sweat
                style={{
                  left: game.pos.x + 4,
                  top: game.pos.y - 9 + (reduced ? 0 : sweat * 3),
                  opacity: 1 - sweat * sweat,
                }}
              />
            )}
            {slowed(game) && !watching && (
              <span
                className={styles.slowRing}
                style={{ left: game.pos.x - 8, top: game.pos.y - 8 }}
              />
            )}
            {recentHit && (
              <span
                className={styles.hitRing}
                data-soft={reduced || undefined}
                style={{ left: game.pos.x - 9, top: game.pos.y - 9 }}
              />
            )}
            <PartsLayer parts={game.parts} layer="over" ctx={ctx} />
            {dark > 0 && !watching && (
              <>
                {/* Dark but for a light around the sprite; the warnings still show. */}
                <span
                  className={styles.dark}
                  style={{
                    opacity: dark,
                    background: `radial-gradient(circle at ${game.pos.x}px ${game.pos.y}px, transparent ${light * 0.6}px, rgba(8, 12, 7, 0.97) ${light}px)`,
                  }}
                />
                <svg className={styles.svg} viewBox="0 0 320 240" aria-hidden="true">
                  <PartsLayer parts={game.parts} layer="svg" ctx={ctx} warningsOnly />
                </svg>
                <PartsLayer parts={game.parts} layer="under" ctx={ctx} warningsOnly />
              </>
            )}
          </div>
        </div>
        <PartsLayer parts={game.parts} layer="outside" ctx={ctx} />
        {/* The wind chip, just outside the box's top edge, under the attacker (53, section 9.2). */}
        {game.wind && (
          <WindChip
            wind={game.wind}
            time={game.time}
            x={box.cx}
            bottom={boxTop}
            reduced={reduced}
          />
        )}
        {recentHit && (
          <span
            className={styles.hitText}
            style={{ left: game.pos.x + 10, top: game.pos.y - 10 }}
            role="status"
          >
            {byId(recentHit.hikerId).name.toUpperCase()} −{recentHit.damage}
            {recentHit.burn ? ' · BURNED' : ''}
          </span>
        )}
        {slowed(game) && !watching && !recentHit && (
          <span
            className={`${ui.text} ${styles.slowText}`}
            style={{ left: game.pos.x + 10, top: game.pos.y - 8 }}
          >
            SLOWED
          </span>
        )}
        {showHitboxes && <Hitboxes shapes={hitShapes(game)} sprite={game.pos} />}

        {/* The line of hikers. */}
        {switches(game) && !game.over && (
          <span className={`${ui.text} ${styles.next}`}>
            NEXT SWITCH IN {Math.ceil(game.switchIn)}S
          </span>
        )}
        <div className={`${ui.box} ${styles.line}`}>
          {/* The hiker playing now leads (50, section 2); in pass and play the
              other player's hikers wait after, dimmed (72, section 7.3). */}
          {[
            ...stripOrder(
              hikers.filter((h) => inPart(game.coop, h.id)),
              game.active,
            ),
            ...hikers.filter((h) => !inPart(game.coop, h.id)),
          ].map((h) => {
            const lives = game.lives[h.id] ?? 0;
            return (
              <span
                key={h.id}
                className={styles.slot}
                data-active={(h.id === game.active && !game.over) || undefined}
                data-out={lives === 0 || undefined}
                data-waiting={!inPart(game.coop, h.id) || undefined}
              >
                <img
                  className={ui.sprite}
                  src={
                    (lives === 0 ? tints[outKey(h.color)] : undefined) ??
                    tints[h.color] ??
                    art('person.png')
                  }
                  alt=""
                  draggable={false}
                />
                <span className={styles.slotName}>{h.name.toUpperCase()}</span>
                <span className={styles.hearts}>
                  {Array.from({ length: game.startLives[h.id] ?? game.maxLives }, (_, i) => (
                    <span key={i} data-lit={i < lives || undefined}>
                      <PixelHeart flat />
                    </span>
                  ))}
                </span>
                {lives === 0 && <span className={styles.slash} />}
              </span>
            );
          })}
        </div>

        {/* Every "!" and warning arrow, above everything, so nothing hides them. */}
        <PartsLayer parts={game.parts} layer="warn" ctx={ctx} />

        {joy && (
          <span className={styles.joystick} style={{ left: joy.base.x - 14, top: joy.base.y - 14 }}>
            <span
              className={styles.knob}
              style={{
                left: joy.knob.x - joy.base.x + 14 - 5,
                top: joy.knob.y - joy.base.y + 14 - 5,
              }}
            />
          </span>
        )}
      </div>
    </PixelScreen>
  );
}

/** The other players' sprites (88, section 2): see-through, in their color, with their name over them. */
function OtherSprites({
  others,
  players,
  box,
}: {
  others: readonly OtherSprite[];
  players: readonly OnlinePlayer[];
  /** Where the box is, so a name by its edge stays inside. */
  box: Box;
}) {
  const tints = useTinted(players.map((p) => p.color));
  return (
    <>
      {others.map((o) => {
        const player = players.find((p) => p.seat === o.seat);
        if (o.out || !player) return null;
        // Half the name's width, near enough: 2.9 units a letter.
        const half = player.name.length * 1.45 + 2;
        const least = box.cx - box.w / 2 + half - o.pos.x;
        const most = box.cx + box.w / 2 - half - o.pos.x;
        const under = o.pos.y - (box.cy - box.h / 2) < 14;
        return (
          <span
            key={o.seat}
            className={styles.other}
            style={{ left: o.pos.x, top: o.pos.y, opacity: BALANCE.online.minigames.otherOpacity }}
            data-other={o.seat}
          >
            <img
              className={`${ui.sprite} ${styles.otherPerson}`}
              data-safe={o.safe}
              src={tints[player.color] ?? art('person.png')}
              alt=""
              draggable={false}
            />
            <span
              className={styles.otherName}
              data-under={under || undefined}
              style={{
                left: Math.min(Math.max(0, least), most),
                background: player.color,
                color: player.light ? '#1d2220' : '#ffffff',
              }}
            >
              {player.name}
            </span>
          </span>
        );
      })}
    </>
  );
}

const EAGLES: readonly Attacker[] = ['eagle', 'toupeeEagle', 'freeagle'];
const ANT_SWARMS = new Set(['march', 'mill', 'antHill', 'walker', 'parade', 'crumbRush']);
const SHOTS = new Set(['shot', 'bullet', 'quickDraw', 'bulletRing']);

/** The sound an attack opens with (33-sound-list.md, "Minigame signatures"). */
function roundSound(attacker: Attacker, attack: AttackId): string | null {
  if (EAGLES.includes(attacker)) return 'dodge.eagle';
  if (attacker === 'snowLeopard') return 'dodge.snowLeopard';
  if (attacker === 'snowgirl') return 'dodge.snowgirl';
  if (attacker === 'monster') return 'dodge.monster';
  if (attack === 'volley') return 'dodge.swordPoke';
  if (attacker === 'swordBear') return 'dodge.swordSwing';
  if (attack === 'combOver') return 'dodge.arrow';
  if (attacker === 'gunBear' && attack !== 'traps' && attack !== 'ricochet') return 'dodge.aim';
  return null;
}

/**
 * Dodge's sounds: a bear with a sword or a gun roars as it arrives; each
 * attack opens with its animal's sound; shots, traps, ricochets and fire ants
 * go off as they hit; bees and ants buzz and skitter while they're out; and
 * the party icon's bump when it's hit.
 */
function useDodgeSounds(game: DodgeState, running: boolean, hikers: readonly MinigameHiker[]) {
  // The more-sounds pass (36-phase-12b.md, section 11): its warnings keep apart.
  const lastWarn = useRef(-Infinity);
  useFrameSounds(game, (a, b) => {
    const out: FrameSound[] = [];
    const more = dodgeFrameSounds(a, b, lastWarn.current);
    lastWarn.current = more.warnedAt;
    out.push(...more.sounds);
    const crossed = (t: number) => a.time < t && b.time >= t;
    if (a.time === 0 && b.time > 0 && (b.animal === 'swordBear' || b.animal === 'gunBear')) {
      out.push('dodge.bearRoar');
    }
    for (const st of b.starts.slice(a.starts.length)) {
      const attacker = b.rounds.find((r) => r.attack === st.attack)?.attacker ?? b.animal;
      const id = attacker === 'stampede' ? null : roundSound(attacker, st.attack);
      if (id) out.push(id);
    }
    for (const p of b.parts) {
      if (p.child || !crossed(p.activeAt)) continue;
      if (SHOTS.has(p.kind)) out.push('dodge.shot');
      else if (p.kind === 'trap') out.push('dodge.trap');
      else if (p.kind === 'ricochet') out.push('dodge.ricochet');
      else if (p.kind === 'fireAnts') out.push('dodge.antPop');
    }
    if (b.lastHit && b.lastHit !== a.lastHit) {
      out.push('dodge.hurt');
      // A fire wall sizzles too (56, section 10.3); the hit sound alone until it's made.
      if (b.lastHit.burn) out.push('dodge.burn');
      // And the hiker's "oof" (36-phase-12b.md, section 10).
      mgVoice(hikers.find((h) => h.id === b.lastHit?.hikerId)?.voice, 'oof');
    }
    return out;
  });
  useMgLoop('dodge.herd', running && game.parts.some((p) => p.kind === 'herd'));
  useMgLoop('dodge.bees', running && game.parts.some((p) => p.kind === 'bee'));
  useMgLoop('dodge.ants', running && game.parts.some((p) => ANT_SWARMS.has(p.kind)));
}
