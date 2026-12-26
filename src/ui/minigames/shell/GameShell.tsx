/**
 * The frame the December 4 games share (47-opportunities-and-new-challenges.md):
 * the 320 × 240 pixel screen, the play area that takes the pointer, the
 * top HUD (name, a meter, the tier), the hint strip, the hand-off box
 * ("MOM, YOUR TURN") and the bottom bar of hikers. Each game draws its
 * scene as children, in scene units. On the phone layer the hint shows at
 * the top of the left strip instead (60-phone-controls.md, section 5).
 */
import { forwardRef, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { TIER_LABELS, type MinigameHiker, type Tier } from '../../../minigames/types';
import { Bar } from '../Bar';
import { PixelScreen } from '../PixelScreen';
import ui from '../gpsUi.module.css';
import hud from '../hud.module.css';
import q from '../quick/Quick.module.css';
import { TurnBar } from '../quick/TurnBar';
import { HikerSprites } from './HikerFigure';
import { usePhoneHint } from '../phone/usePhoneInput';

export interface ShellProps {
  still?: boolean;
  /** The game's name, top left. */
  name: string;
  tier: Tier;
  /**
   * The meter's words and its fill (0–1), top middle. `body` takes the bar's
   * place (Abandoned Ranger Station's strip of areas).
   */
  meter?: { label: ReactNode; value: number; live?: boolean; body?: ReactNode };
  hint?: string;
  /** "MOM, YOUR TURN" between hikers, or any other message in the middle. */
  banner?: string | null;
  hikers: readonly MinigameHiker[];
  word(id: string): string;
  active?: string;
  extra?(id: string): ReactNode;
  /** Pass and play (72, section 7.3): the other player's hikers, dimmed until their part. */
  waiting?(id: string): boolean;
  onPointerDown?(e: ReactPointerEvent): void;
  onPointerMove?(e: ReactPointerEvent): void;
  onPointerUp?(e: ReactPointerEvent): void;
  /** A cancelled finger (a phone's gestures tell it from a lift); `onPointerUp` when not given. */
  onPointerCancel?(e: ReactPointerEvent): void;
  /** Drawn over the HUD (buttons the player presses). */
  overlay?: ReactNode;
  children: ReactNode;
}

export const GameShell = forwardRef<HTMLDivElement, ShellProps>(function GameShell(
  {
    still = false,
    name,
    tier,
    meter,
    hint,
    banner,
    hikers,
    word,
    active,
    extra,
    waiting,
    onPointerDown,
    onPointerMove,
    onPointerUp,
    onPointerCancel = onPointerUp,
    overlay,
    children,
  },
  sceneRef,
) {
  const hintInStrip = usePhoneHint(hint);
  return (
    <PixelScreen ref={sceneRef} measure={!still}>
      <div
        className={q.play}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onContextMenu={(e) => e.preventDefault()}
      >
        <HikerSprites hikers={hikers}>{children}</HikerSprites>
        {banner && <span className={`${ui.box} ${q.handoff}`}>{banner}</span>}
        {hint && !hintInStrip && <p className={`${ui.muted} ${q.hint}`}>{hint}</p>}
        <div className={`${ui.box} ${hud.name}`}>{name}</div>
        {meter && (
          <div className={`${ui.box} ${hud.meter}`}>
            <span>{meter.label}</span>
            {meter.body ?? <Bar value={Math.max(0, Math.min(1, meter.value))} live={meter.live} />}
          </div>
        )}
        <div className={`${ui.box} ${hud.tier}`}>TIER {TIER_LABELS[tier]}</div>
        <TurnBar
          hikers={hikers}
          word={word}
          active={active}
          extra={extra}
          {...(waiting ? { waiting } : {})}
        />
        {overlay}
      </div>
    </PixelScreen>
  );
});

/** The scene as an SVG in scene units (320 × 240), under the HUD. */
export function Scene({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 320 240"
      width={320}
      height={240}
      style={{ position: 'absolute', left: 0, top: 0, overflow: 'hidden' }}
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}
