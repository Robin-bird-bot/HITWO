/**
 * How are you playing? (60-phone-controls.md, section 1), in the split look
 * (62-posters-covers-and-colors.md, section 3; mock-ups
 * docs/mockups/dec11/pick-split.png, pick-split-hover.png and
 * pick-split-phone.png): the first thing every launch, before Who's Hiking?
 * and its card deal.
 *
 * - **Two halves** over the Who's Hiking swirl, under a soft dark tint
 *   (darker at the sides): COMPUTER on the left, PHONE on the right, each
 *   with its pixel icon (`deviceIcons.ts`), its name, its small line and,
 *   for the last pick, a gold LAST TIME pill (the other half keeps an
 *   invisible one, so the names line up). Anywhere in a half picks it: each
 *   half is one button.
 * - **Between them:** a dashed line and a round OR.
 * - **Lit** (hovered, focused, or reached with the arrow keys): a soft light
 *   behind the half, its icon grows a little and lifts, and the other dims.
 * - **Enter or Space** picks the last pick (a focused half takes its own key).
 *
 * It isn't on the 1600 × 1000 stage: it fills the window at the window's own
 * size, so it reads on a phone, and held upright its halves stack, top and
 * bottom, with the line across.
 *
 * Picking sets Phone mode on or off. On an iPhone that first tap also wakes
 * the sound (Safari plays nothing before a tap).
 */
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { audio } from '../../audio/engine';
import { BALANCE } from '../../config/balance';
import { lastPick, setDevice, type Device } from '../app/device';
import { SelectBackground } from '../select/background/SelectBackground';
import styles from './DevicePick.module.css';
import { useUpright } from './heldUpright';
import { PICK_CHOICES, PICK_FOOT, pickKey } from './pickHalves';
import { PixelIcon } from './PixelIcon';

/** Is this key press on one of the halves? (No DOM types outside a browser.) */
const onButton = (target: EventTarget | null): boolean =>
  typeof HTMLButtonElement !== 'undefined' && target instanceof HTMLButtonElement;

const P = BALANCE.phone.pick;
/** A share as a CSS length in `unit` (`%`, `vh`, `vw`), to a hundredth. */
const css = (share: number, unit: string) => `${Math.round(share * 10000) / 100}${unit}`;

/** The look's numbers, for the stylesheet. */
const LOOK = {
  // The line's ends, as insets from the top and the bottom (held upright, the left and the right).
  '--line-start': css(P.lineFrom, '%'),
  '--line-end': css(1 - P.lineTo, '%'),
  '--dim': P.dim,
  '--grow': P.grow,
  '--lift': css(P.lift, 'vh'),
  '--up-icon-h': css(P.upright.iconHeight, 'vh'),
  '--up-icon-w': css(P.upright.iconWidth, 'vw'),
  '--up-name': css(P.upright.name, 'vw'),
  '--up-foot': css(P.upright.footRoom, 'vh'),
} as CSSProperties;

export function DevicePick({ onPicked }: { onPicked(device: Device): void }) {
  const last = lastPick();
  const upright = useUpright();
  const [hovered, setHovered] = useState<Device | null>(null);
  const [focused, setFocused] = useState<Device | null>(null);
  const halves = useRef<Partial<Record<Device, HTMLButtonElement | null>>>({});
  const lit = hovered ?? focused;

  const pick = (device: Device) => {
    // Inside the tap itself: Safari only lets sound start from a gesture.
    audio.unlock();
    setDevice(device);
    onPicked(device);
  };

  // The arrows move between the halves; Enter or Space picks the last pick.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const did = pickKey(e.key, last, onButton(e.target));
      if (!did) return;
      e.preventDefault();
      if ('pick' in did) pick(did.pick);
      else halves.current[did.light]?.focus();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div className={styles.screen} data-upright={upright || undefined} style={LOOK}>
      <SelectBackground preset="who" />
      <div className={styles.tint} />
      <div className={styles.halves} data-lit={lit ?? undefined}>
        {PICK_CHOICES.map((c) => (
          <button
            key={c.id}
            ref={(el) => {
              halves.current[c.id] = el;
            }}
            type="button"
            className={styles.half}
            aria-label={c.label}
            data-device={c.id}
            data-lit={lit === c.id || undefined}
            data-last={last === c.id || undefined}
            onClick={() => pick(c.id)}
            onPointerEnter={() => setHovered(c.id)}
            onPointerLeave={() => setHovered((h) => (h === c.id ? null : h))}
            onFocus={() => setFocused(c.id)}
            onBlur={() => setFocused((f) => (f === c.id ? null : f))}
          >
            <PixelIcon rows={c.pixels} className={styles.icon} />
            <b className={styles.name}>{c.name}</b>
            <span className={styles.sub}>{c.sub}</span>
            {/* Only the last pick's shows; the other keeps its place so the names line up. */}
            <i
              className={styles.lastTag}
              data-hidden={last !== c.id || undefined}
              aria-hidden={last !== c.id || undefined}
            >
              LAST TIME
            </i>
          </button>
        ))}
        <div className={styles.line} aria-hidden="true" />
        <div className={styles.or} aria-hidden="true">
          OR
        </div>
      </div>
      <p className={styles.foot}>{PICK_FOOT}</p>
    </div>
  );
}
