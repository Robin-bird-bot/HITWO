/**
 * Lost in the Maze (89-co-op-games.md, section 7; mock-up 89-lost.png): the
 * garden under this player's own fog, everyone else's hollers over it, and
 * the names along the bottom.
 */
import { useEffect, useRef, type CSSProperties } from 'react';
import { BALANCE } from '../../../../config/balance';
import { lostBot } from '../../../../minigames/coopGames/lostMaze/bot';
import {
  hollerIn,
  LOST_RULES,
  newLost,
  passed,
  type LostAct,
  type LostState,
} from '../../../../minigames/coopGames/lostMaze/logic';
import { useReducedMotion } from '../../../app/useReducedMotion';
import ui from '../../gpsUi.module.css';
import { usePhoneInput } from '../../phone/usePhoneInput';
import { tierOf, type PuzzleRunProps } from '../../puzzleProps';
import { useClockTicks, useFrameSounds, type FrameSound } from '../../sound';
import { useMinigameColors } from '../../useMinigameColor';
import { CoopShell } from '../CoopShell';
import { useCoopGame } from '../useCoopGame';
import { stickFor, useWalk } from '../useWalk';
import styles from './LostMaze.module.css';
import { drawLostScene, layersOf, onScene, signAt, VIEW, type LostLayers } from './lostScene';
import { LOST_PHONE } from './phoneLost';

const LM = BALANCE.coopGames.lostMaze;
const TOAST_SEC = 2.2;

export function LostMaze({ settings, hikers, seed, onDone, still = false }: PuzzleRunProps) {
  const tier = tierOf(settings);
  const { game, places, me, live, act, onBot } = useCoopGame<LostState, LostAct>({
    hikers,
    settings,
    seed,
    still,
    onDone,
    make: (players, s) => newLost(tier, players, s, settings),
    rules: LOST_RULES,
    bot: lostBot,
    passed,
  });
  const playing = live && !game.end;
  const calm = useReducedMotion();
  const phone = usePhoneInput(LOST_PHONE, { active: places[me]!.hiker });
  const colors = useMinigameColors(places.map((p) => p.hiker));
  const colorOf = (place: number) => colors[places[place]!.hiker.id]!;
  const ready = hollerIn(game, me) <= 0;

  useWalk({
    playing,
    walker: game.walkers[me]!,
    time: game.time,
    stick: phone.on,
    go: (ways) => act({ k: 'go', ways }),
    onKey: (k) => {
      if (k !== ' ') return false;
      if (ready) act({ k: 'holler' });
      return true;
    },
  });
  useEffect(() => {
    phone.show('holler', { lit: ready && !game.end });
  }, [phone, ready, game.end]);
  useEffect(() => {
    onBot((a: LostAct) => {
      if (a.k === 'go') phone.mirror('walk', stickFor(a.ways));
    });
    return () => onBot(null);
  }, [onBot, phone]);

  useClockTicks(game.left, playing);
  useFrameSounds(game, (a, b) => {
    if (still) return [];
    const out: FrameSound[] = [];
    b.walkers.forEach((w, i) => {
      if (!w.holler || w.holler.at === a.walkers[i]?.holler?.at) return;
      // Their own voice, from the side it comes from, quieter from far away.
      const { voice } = places[i]!.hiker;
      const from = w.holler.x - b.walkers[me]!.x;
      const far = Math.abs(from) + Math.abs(w.holler.y - b.walkers[me]!.y);
      out.push([
        voice ? `voice.${voice}.cheer` : 'mg.pop',
        { pan: Math.max(-1, Math.min(1, from / 8)), volume: Math.max(0.35, 1 - far / 30) },
      ]);
    });
    if (b.sent !== a.sent && b.sent?.place === me) out.push('mg.wrong');
    if (b.end?.won && !a.end) out.push('mg.point');
    return out;
  });

  const canvas = useRef<HTMLCanvasElement>(null);
  const layers = useRef<LostLayers | null>(null);
  useEffect(() => {
    const c = canvas.current?.getContext('2d');
    if (!c) return;
    if (layers.current?.of !== game.map) layers.current = layersOf(game);
    drawLostScene(c, { game, me, colorOf, layers: layers.current, calm });
  });

  const calls = (i: number): boolean => {
    const h = game.walkers[i]!.holler;
    return !!h && !game.end && game.time - h.at < LM.tiers[tier].rings;
  };
  const { sent } = game;
  return (
    <CoopShell
      still={still}
      name="LOST IN THE MAZE"
      tier={tier}
      hikers={hikers}
      hint={LOST_PHONE.hint!}
      meter={{ label: 'DUSK', value: game.left / game.total, live: true }}
      toast={
        sent?.place === me && !game.end && game.time - sent.at < TOAST_SEC
          ? 'THE GARDENER SENT YOU BACK'
          : null
      }
      end={game.end ? (passed(game) ? 'FOUND EACH OTHER!' : 'IT’S DARK') : null}
      endAt={signAt(game)}
    >
      <canvas ref={canvas} className={styles.maze} width={VIEW.w} height={VIEW.h} />
      {game.walkers.map((w, i) => {
        if (i === me || !calls(i)) return null;
        const at = onScene(game, w.holler!);
        return (
          <div
            key={places[i]!.hiker.id}
            className={styles.here}
            style={
              {
                '--c': colorOf(i),
                left: Math.max(24, Math.min(VIEW.w - 24, at.x)),
                top: Math.max(33, at.y - 26),
              } as CSSProperties
            }
          >
            OVER HERE!
          </div>
        );
      })}
      <ul className={styles.names}>
        {places.map((p, i) => (
          <li
            key={p.hiker.id}
            className={ui.box}
            data-you={i === me || undefined}
            data-calls={calls(i) || undefined}
            style={{ '--c': colorOf(i) } as CSSProperties}
          >
            <i />
            {p.hiker.name}
            {i === me && !phone.on && (
              <span data-wait={!ready || undefined}>· SPACE TO HOLLER</span>
            )}
          </li>
        ))}
      </ul>
    </CoopShell>
  );
}
