/**
 * Pinecone Plinko on the GPS (47-opportunities-and-new-challenges.md,
 * section 6.4): a tree trunk full of knots over a row of slots. Slide the
 * pinecone along the chute (pointer, or ← →) and drop it (click, tap or
 * Space). It bounces down the knots into a slot; the edge slots are rare
 * and pay the most. From Tier IV a bumper slides along the middle row.
 */
import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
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
  slotKind,
  tick,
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

const PP = BALANCE.minigames.pineconePlinko;
const colX = (c: number) => 160 + (c - (PP.slots - 1) / 2) * PP.pegGap;
const rowY = (r: number) => PP.topY + r * PP.rowGap;
const SLOT_Y = rowY(PP.rows) + 4;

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
  const tier = tierOf(settings);
  const [game, setGame] = useState(() =>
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
      hint="SLIDE THE PINECONE, THEN DROP IT. THE EDGE SLOTS ARE RARE AND PAY THE MOST."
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
        {/* The slots. */}
        {Array.from({ length: PP.slots }, (_, slot) => {
          const kind = slotKind(slot);
          const hit = last?.slot === slot && !falling && game.time - last.at < 4;
          return (
            <g key={slot}>
              <rect
                x={colX(slot) - PP.pegGap / 2 + 1}
                y={SLOT_Y}
                width={PP.pegGap - 2}
                height={16}
                fill={hit ? g(9) : kind === 'big' ? g(1) : kind === 'medium' ? g(3) : g(5)}
              />
              <text
                x={colX(slot)}
                y={SLOT_Y + 10}
                fontSize={5}
                textAnchor="middle"
                fill={hit ? g(0) : kind === 'small' ? g(1) : g(8)}
                fontFamily="var(--font-pixel)"
              >
                {kind === 'big' ? '★' : kind === 'medium' ? '••' : '•'}
              </text>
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
