/**
 * What the hike's phone layout gets from the game screen (70-phone-hike.md):
 * the same state, props and handlers as the computer's HUD, grouped by the
 * piece they're for.
 */
import type { ComponentProps, CSSProperties, ReactNode } from 'react';
import type { GameState, Hiker } from '../../engine';
import type { EncounterButtons } from '../game/EncounterButtons';
import type { BigDoneButton } from '../game/BigDoneButton';
import type { NextStepButton } from '../game/NextStepButton';
import type { MapControls } from '../map/MapControls';
import type { Point } from '../map/mapLayout';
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
  /** The ☰ menu: today's MenuButton's props (its drawer holds the same). */
  menu: ComponentProps<typeof MenuButton>;
  /** The party strip: today's party frames' props (they sit in a strip, not a column). */
  party: Omit<PartyFramesProps, 'top'>;
  /** The turn card, its bag drawer and END: today's SimpleTurn's props, less the hiker (`selected`). */
  turn: Omit<ComponentProps<typeof SimpleTurn>, 'hiker'>;
  /** The map tools: today's MapControls' props. */
  tools: ComponentProps<typeof MapControls>;
  /** The party chip: opens what the party level opens today. */
  onPartyLevel(): void;
  /** The Perfection tracker is on, and opening it. */
  tracker: boolean;
  onTracker(): void;
  /** Bumps on each tap on the map (a tile or nowhere): an open drawer closes. */
  mapTap: number;
  /** A window is open over the trail (not the small pack menus): an open drawer closes. */
  away: boolean;
  /** The action wheel is open: the map tools, the next step and the encounter buttons hide (section 8). */
  wheelOpen: boolean;
  /** A Trial's countdown chip (with the extra chips): open its details. */
  onTrial(uid: string): void;
  /** A tile's middle on the map, for the strip's glide. */
  centerOf(tileId: string): Point;
  /** The next step (READ THE INFOBOARD →…), when the game screen shows it. */
  next: Omit<ComponentProps<typeof NextStepButton>, 'phone'> | null;
  /** A co-op player with nothing left: the big DONE (97-co-op-changes.md, section 3.1). */
  done: Omit<ComponentProps<typeof BigDoneButton>, 'phone'> | null;
  /** The encounter buttons for the selected hiker, when the game screen shows them. */
  encounters: Omit<ComponentProps<typeof EncounterButtons>, 'phone'> | null;
  /** Black Diamond's party injuries, as an extra chip (null without the rule). */
  partyPlate(style: CSSProperties): ReactNode;
  /** Endless: the pass's best rows, for its chip. */
  endlessBest: number | null | undefined;
}
