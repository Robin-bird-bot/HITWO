/**
 * TLC Needed (docs/design/98-new-games.md, section 6; mock-ups
 * 98-tlc-needed.png and 98-tlc-one-device.png): the TrailMate with its back
 * off, or the Repair Manual. On one device a button switches between them,
 * and that takes a while.
 */
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { TLC_NEEDED } from '../../../minigames/catalog';
import { playedAlone } from '../../../minigames/coopGames/frame';
import { tlcBot } from '../../../minigames/tlcNeeded/bot';
import {
  baysOf,
  fixedCount,
  newTlc,
  pageNumber,
  passed,
  roleOf,
  tabsOf,
  TLC_RULES,
  viewOf,
  type TlcAct,
  type TlcState,
} from '../../../minigames/tlcNeeded/logic';
import type { PageId } from '../../../minigames/tlcNeeded/manual';
import type { Part } from '../../../minigames/tlcNeeded/parts';
import { useReducedMotion } from '../../app/useReducedMotion';
import { CoopShell } from '../coopGames/CoopShell';
import { useCoopGame } from '../coopGames/useCoopGame';
import ui from '../gpsUi.module.css';
import { usePhoneInput } from '../phone/usePhoneInput';
import { tierOf, type PuzzleRunProps } from '../puzzleProps';
import { useKeys } from '../quick/useQuick';
import { toScene } from '../sceneCoords';
import { useClockTicks, useFrameSounds, type FrameSound } from '../sound';
import { useMinigameColors } from '../useMinigameColor';
import { actOf, nudge, sameSpot, spotAt, turnTo, type At, type Spot } from './board';
import {
  clockText,
  drawBack,
  drawBoard,
  drawHands,
  drawTable,
  FINE,
  lampOn,
  VIEW,
  type BayLayers,
} from './boardArt';
import { ManualBook } from './ManualBook';
import { TLC_PHONE } from './phoneTlc';
import { switchScene, type SwitchScene } from './switching';
import styles from './TlcNeeded.module.css';

/** The switch, over: just the one of them, in its place. */
const ON_TABLE: SwitchScene = {
  device: { face: 'front', y: 0, sx: 1, lean: 0, lit: 1 },
  hands: null,
  book: null,
};
const IN_HAND: SwitchScene = { device: null, hands: null, book: { y: 0, open: 1, riffle: 1 } };

/** How far a finger goes to turn a page (scene units). */
const SWIPE = 22;

/** The game with a bezel or a dial where this player has it, before everyone else does. */
function withTurn(s: TlcState, turning: { bay: number; at: number } | null): TlcState {
  const part = turning && s.bays[turning.bay];
  if (!part || part.fixed || !('at' in part) || part.at === turning.at) return s;
  return {
    ...s,
    bays: s.bays.map((p, i) => (i === turning.bay ? ({ ...part, at: turning.at } as Part) : p)),
  };
}

export function TlcNeeded({ settings, hikers, seed, onDone, still = false }: PuzzleRunProps) {
  const tier = tierOf(settings);
  const { game, places, me, live, act, hold } = useCoopGame<TlcState, TlcAct>({
    hikers,
    settings,
    seed,
    still,
    onDone,
    make: (players, s) => newTlc(tier, players, s, settings),
    rules: TLC_RULES,
    bot: tlcBot,
    passed,
    alone: playedAlone(TLC_NEEDED, settings, null),
  });
  const calm = useReducedMotion();
  const phone = usePhoneInput(TLC_PHONE, { active: places[me]!.hiker });
  const colors = useMinigameColors(places.map((p) => p.hiker));
  const { players, switching } = game;
  const role = roleOf(players, me);
  const mine = baysOf(players, me);
  const view = viewOf(game, me);
  const tabs = tabsOf(tier, players, me);
  const playing = live && !game.end;

  // ── The TrailMate ──
  const [over, setOver] = useState<Spot | null>(null);
  const [held, setHeld] = useState<Spot | null>(null);
  const [turning, setTurning] = useState<{ bay: number; at: number } | null>(null);
  /** What this pointer took hold of: sliding along the wires picks another one. */
  const grab = useRef<Spot | null>(null);
  /** The bezel or the dial the arrows turn: the last one touched. */
  const [last, setLast] = useState<number | null>(null);
  const shown = useMemo(() => withTurn(game, turning), [game, turning]);
  const sceneRef = useRef<HTMLDivElement>(null);
  const fixing = playing && view === 'trailmate';

  const turn = (bay: number, to: number | null, now = false) => {
    if (to === null) return;
    setTurning({ bay, at: to });
    setLast(bay);
    hold({ k: 'turn', bay, to }, now);
  };
  const letGo = () => {
    if (grab.current?.k === 'crank') act({ k: 'crank', on: false });
    grab.current = null;
    setHeld(null);
  };

  // ── The manual ──
  const page = game.pages[me] ?? 'front';
  const toPage = (to: PageId) => act({ k: 'page', to });
  const flip = (by: number) => {
    const all: readonly PageId[] = ['front', ...tabs];
    const to = all[all.indexOf(page) + by];
    if (to) toPage(to);
  };
  const reading = playing && view === 'manual';
  const swipe = useRef<At | null>(null);
  const canSwitch = playing && role === 'both' && !switching;
  const doSwitch = () => {
    letGo();
    setOver(null);
    act({ k: 'switch' });
  };

  const down = (e: ReactPointerEvent) => {
    const p = toScene(sceneRef.current, e.clientX, e.clientY);
    if (reading) swipe.current = p;
    const spot = fixing ? spotAt(shown, mine, p) : null;
    if (!spot) return;
    // A press on a button of its own (the switch) isn't on the TrailMate.
    if ((e.target as Element).closest('button')) return;
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
    grab.current = spot;
    setHeld(spot);
    if (spot.k === 'crank') act({ k: 'crank', on: true });
    if (spot.k === 'round') turn(spot.bay, turnTo(shown, spot.bay, p));
  };
  const move = (e: ReactPointerEvent) => {
    const p = toScene(sceneRef.current, e.clientX, e.clientY);
    const from = grab.current;
    if (!from) {
      if (e.pointerType !== 'mouse') return;
      const spot = fixing ? spotAt(shown, mine, p) : null;
      if (!sameSpot(spot, over)) setOver(spot);
      return;
    }
    if (from.k === 'crank') return;
    if (from.k === 'round') {
      turn(from.bay, turnTo(shown, from.bay, p));
      return;
    }
    const spot = spotAt(shown, mine, p);
    const same = !!spot && spot.k === from.k && 'bay' in spot && spot.bay === from.bay;
    const now = same ? spot : null;
    if (!sameSpot(now, held)) setHeld(now);
  };
  const up = (e: ReactPointerEvent) => {
    const from = swipe.current;
    swipe.current = null;
    if (from && reading) {
      const dx = toScene(sceneRef.current, e.clientX, e.clientY).x - from.x;
      if (Math.abs(dx) >= SWIPE) flip(dx < 0 ? 1 : -1);
    }
    if (fixing && held && grab.current) {
      if (held.k === 'round') turn(held.bay, turning?.at ?? null, true);
      else {
        const a = actOf(shown, held);
        if (a?.k === 'turn') turn(a.bay, a.to, true);
        else if (a) act(a);
      }
    }
    letGo();
  };

  useKeys(
    playing,
    (k, e) => {
      if (k === 'Tab') {
        if (role !== 'both') return false;
        if (canSwitch && !e.repeat) doSwitch();
        return true;
      }
      if (k === 'c' && game.crank) {
        if (!e.repeat) act({ k: 'crank', on: true });
        return true;
      }
      const by = k === 'ArrowLeft' ? -1 : k === 'ArrowRight' ? 1 : 0;
      if (!by) return false;
      if (reading) {
        if (!e.repeat) flip(by);
      } else if (fixing) {
        const turns = (b: number | null) =>
          b !== null && !!shown.bays[b] && !shown.bays[b].fixed && 'at' in shown.bays[b];
        const bay = turns(last) ? last : (mine.find((b) => turns(b)) ?? null);
        if (bay !== null) turn(bay, nudge(shown, bay, by), true);
      }
      return true;
    },
    (k) => {
      if (k === 'c' && game.crank) act({ k: 'crank', on: false });
    },
    true,
  );

  // ── What it sounds like ──
  useClockTicks(game.left, playing);
  useFrameSounds(game, (a, b) => {
    if (still) return [];
    const out: FrameSound[] = [];
    if (b.end && !a.end) return [passed(b) ? 'mg.ready' : 'station.radioOff'];
    if (b.mistakes > a.mistakes) out.push('mg.wrong');
    if (fixedCount(b) > fixedCount(a)) out.push('mg.point');
    if (view === 'trailmate')
      for (const bay of mine) {
        const [was, now] = [a.bays[bay], b.bays[bay]];
        if (!was || !now) continue;
        if (was.id === 'wires' && now.id === 'wires' && now.cut.length > was.cut.length)
          out.push('bike.clip');
        if (was.id === 'keys' && now.id === 'keys' && now.pressed.length > was.pressed.length)
          out.push('traildle.key');
        if (was.id === 'power' && now.id === 'power' && was.cells !== now.cells)
          out.push('pack.rotate');
        if ('at' in was && 'at' in now && was.at !== now.at)
          out.push(now.id === 'light' ? 'traildle.key' : 'compass.ratchet');
        if (lampOn(now, b.time) && !lampOn(was, a.time)) out.push('mg.tick');
      }
    if (a.crank && b.crank?.by.length) {
      const click = (s: number) => Math.floor(s * 18);
      if (click(b.crank.signal) > click(a.crank.signal)) out.push('compass.ratchet');
    }
    if (a.pages[me] !== b.pages[me] || a.counts[me] !== b.counts[me]) out.push('book.page');
    if (role === 'both') {
      const at = (s: TlcState) => (s.switching ? 1 - s.switching.left / s.switching.sec : 0);
      const to = (b.switching ?? a.switching)?.to;
      const past = (p: number) => at(a) < p && (at(b) >= p || (!!a.switching && !b.switching));
      if (to === 'manual') {
        if (past(0.05)) out.push('pack.rotate');
        if (past(0.6) || past(0.8) || past(0.9)) out.push('book.page');
      } else if (to) {
        if (past(0.02)) out.push('book.page');
        if (past(0.76)) out.push('pack.rotate');
        if (past(0.93)) out.push('station.radioOn');
      }
    }
    return out;
  });

  // ── What's in front of them ──
  const scene = switching
    ? switchScene(switching.to, 1 - switching.left / switching.sec, calm)
    : view === 'manual'
      ? IN_HAND
      : ON_TABLE;
  /** What the readers' bots say about this fixer's parts. */
  const said = game.said
    .filter((x) => !!x && mine.includes(x.bay) && !game.bays[x.bay]?.fixed && !game.end)
    .map((x) => x!);

  const table = useRef<HTMLCanvasElement>(null);
  const board = useRef<HTMLCanvasElement>(null);
  const hands = useRef<HTMLCanvasElement>(null);
  const bays = useRef<BayLayers>([]);
  useEffect(() => {
    const c = table.current?.getContext('2d');
    if (c) drawTable(c);
  }, []);
  const { device } = scene;
  const face = device?.face;
  useEffect(() => {
    const c = board.current?.getContext('2d');
    if (!c || !face) return;
    c.setTransform(FINE, 0, 0, FINE, 0, 0);
    if (face === 'back') drawBack(c, tier);
    else {
      const told = said.map((x) => x.bay);
      drawBoard(c, { s: shown, place: me, mine, over, held, told, calm }, bays.current);
    }
  });
  const handsUp = scene.hands !== null;
  useEffect(() => {
    const c = hands.current?.getContext('2d');
    if (c && handsUp) drawHands(c);
  }, [handsUp]);

  const names = places.map((p, i) => {
    const what = roleOf(players, i) === 'fixer' ? 'THE TRAILMATE' : 'THE MANUAL';
    if (i === me) return `${p.hiker.name}’S SCREEN · ${what}`;
    const theirs = tabsOf(tier, players, i);
    return players > 2 && theirs.length
      ? `${p.hiker.name} HAS PAGES ${pageNumber(tier, theirs[0]!)} TO ${pageNumber(tier, theirs.at(-1)!)}`
      : `${p.hiker.name} HAS ${what}`;
  });

  return (
    <CoopShell
      ref={sceneRef}
      still={still}
      name="TLC NEEDED"
      tier={tier}
      hikers={hikers}
      hint={TLC_PHONE.hint!}
      meter={{
        label: `BATTERY ${clockText(game.left)}`,
        value: game.left / game.total,
        live: true,
      }}
      end={
        !game.end
          ? null
          : passed(game)
            ? 'ALL FIXED'
            : game.end.why === 'battery'
              ? 'THE BATTERY DIED'
              : 'TOO MANY MISTAKES'
      }
      endAt={passed(game) ? 96 : 116}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={letGo}
    >
      <canvas ref={table} className={styles.table} width={VIEW.w} height={VIEW.h} />
      {device && (
        <canvas
          ref={board}
          className={styles.board}
          width={VIEW.w * FINE}
          height={VIEW.h * FINE}
          data-hot={(fixing && (over ?? held) !== null) || undefined}
          style={{
            transform: `translateY(${device.y}px) rotate(${device.lean}deg) scaleX(${device.sx})`,
            filter: device.lit || device.face === 'back' ? undefined : 'brightness(0.45)',
          }}
        />
      )}
      {scene.book && (
        <ManualBook
          tier={tier}
          tabs={tabs}
          page={page}
          count={game.counts[me] ?? 3}
          live={reading}
          look={scene.book}
          onPage={toPage}
          onCount={(to) => act({ k: 'count', to })}
        />
      )}
      {scene.hands !== null && (
        <canvas
          ref={hands}
          className={styles.hands}
          width={VIEW.w}
          height={VIEW.h}
          style={{ transform: `translateY(${scene.hands}px)` }}
        />
      )}
      {switching && !game.end && (
        <div className={`${ui.box} ${styles.switching}`} role="status">
          SWITCHING
          <i>
            <b style={{ width: `${100 * (1 - switching.left / switching.sec)}%` }} />
          </i>
        </div>
      )}
      {role === 'both' && !game.end && (
        <button
          type="button"
          className={`${ui.button} ${styles.switch}`}
          data-touch={phone.on || undefined}
          disabled={!canSwitch}
          onClick={doSwitch}
        >
          {switching
            ? 'SWITCHING'
            : view === 'manual'
              ? 'BACK TO THE TRAILMATE'
              : 'OPEN THE MANUAL'}
        </button>
      )}
      {role !== 'both' && (
        <ul className={styles.names} data-many={players > 3 || undefined}>
          {places.map((p, i) => (
            <li
              key={p.hiker.id}
              className={ui.box}
              data-you={i === me || undefined}
              style={{ '--c': colors[p.hiker.id] } as CSSProperties}
            >
              <i />
              {names[i]}
            </li>
          ))}
        </ul>
      )}
      {said.map((x, i) => (
        <p
          key={x.bay}
          className={`${ui.box} ${styles.said}`}
          style={{ bottom: 14 + i * 11 }}
          role="status"
        >
          {x.text}
        </p>
      ))}
    </CoopShell>
  );
}
