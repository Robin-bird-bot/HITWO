/**
 * The quick games' bottom bar (docs/design/18-minigames-quick.md, "Turns";
 * mockups in docs/mockups/minigames/quick-games/): each hiker's token, name
 * and state (NOW, WAITING, DONE, then PASSED or FAILED), and their squares
 * or jar. The active hiker's slot has a light frame. Scene units.
 *
 * Dec 6 (50-gallery-mode-fixes-and-new-looks.md, section 2): the hiker playing
 * now is leftmost, then those after them in turn order; a game whose strip
 * would clip passes `max` (BALANCE.minigameStrip.max) to show only 3.
 */
import { useState, type ReactNode } from 'react';
import type { MinigameHiker } from '../../../minigames/types';
import { useCoopActive } from '../coopPlay';
import { HikerToken } from '../HikerToken';
import { useHikerResults, useTurnSound } from '../sound';
import ui from '../gpsUi.module.css';
import hud from '../hud.module.css';
import styles from './Quick.module.css';
import { stripShown } from './strip';

export function TurnBar({
  hikers,
  word,
  active,
  lead,
  extra,
  max,
  outcome,
  waiting,
}: {
  /** In line order. */
  hikers: readonly MinigameHiker[];
  /** What the slot says under the name. */
  word(id: string): string;
  /** The hiker playing now (framed). */
  active?: string;
  /** Drawn in place of the token (Firefly Catch's jar). */
  lead?(id: string): ReactNode;
  /** Their squares, on the right of the slot. */
  extra?(id: string): ReactNode;
  /** Show only this many: the one playing and those next (where the strip clips). */
  max?: number;
  /**
   * How each hiker's part ended, when the words don't say PASSED or FAILED
   * (Fallen Branch's CUT and NOT CUT): its sound, and a fail's look.
   */
  outcome?(id: string): 'passed' | 'failed' | null;
  /** Pass and play (72, section 7.3): the other player's hikers, dimmed until their part. */
  waiting?(id: string): boolean;
}) {
  const ended = (id: string) => {
    if (outcome) return outcome(id);
    const w = word(id);
    return w === 'PASSED' ? 'passed' : w === 'FAILED' ? 'failed' : null;
  };
  // The next hiker's turn, and each hiker's part passing or failing.
  useTurnSound(active);
  // Pass and play (72, section 7.2): the device passes before the other player's first hiker.
  useCoopActive(active);
  useHikerResults(
    Object.fromEntries(hikers.map((h) => [h.id, ended(h.id)])),
    Object.fromEntries(hikers.map((h) => [h.id, h.voice])),
  );
  // The current hiker leads (Dec 6, 50 section 2), and between turns the
  // last one still does; cut to 3 where the game's strip would clip.
  const [last, setLast] = useState(active);
  if (active !== undefined && active !== last) setLast(active);
  const shown = stripShown(hikers, active ?? last, max);
  return (
    <div className={`${ui.box} ${hud.panel}`}>
      <span className={styles.slots}>
        {shown.map((h) => {
          const w = word(h.id);
          const failed = ended(h.id) === 'failed';
          return (
            <span
              key={h.id}
              className={styles.slot}
              data-active={h.id === active || undefined}
              data-failed={failed || undefined}
              data-waiting={waiting?.(h.id) || undefined}
            >
              {lead ? (
                lead(h.id)
              ) : (
                <HikerToken hiker={h} size={10} state={failed ? 'out' : undefined} />
              )}
              <span className={styles.slotWords}>
                <span className={styles.slotName}>{h.name.toUpperCase()}</span>
                <span className={styles.slotState}>{w}</span>
              </span>
              {extra && <span className={styles.slotExtra}>{extra(h.id)}</span>}
            </span>
          );
        })}
      </span>
    </div>
  );
}

/**
 * A row of squares: `lit` of `total` light (tries left, strikes left, a try
 * used), in the hiker's `color` when given (Incoming Bike!'s bikes dodged).
 */
export function Squares({
  total,
  lit,
  label,
  color,
}: {
  total: number;
  lit: number;
  label: string;
  color?: string;
}) {
  return (
    <span className={styles.squares} aria-label={label}>
      {Array.from({ length: total }, (_, k) => (
        <span
          key={k}
          data-on={k < lit || undefined}
          style={k < lit && color ? { background: color } : undefined}
        />
      ))}
    </span>
  );
}
