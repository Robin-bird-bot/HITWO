/**
 * Custom's minigame helpers (56-custom-black-diamond-and-shop.md, sections
 * 2.6 and 9.7), on top of a challenge's prepared settings. Pure.
 *
 * - **Slower Minigames:** the runner's clock runs at [0.8]
 *   (`BALANCE.custom.effects.slowerClock`). The settings carry the speed
 *   (`custom.speedFactor`); the play stage gives it to every game as its
 *   clock (`ui/minigames/gameClock.ts`), so time limits, speeds and spawn
 *   timers all run slower.
 * - **Extra Heart:** every game that counts hearts, lives or strikes gives
 *   [1] more. Where the game has Prepare's own +1 (a heart, try, strike or
 *   bite for a hiker, or a guess or try for the party), it goes through that
 *   lever (`LIFE_LEVERS`); the other games read `custom.extraLives`
 *   themselves (`READS_EXTRA_LIVES`). `NO_LIVES` lists the games with none,
 *   and why. `customMods.test.ts` checks every game in the catalog is in
 *   one of the three.
 */
import { BALANCE } from '../config/balance';
import type { CustomRules } from '../engine/custom';
import type { MinigameSettings } from './types';

export interface MinigameMods {
  extraHeart?: boolean;
  /** The clock's speed, below 1 (Slower Minigames: [0.8]). */
  speed?: number;
}

/** The setting that carries the clock's speed to the play stage. */
export const SPEED_KEY = 'custom.speedFactor';
/** The setting the games without a Prepare lever read their extra hearts, lives or strikes from. */
export const EXTRA_LIVES_KEY = 'custom.extraLives';

/** The clock's speed in these settings: 1, or Slower Minigames' (between 0 and 1). */
export function speedOf(settings: MinigameSettings): number {
  const v = settings[SPEED_KEY];
  return typeof v === 'number' && v > 0 && v < 1 ? v : 1;
}

/** Extra hearts, lives or strikes in these settings (0 without Extra Heart). */
export function extraLivesOf(settings: MinigameSettings): number {
  const v = settings[EXTRA_LIVES_KEY];
  return typeof v === 'number' && v > 0 ? Math.round(v) : 0;
}

/**
 * The games whose hearts, lives or strikes have Prepare's own +1: the setting
 * it adds to, and whether it's each hiker's (a list of hikers) or the party's
 * (a number).
 */
export const LIFE_LEVERS: Readonly<Record<string, { param: string; perHiker: boolean }>> = {
  dodge: { param: 'prep.lives', perHiker: true },
  crossing: { param: 'prep.lives', perHiker: true },
  train: { param: 'prep.lives', perHiker: true },
  rafting: { param: 'prep.lives', perHiker: true },
  fallingRocks: { param: 'prep.lives', perHiker: true },
  incomingBike: { param: 'prep.lives', perHiker: true },
  rockClimb: { param: 'prep.tries', perHiker: true },
  trailBlazes: { param: 'prep.tries', perHiker: true },
  birdsong: { param: 'prep.strikes', perHiker: true },
  flyBlock: { param: 'prep.bites', perHiker: true },
  traildle: { param: 'prep.guesses', perHiker: false },
  findPath: { param: 'prep.tries', perHiker: false },
};

/** The games with hearts, lives or strikes and no Prepare lever: they read `custom.extraLives`. */
export const READS_EXTRA_LIVES: Readonly<Record<string, string>> = {
  rememberPath: 'strikes',
  flySwatter: 'strikes, and flies that get through',
  resourceMemory: 'wrong guesses',
  cocoaCounter: 'misses',
  emberWatch: 'tents lost',
  hailstorm: 'hearts',
  pileJump: 'hearts',
  beekout: 'chances',
};

const ONE_MISTAKE = 'one mistake ends a hiker’s turn: nothing is counted';
const OUT_ON_CATCH = 'a hiker is out when caught: nothing is counted';
const PRIZES = 'turns that win prizes, not chances before failing';
const ONE_TRY = 'one go each, passing or not: nothing is counted';
const TIMED = 'the clock is the limit (Slower Minigames gives more of it)';

/** The games with no hearts, lives or strikes to add to, and why. */
export const NO_LIVES: Readonly<Record<string, string>> = {
  findObject: 'a snack still missing puts a hiker out: nothing is counted',
  trailMap: TIMED,
  memory: TIMED,
  picturePuzzle: TIMED,
  crackedPots: TIMED,
  minefield: 'a pile puts the hiker at the front out: nothing is counted',
  thinIce: 'a hole is a fall; the ice picks test squares, they aren’t lives',
  fakeSigns: ONE_MISTAKE,
  safari: ONE_MISTAKE,
  crossroads: ONE_MISTAKE,
  trailBlocks: 'each hiker has a share of energy, not hearts',
  sleepingBear: OUT_ON_CATCH,
  whackoon: TIMED,
  trails: 'the bar is seconds off the trail, not hearts',
  sizeUp: ONE_TRY,
  fireflyCatch: TIMED,
  raccoonShuffle: 'one pick each: nothing is counted',
  campCleanup: 'bags are lost and gained, not hearts',
  sketchyBridge: 'the bridge weakens: nothing is counted',
  squirrelTheft: 'nuts are thrown, not lives',
  packItUp: TIMED,
  sunSpark: TIMED,
  tumbleBox: TIMED,
  waterFilter: TIMED,
  clearTrail: TIMED,
  tlcNeeded: TIMED,
  spookyGhost: 'sanity drains with time, not hearts',
  wrongTurn: TIMED,
  fallenBranch: TIMED,
  snaggedPack: TIMED,
  creepyStation: OUT_ON_CATCH,
  abandonedStation: 'a ranger’s catch ends a turn; you keep what you found',
  cairnStacker: 'double or nothing: nothing is counted',
  raccoonCards: 'double or nothing: nothing is counted',
  hikerDice: 'double or nothing: nothing is counted',
  campfireSingAlong: 'scored by how well you sing, nothing to lose',
  berryPatch: OUT_ON_CATCH,
  sortResource: 'a wrong bin costs time: nothing is counted',
  buildTent: TIMED,
  trailCrew: TIMED,
  supplyLine: TIMED,
  lostMaze: TIMED,
  mapCompass: TIMED,
  canoeCarry: TIMED,
  coverMe: TIMED,
  shadowPuppets: TIMED,
  bearBreakfast: TIMED,
  corral: 'a snapped rope puts the hiker out: nothing is counted',
  logjam: TIMED,
  leafSearch: TIMED,
  leafRaker: TIMED,
  lineOff: TIMED,
  floorIsLava: ONE_TRY,
  ropeSwing: ONE_TRY,
  coastalCliff: ONE_TRY,
  rockSkipping: ONE_TRY,
  goneFishin: PRIZES,
  snakeSlots: PRIZES,
  pineconePlinko: PRIZES,
  roccoShellGame: PRIZES,
  // It has lives, but the game-balance branch takes Trail Gauntlet out of the
  // game; its files are left alone so the two branches don't clash.
  trailGauntlet: 'leaving the game (game-balance takes it out)',
};

/** A hike's minigame helpers, from its Custom rules (none on a Standard hike). */
export function minigameModsOf(
  custom: Pick<CustomRules, 'helpers'> | undefined,
): MinigameMods | undefined {
  if (!custom) return undefined;
  const extraHeart = custom.helpers.includes('extraHeart');
  const slower = custom.helpers.includes('slowerMinigames');
  if (!extraHeart && !slower) return undefined;
  return {
    ...(extraHeart ? { extraHeart: true } : {}),
    ...(slower ? { speed: BALANCE.custom.effects.slowerClock } : {}),
  };
}

/** The settings with the hike's helpers on top (unchanged without any). */
export function withCustomMods(
  game: string,
  settings: MinigameSettings,
  hikerIds: readonly string[],
  mods: MinigameMods | undefined,
): MinigameSettings {
  if (!mods) return settings;
  const out: MinigameSettings = { ...settings };
  const more = mods.extraHeart ? Math.max(0, Math.round(BALANCE.custom.effects.extraHeart)) : 0;
  const lever = LIFE_LEVERS[game];
  const now = lever ? settings[lever.param] : undefined;
  if (more && lever?.perHiker) {
    // Each hiker once a heart, as Prepare's +1 heart is.
    const had: readonly string[] = Array.isArray(now) ? now : [];
    out[lever.param] = [...had, ...Array.from({ length: more }, () => hikerIds).flat()];
  } else if (more && lever) {
    out[lever.param] = (typeof now === 'number' ? now : 0) + more;
  } else if (more) {
    out[EXTRA_LIVES_KEY] = more;
  }
  if (mods.speed !== undefined && mods.speed > 0 && mods.speed < 1) out[SPEED_KEY] = mods.speed;
  return out;
}
