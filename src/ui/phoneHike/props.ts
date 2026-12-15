/**
 * What the hike's phone layout gets from the game screen (70-phone-hike.md):
 * the same state, props and handlers as the computer's HUD, grouped by the
 * piece they're for. The stub uses a few; the rest are for the pieces to come.
 */
import type { ComponentProps } from 'react';
import type { GameState, Hiker } from '../../engine';
import type { MapControls } from '../map/MapControls';
import type { PartyFramesProps } from '../panels/PartyFrames';
import type { MenuButton } from '../panels/TopBar';
import type { SimpleTurn } from '../simple/SimpleTurn';

export interface PhoneHikeProps {
  state: GameState;
  /** Simple mode (the computer's Simple HUD). */
  simple: boolean;
  /** The selected hiker, if any. */
  selected: Hiker | null;
  /** The phone stage's width in stage px (its height is [440]). */
  stageWidth: number;
  /** The ☰ menu: today's MenuButton's props. */
  menu: ComponentProps<typeof MenuButton>;
  /** The party strip: today's party frames' props (they sit in a strip, not a column). */
  party: Omit<PartyFramesProps, 'top'>;
  /** The turn card and END: today's SimpleTurn's props, less the hiker (`selected`). */
  turn: Omit<ComponentProps<typeof SimpleTurn>, 'hiker'>;
  /** The map tools: today's MapControls' props. */
  tools: ComponentProps<typeof MapControls>;
  /** The party chip: opens what the party level opens today. */
  onPartyLevel(): void;
  /** The Perfection tracker is on, and opening it. */
  tracker: boolean;
  onTracker(): void;
}
