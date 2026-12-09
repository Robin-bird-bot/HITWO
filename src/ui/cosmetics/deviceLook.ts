/**
 * Device colors as the minigame GPS wears them (55-medium-fixes-caps-and-the-shop.md,
 * section 16.1): which one a pass has on, and its look as CSS custom
 * properties for the shell, TRAILMATE, the knob's cap and the buttons.
 */
import type { CSSProperties } from 'react';
import { BALANCE } from '../../config/balance';
import {
  DEFAULT_DEVICE,
  DEVICE_COLOR_BY_ID,
  isDeviceColorId,
  type DeviceColor,
} from '../../content/deviceColors';
import { equippedKey, type Styled } from './equip';

/** The device color a pass has on: a bought one, or Trail Green. */
export function equippedDevice(pass: Styled | null | undefined): DeviceColor {
  const key = equippedKey(pass, 'device');
  return DEVICE_COLOR_BY_ID[key && isDeviceColorId(key) ? key : DEFAULT_DEVICE];
}

/** The shell's background: top to bottom, or a diagonal of several. */
export const shellOf = (d: DeviceColor): string =>
  d.shell.length > 2
    ? `linear-gradient(135deg, ${d.shell.join(', ')})`
    : `linear-gradient(180deg, ${d.shell[0]} 0%, ${d.shell[1]} 100%)`;

/**
 * The device's look for the GPS's CSS: `--shell`, `--shell-edge`,
 * `--brand`, `--cap` and `--button`, and the timings of Golden's gleam
 * (`--gleam-s`) and Nightmare's glow (`--breathe-s`; 58-hikers-unlocks-and-
 * crafters.md, section 17), which their `[data-device]` CSS draws. Trail
 * Green sets none: the GPS's own colors are today's.
 */
export function deviceVars(d: DeviceColor): CSSProperties {
  if (d.id === DEFAULT_DEVICE) return {};
  const [hi, mid, lo] = d.cap;
  const D = BALANCE.cosmetics.devices;
  return {
    '--shell': shellOf(d),
    '--shell-edge': d.edge,
    '--brand': d.brand,
    '--cap': `radial-gradient(circle at 35% 30%, ${hi}, ${mid} 60%, ${lo})`,
    '--button': d.button,
    ...(d.id === 'golden' ? { '--gleam-s': `${D.goldenGleamSec}s` } : {}),
    ...(d.id === 'nightmare' ? { '--breathe-s': `${D.nightmareBreatheSec}s` } : {}),
  } as CSSProperties;
}
