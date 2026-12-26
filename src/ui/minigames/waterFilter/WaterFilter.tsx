/**
 * Water Filter on the GPS (98-new-games.md, section 4; mock-up
 * 98-water-filter.png): everyone's water got mixed up at the creek. Pour until
 * each hiker's canteen holds only their own.
 *
 * - **Pour:** click a canteen to lift it, then where it pours; or 1 to 9,
 *   left to right. ESC (or a click beside them) puts it down.
 * - **Muddy water** goes through the filter cup, which shows whose it is.
 * - **U** takes back a pour and **R** starts over, both as often as you like.
 * - **Out of time:** the hikers whose canteens are done pass, and the answer
 *   plays.
 * - **Online** (section 8) it's one table: everyone pours at once, and a
 *   canteen someone's lifted is theirs until it's down.
 */
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { canPlay, solvedIt } from '../../../minigames/bank/run';
import { speedOf } from '../../../minigames/customMods';
import { prepNumber } from '../../../minigames/prepare';
import { waterFilterBot } from '../../../minigames/waterFilter/bot';
import {
  canUndo,
  doneIds,
  muddy,
  newWaterFilter,
  result,
  tick,
  WATER_FILTER_RULES,
  type WaterFilterState,
} from '../../../minigames/waterFilter/logic';
import { useReducedMotion } from '../../app/useReducedMotion';
import { BankShell, type FootItem } from '../bank/BankShell';
import bank from '../bank/BankShell.module.css';
import { layer, type Paint } from '../coopGames/pixelCanvas';
import { useDemoBot, useDemoMode } from '../demo';
import { useFed } from '../fed';
import { useOnlinePlay } from '../onlinePlay';
import { usePhoneInput } from '../phone/usePhoneInput';
import { tierOf, type PuzzleRunProps } from '../puzzleProps';
import { useFixedLoop, useKeys, useReportOnce } from '../quick/useQuick';
import { toScene } from '../sceneCoords';
import { useClockTicks, useFrameSounds, type FrameSound } from '../sound';
import { useMinigameColors } from '../useMinigameColor';
import { useShared } from '../useShared';
import { PHONE } from './phoneWaterFilter';
import styles from './WaterFilter.module.css';
import {
  apart,
  canAt,
  CREEKS,
  drawWater,
  FOOT,
  frameOf,
  heldBy,
  middleOf,
  sceneLayer,
  tagAt,
  topOf,
} from './waterArt';

function heard(a: WaterFilterState, b: WaterFilterState): FrameSound[] {
  if (a.dealt.length !== b.dealt.length || (!a.answer && b.answer)) return [];
  const out: FrameSound[] = [];
  if (b.did.length > a.did.length) {
    const last = b.did.at(-1)!;
    out.push(
      b.cans[last.to]!.kind === 'filter'
        ? ['raft.splash', { volume: 0.45 }]
        : ['act.scavenge.river', { volume: last.water.length > 1 ? 0.7 : 0.45 }],
    );
  }
  const up = (s: WaterFilterState) => Object.keys(s.hands).length;
  if (up(b) > up(a)) out.push(['pots.shard', { volume: 0.35 }]);
  if (b.clink && b.clink.at !== a.clink?.at) out.push(['pots.shard', { volume: 0.7 }]);
  if (b.fullAt.some((at, i) => at !== null && a.fullAt[i] === null))
    out.push(['crossing.splash', { volume: 0.35 }], ['compass.lock', { volume: 0.7 }]);
  return out;
}

export function WaterFilter({ settings, hikers, seed, onDone, still = false }: PuzzleRunProps) {
  const tier = tierOf(settings);
  const [game, setGame] = useFed('game', () =>
    newWaterFilter(
      {
        tier,
        colors: typeof settings.colors === 'number' ? settings.colors : 0,
        extraSec: prepNumber(settings, 'prep.extraSec'),
        extraSpares: prepNumber(settings, 'prep.spares'),
      },
      hikers.map((h) => h.id),
      seed,
    ),
  );
  const shared = useShared(game, setGame, WATER_FILTER_RULES, speedOf(settings));
  const online = useOnlinePlay();
  const demo = useDemoMode();
  const running = !still && !game.over;
  useFixedLoop(running && !shared.on, setGame, tick);
  useReportOnce(game, still, onDone, result);
  const phone = usePhoneInput(PHONE, {});
  const calm = useReducedMotion();
  const sceneRef = useRef<HTMLDivElement>(null);
  const [over, setOver] = useState<number | null>(null);
  const live = running && canPlay(game);
  const f = frameOf(game);
  const seat = shared.on ? shared.me : 0;
  const mine = game.hands[seat]?.id;

  const click = (can: number) => live && shared.act({ k: 'can', can });
  const down = () => live && mine !== undefined && shared.act({ k: 'down' });
  const undo = () => live && shared.act({ k: 'undo' });
  const restart = () => live && shared.act({ k: 'restart' });
  useDemoBot(demo && running, game, waterFilterBot, (can) => {
    phone.mark({ kind: 'tap', x: middleOf(f, can), y: FOOT - 30 });
    click(can);
  });
  useKeys(running, (k) => {
    if (k === 'u') undo();
    else if (k === 'r') restart();
    else if (k === 'Escape' && mine !== undefined) down();
    else if (/^\d$/.test(k)) {
      const can = f.row[(Number(k) + 9) % 10];
      if (can === undefined) return false;
      click(can);
    } else return false;
    return true;
  });
  const at = (e: { clientX: number; clientY: number }) => {
    const p = toScene(sceneRef.current, e.clientX, e.clientY);
    return live && !demo ? canAt(f, p.x, p.y) : null;
  };

  useClockTicks(game.answer ? null : game.clock, live);
  useFrameSounds(game, heard);

  const colorOf = useMinigameColors(hikers);
  const canvas = useRef<HTMLCanvasElement>(null);
  const layers = useRef<{ scene: Paint; over: Paint } | null>(null);
  const players = online?.players ?? [];
  useEffect(() => {
    const c = canvas.current?.getContext('2d');
    if (!c) return;
    layers.current ??= { scene: sceneLayer(), over: layer(48, 96) };
    drawWater(c, {
      game,
      ...layers.current,
      hikers: hikers.map((h) => colorOf[h.id] ?? ''),
      on: live ? over : null,
      calm,
    });
    for (const p of players) {
      const hand = game.hands[p.seat];
      if (hand) heldBy(c, f, game, hand.id, p.color);
    }
  });

  const nameOf = (i: number): string => {
    const can = game.cans[i]!;
    return can.kind === 'hiker'
      ? (hikers[i]?.name ?? '')
      : can.kind === 'creek'
        ? CREEKS[(i - hikers.length) % CREEKS.length]!
        : can.kind.toUpperCase();
  };
  const upNow = apart([
    ...Object.values(game.hands).map(({ id }) => ({
      can: id,
      x: middleOf(f, id),
      y: tagAt(game.cans[id]!),
    })),
    ...game.pours.map((p) => ({
      can: p.from,
      x: (middleOf(f, p.from) + middleOf(f, p.to)) / 2,
      y: tagAt(game.cans[p.from]!, game.cans[p.to]),
    })),
  ]);
  // The first muddy one anyone could pour, until some mud has been through the filter.
  const filter = game.cans.findIndex((c) => c.kind === 'filter');
  const muddyOne =
    filter < 0 ||
    game.answer ||
    game.done ||
    game.did.some((p) => muddy(p.water) && p.to === filter)
      ? -1
      : game.cans.findIndex((c) => muddy(c.water.at(-1) ?? ''));
  const foot: FootItem[] = [
    {
      key: 'how',
      text: `${phone.on ? 'TAP' : 'CLICK'} A CANTEEN, THEN WHERE IT POURS`,
      lit: true,
    },
    ...(phone.on
      ? []
      : [
          { key: 'undo', text: 'U: UNDO', onPress: undo, disabled: !live || !canUndo(game) },
          {
            key: 'restart',
            text: 'R: RESTART',
            onPress: restart,
            disabled: !live || !canUndo(game),
          },
        ]),
  ];
  return (
    <BankShell
      ref={sceneRef}
      still={still}
      name="WATER FILTER"
      tier={tier}
      meter={{
        label: `CANTEENS DONE ${doneIds(game).length} OF ${hikers.length}`,
        value: game.answer ? 0 : game.clock / game.sec,
        live: true,
      }}
      hint={PHONE.hint!}
      hikers={hikers}
      results={game.turns.done}
      foot={foot}
      note={game.answer ? 'HERE’S HOW' : null}
      end={game.done && !game.answer && !game.over && !solvedIt(game) ? 'OUT OF TIME' : null}
      onPointerDown={(e) => {
        const can = at(e);
        if (can === null) down();
        else click(can);
      }}
      onPointerMove={(e) => e.pointerType === 'mouse' && setOver(at(e))}
      onPointerLeave={() => setOver(null)}
    >
      <canvas ref={canvas} className={bank.board} width={320} height={240} />
      {f.row.map((i, k) => (
        <span
          key={i}
          className={styles.label}
          style={
            {
              left: middleOf(f, i),
              top: FOOT + 8,
              maxWidth: f.pitch - 2,
              '--c': game.cans[i]!.kind === 'hiker' ? colorOf[hikers[i]?.id ?? ''] : undefined,
            } as CSSProperties
          }
        >
          <b>{nameOf(i)}</b>
          {!phone.on && <i>{(k + 1) % 10}</i>}
        </span>
      ))}
      {muddyOne >= 0 && !upNow.some((u) => u.can === muddyOne) && (
        <span
          className={bank.tag}
          style={{
            left: Math.max(44, Math.min(276, middleOf(f, muddyOne))),
            top: topOf(game.cans[muddyOne]!) - 13,
          }}
        >
          MUDDY: FILTER IT TO SEE
        </span>
      )}
      {upNow.map((u) => (
        <span
          key={u.can}
          className={bank.tag}
          style={{ left: Math.max(40, Math.min(280, u.x)), top: u.y }}
        >
          {nameOf(u.can)}
          {game.cans[u.can]!.kind === 'hiker' ? '’S' : ''}, POURING
        </span>
      ))}
    </BankShell>
  );
}
