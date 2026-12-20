/**
 * Pass and play without a hike (72-pass-and-play.md, section 7.4): the
 * Gallery's MORE SETTINGS, the Minigame testing tab and the debug page get a
 * PASS AND PLAY switch. On, two pretend players share the hikers: the first
 * two are player 1's, the rest player 2's, each player in their first
 * hiker's color. For trying the handoffs.
 */
import type { CoopTeams, Side } from './coop';
import type { MinigameHiker, MinigameSetting, MinigameSettings } from './types';

export const PASS_AND_PLAY: MinigameSetting = {
  kind: 'pick',
  id: 'passAndPlay',
  label: 'Pass and play',
  options: [
    { id: 'off', label: 'Off' },
    { id: 'on', label: 'On' },
  ],
  default: 'off',
  hint: 'Two pretend players, two hikers each.',
};

/** The pretend players' names. */
export const PRETEND_NAMES = ['Player 1', 'Player 2'] as const;

/** Whether the switch is on. */
export const passAndPlayOn = (settings: MinigameSettings): boolean =>
  settings[PASS_AND_PLAY.id] === 'on';

/** Two pretend players for the picked hikers (none with the switch off, or under 2 hikers). */
export function pretendTeams(
  hikers: readonly MinigameHiker[],
  settings: MinigameSettings,
): CoopTeams | undefined {
  if (!passAndPlayOn(settings) || hikers.length < 2) return undefined;
  const sideAt = (i: number): Side => (i < 2 ? 0 : 1);
  // Two hikers only: one each.
  const owners = Object.fromEntries(
    hikers.map((h, i) => [h.id, hikers.length === 2 ? (i as Side) : sideAt(i)]),
  );
  const colorOf = (side: Side) =>
    hikers.find((h) => owners[h.id] === side)?.color ?? hikers[0]!.color;
  return {
    owners,
    first: 0,
    players: [
      { name: PRETEND_NAMES[0], color: colorOf(0) },
      { name: PRETEND_NAMES[1], color: colorOf(1) },
    ],
  };
}

/** The hikers in their pretend player's color, as in a hike (a player's hikers share one). */
export function pretendHikers(
  hikers: readonly MinigameHiker[],
  teams: CoopTeams | undefined,
): MinigameHiker[] {
  if (!teams) return [...hikers];
  const lead = (side: Side) => hikers.find((h) => teams.owners[h.id] === side);
  return hikers.map((h) => {
    const l = lead(teams.owners[h.id] ?? 0) ?? h;
    const out: MinigameHiker = { ...h, color: l.color };
    if (l.colorId) out.colorId = l.colorId;
    else delete out.colorId;
    return out;
  });
}
