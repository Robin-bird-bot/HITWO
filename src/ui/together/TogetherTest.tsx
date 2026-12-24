/**
 * The test: Dodge with nothing to dodge (61-play-together-test.md, section 8;
 * mock-up docs/mockups/dec11/together-test.png). Dodge's box at Tier I's
 * size on its normal floor, scaled to fit the window as `#debug-minigame`
 * shows a game, with no attacker, attacks, clock, hearts or weather.
 *
 * - **Your hiker:** Dodge's person sprite in your color, moved exactly like
 *   Dodge's (walk.ts): WASD or the arrows, or on a phone Dodge's MOVE stick.
 * - **The other hikers** (up to 3; 87, section 2): the same sprite in their
 *   colors, see-through, drawn where `smooth.ts` says from the places their
 *   computers send.
 * - **Sending:** your place [30] times a second while you move, [4] while
 *   you stand still.
 * - **`N`** shows the numbers in a corner, and hides them again.
 *
 * Esc (PlayTogether.tsx) or, on a phone, the strip's LEAVE: the host's ends
 * the test for everyone, a joiner's leaves the room.
 */
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { BALANCE } from '../../config/balance';
import { playerColor } from '../../content/playerColors';
import { SPRITE_HALF } from '../../minigames/dodge/geometry';
import { keysToVector, type Point } from '../../minigames/dodge/logic';
import { SCREEN_GREEN } from '../../minigames/greens';
import { averagePing } from '../../net/ping';
import {
  posDue,
  type NetNumbers,
  type Seat,
  type Session,
  type SessionState,
} from '../../net/session';
import { addPlace, emptySmooth, placeAt, type Place, type Smooth } from '../../net/smooth';
import { testBox } from '../../net/testBox';
import { useIsPhone } from '../app/device';
import { art } from '../minigames/dodge/parts/drawTypes';
import { useTinted } from '../minigames/dodge/tint';
import { frameSec, useGameSpeedRef } from '../minigames/gameClock';
import { PhoneGameLayer, usePhoneInput } from '../minigames/phone';
import { PixelScreen } from '../minigames/PixelScreen';
import { useMinigameColor } from '../minigames/useMinigameColor';
import { StageContext } from '../stage/StageContext';
import { STAGE_HEIGHT, STAGE_WIDTH, type StageFit } from '../stage/fitStage';
import { Bars } from './TogetherScreens';
import {
  linkLine,
  moveLine,
  numbersLines,
  playerName,
  TOGETHER_WORDS as W,
  youChip,
} from './togetherWords';
import { fitGame, isNumbersKey, PHONE_TEST } from './testLook';
import { startPlace, walk } from './walk';
import dodge from '../minigames/dodge/Dodge.module.css';
import ui from '../minigames/gpsUi.module.css';
import styles from './TogetherTest.module.css';

const T = BALANCE.together;

/** What the test needs from the session. */
export type TestLink = Pick<Session, 'sendPos' | 'onPos' | 'numbers'>;

/** Dodge's keys: WASD and the arrows. */
const KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ...'wasdWASD']);

/**
 * The game screen's fit. Its size stays the 1600 × 1000 stage's, what anything
 * placed inside it has always kept to (70-phone-hike.md, section 2: unchanged).
 */
const windowFit = (): StageFit => ({
  ...(typeof window === 'undefined'
    ? fitGame(0, 0)
    : fitGame(window.innerWidth, window.innerHeight)),
  width: STAGE_WIDTH,
  height: STAGE_HEIGHT,
});

/** On a computer: the game screen scaled to fit the window (the scale is the stage's, so the pixel scale follows it). */
function WindowFit({ children }: { children: ReactNode }) {
  const [fit, setFit] = useState(windowFit);
  useEffect(() => {
    const update = () => setFit(windowFit());
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);
  return (
    <div className={styles.window} style={{ background: SCREEN_GREEN }}>
      <div
        className={styles.game}
        style={{ transform: `translate(${fit.left}px, ${fit.top}px) scale(${fit.scale})` }}
      >
        <StageContext.Provider value={fit}>{children}</StageContext.Provider>
      </div>
    </div>
  );
}

const colored = (id: string | undefined) => {
  const c = playerColor(id);
  return { color: c.shade, colorId: c.id };
};

export interface TogetherTestProps {
  state: SessionState;
  link: TestLink;
  /** Playing (false: frozen under Lost the connection). */
  live: boolean;
  /** The `N` box is open to begin with (`numbers=1`). */
  numbersOpen?: boolean;
  /** The phone's LEAVE (Esc on a computer is PlayTogether's). */
  onLeave(): void;
}

/** Each other player's places, by seat. */
type Smooths = Map<number, Smooth>;

/** Where each other player's hiker is now. */
const placesNow = (all: Smooths, now: number): Map<number, Place> =>
  new Map(
    [...all].flatMap(([seat, s]) =>
      [[seat, placeAt(s, now)]].filter((x): x is [number, Place] => !!x[1]),
    ),
  );

export function TogetherTest(props: TogetherTestProps) {
  const phone = useIsPhone();
  const [box] = useState(testBox);
  // Kept here, so a phone's frozen test (out of the phone layer, under Lost) keeps its places.
  const pos = useRef<Point>(startPlace(props.state.mySeat, box));
  const smooth = useRef<Smooths>(new Map());
  const [numbers, setNumbers] = useState(props.numbersOpen ?? false);
  const onNumbers = useCallback(() => setNumbers((n) => !n), []);
  const scene = (
    <TestScene
      {...props}
      box={box}
      pos={pos}
      smooth={smooth}
      numbers={numbers}
      onNumbers={onNumbers}
    />
  );
  // On a phone the test plays on the phone layer; frozen, it sits under Lost the connection.
  if (phone && props.live) return <PhoneGameLayer>{scene}</PhoneGameLayer>;
  return <WindowFit>{scene}</WindowFit>;
}

/** A player's hiker in their color, with their name over it. */
function Walker({
  at,
  card,
  opacity,
  tag,
}: {
  at: Point;
  card: Seat['card'];
  opacity: number;
  tag: string;
}) {
  const color = useMinigameColor(colored(card.colorId));
  const tints = useTinted([color]);
  return (
    <>
      <img
        className={`${ui.sprite} ${dodge.person}`}
        src={tints[color] ?? art('person.png')}
        alt=""
        draggable={false}
        style={{ left: at.x - SPRITE_HALF.w, top: at.y - SPRITE_HALF.h, opacity }}
      />
      <span
        className={styles.tag}
        style={{
          left: at.x,
          top: at.y - SPRITE_HALF.h - 1,
          background: color,
          color: playerColor(card.colorId).light ? '#1d2220' : '#ffffff',
          opacity,
        }}
      >
        {tag}
      </span>
    </>
  );
}

function TestScene({
  state,
  link,
  live,
  onLeave,
  box,
  pos,
  smooth,
  numbers,
  onNumbers,
}: TogetherTestProps & {
  box: ReturnType<typeof testBox>;
  pos: { current: Point };
  smooth: { current: Smooths };
  numbers: boolean;
  onNumbers(): void;
}) {
  const me = state.me;
  const phone = usePhoneInput(PHONE_TEST, { active: colored(me.colorId) });
  const onPhone = useIsPhone();
  const phoneRef = useRef(phone);
  useEffect(() => {
    phoneRef.current = phone;
  });
  const leaveRef = useRef(onLeave);
  useEffect(() => {
    leaveRef.current = onLeave;
  });
  const speed = useGameSpeedRef();
  const keys = useRef(new Set<string>());
  const [view, setView] = useState<{ me: Point; others: Map<number, Place> }>(() => ({
    me: pos.current,
    others: placesNow(smooth.current, Date.now()),
  }));

  // The others' places, as they arrive. Someone leaving moves the others up a seat: start over.
  const players = state.seats.length;
  useEffect(() => {
    if (live) smooth.current.clear();
    return link.onPos((msg, at, seat) => {
      smooth.current.set(seat, addPlace(smooth.current.get(seat) ?? emptySmooth(), msg, at));
    });
  }, [link, smooth, live, players]);

  // The keyboard: Dodge's keys held down, and `N` for the numbers.
  useEffect(() => {
    if (!live) return;
    const down = (e: KeyboardEvent) => {
      if (isNumbersKey(e)) onNumbers();
      if (!KEYS.has(e.key)) return;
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
  }, [live, onNumbers]);

  // The frame loop: move, send, and place the other hiker.
  useEffect(() => {
    if (!live) return;
    let last = performance.now();
    let lastSent = -Infinity;
    let wasMoving = false;
    let leaving = false;
    let frame = requestAnimationFrame(function loop(now) {
      const dt = Math.min(0.25, frameSec(now - last, speed.current));
      last = now;
      const ph = phoneRef.current;
      if (ph.on && ph.held('leave') && !leaving) {
        leaving = true;
        leaveRef.current();
      }
      const input =
        ph.on && ph.stick('move').push > 0 ? ph.stick('move') : keysToVector(keys.current);
      const from = pos.current;
      const to = walk(from, input, dt, box);
      const moving = to.x !== from.x || to.y !== from.y;
      pos.current = to;
      // A stop is sent at once, so the other sees it stand still.
      if (posDue(lastSent, now, moving) || (wasMoving && !moving)) {
        link.sendPos(to.x, to.y, moving);
        lastSent = now;
      }
      wasMoving = moving;
      setView({ me: to, others: placesNow(smooth.current, Date.now()) });
      frame = requestAnimationFrame(loop);
    });
    return () => cancelAnimationFrame(frame);
  }, [live, link, box, pos, smooth, speed]);

  // `N`: the numbers, read again a few times a second.
  const [nums, setNums] = useState<NetNumbers | null>(null);
  useEffect(() => {
    if (!numbers) return;
    const read = () => setNums(link.numbers());
    read();
    const id = setInterval(read, 1000 / T.numbersPerSec);
    return () => clearInterval(id);
  }, [numbers, link]);

  const ping = averagePing(state.pings);

  return (
    <PixelScreen measure>
      <div className={styles.play} data-together-test="">
        <div className={`${ui.box} ${styles.chip} ${styles.title}`}>{W.test.chip}</div>
        <div className={`${ui.box} ${styles.chip} ${styles.link}`}>
          <Bars ms={ping} className={styles.bars} />
          <span>{linkLine(state.kind, ping)}</span>
        </div>
        <div className={`${ui.box} ${styles.chip} ${styles.you}`}>{youChip(state.mySeat + 1)}</div>

        <div
          className={dodge.box}
          style={{ left: box.cx - box.w / 2, top: box.cy - box.h / 2, width: box.w, height: box.h }}
        />
        {state.seats.map((seat, i) => {
          const at = view.others.get(i);
          if (!at || i === state.mySeat) return null;
          return (
            <Walker
              key={i}
              at={at}
              card={seat.card}
              opacity={T.otherOpacity}
              tag={playerName(seat.card, i + 1)}
            />
          );
        })}
        <Walker at={view.me} card={me} opacity={1} tag={W.test.you} />

        {numbers && nums && (
          <div className={`${ui.box} ${styles.numbers}`} data-numbers="">
            {numbersLines(nums).map((line) => (
              <span key={line}>{line}</span>
            ))}
          </div>
        )}
        {/* The phone's own words (no Esc there); LEAVE is in the right strip. */}
        <span className={`${ui.text} ${styles.foot}`}>{moveLine(onPhone)}</span>
      </div>
    </PixelScreen>
  );
}
