/**
 * Who opens a hiker's Paths window (41-phase-12d.md, section 2). The hiker
 * select screen provides it; a card shows its PATHS button only inside it.
 */
import { createContext, useContext } from 'react';

export interface PathsOpener {
  open(hikerId: string): void;
}

export const PathsContext = createContext<PathsOpener | null>(null);

export const usePaths = (): PathsOpener | null => useContext(PathsContext);
