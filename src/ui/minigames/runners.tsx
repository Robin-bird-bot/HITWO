/**
 * Each playable minigame's game and preview, by id (src/minigames/catalog.ts).
 *
 * - **The puzzle games** (Traildle, Find the Object, Remember the Path, Find
 *   the Path, Dodge, Trail Map, Memory Puzzle, Picture Puzzle, Minefield,
 *   Trail Blocks, Sleeping Bear, Whackoon, Crossing, Train!, Rafting, Camp Cleanup and
 *   the quick games, Nov 27's four among them)
 *   report how they ended; the play stage shows the shared results card.
 *   Their preview is a still frame for now.
 */
import type { ComponentType } from 'react';
import type { MinigameHiker, MinigameSettings } from '../../minigames/types';
import { CampCleanup } from './campCleanup/CampCleanup';
import { Dodge } from './dodge/Dodge';
import { FindObject } from './findObject/FindObject';
import { FindPath } from './findPath/FindPath';
import { MemoryPuzzle } from './memory/MemoryPuzzle';
import { PicturePuzzle } from './picturePuzzle/PicturePuzzle';
import { SleepingBear } from './sleepingBear/SleepingBear';
import { TrailBlocks } from './trailBlocks/TrailBlocks';
import { Crossing } from './lanes/Crossing';
import { Rafting } from './lanes/Rafting';
import { Train } from './lanes/Train';
import { FallenBranch } from './quick/FallenBranch';
import { FireflyCatch } from './quick/FireflyCatch';
import { FlySwatter } from './quick/FlySwatter';
import { IncomingBike } from './quick/IncomingBike';
import { RaccoonShuffle } from './quick/RaccoonShuffle';
import { Safari } from './quick/Safari';
import { SizeUp } from './quick/SizeUp';
import { SnaggedPack } from './quick/SnaggedPack';
import { TrailBlazes } from './quick/TrailBlazes';
import { WrongTurn } from './quick/WrongTurn';
import { Crossroads } from './signsTrails/Crossroads';
import { FakeSigns } from './signsTrails/FakeSigns';
import { RockClimb } from './signsTrails/RockClimb';
import { SketchyBridge } from './sketchyBridge/SketchyBridge';
import { FallingRocks } from './fallingRocks/FallingRocks';
import { FlyBlock } from './flyBlock/FlyBlock';
import { SquirrelTheft } from './squirrelTheft/SquirrelTheft';
import { Birdsong } from './birdsong/Birdsong';
import { PackItUp } from './packItUp/PackItUp';
import { SpookyGhost } from './spookyGhost/SpookyGhost';
import { CrackedPots } from './crackedPots/CrackedPots';
import { Trails } from './signsTrails/Trails';
import { Whackoon } from './whackoon/Whackoon';
import { Minefield } from './minefield/Minefield';
import { ThinIce } from './thinIce/ThinIce';
import { TrailMap } from './trailMap/TrailMap';
import { ResourceMemory } from './resourceMemory/ResourceMemory';
import { SnakeSlots } from './snakeSlots/SnakeSlots';
import { RoccoShellGame } from './roccoShellGame/RoccoShellGame';
import { PineconePlinko } from './pineconePlinko/PineconePlinko';
import { GoneFishin } from './goneFishin/GoneFishin';
import { CitroTub } from './citroTub/CitroTub';
import { RockSkipping } from './rockSkipping/RockSkipping';
import { CoastalCliff } from './coastalCliff/CoastalCliff';
import { RopeSwing } from './ropeSwing/RopeSwing';
import { FloorIsLava } from './floorIsLava/FloorIsLava';
import { Beekout } from './beekout/Beekout';
import { LineOff } from './lineOff/LineOff';
import { AbandonedStation } from './abandonedStation/AbandonedStation';
import { CreepyStation } from './creepyStation/CreepyStation';
import { CairnStacker } from './cairnStacker/CairnStacker';
import { RaccoonCards } from './raccoonCards/RaccoonCards';
import { HikerDice } from './hikerDice/HikerDice';
import { LeafSearch } from './leafSearch/LeafSearch';
import { PileJump } from './pileJump/PileJump';
import { LeafRaker } from './leafRaker/LeafRaker';
import { CocoaCounter } from './cocoaCounter/CocoaCounter';
import { CampfireSingAlong } from './campfireSingAlong/CampfireSingAlong';
import { BerryPatch } from './berryPatch/BerryPatch';
import { EmberWatch } from './emberWatch/EmberWatch';
import { Hailstorm } from './hailstorm/Hailstorm';
import { Corral } from './corral/Corral';
import { Logjam } from './logjam/Logjam';
import { TrailGauntlet } from './trailGauntlet/TrailGauntlet';
import type { PuzzleRunProps } from './puzzleProps';
import { RememberPath } from './rememberPath/RememberPath';
import { Traildle } from './traildle/Traildle';

export interface MinigamePreviewProps {
  settings: MinigameSettings;
  hikers: readonly MinigameHiker[];
}

/** The puzzle games: they report how they ended, and the play stage shows the results. */
export const PUZZLES: Readonly<Record<string, ComponentType<PuzzleRunProps>>> = {
  traildle: Traildle,
  findObject: FindObject,
  rememberPath: RememberPath,
  findPath: FindPath,
  dodge: Dodge,
  trailMap: TrailMap,
  memory: MemoryPuzzle,
  picturePuzzle: PicturePuzzle,
  minefield: Minefield,
  thinIce: ThinIce,
  trailBlocks: TrailBlocks,
  sleepingBear: SleepingBear,
  whackoon: Whackoon,
  crossing: Crossing,
  train: Train,
  rafting: Rafting,
  trailBlazes: TrailBlazes,
  fireflyCatch: FireflyCatch,
  sizeUp: SizeUp,
  safari: Safari,
  flySwatter: FlySwatter,
  raccoonShuffle: RaccoonShuffle,
  fakeSigns: FakeSigns,
  trails: Trails,
  crossroads: Crossroads,
  rockClimb: RockClimb,
  campCleanup: CampCleanup,
  sketchyBridge: SketchyBridge,
  fallingRocks: FallingRocks,
  flyBlock: FlyBlock,
  squirrelTheft: SquirrelTheft,
  birdsong: Birdsong,
  packItUp: PackItUp,
  spookyGhost: SpookyGhost,
  crackedPots: CrackedPots,
  incomingBike: IncomingBike,
  wrongTurn: WrongTurn,
  fallenBranch: FallenBranch,
  snaggedPack: SnaggedPack,
  creepyStation: CreepyStation,
  cairnStacker: CairnStacker,
  raccoonCards: RaccoonCards,
  hikerDice: HikerDice,
  cocoaCounter: CocoaCounter,
  campfireSingAlong: CampfireSingAlong,
  berryPatch: BerryPatch,
  emberWatch: EmberWatch,
  hailstorm: Hailstorm,
  corral: Corral,
  logjam: Logjam,
  trailGauntlet: TrailGauntlet,
  leafSearch: LeafSearch,
  pileJump: PileJump,
  leafRaker: LeafRaker,
  abandonedStation: AbandonedStation,
  lineOff: LineOff,
  beekout: Beekout,
  floorIsLava: FloorIsLava,
  ropeSwing: RopeSwing,
  coastalCliff: CoastalCliff,
  rockSkipping: RockSkipping,
  goneFishin: GoneFishin,
  citroTub: CitroTub,
  pineconePlinko: PineconePlinko,
  roccoShellGame: RoccoShellGame,
  snakeSlots: SnakeSlots,
  resourceMemory: ResourceMemory,
};

/** Still frames of the puzzle games (the pop-up's GPS and the testing tab). */
const noop = () => {};
function TraildleStill({ settings, hikers }: MinigamePreviewProps) {
  return <Traildle settings={settings} hikers={hikers} seed={1} onDone={noop} still />;
}
function FindObjectStill({ settings, hikers }: MinigamePreviewProps) {
  return <FindObject settings={settings} hikers={hikers} seed={1} onDone={noop} still />;
}
function RememberPathStill({ settings, hikers }: MinigamePreviewProps) {
  return <RememberPath settings={settings} hikers={hikers} seed={1} onDone={noop} still />;
}
function FindPathStill({ settings, hikers }: MinigamePreviewProps) {
  return <FindPath settings={settings} hikers={hikers} seed={1} onDone={noop} still />;
}

function DodgeStill({ settings, hikers }: MinigamePreviewProps) {
  return <Dodge settings={settings} hikers={hikers} seed={1} onDone={noop} still />;
}
function TrailMapStill({ settings, hikers }: MinigamePreviewProps) {
  return <TrailMap settings={settings} hikers={hikers} seed={1} onDone={noop} still />;
}
function MemoryStill({ settings, hikers }: MinigamePreviewProps) {
  return <MemoryPuzzle settings={settings} hikers={hikers} seed={1} onDone={noop} still />;
}
function PicturePuzzleStill({ settings, hikers }: MinigamePreviewProps) {
  return <PicturePuzzle settings={settings} hikers={hikers} seed={1} onDone={noop} still />;
}
function MinefieldStill({ settings, hikers }: MinigamePreviewProps) {
  return <Minefield settings={settings} hikers={hikers} seed={1} onDone={noop} still />;
}
function ThinIceStill({ settings, hikers }: MinigamePreviewProps) {
  return <ThinIce settings={settings} hikers={hikers} seed={1} onDone={noop} still />;
}
function TrailBlocksStill({ settings, hikers }: MinigamePreviewProps) {
  return <TrailBlocks settings={settings} hikers={hikers} seed={1} onDone={noop} still />;
}
function SleepingBearStill({ settings, hikers }: MinigamePreviewProps) {
  return <SleepingBear settings={settings} hikers={hikers} seed={1} onDone={noop} still />;
}
function WhackoonStill({ settings, hikers }: MinigamePreviewProps) {
  return <Whackoon settings={settings} hikers={hikers} seed={1} onDone={noop} still />;
}

function CrossingStill({ settings, hikers }: MinigamePreviewProps) {
  return <Crossing settings={settings} hikers={hikers} seed={1} onDone={noop} still />;
}
function TrainStill({ settings, hikers }: MinigamePreviewProps) {
  return <Train settings={settings} hikers={hikers} seed={1} onDone={noop} still />;
}
function RaftingStill({ settings, hikers }: MinigamePreviewProps) {
  return <Rafting settings={settings} hikers={hikers} seed={1} onDone={noop} still />;
}

function TrailBlazesStill({ settings, hikers }: MinigamePreviewProps) {
  return <TrailBlazes settings={settings} hikers={hikers} seed={1} onDone={noop} still />;
}
function FireflyCatchStill({ settings, hikers }: MinigamePreviewProps) {
  return <FireflyCatch settings={settings} hikers={hikers} seed={1} onDone={noop} still />;
}
function SizeUpStill({ settings, hikers }: MinigamePreviewProps) {
  return <SizeUp settings={settings} hikers={hikers} seed={1} onDone={noop} still />;
}
function SafariStill({ settings, hikers }: MinigamePreviewProps) {
  return <Safari settings={settings} hikers={hikers} seed={1} onDone={noop} still />;
}
function FlySwatterStill({ settings, hikers }: MinigamePreviewProps) {
  return <FlySwatter settings={settings} hikers={hikers} seed={1} onDone={noop} still />;
}
function RaccoonShuffleStill({ settings, hikers }: MinigamePreviewProps) {
  return <RaccoonShuffle settings={settings} hikers={hikers} seed={1} onDone={noop} still />;
}
function FakeSignsStill({ settings, hikers }: MinigamePreviewProps) {
  return <FakeSigns settings={settings} hikers={hikers} seed={1} onDone={noop} still />;
}
function TrailsStill({ settings, hikers }: MinigamePreviewProps) {
  return <Trails settings={settings} hikers={hikers} seed={1} onDone={noop} still />;
}
function CrossroadsStill({ settings, hikers }: MinigamePreviewProps) {
  return <Crossroads settings={settings} hikers={hikers} seed={1} onDone={noop} still />;
}
function RockClimbStill({ settings, hikers }: MinigamePreviewProps) {
  return <RockClimb settings={settings} hikers={hikers} seed={1} onDone={noop} still />;
}
function CampCleanupStill({ settings, hikers }: MinigamePreviewProps) {
  return <CampCleanup settings={settings} hikers={hikers} seed={1} onDone={noop} still />;
}
function SketchyBridgeStill({ settings, hikers }: MinigamePreviewProps) {
  return <SketchyBridge settings={settings} hikers={hikers} seed={1} onDone={noop} still />;
}
function FallingRocksStill({ settings, hikers }: MinigamePreviewProps) {
  return <FallingRocks settings={settings} hikers={hikers} seed={1} onDone={noop} still />;
}
function FlyBlockStill({ settings, hikers }: MinigamePreviewProps) {
  return <FlyBlock settings={settings} hikers={hikers} seed={1} onDone={noop} still />;
}
function SquirrelTheftStill({ settings, hikers }: MinigamePreviewProps) {
  return <SquirrelTheft settings={settings} hikers={hikers} seed={1} onDone={noop} still />;
}
function BirdsongStill({ settings, hikers }: MinigamePreviewProps) {
  return <Birdsong settings={settings} hikers={hikers} seed={1} onDone={noop} still />;
}
function SpookyGhostStill({ settings, hikers }: MinigamePreviewProps) {
  return <SpookyGhost settings={settings} hikers={hikers} seed={1} onDone={noop} still />;
}
function CrackedPotsStill({ settings, hikers }: MinigamePreviewProps) {
  return <CrackedPots settings={settings} hikers={hikers} seed={1} onDone={noop} still />;
}
function IncomingBikeStill({ settings, hikers }: MinigamePreviewProps) {
  return <IncomingBike settings={settings} hikers={hikers} seed={1} onDone={noop} still />;
}
function WrongTurnStill({ settings, hikers }: MinigamePreviewProps) {
  return <WrongTurn settings={settings} hikers={hikers} seed={1} onDone={noop} still />;
}
function FallenBranchStill({ settings, hikers }: MinigamePreviewProps) {
  return <FallenBranch settings={settings} hikers={hikers} seed={1} onDone={noop} still />;
}
function SnaggedPackStill({ settings, hikers }: MinigamePreviewProps) {
  return <SnaggedPack settings={settings} hikers={hikers} seed={1} onDone={noop} still />;
}
function PackItUpStill({ settings, hikers }: MinigamePreviewProps) {
  return <PackItUp settings={settings} hikers={hikers} seed={1} onDone={noop} still />;
}

function ResourceMemoryStill({ settings, hikers }: MinigamePreviewProps) {
  return <ResourceMemory settings={settings} hikers={hikers} seed={1} onDone={noop} still />;
}

function SnakeSlotsStill({ settings, hikers }: MinigamePreviewProps) {
  return <SnakeSlots settings={settings} hikers={hikers} seed={1} onDone={noop} still />;
}

function RoccoShellGameStill({ settings, hikers }: MinigamePreviewProps) {
  return <RoccoShellGame settings={settings} hikers={hikers} seed={1} onDone={noop} still />;
}

function PineconePlinkoStill({ settings, hikers }: MinigamePreviewProps) {
  return <PineconePlinko settings={settings} hikers={hikers} seed={1} onDone={noop} still />;
}

function GoneFishinStill({ settings, hikers }: MinigamePreviewProps) {
  return <GoneFishin settings={settings} hikers={hikers} seed={1} onDone={noop} still />;
}

function CitroTubStill({ settings, hikers }: MinigamePreviewProps) {
  return <CitroTub settings={settings} hikers={hikers} seed={1} onDone={noop} still />;
}

function RockSkippingStill({ settings, hikers }: MinigamePreviewProps) {
  return <RockSkipping settings={settings} hikers={hikers} seed={1} onDone={noop} still />;
}

function CoastalCliffStill({ settings, hikers }: MinigamePreviewProps) {
  return <CoastalCliff settings={settings} hikers={hikers} seed={1} onDone={noop} still />;
}

function RopeSwingStill({ settings, hikers }: MinigamePreviewProps) {
  return <RopeSwing settings={settings} hikers={hikers} seed={1} onDone={noop} still />;
}

function FloorIsLavaStill({ settings, hikers }: MinigamePreviewProps) {
  return <FloorIsLava settings={settings} hikers={hikers} seed={1} onDone={noop} still />;
}

function BeekoutStill({ settings, hikers }: MinigamePreviewProps) {
  return <Beekout settings={settings} hikers={hikers} seed={1} onDone={noop} still />;
}

function LineOffStill({ settings, hikers }: MinigamePreviewProps) {
  return <LineOff settings={settings} hikers={hikers} seed={1} onDone={noop} still />;
}

function AbandonedStationStill({ settings, hikers }: MinigamePreviewProps) {
  return <AbandonedStation settings={settings} hikers={hikers} seed={1} onDone={noop} still />;
}

function CreepyStationStill({ settings, hikers }: MinigamePreviewProps) {
  return <CreepyStation settings={settings} hikers={hikers} seed={1} onDone={noop} still />;
}

function CairnStackerStill({ settings, hikers }: MinigamePreviewProps) {
  return <CairnStacker settings={settings} hikers={hikers} seed={1} onDone={noop} still />;
}

function RaccoonCardsStill({ settings, hikers }: MinigamePreviewProps) {
  return <RaccoonCards settings={settings} hikers={hikers} seed={1} onDone={noop} still />;
}

function LeafSearchStill({ settings, hikers }: MinigamePreviewProps) {
  return <LeafSearch settings={settings} hikers={hikers} seed={1} onDone={noop} still />;
}

function PileJumpStill({ settings, hikers }: MinigamePreviewProps) {
  return <PileJump settings={settings} hikers={hikers} seed={1} onDone={noop} still />;
}

function LeafRakerStill({ settings, hikers }: MinigamePreviewProps) {
  return <LeafRaker settings={settings} hikers={hikers} seed={1} onDone={noop} still />;
}

function HikerDiceStill({ settings, hikers }: MinigamePreviewProps) {
  return <HikerDice settings={settings} hikers={hikers} seed={1} onDone={noop} still />;
}

function CocoaCounterStill({ settings, hikers }: MinigamePreviewProps) {
  return <CocoaCounter settings={settings} hikers={hikers} seed={1} onDone={noop} still />;
}

function CampfireSingAlongStill({ settings, hikers }: MinigamePreviewProps) {
  return <CampfireSingAlong settings={settings} hikers={hikers} seed={1} onDone={noop} still />;
}

function BerryPatchStill({ settings, hikers }: MinigamePreviewProps) {
  return <BerryPatch settings={settings} hikers={hikers} seed={1} onDone={noop} still />;
}

function EmberWatchStill({ settings, hikers }: MinigamePreviewProps) {
  return <EmberWatch settings={settings} hikers={hikers} seed={1} onDone={noop} still />;
}

function HailstormStill({ settings, hikers }: MinigamePreviewProps) {
  return <Hailstorm settings={settings} hikers={hikers} seed={1} onDone={noop} still />;
}

function CorralStill({ settings, hikers }: MinigamePreviewProps) {
  return <Corral settings={settings} hikers={hikers} seed={1} onDone={noop} still />;
}

function LogjamStill({ settings, hikers }: MinigamePreviewProps) {
  return <Logjam settings={settings} hikers={hikers} seed={1} onDone={noop} still />;
}

function TrailGauntletStill({ settings, hikers }: MinigamePreviewProps) {
  return <TrailGauntlet settings={settings} hikers={hikers} seed={1} onDone={noop} still />;
}

export const PREVIEWS: Readonly<Record<string, ComponentType<MinigamePreviewProps>>> = {
  traildle: TraildleStill,
  findObject: FindObjectStill,
  rememberPath: RememberPathStill,
  findPath: FindPathStill,
  dodge: DodgeStill,
  trailMap: TrailMapStill,
  memory: MemoryStill,
  picturePuzzle: PicturePuzzleStill,
  minefield: MinefieldStill,
  thinIce: ThinIceStill,
  trailBlocks: TrailBlocksStill,
  sleepingBear: SleepingBearStill,
  whackoon: WhackoonStill,
  crossing: CrossingStill,
  train: TrainStill,
  rafting: RaftingStill,
  trailBlazes: TrailBlazesStill,
  fireflyCatch: FireflyCatchStill,
  sizeUp: SizeUpStill,
  safari: SafariStill,
  flySwatter: FlySwatterStill,
  raccoonShuffle: RaccoonShuffleStill,
  fakeSigns: FakeSignsStill,
  trails: TrailsStill,
  crossroads: CrossroadsStill,
  rockClimb: RockClimbStill,
  campCleanup: CampCleanupStill,
  sketchyBridge: SketchyBridgeStill,
  fallingRocks: FallingRocksStill,
  flyBlock: FlyBlockStill,
  squirrelTheft: SquirrelTheftStill,
  birdsong: BirdsongStill,
  packItUp: PackItUpStill,
  spookyGhost: SpookyGhostStill,
  crackedPots: CrackedPotsStill,
  incomingBike: IncomingBikeStill,
  wrongTurn: WrongTurnStill,
  fallenBranch: FallenBranchStill,
  snaggedPack: SnaggedPackStill,
  creepyStation: CreepyStationStill,
  cairnStacker: CairnStackerStill,
  raccoonCards: RaccoonCardsStill,
  hikerDice: HikerDiceStill,
  cocoaCounter: CocoaCounterStill,
  campfireSingAlong: CampfireSingAlongStill,
  berryPatch: BerryPatchStill,
  emberWatch: EmberWatchStill,
  hailstorm: HailstormStill,
  corral: CorralStill,
  logjam: LogjamStill,
  trailGauntlet: TrailGauntletStill,
  leafSearch: LeafSearchStill,
  pileJump: PileJumpStill,
  leafRaker: LeafRakerStill,
  abandonedStation: AbandonedStationStill,
  lineOff: LineOffStill,
  beekout: BeekoutStill,
  floorIsLava: FloorIsLavaStill,
  ropeSwing: RopeSwingStill,
  coastalCliff: CoastalCliffStill,
  rockSkipping: RockSkippingStill,
  goneFishin: GoneFishinStill,
  citroTub: CitroTubStill,
  pineconePlinko: PineconePlinkoStill,
  roccoShellGame: RoccoShellGameStill,
  snakeSlots: SnakeSlotsStill,
  resourceMemory: ResourceMemoryStill,
};
