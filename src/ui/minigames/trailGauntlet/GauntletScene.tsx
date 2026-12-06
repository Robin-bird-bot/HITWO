/**
 * Trail Gauntlet's scene in pixel art (50-gallery-mode-fixes-and-new-looks.md,
 * section 10; mock-up `docs/mockups/dec6/trail-gauntlet/jump.png`), in scene
 * units: the ribbon banner with the big word and its timer, the games' row,
 * and each little game on the forest trail. The layout is in `art.ts`.
 */
import { BALANCE } from '../../../config/balance';
import { LCD_GREENS } from '../../../minigames/palette';
import { playing } from '../../../minigames/quick/turns';
import { needle, type GauntletState, type Kind } from '../../../minigames/trailGauntlet/logic';
import type { MinigameHiker } from '../../../minigames/types';
import { PixelHiker, PixelSprite } from '../shell/PixelSprite';
import { ellipseRows, lineCells } from '../shell/pixelShapes';
import { hikerColors } from '../shell/pixelSprites';
import {
  ACORN,
  ACORN_COLORS,
  BEE,
  BEE_ABOVE_FEET,
  BEE_COLORS,
  BEE_W,
  BERRY,
  BERRY_COLORS,
  BERRY_Y,
  BOWL,
  BUSH_XS,
  CLIMB_TOP_Y,
  comingX,
  COMPASS,
  DODGE_LANES,
  DODGE_X,
  DUCKING,
  FLY,
  FLY_COLORS,
  FLY_H,
  FLY_W,
  JUMP_LIFT,
  LAYER,
  ODD_BERRY,
  ROPE_X,
  ROW_WORD,
  ROW_Y,
  rowPanels,
  shownTime,
  STAND,
  SWAT_SPOTS,
  TIMER,
  WATCH_X,
  WORD,
  wordFontSize,
} from './art';

const G = LCD_GREENS;
const TG = BALANCE.minigames.trailGauntlet;
const PIXELATED = { imageRendering: 'pixelated' } as const;
const FONT = 'var(--font-pixel)';

function Img({ href, x, y, w, h }: { href: string; x: number; y: number; w: number; h: number }) {
  return <image href={href} x={x} y={y} width={w} height={h} style={PIXELATED} />;
}

/**
 * The ribbon banner (the mock-up's): the big word in it, and its timer under
 * it running down from full (`left`, 0–1). The word may be another color
 * (MISSED! is red).
 */
export function GauntletBanner({
  word,
  left,
  color = G[9]!,
}: {
  word: string;
  left: number;
  color?: string;
}) {
  const b = LAYER.banner;
  const fill = Math.round(TIMER.w * Math.max(0, Math.min(1, left)));
  const size = wordFontSize(word);
  return (
    <g data-banner={word}>
      <Img href={b.href} x={b.x} y={b.y} w={b.w} h={b.h} />
      {word && (
        <text
          x={WORD.x}
          y={WORD.y + size * 0.42}
          fontSize={size}
          textAnchor="middle"
          fill={color}
          fontFamily={FONT}
        >
          {word}
        </text>
      )}
      {fill > 0 && (
        <rect
          data-timer={fill}
          x={TIMER.x}
          y={TIMER.y}
          width={fill}
          height={TIMER.h}
          fill={G[3]}
          shapeRendering="crispEdges"
        />
      )}
    </g>
  );
}

/** The run's games across the bottom of the scene: done, the one now (dark), and those to come. */
export function GamesRow({ order, index }: { order: readonly Kind[]; index: number }) {
  return (
    <g>
      {rowPanels(order.length, index).map(({ x, kind }, k) => (
        <g key={k} data-panel={kind}>
          <Img href={LAYER.panel[kind]} x={x} y={ROW_Y} w={LAYER.panel.w} h={LAYER.panel.h} />
          <text
            x={x + LAYER.panel.w / 2}
            y={ROW_Y + 8.3}
            fontSize={3.6}
            textAnchor="middle"
            fill={kind === 'next' ? G[4] : G[9]}
            fontFamily={FONT}
          >
            {ROW_WORD[order[k]!]}
          </text>
        </g>
      ))}
    </g>
  );
}

/** A hiker's shadow on the ground, their feet at `feet` (the mock-up's, 17 × 5). */
function Shadow({ x, feet = STAND.y + 31 }: { x: number; feet?: number }) {
  return <PixelSprite art={ellipseRows(17, 5)} colors={{ f: G[5] }} x={x} y={feet - 2} />;
}

/** A line of pixels, `w` square, from (x0, y0) to (x1, y1). */
function PixelLine({
  x0,
  y0,
  x1,
  y1,
  w,
  color,
}: {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  w: number;
  color: string;
}) {
  return (
    <g shapeRendering="crispEdges">
      {lineCells(x0, y0, x1, y1).map(([x, y]) => (
        <rect key={`${x},${y}`} x={x} y={y} width={w} height={w} fill={color} />
      ))}
    </g>
  );
}

/**
 * The little game being played, on the trail. While its word shows, only
 * the setting (the hiker, the compass, the bushes…); its pieces come in as
 * it starts. `motion` off (Reduced Motion, or a still): no buzzing, flapping
 * or rolling.
 */
export function MicroScene({
  game,
  hiker,
  motion,
}: {
  game: GauntletState;
  hiker?: MinigameHiker;
  motion: boolean;
}) {
  const m = game.micro;
  const stage = playing(game.turns) ? game.stage : 'prompt';
  const t = shownTime(m, stage, game.stageTime);
  const pieces = stage !== 'prompt';
  const won = stage === 'result' ? game.won : null;
  const frame = motion ? Math.floor(game.time * 12) : 0;
  const stand = (x: number, armUp = false) =>
    hiker && (
      <g>
        <Shadow x={x} />
        <PixelHiker hiker={hiker} x={x} y={STAND.y} armUp={armUp} />
      </g>
    );

  switch (m.kind) {
    case 'swat': {
      const [fx, fy] = SWAT_SPOTS[m.spot]!;
      const jitter = motion ? Math.round(Math.sin(game.time * 40) * 1.5) : 0;
      return (
        <g data-game="swat">
          {stand(WATCH_X, won === true)}
          {SWAT_SPOTS.map(([x, y], k) => (
            <text
              key={k}
              x={x}
              y={y + 18}
              fontSize={7}
              textAnchor="middle"
              fill={G[3]}
              fontFamily={FONT}
            >
              {['↑', '→', '↓', '←'][k]}
            </text>
          ))}
          {/* Swatted, it's gone. */}
          {pieces && won !== true && (
            <PixelSprite
              art={FLY[frame % 2]!}
              colors={FLY_COLORS}
              x={fx - FLY_W + jitter}
              y={fy - FLY_H}
              scale={2}
            />
          )}
        </g>
      );
    }
    case 'catch': {
      // The hat is held up on the hiker's raised hand, its middle at `hat`.
      const hx = Math.round(m.hat) - 16;
      const inBowl = STAND.y - 12;
      let ax = m.x;
      let ay = 64 + (inBowl - 64) * Math.min(1, t / (m.sec * 0.85));
      if (won === true) {
        ax = m.hat;
        ay = inBowl;
      } else if (won === false) {
        ay = Math.min(STAND.y + 20, inBowl + (t - m.sec) * 160);
      }
      return (
        <g data-game="catch">
          {hiker && (
            <g>
              <Shadow x={hx} />
              <PixelHiker hiker={hiker} x={hx} y={STAND.y} armUp />
              <PixelSprite
                art={BOWL}
                colors={{ o: G[1], c: hiker.color }}
                x={hx + 10}
                y={STAND.y - 2}
              />
            </g>
          )}
          {pieces && (
            <PixelSprite
              art={ACORN}
              colors={ACORN_COLORS}
              x={Math.round(ax) - 4}
              y={Math.round(ay)}
            />
          )}
        </g>
      );
    }
    case 'jump': {
      const air = pieces && t < m.airUntil;
      const k = air ? 1 - (m.airUntil - t) / 0.5 : 0;
      const lift = air ? Math.round(Math.sin(Math.PI * k) * JUMP_LIFT) : 0;
      const lx = Math.round(comingX(m, t, STAND.x + 7)) - 6;
      return (
        <g data-game="jump">
          <Shadow x={STAND.x} />
          {pieces && (
            <Img
              href={LAYER.log.frames[frame % LAYER.log.frames.length]!}
              x={lx}
              y={144}
              w={LAYER.log.w}
              h={LAYER.log.h}
            />
          )}
          {hiker && <PixelHiker hiker={hiker} x={STAND.x} y={STAND.y - lift} armUp={air} />}
          {air && k < 0.6 && (
            <g shapeRendering="crispEdges">
              {[0, 1, 2].map((i) => (
                <rect
                  key={i}
                  x={STAND.x + 4 + i * 4}
                  y={146 + (i % 2) * 2}
                  width={1}
                  height={1}
                  fill={G[9]}
                />
              ))}
            </g>
          )}
        </g>
      );
    }
    case 'duck': {
      const ducking = pieces && t < m.airUntil;
      const bx = Math.round(comingX(m, t, STAND.x + 7)) - 2;
      return (
        <g data-game="duck">
          <Shadow x={STAND.x} />
          {hiker &&
            (ducking ? (
              <PixelSprite
                art={DUCKING}
                colors={hikerColors(hiker.color)}
                x={STAND.x}
                y={STAND.y}
              />
            ) : (
              <PixelHiker hiker={hiker} x={STAND.x} y={STAND.y} />
            ))}
          {pieces && (
            <Img href={LAYER.branch.href} x={bx} y={121} w={LAYER.branch.w} h={LAYER.branch.h} />
          )}
        </g>
      );
    }
    case 'stop': {
      // Not stopped by the end: it stops where it was.
      const deg = needle(m, stage === 'result' && m.stopped === null ? m.sec : t);
      const a = (deg * Math.PI) / 180;
      const { x, y } = COMPASS;
      const c = LAYER.compass;
      return (
        <g data-game="stop">
          {stand(WATCH_X)}
          <Img href={c.href} x={c.x} y={c.y} w={c.w} h={c.h} />
          <text x={x} y={93} fontSize={6} textAnchor="middle" fill={G[1]} fontFamily={FONT}>
            N
          </text>
          <PixelLine
            x0={x}
            y0={y}
            x1={x - Math.sin(a) * COMPASS.tail}
            y1={y + Math.cos(a) * COMPASS.tail}
            w={2}
            color={G[5]!}
          />
          <PixelLine
            x0={x}
            y0={y}
            x1={x + Math.sin(a) * COMPASS.needle}
            y1={y - Math.cos(a) * COMPASS.needle}
            w={2}
            color={G[0]!}
          />
          <rect x={x - 1} y={y - 1} width={4} height={4} fill={G[1]} shapeRendering="crispEdges" />
        </g>
      );
    }
    case 'mash': {
      const need = TG.mash[game.tier];
      const up = Math.min(m.presses, need) / need;
      const r = LAYER.rope;
      return (
        <g data-game="mash">
          <Img href={r.href} x={r.x} y={r.y} w={r.w} h={r.h} />
          {hiker && (
            <PixelHiker
              hiker={hiker}
              x={ROPE_X - 13}
              y={Math.round(STAND.y - up * (STAND.y - CLIMB_TOP_Y))}
              armUp
            />
          )}
        </g>
      );
    }
    case 'pick': {
      const bush = LAYER.bush;
      return (
        <g data-game="pick">
          {stand(WATCH_X)}
          {BUSH_XS.map((x, k) => (
            <g key={k}>
              <Img href={bush.href} x={x - 15} y={BERRY_Y - 9} w={bush.w} h={bush.h} />
              {pieces && (
                <PixelSprite
                  art={k === m.spot ? ODD_BERRY : BERRY}
                  colors={BERRY_COLORS}
                  x={x - 4}
                  y={BERRY_Y - 4}
                />
              )}
              <text x={x} y={162} fontSize={7} textAnchor="middle" fill={G[3]} fontFamily={FONT}>
                {['←', '↓', '→'][k]}
              </text>
            </g>
          ))}
        </g>
      );
    }
    case 'dodge': {
      const feet = DODGE_LANES[m.lane]!;
      const bx = Math.round(comingX(m, t, DODGE_X + 7)) - Math.floor(BEE_W / 2);
      const by = DODGE_LANES[m.spot]! - BEE_ABOVE_FEET - 4;
      return (
        <g data-game="dodge">
          <g shapeRendering="crispEdges">
            {DODGE_LANES.map((y) =>
              Array.from({ length: 47 }, (_, k) => (
                <rect key={`${y}-${k}`} x={20 + k * 6} y={y} width={2} height={1} fill={G[5]} />
              )),
            )}
          </g>
          {hiker && (
            <g>
              <Shadow x={DODGE_X} feet={feet} />
              <PixelHiker hiker={hiker} x={DODGE_X} y={feet - 31} />
            </g>
          )}
          {pieces && <PixelSprite art={BEE[frame % 2]!} colors={BEE_COLORS} x={bx} y={by} />}
        </g>
      );
    }
  }
}
