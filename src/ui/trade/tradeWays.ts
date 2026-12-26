/**
 * How a hiker's details, packs and the station's packs start a trade
 * (97-co-op-changes.md, section 5.1): given by the game screen, so nothing
 * between passes it down. Without it (a single player hike), nothing shows.
 */
import { createContext, useContext } from 'react';
import type { HikerId } from '../../engine';
import type { TradeThing } from './draft';

export interface TradeWays {
  /** Can this screen trade with this hiker: no (not another player's), out of reach, or yes. */
  reach(hikerId: HikerId): 'no' | 'far' | 'ok';
  /** Opens the window with them; `mine`: for this hiker of the player's; `thing`: already asked for. */
  open(theirs: HikerId, with_?: { mine?: HikerId; thing?: TradeThing }): void;
}

export const TradeWaysContext = createContext<TradeWays | null>(null);
export const useTradeWays = (): TradeWays | null => useContext(TradeWaysContext);
