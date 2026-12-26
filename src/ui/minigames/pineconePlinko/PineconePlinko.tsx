/**
 * Pinecone Plinko on the GPS (47-opportunities-and-new-challenges.md,
 * section 6.4): a tree trunk full of knots over a row of slots. Slide the
 * pinecone along the chute (pointer, or ← →) and drop it (click, tap or
 * Space). It bounces down the knots into a slot. From Tier IV a bumper
 * slides along the middle row.
 *
 * Dec 5 (48-hikers-games-and-gallery.md, section 6.11): each slot shows its
 * prize (the resource's sprite ×n, a stat, caps, or "!" for an item), framed
 * darker the bigger it is; the prizes move for each hiker; one drop each;
 * and the cone hops (`crossing.hop`) on every knot, a little higher each
 * row, panned to where it is.
 */
import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from 'react';
import { asset } from '../../../config/assets';
import { BALANCE } from '../../../config/balance';
import { g, RED } from '../../../minigames/greens';
import { plinkoBot } from '../../../minigames/pineconePlinko/bot';
import {
  aimAt,
  BUMPER_ROW,
  bumperAt,
  conePlace,
  drop,
  newPlinko,
  result,
  tick,
  type SlotPrize,
} from '../../../minigames/pineconePlinko/logic';
import { prizeLabel, resourcePool } from '../../../minigames/prizes/prizes';
import { current, playing, turnWord } from '../../../minigames/quick/turns';
import { useDemoBot, useDemoMode } from '../demo';
import { tierOf, type PuzzleRunProps } from '../puzzleProps';
import { toScene } from '../sceneCoords';
import { mgSfx } from '../sound';
import { Squares } from '../quick/TurnBar';
import { useFixedLoop, useKeys, useReportOnce } from '../quick/useQuick';
import { GameShell, Scene } from '../shell/GameShell';
import { PHONE } from './phonePineconePlinko';
import { usePhoneInput } from '../phone/usePhoneInput';
import { useFed } from '../fed';

const PP = BALANCE.minigames.pineconePlinko;
const colX = (c: number) => 160 + (c - (PP.slots - 1) / 2) * PP.pegGap;
const rowY = (r: number) => PP.topY + r * PP.rowGap;
const SLOT_Y = rowY(PP.rows) + 4;

/** A slot's prize, drawn in the slot (about 24 × 16) under its top at `y`. */
function SlotArt({ slot, x, y }: { slot: SlotPrize; x: number; y: number }) {
  const p = slot.prize;
  const word = (text: string, dx = 0, size = 5) => (
    <text
      x={x + dx}
      y={y + 10.5}
      fontSize={size}
      textAnchor={dx ? 'start' : 'middle'}
      fill={g(1)}
      fontFamily="var(--font-pixel)"
    >
      {text}
    </text>
  );
  const sprite = (id: string) => (
    <image
      href={asset(`resources-green/${id}.png`)}
      x={x - 10}
      y={y + 2}
      width={12}
      height={12}
      style={{ imageRendering: 'pixelated' }}
    />
  );
  switch (p.kind) {
    case 'resources':
      return (
        <>
          {sprite(p.ids[0] ?? 'wood')}
          {word(`×${p.ids.length}`, 3, 4.5)}
        </>
      );
    case 'stat':
      return (
        <>
          {sprite(p.stat)}
          {word(`+${p.n}`, 3, 4.5)}
        </>
      );
    case 'caps':
      return (
        <>
          <circle cx={x - 4} cy={y + 8} r={4} fill={g(1)} />
          <circle cx={x - 4} cy={y + 8} r={2.4} fill={g(5)} />
          {word(`${p.n}`, 3, 4.5)}
        </>
      );
    case 'item':
      return (
        <>
          {word('!', 0, 10)}
          {p.item === 'tier3' && (
            <text
              x={x + 7}
              y={y + 14}
              fontSize={3.5}
              textAnchor="middle"
              fill={g(1)}
              fontFamily="var(--font-pixel)"
            >
              III
            </text>
          )}
        </>
      );
    default:
      return word('–', 0, 5);
  }
}

function Cone({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <ellipse cx={x} cy={y} rx={4.5} ry={6} fill={g(1)} />
      <path
        d={`M${x - 4} ${y - 2} h8 M${x - 4.5} ${y + 1} h9 M${x - 3.5} ${y + 4} h7`}
        stroke={g(4)}
        strokeWidth={0.75}
      />
    </g>
  );
}

export function PineconePlinko({ settings, hikers, seed, onDone, still = false }: PuzzleRunProps) {
  const phone = usePhoneInput(PHONE);
  const tier = tierOf(settings);
  const [game, setGame] = useFed('game', () =>
    newPlinko(
      {
        tier,
        pool: resourcePool(settings),
        ...(typeof settings.drops === 'number' ? { drops: settings.drops } : {}),
      },
      hikers.map((h) => h.id),
      seed,
    ),
  );
  const sceneRef = useRef<HTMLDivElement>(null);
  const running = !still && !game.over;
  const demo = useDemoMode();
  useFixedLoop(running, setGame, tick);
  useReportOnce(game, still, onDone, result);
  const who = current(game.turns);
  const byId = (id: string) => hikers.find((h) => h.id === id)!;

  const doDrop = () => {
    const out = drop(game);
    if (out === game) return;
    mgSfx('pack.drop');
    setGame(out);
  };
  const aim = (c: number) => setGame((s) => aimAt(s, c));
  const onMove = (e: ReactPointerEvent) => {
    if (!running || demo) return;
    const p = toScene(sceneRef.current, e.clientX, e.clientY);
    aim(Math.round((p.x - colX(0)) / PP.pegGap));
  };
  const onDown = (e: ReactPointerEvent) => {
    if (!running || demo) return;
    onMove(e);
    doDrop();
  };
  useKeys(running, (k) => {
    if (k === 'ArrowLeft' || k === 'a') aim(game.aim - 1);
    else if (k === 'ArrowRight' || k === 'd') aim(game.aim + 1);
    else if (k === ' ' || k === 'Enter') doDrop();
    else return false;
    return true;
  });
  useDemoBot(demo && running, game, plinkoBot, (a) => (a === 'drop' ? doDrop() : aim(a.aim)));

  // A hop on every knot the cone passes, a little higher each row, panned to where it is.
  const knots = useRef<{ at: number; row: number }>({ at: -1, row: 0 });
  useEffect(() => {
    const d = game.falling;
    if (still || !d) return;
    if (knots.current.at !== d.at) knots.current = { at: d.at, row: 0 };
    const place = conePlace(d, game.time - d.at);
    const row = Math.min(PP.rows, Math.floor(place.row));
    while (knots.current.row < row) {
      knots.current.row += 1;
      const mid = (PP.slots - 1) / 2;
      mgSfx('crossing.hop', {
        volume: 0.55,
        rate: 0.95 + knots.current.row * 0.05,
        pan: ((place.col - mid) / mid) * 0.6,
      });
    }
  }, [game, still]);

  const falling = game.falling;
  const t = falling ? game.time - falling.at : 0;
  const cone = falling ? conePlace(falling, t) : null;
  const bounce = cone ? Math.abs(Math.sin((cone.row % 1) * Math.PI)) * -4 : 0;
  const bumper = bumperAt(tier, game.time);
  const last = game.landed.at(-1);
  const name = who ? byId(who).name.toUpperCase() : '';
  const recentWin = last && !falling && game.time - last.at < 4 ? `${prizeLabel(last.prize)}!` : '';

  return (
    <GameShell
      ref={sceneRef}
      still={still}
      name="PINECONE PLINKO"
      tier={tier}
      meter={{
        label: `DROPS ${game.drops - game.dropsLeft}/${game.drops}`,
        value: (game.drops - game.dropsLeft) / game.drops,
      }}
      hint={phone.on ? PHONE.hint : 'SLIDE THE PINECONE, THEN DROP IT. EACH SLOT SHOWS ITS PRIZE.'}
      banner={!game.over && who && !playing(game.turns) ? `${name}, YOUR TURN` : null}
      hikers={hikers}
      word={(id) => (turnWord(game.turns, id) === 'PASSED' ? 'DONE' : turnWord(game.turns, id))}
      active={game.over ? undefined : who}
      extra={(id) =>
        id === who && !game.over ? (
          <Squares total={game.drops} lit={game.dropsLeft} label="drops left" />
        ) : null
      }
      onPointerDown={onDown}
      onPointerMove={onMove}
    >
      <Scene>
        <rect width={320} height={240} fill={g(8)} />
        {/* The trunk. */}
        <rect
          x={colX(0) - 16}
          y={34}
          width={colX(PP.slots - 1) - colX(0) + 32}
          height={SLOT_Y - 34 + 22}
          rx={4}
          fill={g(6)}
        />
        {/* The knots. */}
        {Array.from({ length: PP.rows }, (_, r) =>
          Array.from({ length: PP.slots + 1 }, (_, k) => {
            const c = k - 0.5 + ((r + 1) % 2) * 0.5;
            if (c < -0.25 || c > PP.slots - 0.75) return null;
            return (
              <circle key={`${r}-${k}`} cx={colX(c)} cy={rowY(r + 1) - 3} r={1.8} fill={g(2)} />
            );
          }),
        )}
        {bumper !== null && (
          <rect
            x={colX(bumper) - 9}
            y={rowY(BUMPER_ROW + 1) - 6}
            width={18}
            height={5}
            rx={2}
            fill={RED}
          />
        )}
        {/* The slots, each showing its prize; the bigger the prize, the darker its frame. */}
        {game.board.map((prize, slot) => {
          const hit = last?.slot === slot && !falling && game.time - last.at < 4;
          const blink = hit && Math.floor(game.time * 6) % 2 === 0;
          const frame = prize.size === 'big' ? g(0) : prize.size === 'medium' ? g(2) : g(4);
          return (
            <g key={slot}>
              <rect
                x={colX(slot) - PP.pegGap / 2 + 1}
                y={SLOT_Y}
                width={PP.pegGap - 2}
                height={16}
                rx={1.5}
                fill={blink ? g(6) : g(9)}
                stroke={frame}
                strokeWidth={prize.size === 'big' ? 1.6 : prize.size === 'medium' ? 1.1 : 0.7}
              />
              <SlotArt slot={prize} x={colX(slot)} y={SLOT_Y} />
            </g>
          );
        })}
        {/* The chute and the cone. */}
        <rect
          x={colX(2) - 10}
          y={26}
          width={colX(PP.slots - 3) - colX(2) + 20}
          height={6}
          rx={2}
          fill={g(3)}
        />
        {!falling && playing(game.turns) && game.dropsLeft > 0 && (
          <Cone x={colX(game.aim)} y={24} />
        )}
        {cone && <Cone x={colX(cone.col)} y={rowY(cone.row) - 6 + bounce} />}
        <text
          x={160}
          y={20}
          fontSize={6}
          textAnchor="middle"
          fill={g(1)}
          fontFamily="var(--font-pixel)"
        >
          {recentWin}
        </text>
      </Scene>
    </GameShell>
  );
}
