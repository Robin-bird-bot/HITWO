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
import { BuildTent } from './coopGames/buildTent/BuildTent';
import { BearBreakfast } from './coopGames/bearBreakfast/BearBreakfast';
import { TrailCrew } from './coopGames/trailCrew/TrailCrew';
import { SupplyLine } from './coopGames/supplyLine/SupplyLine';
import { CanoeCarry } from './coopGames/canoeCarry/CanoeCarry';
import { CoverMe } from './coopGames/coverMe/CoverMe';
import { ShadowPuppets } from './coopGames/shadowPuppets/ShadowPuppets';
import { LostMaze } from './coopGames/lostMaze/LostMaze';
import { MapCompass } from './coopGames/mapCompass/MapCompass';
import { SortResource } from './coopGames/sortResource/SortResource';
import { Corral } from './corral/Corral';
import { Logjam } from './logjam/Logjam';
import { SunSpark } from './sunSpark/SunSpark';
import { TumbleBox } from './tumbleBox/TumbleBox';
import { ClearTrail } from './clearTrail/ClearTrail';
import { TlcNeeded } from './tlcNeeded/TlcNeeded';
import { WaterFilter } from './waterFilter/WaterFilter';
import type { PuzzleRunProps } from './puzzleProps';
import { RememberPath } from './rememberPath/RememberPath';
import { StillFrame } from './StillFrame';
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
  // The co-op games (89-co-op-games.md).
  sortResource: SortResource,
  buildTent: BuildTent,
  trailCrew: TrailCrew,
  bearBreakfast: BearBreakfast,
  supplyLine: SupplyLine,
  lostMaze: LostMaze,
  mapCompass: MapCompass,
  canoeCarry: CanoeCarry,
  coverMe: CoverMe,
  shadowPuppets: ShadowPuppets,
  logjam: Logjam,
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
  pineconePlinko: PineconePlinko,
  roccoShellGame: RoccoShellGame,
  snakeSlots: SnakeSlots,
  resourceMemory: ResourceMemory,
  // The December 26 games (98-new-games.md).
  sunSpark: SunSpark,
  tumbleBox: TumbleBox,
  waterFilter: WaterFilter,
  clearTrail: ClearTrail,
  tlcNeeded: TlcNeeded,
};

/**
 * Still frames of the games (the Gallery and the testing tab), each in a
 * `StillFrame`: muted while it's up (76-daily-paths-geocache-and-gallery.md,
 * section 6).
 */
const noop = () => {};
function TraildleStill({ settings, hikers }: MinigamePreviewProps) {
  return (
    <StillFrame>
      <Traildle settings={settings} hikers={hikers} seed={1} onDone={noop} still />
    </StillFrame>
  );
}
function FindObjectStill({ settings, hikers }: MinigamePreviewProps) {
  return (
    <StillFrame>
      <FindObject settings={settings} hikers={hikers} seed={1} onDone={noop} still />
    </StillFrame>
  );
}
function RememberPathStill({ settings, hikers }: MinigamePreviewProps) {
  return (
    <StillFrame>
      <RememberPath settings={settings} hikers={hikers} seed={1} onDone={noop} still />
    </StillFrame>
  );
}
function FindPathStill({ settings, hikers }: MinigamePreviewProps) {
  return (
    <StillFrame>
      <FindPath settings={settings} hikers={hikers} seed={1} onDone={noop} still />
    </StillFrame>
  );
}

function DodgeStill({ settings, hikers }: MinigamePreviewProps) {
  return (
    <StillFrame>
      <Dodge settings={settings} hikers={hikers} seed={1} onDone={noop} still />
    </StillFrame>
  );
}
function TrailMapStill({ settings, hikers }: MinigamePreviewProps) {
  return (
    <StillFrame>
      <TrailMap settings={settings} hikers={hikers} seed={1} onDone={noop} still />
    </StillFrame>
  );
}
function MemoryStill({ settings, hikers }: MinigamePreviewProps) {
  return (
    <StillFrame>
      <MemoryPuzzle settings={settings} hikers={hikers} seed={1} onDone={noop} still />
    </StillFrame>
  );
}
function PicturePuzzleStill({ settings, hikers }: MinigamePreviewProps) {
  return (
    <StillFrame>
      <PicturePuzzle settings={settings} hikers={hikers} seed={1} onDone={noop} still />
    </StillFrame>
  );
}
function MinefieldStill({ settings, hikers }: MinigamePreviewProps) {
  return (
    <StillFrame>
      <Minefield settings={settings} hikers={hikers} seed={1} onDone={noop} still />
    </StillFrame>
  );
}
function ThinIceStill({ settings, hikers }: MinigamePreviewProps) {
  return (
    <StillFrame>
      <ThinIce settings={settings} hikers={hikers} seed={1} onDone={noop} still />
    </StillFrame>
  );
}
function TrailBlocksStill({ settings, hikers }: MinigamePreviewProps) {
  return (
    <StillFrame>
      <TrailBlocks settings={settings} hikers={hikers} seed={1} onDone={noop} still />
    </StillFrame>
  );
}
function SleepingBearStill({ settings, hikers }: MinigamePreviewProps) {
  return (
    <StillFrame>
      <SleepingBear settings={settings} hikers={hikers} seed={1} onDone={noop} still />
    </StillFrame>
  );
}
function WhackoonStill({ settings, hikers }: MinigamePreviewProps) {
  return (
    <StillFrame>
      <Whackoon settings={settings} hikers={hikers} seed={1} onDone={noop} still />
    </StillFrame>
  );
}

function CrossingStill({ settings, hikers }: MinigamePreviewProps) {
  return (
    <StillFrame>
      <Crossing settings={settings} hikers={hikers} seed={1} onDone={noop} still />
    </StillFrame>
  );
}
function TrainStill({ settings, hikers }: MinigamePreviewProps) {
  return (
    <StillFrame>
      <Train settings={settings} hikers={hikers} seed={1} onDone={noop} still />
    </StillFrame>
  );
}
function RaftingStill({ settings, hikers }: MinigamePreviewProps) {
  return (
    <StillFrame>
      <Rafting settings={settings} hikers={hikers} seed={1} onDone={noop} still />
    </StillFrame>
  );
}

function TrailBlazesStill({ settings, hikers }: MinigamePreviewProps) {
  return (
    <StillFrame>
      <TrailBlazes settings={settings} hikers={hikers} seed={1} onDone={noop} still />
    </StillFrame>
  );
}
function FireflyCatchStill({ settings, hikers }: MinigamePreviewProps) {
  return (
    <StillFrame>
      <FireflyCatch settings={settings} hikers={hikers} seed={1} onDone={noop} still />
    </StillFrame>
  );
}
function SizeUpStill({ settings, hikers }: MinigamePreviewProps) {
  return (
    <StillFrame>
      <SizeUp settings={settings} hikers={hikers} seed={1} onDone={noop} still />
    </StillFrame>
  );
}
function SafariStill({ settings, hikers }: MinigamePreviewProps) {
  return (
    <StillFrame>
      <Safari settings={settings} hikers={hikers} seed={1} onDone={noop} still />
    </StillFrame>
  );
}
function FlySwatterStill({ settings, hikers }: MinigamePreviewProps) {
  return (
    <StillFrame>
      <FlySwatter settings={settings} hikers={hikers} seed={1} onDone={noop} still />
    </StillFrame>
  );
}
function RaccoonShuffleStill({ settings, hikers }: MinigamePreviewProps) {
  return (
    <StillFrame>
      <RaccoonShuffle settings={settings} hikers={hikers} seed={1} onDone={noop} still />
    </StillFrame>
  );
}
function FakeSignsStill({ settings, hikers }: MinigamePreviewProps) {
  return (
    <StillFrame>
      <FakeSigns settings={settings} hikers={hikers} seed={1} onDone={noop} still />
    </StillFrame>
  );
}
function TrailsStill({ settings, hikers }: MinigamePreviewProps) {
  return (
    <StillFrame>
      <Trails settings={settings} hikers={hikers} seed={1} onDone={noop} still />
    </StillFrame>
  );
}
function CrossroadsStill({ settings, hikers }: MinigamePreviewProps) {
  return (
    <StillFrame>
      <Crossroads settings={settings} hikers={hikers} seed={1} onDone={noop} still />
    </StillFrame>
  );
}
function RockClimbStill({ settings, hikers }: MinigamePreviewProps) {
  return (
    <StillFrame>
      <RockClimb settings={settings} hikers={hikers} seed={1} onDone={noop} still />
    </StillFrame>
  );
}
function CampCleanupStill({ settings, hikers }: MinigamePreviewProps) {
  return (
    <StillFrame>
      <CampCleanup settings={settings} hikers={hikers} seed={1} onDone={noop} still />
    </StillFrame>
  );
}
function SketchyBridgeStill({ settings, hikers }: MinigamePreviewProps) {
  return (
    <StillFrame>
      <SketchyBridge settings={settings} hikers={hikers} seed={1} onDone={noop} still />
    </StillFrame>
  );
}
function FallingRocksStill({ settings, hikers }: MinigamePreviewProps) {
  return (
    <StillFrame>
      <FallingRocks settings={settings} hikers={hikers} seed={1} onDone={noop} still />
    </StillFrame>
  );
}
function FlyBlockStill({ settings, hikers }: MinigamePreviewProps) {
  return (
    <StillFrame>
      <FlyBlock settings={settings} hikers={hikers} seed={1} onDone={noop} still />
    </StillFrame>
  );
}
function SquirrelTheftStill({ settings, hikers }: MinigamePreviewProps) {
  return (
    <StillFrame>
      <SquirrelTheft settings={settings} hikers={hikers} seed={1} onDone={noop} still />
    </StillFrame>
  );
}
function BirdsongStill({ settings, hikers }: MinigamePreviewProps) {
  return (
    <StillFrame>
      <Birdsong settings={settings} hikers={hikers} seed={1} onDone={noop} still />
    </StillFrame>
  );
}
function SpookyGhostStill({ settings, hikers }: MinigamePreviewProps) {
  return (
    <StillFrame>
      <SpookyGhost settings={settings} hikers={hikers} seed={1} onDone={noop} still />
    </StillFrame>
  );
}
function CrackedPotsStill({ settings, hikers }: MinigamePreviewProps) {
  return (
    <StillFrame>
      <CrackedPots settings={settings} hikers={hikers} seed={1} onDone={noop} still />
    </StillFrame>
  );
}
function IncomingBikeStill({ settings, hikers }: MinigamePreviewProps) {
  return (
    <StillFrame>
      <IncomingBike settings={settings} hikers={hikers} seed={1} onDone={noop} still />
    </StillFrame>
  );
}
function WrongTurnStill({ settings, hikers }: MinigamePreviewProps) {
  return (
    <StillFrame>
      <WrongTurn settings={settings} hikers={hikers} seed={1} onDone={noop} still />
    </StillFrame>
  );
}
function FallenBranchStill({ settings, hikers }: MinigamePreviewProps) {
  return (
    <StillFrame>
      <FallenBranch settings={settings} hikers={hikers} seed={1} onDone={noop} still />
    </StillFrame>
  );
}
function SnaggedPackStill({ settings, hikers }: MinigamePreviewProps) {
  return (
    <StillFrame>
      <SnaggedPack settings={settings} hikers={hikers} seed={1} onDone={noop} still />
    </StillFrame>
  );
}
function PackItUpStill({ settings, hikers }: MinigamePreviewProps) {
  return (
    <StillFrame>
      <PackItUp settings={settings} hikers={hikers} seed={1} onDone={noop} still />
    </StillFrame>
  );
}

function ResourceMemoryStill({ settings, hikers }: MinigamePreviewProps) {
  return (
    <StillFrame>
      <ResourceMemory settings={settings} hikers={hikers} seed={1} onDone={noop} still />
    </StillFrame>
  );
}

function SnakeSlotsStill({ settings, hikers }: MinigamePreviewProps) {
  return (
    <StillFrame>
      <SnakeSlots settings={settings} hikers={hikers} seed={1} onDone={noop} still />
    </StillFrame>
  );
}

function RoccoShellGameStill({ settings, hikers }: MinigamePreviewProps) {
  return (
    <StillFrame>
      <RoccoShellGame settings={settings} hikers={hikers} seed={1} onDone={noop} still />
    </StillFrame>
  );
}

function PineconePlinkoStill({ settings, hikers }: MinigamePreviewProps) {
  return (
    <StillFrame>
      <PineconePlinko settings={settings} hikers={hikers} seed={1} onDone={noop} still />
    </StillFrame>
  );
}

function GoneFishinStill({ settings, hikers }: MinigamePreviewProps) {
  return (
    <StillFrame>
      <GoneFishin settings={settings} hikers={hikers} seed={1} onDone={noop} still />
    </StillFrame>
  );
}

function RockSkippingStill({ settings, hikers }: MinigamePreviewProps) {
  return (
    <StillFrame>
      <RockSkipping settings={settings} hikers={hikers} seed={1} onDone={noop} still />
    </StillFrame>
  );
}

function CoastalCliffStill({ settings, hikers }: MinigamePreviewProps) {
  return (
    <StillFrame>
      <CoastalCliff settings={settings} hikers={hikers} seed={1} onDone={noop} still />
    </StillFrame>
  );
}

function RopeSwingStill({ settings, hikers }: MinigamePreviewProps) {
  return (
    <StillFrame>
      <RopeSwing settings={settings} hikers={hikers} seed={1} onDone={noop} still />
    </StillFrame>
  );
}

function FloorIsLavaStill({ settings, hikers }: MinigamePreviewProps) {
  return (
    <StillFrame>
      <FloorIsLava settings={settings} hikers={hikers} seed={1} onDone={noop} still />
    </StillFrame>
  );
}

function BeekoutStill({ settings, hikers }: MinigamePreviewProps) {
  return (
    <StillFrame>
      <Beekout settings={settings} hikers={hikers} seed={1} onDone={noop} still />
    </StillFrame>
  );
}

function LineOffStill({ settings, hikers }: MinigamePreviewProps) {
  return (
    <StillFrame>
      <LineOff settings={settings} hikers={hikers} seed={1} onDone={noop} still />
    </StillFrame>
  );
}

function AbandonedStationStill({ settings, hikers }: MinigamePreviewProps) {
  return (
    <StillFrame>
      <AbandonedStation settings={settings} hikers={hikers} seed={1} onDone={noop} still />
    </StillFrame>
  );
}

function CreepyStationStill({ settings, hikers }: MinigamePreviewProps) {
  return (
    <StillFrame>
      <CreepyStation settings={settings} hikers={hikers} seed={1} onDone={noop} still />
    </StillFrame>
  );
}

function CairnStackerStill({ settings, hikers }: MinigamePreviewProps) {
  return (
    <StillFrame>
      <CairnStacker settings={settings} hikers={hikers} seed={1} onDone={noop} still />
    </StillFrame>
  );
}

function RaccoonCardsStill({ settings, hikers }: MinigamePreviewProps) {
  return (
    <StillFrame>
      <RaccoonCards settings={settings} hikers={hikers} seed={1} onDone={noop} still />
    </StillFrame>
  );
}

function LeafSearchStill({ settings, hikers }: MinigamePreviewProps) {
  return (
    <StillFrame>
      <LeafSearch settings={settings} hikers={hikers} seed={1} onDone={noop} still />
    </StillFrame>
  );
}

function PileJumpStill({ settings, hikers }: MinigamePreviewProps) {
  return (
    <StillFrame>
      <PileJump settings={settings} hikers={hikers} seed={1} onDone={noop} still />
    </StillFrame>
  );
}

function LeafRakerStill({ settings, hikers }: MinigamePreviewProps) {
  return (
    <StillFrame>
      <LeafRaker settings={settings} hikers={hikers} seed={1} onDone={noop} still />
    </StillFrame>
  );
}

function HikerDiceStill({ settings, hikers }: MinigamePreviewProps) {
  return (
    <StillFrame>
      <HikerDice settings={settings} hikers={hikers} seed={1} onDone={noop} still />
    </StillFrame>
  );
}

function CocoaCounterStill({ settings, hikers }: MinigamePreviewProps) {
  return (
    <StillFrame>
      <CocoaCounter settings={settings} hikers={hikers} seed={1} onDone={noop} still />
    </StillFrame>
  );
}

function CampfireSingAlongStill({ settings, hikers }: MinigamePreviewProps) {
  return (
    <StillFrame>
      <CampfireSingAlong settings={settings} hikers={hikers} seed={1} onDone={noop} still />
    </StillFrame>
  );
}

function BerryPatchStill({ settings, hikers }: MinigamePreviewProps) {
  return (
    <StillFrame>
      <BerryPatch settings={settings} hikers={hikers} seed={1} onDone={noop} still />
    </StillFrame>
  );
}

function EmberWatchStill({ settings, hikers }: MinigamePreviewProps) {
  return (
    <StillFrame>
      <EmberWatch settings={settings} hikers={hikers} seed={1} onDone={noop} still />
    </StillFrame>
  );
}

function HailstormStill({ settings, hikers }: MinigamePreviewProps) {
  return (
    <StillFrame>
      <Hailstorm settings={settings} hikers={hikers} seed={1} onDone={noop} still />
    </StillFrame>
  );
}

function CorralStill({ settings, hikers }: MinigamePreviewProps) {
  return (
    <StillFrame>
      <Corral settings={settings} hikers={hikers} seed={1} onDone={noop} still />
    </StillFrame>
  );
}

function SortResourceStill({ settings, hikers }: MinigamePreviewProps) {
  return (
    <StillFrame>
      <SortResource settings={settings} hikers={hikers} seed={1} onDone={noop} still />
    </StillFrame>
  );
}

function MapCompassStill({ settings, hikers }: MinigamePreviewProps) {
  return (
    <StillFrame>
      <MapCompass settings={settings} hikers={hikers} seed={1} onDone={noop} still />
    </StillFrame>
  );
}

function CanoeCarryStill({ settings, hikers }: MinigamePreviewProps) {
  return (
    <StillFrame>
      <CanoeCarry settings={settings} hikers={hikers} seed={1} onDone={noop} still />
    </StillFrame>
  );
}

function ShadowPuppetsStill({ settings, hikers }: MinigamePreviewProps) {
  return (
    <StillFrame>
      <ShadowPuppets settings={settings} hikers={hikers} seed={1} onDone={noop} still />
    </StillFrame>
  );
}

function CoverMeStill({ settings, hikers }: MinigamePreviewProps) {
  return (
    <StillFrame>
      <CoverMe settings={settings} hikers={hikers} seed={1} onDone={noop} still />
    </StillFrame>
  );
}

function LostMazeStill({ settings, hikers }: MinigamePreviewProps) {
  return (
    <StillFrame>
      <LostMaze settings={settings} hikers={hikers} seed={1} onDone={noop} still />
    </StillFrame>
  );
}

function SupplyLineStill({ settings, hikers }: MinigamePreviewProps) {
  return (
    <StillFrame>
      <SupplyLine settings={settings} hikers={hikers} seed={1} onDone={noop} still />
    </StillFrame>
  );
}

function BearBreakfastStill({ settings, hikers }: MinigamePreviewProps) {
  return (
    <StillFrame>
      <BearBreakfast settings={settings} hikers={hikers} seed={1} onDone={noop} still />
    </StillFrame>
  );
}

function TrailCrewStill({ settings, hikers }: MinigamePreviewProps) {
  return (
    <StillFrame>
      <TrailCrew settings={settings} hikers={hikers} seed={1} onDone={noop} still />
    </StillFrame>
  );
}

function BuildTentStill({ settings, hikers }: MinigamePreviewProps) {
  return (
    <StillFrame>
      <BuildTent settings={settings} hikers={hikers} seed={1} onDone={noop} still />
    </StillFrame>
  );
}

function LogjamStill({ settings, hikers }: MinigamePreviewProps) {
  return (
    <StillFrame>
      <Logjam settings={settings} hikers={hikers} seed={1} onDone={noop} still />
    </StillFrame>
  );
}

function SunSparkStill({ settings, hikers }: MinigamePreviewProps) {
  return (
    <StillFrame>
      <SunSpark settings={settings} hikers={hikers} seed={1} onDone={noop} still />
    </StillFrame>
  );
}

function TumbleBoxStill({ settings, hikers }: MinigamePreviewProps) {
  return (
    <StillFrame>
      <TumbleBox settings={settings} hikers={hikers} seed={1} onDone={noop} still />
    </StillFrame>
  );
}

function TlcNeededStill({ settings, hikers }: MinigamePreviewProps) {
  return (
    <StillFrame>
      <TlcNeeded settings={settings} hikers={hikers} seed={1} onDone={noop} still />
    </StillFrame>
  );
}

function ClearTrailStill({ settings, hikers }: MinigamePreviewProps) {
  return (
    <StillFrame>
      <ClearTrail settings={settings} hikers={hikers} seed={1} onDone={noop} still />
    </StillFrame>
  );
}

function WaterFilterStill({ settings, hikers }: MinigamePreviewProps) {
  return (
    <StillFrame>
      <WaterFilter settings={settings} hikers={hikers} seed={1} onDone={noop} still />
    </StillFrame>
  );
}

/** Still frames of the games, each in its `StillFrame` (the Gallery and the testing tab). */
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
  sortResource: SortResourceStill,
  buildTent: BuildTentStill,
  trailCrew: TrailCrewStill,
  bearBreakfast: BearBreakfastStill,
  supplyLine: SupplyLineStill,
  lostMaze: LostMazeStill,
  mapCompass: MapCompassStill,
  canoeCarry: CanoeCarryStill,
  coverMe: CoverMeStill,
  shadowPuppets: ShadowPuppetsStill,
  logjam: LogjamStill,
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
  pineconePlinko: PineconePlinkoStill,
  roccoShellGame: RoccoShellGameStill,
  snakeSlots: SnakeSlotsStill,
  resourceMemory: ResourceMemoryStill,
  sunSpark: SunSparkStill,
  tumbleBox: TumbleBoxStill,
  waterFilter: WaterFilterStill,
  clearTrail: ClearTrailStill,
  tlcNeeded: TlcNeededStill,
};
