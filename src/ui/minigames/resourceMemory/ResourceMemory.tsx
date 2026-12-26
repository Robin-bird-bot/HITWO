/**
 * Resource Memory on the GPS (47-opportunities-and-new-challenges.md, section
 * 6.2; 48-hikers-games-and-gallery.md, section 6.8): a grid of cards with the
 * GPS-green resource icons. Tap two cards; a match flies to the hiker's pile
 * and the bottom bar counts it. The wrong guesses left are the squares in
 * the bottom bar.
 *
 * - From Tier III, after the preview the cards slide over each other to
 *   swap places, one swap at a time.
 * - From Tier IV, it's dark: a flashlight follows the pointer (in the demo,
 *   the bot's flips). In Phone mode (60-phone-controls.md, section 8.1) it's
 *   the FINGER or STICK light, and a tap flips a card in the light.
 */
import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from 'react';
import { asset } from '../../../config/assets';
import { BALANCE } from '../../../config/balance';
import { extraLivesOf } from '../../../minigames/customMods';
import { resourcePool } from '../../../minigames/prizes/prizes';
import { current, playing, turnWord } from '../../../minigames/quick/turns';
import {
  faceUp,
  flip,
  gridFor,
  matchedCount,
  newResourceMemory,
  result,
  swapping,
  tick,
} from '../../../minigames/resourceMemory/logic';
import { resourceMemoryBot } from '../../../minigames/resourceMemory/bot';
import { g, RED } from '../../../minigames/greens';
import { useDemoBot, useDemoMode } from '../demo';
import { tierOf, type PuzzleRunProps } from '../puzzleProps';
import { toScene } from '../sceneCoords';
import { mgSfx } from '../sound';
import { Squares } from '../quick/TurnBar';
import { useFixedLoop, useReportOnce } from '../quick/useQuick';
import { GameShell, Scene } from '../shell/GameShell';
import { Flashlight } from '../station/Flashlight';
import { PHONE, PHONE_DARK } from './phoneResourceMemory';
import { useFlashlight } from '../phone/useFlashlight';
import { usePhoneInput } from '../phone/usePhoneInput';
import { useFed } from '../fed';

const RM = BALANCE.minigames.resourceMemory;
const AREA = { left: 14, right: 306, top: 26, bottom: 192 };
const GAP = 4;
const num = (v: unknown): number | undefined => (typeof v === 'number' ? v : undefined);
/** Ease in and out, for a swap's slide. */
const ease = (k: number): number => (k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2);

export function ResourceMemory({ settings, hikers, seed, onDone, still = false }: PuzzleRunProps) {
  const tier = tierOf(settings);
  const [game, setGame] = useFed('game', () => {
    const pairs = num(settings.pairs);
    const wrong = num(settings.wrong);
    const swaps = num(settings.swaps);
    return newResourceMemory(
      {
        tier,
        pool: resourcePool(settings),
        ...(pairs !== undefined ? { pairs } : {}),
        ...(wrong !== undefined ? { wrong } : {}),
        ...(swaps !== undefined ? { swaps } : {}),
        extraLives: extraLivesOf(settings),
        ...(settings.dark === 'on'
          ? { dark: true }
          : settings.dark === 'off'
            ? { dark: false }
            : {}),
      },
      hikers.map((h) => h.id),
      seed,
    );
  });
  const sceneRef = useRef<HTMLDivElement>(null);
  const running = !still && !game.over;
  const demo = useDemoMode();
  useFixedLoop(running, setGame, tick);
  useReportOnce(game, still, onDone, result);
  const who = current(game.turns);
  const byId = (id: string) => hikers.find((h) => h.id === id)!;
  // The flashlight (in the dark): the middle until the pointer moves.
  const [light, setLight] = useFed('light', { x: 160, y: (AREA.top + AREA.bottom) / 2 });

  const { cols, rows } = gridFor(game.cards.length);
  const w = (AREA.right - AREA.left - GAP * (cols - 1)) / cols;
  const h = Math.min(w * 1.1, (AREA.bottom - AREA.top - GAP * (rows - 1)) / rows);
  const top = AREA.top + (AREA.bottom - AREA.top - (h * rows + GAP * (rows - 1))) / 2;
  const at = (pos: number) => ({
    x: AREA.left + (pos % cols) * (w + GAP),
    y: top + Math.floor(pos / cols) * (h + GAP),
  });

  // A slide for each swap.
  useEffect(() => {
    if (running && game.phase === 'shuffle') mgSfx('shuffle.slide', { volume: 0.6 });
    // Only when a swap starts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game.swapsDone, game.phase]);

  const doFlip = (pos: number) => {
    const out = flip(game, pos);
    if (out === game) return;
    const last = out.events.at(-1);
    if (last && last.at === game.time && last !== game.events.at(-1))
      mgSfx(last.kind === 'match' ? 'memory.match' : 'mg.wrong');
    else mgSfx('card.flip', { volume: 0.6 });
    setGame(out);
  };
  const cardAt = (p: { x: number; y: number }) =>
    game.cards.findIndex((_, k) => {
      const c = at(k);
      return p.x >= c.x && p.x <= c.x + w && p.y >= c.y && p.y <= c.y + h;
    });
  const onDown = (e: ReactPointerEvent) => {
    if (!running || demo) return;
    const p = toScene(sceneRef.current, e.clientX, e.clientY);
    setLight(p);
    const pos = cardAt(p);
    if (pos >= 0) doFlip(pos);
  };
  const onMove = (e: ReactPointerEvent) => {
    if (!running || demo || !game.dark) return;
    if (e.pointerType !== 'mouse' && e.buttons === 0) return;
    setLight(toScene(sceneRef.current, e.clientX, e.clientY));
  };
  // Phone mode in the dark (60, section 8.1): the FINGER or STICK light; a tap in it flips.
  const phone = usePhoneInput(game.dark ? PHONE_DARK : PHONE);
  const phoneLight = phone.on && !demo && game.dark;
  const lightHandlers = useFlashlight({
    phone,
    sceneRef,
    on: phoneLight && running,
    demo: phone.on && demo && game.dark,
    light,
    radius: RM.lightR,
    clamp: (p) => ({
      x: Math.min(AREA.right, Math.max(AREA.left, p.x)),
      y: Math.min(AREA.bottom, Math.max(AREA.top, p.y)),
    }),
    move: setLight,
    pick: (p) => {
      const pos = cardAt(p);
      if (pos >= 0) doFlip(pos);
    },
  });
  // In the demo the flashlight follows the bot's flips.
  useDemoBot(demo && running, game, resourceMemoryBot, (pos: number) => {
    const c = at(pos);
    setLight({ x: c.x + w / 2, y: c.y + h / 2 });
    doFlip(pos);
  });

  const missed = game.events.at(-1)?.kind === 'miss' && game.phase === 'miss';
  const tooMany = missed && game.wrongLeft < 0;
  const banner =
    game.over || !who
      ? null
      : !playing(game.turns)
        ? `${byId(who).name.toUpperCase()}, YOUR TURN`
        : tooMany
          ? 'NO WRONG GUESSES LEFT'
          : null;
  const previewing = game.phase === 'preview' && playing(game.turns);
  const swap = swapping(game);
  const wrongLeft = Math.max(0, game.wrongLeft);
  const hint = previewing
    ? game.dark
      ? 'REMEMBER THEM! POINT THE FLASHLIGHT TO SEE THEM.'
      : 'REMEMBER THEM! THEY TURN OVER IN A MOMENT.'
    : game.phase === 'shuffle'
      ? 'WATCH THE CARDS SWAP PLACES!'
      : wrongLeft > 0
        ? `FLIP TWO CARDS. EVERY PAIR YOU FIND IS YOURS. ${wrongLeft} WRONG GUESS${wrongLeft === 1 ? '' : 'ES'} LEFT.`
        : 'FLIP TWO CARDS. ONE MORE WRONG GUESS ENDS YOUR TURN.';

  /** Where a card is drawn: its place, or partway along a swap (the two arc past each other). */
  const drawnAt = (pos: number) => {
    const home = at(pos);
    if (!swap || (pos !== swap.a && pos !== swap.b)) return home;
    const to = at(pos === swap.a ? swap.b : swap.a);
    const k = ease(swap.k);
    const lift = Math.sin(Math.PI * k) * h * 0.35 * (pos === swap.a ? -1 : 1);
    return { x: home.x + (to.x - home.x) * k, y: home.y + (to.y - home.y) * k + lift };
  };
  // The cards that move draw last, over the rest.
  const order = game.cards
    .map((_, pos) => pos)
    .sort(
      (a, b) =>
        Number(swap && (a === swap.a || a === swap.b)) -
        Number(swap && (b === swap.a || b === swap.b)),
    );

  return (
    <GameShell
      ref={sceneRef}
      still={still}
      name="RESOURCE MEMORY"
      tier={tier}
      meter={{
        label: `PAIRS ${game.matched.length}/${game.pairs}`,
        value: game.matched.length / game.pairs,
      }}
      hint={hint}
      banner={banner}
      hikers={hikers}
      word={(id) =>
        game.turns.done[id] !== undefined || game.over
          ? `+${matchedCount(game, id)} WON`
          : turnWord(game.turns, id)
      }
      active={game.over ? undefined : who}
      extra={(id) =>
        id === who && !game.over && game.wrong > 0 ? (
          <Squares
            total={game.wrong}
            lit={wrongLeft}
            label={`${wrongLeft} wrong guess${wrongLeft === 1 ? '' : 'es'} left`}
          />
        ) : null
      }
      {...(phoneLight
        ? {
            onPointerDown: lightHandlers.onPointerDown,
            onPointerMove: lightHandlers.onPointerMove,
            onPointerUp: lightHandlers.onPointerUp,
          }
        : { onPointerDown: onDown, onPointerMove: onMove })}
    >
      <Scene>
        <rect x={0} y={0} width={320} height={240} fill={g(8)} />
        {order.map((pos) => {
          const c = game.cards[pos]!;
          const { x, y } = drawnAt(pos);
          const up = faceUp(game, pos);
          const wrong = missed && game.up.includes(pos);
          const matched = game.matched.includes(c.pair);
          return (
            <g key={pos}>
              <rect
                x={x}
                y={y}
                width={w}
                height={h}
                rx={2}
                fill={up ? g(9) : g(2)}
                stroke={wrong ? RED : c.golden && up ? g(0) : g(1)}
                strokeWidth={c.golden && up ? 1.5 : 0.75}
                opacity={matched && game.phase !== 'preview' ? 0.55 : 1}
              />
              {up ? (
                <>
                  <image
                    href={asset(`resources-green/${c.resource}.png`)}
                    x={x + w / 2 - Math.min(w, h) * 0.32}
                    y={y + h / 2 - Math.min(w, h) * 0.32}
                    width={Math.min(w, h) * 0.64}
                    height={Math.min(w, h) * 0.64}
                    style={{ imageRendering: 'pixelated' }}
                  />
                  {c.golden && (
                    <text
                      x={x + w - 3}
                      y={y + 7}
                      fontSize={5}
                      textAnchor="end"
                      fill={g(0)}
                      fontFamily="var(--font-pixel)"
                    >
                      ×2
                    </text>
                  )}
                </>
              ) : (
                <path
                  d={`M${x + w / 2} ${y + h * 0.3} l${w * 0.18} ${h * 0.2} l${-w * 0.18} ${h * 0.2} l${-w * 0.18} ${-h * 0.2}z`}
                  fill="none"
                  stroke={g(4)}
                  strokeWidth={0.75}
                />
              )}
            </g>
          );
        })}
        {game.dark && <Flashlight x={light.x} y={light.y} r={RM.lightR} />}
      </Scene>
    </GameShell>
  );
}
