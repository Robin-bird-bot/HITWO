/**
 * Incoming Bike! on the GPS (docs/design/30-quick-minigames.md, section 1),
 * in scene units (320 × 240), with the Dec 6 look
 * (50-gallery-mode-fixes-and-new-looks.md, section 10; mock-up
 * `docs/mockups/dec6/incoming-bike/dodging.png`): a forest trail toward a
 * far point, pines coming nearer and growing as they near, bikers riding
 * down it at the hiker (seen from behind, in their color), each with its key
 * (or, on a phone, a shape) in a bubble above it and a ring closing in, dust
 * off their wheels, and pixel hearts. The art is in `../incomingBike/`.
 */
import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { BALANCE } from '../../../config/balance';
import { incomingBikeBot } from '../../../minigames/incomingBike/bot';
import {
  bikeAt,
  newIncomingBike,
  onTrail,
  press,
  result,
  ringLeft,
  tick,
  type Bike,
  type BikeInput,
  type BikeState,
} from '../../../minigames/incomingBike/logic';
import { matchShape, type Point, type ShapeId } from '../../../minigames/incomingBike/shapes';
import { g, RED } from '../../../minigames/greens';
import { perHikerCounts, prepNumber } from '../../../minigames/prepare';
import { current, playing, turnWord } from '../../../minigames/quick/turns';
import { TIER_LABELS } from '../../../minigames/types';
import { useReducedMotion } from '../../app/useReducedMotion';
import { Bar } from '../Bar';
import { useDemoBot, useDemoMode } from '../demo';
import {
  bikePlace,
  bubbleAt,
  HIKER_SPOT,
  PINE_ROWS_PER_SEC,
  TRAIL_LAYER,
} from '../incomingBike/art';
import { BackHiker, Biker, Hearts, KeyBubble, Pines } from '../incomingBike/BikeSprites';
import { PixelScreen } from '../PixelScreen';
import { pickOf, tierOf, type PuzzleRunProps } from '../puzzleProps';
import { toScene } from '../sceneCoords';
import { useFrameSounds, type FrameSound } from '../sound';
import ui from '../gpsUi.module.css';
import hud from '../hud.module.css';
import styles from './IncomingBike.module.css';
import q from './Quick.module.css';
import { Squares, TurnBar } from './TurnBar';
import { useFixedLoop, useKeys, useReportOnce } from './useQuick';

const IB = BALANCE.minigames.incomingBike;

/** Keys or swipes: the setting, or (Auto) swipes on a touch screen. */
function inputFor(setting: string): BikeInput {
  if (setting === 'keys' || setting === 'swipe') return setting;
  const touch =
    typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches === true;
  return touch ? 'swipe' : 'keys';
}

export function IncomingBike({ settings, hikers, seed, onDone, still = false }: PuzzleRunProps) {
  const tier = tierOf(settings);
  const [input] = useState(() => inputFor(pickOf(settings, 'input')));
  const [game, setGame] = useState(() =>
    newIncomingBike(
      {
        tier,
        input,
        hearts: typeof settings.hearts === 'number' ? settings.hearts : 'auto',
        food: prepNumber(settings, 'prep.slower'),
        extraHearts: perHikerCounts(settings, 'prep.lives'),
        bell: prepNumber(settings, 'prep.bell'),
        warnSec: prepNumber(settings, 'prep.warn'),
      },
      hikers.map((h) => h.id),
      seed,
    ),
  );
  const sceneRef = useRef<HTMLDivElement>(null);
  const byId = (id: string) => hikers.find((h) => h.id === id)!;
  const running = !still && !game.over;
  const demo = useDemoMode();
  useFixedLoop(running, setGame, tick);
  useReportOnce(game, still, onDone, result);

  // A bike rings up the trail and flies past; the hiker hops aside or gets clipped.
  useFrameSounds(game, (a, b) => {
    const out: FrameSound[] = [];
    if (b.spawned > a.spawned) out.push('bike.bell');
    const passed = (s: BikeState) => s.bikes.filter((k) => k.outcome === 'dodged').length;
    if (b.bikes.length < a.bikes.length || passed(b) > passed(a)) out.push('bike.whoosh');
    if (b.lastHop && b.lastHop !== a.lastHop) out.push('bike.hop');
    if (b.lastHit && b.lastHit !== a.lastHit) out.push('bike.clip');
    return out;
  });
  const who = current(game.turns);
  const onTurn = playing(game.turns);
  const color = who ? byId(who).color : g(9);

  const send = (sign: string) => {
    const out = press(game, sign);
    if (out === game) return;
    setGame(out);
  };
  useKeys(running && !demo && input === 'keys', (key) => {
    if (!game.signs.includes(key)) return false;
    send(key);
    return true;
  });
  useDemoBot(demo && running, game, incomingBikeBot, (sign) => send(sign));

  // Drawing a shape (swipes): the stroke in the hiker's color while it's drawn.
  const [stroke, setStroke] = useState<Point[] | null>(null);
  const draw = useRef<Point[] | null>(null);
  const onDown = (e: ReactPointerEvent) => {
    if (!running || demo || input !== 'swipe') return;
    e.preventDefault();
    (e.target as Element).setPointerCapture?.(e.pointerId);
    draw.current = [toScene(sceneRef.current, e.clientX, e.clientY)];
    setStroke(draw.current);
  };
  const onMove = (e: ReactPointerEvent) => {
    if (!draw.current) return;
    draw.current = [...draw.current, toScene(sceneRef.current, e.clientX, e.clientY)];
    setStroke(draw.current);
  };
  const onUp = () => {
    const pts = draw.current;
    draw.current = null;
    setStroke(null);
    if (!pts) return;
    const shape = matchShape(pts, game.signs as ShapeId[]);
    if (shape) send(shape);
  };

  // The hiker: a hop aside after a dodge, a wobble after a hit.
  const reduced = useReducedMotion();
  const t = game.turnTime;
  const hop = game.lastHop && t - game.lastHop.at < 0.45 ? (t - game.lastHop.at) / 0.45 : null;
  const hopDir = game.lastHop
    ? game.lastHop.lane === 0
      ? game.dodged % 2
        ? 1
        : -1
      : -game.lastHop.lane
    : 1;
  const hit = game.lastHit && t - game.lastHit.at < IB.stumbleSec + 0.2;
  const hikerX = Math.round(
    HIKER_SPOT.x +
      (hop !== null ? hopDir * 24 * Math.sin(Math.PI * hop) : 0) +
      (hit && !reduced ? Math.sin(t * 60) * 2 : 0),
  );
  const hikerY = Math.round(HIKER_SPOT.y - (hop !== null ? 6 * Math.sin(Math.PI * hop) : 0));
  /** Words over the hiker's head. */
  const wordX = hikerX + 7;

  // The pines come nearer and the dust flickers; still with Reduced Motion.
  const moving = !still && !reduced;
  const pineShift = moving ? game.time * PINE_ROWS_PER_SEC : 0;
  const dust = moving ? 1 + (Math.floor(game.time * 10) % 3) : 0;

  const heartsAll = who ? game.hearts + (game.extraHearts[who] ?? 0) : game.hearts;
  const past = game.spawned - onTrail(game).length;
  const dodgedBy = (id: string) =>
    id === who && !game.over ? game.dodged : (game.record[id] ?? 0);
  const word = (id: string) => {
    const w = turnWord(game.turns, id);
    return w === 'NOW' ? 'DODGING' : w;
  };

  // The bikes, far to near; those nearer than the hiker (riding past) go over them.
  const bikes = (onTurn ? game.bikes : [])
    .map((b) => ({ b, place: bikePlace(bikeAt(game, b), b.lane) }))
    .sort((a, c) => a.place.bottom - c.place.bottom);
  const hikerBottom = HIKER_SPOT.y + 31;
  const drawBike = ({ b, place }: (typeof bikes)[number]) => (
    <Biker key={b.id} place={place} dust={dust} />
  );
  const said = (b: Bike) => t - (b.endAt ?? 0) < 0.6;

  return (
    <PixelScreen ref={sceneRef} measure={!still}>
      <div
        className={q.play}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onContextMenu={(e) => e.preventDefault()}
      >
        <svg className={styles.scene} viewBox="0 0 320 240" aria-hidden="true">
          <image
            href={TRAIL_LAYER}
            width={320}
            height={240}
            style={{ imageRendering: 'pixelated' }}
          />
          <Pines shift={pineShift} />
          {bikes.filter((k) => k.place.bottom <= hikerBottom).map(drawBike)}
          {who && !game.over && (
            <g>
              {hop !== null && hop < 0.5 && (
                <g shapeRendering="crispEdges">
                  {[0, 6, 12].map((dx, k) => (
                    <rect
                      key={dx}
                      x={HIKER_SPOT.x + dx}
                      y={186 + (k % 2)}
                      width={3}
                      height={2}
                      fill={g(9)}
                    />
                  ))}
                </g>
              )}
              <BackHiker color={color} x={hikerX} y={hikerY} shadowX={hikerX} />
            </g>
          )}
          {bikes.filter((k) => k.place.bottom > hikerBottom).map(drawBike)}
          {bikes
            .filter(({ b }) => !b.outcome)
            .map(({ b, place }) => {
              const at = bubbleAt(place, b.lane);
              return (
                <KeyBubble
                  key={b.id}
                  cx={at.cx}
                  cy={at.cy}
                  signs={b.signs}
                  done={b.done}
                  crossed={b.crossed}
                  left={ringLeft(game, b)}
                  waiting={t < b.ringAt}
                  color={color}
                />
              );
            })}
        </svg>

        {bikes
          .filter(({ b }) => (b.how === 'duck' || b.how === 'bell') && said(b))
          .map(({ b }) => (
            <span key={b.id} className={q.word} style={{ left: wordX, top: 148 }}>
              {b.how === 'duck' ? 'DUCK!' : 'DING! A FREE ONE'}
            </span>
          ))}
        {hit && onTurn && (
          <span className={q.word} style={{ left: wordX, top: 150, color: RED }}>
            −1 HEART
          </span>
        )}

        {stroke && stroke.length > 1 && (
          <svg className={styles.stroke} viewBox="0 0 320 240" aria-hidden="true">
            <polyline points={stroke.map((p) => `${p.x},${p.y}`).join(' ')} stroke={color} />
          </svg>
        )}

        {!onTurn && !game.over && who && (
          <span className={`${ui.box} ${q.handoff}`}>
            {byId(who).name.toUpperCase()}, YOUR TURN
          </span>
        )}
        <p className={`${ui.muted} ${q.hint}`}>
          {input === 'swipe'
            ? 'DRAW THE SHAPE ON A BIKE BEFORE ITS RING CLOSES, AND YOU HOP ASIDE. WRONG OR LATE: −1 HEART.'
            : 'PRESS THE KEY ON A BIKE BEFORE ITS RING CLOSES, AND YOU HOP ASIDE. WRONG OR LATE: −1 HEART.'}
        </p>

        {/* The hearts of the hiker up now, top right. */}
        {who && !game.over && (
          <svg
            className={styles.hearts}
            viewBox="0 0 320 240"
            role="img"
            aria-label={`${game.heartsLeft} hearts left`}
          >
            <Hearts total={heartsAll} left={game.heartsLeft} />
          </svg>
        )}

        <div className={`${ui.box} ${hud.name}`}>INCOMING BIKE!</div>
        <div className={`${ui.box} ${hud.meter}`}>
          <span>BIKES</span>
          <Bar value={game.over ? 1 : past / game.bikesPer} />
        </div>
        <div className={`${ui.box} ${hud.tier}`}>TIER {TIER_LABELS[tier]}</div>

        <TurnBar
          hikers={hikers}
          word={word}
          active={game.over ? undefined : who}
          // Its squares clip with 4 hikers: 3 shown (50, section 2).
          max={BALANCE.minigameStrip.max}
          extra={(id) => (
            <Squares
              total={game.bikesPer}
              lit={dodgedBy(id)}
              label={`${dodgedBy(id)} of ${game.bikesPer} dodged`}
              color={byId(id).color}
            />
          )}
        />
      </div>
    </PixelScreen>
  );
}
