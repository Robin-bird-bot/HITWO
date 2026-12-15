/**
 * The encounter buttons (47-opportunities-and-new-challenges.md, section
 * 15.4): big parchment-cream buttons at the bottom middle of the map, in the
 * next-step button's shape but light with dark text, so they aren't taken
 * for "everyone has acted". They slide up when the hiker arrives (with a
 * soft click), sit just above the next-step button when it shows, and hide
 * while anything is open over the map. The turn panel's small Merchant,
 * Trader and Infoboard buttons stay.
 */
import { useEffect } from 'react';
import { sfx } from '../../audio/engine';
import { Icon } from '../icons/Icon';
import type { Encounter } from './encounters';
import styles from './EncounterButtons.module.css';

export function EncounterButtons({
  encounters,
  at,
  covered,
  raised,
  onPick,
  phone = false,
}: {
  encounters: readonly Encounter[];
  /** Where the hiker stands: a new tile slides them up again. */
  at: string;
  covered: boolean;
  /** The next-step button is showing: these sit just above it. */
  raised: boolean;
  onPick(e: Encounter): void;
  /** The hike's phone layout (70-phone-hike.md, section 3): 52 tall, filling the row it's put in. */
  phone?: boolean;
}) {
  const shown = !covered && encounters.length > 0;
  const key = `${at}:${encounters.map((e) => e.kind).join(',')}`;
  // A softer click as they arrive.
  useEffect(() => {
    if (shown) sfx('ui.click', { volume: 0.45 });
  }, [shown, key]);
  if (!shown) return null;
  return (
    <div
      key={key}
      className={styles.row}
      data-raised={raised || undefined}
      data-phone={phone || undefined}
    >
      {encounters.map((e) => (
        <button
          key={e.kind}
          type="button"
          className={styles.button}
          data-tut={`encounter-${e.kind}`}
          data-sound="ui.click"
          onClick={() => onPick(e)}
        >
          <Icon name={e.icon} size={phone ? 22 : 30} strokeWidth={2.25} />
          <b>{e.label}</b>
          <span className={styles.arrow} aria-hidden="true">
            →
          </span>
        </button>
      ))}
    </div>
  );
}
