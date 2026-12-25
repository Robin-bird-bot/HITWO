/**
 * The screen every co-op game draws in (89-co-op-games.md): the 320 × 240
 * LCD, the HUD along the top (its name, the bar, the tier), a message for
 * everyone, and how it ended. Whatever's under the HUD is the game's own:
 * each device draws only its own player's view.
 */
import { forwardRef, type ReactNode } from 'react';
import type { MinigameHiker } from '../../../minigames/types';
import { TIER_LABELS, type Tier } from '../../../minigames/types';
import { Bar } from '../Bar';
import { PixelScreen } from '../PixelScreen';
import ui from '../gpsUi.module.css';
import hud from '../hud.module.css';
import { usePhoneHint } from '../phone/usePhoneInput';
import q from '../quick/Quick.module.css';
import type { ShellProps } from '../shell/GameShell';
import { HikerSprites } from '../shell/HikerFigure';
import styles from './CoopShell.module.css';

export const CoopShell = forwardRef<
  HTMLDivElement,
  Pick<
    ShellProps,
    | 'still'
    | 'name'
    | 'meter'
    | 'hint'
    | 'onPointerDown'
    | 'onPointerMove'
    | 'onPointerUp'
    | 'onPointerCancel'
  > & {
    tier: Tier;
    hikers: readonly MinigameHiker[];
    /** Something that just happened, for a moment. */
    toast?: string | null;
    /** Where it shows, from the top and the left (the middle), so it covers nothing that's read. */
    toastAt?: { x: number; y: number };
    /** How it ended: `ALL SORTED!`, `TIME’S UP`. */
    end?: string | null;
    /** Where that shows (its top), when the middle has something to see. */
    endAt?: number;
    children: ReactNode;
  }
>(function CoopShell(
  {
    still = false,
    name,
    tier,
    meter,
    hint,
    hikers,
    toast,
    toastAt,
    end,
    endAt,
    children,
    ...pointer
  },
  sceneRef,
) {
  // A phone's hint is in its left strip; on a computer the game places its own.
  usePhoneHint(hint);
  return (
    <PixelScreen ref={sceneRef} measure={!still}>
      <div className={q.play} onContextMenu={(e) => e.preventDefault()} {...pointer}>
        <HikerSprites hikers={hikers}>{children}</HikerSprites>
        <div className={`${ui.box} ${hud.name}`}>{name}</div>
        {meter && (
          <div className={`${ui.box} ${hud.meter}`}>
            <span className={styles.count}>{meter.label}</span>
            {meter.body ?? <Bar value={meter.value} live={meter.live} />}
          </div>
        )}
        <div className={`${ui.box} ${hud.tier}`}>TIER {TIER_LABELS[tier]}</div>
        {end ? (
          <div
            className={`${ui.box} ${styles.end}`}
            style={endAt === undefined ? undefined : { top: endAt }}
            role="status"
          >
            {end}
          </div>
        ) : (
          toast && (
            <div
              className={`${ui.box} ${styles.toast}`}
              style={toastAt && { left: toastAt.x, top: toastAt.y }}
              role="status"
            >
              {toast}
            </div>
          )
        )}
      </div>
    </PixelScreen>
  );
});
