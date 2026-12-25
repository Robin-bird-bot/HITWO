/**
 * The four look settings of the UI overhaul (35-ui-overhaul.md, section 1),
 * remembered on this device like the packing look. Changing one takes effect
 * the next time that screen opens.
 *
 * - **Actions:** the wheel over the hiker (the default), or the side grid.
 * - **Scavenge reveal:** deal and flip (the default), or brush the covers away.
 * - **Crafting look:** Paper (the default), or the TrailMate handheld.
 * - **Loading screen:** the Runner (the default, Claude's idea), or the Node wheel.
 * - **Night light** (39-phase-12c.md, #17): Lanterns (the default), Headlamps
 *   or Red headlamps.
 * - **Trail map look** (54-difficulty-storm-and-food.md, section 5.3): How
 *   Hard?'s map, Painted (the default), Bold or Bold color.
 * - **Injury flash** (59-injuries-slots-and-black-diamond.md, section 1): On
 *   (the default) or Off.
 *
 * A look can have its own default with Lighter effects on: Weather effects is
 * Light then (68-hike-lag-and-crashes.md, section 3). The value in effect is
 * the player's pick when there is one, else that default, else the usual one;
 * Settings lights the value in effect.
 */
import { useLighter } from './device';
import {
  deviceSetting,
  useDeviceSetting,
  useStoredSetting,
  type DeviceSetting,
} from './deviceSetting';

export type ActionsLook = 'wheel' | 'grid';
export type ScavengeReveal = 'deal' | 'brush';
export type CraftingLook = 'paper' | 'trailmate';
export type LoadingLook = 'runner' | 'nodeWheel';
export type NightLight = 'lanterns' | 'headlamps' | 'red';
export type WeatherEffects = 'full' | 'light' | 'off';
export type TrailMapLook = 'painted' | 'bold' | 'boldColor';

export const ACTIONS_SETTING = deviceSetting<ActionsLook>(
  'hike-in-the-woods/actions-look',
  ['wheel', 'grid'],
  'wheel',
);
export const SCAVENGE_REVEAL_SETTING = deviceSetting<ScavengeReveal>(
  'hike-in-the-woods/scavenge-reveal',
  ['deal', 'brush'],
  'deal',
);
export const CRAFTING_LOOK_SETTING = deviceSetting<CraftingLook>(
  'hike-in-the-woods/crafting-look',
  ['paper', 'trailmate'],
  'paper',
);
export const LOADING_LOOK_SETTING = deviceSetting<LoadingLook>(
  'hike-in-the-woods/loading-look',
  ['runner', 'nodeWheel'],
  'runner',
);

export const NIGHT_LIGHT_SETTING = deviceSetting<NightLight>(
  'hike-in-the-woods/night-light',
  ['lanterns', 'headlamps', 'red'],
  'lanterns',
);

/**
 * Jump scares (48-hikers-games-and-gallery.md, section 7): the bear's lunge,
 * claws and sting in Abandoned Ranger Station. Off, the bear's face shows
 * still with only a roar. On by default.
 */
export type JumpScares = 'on' | 'off';
export const JUMP_SCARES_SETTING = deviceSetting<JumpScares>(
  'hike-in-the-woods/jump-scares',
  ['on', 'off'],
  'on',
);
export const useJumpScares = (): boolean => useDeviceSetting(JUMP_SCARES_SETTING) === 'on';

/**
 * The injury flash (59-injuries-slots-and-black-diamond.md, section 1): a red
 * flash and a strip when a hiker is hurt. On by default.
 */
export type InjuryFlash = 'on' | 'off';
export const INJURY_FLASH_SETTING = deviceSetting<InjuryFlash>(
  'hike-in-the-woods/injury-flash',
  ['on', 'off'],
  'on',
);
export const useInjuryFlash = (): boolean => useDeviceSetting(INJURY_FLASH_SETTING) === 'on';

/**
 * Weather on the map (41-phase-12d.md, section 6): Full by default, and Light
 * with Lighter effects on (68-hike-lag-and-crashes.md, section 3).
 */
export const WEATHER_EFFECTS_SETTING = deviceSetting<WeatherEffects>(
  'hike-in-the-woods/weather-effects',
  ['full', 'light', 'off'],
  'full',
);

/** How Hard?'s trail map (54, section 5.3): Painted by default. */
export const TRAIL_MAP_LOOK_SETTING = deviceSetting<TrailMapLook>(
  'hike-in-the-woods/trail-map-look',
  ['painted', 'bold', 'boldColor'],
  'painted',
);

export const useActionsLook = (): ActionsLook => useDeviceSetting(ACTIONS_SETTING);
export const useNightLight = (): NightLight => useDeviceSetting(NIGHT_LIGHT_SETTING);
export const useScavengeReveal = (): ScavengeReveal => useDeviceSetting(SCAVENGE_REVEAL_SETTING);
export const useCraftingLook = (): CraftingLook => useDeviceSetting(CRAFTING_LOOK_SETTING);
export const useLoadingLook = (): LoadingLook => useDeviceSetting(LOADING_LOOK_SETTING);
export const useTrailMapLook = (): TrailMapLook => useDeviceSetting(TRAIL_MAP_LOOK_SETTING);

interface Choice<T extends string> {
  id: T;
  label: string;
  text: string;
}

/** One setting in the ☰ menu: its name, where it's stored, and its choices. */
export interface LookSetting<T extends string> {
  name: string;
  setting: DeviceSetting<T>;
  /** Its default with Lighter effects on, when that differs (68, section 3). */
  lighterDefault?: T;
  choices: readonly Choice<T>[];
}

/** The value in effect: the player's pick, else the Lighter effects default when it's on, else the usual default. */
export function lookInEffect<T extends string>(
  look: Pick<LookSetting<T>, 'setting' | 'lighterDefault'>,
  stored: T | undefined,
  lighter: boolean,
): T {
  if (stored !== undefined) return stored;
  if (lighter && look.lighterDefault !== undefined) return look.lighterDefault;
  return look.setting.fallback;
}

/** A look's value in effect, re-rendering when the pick or Lighter effects change. */
export function useLook<T extends string>(look: LookSetting<T>): T {
  const stored = useStoredSetting(look.setting);
  return lookInEffect(look, stored, useLighter());
}

const WEATHER_EFFECTS_LOOK = {
  name: 'Weather effects',
  setting: WEATHER_EFFECTS_SETTING,
  lighterDefault: 'light',
  choices: [
    { id: 'full', label: 'Full', text: 'Rain, snow, wind and heat play on the map.' },
    { id: 'light', label: 'Light', text: 'Half as much, and no heat shimmer.' },
    { id: 'off', label: 'Off', text: 'No weather on the map.' },
  ],
} satisfies LookSetting<WeatherEffects>;

/** Weather effects in effect: the player's pick, else Light with Lighter effects on, else Full. */
export const useWeatherEffects = (): WeatherEffects => useLook(WEATHER_EFFECTS_LOOK);

export const LOOK_SETTINGS = [
  {
    name: 'Actions',
    setting: ACTIONS_SETTING,
    choices: [
      { id: 'wheel', label: 'Wheel', text: 'Round buttons pop up over the hiker.' },
      { id: 'grid', label: 'Side grid', text: 'The buttons sit on the right, under the tile.' },
    ],
  } satisfies LookSetting<ActionsLook>,
  {
    name: 'Scavenge reveal',
    setting: SCAVENGE_REVEAL_SETTING,
    choices: [
      { id: 'deal', label: 'Deal and flip', text: 'Cards are dealt face down. Click to flip.' },
      { id: 'brush', label: 'Brush', text: 'Brush leaves, pebbles, grass or stone off each card.' },
    ],
  } satisfies LookSetting<ScavengeReveal>,
  {
    name: 'Crafting look',
    setting: CRAFTING_LOOK_SETTING,
    choices: [
      { id: 'paper', label: 'Paper', text: 'A workbench over a recipe book.' },
      { id: 'trailmate', label: 'TrailMate', text: 'The same, on the yellow handheld.' },
    ],
  } satisfies LookSetting<CraftingLook>,
  {
    name: 'Loading screen',
    setting: LOADING_LOOK_SETTING,
    choices: [
      { id: 'runner', label: 'Runner', text: 'A little hiker runs and hops along.' },
      { id: 'nodeWheel', label: 'Node wheel', text: 'The four nodes circle, with trail photos.' },
    ],
  } satisfies LookSetting<LoadingLook>,
  {
    name: 'Night light',
    setting: NIGHT_LIGHT_SETTING,
    choices: [
      { id: 'lanterns', label: 'Lanterns', text: 'One lantern on each tile with hikers.' },
      { id: 'headlamps', label: 'Headlamps', text: 'Each hiker’s beam follows the pointer.' },
      { id: 'red', label: 'Red headlamps', text: 'The same, in red, like real night mode.' },
    ],
  } satisfies LookSetting<NightLight>,
  WEATHER_EFFECTS_LOOK,
  {
    name: 'Trail map look',
    setting: TRAIL_MAP_LOOK_SETTING,
    choices: [
      { id: 'painted', label: 'Painted', text: 'Shaded hills, woods and a snowy peak.' },
      { id: 'bold', label: 'Bold', text: 'Flat shapes and fine contour lines, in browns.' },
      { id: 'boldColor', label: 'Bold color', text: 'The same flat shapes, in color.' },
    ],
  } satisfies LookSetting<TrailMapLook>,
  {
    name: 'Injury flash',
    setting: INJURY_FLASH_SETTING,
    choices: [
      { id: 'on', label: 'On', text: 'A red flash and a strip when a hiker is hurt.' },
      { id: 'off', label: 'Off', text: 'A red flash and a strip when a hiker is hurt.' },
    ],
  } satisfies LookSetting<InjuryFlash>,
] as const;
