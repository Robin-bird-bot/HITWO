/**
 * The screen the puzzle games of 98-new-games.md draw in (mock-ups
 * 98-sun-spark.png to 98-clear-the-trail.png): the 320 × 240 LCD, the HUD
 * along the top, and one thin strip along the foot, so the board gets the
 * rest. The foot says whose board it is and who's next, and has UNDO and
 * RESTART; on a phone those are in the right strip instead.
 */
import { forwardRef, type CSSProperties, type ReactNode } from 'react';
import type { MinigameHiker } from '../../../minigames/types';
import { TIER_LABELS, type Tier } from '../../../minigames/types';
import { Bar } from '../Bar';
import { useCoopActive } from '../coopPlay';
import { PixelScreen } from '../PixelScreen';
import ui from '../gpsUi.module.css';
import hud from '../hud.module.css';
import { usePhoneHint } from '../phone/usePhoneInput';
import q from '../quick/Quick.module.css';
import type { ShellProps } from '../shell/GameShell';
import { useHikerResults, useTurnSound } from '../sound';
import { useMinigameColors } from '../useMinigameColor';
import styles from './BankShell.module.css';

/** Something in the foot: words (with a hiker's dot), or a button. */
export interface FootItem {
  key: string;
  text: string;
  hiker?: MinigameHiker | undefined;
  /** Or a dot in a player's color (online). */
  color?: string | undefined;
  /** Framed: the one playing now. */
  lit?: boolean;
  /** A button: its key does the same. */
  onPress?: () => void;
  /** Or one that's held: told as it's pressed and let go. */
  onHold?: (on: boolean) => void;
  disabled?: boolean;
}

export const BankShell = forwardRef<
  HTMLDivElement,
  Pick<
    ShellProps,
    | 'still'
    | 'name'
    | 'meter'
    | 'hint'
    | 'banner'
    | 'onPointerDown'
    | 'onPointerMove'
    | 'onPointerUp'
    | 'onPointerCancel'
  > & {
    tier: Tier;
    hikers: readonly MinigameHiker[];
    /** The hiker playing now (none online, or once it's over). */
    active?: string | undefined;
    /** Each hiker's part, once it has ended. */
    results: Readonly<Record<string, boolean>>;
    foot: readonly FootItem[];
    /** Over the board's top: HERE'S HOW, while the answer plays. */
    note?: string | null;
    /** How the board ended, in the middle. */
    end?: string | null;
    onPointerLeave?: () => void;
    children: ReactNode;
  }
>(function BankShell(
  {
    still = false,
    name,
    tier,
    meter,
    hint,
    banner,
    hikers,
    active,
    results,
    foot,
    note,
    end,
    children,
    ...pointer
  },
  sceneRef,
) {
  // The hint is only for a phone's left strip: How to play says it on a computer.
  usePhoneHint(hint);
  useTurnSound(active);
  useCoopActive(active);
  useHikerResults(
    Object.fromEntries(
      hikers.map((h) => [h.id, h.id in results ? (results[h.id] ? 'passed' : 'failed') : null]),
    ),
    Object.fromEntries(hikers.map((h) => [h.id, h.voice])),
  );
  const colors = useMinigameColors(hikers);
  return (
    <PixelScreen ref={sceneRef} measure={!still}>
      <div className={q.play} onContextMenu={(e) => e.preventDefault()} {...pointer}>
        {children}
        <div className={`${ui.box} ${hud.name}`}>{name}</div>
        {meter && (
          <div className={`${ui.box} ${hud.meter}`}>
            <span className={styles.count}>{meter.label}</span>
            {meter.body ?? <Bar value={Math.max(0, Math.min(1, meter.value))} live={meter.live} />}
          </div>
        )}
        <div className={`${ui.box} ${hud.tier}`}>TIER {TIER_LABELS[tier]}</div>
        <div className={styles.foot}>
          {foot.map(({ key, text, hiker, color, lit, onPress, onHold, disabled }) =>
            onPress || onHold ? (
              <button
                key={key}
                type="button"
                className={ui.button}
                disabled={disabled}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onHold?.(true);
                }}
                onPointerUp={() => onHold?.(false)}
                onPointerLeave={() => onHold?.(false)}
                onPointerCancel={() => onHold?.(false)}
                onClick={(e) => {
                  // (So SPACE doesn't press it again.)
                  e.currentTarget.blur();
                  onPress?.();
                }}
              >
                {text}
              </button>
            ) : (
              <span
                key={key}
                className={ui.box}
                data-lit={lit || undefined}
                style={{ '--c': hiker ? colors[hiker.id] : color } as CSSProperties}
              >
                {(hiker || color) && <i />}
                {text}
              </span>
            ),
          )}
        </div>
        {banner && <span className={`${ui.box} ${q.handoff}`}>{banner}</span>}
        {note && <div className={`${ui.box} ${styles.note}`}>{note}</div>}
        {end && (
          <div className={`${ui.box} ${styles.end}`} role="status">
            {end}
          </div>
        )}
      </div>
    </PixelScreen>
  );
});
