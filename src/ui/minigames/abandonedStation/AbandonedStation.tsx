/**
 * Bountiful Ranger Station on the GPS (47-opportunities-and-new-challenges.md,
 * section 6.6; 48-hikers-games-and-gallery.md, section 6.5): a dark station
 * from above. The headlamp points at the pointer (on a phone, the way the
 * hiker walks); click or tap to walk somewhere, or to search a piece of
 * furniture once next to it. WASD or the arrows walk too; E searches what's
 * in reach; a click on a piece further off walks to it and searches it
 * there (64-touch-reworks.md, section 5). Search before time runs out. In
 * Phone mode, MOVE: TAP (64, section 5): tap where to go or what to search,
 * and the LIGHT stick points the headlamp (let go, it points ahead); the
 * piece headed for blinks and a floor target gets a ring. Or STICKS
 * (60-phone-controls.md, section 8.2): the left stick walks, the right one
 * points the headlamp, and SEARCH searches what's in reach, as E does.
 *
 * Rangers carry flashlights: their beams light the dark like the headlamp,
 * wherever the hiker has a line of sight to them (53, section 10), even
 * through a doorway while the ranger is in the dark; the ranger itself shows
 * only in the hiker's own light (Wyatt, Dec 7). One that reaches the hiker
 * kicks them out. Ghosts show
 * only in the light: a red ring fills while one is lit, and when it's full
 * the ghost wails and takes time off the clock. Haunted boxes shake in the
 * light; opening one says BOO! and takes time.
 */
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { asset } from '../../../config/assets';
import { BALANCE } from '../../../config/balance';
import { abandonedBot } from '../../../minigames/abandonedStation/bot';
import {
  ghostLit,
  look,
  nearest,
  newAbandoned,
  rangerBeam,
  result,
  search,
  shaking,
  steer,
  tick,
  walkTo,
} from '../../../minigames/abandonedStation/logic';
import { g, RED } from '../../../minigames/greens';
import { prizeLabel, resourcePool } from '../../../minigames/prizes/prizes';
import { current, playing, turnWord } from '../../../minigames/quick/turns';
import { lit } from '../../../minigames/station/sight';
import { useReducedMotion } from '../../app/useReducedMotion';
import { useDemoBot, useDemoMode } from '../demo';
import { clock, tierOf, type PuzzleRunProps } from '../puzzleProps';
import { toScene } from '../sceneCoords';
import { mgSfx } from '../sound';
import { useFixedLoop, useKeys, useReportOnce } from '../quick/useQuick';
import { GameShell, Scene } from '../shell/GameShell';
import { sx, sy, toCell } from '../station/coords';
import { demoTapAt } from '../station/demoTaps';
import { StationScene } from '../station/StationScene';
import {
  blinkOn,
  bountifulButton,
  bountifulLight,
  bountifulSticks,
  bountifulTap,
  PHONE_BOUNTIFUL,
  ringOpacity,
  walkTarget,
} from '../station/phoneStation';
import { usePlayerTouch } from '../phone/playTouch';
import { hintFor } from '../phone/scheme';
import { usePhoneInput } from '../phone/usePhoneInput';

const AS = BALANCE.minigames.abandonedStation;
const ST = BALANCE.minigames.station;
const G = BALANCE.phone.gesture;
const KEYS: Readonly<Record<string, [number, number]>> = {
  w: [0, -1],
  ArrowUp: [0, -1],
  s: [0, 1],
  ArrowDown: [0, 1],
  a: [-1, 0],
  ArrowLeft: [-1, 0],
  d: [1, 0],
  ArrowRight: [1, 0],
};
/** The words (53-game-text.md). */
const BOO = (n: number) => `BOO! −${n} S`;
/** How long BOO! and its ghost puff show (seconds). */
const BOO_SEC = 1.4;
const num = (v: unknown): number | undefined => (typeof v === 'number' ? v : undefined);

export function AbandonedStation({
  settings,
  hikers,
  seed,
  onDone,
  still = false,
}: PuzzleRunProps) {
  const tier = tierOf(settings);
  const [game, setGame] = useState(() => {
    const sec = num(settings.sec);
    const rangers = num(settings.rangers);
    const ghosts = num(settings.ghosts);
    const haunted = num(settings.haunted);
    return newAbandoned(
      {
        tier,
        pool: resourcePool(settings),
        ...(sec !== undefined ? { sec } : {}),
        ...(rangers !== undefined ? { rangers } : {}),
        ...(ghosts !== undefined ? { ghosts } : {}),
        ...(haunted !== undefined ? { haunted: haunted / 100 } : {}),
      },
      hikers.map((h) => h.id),
      seed,
    );
  });
  const sceneRef = useRef<HTMLDivElement>(null);
  const held = useRef(new Set<string>());
  const running = !still && !game.over;
  const demo = useDemoMode();
  const reduced = useReducedMotion();
  const who = current(game.turns);
  const byId = (id: string) => hikers.find((h) => h.id === id)!;
  // Phone mode (60, section 8.2): the WALK and LOOK sticks, read every step, and SEARCH.
  const phone = usePhoneInput(PHONE_BOUNTIFUL, { active: who ? byId(who) : undefined });
  const phoneRef = useRef(phone);
  useEffect(() => {
    phoneRef.current = phone;
  });
  const sticks = phone.on && !demo;
  // MOVE: TAP (64, section 5): taps on the game, and the LIGHT stick.
  const tapPick = phone.on && phone.choice === 'tap';
  useFixedLoop(
    running,
    setGame,
    sticks
      ? (s, dt) => {
          const ph = phoneRef.current;
          return tick(
            tapPick
              ? bountifulLight(s, ph.stick('look'))
              : bountifulSticks(s, ph.stick('walk'), ph.stick('look')),
            dt,
          );
        }
      : tick,
  );
  // A tap: walk to what it picks and search it there (no running here: a double tap walks too).
  const tapAt = (p: { x: number; y: number }) => setGame((s) => bountifulTap(s, toCell(p)));
  const touch = usePlayerTouch(
    sceneRef,
    phone,
    running && tapPick,
    { onTap: tapAt, onDoubleTap: tapAt },
    4,
    false,
    G.stationDoubleMs,
  );
  useReportOnce(game, still, onDone, result);
  const button = bountifulButton(game);
  useEffect(() => {
    phone.show('search', { lit: button.lit, label: button.word });
  }, [phone, button.lit, button.word]);
  // The pop-up's demo on a phone: the WALK knob leans the way the bot walks.
  const shownPos = useRef(game.pos);
  useEffect(() => {
    if (!demo || !phone.on) return;
    const dx = game.pos.x - shownPos.current.x;
    const dy = game.pos.y - shownPos.current.y;
    shownPos.current = game.pos;
    const len = Math.hypot(dx, dy);
    phone.mirror('walk', len > 1e-4 ? { x: dx / len, y: dy / len } : { x: 0, y: 0 });
  }, [demo, phone, game.pos]);

  // A search starts (a click, a tap, E, or on arrival after a walk to it): its sound.
  const searchAt = game.searching?.at;
  useEffect(() => {
    if (running && !demo && searchAt !== undefined) mgSfx('scav.uncover', { volume: 0.7 });
    // Only when a new search starts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchAt]);
  // A ranger spots you; kicked out; a ghost takes time; a haunted box rattles, or says BOO!
  const last = game.events.at(-1);
  useEffect(() => {
    if (!running || !last) return;
    if (last.kind === 'seen') mgSfx('mg.wrong', { volume: 0.6 });
    if (last.kind === 'kicked') mgSfx('mg.hikerFailed');
    if (last.kind === 'ghost') mgSfx('ghost.wail', { volume: 0.8 });
    if (last.kind === 'rattle') {
      mgSfx('station.rattle');
      mgSfx('shuffle.lift', { volume: 0.4 });
    }
    if (last.kind === 'boo') {
      mgSfx('station.boo');
      mgSfx('ghost.wail', { volume: 0.6 });
    }
    // Only when a new event comes in.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [last?.at]);

  const update = () => {
    let x = 0;
    let y = 0;
    for (const k of held.current) {
      x += KEYS[k]![0];
      y += KEYS[k]![1];
    }
    setGame((s) => steer(s, x, y));
  };
  const doSearch = (id: number) => setGame((s) => search(s, id));
  useKeys(
    running,
    (k) => {
      if (KEYS[k]) {
        held.current.add(k);
        update();
        return true;
      }
      if (k === 'e' || k === ' ') {
        const n = nearest(game);
        if (n) doSearch(n.id);
        return true;
      }
      return false;
    },
    (k) => {
      if (!KEYS[k]) return;
      held.current.delete(k);
      update();
    },
  );
  const onMove = (e: ReactPointerEvent) => {
    if (!running || demo || e.pointerType !== 'mouse') return;
    const p = toCell(toScene(sceneRef.current, e.clientX, e.clientY));
    setGame((s) => look(s, Math.atan2(p.y - s.pos.y, p.x - s.pos.x)));
  };
  const onDown = (e: ReactPointerEvent) => {
    if (!running || demo) return;
    const p = toCell(toScene(sceneRef.current, e.clientX, e.clientY));
    const cell = { x: Math.floor(p.x), y: Math.floor(p.y) };
    setGame((s) => walkTo(s, cell));
  };
  useDemoBot(demo && running, game, abandonedBot, (a) => {
    // TAP's demo (64-touch-reworks.md, section 13): a tap ring where the bot walks to or clicks.
    if (tapPick) {
      const at = demoTapAt(a, game.plan.furniture, game.pos);
      if (at) phone.mark({ kind: 'tap', ...at });
    }
    if ('walk' in a) setGame((s) => walkTo(s, a.walk));
    else setGame((s) => search(s, a.search));
  });

  const found = game.found && game.time - game.found.at < 1.6 ? game.found : null;
  const foundPiece = found ? game.plan.furniture.find((f) => f.id === found.id) : undefined;
  const inReach = game.kicked === null ? nearest(game) : undefined;
  const name = who ? byId(who).name.toUpperCase() : '';
  const walking = game.path.length > 0 || game.move.x !== 0 || game.move.y !== 0;
  const secs = num(settings.sec) ?? AS.tiers[tier].sec;
  const count = (id: string) =>
    (game.wins[id]?.resources?.length ?? 0) + (game.wins[id]?.items?.length ?? 0);
  const ghostNeed = AS.ghostSec[tier];
  const ghostFrame = Math.floor(game.time / 0.4) % 2 === 0 ? 'ghost-1.png' : 'ghost-2.png';
  const lostTime = game.events.filter((e) => e.kind === 'ghost' && game.time - e.at < 1.4);
  const boos = game.events.filter((e) => e.kind === 'boo' && game.time - e.at < BOO_SEC);
  // The rangers the hiker can see: only those in their own light (Wyatt, Dec 7).
  const seen = game.rangers.filter((r) => lit(game.plan, game.pos, game.facing, r.pos));
  // TAP: where the walk is headed (the piece blinks, a floor cell gets a ring).
  const headed = tapPick && !demo && game.kicked === null ? walkTarget(game) : null;
  const headedPiece =
    headed && 'piece' in headed
      ? game.plan.furniture.find((f) => f.id === headed.piece)
      : undefined;

  return (
    <GameShell
      ref={sceneRef}
      still={still}
      name="BOUNTIFUL STATION"
      tier={tier}
      meter={{
        label: `TIME ${clock(Math.max(0, game.left))}`,
        value: Math.max(0, game.left) / secs,
        live: true,
      }}
      hint={
        phone.on
          ? hintFor(PHONE_BOUNTIFUL, phone.choice)
          : 'CLICK TO WALK. NEXT TO SOMETHING, CLICK IT (OR PRESS E) TO SEARCH IT. KEEP AWAY FROM RANGERS. LOOK AWAY FROM GHOSTS.'
      }
      banner={
        game.over || !who
          ? null
          : !playing(game.turns)
            ? `${name}, YOUR TURN`
            : game.kicked !== null
              ? 'KICKED OUT!'
              : null
      }
      hikers={hikers}
      word={(id) =>
        game.turns.done[id] !== undefined || game.over
          ? `${count(id)} FOUND`
          : turnWord(game.turns, id)
      }
      active={game.over ? undefined : who}
      {...(tapPick ? touch : { onPointerDown: onDown, onPointerMove: onMove })}
    >
      <Scene>
        <rect width={320} height={240} fill="#0b1209" />
        <StationScene
          plan={game.plan}
          look="dusty"
          pos={game.pos}
          facing={game.facing}
          hiker={who ? byId(who) : undefined}
          searched={game.searched}
          pose={walking ? (Math.floor(game.time * 8) % 2 ? 'walk1' : 'walk2') : 'stand'}
          // Every ranger's beam, shown wherever the hiker has a line of sight to
          // it (StationScene clips it to their sight), so one peeking through a
          // doorway shows even while the ranger is in the dark (Wyatt, Dec 7).
          lights={game.rangers.map((r) => ({
            points: rangerBeam(game.plan, r),
            tint: r.mode === 'chase' ? RED : g(9),
            opacity: r.mode === 'chase' ? 0.2 : 0.08,
          }))}
          shaking={{ ids: shaking(game), t: reduced ? 0 : game.time }}
          lit={
            <>
              {inReach &&
                lit(game.plan, game.pos, game.facing, {
                  x: inReach.x + inReach.w / 2,
                  y: inReach.y + 0.5,
                }) && (
                  <rect
                    x={sx(inReach.x) - 0.5}
                    y={sy(inReach.y) - 0.5}
                    width={inReach.w * ST.cell + 1}
                    height={ST.cell + 1}
                    fill="none"
                    stroke={g(9)}
                    strokeWidth={0.8}
                    strokeDasharray="1.5 1"
                  />
                )}
              {/* Ghosts: only in the light, fainter until they've been lit a while. */}
              {game.ghosts.map((gh, k) =>
                ghostLit(game, gh) ? (
                  <image
                    key={k}
                    href={asset(`minigames/spooky-ghost/${ghostFrame}`)}
                    x={sx(gh.x) - 5}
                    y={sy(gh.y) - 5.5}
                    width={10}
                    height={11}
                    opacity={0.55 + 0.45 * Math.min(1, gh.litFor / ghostNeed)}
                    style={{ imageRendering: 'pixelated' }}
                  />
                ) : null,
              )}
            </>
          }
          over={
            <>
              {/* Rangers show only in the hiker's light (Wyatt, Dec 7); their beams show wherever the hiker can see them, above. */}
              {seen.map((r, k) => {
                const x = sx(r.pos.x);
                const y = sy(r.pos.y);
                const chasing = r.mode === 'chase';
                return (
                  <g key={k}>
                    {/* The hat's brim and crown, from above, and the flashlight. */}
                    <circle cx={x} cy={y} r={4} fill={g(3)} stroke={g(1)} strokeWidth={0.6} />
                    <circle cx={x} cy={y} r={2.1} fill={g(5)} />
                    <circle
                      cx={x + Math.cos(r.facing) * 4.4}
                      cy={y + Math.sin(r.facing) * 4.4}
                      r={1.1}
                      fill={g(9)}
                    />
                    {chasing && (
                      <text
                        x={x}
                        y={y - 6}
                        fontSize={7}
                        textAnchor="middle"
                        fill={RED}
                        fontFamily="var(--font-pixel)"
                      >
                        !
                      </text>
                    )}
                  </g>
                );
              })}
              {/* A lit ghost's ring fills; full, it takes time. */}
              {game.ghosts.map((gh, k) => {
                if (gh.litFor <= 0) return null;
                const c = 2 * Math.PI * 7;
                return (
                  <circle
                    key={k}
                    cx={sx(gh.x)}
                    cy={sy(gh.y)}
                    r={7}
                    fill="none"
                    stroke={RED}
                    strokeWidth={1.2}
                    strokeDasharray={`${c * Math.min(1, gh.litFor / ghostNeed)} ${c}`}
                    transform={`rotate(-90 ${sx(gh.x)} ${sy(gh.y)})`}
                  />
                );
              })}
              {lostTime.map((e) => (
                <text
                  key={e.at}
                  x={sx(e.x)}
                  y={sy(e.y) - 6 - (game.time - e.at) * 8}
                  fontSize={6}
                  textAnchor="middle"
                  fill={RED}
                  fontFamily="var(--font-pixel)"
                >
                  −{AS.ghostCost} S
                </text>
              ))}
              {/* A haunted box: BOO!, the time it took, and a ghost puffing out of it. */}
              {boos.map((e) => {
                const t = (game.time - e.at) / BOO_SEC;
                const fade = 1 - t;
                // Under reduced motion the puff and the ghost stay put and only fade.
                const u = reduced ? 0 : t;
                return (
                  <g key={`b${e.at}`}>
                    {[-3, 0, 3].map((dx) => (
                      <circle
                        key={dx}
                        cx={sx(e.x) + dx * (1 + u * 2)}
                        cy={sy(e.y) - 1 - u * 3}
                        r={1.5 + u * 3}
                        fill={g(8)}
                        opacity={0.5 * fade}
                      />
                    ))}
                    <image
                      href={asset(`minigames/spooky-ghost/${ghostFrame}`)}
                      x={sx(e.x) - 5}
                      y={sy(e.y) - 8 - u * 10}
                      width={10}
                      height={11}
                      opacity={fade}
                      style={{ imageRendering: 'pixelated' }}
                    />
                    <text
                      x={sx(e.x)}
                      y={sy(e.y) - 12 - u * 8}
                      fontSize={6}
                      textAnchor="middle"
                      fill={RED}
                      fontFamily="var(--font-pixel)"
                    >
                      {BOO(AS.haunt.cost)}
                    </text>
                  </g>
                );
              })}
              {/* TAP: the piece the hiker's headed for blinks; a floor target's ring fades on arrival. */}
              {headedPiece && blinkOn(game.time, reduced) && (
                <rect
                  x={sx(headedPiece.x) - 0.5}
                  y={sy(headedPiece.y) - 0.5}
                  width={headedPiece.w * ST.cell + 1}
                  height={ST.cell + 1}
                  fill="none"
                  stroke={g(9)}
                  strokeWidth={0.8}
                />
              )}
              {headed && 'floor' in headed && (
                <circle
                  cx={sx(headed.floor.x + 0.5)}
                  cy={sy(headed.floor.y + 0.5)}
                  r={ST.cell * 0.55}
                  fill="none"
                  stroke={g(9)}
                  strokeWidth={0.7}
                  opacity={ringOpacity(headed.left)}
                />
              )}
              {game.searching && (
                <text
                  x={sx(game.pos.x)}
                  y={sy(game.pos.y) - 9}
                  fontSize={4.5}
                  textAnchor="middle"
                  fill={g(9)}
                  fontFamily="var(--font-pixel)"
                >
                  SEARCHING…
                </text>
              )}
              {found && foundPiece && (
                <text
                  x={sx(foundPiece.x + foundPiece.w / 2)}
                  y={sy(foundPiece.y) - 4 - (game.time - found.at) * 6}
                  fontSize={5}
                  textAnchor="middle"
                  fill={found.prize.kind === 'nothing' ? g(5) : g(9)}
                  fontFamily="var(--font-pixel)"
                >
                  {found.prize.kind === 'nothing' ? 'EMPTY' : `+${prizeLabel(found.prize)}`}
                </text>
              )}
            </>
          }
        />
      </Scene>
    </GameShell>
  );
}
