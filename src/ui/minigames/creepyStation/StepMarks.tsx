/**
 * The bears' steps seen, for a player with the sound off
 * (57-minigame-changes.md, section 1.1): on each step the hiker would hear,
 * a small pair of paw marks flashes at the edge of the screen toward the
 * bear (or the door it's heard through), as bright as the step would be
 * loud; at most a few at once. Drawn in screen units, over the station.
 * Shown only while the sound effects are off (`useStepsSilent`).
 */
import { BALANCE } from '../../../config/balance';
import type { CreepyState } from '../../../minigames/creepyStation/logic';
import { g } from '../../../minigames/greens';
import { sx, sy } from '../station/coords';
import { edgePoint } from './stepSense';

const S = BALANCE.minigames.creepyStation.steps;

/** One paw: a pad and three toes, pointing up (rotated by its mark). */
function Paw({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <ellipse cx={0} cy={0.6} rx={1.3} ry={1.1} />
      <circle cx={-1.2} cy={-1.1} r={0.5} />
      <circle cx={0} cy={-1.6} r={0.5} />
      <circle cx={1.2} cy={-1.1} r={0.5} />
    </g>
  );
}

/**
 * The marks of the steps of the last moment. `shift` is how far the station
 * is drawn moved (its camera), so the hiker's spot on screen is known.
 */
export function StepMarks({
  game,
  shift,
  reduced,
}: {
  game: Pick<CreepyState, 'steps' | 'time' | 'pos'>;
  shift: { x: number; y: number };
  reduced: boolean;
}) {
  const recent = game.steps
    .filter((st) => st.heard && game.time - st.at < S.markSec)
    .slice(-S.marksMost);
  if (!recent.length) return null;
  const me = { x: sx(game.pos.x) + shift.x, y: sy(game.pos.y) + shift.y };
  return (
    <g data-step-marks="" fill={g(9)} pointerEvents="none">
      {recent.map((st) => {
        const h = st.heard!;
        const angle = Math.atan2(h.from.y - game.pos.y, h.from.x - game.pos.x);
        const at = edgePoint(me, angle);
        // A flash that fades (held steady with reduced motion).
        const age = (game.time - st.at) / S.markSec;
        const fade = reduced ? 1 : 1 - age;
        const deg = (angle * 180) / Math.PI + 90;
        return (
          <g
            key={st.n}
            opacity={Math.max(0, Math.min(1, h.volume * fade))}
            transform={`translate(${at.x} ${at.y}) rotate(${deg})`}
          >
            <Paw x={-1.8} y={1.2} />
            <Paw x={1.8} y={-1.2} />
          </g>
        );
      })}
    </g>
  );
}
