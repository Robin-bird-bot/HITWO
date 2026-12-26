/**
 * Lost in the Maze (89-co-op-games.md, section 7; mock-up 89-lost.png): the
 * garden under this player's own fog, everyone else's hollers over it, and
 * the names along the bottom. Each player's screen is turned their own way,
 * and so are their keys (97-co-op-changes.md, section 9; mock-up
 * 97-maze-turned.png): the maze itself never turns.
 */
import { useEffect, useRef, type CSSProperties } from 'react';
import { BALANCE } from '../../../../config/balance';
import { lostBot } from '../../../../minigames/coopGames/lostMaze/bot';
import {
  findsEach,
  foundBy,
  hollerIn,
  LOST_RULES,
  needs,
  newLost,
  passed,
  sees,
  type LostAct,
  type LostState,
} from '../../../../minigames/coopGames/lostMaze/logic';
import { mazeWay, turnSpot, turnWay } from '../../../../minigames/coopGames/lostMaze/turns';
import { placeNow } from '../../../../minigames/coopGames/walk';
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
import { MARK_NAMES, notYet } from './lostWords';
import { LOST_PHONE } from './phoneLost';

const LM = BALANCE.coopGames.lostMaze;
const TOAST_SEC = 2.2;
/** A name tag this near a hiker (scene units) would cover them. */
const CLEAR = 15;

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
  const turn = game.turns[me]!;

  useWalk({
    playing,
    walker: game.walkers[me]!,
    time: game.time,
    stick: phone.on,
    go: (ways) => act({ k: 'go', ways: ways.map((w) => mazeWay(w, turn)) }),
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
      if (a.k === 'go') phone.mirror('walk', stickFor(a.ways.map((w) => turnWay(w, turn))));
    });
    return () => onBot(null);
  }, [onBot, phone, turn]);

  useClockTicks(game.left, playing);
  useFrameSounds(game, (a, b) => {
    if (still) return [];
    const out: FrameSound[] = [];
    b.walkers.forEach((w, i) => {
      if (!w.holler || w.holler.at === a.walkers[i]?.holler?.at) return;
      // Their own voice, from the side it comes from, quieter from far away.
      const { voice } = places[i]!.hiker;
      const [there, here] = [w.holler, b.walkers[me]!].map((p) => turnSpot(b.map, p, turn));
      const from = there!.x - here!.x;
      const far = Math.abs(from) + Math.abs(there!.y - here!.y);
      out.push([
        voice ? `voice.${voice}.cheer` : 'mg.pop',
        { pan: Math.max(-1, Math.min(1, from / 8)), volume: Math.max(0.35, 1 - far / 30) },
      ]);
    });
    if (b.sent !== a.sent && b.sent?.place === me) out.push('mg.wrong');
    b.finds.forEach((f, i) => {
      if (f.by === null || a.finds[i]?.by === f.by) return;
      out.push(f.by === me ? 'mg.point' : ['mg.point', { volume: 0.4 }]);
    });
    if (b.early !== a.early) out.push('mg.miss');
    if (b.end?.won && !a.end) out.push('mg.point');
    return out;
  });

  const canvas = useRef<HTMLCanvasElement>(null);
  const layers = useRef<LostLayers | null>(null);
  useEffect(() => {
    const c = canvas.current?.getContext('2d');
    if (!c) return;
    if (layers.current?.of !== game.map) layers.current = layersOf(game, turn);
    drawLostScene(c, { game, me, colorOf, layers: layers.current, calm });
  });

  const calls = (i: number): boolean => {
    const h = game.walkers[i]!.holler;
    return !!h && !game.end && game.time - h.at < LM.tiers[tier].rings;
  };
  const { sent, early, map } = game;
  const each = findsEach(game);
  const named = (i: number) => places[i]!.hiker.name;
  const mine = onScene(game, placeNow(game.walkers[me]!), turn);
  // The words to say where you are by: the fountain's always, and each landmark's in sight.
  const tags = game.end
    ? []
    : [
        { ...map.fountain, name: 'FOUNTAIN', up: false },
        ...map.marks.flatMap((k) =>
          sees(game, me, k) ? [{ x: k.x, y: k.y, name: MARK_NAMES[k.kind], up: true }] : [],
        ),
      ].flatMap((t) => {
        const at = onScene(game, t, turn);
        const spots = [at.y - 19, at.y + (t.up ? 9 : 16)];
        // Above a landmark and under the fountain, or on its other side when that's where they stand.
        const top = (t.up ? spots : spots.reverse()).find(
          (y) => Math.abs(mine.x - at.x) >= 26 || Math.abs(mine.y - (y + 4)) >= CLEAR,
        );
        return top === undefined ? [] : [{ name: t.name, x: at.x, y: top, key: `${t.x},${t.y}` }];
      });
  const got = game.finds.filter(
    (f) =>
      f.by !== null &&
      !game.end &&
      game.time - f.at < LM.finds.gotSec &&
      (f.by === me || sees(game, me, placeNow(game.walkers[f.by]!))),
  );
  return (
    <CoopShell
      still={still}
      name="LOST IN THE MAZE"
      tier={tier}
      hikers={hikers}
      hint={LOST_PHONE.hint!}
      meter={{
        label: (
          <span className={styles.finds}>
            {places.map((p, i) => (
              <span
                key={p.hiker.id}
                data-all={!needs(game, i) || undefined}
                style={{ '--c': colorOf(i) } as CSSProperties}
              >
                {/* Three or four names don't fit beside the clock: their colors do. */}
                {places.length > 2 ? <i /> : <b>{p.hiker.name}</b>}
                {Math.min(each, foundBy(game, i))}/{each}
              </span>
            ))}
          </span>
        ),
        value: game.left / game.total,
        live: true,
      }}
      toast={
        sent?.place === me && !game.end && game.time - sent.at < TOAST_SEC
          ? 'THE GARDENER SENT YOU BACK'
          : early !== null && !game.end && game.time - early < LM.finds.notYetSec
            ? notYet(game, named)
            : null
      }
      end={game.end ? (passed(game) ? 'FOUND EACH OTHER!' : 'IT’S DARK') : null}
      endAt={signAt(game, turn)}
    >
      <canvas ref={canvas} className={styles.maze} width={VIEW.w} height={VIEW.h} />
      {tags.map((t) => (
        <div key={t.key} className={styles.tag} style={{ left: t.x, top: t.y }}>
          {t.name}
        </div>
      ))}
      {got.map((f) => {
        const at = onScene(game, placeNow(game.walkers[f.by!]!), turn);
        return (
          <div
            key={`${f.x},${f.y}`}
            className={styles.here}
            style={{ '--c': colorOf(f.by!), left: at.x, top: at.y - 10 } as CSSProperties}
          >
            GOT IT
          </div>
        );
      })}
      {game.walkers.map((w, i) => {
        if (i === me || !calls(i)) return null;
        const at = onScene(game, w.holler!, turn);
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
