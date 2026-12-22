/**
 * Citro Tub's reel (82-woods-monster-citro-tub-and-fixes.md, section 2;
 * docs/mockups/dec22/citro-tub-reel.png): the REEL bar with your green zone
 * and the catch moving up and down it, the CATCH bar filling beside it, and
 * the small SNAP meter under them, which fills while the catch is out of the
 * green. It stands at the tub's right side, or at the left when the line is
 * down there, so the catch is never behind it.
 */
import { BALANCE } from '../../../config/balance';
import type { GoneFishinState } from '../../../minigames/goneFishin/logic';
import { g, RED } from '../../../minigames/greens';
import { BAR_H, inZone } from '../../../minigames/quick/zoneBar';

const GF = BALANCE.minigames.goneFishin;
/** The panel: its width, and where it stands on each side (scene x). */
const PANEL = { w: 37, right: 275, left: 8 } as const;
/** The bars' top and height on the scene (the bar's [150] units fit the tub's water). */
const TOP = 60;
const TALL = 106;
/** The line down past here (scene x) puts the reel on the left. */
const SWAP_X = 246;

/** The green zone and the catch bar: a clearer green than the GPS's own, from the mock-up. */
const ZONE = '#5e7a3a';
const ZONE_EDGE = '#2e4020';

const k = TALL / BAR_H;
/** A height on the bar, on the scene. */
const y = (v: number) => TOP + TALL - v * k;

function Word({ x, at, children }: { x: number; at: number; children: string }) {
  return (
    <text x={x} y={at} fontSize={4} textAnchor="middle" fill={g(1)} fontFamily="var(--font-pixel)">
      {children}
    </text>
  );
}

export function Reel({ game, waiting }: { game: GoneFishinState; waiting: boolean }) {
  const x = game.hookX > SWAP_X ? PANEL.left : PANEL.right;
  const inside = inZone(game);
  const bar = { x: x + 9, w: 15 };
  const fill = { x: x + 27, w: 5 };
  const mid = bar.x + bar.w / 2;
  const at = y(game.iconY);
  const snap = Math.min(1, game.outside / game.reel.snapSec);
  const line = inside ? g(0) : RED;
  return (
    <g data-reel>
      <rect x={x} y={GF.surface} width={PANEL.w} height={GF.bottom + 2 - GF.surface} fill={g(6)} />
      <Word x={mid} at={TOP - 3}>
        REEL
      </Word>
      <rect x={bar.x} y={TOP} width={bar.w} height={TALL} fill={g(8)} />
      {/* Your green zone. */}
      <rect
        x={bar.x + 0.5}
        y={y(game.zoneY + game.zoneH)}
        width={bar.w - 1}
        height={game.zoneH * k}
        fill={waiting ? g(5) : ZONE}
        stroke={ZONE_EDGE}
        strokeWidth={0.6}
      />
      <rect
        x={bar.x}
        y={TOP}
        width={bar.w}
        height={TALL}
        fill="none"
        stroke={g(1)}
        strokeWidth={1}
      />
      {/* The catch: a small bottle, or a small chest. */}
      {game.hooked?.kind === 'chest' ? (
        <g data-catch="chest">
          <rect
            x={mid - 5}
            y={at - 3.2}
            width={10}
            height={6.4}
            rx={0.8}
            fill={g(8)}
            stroke={line}
            strokeWidth={0.8}
          />
          <path d={`M${mid - 5} ${at - 0.6} h10`} stroke={line} strokeWidth={0.7} />
          <rect x={mid - 1} y={at - 1.4} width={2} height={2} fill={line} />
        </g>
      ) : (
        <g data-catch="bottle">
          <rect
            x={mid - 5.5}
            y={at - 2.2}
            width={8}
            height={4.4}
            rx={1}
            fill={g(8)}
            stroke={line}
            strokeWidth={0.8}
          />
          <rect x={mid + 2.6} y={at - 1.3} width={2.2} height={2.6} fill={line} />
          <rect x={mid + 4.6} y={at - 1.8} width={1.2} height={3.6} fill={line} />
        </g>
      )}
      {/* The catch bar. */}
      <rect x={fill.x} y={TOP} width={fill.w} height={TALL} fill={g(8)} />
      <rect
        x={fill.x}
        y={TOP + TALL * (1 - game.fill)}
        width={fill.w}
        height={TALL * game.fill}
        fill={ZONE}
      />
      <rect
        x={fill.x}
        y={TOP}
        width={fill.w}
        height={TALL}
        fill="none"
        stroke={g(1)}
        strokeWidth={0.8}
      />
      <Word x={mid - 3} at={TOP + TALL + 5}>
        SNAP
      </Word>
      <Word x={fill.x + 1.5} at={TOP + TALL + 5}>
        CATCH
      </Word>
      <rect
        x={bar.x - 2}
        y={TOP + TALL + 6}
        width={13}
        height={3}
        fill={g(8)}
        stroke={g(1)}
        strokeWidth={0.6}
      />
      <rect x={bar.x - 2} y={TOP + TALL + 6} width={13 * snap} height={3} fill={RED} />
    </g>
  );
}
