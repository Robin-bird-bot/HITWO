/**
 * Supply Line (89-co-op-games.md, section 6; mock-up 89-supply.png): the
 * basket in the middle of the screen, everyone's directions round it, the
 * whole course in the corner, and who steers what along the bottom.
 */
import { useEffect, useMemo, useRef, type CSSProperties } from 'react';
import { BALANCE } from '../../../../config/balance';
import { supplyBot } from '../../../../minigames/coopGames/supplyLine/bot';
import {
  metersIn,
  metersOf,
  newSupply,
  passed,
  SUPPLY_RULES,
  waysFor,
  type SupplyAct,
  type SupplyState,
} from '../../../../minigames/coopGames/supplyLine/logic';
import type { Way } from '../../../../minigames/coopGames/walk';
import { RED } from '../../../../minigames/greens';
import { useReducedMotion } from '../../../app/useReducedMotion';
import ui from '../../gpsUi.module.css';
import { usePhoneInput } from '../../phone/usePhoneInput';
import { tierOf, type PuzzleRunProps } from '../../puzzleProps';
import { useClockTicks, useFrameSounds, type FrameSound } from '../../sound';
import { useMinigameColors } from '../../useMinigameColor';
import { CoopShell } from '../CoopShell';
import { useCoopGame } from '../useCoopGame';
import { useWays } from '../useWays';
import { buttonOf, jobName, SUPPLY_PHONE, SUPPLY_PHONES } from './phoneSupply';
import styles from './SupplyLine.module.css';
import {
  drawSupplyScene,
  layersOf,
  lookAt,
  VIEW,
  windNear,
  type SupplyLayers,
} from './supplyScene';

const SL = BALANCE.coopGames.supplyLine;
/** What just happened to the basket. */
function heard(a: SupplyState, b: SupplyState): FrameSound[] {
  const out: FrameSound[] = [];
  if (b.hits > a.hits) out.push('raft.bump');
  if (b.backs > a.backs) out.push('mg.heartLost', 'rope.drag');
  if (b.clockAt > a.clockAt) out.push('mg.point');
  if (b.post > a.post) out.push('mg.place');
  if (windNear(b) && !windNear(a)) out.push('trails.gust');
  if (b.end === 'camp' && !a.end) out.push('blocks.land');
  return out;
}

export function SupplyLine({ settings, hikers, seed, onDone, still = false }: PuzzleRunProps) {
  const tier = tierOf(settings);
  const { game, places, me, live, act, onBot } = useCoopGame<SupplyState, SupplyAct>({
    hikers,
    settings,
    seed,
    still,
    onDone,
    make: (players, s) => newSupply(tier, players, s, settings),
    rules: SUPPLY_RULES,
    bot: supplyBot,
    passed,
  });
  const mine = useMemo(() => waysFor(places.length, me), [places.length, me]);
  const playing = live && !game.end;
  const calm = useReducedMotion();
  const phone = usePhoneInput(SUPPLY_PHONES[mine.join()] ?? SUPPLY_PHONE, {
    active: places[me]!.hiker,
  });
  const colors = useMinigameColors(places.map((p) => p.hiker));
  const colorOf = (place: number) => colors[places[place]!.hiker.id]!;

  useWays({ playing, mine, tell: (ways) => act({ k: 'hold', ways }) });
  useEffect(() => {
    onBot((a: SupplyAct) => {
      for (const w of mine) phone.mirror(buttonOf(w), (a.ways as readonly Way[]).includes(w));
    });
    return () => onBot(null);
  }, [onBot, phone, mine]);

  useClockTicks(game.left, playing);
  useFrameSounds(game, (a, b) => (still ? [] : heard(a, b)));

  const canvas = useRef<HTMLCanvasElement>(null);
  const layers = useRef<SupplyLayers | null>(null);
  const look = useRef<{ x: number; y: number; at: number } | null>(null);
  useEffect(() => {
    const c = canvas.current?.getContext('2d');
    if (!c) return;
    if (layers.current?.of !== game.course) layers.current = layersOf(game);
    // The camera eases after the basket, so a bump doesn't jerk it.
    const to = lookAt(game);
    const was = look.current;
    const k = was ? Math.min(1, Math.max(0, game.time - was.at) * 7) : 1;
    look.current = was
      ? { x: was.x + (to.x - was.x) * k, y: was.y + (to.y - was.y) * k, at: game.time }
      : { ...to, at: game.time };
    drawSupplyScene(c, { game, me, colorOf, layers: layers.current, calm, look: look.current });
  });

  const plus = game.time - game.clockAt < 0.9 && !game.end;
  return (
    <CoopShell
      still={still}
      name="SUPPLY LINE"
      tier={tier}
      hikers={hikers}
      hint={(SUPPLY_PHONES[mine.join()] ?? SUPPLY_PHONE).hint!}
      meter={{
        label: `TO CAMP ${metersIn(game)} M OF ${metersOf(game)} M`,
        value: Math.min(1, game.left / game.total),
        live: true,
      }}
      toast={game.back ? 'BACK TO THE LAST POST' : null}
      toastAt={{ x: 150, y: 60 }}
      end={game.end ? (passed(game) ? 'SUPPLIES IN!' : 'TIME’S UP') : null}
      endAt={50}
    >
      <canvas ref={canvas} className={styles.canyon} width={VIEW.w} height={VIEW.h} />
      {plus && (
        <div
          className={styles.plus}
          style={{ left: 150, top: 88 - (game.time - game.clockAt) * 10 }}
        >
          +{SL.clockSec}
        </div>
      )}
      <ul className={styles.jobs}>
        {places.map((p, i) => (
          <li
            key={p.hiker.id}
            className={ui.box}
            data-you={i === me || undefined}
            style={{ '--c': colorOf(i) } as CSSProperties}
          >
            <i />
            {p.hiker.name}
            <span>· {jobName(places.length, i)}</span>
          </li>
        ))}
        <li className={ui.box} style={{ '--c': RED } as CSSProperties}>
          <i />
          {`BUMPS ${Math.min(SL.bumps, game.bumps)} OF ${SL.bumps}`}
        </li>
      </ul>
    </CoopShell>
  );
}
