/**
 * The other players' hikers, faint, on the map everyone has
 * (96-online-movement-games.md, section 1): the game's own hiker in the
 * player's color, with the player's name small over it. They go under this
 * player's hiker, touch nothing and make no sound. SVG, in scene units.
 */
import type { ReactNode } from 'react';
import { BALANCE } from '../../config/balance';
import { ghostRows, type GhostSpot } from './ghostNames';
import type { Ghost } from '../../minigames/ghosts';
import { useOnlinePlay, type OnlinePlayer } from './onlinePlay';
import { useGhosts } from './useGhosts';

const G = BALANCE.online.minigames.ghost;

interface Draw {
  /** This player's own hiker now, if they're playing (the others are sent it). */
  mine: Ghost | null;
  /** Where a ghost's name goes in the scene (its bottom middle), or null when it's off the screen. */
  nameAt(g: Ghost): { x: number; y: number } | null;
  /** The game's own hiker, in this color. */
  draw(g: Ghost, color: string): ReactNode;
}

export function Ghosts({ mine, nameAt, draw }: Draw) {
  const play = useOnlinePlay();
  const seen = useGhosts(mine);
  if (!play?.oneMap) return null;
  return (
    <GhostMarks
      players={play.players.filter((p) => p.seat !== play.me && !play.gone.includes(p.seat))}
      seen={seen}
      nameAt={nameAt}
      draw={draw}
    />
  );
}

/** The ghosts of these players, wherever they're seen. */
export function GhostMarks({
  players,
  seen,
  nameAt,
  draw,
}: Omit<Draw, 'mine'> & {
  players: readonly OnlinePlayer[];
  seen: Readonly<Record<number, Ghost>>;
}) {
  const spots = players.flatMap(
    (player): (GhostSpot & { player: OnlinePlayer; ghost: Ghost })[] => {
      const ghost = seen[player.seat];
      const at = ghost && nameAt(ghost);
      return at ? [{ player, ghost, x: at.x, y: at.y }] : [];
    },
  );
  return (
    <g data-ghosts={spots.length}>
      {spots.map(({ player, ghost }) => (
        <g key={player.seat} opacity={G.opacity}>
          {draw(ghost, player.color)}
        </g>
      ))}
      {ghostRows(spots).map((y, k) => {
        const { player, x } = spots[k]!;
        return (
          <text
            key={player.seat}
            x={Math.round(x)}
            y={y}
            fontSize={5}
            textAnchor="middle"
            fill={player.color}
            stroke={player.light ? '#1d2820' : '#f4f8dc'}
            strokeWidth={1.4}
            strokeLinejoin="round"
            paintOrder="stroke"
            opacity={G.nameOpacity}
            fontFamily="var(--font-pixel)"
          >
            {player.name.toUpperCase()}
          </text>
        );
      })}
    </g>
  );
}

/** For a game drawn in HTML: the ghosts' own layer over its scene. */
export function GhostLayer({ children }: { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 320 240"
      width={320}
      height={240}
      style={{ position: 'absolute', left: 0, top: 0, pointerEvents: 'none' }}
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}
