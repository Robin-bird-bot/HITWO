/** Who's who in a co-op game's demo, in the pop-up online: the real players and their hikers (89, section 2). */
import { createContext } from 'react';
import type { SeatHikers } from '../../../minigames/coopGames/frame';

/** Null on one device: every hiker is a player of their own. */
export const CoopSeats = createContext<readonly SeatHikers[] | null>(null);
