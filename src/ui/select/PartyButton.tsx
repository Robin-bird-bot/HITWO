/**
 * The lifted card's big button (69-hiker-select-tap-and-drag.md, section 2),
 * between ◂ TURN and TURN ▸, in the menu's button style: ADD TO PARTY, TAKE
 * OUT, or dimmed PARTY’S FULL (with "Take someone out first.") or "{NAME} IS
 * IN". Locked and WIP hikers have none (`button` null).
 */
import type { CSSProperties } from 'react';
import { ROSTER_BY_ID } from '../../content/roster';
import { Icon } from '../icons/Icon';
import type { IconName } from '../icons/paths';
import { hasThem } from '../online/onlineSelect';
import styles from './HikerSelect.module.css';
import {
  ADD_TO_PARTY,
  inWayWords,
  PARTY_FULL,
  spotsFullWords,
  TAKE_OUT,
  TAKE_SOMEONE_OUT,
  type LiftButton,
} from './liftButton';

/** Each button's words, small line, icon and color (the menu's greens and reds). */
function lookOf(button: NonNullable<LiftButton>): {
  label: string;
  line?: string;
  icon: IconName;
  color: string;
  dim: boolean;
} {
  switch (button.kind) {
    case 'add':
      return { label: ADD_TO_PARTY, icon: 'plus', color: '#2E7D6B', dim: false };
    case 'out':
      return { label: TAKE_OUT, icon: 'minus', color: '#B5533C', dim: false };
    case 'full':
      return {
        label: PARTY_FULL,
        line: TAKE_SOMEONE_OUT,
        icon: 'users',
        color: '#53636F',
        dim: true,
      };
    case 'spotsFull':
      return {
        label: spotsFullWords(button.player),
        line: TAKE_SOMEONE_OUT,
        icon: 'users',
        color: '#53636F',
        dim: true,
      };
    case 'theirs':
      return {
        label: hasThem(button.player),
        icon: 'users',
        color: '#53636F',
        dim: true,
      };
    case 'blocked':
      return {
        label: inWayWords(ROSTER_BY_ID.get(button.by)?.name ?? button.by),
        icon: 'users',
        color: '#53636F',
        dim: true,
      };
  }
}

export function PartyButton({
  button,
  minWidth,
  onAdd,
  onTakeOut,
}: {
  button: LiftButton;
  /** At least this wide (stage px): an easy thumb target. */
  minWidth: number;
  onAdd(): void;
  onTakeOut(): void;
}) {
  if (!button) return null;
  const look = lookOf(button);
  return (
    <button
      type="button"
      className={styles.partyButton}
      style={{ '--c': look.color, minWidth } as CSSProperties}
      disabled={look.dim}
      data-party-button={button.kind}
      // Its own sound: the double tap's add, or the ×'s take out.
      data-sound="none"
      onClick={button.kind === 'add' ? onAdd : button.kind === 'out' ? onTakeOut : undefined}
    >
      <span className={styles.partyIcon}>
        <Icon name={look.icon} size={26} strokeWidth={2.6} />
      </span>
      <span className={styles.partyWords}>
        <b>{look.label}</b>
        {look.line && <small>{look.line}</small>}
      </span>
    </button>
  );
}
