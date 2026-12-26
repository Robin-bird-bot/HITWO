/**
 * Bear Breakfast (98-new-games.md, section 7; mock-up 98-bear-breakfast.png),
 * from Overcooked. Everyone sees the whole kitchen.
 *
 * - **Walk** with WASD or the arrows, or a phone's stick.
 * - **Pick up and put down** what they face with E, or GRAB.
 * - **Chop or wash** by holding Space, or USE.
 */
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { breakfastBot } from '../../../../minigames/coopGames/bearBreakfast/bot';
import { DISHES } from '../../../../minigames/coopGames/bearBreakfast/food';
import {
  BREAKFAST_RULES,
  isGrumpy,
  kitchenOf,
  newBreakfast,
  panLook,
  passed,
  working,
  type BreakfastAct,
  type BreakfastState,
} from '../../../../minigames/coopGames/bearBreakfast/logic';
import {
  COUNTER_Y,
  type Kitchen,
  type StationKind,
} from '../../../../minigames/coopGames/bearBreakfast/kitchen';
import { doing, nextFor } from '../../../../minigames/coopGames/bearBreakfast/words';
import { useReducedMotion } from '../../../app/useReducedMotion';
import ui from '../../gpsUi.module.css';
import { usePhoneInput } from '../../phone/usePhoneInput';
import { tierOf, type PuzzleRunProps } from '../../puzzleProps';
import { useKeys } from '../../quick/useQuick';
import { useClockTicks, useFrameSounds, type FrameSound } from '../../sound';
import { useMinigameColors } from '../../useMinigameColor';
import { CoopShell } from '../CoopShell';
import { useCoopGame } from '../useCoopGame';
import { stickFor, useWalk } from '../useWalk';
import { kitchenLayer, TILE } from './kitchenArt';
import { bubbleOf, drawKitchen, panAt, VIEW } from './kitchenScene';
import { KITCHEN_PHONE } from './phoneKitchen';
import styles from './BearBreakfast.module.css';

/** What just happened in the kitchen. */
function heard(a: BreakfastState, b: BreakfastState, me: number): FrameSound[] {
  const out: FrameSound[] = [];
  const k = kitchenOf(b);
  b.tables.forEach((t, i) => {
    const was = a.tables[i]!;
    if (t.bear && !was.bear) out.push('bike.bell');
    if (t.bear && was.bear && isGrumpy(t.bear) && !isGrumpy(was.bear)) out.push('mg.bearUp');
    if (t.gone !== was.gone && t.gone) {
      if (t.gone.fed) out.push('berryPatch.nom', 'mg.point');
      else out.push('bear.roar');
    }
  });
  k.stations.forEach((at, i) => {
    if (at.kind === 'pan') {
      const [was, now] = [panLook(a, i), panLook(b, i)];
      if (was === now) return;
      if (now === 'cooking') out.push('dodge.burn');
      else if (now === 'cooked' && was) out.push('mg.ready');
      else if (now === 'smoking') out.push('dodge.warn');
      else if (now === 'burnt') out.push('dodge.burn', 'mg.wrong');
      return;
    }
    const [was, now] = [a.work[i]!, b.work[i]!];
    if (now === was) return;
    const wash = at.kind === 'wash';
    // A chop every half second, and a splash every second.
    const every = wash ? 1 : 0.5;
    if (now === 0) {
      if (was > every) out.push(wash ? 'pots.shard' : 'blocks.clear');
    } else if (was === 0 || Math.floor(now / every) > Math.floor(was / every))
      out.push(wash ? 'crossing.splash' : 'blocks.land');
  });
  const [had, has] = [a.cooks[me]!.has, b.cooks[me]!.has];
  if (had !== has) {
    const plate = (has ?? had)?.k === 'plate';
    out.push(plate ? 'pots.shard' : has ? 'mg.pop' : 'mg.place');
  }
  if (b.cant !== a.cant && b.cant?.place === me) out.push('mg.miss');
  if (b.serve !== a.serve) out.push('shuffle.slide');
  return out;
}

/** The kitchen's signs, each by its station. */
interface Sign {
  kind: StationKind;
  text: string;
  x: number;
  y: number;
}
function signsFor(k: Kitchen): Sign[] {
  const mid = (kind: StationKind) => {
    const tiles = k.stations.filter((s) => s.kind === kind).flatMap((s) => s.tiles);
    const xs = tiles.map((t) => t.x);
    return {
      x: ((Math.min(...xs) + Math.max(...xs) + 1) / 2) * TILE,
      bottom: (Math.max(...tiles.map((t) => t.y)) + 1) * TILE,
      top: Math.min(...tiles.map((t) => t.y)) * TILE,
    };
  };
  const pans = k.stations.filter((s) => s.kind === 'pan');
  return [
    { kind: 'crate', text: 'PANTRY', x: mid('crate').x, y: mid('crate').bottom + 9 },
    { kind: 'stump', text: 'CHOP', x: mid('stump').x, y: mid('stump').bottom + 9 },
    { kind: 'wash', text: 'WASH', x: mid('wash').x, y: mid('wash').top - 24 },
    ...pans.map((s) => ({
      kind: s.kind,
      text: 'COOK',
      x: (s.tiles[0]!.x + 1) * TILE,
      y: (s.tiles[0]!.y + 2) * TILE + 7,
    })),
    { kind: 'table', text: 'PLATE UP', x: mid('table').x, y: mid('table').bottom + 7 },
    { kind: 'rack', text: 'CLEAN PLATES', x: mid('rack').x, y: mid('rack').bottom + 7 },
    { kind: 'bucket', text: 'SCRAPS', x: mid('bucket').x, y: mid('bucket').bottom + 7 },
  ];
}

/** Words that never go off the sides. */
const spot = (x: number, y: number, text: string): CSSProperties => {
  const half = text.length * 1.7 + 4;
  return { left: Math.max(half, Math.min(VIEW.w - half, x)), top: y };
};

export function BearBreakfast({ settings, hikers, seed, onDone, still = false }: PuzzleRunProps) {
  const tier = tierOf(settings);
  const {
    game,
    places,
    me,
    live,
    act,
    onBot,
    demo: onBots,
  } = useCoopGame({
    hikers,
    settings,
    seed,
    still,
    onDone,
    make: (players, s) => newBreakfast(tier, players, s, settings),
    rules: BREAKFAST_RULES,
    bot: breakfastBot,
    passed,
  });
  const mine = places[me]!;
  const cook = game.cooks[me]!;
  const k = kitchenOf(game);
  const playing = live && !game.end;
  const calm = useReducedMotion();
  const phone = usePhoneInput(KITCHEN_PHONE, { active: mine.hiker });
  const colors = useMinigameColors(places.map((p) => p.hiker));
  const colorOf = (place: number) => colors[places[place]!.hiker.id]!;

  useWalk({
    playing,
    walker: cook,
    time: game.time,
    stick: phone.on,
    go: (ways) => act({ k: 'go', ways }),
    onKey: (key) => {
      if (key !== ' ' && key !== 'e') return false;
      act(key === 'e' ? { k: 'grab' } : { k: 'use', on: true });
      return true;
    },
  });
  useKeys(
    playing,
    () => false,
    (key) => {
      if (key === ' ') act({ k: 'use', on: false });
    },
  );
  // Space let go while the window's not looking never comes up.
  const said = useRef(act);
  useEffect(() => {
    said.current = act;
  });
  useEffect(() => {
    if (!playing) return;
    const stop = () => said.current({ k: 'use', on: false });
    window.addEventListener('blur', stop);
    return () => window.removeEventListener('blur', stop);
  }, [playing]);

  const busy = working(game, me) >= 0;
  useEffect(() => {
    phone.show('use', { lit: busy });
  }, [phone, busy]);
  useEffect(() => {
    onBot((a: BreakfastAct) => {
      if (a.k === 'go') phone.mirror('walk', stickFor(a.ways));
    });
    return () => onBot(null);
  }, [onBot, phone]);

  useClockTicks(game.left, playing);
  useFrameSounds(game, (a, b) => (still ? [] : heard(a, b, me)));

  const floor = useRef<HTMLCanvasElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = floor.current?.getContext('2d');
    if (c) c.drawImage(kitchenLayer(k, tier).canvas, 0, 0);
  }, [k, tier]);
  useEffect(() => {
    const c = canvas.current?.getContext('2d');
    if (c) drawKitchen(c, { game, me, colorOf, calm });
  });

  // On a computer, a dish's name shows as the pointer's over its order.
  const [over, setOver] = useState<number | null>(null);
  const asked = over === null ? null : game.tables[over]?.bear;
  const serve = k.stations[game.serve]!.tiles[0]!;
  // The sign of where what they hold goes next is lit in their color.
  const next = playing || onBots ? nextFor(game, me) : null;
  const lost = !!game.end && !passed(game);
  return (
    <CoopShell
      still={still}
      name="BEAR BREAKFAST"
      tier={tier}
      hikers={hikers}
      hint={KITCHEN_PHONE.hint!}
      meter={{
        label: `SERVED ${game.served} OF ${game.goal}`,
        value: game.left / game.total,
        live: true,
      }}
      end={game.end ? (lost ? 'TIME’S UP' : 'BREAKFAST IS SERVED!') : null}
      endAt={100}
    >
      <canvas ref={floor} className={styles.kitchen} width={VIEW.w} height={VIEW.h} />
      {signsFor(k).map((s, i) => (
        <div
          key={i}
          className={styles.sign}
          data-next={s.kind === next || undefined}
          style={{ ...spot(s.x, s.y, s.text), '--c': colorOf(me) } as CSSProperties}
        >
          {s.text}
        </div>
      ))}
      <canvas ref={canvas} className={styles.scene} width={VIEW.w} height={VIEW.h} />
      <div
        key={game.serve}
        className={`${styles.sign} ${styles.serve}`}
        data-next={next === 'serve' || undefined}
        style={
          {
            ...spot(serve.x * TILE + 8, COUNTER_Y * TILE - 7, 'SERVE HERE'),
            '--c': colorOf(me),
          } as CSSProperties
        }
      >
        SERVE HERE
      </div>
      {game.tables.map((t, i) => {
        const b = bubbleOf(game, i);
        const seat = k.seats[i]!;
        const huff = !t.bear && t.gone && !t.gone.fed && game.time - t.gone.at < 1.6;
        return (
          <div key={i}>
            {t.bear && !phone.on && (
              <div
                className={styles.order}
                style={{ left: b.x, top: b.y - 5, width: b.w, height: 22 }}
                onPointerEnter={() => setOver(i)}
                onPointerLeave={() => setOver((was) => (was === i ? null : was))}
              />
            )}
            {t.bear && isGrumpy(t.bear) && !game.end && (
              <div
                className={`${styles.sign} ${styles.red}`}
                style={spot(b.x + 26, b.y + 21, 'GETTING GRUMPY')}
              >
                GETTING GRUMPY
              </div>
            )}
            {huff && (
              <div
                className={`${styles.sign} ${styles.red}`}
                style={spot(seat.x * TILE + 28, seat.y * TILE - 4, 'HUFF')}
              >
                HUFF
              </div>
            )}
          </div>
        );
      })}
      {k.stations.map((_, i) => {
        const look = panLook(game, i);
        if (k.stations[i]!.kind !== 'pan' || (look !== 'smoking' && look !== 'burnt')) return null;
        const at = panAt(game, i);
        const text = look === 'smoking' ? 'SMOKING' : 'BURNT';
        return (
          <div
            key={i}
            className={`${styles.sign} ${styles.red}`}
            style={spot(at.x, at.y - 22, text)}
          >
            {text}
          </div>
        );
      })}
      {asked && over !== null && (
        <div
          className={`${styles.sign} ${styles.dish}`}
          style={spot(
            bubbleOf(game, over).x + bubbleOf(game, over).w / 2,
            bubbleOf(game, over).y + 21,
            DISHES[asked.dish].name,
          )}
        >
          {DISHES[asked.dish].name}
        </div>
      )}
      <ul className={styles.crew} data-many={places.length > 3 || undefined}>
        {places.map((p, i) => (
          <li
            key={p.hiker.id}
            className={ui.box}
            data-you={i === me || undefined}
            style={{ '--c': colorOf(i) } as CSSProperties}
          >
            <i />
            {p.hiker.name}
            <span>{doing(game, i)}</span>
          </li>
        ))}
      </ul>
    </CoopShell>
  );
}
