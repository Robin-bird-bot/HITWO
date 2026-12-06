/**
 * Hiker Dice's pieces in the new look (50-gallery-mode-fixes-and-new-looks.md,
 * section 10; mock-ups in docs/mockups/dec6/hiker-dice/), in scene units:
 * the face row, the die on the picnic table, the ROLL panel, the hiker's pot
 * tray and the wipe out. PNG layers for the parts that don't change, pixel
 * sprites for the rest, and SVG text.
 */
import { memo } from 'react';
import { asset } from '../../../config/assets';
import { BALANCE } from '../../../config/balance';
import { g, RED } from '../../../minigames/greens';
import {
  FACES,
  potIcons,
  type FaceState,
  type HikerDiceState,
  type PrizeFace,
  type PotIcon,
} from '../../../minigames/hikerDice/logic';
import { MISTAKE_RED_DARK, WIPE_OUT_PURPLE as PUR } from '../../../minigames/palette';
import type { Tier } from '../../../minigames/types';
import { PixelSprite } from '../shell/PixelSprite';
import { pixelDigits, pixelEllipse, pixelRRect } from '../shell/pixelShapes';
import type { PixelColors } from '../shell/pixelSprites';
import {
  ART,
  BOX_LOOK,
  boxLook,
  DIE,
  DIE_BOX,
  DIE_FACE,
  dieWords,
  faceIcon,
  faceLabel,
  FLY_TO,
  ICON,
  nextRedIn,
  PANEL,
  panelPips,
  rollNumber,
  rollsTowardRed,
  ROW,
  SHADOW_BOX,
  TIMES,
  TRAY,
  TRAY_BOX,
  traySlots,
  type IconName,
  type LineTone,
} from './hikerDiceLook';

const HD = BALANCE.minigames.hikerDice;
const Sprite = memo(PixelSprite);
const FONT = 'var(--font-pixel)';

/** A label's font size: `size`, or smaller to fit `width` (the pixel font is 0.504 em a letter). */
const fitSize = (s: string, size: number, width: number): number =>
  Math.min(size, width / ((s.length - 1) * 0.504 + 0.432));

/** A crisp PNG layer at its spot. */
function Layer({ href, x, y, w, h }: { href: string; x: number; y: number; w: number; h: number }) {
  return (
    <image
      href={href}
      x={x}
      y={y}
      width={w}
      height={h}
      preserveAspectRatio="none"
      style={{ imageRendering: 'pixelated' }}
    />
  );
}

/** The parts that don't change: the sky and lanterns, the planks, the LUCKIER–RISKIER strip, the ROLL panel. */
export function DiceBackdrop() {
  return <Layer href={ART.bg} x={0} y={0} w={320} h={240} />;
}

const digitColors = new Map<string, PixelColors>();
/** `{ d: color }` for pixel digits, the same object for the same color. */
function digitsIn(c: string): PixelColors {
  let colors = digitColors.get(c);
  if (!colors) {
    colors = { d: c };
    digitColors.set(c, colors);
  }
  return colors;
}

/** One of the mock-ups' icons around (cx, cy), as hd.py's `icon()` places it. ×2 can say ×4. */
export const DiceIcon = memo(function DiceIcon({
  name,
  cx,
  cy,
  colors,
  times = 2,
}: {
  name: IconName;
  cx: number;
  cy: number;
  colors: PixelColors;
  times?: number;
}) {
  if (name === 'x2') {
    const a = colors.a ?? g(1);
    return (
      <>
        <Sprite art={TIMES} colors={colors} x={cx - 7} y={cy - 1} />
        <Sprite art={pixelDigits(String(times), true)} colors={digitsIn(a)} x={cx + 1} y={cy - 4} />
      </>
    );
  }
  const rows = ICON[name];
  const w = Math.max(...rows.map((r) => r.length));
  return (
    <Sprite
      art={rows}
      colors={colors}
      x={cx - Math.floor(w / 2)}
      y={cy - Math.floor(rows.length / 2)}
    />
  );
});

const FRAME = { o: g(0) };

/** One face's box: its picture and label, lit (dark, with a black frame) when the die is on it. */
const FaceBox = memo(function FaceBox({
  k,
  state,
  lit,
  tier,
}: {
  k: number;
  state: FaceState;
  lit: boolean;
  tier: Tier;
}) {
  const face = FACES[k]!;
  const x = ROW.x0 + k * (ROW.w + ROW.gap);
  const look = BOX_LOOK[boxLook(state, lit)];
  const label = faceLabel(face, state, tier);
  return (
    <g>
      <Sprite art={pixelRRect(ROW.w, ROW.h, 3)} colors={look.box} x={x} y={ROW.y} />
      {lit && (
        <>
          <Sprite
            art={pixelRRect(ROW.w + 4, ROW.h + 4, 4, false)}
            colors={FRAME}
            x={x - 2}
            y={ROW.y - 2}
          />
          <Sprite
            art={pixelRRect(ROW.w + 2, ROW.h + 2, 4, false)}
            colors={FRAME}
            x={x - 1}
            y={ROW.y - 1}
          />
        </>
      )}
      <DiceIcon
        name={faceIcon(face, state)}
        cx={x + Math.floor(ROW.w / 2)}
        cy={ROW.y + 12}
        colors={look.icon}
      />
      <text
        x={x + ROW.w / 2}
        y={ROW.y + 28}
        fontSize={fitSize(label, 4.4, 21)}
        textAnchor="middle"
        fill={look.label}
        fontFamily={FONT}
      >
        {label}
      </text>
    </g>
  );
});

/** The six faces across the top, luckiest on the left, and LUCKIER–RISKIER under them. */
export function FaceRow({
  faces,
  lit,
  tier,
}: {
  faces: readonly FaceState[];
  lit: number | null;
  tier: Tier;
}) {
  return (
    <g>
      {FACES.map((f, k) => (
        <FaceBox key={f} k={k} state={faces[k] ?? 'prize'} lit={lit === k} tier={tier} />
      ))}
      <text x={18} y={67.5} fontSize={3.9} fill={g(3)} fontFamily={FONT}>
        LUCKIER
      </text>
      <text
        x={302}
        y={67.5}
        fontSize={3.9}
        textAnchor="end"
        fill={MISTAKE_RED_DARK}
        fontFamily={FONT}
      >
        RISKIER
      </text>
    </g>
  );
}

/** Puffs of dust around the die where it lands (hd.py's scene), from its front's corner. */
const DUST: readonly (readonly [number, number])[] = [
  [-8, 30],
  [-11, 27],
  [44, 28],
  [47, 25],
  [-6, 34],
  [46, 33],
];

/** The face the die shows: the one flashing past as it tumbles (none with Reduced Motion), or where it landed. */
function dieShows(game: HikerDiceState, reduced: boolean): number | null {
  if (game.phase === 'rolling') {
    return reduced ? null : Math.floor(game.phaseTime * 14) % FACES.length;
  }
  return game.face;
}

/** The 3D die on the picnic table: it hops and flashes faces as it tumbles, then shows where it landed. */
export function Die({ game, reduced }: { game: HikerDiceState; reduced: boolean }) {
  const rolling = game.phase === 'rolling';
  const k = rolling ? Math.min(1, game.phaseTime / HD.tumbleSec) : 1;
  const moving = rolling && !reduced;
  const hop = moving ? -Math.round(Math.abs(Math.sin(k * Math.PI * 3)) * 10 * (1 - k)) : 0;
  const shake = moving ? Math.round(Math.sin(game.phaseTime * 40) * 2 * (1 - k)) : 0;
  const showing = dieShows(game, reduced);
  const state: FaceState = showing === null ? 'prize' : (game.faces[showing] ?? 'prize');
  const look = BOX_LOOK[state === 'prize' ? 'prize' : state];
  // Dust where it landed, for a moment.
  const dust = (game.phase === 'landed' || game.phase === 'bust') && game.phaseTime < 0.5;
  return (
    <g>
      {/* The shadow stays on the table while the die hops. */}
      <Layer
        href={ART.shadow}
        x={SHADOW_BOX.x}
        y={SHADOW_BOX.y}
        w={SHADOW_BOX.w}
        h={SHADOW_BOX.h}
      />
      <g transform={hop || shake ? `translate(${shake} ${hop})` : undefined}>
        <Layer href={ART.die[state]} x={DIE_BOX.x} y={DIE_BOX.y} w={DIE_BOX.w} h={DIE_BOX.h} />
        {showing === null ? (
          <text
            x={DIE.x + DIE.s / 2 + 0.5}
            y={DIE.y + DIE.s / 2 + 5}
            fontSize={14}
            textAnchor="middle"
            fill={g(1)}
            fontFamily={FONT}
          >
            ?
          </text>
        ) : (
          <DiceIcon
            name={faceIcon(FACES[showing]!, state)}
            cx={DIE_FACE.x}
            cy={DIE_FACE.y}
            colors={look.icon}
          />
        )}
      </g>
      {dust && (
        <g fill={g(8)} shapeRendering="crispEdges">
          {DUST.map(([dx, dy]) => (
            <rect key={`${dx},${dy}`} x={DIE.x + dx} y={DIE.y + dy} width={2} height={2} />
          ))}
        </g>
      )}
    </g>
  );
}

const PIP_LIT = { f: RED, o: MISTAKE_RED_DARK };
const PIP_OFF = { o: g(5) };

/** The ROLL panel: ROLL n, NEXT RED IN n, and a pip for each roll toward the next red. */
export function RollPanel({ game }: { game: HikerDiceState }) {
  const { xs, size } = panelPips(game.rollsPerRed);
  const lit = rollsTowardRed(game);
  const cx = PANEL.x + PANEL.w / 2;
  return (
    <g>
      <text
        x={cx}
        y={PANEL.y + 11.5}
        fontSize={4.9}
        textAnchor="middle"
        fill={g(9)}
        fontFamily={FONT}
      >
        ROLL {rollNumber(game)}
      </text>
      <text
        x={cx}
        y={PANEL.y + 26}
        fontSize={3.95}
        textAnchor="middle"
        fill={g(2)}
        fontFamily={FONT}
      >
        NEXT RED IN {nextRedIn(game)}
      </text>
      {xs.map((x, k) => (
        <Sprite
          key={k}
          art={pixelRRect(size, size, 2, k < lit)}
          colors={k < lit ? PIP_LIT : PIP_OFF}
          x={x}
          y={PANEL.y + 30 + Math.floor((10 - size) / 2)}
        />
      ))}
    </g>
  );
}

const SLOT = { f: g(8), o: g(2) };
const BADGE = { f: g(1), o: g(0) };
const BADGE_ICON = { a: g(9) };
const SPARKLES: readonly (readonly [number, number])[] = [
  [-1, 3],
  [41, 4],
  [40, 19],
  [0, 18],
];

/** One prize in the tray: its icon (a resource shows which), and how many. */
const TraySlot = memo(function TraySlot({ p, x, w }: { p: PotIcon; x: number; w: number }) {
  const y = TRAY.y;
  return (
    <g>
      <Sprite art={pixelRRect(w, 18, 2)} colors={SLOT} x={x} y={y + 5} />
      {p.resource ? (
        <Layer
          href={asset(`resources-green/${p.resource}.png`)}
          x={x + 4}
          y={y + 8}
          w={12}
          h={12}
        />
      ) : (
        <DiceIcon name={p.face} cx={x + 10} cy={y + 14} colors={BOX_LOOK.prize.icon} />
      )}
      <text x={x + w - 8} y={y + 18} fontSize={5.6} textAnchor="end" fill={g(1)} fontFamily={FONT}>
        ×{p.n}
      </text>
    </g>
  );
});

/**
 * The pot tray: {HIKER}'S POT on its tab; the prizes in the pot, and ×2 NEXT
 * while a double waits. A bust or a wipe out says what was lost instead.
 */
export function PotTray({ game, name }: { game: HikerDiceState; name: string }) {
  const icons = potIcons(game.wiped ? undefined : game.pot);
  const badge = !game.wiped && game.multiplier > 1;
  const { xs, w, badgeX } = traySlots(icons.length, badge);
  const words = dieWords(game, name).tray;
  return (
    <g>
      <Layer href={ART.tray} x={TRAY_BOX.x} y={TRAY_BOX.y} w={TRAY_BOX.w} h={TRAY_BOX.h} />
      <text
        x={TRAY.x + 35}
        y={TRAY.y - 1}
        fontSize={4.1}
        textAnchor="middle"
        fill={g(9)}
        fontFamily={FONT}
      >
        {name}&apos;S POT
      </text>
      {words ? (
        <text
          x={160}
          y={TRAY.y + 17}
          fontSize={4.8}
          textAnchor="middle"
          fill={g(8)}
          fontFamily={FONT}
        >
          {words}
        </text>
      ) : (
        <>
          {icons.map((p, k) => (
            <TraySlot key={`${p.face}${p.resource ?? ''}`} p={p} x={xs[k]!} w={w} />
          ))}
          {badge && (
            <g>
              <Sprite art={pixelRRect(40, 18, 2)} colors={BADGE} x={badgeX} y={TRAY.y + 5} />
              <DiceIcon
                name="x2"
                cx={badgeX + 11}
                cy={TRAY.y + 14}
                colors={BADGE_ICON}
                times={game.multiplier}
              />
              <g fill={g(9)} shapeRendering="crispEdges">
                {SPARKLES.map(([dx, dy]) => (
                  <rect
                    key={`${dx},${dy}`}
                    x={badgeX + dx}
                    y={TRAY.y + dy + 2}
                    width={1}
                    height={1}
                  />
                ))}
              </g>
              <text
                x={badgeX + 29}
                y={TRAY.y + 17.5}
                fontSize={3.9}
                textAnchor="middle"
                fill={g(9)}
                fontFamily={FONT}
              >
                NEXT
              </text>
            </g>
          )}
        </>
      )}
    </g>
  );
}

const WAVE_OUTER = { o: PUR.light };
const WAVE_INNER = { o: PUR.mid };
const FLYING = { a: PUR.dark, b: PUR.light, c: PUR.light };

/** The wipe out's purple shockwave: two rings spreading from the die (under the tray). */
export function Shockwave({ k }: { k: number }) {
  const outer = Math.round(10 + 36 * k);
  return (
    <g>
      <Ring r={outer} colors={WAVE_OUTER} />
      <Ring r={Math.round((outer * 38) / 46)} colors={WAVE_INNER} />
    </g>
  );
}

/** One ring: hd.py's `ellipse(160 - r, 128 - r // 2, 160 + r, 128 + r // 2)`, outline only. */
function Ring({ r, colors }: { r: number; colors: PixelColors }) {
  const ry = Math.floor(r / 2);
  return (
    <Sprite
      art={pixelEllipse(2 * r + 1, 2 * ry + 1, false)}
      colors={colors}
      x={160 - r}
      y={128 - ry}
    />
  );
}

/** Everyone's lost prizes flying off the table in purple, with streaks behind them. */
export function FlyingPrizes({ faces, k }: { faces: readonly PrizeFace[]; k: number }) {
  return (
    <g>
      {faces.map((f) => {
        const to = FLY_TO[f];
        const x = Math.round(DIE_FACE.x + (to.x - DIE_FACE.x) * k);
        const y = Math.round(DIE_FACE.y + (to.y - DIE_FACE.y) * k);
        const dir = to.x < 160 ? 1 : -1;
        return (
          <g key={f}>
            <DiceIcon name={f} cx={x} cy={y} colors={FLYING} />
            <g fill={PUR.light} shapeRendering="crispEdges">
              {[0, 1, 2].map((s) => (
                <rect key={s} x={x + (8 + s * 4) * dir} y={y + 2 + s} width={3} height={1} />
              ))}
            </g>
          </g>
        );
      })}
    </g>
  );
}

/** The line's colors, size and baseline: WIPE OUT! and BUST! big, as in the mock-up. */
const LINE_LOOK: Readonly<
  Record<LineTone, { fill: string; stroke: string; size: number; y: number }>
> = {
  prize: { fill: g(1), stroke: g(8), size: 7.6, y: 97 },
  bust: { fill: RED, stroke: MISTAKE_RED_DARK, size: 11.4, y: 98 },
  wipe: { fill: PUR.mid, stroke: PUR.dark, size: 11.4, y: 98 },
  plain: { fill: g(1), stroke: g(8), size: 4.8, y: 97 },
};

/** The words over the die: "+2 ENERGY!", "BUST!", "WIPE OUT!". */
export function DieLine({ game, name }: { game: HikerDiceState; name: string }) {
  const { line, tone } = dieWords(game, name);
  if (!line) return null;
  const look = LINE_LOOK[tone];
  return (
    <text
      x={160}
      y={look.y}
      fontSize={line.length > 12 ? 4.8 : look.size}
      textAnchor="middle"
      fill={look.fill}
      stroke={look.stroke}
      strokeWidth={0.8}
      paintOrder="stroke"
      fontFamily={FONT}
    >
      {line}
    </text>
  );
}
