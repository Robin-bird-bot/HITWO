/**
 * Canoe Carry (89-co-op-games.md, section 10; mock-up 89-canoe.png): each
 * player walks their own end of a canoe up through the woods to the lake.
 */
import { useEffect, useRef, type CSSProperties } from 'react';
import { BALANCE } from '../../../../config/balance';
import { canoeBot } from '../../../../minigames/coopGames/canoeCarry/bot';
import {
  CANOE_RULES,
  canoeJobs,
  newCanoe,
  onLog,
  passed,
  type CanoeAct,
  type CanoeState,
} from '../../../../minigames/coopGames/canoeCarry/logic';
import ui from '../../gpsUi.module.css';
import { usePhoneInput } from '../../phone/usePhoneInput';
import { tierOf, type PuzzleRunProps } from '../../puzzleProps';
import { useClockTicks, useFrameSounds, type FrameSound } from '../../sound';
import { useMinigameColors } from '../../useMinigameColor';
import { CoopShell } from '../CoopShell';
import { useCoopGame } from '../useCoopGame';
import { useWays } from '../useWays';
import { stickFor } from '../useWalk';
import styles from './CanoeCarry.module.css';
import { camOf, drawCanoeScene, layersOf, VIEW, type CanoeLayers } from './canoeScene';
import { CANOE_PHONE, LIFT_PHONE } from './phoneCanoe';

const CC = BALANCE.coopGames.canoeCarry;

export function CanoeCarry({ settings, hikers, seed, onDone, still = false }: PuzzleRunProps) {
  const tier = tierOf(settings);
  const { game, places, me, live, act, onBot } = useCoopGame<CanoeState, CanoeAct>({
    hikers,
    settings,
    seed,
    still,
    onDone,
    make: (players, s) => newCanoe(tier, players, s, settings),
    rules: CANOE_RULES,
    bot: canoeBot,
    passed,
  });
  const playing = live && !game.end;
  const logs = CC.tiers[tier].logs > 0;
  const phone = usePhoneInput(logs ? LIFT_PHONE : CANOE_PHONE, { active: places[me]!.hiker });
  const colors = useMinigameColors(places.map((p) => p.hiker));
  const colorOf = (place: number) => colors[places[place]!.hiker.id]!;
  const jobs = canoeJobs(places.length);

  useWays({
    playing,
    tell: (ways) => act({ k: 'hold', ways }),
    onKey: (k) => {
      if (k !== ' ') return false;
      if (logs) act({ k: 'lift' });
      return true;
    },
  });
  const log = game.end ? null : onLog(game);
  const waiting = log !== null;
  useEffect(() => {
    phone.show('lift', { lit: waiting });
  }, [phone, waiting]);
  useEffect(() => {
    onBot((a: CanoeAct) => {
      if (a.k === 'hold') phone.mirror('walk', stickFor(a.ways));
    });
    return () => onBot(null);
  }, [onBot, phone]);

  useClockTicks(game.left, playing);
  useFrameSounds(game, (a, b) => {
    if (still) return [];
    const out: FrameSound[] = [];
    if (b.tippedAt !== a.tippedAt) out.push('mg.wrong');
    else if (b.broken.length > a.broken.length) out.push('rocks.impact');
    else if (b.hit && b.hit.at !== a.hit?.at) out.push('raft.bump');
    if (b.lifted > a.lifted) out.push('mg.point');
    else if (b.pressed.some((t, i) => t !== null && t !== a.pressed[i])) out.push('mg.place');
    if (b.end && !a.end) {
      if (b.end.won) out.push('crossing.splash', 'blocks.clear');
      else if (b.end.cracked) out.push('blocks.land');
    }
    return out;
  });

  const canvas = useRef<HTMLCanvasElement>(null);
  const layers = useRef<CanoeLayers | null>(null);
  useEffect(() => {
    const c = canvas.current?.getContext('2d');
    if (!c) return;
    if (layers.current?.of !== game.course) layers.current = layersOf(game.course);
    drawCanoeScene(c, { game, me, colorOf, layers: layers.current });
  });

  const window = places.length > 2 ? CC.liftMoreSec : CC.liftSec;
  const { end } = game;
  return (
    <CoopShell
      still={still}
      name="CANOE CARRY"
      tier={tier}
      hikers={hikers}
      hint={(logs ? LIFT_PHONE : CANOE_PHONE).hint!}
      meter={{
        label: `SCRATCHES ${Math.floor(game.scratches)} OF ${CC.scratches}`,
        value: game.left / game.total,
        live: true,
      }}
      end={end ? (end.won ? 'IN THE LAKE!' : end.cracked ? 'IT CRACKED' : 'TIME’S UP') : null}
      endAt={end?.won ? 108 : 44}
    >
      <canvas ref={canvas} className={styles.woods} width={VIEW.w} height={VIEW.h} />
      {log !== null && (
        <div
          className={`${ui.box} ${styles.lift}`}
          style={{ left: game.front.x < 160 ? 236 : 84, top: log - camOf(game) - 30 }}
        >
          LIFT!
        </div>
      )}
      <ul className={styles.names}>
        {places.map((p, i) => (
          <li
            key={p.hiker.id}
            className={ui.box}
            data-you={i === me || undefined}
            data-lit={
              (waiting && game.pressed[i] !== null && game.time - game.pressed[i]! <= window) ||
              undefined
            }
            style={{ '--c': colorOf(i) } as CSSProperties}
          >
            <i />
            {p.hiker.name} · {jobs[i]}
          </li>
        ))}
      </ul>
    </CoopShell>
  );
}
