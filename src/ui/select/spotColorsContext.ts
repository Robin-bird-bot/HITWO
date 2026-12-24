import { createContext, createElement, type ReactNode } from 'react';
import { DEFAULT_PLAYER_COLORS, type PlayerColorId } from '../../content/playerColors';

/** The spots' colors, for the list's IN PARTY tags and the phone's picked cards. */
export const SpotColorsContext = createContext<readonly PlayerColorId[]>(DEFAULT_PLAYER_COLORS);

/** Pass and play (72, section 2): each spot's player name, in place of `HIKER n`. */
export const SpotLabelsContext = createContext<readonly string[] | null>(null);

/**
 * Online (87-online-co-op.md, section 3): each spot's `{NAME} HAS THEM` when
 * it's another player's, for the list's cards; null outside online.
 */
export const TakenSpotsContext = createContext<readonly (string | null)[] | null>(null);

/** A player who has a hiker, for the card's chip. */
export interface WhoHasPlayer {
  name: string;
  colorId: PlayerColorId;
}

/**
 * Pass and play (74, section 1.3): the players who have each hiker, for the
 * chips on the cards; null outside pass and play.
 */
export const WhoHasContext = createContext<((id: string) => readonly WhoHasPlayer[]) | null>(null);

/** The spots' player names and who has each hiker, given to the list together. */
export function SpotInfo({
  labels,
  whoHas,
  taken = null,
  children,
}: {
  labels: readonly string[] | null;
  whoHas: ((id: string) => readonly WhoHasPlayer[]) | null;
  taken?: readonly (string | null)[] | null;
  children: ReactNode;
}) {
  return createElement(
    SpotLabelsContext.Provider,
    { value: labels },
    createElement(
      WhoHasContext.Provider,
      { value: whoHas },
      createElement(TakenSpotsContext.Provider, { value: taken }, children),
    ),
  );
}
