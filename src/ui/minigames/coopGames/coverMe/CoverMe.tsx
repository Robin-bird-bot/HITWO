/**
 * Cover Me! (89-co-op-games.md, section 11; mock-up 89-cover.png): one picks
 * huckleberries while wasps dive, and the other pops them with a slingshot.
 */
import {
  useEffect,
  useRef,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { BALANCE } from '../../../../config/balance';
import { coverBot } from '../../../../minigames/coopGames/coverMe/bot';
import {
  COVER_RULES,
  coverJobs,
  newCover,
  passed,
  pickerAt,
  ready,
  shooterAt,
  type CoverAct,
  type CoverState,
} from '../../../../minigames/coopGames/coverMe/logic';
import type { Spot } from '../../../../minigames/coopGames/walk';
import ui from '../../gpsUi.module.css';
import { usePhoneInput } from '../../phone/usePhoneInput';
import { tierOf, type PuzzleRunProps } from '../../puzzleProps';
import { toScene } from '../../sceneCoords';
import { useClockTicks, useFrameSounds, type FrameSound } from '../../sound';
import { useMinigameColors } from '../../useMinigameColor';
import { CoopShell } from '../CoopShell';
import type { Paint } from '../pixelCanvas';
import { useCoopGame } from '../useCoopGame';
import { useWays } from '../useWays';
import { stickFor } from '../useWalk';
import styles from './CoverMe.module.css';
import { clearing, drawCoverScene, VIEW } from './coverScene';
import { PICK_PHONE, SHOOT_PHONE } from './phoneCover';
import { useFed } from '../../fed';

const CM = BALANCE.coopGames.coverMe;
const TOAST_SEC = 1.5;
/** A click a moment too soon still fires, as soon as it can (s). */
const SOON_SEC = 0.35;

const count = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 'S'}`;

export function CoverMe({ settings, hikers, seed, onDone, still = false }: PuzzleRunProps) {
  const tier = tierOf(settings);
  const { game, places, me, live, act, demo, onBot } = useCoopGame<CoverState, CoverAct>({
    hikers,
    settings,
    seed,
    still,
    onDone,
    make: (players, s) => newCover(tier, players, s, settings),
    rules: COVER_RULES,
    bot: coverBot,
    passed,
  });
  const playing = live && !game.end;
  const shooter = shooterAt(me);
  const scheme = shooter === null ? PICK_PHONE : SHOOT_PHONE;
  const phone = usePhoneInput(scheme, { active: places[me]!.hiker });
  const colors = useMinigameColors(places.map((p) => p.hiker));
  const colorOf = (place: number) => colors[places[place]!.hiker.id]!;
  const jobs = coverJobs(places.length);

  useWays({
    playing: playing && shooter === null,
    tell: (ways) => act({ k: 'hold', ways }),
  });

  // ── The slingshot: a click fires, and holding keeps firing ──
  const sceneRef = useRef<HTMLDivElement>(null);
  const [aim, setAim] = useFed<Spot | null>('aim', null);
  const trigger = useRef<{ down: boolean; at: number | null }>({ down: false, at: null });
  const point = (e: ReactPointerEvent): Spot | null => {
    const p = toScene(sceneRef.current, e.clientX, e.clientY);
    if (p) setAim(p);
    return p;
  };
  const canFire = playing && shooter !== null && ready(game, shooter);
  const fire = (p: Spot) => {
    trigger.current.at = null;
    act({ k: 'fire', x: Math.round(p.x), y: Math.round(p.y) });
  };
  const down = (e: ReactPointerEvent) => {
    if (shooter === null || !playing || e.button > 0) return;
    const p = point(e);
    if (!p) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    trigger.current = { down: true, at: game.time };
    if (canFire) fire(p);
  };
  const up = () => {
    trigger.current.down = false;
  };
  useEffect(() => {
    const t = trigger.current;
    if (!canFire || !aim) return;
    if (t.down || (t.at !== null && game.time - t.at <= SOON_SEC)) fire(aim);
  });

  useEffect(() => {
    onBot((a: CoverAct) => {
      if (a.k === 'hold') phone.mirror('walk', stickFor(a.ways));
      else setAim({ x: a.x, y: a.y });
    });
    return () => onBot(null);
  }, [onBot, phone, setAim]);

  useClockTicks(game.left, playing);
  useFrameSounds(game, (a, b) => {
    if (still) return [];
    const out: FrameSound[] = [];
    const sum = (s: CoverState, of: 'stings' | 'hits') =>
      of === 'stings'
        ? s.pickers.reduce((n, p) => n + p.stings, 0)
        : s.shooters.reduce((n, p) => n + p.hits, 0);
    if (sum(b, 'stings') > sum(a, 'stings')) out.push('mg.wrong');
    else if (b.berries > a.berries) out.push('mg.pop');
    if (sum(b, 'hits') > sum(a, 'hits')) out.push('whackoon.bonk');
    if (b.shooters.some((o, i) => o.at !== a.shooters[i]!.at)) out.push('dodge.throw');
    const dives = (s: CoverState) => s.wasps.filter((w) => w.mode === 'dive').length;
    if (dives(b) > dives(a)) out.push(['dodge.whoosh', { volume: 0.6 }]);
    if (b.end?.won && !a.end) out.push('blocks.clear');
    return out;
  });

  const canvas = useRef<HTMLCanvasElement>(null);
  const ground = useRef<Paint | null>(null);
  useEffect(() => {
    const c = canvas.current?.getContext('2d');
    if (!c) return;
    ground.current ??= clearing();
    // On a phone the crosshair shows only where a pinecone's going.
    const shows = !phone.on || demo || trigger.current.down ? aim : null;
    drawCoverScene(c, { game, me, colorOf, ground: ground.current, aim: shows });
  });

  const stung = Math.max(...game.pickers.map((p) => p.stungAt ?? -99));
  const tally = (i: number) => {
    if (places.length > 2) return '';
    const p = pickerAt(i);
    return p === null
      ? ` · ${count(game.shooters[shooterAt(i)!]!.hits, 'HIT')}`
      : ` · ${count(game.pickers[p]!.stings, 'STING')}`;
  };
  return (
    <CoopShell
      ref={sceneRef}
      still={still}
      name="COVER ME!"
      tier={tier}
      hikers={hikers}
      hint={scheme.hint!}
      meter={{
        label: `BERRIES ${game.berries} OF ${game.need}`,
        value: game.left / game.total,
        live: true,
      }}
      toast={!game.end && game.time - stung < TOAST_SEC ? `STUNG! -${CM.sting} BERRIES` : null}
      toastAt={{ x: 160, y: 40 }}
      end={game.end ? (passed(game) ? 'BASKET FULL!' : 'TIME’S UP') : null}
      onPointerDown={down}
      onPointerMove={point}
      onPointerUp={up}
      onPointerCancel={up}
    >
      <canvas
        ref={canvas}
        className={styles.clearing}
        data-aims={(playing && shooter !== null) || undefined}
        width={VIEW.w}
        height={VIEW.h}
      />
      <ul className={styles.names}>
        {places.map((p, i) => (
          <li
            key={p.hiker.id}
            className={ui.box}
            data-you={i === me || undefined}
            style={{ '--c': colorOf(i) } as CSSProperties}
          >
            <i />
            {p.hiker.name} · {jobs[i]}
            {tally(i)}
          </li>
        ))}
      </ul>
    </CoopShell>
  );
}
