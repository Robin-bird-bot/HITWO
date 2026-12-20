import { createContext } from 'react';
import { DEFAULT_PLAYER_COLORS, type PlayerColorId } from '../../content/playerColors';

/** The spots' colors, for the list's IN PARTY tags and the phone's picked cards. */
export const SpotColorsContext = createContext<readonly PlayerColorId[]>(DEFAULT_PLAYER_COLORS);
