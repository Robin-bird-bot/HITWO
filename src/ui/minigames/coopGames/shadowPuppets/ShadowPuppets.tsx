/**
 * Shadow Puppets (89-co-op-games.md, section 9; 97-co-op-changes.md, section
 * 6; mock-up 97-shadow-stacked.png): everyone's hands fall on the same spot of
 * the tent wall, and make one shape. Each player sees only
 * their own hand tray.
 */
import { memo, useCallback, useEffect, useRef, type CSSProperties } from 'react';
import { BALANCE } from '../../../../config/balance';
import { shadowBot } from '../../../../minigames/coopGames/shadowPuppets/bot';
import {
  madeSoFar,
  newShadow,
  notYet,
  passed,
  SHADOW_RULES,
  type Hand,
  type ShadowAct,
  type ShadowState,
} from '../../../../minigames/coopGames/shadowPuppets/logic';
import {
  shadowOf,
  type HandShape,
  type Turn,
} from '../../../../minigames/coopGames/shadowPuppets/shapes';
import { useReducedMotion } from '../../../app/useReducedMotion';
import ui from '../../gpsUi.module.css';
import { usePhoneInput } from '../../phone/usePhoneInput';
import { tierOf, type PuzzleRunProps } from '../../puzzleProps';
import { useClockTicks, useFrameSounds, type FrameSound } from '../../sound';
import { useKeys } from '../../quick/useQuick';
import { useMinigameColors } from '../../useMinigameColor';
import { CoopShell } from '../CoopShell';
import { useCoopGame } from '../useCoopGame';
import { SHADOW_PHONE } from './phoneShadow';
import { CARD, drawShadowScene, newLayers, VIEW, type ShadowLayers } from './shadowScene';
import styles from './ShadowPuppets.module.css';

const HANDS = ['LEFT HAND', 'RIGHT HAND'];
const ICON_R = 11;
/** How wide each shape's button is, with fewer than eight. */
const SHAPE_W: Record<number, number> = { 4: 44, 6: 38 };

/** A hand shape, as rows of pixels. */
function HandIcon({ shape, turn }: { shape: HandShape; turn: Turn }) {
  const d = shadowOf({ shape, turn }, ICON_R)
    .map((p) => `M${p.x + ICON_R} ${p.y + ICON_R}h1v1h-1z`)
    .join('');
  return (
    <svg viewBox={`0 0 ${ICON_R * 2} ${ICON_R * 2}`} shapeRendering="crispEdges" aria-hidden>
      <path d={d} fill="currentColor" />
    </svg>
  );
}

/** One hand's row: its shapes, and TURN when some are turned. */
const HandRow = memo(function HandRow({
  hand,
  shape,
  turn,
  shapes,
  turns,
  live,
  tell,
}: {
  hand: number;
  shape: HandShape | null;
  turn: Turn;
  shapes: readonly HandShape[];
  turns: boolean;
  live: boolean;
  tell(a: ShadowAct): void;
}) {
  return (
    <div className={styles.hand} role="group" aria-label={HANDS[hand]}>
      <b>{HANDS[hand]}</b>
      {shapes.map((o) => (
        <button
          key={o}
          type="button"
          className={styles.shape}
          aria-label={`${HANDS[hand]}: ${o}`}
          aria-pressed={o === shape}
          disabled={!live}
          onClick={() => tell({ k: 'pick', hand, shape: o })}
        >
          <HandIcon shape={o} turn={turn} />
        </button>
      ))}
      {turns && (
        <button
          type="button"
          className={styles.turn}
          disabled={!live}
          onClick={() => tell({ k: 'turn', hand })}
        >
          TURN
        </button>
      )}
    </div>
  );
});

export function ShadowPuppets({ settings, hikers, seed, onDone, still = false }: PuzzleRunProps) {
  const tier = tierOf(settings);
  const calm = useReducedMotion();
  const { game, places, me, live, act } = useCoopGame<ShadowState, ShadowAct>({
    hikers,
    settings,
    seed,
    still,
    onDone,
    make: (players, s) => newShadow(tier, players, s, settings),
    rules: SHADOW_RULES,
    bot: shadowBot,
    passed,
  });
  const playing = live && !game.end;
  usePhoneInput(SHADOW_PHONE, { active: places[me]!.hiker });
  const colors = useMinigameColors(places.map((p) => p.hiker));
  const colorOf = (place: number) => colors[places[place]!.hiker.id]!;
  const mine: readonly Hand[] = game.hands[me]!;
  const { turns } = BALANCE.coopGames.shadowPuppets.tiers[tier];

  // The tray's buttons stay the same from frame to frame.
  const send = useRef(act);
  useEffect(() => {
    send.current = act;
  });
  const tell = useCallback((a: ShadowAct) => send.current(a), []);

  // 1 to 8 for the left hand, and with Shift for the right; R turns.
  useKeys(playing, (k, e) => {
    const hand = e.shiftKey ? 1 : 0;
    if (e.repeat || !mine[hand]) return false;
    const n = /^(?:Digit|Numpad)([1-8])$/.exec(e.code)?.[1];
    const shape = n && game.shapes[Number(n) - 1];
    if (shape) tell({ k: 'pick', hand, shape });
    else if (turns && k.toLowerCase() === 'r') tell({ k: 'turn', hand });
    else return false;
    return true;
  });

  useClockTicks(game.left, playing && game.litAt === null);
  useFrameSounds(game, (a, b) => {
    if (still) return [];
    const out: FrameSound[] = [];
    if (b.litAt !== null && a.litAt === null) return ['blocks.clear'];
    if (b.round !== a.round) return [];
    if (b.hands[me] !== a.hands[me])
      out.push(
        b.hands[me]!.some((h, i) => h.turn !== a.hands[me]![i]!.turn)
          ? 'compass.ratchet'
          : 'mg.pop',
      );
    else if (b.hands !== a.hands) out.push(['mg.pop', { volume: 0.4 }]);
    return out;
  });

  const canvas = useRef<HTMLCanvasElement>(null);
  const layers = useRef<ShadowLayers | null>(null);
  useEffect(() => {
    const c = canvas.current?.getContext('2d');
    if (!c) return;
    layers.current ??= newLayers();
    drawShadowScene(c, { game, me, colorOf, layers: layers.current, calm });
  });

  const says = game.litAt !== null ? 'THAT’S IT' : notYet(game) ? 'NOT YET' : null;
  return (
    <CoopShell
      still={still}
      name="SHADOW PUPPETS"
      tier={tier}
      hikers={hikers}
      hint={SHADOW_PHONE.hint!}
      meter={{
        label: `SHAPES ${madeSoFar(game)} OF ${game.targets.length}`,
        value: game.left / game.total,
        live: true,
      }}
      end={game.end ? (passed(game) ? 'WHAT A SHADOW!' : 'TIME’S UP') : null}
      endAt={176}
    >
      <canvas ref={canvas} className={styles.wall} data-coop width={VIEW.w} height={VIEW.h} />
      <span
        className={styles.make}
        style={{ left: CARD.x, top: CARD.y, width: CARD.w, height: CARD.head }}
      >
        MAKE THIS
      </span>
      {says && !game.end && (
        <span className={styles.says} role="status">
          {says}
        </span>
      )}
      <div
        className={styles.tray}
        style={{ '--shape': `${SHAPE_W[game.shapes.length] ?? 30}px` } as CSSProperties}
      >
        {mine.map((h, i) => (
          <HandRow
            key={i}
            hand={i}
            shape={h.shape}
            turn={h.turn}
            shapes={game.shapes}
            turns={turns}
            live={playing && game.litAt === null}
            tell={tell}
          />
        ))}
      </div>
      <ul className={styles.names}>
        {places.map((p, i) => (
          <li
            key={p.hiker.id}
            className={ui.box}
            data-you={i === me || undefined}
            style={{ '--c': colorOf(i) } as CSSProperties}
          >
            <i />
            {p.hiker.name}
          </li>
        ))}
      </ul>
    </CoopShell>
  );
}
