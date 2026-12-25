/**
 * Trail Crew (89-co-op-games.md, section 5; mock-up 89-crew.png), from Crops
 * 'n' Robbers and Logjam. Everyone sees the whole arena.
 *
 * - **Walk** with WASD or the arrows, or a phone's stick.
 * - **Use the tool** on what they face with Space, or USE.
 * - **Swap** by a stump with E, or SWAP.
 */
import { useEffect, useRef, type CSSProperties } from 'react';
import { crewBot } from '../../../../minigames/coopGames/trailCrew/bot';
import {
  blocksLeft,
  CREW_RULES,
  newCrew,
  passed,
  stumpBy,
  type CrewAct,
  type CrewState,
} from '../../../../minigames/coopGames/trailCrew/logic';
import { useReducedMotion } from '../../../app/useReducedMotion';
import ui from '../../gpsUi.module.css';
import { usePhoneInput } from '../../phone/usePhoneInput';
import { tierOf, type PuzzleRunProps } from '../../puzzleProps';
import { useClockTicks, useFrameSounds, type FrameSound } from '../../sound';
import { useMinigameColors } from '../../useMinigameColor';
import { CoopShell } from '../CoopShell';
import type { Paint } from '../pixelCanvas';
import { useCoopGame } from '../useCoopGame';
import { stickFor, useWalk } from '../useWalk';
import { trailLayer } from './crewArt';
import { cornerOf, drawCrewScene, facedBlock, tileOn, VIEW } from './crewScene';
import { CREW_PHONE } from './phoneCrew';
import styles from './TrailCrew.module.css';

/** What just happened on the trail. */
function heard(a: CrewState, b: CrewState, me: number): FrameSound[] {
  const out: FrameSound[] = [];
  b.blocks.forEach((now, i) => {
    const was = a.blocks[i]!;
    if (now === was) return;
    const top = was.layers[0];
    if (now.layers.length < was.layers.length)
      out.push(top === 'gate' ? 'mg.place' : top === 'puddle' ? 'crossing.splash' : 'blocks.clear');
    else if (now.hits > was.hits) out.push(top === 'puddle' ? 'crossing.splash' : 'rocks.impact');
    else if (now.runs !== null && was.runs === null) out.push('raccoon.chitter');
    else if (top === 'log' && now.t < was.t) out.push('blocks.land');
  });
  if (blocksLeft(b) < blocksLeft(a)) out.push('mg.point');
  if (b.hikers[me]!.tool !== a.hikers[me]!.tool) out.push('mg.pop');
  if (b.cant !== a.cant && b.cant?.place === me) out.push('mg.miss');
  return out;
}

/** A tag goes over its tile, clear of a tool on a stump; under it on the top rows, where the bar is; and never off the sides. */
function tagSpot(at: { x: number; y: number }, text: string): CSSProperties {
  const half = text.length * 2 + 4;
  return {
    left: Math.max(half, Math.min(VIEW.w - half, at.x + 8)),
    top: at.y < 36 ? at.y + 18 : at.y - 14,
  };
}

export function TrailCrew({ settings, hikers, seed, onDone, still = false }: PuzzleRunProps) {
  const tier = tierOf(settings);
  const { game, places, me, live, act, onBot } = useCoopGame({
    hikers,
    settings,
    seed,
    still,
    onDone,
    make: (players, s) => newCrew(tier, players, s, settings),
    rules: CREW_RULES,
    bot: crewBot,
    passed,
  });
  const mine = places[me]!;
  const walker = game.hikers[me]!;
  const playing = live && !game.end;
  const calm = useReducedMotion();
  const phone = usePhoneInput(CREW_PHONE, { active: mine.hiker });
  const colors = useMinigameColors(places.map((p) => p.hiker));
  const colorOf = (place: number) => colors[places[place]!.hiker.id]!;

  useWalk({
    playing,
    walker,
    time: game.time,
    stick: phone.on,
    go: (ways) => act({ k: 'go', ways }),
    onKey: (k) => {
      if (k !== ' ' && k !== 'e') return false;
      act({ k: k === 'e' ? 'swap' : 'use' });
      return true;
    },
  });

  const stump = walker.t < 1 ? -1 : stumpBy(game, me);
  const faced = facedBlock(game, me);
  useEffect(() => {
    phone.show('swap', { lit: stump >= 0 && !game.end });
    phone.show('use', { lit: faced >= 0 && !game.end });
  }, [phone, stump, faced, game.end]);
  useEffect(() => {
    onBot((a: CrewAct) => {
      if (a.k === 'go') phone.mirror('walk', stickFor(a.ways));
    });
    return () => onBot(null);
  }, [onBot, phone]);

  useClockTicks(game.left, playing);
  useFrameSounds(game, (a, b) => (still ? [] : heard(a, b, me)));

  const lost = !!game.end && !passed(game);
  const canvas = useRef<HTMLCanvasElement>(null);
  const trail = useRef<{ of: object; pic: Paint } | null>(null);
  useEffect(() => {
    const c = canvas.current?.getContext('2d');
    if (!c) return;
    if (trail.current?.of !== game.rows) {
      const { x, y } = cornerOf(game);
      trail.current = { of: game.rows, pic: trailLayer(game, VIEW.w, VIEW.h, x, y) };
    }
    drawCrewScene(c, { game, me, colorOf, trail: trail.current.pic, calm, answer: lost });
  });

  const gate = faced < 0 ? null : game.blocks[faced]!;
  const owner = gate?.layers[0] === 'gate' && gate.owner !== me ? places[gate.owner!]! : null;
  const tag = owner
    ? { text: `ONLY ${owner.hiker.name.toUpperCase()}`, at: tileOn(game, gate!) }
    : stump >= 0 && !phone.on
      ? { text: 'E TO SWAP', at: tileOn(game, game.stumps[stump]!) }
      : null;
  return (
    <CoopShell
      still={still}
      name="TRAIL CREW"
      tier={tier}
      hikers={hikers}
      hint={CREW_PHONE.hint!}
      meter={{
        label: `BLOCKS LEFT ${blocksLeft(game)}`,
        value: game.left / game.total,
        live: true,
      }}
      end={game.end ? (lost ? 'TIME’S UP' : 'TRAIL CLEAR!') : null}
      endAt={24}
    >
      <canvas ref={canvas} className={styles.trail} width={VIEW.w} height={VIEW.h} />
      {tag && !game.end && (
        <div className={styles.tag} style={tagSpot(tag.at, tag.text)}>
          {tag.text}
        </div>
      )}
      <ul className={styles.crew}>
        {places.map((p, i) => (
          <li
            key={p.hiker.id}
            className={ui.box}
            data-you={i === me || undefined}
            style={{ '--c': colorOf(i) } as CSSProperties}
          >
            <i />
            {p.hiker.name}
            <span>{game.hikers[i]!.tool.toUpperCase()}</span>
          </li>
        ))}
      </ul>
    </CoopShell>
  );
}
