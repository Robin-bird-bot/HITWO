/**
 * Device colors (55-medium-fixes-caps-and-the-shop.md, section 16.1): the
 * minigame GPS's shell and buttons, drawn in code. Trail Green is everyone's,
 * and it is today's TrailMate. Prices are in `BALANCE.cosmetics.devices.price`.
 *
 * Colors are CSS values.
 */

export type DeviceColorId = 'trailGreen' | 'safetyOrange' | 'glacier' | 'midnight' | 'prismatic';

export interface DeviceColor {
  id: DeviceColorId;
  name: string;
  /** The shell's top and bottom (a diagonal of several for Prismatic). */
  shell: readonly string[];
  /** The shell's dark lower edge. */
  edge: string;
  /** TRAILMATE under the screen. */
  brand: string;
  /** The knob's cap: its light, its color and its shade. */
  cap: readonly [string, string, string];
  /** The two small buttons. */
  button: string;
}

/** The device everyone has: today's TrailMate. */
export const DEFAULT_DEVICE: DeviceColorId = 'trailGreen';

export const DEVICE_COLORS: readonly DeviceColor[] = [
  {
    id: 'trailGreen',
    name: 'Trail Green',
    shell: ['#f6cb3a', '#e2a91e'],
    edge: 'rgba(120, 70, 0, 0.35)',
    brand: '#f2bd20',
    cap: ['#ffe27a', '#f2bd20', '#c68f10'],
    button: '#2b302d',
  },
  {
    id: 'safetyOrange',
    name: 'Safety Orange',
    shell: ['#ff8f3f', '#e5612a'],
    edge: 'rgba(120, 36, 0, 0.4)',
    brand: '#ff8f3f',
    cap: ['#ffc896', '#ff8f3f', '#c2511b'],
    button: '#4a2414',
  },
  {
    id: 'glacier',
    name: 'Glacier',
    shell: ['#d6f1fb', '#8fc6e2'],
    edge: 'rgba(30, 80, 112, 0.35)',
    brand: '#a6dcf2',
    cap: ['#f4fcff', '#a6dcf2', '#5f9fc0'],
    button: '#294452',
  },
  {
    id: 'midnight',
    name: 'Midnight',
    shell: ['#3e4a6a', '#1d2439'],
    edge: 'rgba(0, 0, 0, 0.5)',
    brand: '#93a6dc',
    cap: ['#cfd9ff', '#8195d6', '#46568f'],
    button: '#2a3352',
  },
  {
    id: 'prismatic',
    name: 'Prismatic',
    shell: ['#ffc4e4', '#d6c4ff', '#b4e8ff', '#c4f7d6', '#fff0b0'],
    edge: 'rgba(96, 64, 140, 0.32)',
    brand: '#e2c8ff',
    cap: ['#ffffff', '#d6c4ff', '#9a84e0'],
    button: '#4a3f6a',
  },
];

export const DEVICE_COLOR_BY_ID: Readonly<Record<DeviceColorId, DeviceColor>> = Object.fromEntries(
  DEVICE_COLORS.map((d) => [d.id, d]),
) as Record<DeviceColorId, DeviceColor>;

export const isDeviceColorId = (id: string): id is DeviceColorId => id in DEVICE_COLOR_BY_ID;
