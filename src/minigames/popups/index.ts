/**
 * Every game's pop-up content (docs/design/20-challenge-popup.md, sections
 * 6 and 7), by minigame id.
 */
import type { GamePopup } from './types';
import {
  CAMP_CLEANUP_POPUP,
  CROSSING_POPUP,
  DODGE_POPUP,
  RAFTING_POPUP,
  ROCK_CLIMB_POPUP,
  SKETCHY_BRIDGE_POPUP,
  FALLING_ROCKS_POPUP,
  TRAILS_POPUP,
  TRAIN_POPUP,
} from './movement';
import {
  CROSSROADS_POPUP,
  FAKE_SIGNS_POPUP,
  CRACKED_POTS_POPUP,
  FIND_OBJECT_POPUP,
  SPOOKY_GHOST_POPUP,
  FIND_PATH_POPUP,
  MEMORY_POPUP,
  PICTURE_PUZZLE_POPUP,
  REMEMBER_PATH_POPUP,
  SAFARI_POPUP,
  MINEFIELD_POPUP,
  THIN_ICE_POPUP,
  BIRDSONG_POPUP,
  PACK_IT_UP_POPUP,
  TRAILDLE_POPUP,
  TRAIL_MAP_POPUP,
} from './puzzle';
import {
  FIREFLY_CATCH_POPUP,
  FLY_BLOCK_POPUP,
  SQUIRREL_THEFT_POPUP,
  FLY_SWATTER_POPUP,
  RACCOON_SHUFFLE_POPUP,
  SIZE_UP_POPUP,
  SLEEPING_BEAR_POPUP,
  TRAIL_BLAZES_POPUP,
  TRAIL_BLOCKS_POPUP,
  WHACKOON_POPUP,
} from './reaction';
import {
  FALLEN_BRANCH_POPUP,
  INCOMING_BIKE_POPUP,
  SNAGGED_PACK_POPUP,
  WRONG_TURN_POPUP,
} from './quick';

import {
  ABANDONED_STATION_POPUP,
  BEEKOUT_POPUP,
  GONE_FISHIN_POPUP,
  COASTAL_CLIFF_POPUP,
  CREEPY_STATION_POPUP,
  FLOOR_IS_LAVA_POPUP,
  LINE_OFF_POPUP,
  PINECONE_PLINKO_POPUP,
  RESOURCE_MEMORY_POPUP,
  ROCCO_SHELL_GAME_POPUP,
  ROCK_SKIPPING_POPUP,
  ROPE_SWING_POPUP,
  SNAKE_SLOTS_POPUP,
} from './dec4';

import {
  BERRY_PATCH_POPUP,
  CAIRN_STACKER_POPUP,
  CAMPFIRE_SING_ALONG_POPUP,
  COCOA_COUNTER_POPUP,
  CORRAL_POPUP,
  EMBER_WATCH_POPUP,
  HAILSTORM_POPUP,
  HIKER_DICE_POPUP,
  LOGJAM_POPUP,
  RACCOON_CARDS_POPUP,
} from './dec5';
import { SORT_RESOURCE_POPUP } from './coopGames';
import { LEAF_RAKER_POPUP, LEAF_SEARCH_POPUP, PILE_JUMP_POPUP } from './dec6evening';

export type {
  Bar,
  ControlRow,
  GamePopup,
  IfFail,
  Input,
  PerHiker,
  PhoneRow,
  PhoneSwitch,
  Phrase,
  TouchInput,
} from './types';

export const POPUPS: Readonly<Record<string, GamePopup>> = {
  // The co-op games (89-co-op-games.md).
  sortResource: SORT_RESOURCE_POPUP,
  cairnStacker: CAIRN_STACKER_POPUP,
  raccoonCards: RACCOON_CARDS_POPUP,
  cocoaCounter: COCOA_COUNTER_POPUP,
  campfireSingAlong: CAMPFIRE_SING_ALONG_POPUP,
  berryPatch: BERRY_PATCH_POPUP,
  emberWatch: EMBER_WATCH_POPUP,
  hailstorm: HAILSTORM_POPUP,
  corral: CORRAL_POPUP,
  logjam: LOGJAM_POPUP,
  hikerDice: HIKER_DICE_POPUP,
  leafSearch: LEAF_SEARCH_POPUP,
  pileJump: PILE_JUMP_POPUP,
  leafRaker: LEAF_RAKER_POPUP,

  creepyStation: CREEPY_STATION_POPUP,
  abandonedStation: ABANDONED_STATION_POPUP,
  lineOff: LINE_OFF_POPUP,
  beekout: BEEKOUT_POPUP,
  floorIsLava: FLOOR_IS_LAVA_POPUP,
  ropeSwing: ROPE_SWING_POPUP,
  coastalCliff: COASTAL_CLIFF_POPUP,
  rockSkipping: ROCK_SKIPPING_POPUP,
  goneFishin: GONE_FISHIN_POPUP,
  pineconePlinko: PINECONE_PLINKO_POPUP,
  roccoShellGame: ROCCO_SHELL_GAME_POPUP,
  snakeSlots: SNAKE_SLOTS_POPUP,
  resourceMemory: RESOURCE_MEMORY_POPUP,
  dodge: DODGE_POPUP,
  campCleanup: CAMP_CLEANUP_POPUP,
  crossing: CROSSING_POPUP,
  train: TRAIN_POPUP,
  rafting: RAFTING_POPUP,
  trails: TRAILS_POPUP,
  rockClimb: ROCK_CLIMB_POPUP,
  sketchyBridge: SKETCHY_BRIDGE_POPUP,
  fallingRocks: FALLING_ROCKS_POPUP,
  traildle: TRAILDLE_POPUP,
  findPath: FIND_PATH_POPUP,
  trailMap: TRAIL_MAP_POPUP,
  picturePuzzle: PICTURE_PUZZLE_POPUP,
  minefield: MINEFIELD_POPUP,
  thinIce: THIN_ICE_POPUP,
  birdsong: BIRDSONG_POPUP,
  packItUp: PACK_IT_UP_POPUP,
  fakeSigns: FAKE_SIGNS_POPUP,
  rememberPath: REMEMBER_PATH_POPUP,
  memory: MEMORY_POPUP,
  safari: SAFARI_POPUP,
  crossroads: CROSSROADS_POPUP,
  findObject: FIND_OBJECT_POPUP,
  crackedPots: CRACKED_POTS_POPUP,
  spookyGhost: SPOOKY_GHOST_POPUP,
  trailBlocks: TRAIL_BLOCKS_POPUP,
  flyBlock: FLY_BLOCK_POPUP,
  squirrelTheft: SQUIRREL_THEFT_POPUP,
  sleepingBear: SLEEPING_BEAR_POPUP,
  whackoon: WHACKOON_POPUP,
  trailBlazes: TRAIL_BLAZES_POPUP,
  fireflyCatch: FIREFLY_CATCH_POPUP,
  sizeUp: SIZE_UP_POPUP,
  flySwatter: FLY_SWATTER_POPUP,
  raccoonShuffle: RACCOON_SHUFFLE_POPUP,
  incomingBike: INCOMING_BIKE_POPUP,
  wrongTurn: WRONG_TURN_POPUP,
  fallenBranch: FALLEN_BRANCH_POPUP,
  snaggedPack: SNAGGED_PACK_POPUP,
};

/**
 * The Prepare rows that are in the design but don't change the game yet
 * (they need new mechanics in older games). The pop-up still offers them,
 * so they can be tried, and the summary lists them. TODO(wyatt).
 */
export const NOT_WIRED: Readonly<Record<string, readonly string[]>> = {
  traildle: ['showDigit'],
  findPath: ['showStep'],
  trailMap: ['route'],
  picturePuzzle: ['ghost'],
  memory: ['peek'],
  safari: ['beam'],
  crossroads: ['peek'],
  crossing: ['logs'],
  trailBlocks: ['sharpen', 'wedges', 'patch', 'ring', 'bait'],
};
