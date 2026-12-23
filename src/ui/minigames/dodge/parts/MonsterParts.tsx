/**
 * Drawing the Woods Monster's attacks (docs/design/12-minigames-dodge.md,
 * section 12; mockups 14, 15, 18 and 19): fire to the far wall in candle
 * flames (76, section 9.1; 84, section 5), the long arms, grasping hands and their cracks, candle wisps, rune
 * beams, rune circles in their colors (76, section 9.2) with their signs (82,
 * section 1.4) and Glare. Darkness is drawn by the Dodge screen itself, over
 * the box.
 */
import { BALANCE } from '../../../../config/balance';
import {
  type ArmPart,
  armAim,
  armAt,
  armGrabbing,
  blueFire,
  blueShape,
  candleAt,
  type FlamePart,
  flameBase,
  flameHeight,
  glareBeam,
  HAND,
  handUp,
  type RitualPart,
  type RuneColor,
  ritualDrawn,
  ritualRadius,
  starAt,
} from '../../../../minigames/dodge/attacks/monster';
import { outsideFront } from '../../../../minigames/dodge/shapes';
import { edges } from '../../../../minigames/dodge/geometry';
import { g, RED } from '../../../../minigames/greens';
import ui from '../../gpsUi.module.css';
import styles from '../Dodge.module.css';
import { Bang, Sprite } from './Bits';
import { RUNE_SIGNS, signPath, turned } from './runeSigns';
import { arcPath, art, deg, LIGHT, MID, pathOf, type DrawCtx, type DrawTable } from './drawTypes';

const D = BALANCE.minigames.dodge;

/** The rune circles' colors, in the game's palette (76, section 9.2; orange: 82, section 1.3). */
const RUNE_LOOK: Readonly<Record<RuneColor, string>> = {
  purple: '#b98cf0',
  red: '#e5624a',
  blue: '#6fb6ff',
  yellow: '#f2d25a',
  orange: '#f0913a',
};

/** The blue circle's fire and a circle's flash: a pale core. */
const CORE = '#eef5d0';

/**
 * The candle flame's frame now: `flame-1.png` and `flame-2.png`, swapping
 * (84-woods-monster-entrance-gift-and-song.md, section 5.3); one of them,
 * still, under reduced motion.
 */
export const flameFrame = (time: number, reduced: boolean): string =>
  !reduced && Math.floor(time / D.fire.frameSec) % 2 ? 'flame-2.png' : 'flame-1.png';

/** Three embers at a flame's base, along its floor, ceiling or wall. */
function embers(p: FlamePart, c: DrawCtx) {
  const b = flameBase(p, c.box);
  const on = c.reduced || Math.floor(c.time / 0.15) % 2 === 0;
  return (
    <g fill={LIGHT} opacity={on ? 0.9 : 0.5} data-embers>
      {[-1, 0, 1].map((k) => {
        const along = k * 3;
        const x = p.wall ? b.x + (p.wall === 'left' ? 2 : -2) : b.x + along;
        const y = p.wall ? b.y + along : b.y + (p.ceiling ? 2 : -2);
        return <rect key={k} x={x - 0.6} y={y - 0.6} width={1.2} height={1.2} />;
      })}
    </g>
  );
}

/** A circle's sign now: purple's vortex makes a quarter turn every so often (still under reduced motion). */
const signNow = (p: RitualPart, c: DrawCtx) =>
  turned(
    RUNE_SIGNS[p.color],
    p.color === 'purple' && !c.reduced
      ? Math.floor((c.time - p.activeAt) / D.ritual.sign.turnSec)
      : 0,
  );

/** A closed rune circle: a flash as it closes, then its color, fading as it goes. */
function closedCircle(p: RitualPart, c: DrawCtx) {
  const look = RUNE_LOOK[p.color];
  const r = ritualRadius(p, c.time);
  const fade = c.time <= p.endAt ? 1 : Math.max(0, 1 - (c.time - p.endAt) / 0.2);
  if (fade <= 0) return null;
  const flash = c.reduced ? 0 : Math.max(0, 1 - (c.time - p.activeAt) / 0.15);
  const ticks = Array.from({ length: p.runes * 2 }, (_, k) => {
    const a = -Math.PI / 2 + (k / (p.runes * 2)) * 2 * Math.PI;
    const x = p.cx + r * Math.cos(a);
    const y = p.cy + r * Math.sin(a);
    return `M${(x - 1.2).toFixed(2)} ${y.toFixed(2)}h2.4M${x.toFixed(2)} ${(y - 1.2).toFixed(2)}v2.4`;
  }).join('');
  return (
    <g opacity={fade} data-rune={p.color}>
      {/* Purple: a faint ring where it will grow to. */}
      {p.color === 'purple' && (
        <circle
          cx={p.cx}
          cy={p.cy}
          r={p.r * D.ritual.purple.grow}
          fill="none"
          stroke={look}
          strokeOpacity={0.3}
          strokeWidth={0.5}
        />
      )}
      <circle
        cx={p.cx}
        cy={p.cy}
        r={r}
        fill={look}
        fillOpacity={D.ritual.fill}
        stroke={look}
        strokeWidth={0.8}
      />
      <path d={ticks} stroke={look} strokeWidth={0.5} />
      {p.sign && (
        <path
          data-sign
          d={signPath(signNow(p, c), p.cx, p.cy)}
          fill={look}
          opacity={D.ritual.sign.opacity}
          shapeRendering="crispEdges"
        />
      )}
      {flash > 0 && <circle cx={p.cx} cy={p.cy} r={r} fill={CORE} opacity={0.8 * flash} />}
    </g>
  );
}

/**
 * A blue circle's fire: from the box's walls toward the circle, as tongues
 * pointing in, in the fire's pale green (the hit is everything up to their tips).
 */
function blueFlames(p: RitualPart, c: DrawCtx, share: number) {
  const shape = blueShape(p, c.box, share);
  if (shape.kind !== 'outside') return null;
  const n = 48;
  const at = (a: number, k: number) => {
    const q = outsideFront({ ...shape, in: k }, a);
    return `${q.x.toFixed(2)},${q.y.toFixed(2)}`;
  };
  const e = { l: c.left, r: c.right, t: c.top, b: c.bottom };
  const front = Array.from({ length: n }, (_, k) => at((k / n) * 2 * Math.PI, share));
  const region = `M${e.l} ${e.t}H${e.r}V${e.b}H${e.l}Z M${front.join(' L')}Z`;
  const flick = c.reduced ? 0 : Math.floor(c.time / D.fire.frameSec) % 2;
  return (
    <g data-blue-fire>
      <path d={region} fill={MID} fillRule="evenodd" opacity={0.75} />
      {Array.from({ length: n }, (_, k) => {
        const a = (k / n) * 2 * Math.PI;
        const d = Math.PI / n;
        // Tongues: from the wall, tips at the fire's front.
        const points = [at(a - d, 0), at(a + d, 0), at(a, share)].join(' ');
        return <polygon key={k} points={points} fill={(k + flick) % 2 ? LIGHT : CORE} />;
      })}
    </g>
  );
}

export const MONSTER_DRAW: DrawTable<
  'flame' | 'fireRows' | 'hand' | 'wisp' | 'beam' | 'ritual' | 'runeStar' | 'glare' | 'arm' | 'dark'
> = {
  flame: {
    svg(p, c) {
      // Embers where it'll rise, once it's next (84, section 5.3).
      return c.time < p.activeAt && c.time >= p.brightAt ? embers(p, c) : null;
    },
    over(p, c) {
      // A candle flame, stretched to the far wall: up from the floor, flipped
      // for the ceiling, on its side for the walls (84, section 5.3).
      const h = flameHeight(p, c.box, c.time);
      if (h < 0.5) return null;
      const b = flameBase(p, c.box);
      const turn = p.wall
        ? `rotate(${p.wall === 'left' ? 90 : -90}deg)`
        : p.ceiling
          ? 'rotate(180deg)'
          : undefined;
      return (
        <img
          className={`${ui.sprite} ${styles.part}`}
          src={art(flameFrame(c.time, c.reduced))}
          alt=""
          draggable={false}
          data-flame={p.wave}
          style={{
            left: b.x - b.w / 2,
            top: b.y - h,
            width: b.w,
            height: h,
            transform: turn,
            transformOrigin: '50% 100%',
          }}
        />
      );
    },
    warn(p, c) {
      // A "!" only at a burning column's (or row's) end; the next wave's dim until this one sinks.
      if (c.time >= p.activeAt) return null;
      const b = flameBase(p, c.box);
      const at = p.wall
        ? { x: p.wall === 'left' ? c.left - 7 : c.right + 7, y: b.y }
        : { x: b.x, y: p.ceiling ? c.top - 7 : c.bottom + 7 };
      return <Bang x={at.x} y={at.y} box={c.box} dim={c.time < p.brightAt} />;
    },
  },

  // The walls' waves, before their rows are picked: nothing to see.
  fireRows: {},

  hand: {
    svg(p, c) {
      // A crack in the ground where it'll burst up.
      if (c.time >= p.activeAt) return null;
      const y = p.y + HAND.below;
      return (
        <path
          d={`M${p.x - 6} ${y} l2.5 -1.2 l2 1.6 l2 -1.8 l2.2 1.4 l2.2 -1.1 l1.6 1.1`}
          fill="none"
          stroke={LIGHT}
          strokeWidth={0.7}
          opacity={0.6 + 0.4 * Math.abs(Math.sin(c.time * 12))}
        />
      );
    },
    over(p, c) {
      const up = handUp(p, c.time);
      if (up <= 0) return null;
      const bottom = p.y + HAND.below;
      return (
        <img
          className={`${ui.sprite} ${styles.part}`}
          src={art('hand.png')}
          alt=""
          draggable={false}
          style={{
            left: p.x - HAND.w / 2,
            top: bottom - HAND.h,
            width: HAND.w,
            height: HAND.h,
            transform: `scaleY(${up.toFixed(2)})`,
            transformOrigin: '50% 100%',
          }}
        />
      );
    },
  },

  wisp: {
    outside(p, c) {
      if (c.time < p.activeAt) return null;
      const fade = Math.max(0, Math.min(1, (p.until - c.time) / 0.5));
      return <Sprite file="wisp.png" x={p.x} y={p.y} w={7} h={7} opacity={fade} />;
    },
    warn(p, c) {
      // The candle flickers with a "!" before a wisp comes off it.
      if (c.time >= p.activeAt) return null;
      const candle = candleAt(p.candle, c.box);
      return (
        <>
          <span
            className={styles.glow}
            style={{
              left: candle.x - 5,
              top: candle.y - 5,
              opacity: c.reduced ? 0.8 : 0.4 + 0.6 * Math.abs(Math.sin(c.time * 14)),
            }}
          />
          <Bang x={candle.x} y={candle.y - 10} box={c.box} />
        </>
      );
    },
  },

  beam: {
    svg(p, c) {
      if (c.time < p.activeAt) {
        // The thin warning line, flashing.
        const on = c.reduced || Math.floor(c.time / 0.1) % 2 === 0;
        return (
          <line
            x1={p.x1}
            y1={p.y1}
            x2={p.x2}
            y2={p.y2}
            stroke={LIGHT}
            strokeWidth={0.5}
            opacity={on ? 0.9 : 0.4}
          />
        );
      }
      if (c.time > p.endAt + 0.1) return null;
      const fade = c.time <= p.endAt ? 1 : 1 - (c.time - p.endAt) / 0.1;
      return (
        <line
          x1={p.x1}
          y1={p.y1}
          x2={p.x2}
          y2={p.y2}
          stroke="#eef5d0"
          strokeWidth={p.half * 2}
          strokeLinecap="round"
          opacity={fade}
        />
      );
    },
  },

  ritual: {
    svg(p, c) {
      if (c.time >= p.activeAt) {
        // Blue's fire comes in from the walls over everything but its circle.
        const share = blueFire(p, c.time);
        return (
          <>
            {share !== null && blueFlames(p, c, share)}
            {closedCircle(p, c)}
          </>
        );
      }
      // The ring draws itself round.
      const drawn = ritualDrawn(p, c.time);
      const a0 = -Math.PI / 2;
      return (
        <path
          d={arcPath(p.cx, p.cy, p.r, a0, a0 + drawn * 2 * Math.PI * 0.999)}
          fill="none"
          stroke={LIGHT}
          strokeWidth={0.8}
        />
      );
    },
    over(p, c) {
      if (c.time >= p.activeAt) return null;
      const drawn = ritualDrawn(p, c.time);
      return Array.from({ length: p.runes }, (_, k) => {
        if (k / p.runes > drawn) return null;
        const a = -Math.PI / 2 + (k / p.runes) * 2 * Math.PI;
        return (
          <Sprite
            key={k}
            file="rune.png"
            x={p.cx + p.r * Math.cos(a)}
            y={p.cy + p.r * Math.sin(a)}
            w={9}
            h={9}
          />
        );
      });
    },
    warn(p, c) {
      // Blue: a "!" over it before the fire comes.
      if (p.bangAt === undefined || p.flamesAt === undefined) return null;
      if (c.time < p.bangAt || c.time >= p.flamesAt) return null;
      return <Bang x={p.cx} y={p.cy - p.r - 6} box={c.box} />;
    },
  },

  runeStar: {
    svg(p, c) {
      // Orange's glow faintly where they start before they fly in (82, section 1.3).
      const waiting = c.time < p.activeAt;
      if (c.time < p.warnAt || (waiting && p.inTo === undefined)) return null;
      const at = starAt(p, c.time);
      const r = p.r + 0.6;
      const pts = Array.from({ length: 8 }, (_, k) => {
        const a = (k * Math.PI) / 4 - Math.PI / 2;
        const len = k % 2 ? r * 0.4 : r;
        return `${(at.x + len * Math.cos(a)).toFixed(2)},${(at.y + len * Math.sin(a)).toFixed(2)}`;
      }).join(' ');
      return (
        <polygon
          points={pts}
          fill={p.inTo === undefined ? RUNE_LOOK.yellow : RUNE_LOOK.orange}
          opacity={waiting ? 0.45 : 1}
        />
      );
    },
  },

  glare: {
    svg(p, c) {
      // Inside the box: each beam a pale fill on the dark floor, with thin red edges.
      if (c.time < p.activeAt || c.time > p.activeAt + p.sweepSec) return null;
      return (
        <g>
          {([0, 1] as const).map((k) => {
            const beam = glareBeam(p, c.box, c.time, k);
            if (beam.kind !== 'triangle') return null;
            const pts = beam.points.map((q) => `${q.x.toFixed(2)},${q.y.toFixed(2)}`).join(' ');
            return (
              <polygon
                key={k}
                points={pts}
                fill={g(4)}
                fillOpacity={0.75 + Math.min(0.25, p.gaze)}
              />
            );
          })}
        </g>
      );
    },
    outside(p, c) {
      // The red edges, from his eyes (floating with his portrait) down to the floor.
      if (c.time < p.activeAt || c.time > p.activeAt + p.sweepSec) return null;
      return (
        <svg className={styles.full} viewBox="0 0 320 240" aria-hidden="true">
          {([0, 1] as const).map((k) => {
            const beam = glareBeam(p, c.box, c.time, k);
            if (beam.kind !== 'triangle') return null;
            const [eye, l, r] = beam.points;
            const from = { x: eye.x, y: eye.y + c.portraitDy };
            return (
              <g key={k} stroke={RED} strokeWidth={0.6}>
                <line x1={from.x} y1={from.y} x2={l.x} y2={l.y} />
                <line x1={from.x} y1={from.y} x2={r.x} y2={r.y} />
              </g>
            );
          })}
        </svg>
      );
    },
  },

  arm: {
    behind(p, c) {
      // The arm, dark outside the box (the box covers the rest), with its elbow knob and hand.
      if (c.time > p.endAt) return null;
      const a = armAt(p, c.time);
      const e = edges(c.box);
      const handIn = a.hand.x > e.left && a.hand.x < e.right && a.hand.y > e.top;
      return (
        <>
          <svg className={styles.full} viewBox="0 0 320 240" aria-hidden="true">
            <path
              d={pathOf([a.shoulder, a.elbow, a.hand])}
              stroke={g(1)}
              strokeWidth={D.arms.thickness}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
            <circle cx={a.elbow.x} cy={a.elbow.y} r={D.arms.thickness * 0.8} fill={g(1)} />
          </svg>
          {!handIn && armHand(p, c, false)}
        </>
      );
    },
    svg(p, c) {
      // Inside the box: the aim while it winds up, then the arm itself, light.
      if (c.time > p.endAt) return null;
      const aim = c.time < p.activeAt ? armAim(p, c.box) : null;
      const a = armAt(p, c.time);
      return (
        <g>
          {aim && (
            <line
              x1={aim.from.x}
              y1={aim.from.y}
              x2={aim.to.x}
              y2={aim.to.y}
              stroke={LIGHT}
              strokeWidth={0.8}
              strokeDasharray="0.8 5"
              strokeLinecap="round"
              opacity={0.7}
            />
          )}
          {c.time >= p.activeAt && (
            <>
              <path
                d={pathOf([a.shoulder, a.elbow, a.hand])}
                stroke={g(9)}
                strokeWidth={D.arms.thickness}
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
              <circle cx={a.elbow.x} cy={a.elbow.y} r={D.arms.thickness * 0.8} fill={g(9)} />
            </>
          )}
        </g>
      );
    },
    over(p, c) {
      if (c.time > p.endAt) return null;
      const a = armAt(p, c.time);
      const e = edges(c.box);
      const handIn = a.hand.x > e.left && a.hand.x < e.right && a.hand.y > e.top;
      return handIn ? armHand(p, c, true) : null;
    },
    warn(p, c) {
      // The "!" where the aim comes into the box.
      if (c.time >= p.activeAt || !p.target) return null;
      const top = edges(c.box).top;
      const d = { x: p.target.x - p.shoulder.x, y: p.target.y - p.shoulder.y };
      const x = d.y > 0 ? p.shoulder.x + ((top - p.shoulder.y) * d.x) / d.y : p.target.x;
      return <Bang x={x} y={top - 5} box={c.box} />;
    },
  },

  dark: {},
};

/** A long arm's hand: open, or closing as it grabs; turned toward the reach; light inside the box. */
function armHand(p: ArmPart, c: DrawCtx, light: boolean) {
  const a = armAt(p, c.time);
  const target = p.target ?? a.hand;
  const turn = deg(Math.atan2(-(target.x - a.shoulder.x), target.y - a.shoulder.y));
  const name = `monster-hand${armGrabbing(p, c.time) ? '-grab' : ''}${light ? '-light' : ''}.png`;
  return <Sprite file={name} x={a.hand.x} y={a.hand.y} w={21} h={27} turn={turn} />;
}
