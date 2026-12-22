/**
 * Whether windows and panels here use what the player left: where they were
 * dragged, and which panels are shrunk. The booklet turns it off
 * (81-booklet-second-edition.md, section 11): its demos draw the hike's real
 * windows and panels, but each opens in its own place, at its full size, and
 * nothing done there is saved for the hike's.
 */
import { createContext } from 'react';

export const WindowMemory = createContext(true);
