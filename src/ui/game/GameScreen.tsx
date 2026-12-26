/**
 * The game screen (docs/mockups/Main.dc.html): the backdrop, the map and the
 * floating panels, laid out on the 1600×1000 stage.
 *
 * Moving: select a hiker, click a gold tile, check the cost preview, confirm.
 * Move All: pick who comes along, then a tile. Sleep: confirm under the grid.
 */
import { ActionWheel, WheelCard } from './ActionWheel';
import screen from './GameScreen.module.css';
import wheelStyles from './ActionWheel.module.css';
import { extraActionFrom, ringFit, wheelActionsFor, wheelGlideTarget } from './wheel';
import { useActionsLook, useNightLight, useWeatherEffects } from '../app/lookSettings';
import { lanternHolders } from '../map/nightPools';
import { audio, sfx } from '../../audio/engine';
import { useGameSounds } from '../../audio/useGameSounds';
import { useAmbience } from '../../audio/useAmbience';
import { MUSIC_LAYER, useMusic } from '../../audio/useMusic';
import { dbToGain } from '../../audio/music';
import { NIGHT_GROUP } from '../../audio/gameSounds';
import { MAP_STYLE, u } from '../../config/mapStyle';
import { landRect } from '../map/illustrated/land/model';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { flushSync } from 'react-dom';
import { BALANCE } from '../../config/balance';
import { injuryLimit, injuryRaiseTo, practicesOf } from '../../config/difficulty';
import { CONDITIONS } from '../../content/conditions';
import { ordinalWord } from '../app/ordinal';
import {
  actionLosses,
  forecastStartOfDay,
  lossesIn,
  type MoraleLoss,
  hikersOnTile,
  hikersWhoHaventActed,
  atLastSection,
  knownInDemand,
  abilitiesFor,
  abilityOptions,
  isHikeOver,
  summitReached,
  isAccomplished,
  isRevealed,
  sleepEnergyFor,
  sittersOn,
  fireLitOn,
  hasFireCompany,
  statMax,
  STAT_NAMES,
  mapTargets,
  itemText,
  nodeOfItem,
  qualityOf,
  tilesAhead,
  validateAction,
  wonderTile,
  tendAmount,
  tendCost,
  stormTomorrow,
  stormRowsADay,
  stormFast,
  treesOf,
  type Action,
  type BiomeId,
  type GameState,
  type Hiker,
  type HikerId,
  type EquipSlot,
  type TileId,
  type WeatherId,
  negativeConditions,
} from '../../engine';
import { gameStore, passStore, usePasses } from '../app/gameStore';
import { cashOutCaps } from '../../store/cashOut';
import {
  CASH_OUT,
  KEEP_HIKING,
  cashOutLine,
  cashOutMenu,
  cashOutTitle,
} from '../cashOut/cashOutWords';
import { opensBlackDiamond } from '../levels/howHard';
import { CARDS, ITEMS } from '../../content';
import { useUiMode } from '../app/uiMode';
import { Backdrop } from '../backdrop/Backdrop';
import { TrailLog } from '../log/TrailLog';
import { MapControls, RouteLegend } from '../map/MapControls';
import { useTabHeld } from '../map/useTabHeld';
import { waitingOf } from '../map/waiting';
import { shownMapStyle, useMapStyle, useWholeMap } from '../map/mapStyleSetting';
import { mapGeometry } from '../map/illustrated/geometry';
import { hikeLand } from '../map/illustrated/landAhead';
import { LandReadyNote } from '../map/illustrated/LandReadyNote';
import { landPhase, showLand, useLand } from '../map/illustrated/landService';
import { LandCanvas } from '../map/illustrated/LandCanvas';
import { Legend, MapCorners, PlaceLabels } from '../map/illustrated/IllustratedOverlay';
import { Folds, Sheet } from '../map/illustrated/PaperSheet';
import { paintedPlaces, type MaskGrid } from '../map/illustrated/land/mask';
import { FieldView, StampBoxes } from '../map/illustrated/MapDebugLayers';
import { boardwalksIn, paletteFor, PALETTES } from '../map/illustrated/land/palette';
import { buildWater, waterRide } from '../map/water/model';
import { RevealSource } from '../map/water/paint';
import type { Ride } from '../map/water/WaterRide';
import { shimmerFor } from '../map/weather/sim';
import { landDebugOf, paintOverridden, useMapDebug } from '../map/illustrated/mapDebug';
import { landGrade } from '../map/illustrated/grade';
import { useReducedMotion } from '../app/useReducedMotion';
import illustrated from '../map/illustrated/Illustrated.module.css';
import { placer } from '../map/illustrated/geometryContext';
import { hikerColor } from '../../content/characters';
import { mapFlags } from '../cosmetics/flagLook';
import {
  clampCamera,
  CHECKPOINT_HEX,
  focusOn,
  HEX,
  panBy,
  scrollAbove,
  viewOf,
  startZoomOf,
  worldToStage,
  type Camera,
} from '../map/mapLayout';
import { hikeBounds } from '../map/hikeBounds';
import { createCameraStore } from '../map/cameraStore';
import { glideCamera } from '../map/cameraGlide';
import { FollowCamera } from '../map/FollowCamera';
import { mapCover } from './mapCover';
import { SuddenMusicToast } from './SuddenMusicToast';
import { useSuddenMusic } from './useSuddenMusic';
import { useStableCallback } from '../app/useStableCallback';
import type { TileMark } from '../map/MapTile';
import { MapView } from '../map/MapView';
import { SideRail } from '../map/SideRail';
import type { ActionId } from '../panels/hikerInfo';
import { PartyFrames } from '../panels/PartyFrames';
import { AbundanceCard, BiomeCard, DayBar, MenuButton } from '../panels/TopBar';
import { setPanelCollapsed } from '../panels/panelState';
import { Abilities, TurnPanel, type AbilityFocus, type StashPick } from '../panels/TurnPanel';
import { ChallengeResult } from '../challenge/ChallengeResult';
import { RevealedCard } from '../challenge/RevealedCard';
import { TrialChips } from '../challenge/TrialChips';
import { TrialDetails } from '../challenge/TrialWindow';
import { showsResult, type ResultToShow } from '../challenge/showsResult';
import { ChallengeWindow } from '../challenge/ChallengeWindow';
import { CardReveal } from '../reveal/CardReveal';
import { HIS_SONG } from '../reveal/monsterSong';
import { WoodsMonsterEntrance, type MonsterEntrance } from '../reveal/WoodsMonsterEntrance';
import { NatureBurst } from '../burst/NatureBurst';
import type { MonsterTook } from '../burst/burstPlan';
import {
  busyGuard,
  CHALLENGE_MOMENT,
  demoAfterCrash,
  recoveredIn,
  twiceInARow,
  useRecovered,
} from '../app/busyMarker';
import { crumbs } from '../app/crumbs';
import { OpportunityWindow } from '../opportunity/OpportunityWindow';
import { passedAsOpened, revealCardsFor, type PassedOpening } from '../reveal/revealFor';
import { LevelUpScreen } from '../levelUp/LevelUpScreen';
import { CrateScreen } from '../crates/CrateScreen';
import { GeoCacheScreen } from '../geocache/GeoCacheScreen';
import { geoCacheOpener } from '../../engine/challenges/geoCache';
import { PresentFx } from '../presents/PresentFx';
import { OPEN_WONDER_EVENT, WonderWindow } from '../wonder/WonderWindow';
import { StormNotice } from '../weather/StormNotice';
import { areaCorner, areaMarks, areaShown, lastBanner, paletteBandsFor } from '../map/areaLook';
import { AreaBanner, AreaFire } from '../map/NightmareLayers';
import type { PaletteBand } from '../map/illustrated/land/model';
import { smogCovered, smogHere, smogNow } from '../../engine/smog';
import { SmogNotice } from '../weather/SmogNotice';
import { EndlessRows, TrailGoesOn } from './Endless';
import { blackDiamondScore } from '../../engine/score';
import { beforeFirstAction } from '../../engine/trails';
import { startLevelNote } from '../levels/howHard';
import { WeatherScreen } from '../weather/WeatherScreen';
import { useRecapLands } from '../recap/recapLand';
import { HikeEnd, HikeEndStamps, PreviewEnd } from '../summit/HikeEnd';
import { summitPreview, useSummitPreview } from '../summit/summitPreview';
import { useRunClock } from '../runClock/useRunClock';
import { StationScreen } from '../station/StationScreen';
import { stationArt } from '../station/stationArt';
import { ScavengeWindow } from '../scavenge/ScavengeWindow';
import { TakeFly, type Fly } from '../scavenge/TakeFly';
import { tookLabel } from '../scavenge/tookWords';
import { CraftWindow, type CraftTab } from '../craft/CraftWindow';
import { TrailShopWindow } from '../trail/TrailShopWindow';
import { shopRanger } from '../trail/popupLook';
import { usePopupPing } from '../trail/usePopupPing';
import { PreviewLayer } from '../preview/PreviewLayer';
import { DragLayer } from '../drag/DragLayer';
import type { DragPayload, DragState, DropTarget } from '../drag/drag';
import {
  canDragHiker,
  hikerDropTiles,
  mapDrop,
  mapDropOptions,
  portraitDrop,
  slotDrop,
  tileDrop,
} from '../drag/dropRules';
import { RESOURCES } from '../../content/resources';
import { packClick, type PackClick } from './packClick';
import { BinocularsWindow } from '../challenge/BinocularsWindow';
import { DropAsk, type DropAskProps } from '../drag/DropAsk';
import { ItemDropsContext, type ItemDrops } from '../drag/itemDrops';
import type { ScoutFx } from '../map/MapView';
import { STAT_META, tileName } from '../panels/hikerInfo';
import { CapsPill, DayPill } from '../simple/SimpleTop';
import { SimpleTurn } from '../simple/SimpleTurn';
import { Stage } from '../stage/Stage';
import { ComputerBox } from '../stage/ComputerBox';
import { useLivePhoneWidth } from '../stage/liveStage';
import { PhoneHike } from '../phoneHike/PhoneHike';
import { abandonMessage } from './abandonMessage';
import { extraChipsShow, toastSpan, toastTop } from '../phoneHike/layout';
import { ConfirmDialog, DontAskAgain } from './ConfirmDialog';
import { checksQuiet, quietChecks, useTraitWarnings } from '../app/traitWarnings';
import { forecastView, TraitViewContext, type TraitView } from '../traits/forecastView';
import { MovePopover } from './MovePopover';
import { StashMenu } from './StashMenu';
import {
  bringChoices,
  dragCostText,
  bringOptions,
  movePreview,
  moveTargets,
  nextReadyHiker,
  popupAction,
  bringWithout,
  theirBring,
  type MoveMode,
} from './movePlan';
import {
  GroupConfirm,
  GroupOwnTile,
  SleepConfirm,
  TacticalPick,
  TendConfirm,
  WatchConfirm,
  FireConfirm,
} from './TurnExtras';
import {
  orderNumbers,
  startGroup,
  stepGroup,
  toggleInGroup,
  type GroupKind,
  type GroupRun,
  skipWords,
  groupMoveTargets,
} from './groupTurn';
import { NightEventWindow, type NightEventShown } from '../night/NightEventWindow';
import { NightCamp } from '../night/NightCamp';
import { loadImages } from '../loading/decode';
import { LoadingScreen } from '../loading/LoadingScreen';
import { spotlight, spotlightView, stageToClient, type Point } from '../transition/transition';
import {
  canOpenBigScreen,
  dueAfterStation,
  dueBeforeCheckIn,
  screenChange,
  weatherCanShow,
  type ScreenView,
} from './bigScreens';
import { bigDone } from './bigDone';
import { BigDoneButton } from './BigDoneButton';
import { NextStepButton } from './NextStepButton';
import { EncounterButtons } from './EncounterButtons';
import { encountersFor } from './encounters';
import { nextStep, useMoveOn } from './nextStep';
import { STATION_THEME_BY_ID } from '../../content/stations';
import { HikerPicker } from '../night/HikerPicker';
import { SkillTrails } from '../trails/SkillTrails';
import { PartyLevel } from '../trails/PartyLevel';
import { useSkillTrails } from '../trails/useSkillTrails';
import { MinigameFlow } from '../minigames/MinigameFlow';
import {
  changesOf,
  coopTeamsFor,
  finishAction,
  minigameHikersFor,
  popupFor,
} from '../challenge/minigameOnTile';
import { atTrailhead } from '../../engine/challenges/infoboard';
import { gogglesOn } from '../../engine/items/phoneApps';
import { signsShowing } from '../../engine/challenges/trailSign';
import { debugEnabled } from '../debug/debugEnabled';
import { deviceLine, isPhone, useIsPhone, usePhoneLayout } from '../app/device';
import { CancelButton } from '../touch/CancelButton';
import { useAutoPass, useShowPlaced } from '../debug/testingSettings';
import { InfoboardWindow } from '../infoboard/InfoboardWindow';
import { InjuryDiamonds } from '../hikers/InjuryDiamonds';
import { InjuryFlash } from '../injury/InjuryFlash';
import { PartyInjuries } from '../injury/PartyInjuries';
import { useInjuryFlashQueue } from '../injury/useInjuryFlash';
import { minigameModsOf } from '../../minigames/customMods';
import { biome } from '../../content/biomes';
import { rulesLines } from '../custom/customWindow';
import { LevelRow, PerfectionTrackerWindow } from '../perfection/PerfectionTracker';
import { roundKey } from '../../engine/online';
import { trackerOn } from '../../engine/perfection';
import { boxOf } from '../app/fromScreen';
import {
  isLastTurn,
  isOnline,
  isUp,
  ownerOf,
  playerAt,
  playerUp,
  turnReason,
  viewerOf,
  type PlayerIndex,
} from '../../engine/coop';
import { pointsFor, pointsOf } from '../../engine/points';
import type { Then } from '../../store/gameStore';
import { OnlineHikeContext, type OnlineHikeView } from '../online/hike/context';
import { useTurnTimer, useYourMove } from '../online/hike/notices';
import { frameChips, myGo, useFrame, useHikeMgRoom } from '../online/hike/mgFrame';
import { usePracticing } from '../online/hike/practicing';
import { OnlineMinigame } from '../online/hike/OnlineMinigame';
import { OnlineLayer } from '../online/hike/OnlineLayer';
import { TradeBits } from '../trade/TradeBits';
import { TradeWindow } from '../trade/TradeWindow';
import { TradeWaysContext } from '../trade/tradeWays';
import { useTrades } from '../trade/useTrades';
import { PlanArrows } from '../online/hike/PlanArrows';
import { useReads } from '../online/hike/reads';
import { onlineStore, useAway, useHostUp, useIsHost } from '../online/onlineStore';
import { REQUEST } from '../online/onlineWords';
import { hasContinued, meOf, ownIds, tapColors, type PlanMark } from '../online/trail';
import { onlineActions } from '../online/translate';
import { TurnChip } from '../coop/TurnChip';
import { HandoffScreen } from '../coop/HandoffScreen';
import { BringAskDialog } from '../coop/BringAskHead';
import { endTurnCheck, panelHeader } from '../coop/coopWords';

const PHASE_WORD = { morning: 'morning', afternoon: 'afternoon', night: 'night' } as const;

/**
 * The night camp recap, the hiker picker and Skill Trails from it
 * (35-ui-overhaul.md, section 7). `ending`: opened by ending the night, which
 * ends once they close; otherwise from the Party LV pill.
 */
interface CampOpen {
  step: 'recap' | 'picker' | 'trails';
  hikerId?: string;
  ending: boolean;
}

/** How long scouting effects stay on the map. */
const FX_MS = 5500;

/** What the player is in the middle of doing. */
type Mode =
  | { kind: 'idle' }
  /** The wheel's Move (35-ui-overhaul.md, section 4): a click on a glowing tile walks there. */
  | { kind: 'walk' }
  | { kind: 'moveAll'; bring: HikerId[]; ride?: true }
  | { kind: 'sleep' }
  | { kind: 'watch' }
  | { kind: 'fire' }
  | { kind: 'tend' }
  /** A map tool waiting for its tile (a Scanner, a Paver…). */
  | { kind: 'tool'; itemUid: string }
  /** A usable trait waiting for its tile (Rule Changer; Phase 10.7). */
  | { kind: 'abilityTile'; abilityId: string };

/** What submitting to an injury does for this hiker: the injury, the bad conditions it ends, the stats it lifts, passing out. */
function injureMessage(h: Hiker, passOutAt: number, line: number): string {
  const n = h.injuries + 1;
  const low = STAT_NAMES.filter((s) => h.stats[s] < line).map((s) => STAT_META[s].label);
  const lifts = low.length
    ? ` ${listNames(low)} rise${low.length === 1 ? 's' : ''} to ${line}.`
    : '';
  const bad = negativeConditions(h).map((c) => CONDITIONS[c.id]?.name ?? c.id);
  const ends = bad.length ? ` ${listNames(bad)} end${bad.length === 1 ? 's' : ''}.` : '';
  const out = n >= passOutAt ? ` It’s their ${ordinalWord(n)} injury: they pass out.` : '';
  return `${h.name} takes an injury (${n} of ${passOutAt}).${ends}${lifts}${out} This can’t be undone.`;
}

function listNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
}

/** The actions trait warnings check before they happen (Informative). */
const CHECKED_ACTIONS = new Set<Action['type']>([
  'move',
  'moveAll',
  'scavenge',
  'craft',
  'sleep',
  'keepWatch',
  'tend',
  'eat',
  'give',
  'swap',
  'useAbility',
  'useItem',
  'putOn',
  'takeOff',
  'teach',
  'setUpShelter',
  'packUpShelter',
]);

/** A trait check's title: "Move Cody?", or "Go ahead?" for anything else. */
function checkTitle(action: Action, nameOf: (id: HikerId) => string): string {
  if (action.type === 'move') return `Move ${nameOf(action.hikerId)}?`;
  if (action.type === 'moveAll') return `Move the group with ${nameOf(action.hikerId)}?`;
  return 'Go ahead?';
}

export function GameScreen({
  state,
  onQuit,
  onNewHike,
  onTryAgain,
  onSeeStamps,
  entering = false,
  sandbox = false,
}: {
  state: GameState;
  onQuit(): void;
  /** Starts a new hike straight away (from Summit Reached). */
  onNewHike?(): void;
  /** Hike Abandoned's TRY AGAIN: a new hike with the same party (43-phase-12f.md, section 13). */
  onTryAgain?(): void;
  /** New stamps!'s See stamps: the menu's Gallery on STAMPS (74, section 3.10). */
  onSeeStamps?(): void;
  /** Just in from the title or packing: it opens on the loading screen (36-phase-12b.md, section 2). */
  entering?: boolean;
  /** The tutorial's hike (49, section 9.3): the run clock stays off (it would replace a real hike's). */
  sandbox?: boolean;
}) {
  const { section, hikers } = state;
  // The pass's Hard summits when the hike opened: the first one opens Black Diamond, and
  // its end screen says so (54-game-text.md). A finished hike opened again doesn't.
  const { active: pass } = usePasses();
  const [hardSummitsBefore] = useState(() => pass?.record.summitsBy.hard ?? 0);
  const blackDiamondOpened = !sandbox && opensBlackDiamond(state, hardSummitsBefore);
  // Debug: the end screens with this hike's tally or a sample (43-phase-12f.md, section 12).
  const preview = useSummitPreview();
  const uiMode = useUiMode();
  const simple = uiMode === 'simple';
  // Simple mode starts with the trail log shrunk.
  useEffect(() => {
    if (simple) setPanelCollapsed('log', true);
  }, [simple]);
  // Classic's grid, or the Illustrated map's moved tiles and winding paths (Phase 10.5).
  const chosenStyle = useMapStyle();
  // The debug panel's look-only tools: a land seed, reveal all or none, views, forced weather.
  const dbg = useMapDebug();
  // Settings → Show whole map (Phase 10.6): the land fully painted; tiles as usual.
  const wholeMap = useWholeMap();
  const lookSeed = dbg.seed ?? state.seed;
  const illustratedGeo = useMemo(
    () =>
      mapGeometry(section, {
        style: 'illustrated',
        runSeed: lookSeed,
        sectionIndex: state.sectionIndex,
      }),
    [section, lookSeed, state.sectionIndex],
  );
  const classicGeo = useMemo(
    () =>
      mapGeometry(section, {
        style: 'classic',
        runSeed: state.seed,
        sectionIndex: state.sectionIndex,
      }),
    [section, state.seed, state.sectionIndex],
  );
  // The illustrated land: made in a worker, only for the Illustrated style.
  // Black Diamond's areas (56, section 11.4): one map in three palettes.
  const bandsKey = JSON.stringify(paletteBandsFor(state) ?? []);
  const landReq = useMemo(() => {
    if (chosenStyle !== 'illustrated') return null;
    const bands = JSON.parse(bandsKey) as PaletteBand[];
    return hikeLand(section, illustratedGeo, {
      runSeed: lookSeed,
      sectionIndex: state.sectionIndex,
      bands,
    });
  }, [chosenStyle, section, illustratedGeo, lookSeed, state.sectionIndex, bandsKey]);
  // The area lines and signs, and the smog (56, sections 11.3 and 14).
  const areas = useMemo(() => areaMarks(state), [state]);
  const smog = useMemo(() => {
    if (!smogHere(state)) return undefined;
    const covered = smogCovered(state);
    return {
      covered,
      clear: Object.keys(state.section.tiles).filter((id) => !covered.has(id)),
      on: smogNow(state),
    };
  }, [state]);
  const land = useLand(landReq);
  // A land that came late waits for SHOW IT, or for the next phase (97, section 1.2).
  const landPhaseNow = `${state.seed}:${state.day}:${state.phase}`;
  useEffect(() => landPhase(landPhaseNow), [landPhaseNow]);
  // The trail recap's maps, drawn as the hike ends (97, section 2).
  useRecapLands(state);
  const reduceMotion = useReducedMotion();
  // If the land fails, or while it's late, this section uses the classic map.
  const mapStyle = shownMapStyle(chosenStyle, land);
  const geo = mapStyle === 'illustrated' ? illustratedGeo : classicGeo;
  // The illustrated map is a paper sheet (Phase 10.6): its land plus the margin.
  const sheet = useMemo(() => {
    if (!landReq) return undefined;
    const land = landRect(landReq.input.tiles, landReq.input.hexR);
    const m = u(MAP_STYLE.sheet.margin);
    return {
      land,
      x0: land.x0 - m,
      y0: land.y0 - m,
      width: land.width + 2 * m,
      height: land.height + 2 * m,
    };
  }, [landReq]);
  // The camera's bounds: the paper sheet or the tiles, and Phone mode's further zoom (68, section 4).
  const phone = useIsPhone();
  // The hike laid out for a phone (70-phone-hike.md): the phone stage, and the camera framing
  // its free area. Its width once the stage is up (kept through a moment without it).
  const phoneLayout = usePhoneLayout();
  const livePhoneWidth = useLivePhoneWidth();
  const [phoneWidthSeen, setPhoneWidthSeen] = useState<number | null>(null);
  if (livePhoneWidth !== null && livePhoneWidth !== phoneWidthSeen) {
    setPhoneWidthSeen(livePhoneWidth);
  }
  const phoneWidth = livePhoneWidth ?? phoneWidthSeen;
  const phoneStageWidth = phoneWidth ?? BALANCE.phone.layout.minWidth;
  const bounds = useMemo(
    () =>
      hikeBounds(
        section,
        mapStyle === 'illustrated' ? sheet : undefined,
        phone,
        phoneLayout ? { stageWidth: phoneStageWidth } : undefined,
      ),
    [mapStyle, sheet, section, phone, phoneLayout, phoneStageWidth],
  );
  const landReady = mapStyle === 'illustrated' && land.status === 'ready' ? land.result : undefined;
  // Water that moves (43-phase-12f.md, section 7): made once from the land's grid. A tile
  // whose centre is on the water puts its hikers in a kayak or waist-deep.
  const water = useMemo(() => {
    if (!landReady || !landReq) return undefined;
    const name = landReq.input.palette;
    const pal = PALETTES[name];
    const model = buildWater(
      {
        ...landReady.debug,
        x0: landReady.x0,
        y0: landReady.y0,
        width: landReady.width,
        height: landReady.height,
      },
      {
        seed: (landReq.input.runSeed * 31 + landReq.input.sectionIndex) >>> 0,
        ocean: !!pal.land?.ocean,
        still: name === 'marsh',
        ...(landReady.sea ? { sea: landReady.sea } : {}),
      },
    );
    const rides = new Map<string, { kind: Ride; water: string }>();
    for (const t of landReq.input.tiles) {
      const kind = waterRide(model, t);
      if (kind) rides.set(t.id, { kind, water: pal.water.water });
    }
    return { model, rides };
  }, [landReady, landReq]);
  // The loading screen waits for the land's first frame (36-phase-12b.md, section 2).
  const [landDrawn, setLandDrawn] = useState<string | null>(null);
  const trailPainted = mapStyle !== 'illustrated' || !landReq || landDrawn === landReq.key;
  // Place names show once the paint covers their spot (one string, so it only re-renders on a change).
  const [shownKey, setShownKey] = useState('');
  const shown = useMemo(() => new Set(shownKey ? shownKey.split('\n') : []), [shownKey]);
  // The land's reveal mask, shared with the water layer (the coast's waves show only where it's painted).
  const [reveal] = useState(() => new RevealSource());
  const onMask = (paintAt: (x: number, y: number) => number, mask: MaskGrid, growing?: boolean) => {
    // The water's shores are cut to the mask once the reveal has finished
    // spreading, not on each of its frames (71-phone-select-and-audit.md, section 6.1).
    if (!growing) reveal.set(mask);
    if (!landReady) return;
    setShownKey(
      paintedPlaces(landReady.features.places, paintAt)
        .map((p) => p.name)
        .join('\n'),
    );
  };
  // A name seen for the first time: "Found …" in the trail log, once (not while debug paints it).
  const paintForced = paintOverridden(dbg) || wholeMap;
  useEffect(() => {
    if (!landReady || paintForced) return;
    for (const p of landReady.features.places) {
      if (!shown.has(p.name)) continue;
      if (gameStore.getState()?.foundPlaces?.includes(p.name)) continue;
      gameStore.dispatch({ type: 'foundPlace', name: p.name });
    }
  }, [shown, landReady, paintForced]);
  const place = placer(section, geo);
  // An online hike (87-online-co-op.md): moves are planned, everyone's at once.
  const online = isOnline(state);
  const isHost = useIsHost();
  /** A joiner's taps the host hasn't answered yet. */
  const onItsWay = useRef(new Set<string>());
  // Start on the first hiker who still has their action (useful after Continue).
  const [selectedId, setSelectedId] = useState<HikerId | null>(
    () =>
      (
        hikers.find((h) => h.status === 'active' && !h.acted && isUp(state, h.id)) ??
        hikers.find((h) => h.status === 'active' && isUp(state, h.id)) ??
        hikers.find((h) => h.status === 'active')
      )?.id ?? null,
  );
  // Pass and play (72, section 3.1): a new turn picks its first hiker who can still act.
  // Their tokens dim (72, section 3.3); one set per state, so the map's memo holds.
  const notUpIds = useMemo(
    () =>
      new Set(
        // Online nobody waits for a turn, so nobody dims (87, section 6).
        state.coop && !isOnline(state)
          ? state.hikers.filter((h) => h.status === 'active' && !isUp(state, h.id)).map((h) => h.id)
          : [],
      ),
    [state],
  );
  const turnKey = online
    ? // Online: a new phase, or an extra round (87, section 4.5).
      roundKey(state)
    : state.coop
      ? `${state.coop.turn.at}:${state.coop.turn.player}`
      : '';
  const [turnSeen, setTurnSeen] = useState(turnKey);
  if (turnKey !== turnSeen) {
    setTurnSeen(turnKey);
    const first =
      hikers.find((h) => h.status === 'active' && !h.acted && isUp(state, h.id)) ??
      (online && state.coop?.round
        ? undefined
        : hikers.find((h) => h.status === 'active' && isUp(state, h.id)));
    if (first) setSelectedId(first.id);
  }
  const selected = hikers.find((h) => h.id === selectedId) ?? hikers[0];
  const [wheelOpen, setWheelOpen] = useState(true);
  const [abilitiesOpen, setAbilitiesOpen] = useState(false);
  // A new hiker up (picked, or the next one after an action): the wheel pops over them
  // if they can still act.
  const [wheelSeen, setWheelSeen] = useState(selected?.id);
  if (selected?.id !== wheelSeen) {
    setWheelSeen(selected?.id);
    setWheelOpen(
      !!selected &&
        selected.status === 'active' &&
        !selected.acted &&
        // On a phone it leaves the bottom of the map to the big DONE (97, section 3.1).
        !(phoneLayout && bigDone(state)) &&
        // Online: another player's is only to look at; one with a move planned is settled.
        (!online || (isUp(state, selected.id) && !state.coop?.plans?.[selected.id])),
    );
  }
  const [note, setNote] = useState<string | undefined>();
  const [mode, setMode] = useState<Mode>({ kind: 'idle' });
  // The action wheel (35-ui-overhaul.md, section 4): open over the selected hiker, or the side grid.
  const actionsLook = useActionsLook();
  const nightLight = useNightLight();
  const weatherEffects = useWeatherEffects();
  const wheelLook = actionsLook === 'wheel';

  const [pendingTile, setPendingTile] = useState<TileId | null>(null);
  /** The round END was pressed in, so the question goes with it if the round does. */
  const [confirmEnd, setConfirmEnd] = useState<string | null>(null);
  // Pass and play's END check: a turn ends with hikers who haven't acted (72, section 3.1).
  const [confirmTurn, setConfirmTurn] = useState(false);
  // A hiker the player asked to abandon the hike, waiting on the confirm.
  const [confirmAbandon, setConfirmAbandon] = useState<HikerId | null>(null);
  // Endless (56, section 15.3): END THE HIKE in the game menu replaces a hiker's Abandon.
  const abandonFor = state.endless ? undefined : setConfirmAbandon;
  const [confirmEndHike, setConfirmEndHike] = useState(false);
  const endHikeFromMenu =
    state.endless && !isHikeOver(state) ? () => setConfirmEndHike(true) : undefined;
  /** Cashing out from the menu (95, section 3.1): on one device only; what it pays now. */
  const [confirmCashOut, setConfirmCashOut] = useState(false);
  const cashOut = useMemo(
    () => (pass && !online ? cashOutCaps(pass, state) : null),
    [pass, online, state],
  );
  const cashOutFromMenu = cashOut
    ? { cashOut: { label: cashOutMenu(cashOut), onAsk: () => setConfirmCashOut(true) } }
    : {};
  /** Submit to injury (Wyatt, Nov 14), waiting for a yes. */
  const [confirmInjure, setConfirmInjure] = useState<HikerId | null>(null);
  // The card just taken, shown for a moment before the scavenge window closes.
  /** Kept scavenge cards on their way into a pack (Nov 14 update). */
  const [flies, setFlies] = useState<Fly[]>([]);
  // A map tool's tile, waiting for the player to say yes.
  // Binoculars' window (42-phase-12e.md, section 5): just used (with uses left), or look only.
  const [binoculars, setBinoculars] = useState<{ tileId: TileId; usesLeft?: number } | null>(null);
  /** Rule Changer's tile, waiting for "Yes, use it". */
  const [abilityTileId, setAbilityTileId] = useState<TileId | null>(null);
  // Scouting just done: the map plays its sweep and numbers for a few seconds.
  const [fx, setFx] = useState<ScoutFx[]>([]);
  useEffect(() => {
    if (!fx.length) return;
    const t = setTimeout(() => setFx([]), FX_MS);
    return () => clearTimeout(t);
  }, [fx]);
  // The Craft window: whose, and on which tab.
  const [craftOpen, setCraftOpen] = useState<{ hikerId: string; tab: CraftTab } | null>(null);
  /** The tile whose Merchant or Traveling Trader is open. */
  const [shopTile, setShopTile] = useState<TileId | null>(null);
  // The Art gallery's RANGERS (76, section 5.6): opening a pop-up Merchant's or the
  // Trader's window meets them.
  const metRanger = shopTile ? shopRanger(state.section, shopTile) : null;
  const passId = pass?.id;
  useEffect(() => {
    if (metRanger && passId) passStore.meetRanger(passId, metRanger);
  }, [metRanger, passId]);
  // The Trail Infoboard (25-challenges-on-the-map.md, section 2), and the tile it just found.
  const [infoboardOpen, setInfoboardOpen] = useState(false);
  const [foundPin, setFoundPin] = useState<TileId | null>(null);
  useEffect(() => {
    if (!foundPin) return;
    const t = window.setTimeout(() => setFoundPin(null), 4000);
    return () => window.clearTimeout(t);
  }, [foundPin]);
  /** A drag in progress (Nov 14 update): a hiker being dragged to a tile. */
  const [drag, setDrag] = useState<DragState | null>(null);
  /** A drop that asks first (eat, feed, place, use a map tool), where it was dropped. */
  const [ask, setAsk] = useState<Omit<DropAskProps, 'onCancel'> | null>(null);
  // ── Trait warnings (Phase 10a) ──
  const warnings = useTraitWarnings();
  /** The move the open pop-up would make, for the live forecast. */
  const [popoverAction, setPopoverAction] = useState<Action | null>(null);
  /** An action that would cost someone Morale through a trait, waiting on a yes (Informative). */
  // Move all with the other player's hikers waits for their yes (74, section 1.2).
  const [askBring, setAskBring] = useState<{
    moverId: HikerId;
    tileId: TileId;
    bring: HikerId[];
    theirs: HikerId[];
    where: string;
    /** A SLEIGH RIDE (85, section 5.1). */
    ride: boolean;
  } | null>(null);
  const [traitCheck, setTraitCheck] = useState<{ action: Action; losses: MoraleLoss[] } | null>(
    null,
  );
  const [dontAsk, setDontAsk] = useState(false);
  // ── Multi-select (Nov 14 update) ──
  /** Hikers picked for one action each, in turn order (two or more, or none). */
  const [group, setGroup] = useState<HikerId[]>([]);
  /** The Select toggle (for touch): taps pick hikers for the group. */
  const [picking, setPicking] = useState(false);
  // The phone layout: each tap on the map closes its open drawer (70-phone-hike.md, sections 5–7).
  const [mapTaps, setMapTaps] = useState(0);
  /** The group's action, waiting for Go (and, for a move, a tile). */
  const [groupAsk, setGroupAsk] = useState<{ kind: GroupKind; tileId?: TileId } | null>(null);
  /** A group action going through its hikers one by one. */
  const [run, setRun] = useState<GroupRun | null>(null);
  /** Who the group's action skipped, and why: stays up until the next pick. */
  const [skipNote, setSkipNote] = useState<string | undefined>();
  const runRef = useRef(run);
  useEffect(() => {
    runRef.current = run;
  });
  // The resource or item whose give / return menu is open.
  const [stash, setStash] = useState<StashPick | null>(null);
  // A frame's short note: why a drop couldn't be given (42-phase-12e.md, section 7).
  const [frameNotes, setFrameNotes] = useState<{ hikerId: HikerId; text: string; key: number }[]>(
    [],
  );
  const noteKey = useRef(0);
  // After a Risk roll, a Challenge space or an opportunity: what happened.
  const [result, setResult] = useState<ResultToShow | null>(null);
  // A Trial in progress whose details are open (from its chip).
  const [trialOpen, setTrialOpen] = useState<string | null>(null);
  // Trial tiles on the map: orange where it was revealed, red for Rocco's tile.
  // A card revealed early whose small pop-up is open (from its tile's icon).
  const [revealedOpen, setRevealedOpen] = useState<TileId | null>(null);
  // The Trail Signs a hiker stands on (51, section 6), each with its latest arrival.
  const signs = useMemo(() => signsInUse(state), [state]);
  // The Wonder pop-up: opened when a Wonder is found or a hiker arrives at it,
  // and from its map icon.
  const [wonderOpen, setWonderOpen] = useWonderOpener(state);
  // Where the end screen's button was going, once New stamps! (74, section 3.10) is seen.
  const [leaving, setLeaving] = useState<(() => void) | null>(null);
  const endNext = (next: (() => void) | undefined) => next && (() => setLeaving(() => next));
  // The weather change screen, when the weather changes (including back to Clear).
  const [weatherShown, setWeatherShown] = useWeatherChange(state);
  // The night event window, when something hit the party at camp.
  const [nightShown, setNightShown] = useNightEvent(state);
  // The new pop-up's ring waits for the morning's windows (51, section 2.3).
  const popupPing = usePopupPing(
    state.sectionIndex,
    section.popup,
    !!nightShown || !!weatherShown || !!state.station,
  );
  // The night camp recap and the hiker picker (35-ui-overhaul.md, section 7).
  const [camp, setCamp] = useState<CampOpen | null>(null);
  // A minigame past its pop-up's PLAY: the map hides under it (75, section 5).
  const [minigamePlaying, setMinigamePlaying] = useState(false);
  // "Move on when everyone has acted" (36-phase-12b.md, section 7).
  const moveOn = useMoveOn();
  // A new biome's loading screen (35-ui-overhaul.md, section 9).
  const [loadingBiome, setLoadingBiome] = useState<BiomeId | null>(() =>
    entering && !isHikeOver(state) ? state.section.biome : null,
  );
  // The hike that ended suddenly reopens with its music waiting; the toast once the trail shows (75, section 6).
  const suddenMusic = useSuddenMusic(`${state.day}:${state.phase}`, !loadingBiome);
  // Sound (Phase 12): what each action did, and the ambience of where the party is.
  useGameSounds(state);
  const selectedTile = selected ? section.tiles[selected.tileId] : undefined;
  // Nothing starts until the loading screen is gone (36-phase-12b.md, section 2).
  useAmbience(
    loadingBiome
      ? { place: 'none' }
      : {
          place: state.station ? 'station' : 'trail',
          biome: section.biome,
          ...(areaShown(state) !== undefined ? { area: areaShown(state) } : {}),
          night: state.phase === 'night',
          weather: state.weather.today,
          river: !!selectedTile?.nodes.some((n) => n.type === 'river' && n.revealed),
          fire:
            !!camp?.ending ||
            hikers.some(
              (h) => h.status === 'active' && section.tiles[h.tileId]?.special === 'campsite',
            ),
          sitting: !!selected && fireLitOn(state, selected.tileId),
        },
  );
  // Skill Trails (Phase 10.7): a window from a hiker frame, full screen at night with points.
  const [trailsOpen, setTrailsOpen] = useSkillTrails(state);
  const openTrails = (hikerId?: HikerId) =>
    setTrailsOpen({ hikerId: hikerId ?? selected?.id ?? hikers[0]?.id ?? '', full: false });
  const toggleTrait = (hikerId: HikerId, traitId: string) =>
    dispatch({ type: 'toggleTrait', hikerId, traitId });
  // Predator Bait: tiles that just got easier, shown in blue until a few seconds
  // after the pop-up closes (Wyatt, Nov 6).
  const easier = useEasierTiles(state, !!state.challenge || !!result);
  // A minigame challenge plays in its pop-up (25-challenges-on-the-map.md, section 3).
  // A Choice space shows both cards in the challenge window first.
  const openChallenge = state.challenge;
  const minigame = useMemo(() => {
    if (!openChallenge || openChallenge.alternative) return undefined;
    const challenge = popupFor(state, openChallenge);
    if (!challenge) return undefined;
    const hikers = minigameHikersFor(state, openChallenge);
    // Pass and play (72, section 7): who plays which hiker, the player up first.
    return { challenge, hikers, coop: coopTeamsFor(state, hikers) };
    // Only a new challenge changes the pop-up: the game runs inside it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openChallenge]);
  // Custom's Perfection Tracker (56, section 2.7): its button and window.
  const tracker = trackerOn(state);
  const [perfectOpen, setPerfectOpen] = useState(false);
  // A Custom hike's Extra Heart and Slower Minigames (56, section 9.7).
  const customRules = state.custom;
  const minigameMods = useMemo(() => minigameModsOf(customRules), [customRules]);
  // The game menu's RULES (56, section 8).
  const customRulesLines = useMemo(
    () => (customRules ? rulesLines(customRules, (id) => biome(id).name) : []),
    [customRules],
  );
  const marks: Partial<Record<string, TileMark>> = Object.fromEntries(
    (state.trials ?? []).flatMap((t) => [
      [t.tileId, 'trial' as const],
      ...(t.targetTile ? [[t.targetTile, 'target' as const] as const] : []),
    ]),
  );
  for (const id of easier) marks[id] = 'easier';
  if (foundPin) marks[foundPin] = 'found';
  if (popupPing && !marks[popupPing]) marks[popupPing] = 'popup';
  // A shop's icon opens its window where one of this turn's active hikers stands (51, section 4).
  const shopTiles = state.hikers.filter((h) => h.status === 'active').map((h) => h.tileId);

  const centerOf = (tileId: string | undefined) => {
    const tile = tileId ? section.tiles[tileId] : undefined;
    return tile ? place.center(tile) : { x: 0, y: 0 };
  };
  const [rawCamera, setCamera] = useState<Camera>(() =>
    focusOn(centerOf(selected?.tileId), startZoomOf(bounds), bounds),
  );
  // A new section (after a station): start on the party at its Trailhead.
  const [cameraSection, setCameraSection] = useState(state.sectionIndex);
  if (state.sectionIndex !== cameraSection) {
    setCameraSection(state.sectionIndex);
    setCamera(
      focusOn(centerOf(selected?.tileId ?? section.trailheadId), startZoomOf(bounds), bounds),
    );
  }
  // The phone layout turned on or off, or the phone stage's width first known: start again on
  // the party, at the layout's start zoom (70-phone-hike.md, section 10).
  const layoutKey = phoneLayout ? (phoneWidth === null ? 'phoneWaiting' : 'phone') : 'computer';
  const [cameraLayout, setCameraLayout] = useState(layoutKey);
  if (layoutKey !== cameraLayout) {
    setCameraLayout(layoutKey);
    setCamera(
      focusOn(centerOf(selected?.tileId ?? section.trailheadId), startZoomOf(bounds), bounds),
    );
  }
  // Keep the camera inside the map even if the map changes under it.
  const camera = clampCamera(rawCamera, bounds);
  // The live camera (68, section 2): a pan, pinch, wheel or zoom button moves it without
  // rendering this screen; `camera` hears of it when the gesture ends. The map keeps it in
  // step with `camera` (useSyncCamera), and what follows the map listens to it.
  const [cameraStore] = useState(() => createCameraStore(camera));
  /** A camera the screen picks (CENTRE, a rail jump, WHERE IS IT?): shown at once, and kept. */
  const moveCamera = useStableCallback((cam: Camera) => {
    cameraStore.set(cam);
    setCamera(cam);
  });
  // The route view (Phase 10.5): the Routes button toggles it; holding Tab shows it too.
  const [routesOn, setRoutesOn] = useState(false);
  const tabHeld = useTabHeld();
  const routes = routesOn || tabHeld || !!dbg.routes;
  // When the pop-up closes, bring a tile that just got easier into view if none is.
  const easierKey = easier.join(',');
  const [pannedFor, setPannedFor] = useState('');
  if (!state.challenge && !result && easierKey && easierKey !== pannedFor) {
    setPannedFor(easierKey);
    const view = viewOf(bounds);
    const inView = (id: TileId) => {
      const p = worldToStage(camera, centerOf(id), bounds);
      return (
        p.x > view.x + HEX.w / 2 &&
        p.x < view.x + view.w - HEX.w / 2 &&
        p.y > view.y + 120 &&
        p.y < view.y + view.h - 120
      );
    };
    const first = easier[0];
    if (first && !easier.some(inView)) setCamera(focusOn(centerOf(first), camera.zoom, bounds));
  }

  /** The kiosk on the trailhead tile: it only opens while a hiker stands there. */
  const openInfoboard = () => {
    if (state.challenge || state.scavenge || state.station) return;
    if (!atTrailhead(state)) {
      setNote('The Trail Infoboard opens while a hiker stands on the trailhead tile.');
      return;
    }
    setNote(undefined);
    setInfoboardOpen(true);
  };
  /** WHERE IS IT? found a tile: close the board, pan the map there and drop a pin. */
  const showFound = (tileId: TileId) => {
    setInfoboardOpen(false);
    moveCamera(focusOn(centerOf(tileId), cameraStore.get().zoom, bounds));
    setFoundPin(tileId);
  };

  const reset = () => {
    setMode({ kind: 'idle' });
    setPendingTile(null);
    setStash(null);
  };

  /** A portrait or token clicked: select them, or (with `add`) put them in or out of the group. */
  // A usable trait's badge was tapped: pick that hiker and open the Abilities panel at it.
  const [abilityFocus, setAbilityFocus] = useState<AbilityFocus | null>(null);
  const focusTrait = (id: HikerId, abilityId: string) => {
    pickHiker(id);
    setPanelCollapsed('turn', false);
    if (wheelLook) {
      setWheelOpen(false);
      setAbilitiesOpen(true);
    }
    setAbilityFocus((f) => ({ hikerId: id, abilityId, at: (f?.at ?? 0) + 1 }));
  };
  const focusAbility =
    abilityFocus && abilityFocus.hikerId === selected?.id ? abilityFocus : undefined;

  const pickHiker = (id: HikerId, add = false) => {
    setSkipNote(undefined);
    // Pass and play (72, section 3.3): the other player's hiker can't be picked.
    const theirs = hikers.find((h) => h.id === id);
    if (state.coop && !online && theirs?.status === 'active' && !isUp(state, id)) {
      setNote(turnReason(state, { type: 'sitByFire', hikerId: id }));
      return;
    }
    // Picking up a wooden game piece (no hiker motifs: Wyatt).
    if (id !== selected?.id || add) sfx('map.select');
    if (!add) {
      if (group.length) setGroup([]);
      setGroupAsk(null);
      // Picking the selected hiker again opens or closes their wheel (a new one opens by itself).
      if (id === selected?.id && (!online || isUp(state, id))) setWheelOpen((o) => !o);
      setAbilitiesOpen(false);
      select(id);
      return;
    }
    const next = toggleInGroup(group, selected?.id ?? null, id);
    setGroup(next);
    setGroupAsk(null);
    setPendingTile(null);
    if (next.length && selected && !next.includes(selected.id)) setSelectedId(next[0] ?? id);
    setNote(
      next.length > 1
        ? 'Pick an action: each of them does it on their own, in this order.'
        : undefined,
    );
  };
  const clearGroup = () => {
    setGroup([]);
    setPicking(false);
    setGroupAsk(null);
  };

  const select = (id: HikerId) => {
    setSelectedId(id);
    setNote(undefined);
    reset();
  };

  /**
   * Applies an action; after a hiker uses their phase, the next ready hiker is
   * selected. With trait warnings on Informative, an action that would cost
   * someone Morale through a trait asks first (`checked` skips that).
   */
  /** OPEN THE GEOCACHE (76, section 3.1): its sound once it opens. */
  const openGeoCache = (tileId: string) => {
    dispatch({ type: 'openGeoCache', tileId }, { then: () => sfx('space.geoCache') });
  };
  const dispatch = (
    action: Action,
    {
      checked = false,
      then,
    }: {
      checked?: boolean;
      /**
       * What follows it, once it has happened: at once, or for a player who joined an
       * online hike, when the host's word is back (87, section 5.2).
       */
      then?: Then;
    } = {},
  ): boolean => {
    if (!checked && warnings === 'informative' && CHECKED_ACTIONS.has(action.type)) {
      if (!checksQuiet(state.seed)) {
        const losses = actionLosses(state, action);
        if (losses.length) {
          setDontAsk(false);
          setTraitCheck({ action, losses });
          return false;
        }
      }
    }
    // The scavenger, for a take (the selection can differ after a reload mid-draw).
    const actorId =
      action.type === 'scavengeTake'
        ? state.scavenge?.hikerId
        : 'hikerId' in action
          ? action.hikerId
          : selected?.id;
    // Online (87, section 4): a move is planned, and a Move All asks for the others' hikers.
    const [first, ...rest] = online ? onlineActions(state, action) : [action];
    const key = JSON.stringify(first);
    let later = false;
    const result = gameStore.dispatch(first, (before, after) => {
      onItsWay.current.delete(key);
      followed(action, actorId, before, after, later);
      for (const more of rest) {
        const asked = gameStore.dispatch(more);
        if (!asked.ok) setNote(asked.reason);
      }
      then?.(before, after);
    });
    if (!result.ok) {
      setNote(result.reason);
      return false;
    }
    if (result.later) {
      later = true;
      onItsWay.current.add(key);
      setNote(undefined);
      reset();
    }
    return true;
  };
  /** What the screen does once an action has happened: its marks on the map, and who's next. */
  const followed = (
    action: Action,
    actorId: HikerId | undefined,
    before: GameState,
    after: GameState,
    later: boolean,
  ) => {
    if (!later) {
      setNote(undefined);
      reset();
    }
    // Scouting tools: sweep the tiles they looked at, or float their counts.
    const fresh = after.log.filter((e) => e.id >= before.nextEventId);
    const scouted = fresh.filter((e) => e.kind === 'scouted');
    const scoutFx: ScoutFx[] = scouted.flatMap((e) => {
      if (e.kind !== 'scouted') return [];
      const tile = after.hikers.find((h) => h.id === e.hikerId)?.tileId;
      return [
        e.counts
          ? {
              key: e.id,
              sweep: [],
              counts: { ...e.counts, at: e.row !== undefined ? e.tileIds : tile ? [tile] : [] },
            }
          : { key: e.id, sweep: e.tileIds },
      ];
    });
    // A trait's mark on the map: a changed line's sparkle, a heart over a hiker (55, Part C).
    const marks = fresh.flatMap((e) => (e.kind === 'trait' && e.mark ? [e] : []));
    if (marks.length) {
      scoutFx.push({
        key: marks[0]?.id ?? before.nextEventId,
        sweep: [],
        lines: marks.flatMap((e) => (e.mark && 'line' in e.mark ? [e.mark.line] : [])),
        hearts: marks.flatMap((e) => (e.mark && 'heart' in e.mark ? [e.hikerId] : [])),
      });
    }
    if (scoutFx.length) setFx(scoutFx);
    const usedPhase =
      action.type === 'move' ||
      action.type === 'moveAll' ||
      action.type === 'sleep' ||
      action.type === 'keepWatch' ||
      action.type === 'tend' ||
      action.type === 'craft' ||
      action.type === 'scavengeTake';
    // A free move (Jogging Shoes, Motivated…) leaves the hiker their action: stay on them.
    // Online, a hiker with a move planned is settled for now too.
    const settledNow =
      !!actorId &&
      (after.hikers.find((h) => h.id === actorId)?.acted || !!after.coop?.plans?.[actorId]);
    if (usedPhase && actorId && settledNow) {
      const next = nextReadyHiker(after, actorId);
      // When nobody's left, the big next-step button says so (36-phase-12b.md, section 7).
      // (Someone else may have been picked while the host was asked.)
      if (next) setSelectedId((id) => (later && id !== actorId ? id : next.id));
    }
    // Online, these only ask: the others agree, or press END too.
    if (!online && (action.type === 'abandon' || action.type === 'endPhase')) {
      const first = after.hikers.find((h) => h.status === 'active');
      if (first) setSelectedId(first.id);
    }
  };

  // Settings → Testing (25-challenges-on-the-map.md, section 3.2), with the debug tools on.
  const debugOn = debugEnabled();
  const autoPass = useAutoPass();

  // The card reveal (47-opportunities-and-new-challenges.md, section 3): each
  // opened card plays its reveal over the map first, and its window shows as
  // the card lifts into it. Trials don't reveal; with auto-pass on, only a
  // Split Path does (it still needs its pick).
  // The reveal keeps the cards it mounted with.
  const revealCards = useMemo(
    () => (openChallenge ? revealCardsFor(openChallenge) : []),
    [openChallenge],
  );
  // Keyed by the opening, so a Split Path's pick doesn't make a new reveal (searched from the end).
  const opening = openChallenge
    ? state.log.findLast((e) => e.kind === 'challengeOpened' && e.tileId === openChallenge.tileId)
    : undefined;
  const revealKey = openChallenge ? `${openChallenge.tileId}#${opening?.id ?? 'x'}` : null;
  // A reopened hike (68-hike-lag-and-crashes.md, section 5): opened from the menu while
  // waiting on a card (a new hike never starts with one), its reveal is resumed: the card
  // face up at once with CONTINUE, and nothing heavy starts until that tap. Later openings
  // play as usual. Not in the tutorial, whose lessons open on a card to click.
  const [resumedKey] = useState(() => (!sandbox && state.challenge ? revealKey : null));
  // The crash guard (section 5): this hike's challenge that closed the game last time plays
  // in its lightest form until it resolves; twice in a row, without the demo, water or weather.
  const recovered = useRecovered();
  const [slotHere] = useState(() => gameStore.where());
  const crashed = recoveredIn(recovered, CHALLENGE_MOMENT, slotHere);
  const heavyOff = twiceInARow(crashed);
  useEffect(() => {
    if (crashed && !state.challenge) busyGuard.end();
  }, [crashed, state.challenge]);
  // Crash breadcrumbs (74, section 5.3): the trail or the station.
  const crumbPlace = state.station ? 'station' : 'trail';
  useEffect(() => crumbs.screen(crumbPlace), [crumbPlace]);
  const [revealOpened, setRevealOpened] = useState<string | null>(null);
  // A one-button opportunity or Hot Springs plays in its own window (47, section 7.1).
  const openOpp = openChallenge ? CARDS[openChallenge.cardId] : undefined;
  const oneButton =
    openOpp?.kind === 'opportunity' && !openOpp.minigame && (!!openOpp.buttons || !!openOpp.soaks);
  // Hot Springs from the encounter button (no card open).
  const [springsTile, setSpringsTile] = useState<TileId | null>(null);
  const [revealGone, setRevealGone] = useState<string | null>(null);
  // The Woods Monster (84-woods-monster-entrance-gift-and-song.md): his own entrance in place
  // of the reveal. His gift is no minigame, so auto-pass leaves it to the player.
  const [monsterCovers, setMonsterCovers] = useState(false);
  // His gift's pick closes the open card, so the entrance is held here until he has left.
  const [giftLeaving, setGiftLeaving] = useState<MonsterEntrance | null>(null);
  // After his Dodge: each hiker who failed bursts into nature on the map, with his song still on.
  const [burst, setBurst] = useState<MonsterTook | null>(null);
  useMusic(burst ? HIS_SONG : null, MUSIC_LAYER.window);
  const monsterBusy = !!giftLeaving || !!burst;
  const reveals =
    !!openChallenge &&
    revealCards.length > 0 &&
    (!autoPass || !!openChallenge.alternative || !!openChallenge.gifts);
  const revealShows = reveals && revealGone !== revealKey && !monsterBusy;
  const windowShows =
    !monsterBusy && (!reveals || revealOpened === revealKey || revealGone === revealKey);
  const entrance: MonsterEntrance | null =
    giftLeaving ??
    (revealShows && openChallenge && revealKey && revealCards[0]?.monster
      ? {
          key: revealKey,
          card: revealCards[0],
          version: revealCards[0].monster,
          ...(openChallenge.gifts ? { gifts: openChallenge.gifts } : {}),
          ...((openChallenge.leaderId ?? openChallenge.hikerIds[0])
            ? { hikerId: openChallenge.leaderId ?? openChallenge.hikerIds[0] }
            : {}),
        }
      : null);
  // Online, his gift goes to the tome with the most taps: it's held here once it's taken.
  const [giftUp, setGiftUp] = useState<MonsterEntrance | null>(null);
  const [giftTook, setGiftTook] = useState<number | null>(null);
  if (online && entrance?.gifts && !giftLeaving && giftUp?.key !== entrance.key) {
    setGiftUp(entrance);
    setGiftTook(null);
  }
  if (giftUp && !giftLeaving && !openChallenge?.gifts) {
    const took = state.log.findLast((e) => e.kind === 'monsterGift');
    const gift = took?.kind === 'monsterGift' ? JSON.stringify(took.gift) : '';
    setGiftTook(Math.max(0, giftUp.gifts?.findIndex((g) => JSON.stringify(g) === gift) ?? 0));
    setGiftLeaving(giftUp);
    setGiftUp(null);
  }
  // Online, someone else picked a Split Path's card: this screen's reveal goes with it.
  const [splitUp, setSplitUp] = useState<string | null>(null);
  const [splitMine, setSplitMine] = useState<string | null>(null);
  if (online && revealShows && openChallenge?.alternative && splitUp !== revealKey)
    setSplitUp(revealKey);
  if (
    online &&
    revealShows &&
    revealKey &&
    splitUp === revealKey &&
    splitMine !== revealKey &&
    !openChallenge?.alternative
  )
    setRevealGone(revealKey);
  // Minigame Master passed it as it opened: the reveal still plays (47, section 3.1).
  const [passed, setPassed] = useState<PassedOpening | null>(null);
  const [seenEvents, setSeenEvents] = useState(state.nextEventId);
  if (state.nextEventId !== seenEvents) {
    setSeenEvents(state.nextEventId);
    const found = passedAsOpened(state, seenEvents);
    if (found.length && !autoPass) setPassed(found[found.length - 1]!);
    const took = state.log.findLast((e) => e.id >= seenEvents && e.kind === 'monsterTook');
    if (took?.kind === 'monsterTook' && took.failed.length && !autoPass) setBurst(took);
  }
  const showPlaced = useShowPlaced();
  const testing = {
    minigamesOnly: !!state.testing?.minigamesOnly,
    onMinigamesOnly: (on: boolean) =>
      dispatch({ type: 'debug', op: { kind: 'setMinigamesOnly', on } }),
  };
  // Auto-pass minigames: everyone in the game passes without playing.
  useEffect(() => {
    // Online, the host's setting passes it for everyone.
    if (!autoPass || !minigame || (online && !isHost)) return;
    // An opportunity game wins nothing; a challenge passes everyone.
    dispatch(
      minigame.challenge.kind === 'opportunity'
        ? { type: 'resolveMinigameOpportunity', wins: {} }
        : {
            type: 'resolveMinigameChallenge',
            outcome: { passed: minigame.hikers.map((h) => h.id) },
            spent: [],
          },
    );
    // Only a new minigame challenge (or switching it on) passes it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [minigame, autoPass]);

  // The run clock (29-core-loop.md, section 9): played time, and each minigame's.
  useRunClock(
    state,
    sandbox,
    openChallenge && minigame && !autoPass
      ? {
          key: `${openChallenge.tileId}:${openChallenge.cardId}`,
          name: minigame.challenge.name,
          tier: minigame.challenge.tier,
        }
      : null,
  );

  /** Finishes a challenge; a random outcome then shows what happened. */
  const resolveChallenge = (action: Extract<Action, { type: 'resolveChallenge' }>) => {
    const open = state.challenge;
    return dispatch(action, {
      then: (before, after) => {
        const event = after.log.findLast((e) => e.kind === 'challenge');
        if (open && event?.kind === 'challenge' && showsResult(before, event)) {
          setResult({ cardId: open.cardId, fromId: event.id });
        }
      },
    });
  };

  /**
   * Takes a scavenge card. No result window (Nov 14 update): the card slides
   * from where it lay into the hiker's pack, and a small label floats up there.
   */
  const [scavLeaving, setScavLeaving] = useState<GameState['scavenge'] | null>(null);
  const takeCard = (action: Extract<Action, { type: 'scavengeTake' }>) => {
    const open = state.scavenge;
    const card = open?.cards[action.card];
    // Where the card lies now, before the window closes.
    const at = boxOf(document.querySelector(`[data-scav-card="${action.card}"]`));
    dispatch(action, {
      then: (_before, after) => {
        if (!card || !open) return;
        // The window stays a moment as the cards left over fall away (35-ui-overhaul.md, section 5).
        if (!after.scavenge) {
          setScavLeaving(open);
          window.setTimeout(() => setScavLeaving(null), BALANCE.ui.overhaul.deal.leaveMs);
        }
        const event = after.log.findLast(
          (e) => e.kind === 'scavenge' && e.hikerId === open.hikerId,
        );
        if (event?.kind !== 'scavenge') return;
        setFlies((f) => [
          ...f,
          {
            key: event.id,
            hikerId: open.hikerId,
            // A Wild or Choice card shows what it turned out to be.
            card: { ...card, resources: event.resources },
            label: tookLabel(event),
            from: at ? { x: at.x, y: at.y, width: at.width, height: at.height } : null,
            into: event.items?.length ? 'bag' : 'resources',
            ...(event.items?.[0] ? { itemId: event.items[0] } : {}),
          },
        ]);
      },
    });
  };

  /**
   * One step of a running group action (multi-select): the next hiker acts,
   * or picks their own tile, or the group is done. It waits while a window is
   * open (a challenge, a scavenge), so each hiker goes on their own.
   */
  const advanceRun = () => {
    const r = runRef.current;
    const s = gameStore.getState();
    // The last hiker's is still on its way to the host (87, section 5.2).
    if (!r || !s || onItsWay.current.size) return;
    const nameOfHiker = (id: HikerId) => s.hikers.find((h) => h.id === id)?.name ?? id;
    if (r.own) {
      // Waiting for this hiker to pick their own tile (or Skip).
      const h = s.hikers.find((x) => x.id === r.own);
      if (h && h.status === 'active' && !h.acted && !s.coop?.plans?.[h.id]) return;
      setRun({ ...r, own: undefined });
      return;
    }
    const step = stepGroup(s, r);
    if (step.kind === 'wait') return;
    const skipped = skipWords(step.skipped, nameOfHiker);
    if (skipped) setSkipNote((n) => (n ? `${n} ${skipped}` : skipped));
    if (step.kind === 'act') {
      setRun(step.run);
      const who = 'hikerId' in step.action ? step.action.hikerId : undefined;
      if (who) setSelectedId(who);
      // A group runs through without stopping for trait checks.
      dispatch(step.action, { checked: true });
    } else if (step.kind === 'own') {
      setRun(step.run);
      if (step.run.own) select(step.run.own);
    } else {
      setRun(null);
    }
  };
  const advanceRunRef = useRef(advanceRun);
  useEffect(() => {
    advanceRunRef.current = advanceRun;
  });
  // The group's next hiker goes a moment after the last, once nothing is open.
  // The drop menu (42-phase-12e.md, section 7) is small: the panels stay while it's open.
  const busyBesidesAsk =
    !!result || !!nightShown || !!weatherShown || !!pendingTile || !!stash || !!wonderOpen;
  const groupBusy = busyBesidesAsk || !!ask;
  useEffect(() => {
    if (!run || groupBusy) return;
    const t = window.setTimeout(() => advanceRunRef.current(), BALANCE.ui.groupStepMs);
    return () => window.clearTimeout(t);
  }, [run, state, groupBusy]);
  // Esc, with nothing else open, lets go of the group.
  useEffect(() => {
    if (!group.length && !picking) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || pendingTile || groupAsk) return;
      setGroup([]);
      setPicking(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [group.length, picking, pendingTile, groupAsk]);

  useEffect(() => {
    if (mode.kind !== 'walk') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setMode({ kind: 'idle' });
      setNote(undefined);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mode.kind]);

  useEffect(() => {
    if (mode.kind !== 'tool') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setMode({ kind: 'idle' });
      setNote(undefined);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mode.kind]);

  // A map tool picks from its own tiles; otherwise the rings show where a move can go.
  const toolItem =
    mode.kind === 'tool' ? selected?.inventory.bag.find((i) => i.uid === mode.itemUid) : undefined;
  const toolMap = toolItem ? ITEMS[toolItem.itemId]?.use?.map : undefined;
  const toolAction = (tileId: TileId): Action | null =>
    selected && toolItem
      ? {
          type: 'useItem',
          hikerId: selected.id,
          itemUid: toolItem.uid,
          targetId: selected.id,
          choice: tileId,
        }
      : null;
  /**
   * A map tool on the tile picked: picking it uses it, with no question
   * (42-phase-12e.md, section 7). Binoculars then show what they saw (section 5).
   */
  const toolOn = (tileId: TileId) => {
    const a = toolAction(tileId);
    if (!a || !toolItem) return;
    const def = ITEMS[toolItem.itemId];
    const left = (toolItem.usesLeft ?? 1) - 1;
    dispatch(a, {
      then: () => {
        setMode({ kind: 'idle' });
        said(`Used the ${def?.name ?? 'tool'}.`);
        if (def?.use?.map?.does === 'guess') setBinoculars({ tileId, usesLeft: Math.max(0, left) });
      },
    });
  };
  // Tactical: a hiker picks a tile ahead to see, before anything else (Phase 10a).
  const tacticalId = state.tacticalPicks?.[0];
  const tactical = tacticalId ? hikers.find((h) => h.id === tacticalId) : undefined;
  // A usable trait's tiles (Rule Changer): its choices, all open.
  const abilityTile = useMemo(
    () =>
      selected && mode.kind === 'abilityTile'
        ? abilitiesFor(state, selected).find((a) => a.ability.id === mode.abilityId)
        : undefined,
    [state, selected, mode],
  );
  // Rule Changer at its higher levels: what the picked tile's challenge can become.
  const pickOptions =
    abilityTile && abilityTileId && selected
      ? abilityOptions(state, selected, abilityTile.ability.id, abilityTileId)
      : [];
  // The tiles that glow: worked out once per game state and selection (68, section 2).
  const groupMove = group.length > 1 && groupAsk?.kind === 'move';
  const targets = useMemo((): { tileId: TileId; reason: string | null }[] => {
    if (tactical) return tilesAhead(state).map((tileId) => ({ tileId, reason: null }));
    if (abilityTile)
      return (abilityTile.choices ?? []).map((c) => ({ tileId: c.id, reason: null }));
    if (selected && toolMap) {
      return mapTargets(state, selected, toolMap).map((tileId) => {
        const a: Action | null = toolItem
          ? {
              type: 'useItem',
              hikerId: selected.id,
              itemUid: toolItem.uid,
              targetId: selected.id,
              choice: tileId,
            }
          : null;
        return { tileId, reason: a ? validateAction(state, a) : 'Nothing to use.' };
      });
    }
    if (groupMove) return groupMoveTargets(state, group);
    if (
      !selected ||
      selected.status !== 'active' ||
      mode.kind === 'sleep' ||
      mode.kind === 'watch'
    ) {
      return [];
    }
    const moveMode: MoveMode = mode.kind === 'moveAll' ? mode : { kind: 'move' };
    return moveTargets(state, selected, moveMode);
  }, [state, tactical, abilityTile, selected, toolMap, toolItem, groupMove, group, mode]);
  // Dragging a hiker: the tiles they can be dropped on.
  const draggedId = drag?.payload.kind === 'hiker' ? drag.payload.hikerId : null;
  // A grouped hiker carries the group: anywhere one of them can go.
  const groupDrag = !!draggedId && group.length > 1 && group.includes(draggedId);
  const dropTiles = useMemo(
    () =>
      !draggedId
        ? null
        : groupDrag
          ? new Set(
              groupMoveTargets(state, group)
                .filter((t) => t.reason === null)
                .map((t) => t.tileId),
            )
          : hikerDropTiles(state, draggedId),
    [state, draggedId, groupDrag, group],
  );
  const onDragChange = (d: DragState | null) => {
    setDrag(d);
    // Picking up a hiker selects them, so their rings and costs show.
    if (d?.payload.kind === 'hiker' && d.payload.hikerId !== selectedId) {
      select(d.payload.hikerId);
    } else if (d) setPendingTile(null);
  };
  // ── Trades between players (97-co-op-changes.md, section 5) ──
  const trades = useTrades({
    state,
    on: !!state.coop && !isHikeOver(state) && !state.challenge && !camp && !loadingBiome,
    selectedId: selected?.id ?? null,
    dispatch: (a) => dispatch(a),
    onNote: setNote,
  });
  // ── Dragging pack things (Nov 14 update) ──
  const packItem = (p: DragPayload) =>
    p.kind === 'item'
      ? hikers.find((h) => h.id === p.hikerId)?.inventory.bag.find((i) => i.uid === p.itemUid)
      : undefined;
  const describe = (p: DragPayload) => {
    const item = packItem(p);
    const def = item ? ITEMS[item.itemId] : undefined;
    return {
      name: def?.name ?? 'item',
      text: item && def ? itemText(def, qualityOf(item), nodeOfItem(item)) : undefined,
    };
  };
  const nameOf = (id: HikerId) => hikers.find((h) => h.id === id)?.name ?? 'them';
  /** A short line that says what just happened ("Ate a bite of Trail Mix."). */
  const said = (line: string) => {
    setNote(line);
    window.setTimeout(() => setNote((n) => (n === line ? undefined : n)), 3000);
  };
  /** A frame says why a drop couldn't be given (42-phase-12e.md, section 7). */
  const frameNote = (hikerId: HikerId, text: string) => {
    noteKey.current += 1;
    const key = noteKey.current;
    setFrameNotes((all) => [...all.filter((n) => n.hikerId !== hikerId), { hikerId, text, key }]);
    window.setTimeout(
      () => setFrameNotes((all) => all.filter((n) => n.key !== key)),
      BALANCE.ui.strips.noteMs,
    );
  };
  /** A map tool: the map waits for its tile (picking it uses it). */
  const startTool = (h: Hiker, itemUid: string) => {
    const name = ITEMS[h.inventory.bag.find((i) => i.uid === itemUid)?.itemId ?? '']?.name;
    setStash(null);
    setPendingTile(null);
    setMode({ kind: 'tool', itemUid });
    // Phone mode: the ✕ CANCEL button stops it (60, section 10).
    setNote(
      deviceLine(
        `Click a tile with a gold ring to use the ${name ?? 'tool'}. Esc to stop.`,
        isPhone(),
        `Tap a tile with a gold ring to use the ${name ?? 'tool'}. Tap ✕ to stop.`,
      ),
    );
  };
  /** What a pack click (or the drop menu's use) does: at once, or its choice first. */
  const runClick = (h: Hiker, pick: StashPick & { kind: 'item' }, click: PackClick) => {
    if (click.kind === 'do') {
      dispatch(click.action, { then: () => said(click.line) });
    } else if (click.kind === 'tool') startTool(h, pick.uid);
    else if (click.kind === 'blocked') said(click.why);
    else setStash(pick);
  };
  /**
   * A click in the pack (42-phase-12e.md, section 7): an item does its one
   * thing at once; a resource has no menu (its tooltip shows on hover).
   */
  const onPackPick = (pick: StashPick) => {
    if (!selected) return;
    if (pick.kind === 'resource') return;
    if (pick.kind !== 'item') {
      setStash(pick);
      return;
    }
    runClick(selected, pick, packClick(state, selected, pick.uid));
  };
  // Dropped on a party portrait or a worn-clothes slot: steady handlers, so the panels
  // reading them (memoised) don't re-render for a new closure (68, section 2).
  const onPortraitDrop = useStableCallback<Parameters<DropTarget['onDrop']>, void>((p, id) => {
    const d = id ? portraitDrop(state, p, id) : null;
    if (!d || !id) return;
    // No questions: given, eaten or opened at once; or the frame says why not.
    if (d.kind === 'no') frameNote(id, d.why);
    else if (d.kind === 'trade') {
      if ('hikerId' in p) trades.ways.open(p.hikerId, { mine: id, thing: d.thing });
    } else {
      const { name } = describe(p);
      dispatch(d.action, {
        then: () => {
          if (d.kind !== 'give')
            said(d.kind === 'eat' ? `Ate a bite of ${name}.` : `Opened the ${name}.`);
        },
      });
    }
  });
  const onSlotDrop = useStableCallback<Parameters<DropTarget['onDrop']>, void>((p, slot) => {
    const a = slot ? slotDrop(state, p, slot as EquipSlot) : null;
    if (a) dispatch(a);
  });
  const itemDrag = {
    // A map tool on its tile, or a shelter on its own tile: done at once.
    tile: {
      accepts: (p, tileId) => !!tileId && !!tileDrop(state, p, tileId),
      onDrop: (p, tileId) => {
        const d = tileId ? tileDrop(state, p, tileId) : null;
        if (!d) return;
        const { name } = describe(p);
        dispatch(d.action, {
          then: () => said(d.kind === 'place' ? `Set up the ${name}.` : `Used the ${name}.`),
        });
      },
    } satisfies DropTarget,
    // Let go over the trail map: a small menu where it landed (use and DROP, or RETURN TO NATURE).
    map: {
      accepts: (p) => mapDrop(state, p),
      onDrop: (p, _arg, at) => {
        const options = mapDropOptions(state, p);
        const h = hikers.find((x) => 'hikerId' in p && x.id === p.hikerId);
        if (!options.length || !h) return;
        const title =
          p.kind === 'resource'
            ? (RESOURCES.find((r) => r.id === p.resource)?.name ?? 'Resource')
            : describe(p).name;
        // "TRAIL MIX · 3 BITES", "2 FUR" (42-phase-12e.md, popups.png).
        const item = packItem(p);
        const bites = item && ITEMS[item.itemId]?.type === 'food' ? (item.bitesLeft ?? 1) : 0;
        const count = p.kind === 'resource' ? (h.inventory.resources[p.resource] ?? 0) : 0;
        const heading =
          p.kind === 'resource'
            ? `${count} ${title}`
            : bites
              ? `${title} · ${bites} ${ITEMS[item!.itemId]?.drink ? 'sip' : 'bite'}${bites === 1 ? '' : 's'}`
              : title;
        setAsk({
          at,
          title: heading.toUpperCase(),
          options: options.map((o) =>
            o.kind === 'use' && p.kind === 'item'
              ? {
                  label: o.label,
                  onChoose: () => {
                    setAsk(null);
                    runClick(h, { kind: 'item', uid: p.itemUid, top: at.y }, o.click);
                  },
                }
              : o.kind !== 'use'
                ? {
                    label: o.label,
                    // DROP in red (popups.png).
                    ...(o.kind === 'drop' ? { tone: 'danger' as const } : {}),
                    onChoose: () => {
                      setAsk(null);
                      dispatch(o.action, {
                        then: () =>
                          said(
                            o.kind === 'drop'
                              ? `Dropped the ${title}.`
                              : `Returned ${title} to nature.`,
                          ),
                      });
                    },
                  }
                : { label: o.label, onChoose: () => setAsk(null) },
          ),
        });
      },
    } satisfies DropTarget,
  };
  const packsOn = !state.challenge && !state.scavenge && !state.station && mode.kind !== 'tool';
  const itemDrops = useMemo<ItemDrops>(
    () => ({
      packs: packsOn,
      slot: {
        accepts: (p, slot) => !!slot && !!slotDrop(state, p, slot as EquipSlot),
        onDrop: onSlotDrop,
      },
      portrait: {
        accepts: (p, id) => !!id && !!portraitDrop(state, p, id),
        onDrop: onPortraitDrop,
      },
      notes: frameNotes,
    }),
    [packsOn, state, frameNotes, onSlotDrop, onPortraitDrop],
  );

  const hikerDrag = {
    canDrag: (h: Hiker) =>
      !state.challenge &&
      !state.scavenge &&
      mode.kind !== 'tool' &&
      canDragHiker(h) &&
      // Online, only your own (87, section 6).
      (!online || isUp(state, h.id)),
    accepts: (hikerId: HikerId, tileId: TileId) =>
      hikerId === draggedId && !!dropTiles?.has(tileId),
    onDrop: (hikerId: HikerId, tileId: TileId) => {
      // A grouped hiker dragged to a tile: the whole group goes there, in turn.
      if (group.length > 1 && group.includes(hikerId)) {
        setGroupAsk({ kind: 'move', tileId });
        return;
      }
      setSelectedId(hikerId);
      setMode({ kind: 'idle' });
      setPendingTile(tileId);
    },
    costOn: (hikerId: HikerId, tileId: TileId) => {
      if (groupDrag) return `${group.length} hikers · each pays their own way`;
      const h = hikers.find((x) => x.id === hikerId);
      return h ? dragCostText(state, h, tileId) : 'No cost';
    },
  };

  const onAction = (id: ActionId) => {
    setPendingTile(null);
    setSkipNote(undefined);
    if (!selected) return;
    // A group: one action, each hiker in turn (Move All and Craft stay one hiker's).
    if (
      group.length > 1 &&
      (id === 'move' || id === 'scavenge' || id === 'tend' || id === 'sleep' || id === 'watch')
    ) {
      setMode({ kind: 'idle' });
      setGroupAsk({ kind: id });
      setNote(undefined);
      return;
    }
    if (id === 'move') {
      setMode({ kind: wheelLook ? 'walk' : 'idle' });
      setNote(
        wheelLook
          ? // Phone mode: the ✕ CANCEL button cancels it (60, section 10).
            deviceLine(
              'Click a glowing tile to walk there. Esc cancels.',
              isPhone(),
              'Tap a glowing tile to walk there. Tap ✕ to cancel.',
            )
          : deviceLine('Click a tile with a gold ring to move there.', isPhone()),
      );
    } else if (id === 'moveAll' || id === 'sleighRide') {
      const ready = bringOptions(state, selected).filter((o) => o.reason === null);
      setMode({
        kind: 'moveAll',
        bring: ready.map((o) => o.hiker.id),
        ...(id === 'sleighRide' ? { ride: true } : {}),
      });
      setNote(deviceLine('Click a tile with a gold ring, then check who comes along.', isPhone()));
    } else if (id === 'sleep') {
      setMode({ kind: 'sleep' });
      setNote(undefined);
    } else if (id === 'watch') {
      setMode({ kind: 'watch' });
      setNote(undefined);
    } else if (id === 'fire') {
      setMode({ kind: 'fire' });
      setNote(undefined);
    } else if (id === 'tend') {
      setMode({ kind: 'tend' });
      setNote(undefined);
    } else if (id === 'scavenge') {
      setMode({ kind: 'idle' });
      dispatch({ type: 'scavenge', hikerId: selected.id });
    } else if (id === 'craft') {
      setMode({ kind: 'idle' });
      setCraftOpen({ hikerId: selected.id, tab: 'craft' });
    }
  };
  /** The wheel's Move: one click on a glowing tile, and they walk. */
  const walkTo = (h: Hiker, tileId: TileId) => {
    setMode({ kind: 'idle' });
    setNote(undefined);
    dispatch({ type: 'move', hikerId: h.id, toTileId: tileId });
  };
  // A basic craft waiting for its pick keeps the window open on its crafter.
  const crafter = state.crafting?.hikerId ?? craftOpen?.hikerId;

  const onAbility = (abilityId: string, choice?: string) => {
    if (!selected) return false;
    // Its choices are tiles: pick one on the map (Rule Changer).
    const found = abilitiesFor(state, selected).find((a) => a.ability.id === abilityId);
    if (!choice && found?.ability.tileChoices) {
      if (!found.choices?.length) {
        setNote(`There’s nothing for ${found.ability.label} to do right now.`);
        return false;
      }
      setMode({ kind: 'abilityTile', abilityId });
      setNote(`${found.ability.label}: pick a tile on the map.`);
      return false;
    }
    return dispatch({
      type: 'useAbility',
      hikerId: selected.id,
      abilityId,
      ...(choice ? { choice } : {}),
    });
  };

  const waiting = hikersWhoHaventActed(state);
  // Insider Trading's finds, on the checkpoint's tooltip (55, section 30).
  const known = knownInDemand(state);
  const wants = known.length
    ? `The next station wants: ${known.map((id) => RESOURCES.find((r) => r.id === id)?.name ?? id).join(', ')}`
    : undefined;
  const abandoning = confirmAbandon ? hikers.find((h) => h.id === confirmAbandon) : undefined;
  const injuring = confirmInjure ? hikers.find((h) => h.id === confirmInjure) : undefined;
  // Informative trait warnings: before the night ends, everyone about to lose Morale overnight.
  const overnight =
    warnings === 'informative' && state.phase === 'night' && !checksQuiet(state.seed)
      ? lossesIn(forecastStartOfDay(state), 'tomorrow')
      : [];
  // ── Online (87-online-co-op.md, sections 4 to 6) ──
  const stormRead = `storm:${state.day}`;
  const smogRead = `smog:${state.day}`;
  const reads = useReads(
    state,
    online,
    [
      ...(nightShown ? [`night:${nightShown.id}`] : []),
      ...(state.storm && !state.stormNoticed ? [stormRead] : []),
      ...(smogNow(state) && !state.smogNoticed ? [smogRead] : []),
    ],
    (a) => void gameStore.dispatch(a),
  );
  const awaySeats = useAway();
  const mgRoom = useHikeMgRoom(state);
  const frame = useFrame(mgRoom.hike);
  const practicing = usePracticing(frame);
  // Whose practice this player watches (97, section 4.2): this minigame's, and no other.
  const [watch, setWatch] = useState<{ id: string; seat: number } | null>(null);
  const watchSeat = watch?.id === frame.id ? watch.seat : null;
  const onWatch = useCallback(
    (seat: number | null) => setWatch(seat === null ? null : { id: frame.id, seat }),
    [frame.id],
  );
  const practicePeers = useMemo(
    () => ({ practicing, watching: watchSeat, onWatch }),
    [practicing, watchSeat, onWatch],
  );
  // This challenge's own practices (94, section 2.4): its opening is in the log, so a reload finds them.
  const openedId = state.challenge
    ? (state.log.findLast(
        (e) => e.kind === 'challengeOpened' && e.tileId === state.challenge?.tileId,
      )?.id ?? 0)
    : 0;
  const practiceId = `${state.seed}:${state.challenge?.tileId ?? ''}:${state.challenge?.cardId ?? ''}:${openedId}`;
  const hostUp = useHostUp();
  const mineIds = useMemo(() => (online ? new Set(ownIds(state)) : undefined), [online, state]);
  const [leaveAsked, setLeaveAsked] = useState(false);
  // The host's gone: what was on its way won't come.
  useEffect(() => {
    if (!hostUp) onItsWay.current.clear();
  }, [hostUp]);
  // The host said no to a tap: a group running through its hikers goes on.
  useEffect(
    () =>
      onlineStore.onNews((n) => {
        if (n.news === 'refused') onItsWay.current.delete(JSON.stringify(n.action));
      }),
    [],
  );
  useYourMove(state);
  const secs = useTurnTimer(state, () => {
    if (state.coop && !state.coop.done?.includes(meOf(state)))
      gameStore.dispatch({ type: 'done', player: meOf(state), round: roundKey(state) });
  });
  const cancelPlan = (mark: PlanMark) => {
    for (const hikerId of mark.hikers) dispatch({ type: 'cancelPlan', hikerId });
  };
  const onlineView: OnlineHikeView | null = !online
    ? null
    : {
        away: awaySeats,
        ...(isHost ? { onChip: (chip) => void onlineStore.nudge(chip.player) } : {}),
        onEnd: () => askToEnd(),
        ...(isHost || isHikeOver(state) ? {} : { onLeave: () => setLeaveAsked(true) }),
        secs,
      };
  // The big next-step button is single player's: online there's DONE.
  const step = online ? null : nextStep(state);
  // A co-op player with nothing left: the big DONE there (97-co-op-changes.md, section 3.1).
  const bigDoneNow = bigDone(state);
  // Ending the night plays the camp recap first; the night ends when it closes.
  const endThePhase = () => {
    // Online it's asked of everyone, and the recap comes to them together (87, sections 4.5, 4.7).
    if (online) dispatch({ type: 'endPhase' });
    else if (state.phase === 'night' && !state.station) setCamp({ step: 'recap', ending: true });
    else dispatch({ type: 'endPhase' });
  };
  const endNight = () => {
    setCamp(null);
    dispatch({ type: 'endPhase' });
  };
  const closeCamp = () => {
    if (online && camp?.ending) {
      setCamp(null);
      reads.read(`recap:${state.day}`);
    } else if (camp?.ending) endNight();
    else setCamp(null);
  };
  /** END, or End the phase: at once, or after the check that someone hasn't acted. */
  const askToEnd = () => {
    if (!waiting.length && !overnight.length) {
      endThePhase();
      return;
    }
    setDontAsk(false);
    setConfirmEnd(roundKey(state));
  };
  const endPhase = () => {
    // Online (87, section 4.3): DONE, or back to planning.
    if (online) {
      const player = meOf(state);
      dispatch({ type: state.coop?.done?.includes(player) ? 'undone' : 'done', player });
      return;
    }
    // Pass and play (72, section 3.1): DONE ends this turn; the last turn ends the phase.
    if (state.coop && !isLastTurn(state)) {
      if (waiting.length) setConfirmTurn(true);
      else dispatch({ type: 'endTurn' });
      return;
    }
    askToEnd();
  };
  /** "Ellie loses 1 Morale tomorrow morning (Extrinsic: alone right now)." */
  const lossLine = (l: MoraleLoss) => {
    const why = l.parts.map((p) => (p.why ? `${p.trait}: ${p.why}` : p.trait)).join('; ');
    const when = l.when === 'now' ? 'right away' : 'tomorrow morning';
    return `${nameOf(l.hikerId)} loses ${-l.delta} Morale ${when} (${why}).`;
  };
  const phaseWord = PHASE_WORD[state.phase];

  // Who a group action skipped stays up beside any newer message.
  const turnNote = [skipNote, note].filter(Boolean).join(' ') || undefined;
  /**
   * Phone mode's ✕ CANCEL (60, section 10): what Esc does on a computer, for
   * a mode waiting on the map (walking, a tool, Move All, a trait's tile), or
   * else a group being picked.
   */
  const cancelMode =
    mode.kind === 'walk' ||
    mode.kind === 'moveAll' ||
    mode.kind === 'tool' ||
    mode.kind === 'abilityTile';
  const cancelGroup = (group.length > 0 || picking) && !pendingTile && !groupAsk;
  const onCancelMode = !phone
    ? undefined
    : cancelMode
      ? () => {
          setMode({ kind: 'idle' });
          setNote(undefined);
          setAbilityTileId(null);
        }
      : cancelGroup
        ? () => {
            setGroup([]);
            setPicking(false);
            setNote(undefined);
          }
        : undefined;
  // A window over the map hides the wheel and its card.
  const windowOpen =
    !!state.scavenge ||
    !!state.challenge ||
    !!state.crafting ||
    !!craftOpen ||
    !!state.traitPick ||
    !!state.crates ||
    !!state.geoCache ||
    !!trailsOpen ||
    !!camp ||
    !!loadingBiome ||
    !!state.station ||
    !!trades.view ||
    busyBesidesAsk;
  // The wheel's spot: the selected hiker's tile, on the stage (FollowCamera keeps it there mid-pan).
  const wheelTile = selected ? centerOf(selected.tileId) : null;
  const wheelAt = wheelTile ? worldToStage(camera, wheelTile, bounds) : null;
  // A window opening over the map closes the wheel (36-phase-12b.md, section 1).
  const [coveredBefore, setCoveredBefore] = useState(windowOpen);
  if (windowOpen !== coveredBefore) {
    setCoveredBefore(windowOpen);
    if (windowOpen) setWheelOpen(false);
  }
  // On a phone the wheel fills the map: with nothing left to do it makes room for the big DONE.
  const doneReady = !!bigDoneNow;
  const [readyBefore, setReadyBefore] = useState(doneReady);
  if (doneReady !== readyBefore) {
    setReadyBefore(doneReady);
    if (doneReady && phoneLayout) setWheelOpen(false);
  }

  // Full-screen changes in the hike go through the spotlight (35-ui-overhaul.md,
  // section 10): the map to the ranger station (onto its doors) and back, a new
  // biome's loading screen, and the hike's end. What's shown waits for it.
  const target: ScreenView = isHikeOver(state) ? 'over' : state.station ? 'station' : 'map';
  const [view, setView] = useState<ScreenView>(target);
  const [shownSection, setShownSection] = useState(state.sectionIndex);
  // The station as it was, so the spotlight can close on it after Rest & Go.
  const [stationState, setStationState] = useState<GameState | null>(state.station ? state : null);
  if (state.station && stationState !== state) setStationState(state);

  // One gate for the big screens (36-phase-12b.md, section 13): never over the
  // station, during a change of screen, or while loading.
  const moving = useSyncExternalStore(spotlightView.subscribe, () => spotlightView.get().active);
  const bigOk = canOpenBigScreen({ view, moving, loading: !!loadingBiome });
  // Online the night is over for everyone at once: its recap opens on every screen (87, section 4.7).
  const recapKey = online && state.coop?.camp === 'open' ? `recap:${state.day}` : null;
  const [recapShown, setRecapShown] = useState<string | null>(null);
  if (
    recapKey &&
    recapKey !== recapShown &&
    bigOk &&
    !camp &&
    !hasContinued(state, meOf(state), recapKey)
  ) {
    setRecapShown(recapKey);
    setCamp({ step: 'recap', ending: true });
  }
  if (online && camp?.ending && !recapKey) setCamp(null);
  // Pass and play (72, sections 4 and 5). A pick for one hiker (spending points on their
  // Skill Trail, a level-up's trait) goes to their player; otherwise the device goes to
  // whoever's up. The trails go over as the night ends or the party checks in, when everyone
  // spends their points (97, section 7); any other time another player's are only to look at.
  const trailsHikerId =
    camp?.step === 'trails' && (camp.ending || state.station) ? camp.hikerId : undefined;
  // The Geocache (76, section 3.4): the opener whose turn it is (or who is giving) holds it.
  const geoOpener = state.geoCache ? geoCacheOpener(state.geoCache) : undefined;
  const perHikerId =
    state.traitPick?.hikerId ??
    geoOpener ??
    (state.coop && trailsHikerId && pointsFor(state, trailsHikerId) > 0
      ? trailsHikerId
      : undefined);
  const wantHolder = state.coop ? (perHikerId ? ownerOf(state, perHikerId) : playerUp(state)) : 0;
  // Online (87) nobody hands anything over.
  const coopQuiet =
    !!state.coop && !isOnline(state) && !isHikeOver(state) && bigOk && !nightShown && !weatherShown;
  const handoffTo =
    coopQuiet &&
    wantHolder !== state.coop?.holder &&
    (perHikerId
      ? true
      : !camp && !state.station && !state.challenge && !state.scavenge && !state.geoCache)
      ? wantHolder
      : null;
  // The storm's notice waits like the weather does, and for the weather to be read.
  const stormNoticeUp =
    !!state.storm &&
    !state.stormNoticed &&
    // Not over the choice at Black Diamond's summit: it waits for the trail to go on.
    !state.summitChoice &&
    !reads.hasRead(stormRead) &&
    !weatherShown &&
    !nightShown &&
    weatherCanShow({ pending: true, bigOk, camp: !!camp });
  // The smog's first screen (56, section 14.1): at the first smog, after the weather and the storm.
  const smogNoticeUp =
    smogNow(state) &&
    !state.smogNoticed &&
    !reads.hasRead(smogRead) &&
    !stormNoticeUp &&
    !weatherShown &&
    !nightShown &&
    weatherCanShow({ pending: true, bigOk, camp: !!camp });
  // Black Diamond's start (56, section 12): Skill Trails opens on its own once the loading
  // screen and the storm's notice are done, while the points can still be spent. In co-op,
  // for each player: in pass and play, as their first turn starts (97, section 7).
  const [startTrailsShown, setStartTrailsShown] = useState<readonly PlayerIndex[]>([]);
  const viewer = viewerOf(state);
  const startTrails = startLevelNote(state, state.coop ? pointsOf(state, viewer) : undefined);
  if (
    startTrails &&
    !startTrailsShown.includes(viewer) &&
    !trailsOpen &&
    handoffTo === null &&
    beforeFirstAction(state, viewer) &&
    !stormNoticeUp &&
    !weatherShown &&
    !nightShown &&
    bigOk
  ) {
    setStartTrailsShown([...startTrailsShown, viewer]);
    // In co-op, this player's own first.
    const treed = state.hikers.filter((h) => h.status !== 'abandoned' && !!treesOf(h));
    const first = treed.find((h) => ownerOf(state, h.id) === viewer) ?? treed[0];
    if (first) setTrailsOpen({ hikerId: first.id, full: false, note: startTrails });
  }
  // Checking in: a level-up, a trait pick or points to spend play first, on the map.
  const checkInKey = target === 'station' && view === 'map' ? `in-${state.sectionIndex}` : null;
  const [checkInAsked, setCheckInAsked] = useState<string | null>(null);
  if (checkInKey && checkInAsked !== checkInKey) {
    setCheckInAsked(checkInKey);
    const due = dueBeforeCheckIn(state);
    if (due === 'recap') setCamp({ step: 'recap', ending: false });
    else if (due === 'picker') setCamp({ step: 'picker', ending: false });
  }
  const holdCheckIn = !!checkInKey && (checkInAsked !== checkInKey || !!camp || !!state.traitPick);
  // Leaving: one that came up inside waits for the map.
  const [inStation, setInStation] = useState(view === 'station');
  const [afterStation, setAfterStation] = useState(false);
  if ((view === 'station') !== inStation) {
    setInStation(view === 'station');
    if (view !== 'station') setAfterStation(true);
  }
  if (afterStation && bigOk) {
    setAfterStation(false);
    if (dueAfterStation(state) === 'recap' && !camp) setCamp({ step: 'recap', ending: false });
  }
  const partyPoint = useRef<() => Point | null>(() => null);
  useEffect(() => {
    partyPoint.current = () => {
      const tile = busiestTile(gameStore.getState()?.hikers ?? hikers);
      return tile ? stageToClient(worldToStage(cameraStore.get(), centerOf(tile), bounds)) : null;
    };
  });
  const changing = useRef(false);
  // Each spotlight's end, so the screen asks again: the game may have moved on
  // while it ran (the hike ended during Rest & Go's), and nothing else would.
  const [settled, setSettled] = useState(0);
  useEffect(() => {
    const change = screenChange({
      target,
      view,
      newSection: state.sectionIndex !== shownSection,
      changing: changing.current,
      // A check-in waits for the level-up (or picks) it found to close.
      holdCheckIn,
    });
    if (!change) return;
    changing.current = true;
    const done = () => {
      changing.current = false;
      setSettled((n) => n + 1);
    };
    if (change === 'section') {
      // Rest & Go: the station closes, the next biome loads, then its map opens.
      const biome = state.section.biome;
      spotlight({
        from: null,
        change: () => {
          setView(target);
          setShownSection(state.sectionIndex);
          setLoadingBiome(biome);
        },
      }).finally(done);
    } else if (change === 'station') {
      const theme = state.station ? STATION_THEME_BY_ID[state.station.themeId] : undefined;
      // Its ranger and shelf start loading as the check-in closes, over three seconds
      // before the wipe; nothing waits for them (63-phone-patch.md, section 8).
      if (theme && state.station) void loadImages(stationArt(theme, state.station));
      spotlight({
        from: partyPoint.current(),
        change: () => setView('station'),
        sign: {
          name: (theme?.name ?? 'Ranger Station').toUpperCase(),
          checkpoint: state.station?.checkpoint ?? 1,
        },
      }).finally(done);
    } else {
      spotlight({
        from: view === 'map' ? partyPoint.current() : null,
        change: () => {
          setView(target);
          // A hike that ended during Rest & Go's spotlight: no next biome to
          // load, and no new day's weather to read.
          if (target === 'over') {
            setLoadingBiome(null);
            setWeatherShown(null);
          }
        },
        ...(target === 'map' ? { to: () => partyPoint.current() } : {}),
      }).finally(done);
    }
  }, [
    target,
    view,
    state.sectionIndex,
    shownSection,
    state.section.biome,
    state.station,
    holdCheckIn,
    settled,
    setWeatherShown,
  ]);
  const stationShown = view === 'station' ? (state.station ? state : stationState) : null;

  // The music (32-audio-system.md, section 5): the biome's piece on the map (its
  // day, night or rain version), or the hike's end; a Wonder, a night event or
  // a loading screen over it; quieter under a window. At the station its
  // record player has the music (36-phase-12b.md, section 6).
  useMusic(
    view === 'over'
      ? { place: summitReached(state) ? 'summit' : 'over' }
      : view === 'station'
        ? null
        : {
            place: 'trail',
            biome: section.biome,
            ...(areaShown(state) !== undefined ? { area: areaShown(state) } : {}),
            night: state.phase === 'night',
            weather: state.weather.today,
          },
    MUSIC_LAYER.hike,
  );
  useMusic(
    loadingBiome
      ? { place: 'loading' }
      : wonderOpen && !state.challenge
        ? { place: 'wonder' }
        : nightShown
          ? { place: 'nightEvent', group: NIGHT_GROUP[nightShown.creatureId] ?? 'nuisance' }
          : null,
    MUSIC_LAYER.window,
  );
  const musicUnder = windowOpen && view === 'map';
  useEffect(() => {
    audio.duck('music', 'window', musicUnder ? dbToGain(BALANCE.audio.music.duckDb.window) : 1);
  }, [musicUnder]);
  useEffect(() => () => audio.duck('music', 'window', 1), []);

  // The box under the action grid, when Move All or Sleep is in progress. Made once per
  // game state and pick (68, section 2), with steady handlers, so the turn panels (memoised)
  // don't re-render when nothing changed.
  const dispatchNow = useStableCallback(dispatch);
  const resetNow = useStableCallback(reset);
  const clearGroupNow = useStableCallback(clearGroup);
  const slot = useMemo((): ReactNode => {
    const nameOfId = (id: HikerId) => hikers.find((h) => h.id === id)?.name ?? id;
    // Keep Watch, Sit by the Fire and Tend take the box over anything else; Sleep doesn't.
    if (selected && mode.kind === 'watch') {
      return (
        <WatchConfirm
          name={selected.name}
          others={hikersOnTile(state, selected.tileId)
            .filter((h) => h.id !== selected.id)
            .map((h) => h.name)}
          noSleep={BALANCE.night.noSleepEnergy}
          onCancel={resetNow}
          onConfirm={() => dispatchNow({ type: 'keepWatch', hikerId: selected.id })}
        />
      );
    }
    if (selected && mode.kind === 'fire') {
      const sitting = sittersOn(state, selected.tileId).filter((h) => h.id !== selected.id);
      const gains = sitting.length > 0 || hasFireCompany(state, selected);
      return (
        <FireConfirm
          name={selected.name}
          sitting={sitting.map((h) => h.name)}
          morale={gains ? BALANCE.sitByFire.morale : 0}
          onCancel={resetNow}
          onConfirm={() => {
            sfx('act.sitByFire');
            dispatchNow({ type: 'sitByFire', hikerId: selected.id });
          }}
        />
      );
    }
    if (selected && mode.kind === 'tend') {
      const from = state.abundance;
      return (
        <TendConfirm
          name={selected.name}
          from={from}
          to={Math.min(BALANCE.abundance.max, from + tendAmount(state, selected))}
          energy={tendCost(state, selected)}
          onCancel={resetNow}
          onConfirm={() => dispatchNow({ type: 'tend', hikerId: selected.id })}
        />
      );
    }
    if (tactical) {
      return (
        <TacticalPick
          name={tactical.name}
          onSkip={() => dispatchNow({ type: 'tactical', hikerId: tactical.id })}
        />
      );
    }
    if (groupAsk && group.length > 1) {
      const tile = groupAsk.tileId ? section.tiles[groupAsk.tileId] : undefined;
      return (
        <GroupConfirm
          kind={groupAsk.kind}
          names={group.map(nameOfId)}
          {...(tile ? { where: tileName(tile) } : {})}
          onCancel={() => setGroupAsk(null)}
          onGo={() => {
            const started = startGroup(state, group, groupAsk.kind, groupAsk.tileId);
            clearGroupNow();
            setRun(started.run);
            setNote(undefined);
            setSkipNote(skipWords(started.skipped, nameOfId) || undefined);
          }}
        />
      );
    }
    if (run?.own) {
      const own = run.own;
      return (
        <GroupOwnTile
          name={nameOfId(own)}
          onSkip={() => {
            setRun({ ...run, own: undefined });
            setNote(undefined);
          }}
        />
      );
    }
    if (selected && mode.kind === 'sleep') {
      const gain = sleepEnergyFor(state, selected);
      const from = selected.stats.energy;
      return (
        <SleepConfirm
          name={selected.name}
          gain={gain}
          from={from}
          to={Math.min(statMax(state, selected, 'energy'), from + gain)}
          onCancel={resetNow}
          onConfirm={() => dispatchNow({ type: 'sleep', hikerId: selected.id })}
        />
      );
    }
    return null;
  }, [
    state,
    hikers,
    section,
    tactical,
    groupAsk,
    group,
    run,
    selected,
    mode,
    dispatchNow,
    resetNow,
    clearGroupNow,
  ]);

  // The wheel (35-ui-overhaul.md, section 4): open over a hiker who can act, while nothing
  // else needs them; what an action needs next (a check, who comes along, the
  // abilities, a note) shows on a paper card by the token instead.
  const showWheel =
    wheelLook &&
    wheelOpen &&
    // Online, a hiker whose move is planned has nothing left to pick (87, section 4.3).
    !(!!selected && !!state.coop?.plans?.[selected.id]) &&
    !!selected &&
    selected.status === 'active' &&
    mode.kind === 'idle' &&
    !slot &&
    !pendingTile &&
    !stash &&
    !abilitiesOpen &&
    !windowOpen &&
    // The encounter windows too, or the wheel's keys (Esc, 1 to 7) act behind them.
    !shopTile &&
    !springsTile &&
    !infoboardOpen;
  // When the wheel opens, or goes to another hiker while it's open, the map scrolls so the
  // whole ring fits in view (42-phase-12e.md, section 9); panning after that is the player's.
  const [ringFitted, setRingFitted] = useState<string | null>(null);
  const ringOn = showWheel ? selected.id : null;
  // On the phone layout it glides instead (70-phone-hike.md, section 8): the hiker to the
  // free area's middle, through the live camera, and the screen hears of it as it lands.
  const [wheelGlides, setWheelGlides] = useState(0);
  const [wheelGliding, setWheelGliding] = useState(false);
  if (ringOn !== ringFitted) {
    setRingFitted(ringOn);
    if (phoneLayout) {
      if (showWheel) setWheelGlides((n) => n + 1);
    } else {
      const fit = showWheel && wheelAt ? ringFit(wheelAt, viewOf(bounds)) : null;
      if (fit && (fit.dx || fit.dy)) setCamera(panBy(camera, fit.dx, fit.dy, bounds));
    }
  }
  // Where the glide lands the hiker: the wheel's labels are placed for there while it glides.
  const wheelLand =
    phoneLayout && wheelGliding && wheelTile ? wheelGlideTarget(camera, wheelTile, bounds) : null;
  const wheelSidesAt =
    wheelLand && wheelTile ? worldToStage(wheelLand, wheelTile, bounds) : undefined;
  const glideWheel = useStableCallback((): (() => void) => {
    if (!wheelTile) return () => {};
    const to = wheelGlideTarget(cameraStore.get(), wheelTile, bounds);
    if (!to) return () => {};
    setWheelGliding(true);
    const stop = glideCamera(
      cameraStore,
      to,
      reduceMotion ? 0 : BALANCE.phone.hike.wheel.glideMs,
      () => {
        setWheelGliding(false);
        const cam = cameraStore.commit();
        if (cam) setCamera(cam);
      },
    );
    return () => {
      stop();
      setWheelGliding(false);
    };
  });
  useEffect(() => {
    if (!wheelGlides) return;
    return glideWheel();
  }, [wheelGlides, glideWheel]);
  const wheelCard = !selected ? null : slot ? (
    slot
  ) : abilitiesOpen ? (
    <>
      <Abilities
        key={focusAbility?.at ?? 0}
        state={state}
        hiker={selected}
        onAbility={onAbility}
        focus={focusAbility}
      />
      <button type="button" className={wheelStyles.close} onClick={() => setAbilitiesOpen(false)}>
        Close
      </button>
    </>
  ) : null;

  // ── The trait warnings' forecast, live: a hiker dragged over a tile, the move pop-up's
  // move, or a Sleep, Keep Watch or Tend waiting for its yes. Otherwise tomorrow morning.
  const dragMove: Action | null =
    drag?.payload.kind === 'hiker' && drag.hover?.id === 'tile' && drag.hover.arg
      ? { type: 'move', hikerId: drag.payload.hikerId, toTileId: drag.hover.arg }
      : null;
  const confirming: Action | null = !selected
    ? null
    : mode.kind === 'sleep'
      ? { type: 'sleep', hikerId: selected.id }
      : mode.kind === 'watch'
        ? { type: 'keepWatch', hikerId: selected.id }
        : mode.kind === 'tend'
          ? { type: 'tend', hikerId: selected.id }
          : null;
  const previewAction = dragMove ?? (pendingTile ? popoverAction : null) ?? confirming;
  const previewKey = previewAction ? JSON.stringify(previewAction) : '';
  const traitView = useMemo<TraitView>(
    () => ({
      warnings,
      view:
        warnings === 'off'
          ? null
          : forecastView(state, previewKey ? (JSON.parse(previewKey) as Action) : null),
    }),
    [state, warnings, previewKey],
  );

  // Where the move preview points: the top and bottom of the chosen tile.
  const pending = pendingTile ? section.tiles[pendingTile] : undefined;
  const pendingCenter = pending ? place.center(pending) : null;
  const halfH = (pending?.kind === 'checkpoint' ? CHECKPOINT_HEX.h : HEX.h) / 2;

  // Weather on the map (41-phase-12d.md, section 6): on the trail only, not in the
  // Ranger Station, a minigame or the infoboard; it keeps going under small windows.
  const weatherKind = dbg.grade?.weather ?? state.weather.today;
  const weatherOn =
    !stationShown?.station &&
    !infoboardOpen &&
    !(state.challenge && minigame && !autoPass) &&
    // Two crashes in a row on this challenge: off until it's played (68, section 5).
    !heavyOff;

  // A main window hides every other panel until it closes (39-phase-12c.md, #12).
  const mainWindow =
    windowOpen ||
    !!scavLeaving ||
    !!shopTile ||
    infoboardOpen ||
    !!result ||
    !!nightShown ||
    !!weatherShown ||
    !!wonderOpen ||
    !!trialOpen;
  // The injury flash waits for the trail: no window, minigame or big screen over it (59, section 1).
  const injuryHold =
    mainWindow ||
    revealShows ||
    monsterBusy ||
    !!passed ||
    !bigOk ||
    stormNoticeUp ||
    smogNoticeUp ||
    !!state.summitChoice;
  const injuryFlash = useInjuryFlashQueue(state, injuryHold);
  // Something covers the map (a window, the reveal, a pop-up, a big screen, the loading
  // screen): the water and weather canvases stop on their last frame (68, section 3), and so
  // do the land's loop, the fire and the night lights. Under the station and a minigame's
  // play the map is hidden too (75-phone-memory-for-real.md, section 5).
  const minigameUp = !!(state.challenge && minigame && !autoPass && windowShows);
  const gameUp = minigameUp && !state.challenge?.replaced;
  const cover = mapCover({
    injuryHold,
    station: view === 'station',
    minigame: minigameUp,
    minigamePlaying,
    recap: camp?.step === 'recap',
    monster: monsterCovers,
  });
  const mapCovered = cover.paused;
  const partyPlate = (style: CSSProperties, phone = false) => (
    <PartyInjuries
      state={state}
      group={injuryFlash.group}
      queuedFills={injuryFlash.queuedFills}
      hold={injuryHold}
      style={style}
      {...(phone ? { phone } : {})}
    />
  );
  // Steady props for the memoised panels (68, section 2): the same functions every render,
  // each running the latest code, so a render that changes nothing for them skips them.
  const pickHikerNow = useStableCallback(pickHiker);
  const onPickingNow = useStableCallback((on: boolean) => {
    setPicking(on);
    if (!on && group.length < 2) clearGroup();
  });
  const focusTraitNow = useStableCallback(focusTrait);
  const openTrailsNow = useStableCallback(openTrails);
  const toggleTraitNow = useStableCallback(toggleTrait);
  const onActionNow = useStableCallback(onAction);
  const onAbilityNow = useStableCallback(onAbility);
  const endPhaseNow = useStableCallback(endPhase);
  const onPackPickNow = useStableCallback(onPackPick);
  const openInfoboardNow = useStableCallback(openInfoboard);
  const openShopHere = useStableCallback(() => {
    if (selected) setShopTile(selected.tileId);
  });
  const traitHere = useStableCallback((abilityId: string) => {
    if (selected) focusTrait(selected.id, abilityId);
  });
  const toggleTraitHere = useStableCallback((traitId: string) => {
    if (selected) toggleTrait(selected.id, traitId);
  });
  const order = useMemo(() => orderNumbers(group), [group]);
  /** Picking a SLEIGH RIDE's tile, 2 tiles away (Sleigh Puller IV). */
  const riding = mode.kind === 'moveAll' && !!mode.ride;
  const activeAction =
    mode.kind === 'moveAll' ||
    mode.kind === 'sleep' ||
    mode.kind === 'watch' ||
    mode.kind === 'tend'
      ? mode.kind
      : null;

  // Flags on beaten challenges (55, section 18.2): a new one drops once the windows are gone.
  const leaderColor = hikerColor(hikers[0]);
  // The leader's player color: an animated one moves on the Party Color flag (56, section 19.5).
  const leaderColorId = hikers[0]?.colorId;
  const { score, sectionIndex } = state;
  const beatenFlags = useMemo(
    () => mapFlags({ score, sectionIndex }, pass, leaderColor, leaderColorId),
    [score, sectionIndex, pass, leaderColor, leaderColorId],
  );

  // The map tools' props: the strip on the computer's stage, the phone layout's tools on its own.
  const mapTools = {
    store: cameraStore,
    bounds,
    onCamera: setCamera,
    onCenter: () => moveCamera(focusOn(centerOf(selected?.tileId), cameraStore.get().zoom, bounds)),
    routes,
    onRoutes: () => setRoutesOn((on) => !on),
    routeLegend: (
      <RouteLegend
        hikers={hikers
          .filter((h) => h.status !== 'abandoned')
          .map((h) => ({ id: h.id, name: h.name, color: hikerColor(h) }))}
      />
    ),
    ...(mapStyle === 'illustrated'
      ? {
          legend: (close: () => void) => (
            <Legend
              hikerColors={hikers.filter((h) => h.status !== 'abandoned').map((h) => hikerColor(h))}
              onClose={close}
              boardwalk={boardwalksIn(section.biome)}
            />
          ),
        }
      : {}),
  };
  // The turn note and ✕ CANCEL on the phone layout: centred under the top row, or under the
  // extra chips when they show (70, section 3).
  const toastAt = phoneLayout
    ? {
        left: toastSpan(phoneStageWidth).center,
        maxWidth: toastSpan(phoneStageWidth).maxWidth,
        top: toastTop(extraChipsShow(state, tracker)),
        bottom: 'auto',
      }
    : undefined;

  return (
    <OnlineHikeContext.Provider value={onlineView}>
      <Stage layout={phoneLayout ? 'phone' : 'computer'}>
        <TraitViewContext.Provider value={traitView}>
          <PreviewLayer>
            <DragLayer onDragChange={onDragChange}>
              <TradeWaysContext.Provider value={state.coop ? trades.ways : null}>
                <ItemDropsContext.Provider value={itemDrops}>
                  {mapStyle === 'classic' && (
                    <Backdrop
                      phase={state.phase}
                      biome={section.biome}
                      scrollY={scrollAbove(camera, bounds)}
                      faded={routes}
                      area={areaShown(state)}
                    />
                  )}
                  <MapView
                    store={cameraStore}
                    paused={mapCovered}
                    hidden={cover.hidden}
                    section={section}
                    hikers={hikers}
                    {...(notUpIds.size ? { notUp: notUpIds } : {})}
                    targets={targets}
                    routes={routes}
                    geo={geo}
                    mapStyle={mapStyle}
                    table={mapStyle === 'illustrated'}
                    snowing={state.weather.today === 'snow'}
                    {...(weatherOn
                      ? {
                          weather: {
                            kind: weatherKind,
                            palette: paletteFor(section.biome),
                            level: weatherEffects,
                            reduced: reduceMotion,
                            paused: mapCovered,
                          },
                        }
                      : {})}
                    night={state.phase === 'night'}
                    {...(state.phase === 'night'
                      ? { lanterns: lanternHolders(state.hikers, state.log), nightLight }
                      : {})}
                    {...(areas.length ? { areas } : {})}
                    {...(smog ? { smog } : {})}
                    {...(state.storm
                      ? {
                          storm: {
                            key: state.sectionIndex,
                            row: state.storm.row,
                            tomorrow: stormTomorrow(state),
                          },
                        }
                      : {})}
                    {...(water
                      ? {
                          water: {
                            model: water.model,
                            // Two crashes in a row on this challenge: off until it's played (68, section 5).
                            level: heavyOff ? 'off' : weatherEffects,
                            reduced: reduceMotion,
                            wind: state.weather.today === 'wind',
                            paused: mapCovered,
                            reveal,
                          },
                          ...(water.rides.size
                            ? { rideOf: (id: string) => water.rides.get(id) }
                            : {}),
                        }
                      : {})}
                    underlay={
                      mapStyle === 'illustrated' && sheet ? (
                        <>
                          <Sheet rect={sheet} scale={landReq?.scale ?? 1} />
                          {landReady && (
                            <>
                              <LandCanvas
                                result={landReady}
                                section={section}
                                geo={geo}
                                runSeed={lookSeed}
                                sectionIndex={state.sectionIndex}
                                grade={landGrade(state, routes, landReady, geo, dbg.grade, {
                                  shimmer: weatherOn
                                    ? shimmerFor(weatherKind, weatherEffects, reduceMotion)
                                    : 0,
                                })}
                                reduceMotion={reduceMotion}
                                paused={mapCovered}
                                onMask={onMask}
                                onDrawn={() => setLandDrawn(landReq?.key ?? null)}
                                debug={landDebugOf(dbg, wholeMap)}
                              />
                              {/* The Nightmare Lands on fire, more by area (56, section 11.4). */}
                              {areas.length > 0 && (
                                <AreaFire
                                  section={section}
                                  marks={areas}
                                  land={{
                                    x0: landReady.x0,
                                    y0: landReady.y0,
                                    width: landReady.width,
                                    height: landReady.height,
                                    stamps: landReady.features.stamps,
                                  }}
                                  mask={reveal}
                                  reduced={reduceMotion}
                                  paused={mapCovered}
                                />
                              )}
                              {(dbg.view === 'type' || dbg.view === 'height') && (
                                <FieldView result={landReady} view={dbg.view} />
                              )}
                              {dbg.stampBoxes && <StampBoxes result={landReady} />}
                            </>
                          )}
                          <Folds rect={sheet} />
                        </>
                      ) : undefined
                    }
                    {...(landReady ? { bridges: landReady.features.bridges } : {})}
                    labels={
                      mapStyle === 'illustrated' && sheet ? (
                        <>
                          {landReady && !routes && (
                            <PlaceLabels places={landReady.features.places} shown={shown} />
                          )}
                          <MapCorners
                            land={sheet.land}
                            biome={section.biome}
                            sectionIndex={state.sectionIndex}
                            tier={section.tier}
                            sub={areaCorner(state)}
                          />
                        </>
                      ) : undefined
                    }
                    checkpoint={{
                      number: state.sectionIndex + 1,
                      summit: atLastSection(state) && !state.endless,
                      // Endless's loop: its end starts the next (56, section 15).
                      ...(state.endless && state.sectionIndex > 0
                        ? { loop: state.endless.loop }
                        : {}),
                      ...(wants ? { wants } : {}),
                    }}
                    reachLabel={
                      tactical
                        ? 'See this tile'
                        : toolMap && toolItem
                          ? `Use the ${ITEMS[toolItem.itemId]?.name ?? 'tool'} here`
                          : undefined
                    }
                    {...(selected && (mode.kind === 'walk' || mode.kind === 'moveAll')
                      ? {
                          costs: Object.fromEntries(
                            targets
                              .filter((t) => t.reason === null)
                              .map((t) => [
                                t.tileId,
                                mode.kind === 'moveAll'
                                  ? dragCostText(state, selected, t.tileId, mode)
                                  : hikerDrag.costOn(selected.id, t.tileId),
                              ]),
                          ),
                        }
                      : {})}
                    onGuessClick={(tileId) => setBinoculars({ tileId })}
                    onTileClick={(tileId) => {
                      if (phoneLayout) setMapTaps((n) => n + 1);
                      return tactical
                        ? dispatch({ type: 'tactical', hikerId: tactical.id, tileId })
                        : abilityTile
                          ? setAbilityTileId(tileId)
                          : toolMap
                            ? toolOn(tileId)
                            : group.length > 1 && groupAsk?.kind === 'move'
                              ? setGroupAsk({ kind: 'move', tileId })
                              : mode.kind === 'walk' && selected
                                ? walkTo(selected, tileId)
                                : setPendingTile(tileId);
                    }}
                    onEmptyClick={() => {
                      if (phoneLayout) setMapTaps((n) => n + 1);
                      setWheelOpen(false);
                      setAbilitiesOpen(false);
                      if (group.length) clearGroup();
                    }}
                    order={order}
                    fx={fx}
                    checkpointLabelOnHover={simple}
                    marks={marks}
                    onRevealedClick={setRevealedOpen}
                    {...waitingOf(state)}
                    onWonderClick={setWonderOpen}
                    onShopClick={setShopTile}
                    shopTiles={shopTiles}
                    {...(section.pool?.length ? { onInfoboardClick: openInfoboard } : {})}
                    showPlaced={showPlaced}
                    goggles={gogglesOn(state)}
                    signs={signs}
                    signHold={mainWindow || revealShows || !!passed}
                    {...(beatenFlags
                      ? {
                          flags: {
                            key: state.sectionIndex,
                            ...beatenFlags,
                            hold: mainWindow || revealShows || !!passed,
                          },
                        }
                      : {})}
                    selectedId={selected?.id ?? null}
                    onSelectHiker={pickHikerNow}
                    camera={camera}
                    setCamera={setCamera}
                    bounds={bounds}
                    hikerDrag={hikerDrag}
                    itemDrag={itemDrag}
                    {...(online
                      ? {
                          overlay: (
                            <PlanArrows state={state} section={section} onCancel={cancelPlan} />
                          ),
                        }
                      : {})}
                  />
                  <div className={screen.panels} data-hidden={mainWindow || undefined}>
                    {/* Not on the phone layout: CENTRE and the party strip do its job (70, section 3). */}
                    {!phoneLayout && (
                      <SideRail
                        section={section}
                        hikers={hikers}
                        store={cameraStore}
                        bounds={bounds}
                        onJump={moveCamera}
                      />
                    )}
                    {chosenStyle === 'illustrated' && land.status === 'drawing' && (
                      <div className={illustrated.drawing} role="status">
                        Drawing the map…
                      </div>
                    )}
                    {chosenStyle === 'illustrated' && land.status === 'failed' && (
                      <div key={landReq?.key} className={illustrated.toast} role="status">
                        Using the classic map style for this section
                      </div>
                    )}
                    {/* Drawn at last (97, section 1.2): it goes on by itself as the next phase starts. */}
                    {chosenStyle === 'illustrated' && land.status === 'ready' && land.waiting && (
                      <LandReadyNote onShow={() => showLand(landReq?.key)} at={toastAt} />
                    )}
                    {/* Going deeper (56, section 11.3): waits for the map to be seen. */}
                    <AreaBanner
                      event={lastBanner(state)}
                      hold={windowOpen || !bigOk}
                      {...(toastAt ? { top: toastAt.top } : {})}
                    />

                    {phoneLayout ? (
                      // The hike laid out for a phone (70-phone-hike.md): in place of the HUD below.
                      <PhoneHike
                        state={state}
                        simple={simple}
                        selected={selected ?? null}
                        stageWidth={phoneStageWidth}
                        menu={{
                          onTitle: onQuit,
                          ...(debugOn ? { testing } : {}),
                          ...(endHikeFromMenu ? { onEndHike: endHikeFromMenu } : {}),
                          ...cashOutFromMenu,
                          ...(customRules ? { rules: customRulesLines } : {}),
                        }}
                        party={{
                          covered: windowOpen,
                          state,
                          selectedId: selected?.id ?? null,
                          onSelect: pickHikerNow,
                          order,
                          picking,
                          onPicking: onPickingNow,
                          onAbandon: abandonFor,
                          onInjure: setConfirmInjure,
                          onUseTrait: focusTraitNow,
                          onTrails: openTrailsNow,
                          onToggleTrait: toggleTraitNow,
                        }}
                        turn={{
                          wheel: wheelLook,
                          focusAbility,
                          state,
                          note: turnNote,
                          slot,
                          activeAction,
                          onAction: onActionNow,
                          onAbility: onAbilityNow,
                          onEndPhase: endPhaseNow,
                          onPick: onPackPickNow,
                          onFree: dispatchNow,
                          onAbandon: abandonFor,
                          onFeature: openShopHere,
                          onInfoboard: openInfoboardNow,
                          group,
                          onUseTrait: traitHere,
                          onToggleTrait: toggleTraitHere,
                        }}
                        tools={mapTools}
                        onPartyLevel={() => setCamp({ step: 'picker', ending: false })}
                        tracker={tracker}
                        onTracker={() => setPerfectOpen(true)}
                        mapTap={mapTaps}
                        away={mainWindow && !stash && !pendingTile}
                        wheelOpen={wheelLook && !!selected && !!wheelTile && !!wheelAt && showWheel}
                        onTrial={setTrialOpen}
                        centerOf={centerOf}
                        next={
                          view === 'map' && !camp
                            ? {
                                next: step,
                                covered: windowOpen || !!loadingBiome,
                                auto: moveOn,
                                onPress: endThePhase,
                              }
                            : null
                        }
                        done={
                          view === 'map' && !camp
                            ? {
                                done: bigDoneNow,
                                covered: windowOpen || !!loadingBiome,
                                onPress: endPhaseNow,
                              }
                            : null
                        }
                        encounters={
                          view === 'map' && !camp && selected
                            ? {
                                encounters: encountersFor(state, selected),
                                at: `${selected.id}@${selected.tileId}`,
                                covered:
                                  windowOpen ||
                                  !!loadingBiome ||
                                  !!shopTile ||
                                  infoboardOpen ||
                                  !!springsTile,
                                raised: !!step,
                                onPick: (e) => {
                                  if (e.kind === 'infoboard') openInfoboard();
                                  else if (e.kind === 'hotSprings') setSpringsTile(selected.tileId);
                                  else if (e.kind === 'geoCache') openGeoCache(selected.tileId);
                                  else setShopTile(selected.tileId);
                                },
                              }
                            : null
                        }
                        partyPlate={(style) => partyPlate(style, true)}
                        endlessBest={pass?.record.bestBlackDiamond?.climbed}
                      />
                    ) : simple ? (
                      <>
                        {/* The biome pill went: the map's plaque already says it (35, section 2). */}
                        <DayPill state={state} />
                        {/* Pass and play: whose turn it is, under the day (72, section 3.3). */}
                        <TurnChip state={state} />
                        {/* Black Diamond's party injuries, right of the day strip (59, section 3). */}
                        {partyPlate({
                          left: BALANCE.injuries.plate.left,
                          top: BALANCE.injuries.plate.top,
                        })}
                        <EndlessRows
                          state={state}
                          best={pass?.record.bestBlackDiamond?.climbed}
                          style={{ left: 768, top: 66, transform: 'translateX(-50%)' }}
                        />
                        {/* The party goal is out until objectives come in Phase 13 (39-phase-12c.md, #8). */}
                        <CapsPill state={state} />
                        <LevelRow
                          on={tracker}
                          style={{ left: 16, top: 16 }}
                          onOpen={() => setPerfectOpen(true)}
                        >
                          <PartyLevel
                            state={state}
                            onOpen={() => setCamp({ step: 'picker', ending: false })}
                            style={tracker ? {} : { left: 16, top: 16 }}
                          />
                        </LevelRow>
                        <MenuButton
                          onTitle={onQuit}
                          {...(debugOn ? { testing } : {})}
                          {...(endHikeFromMenu ? { onEndHike: endHikeFromMenu } : {})}
                          {...cashOutFromMenu}
                          {...(customRules ? { rules: customRulesLines } : {})}
                        />
                        <PartyFrames
                          covered={windowOpen}
                          top={66}
                          state={state}
                          selectedId={selected?.id ?? null}
                          onSelect={pickHikerNow}
                          order={order}
                          picking={picking}
                          onPicking={onPickingNow}
                          onAbandon={abandonFor}
                          onInjure={setConfirmInjure}
                          onUseTrait={focusTraitNow}
                          onTrails={openTrailsNow}
                          onToggleTrait={toggleTraitNow}
                        />
                        {selected && (
                          <SimpleTurn
                            wheel={wheelLook}
                            focusAbility={focusAbility}
                            state={state}
                            hiker={selected}
                            note={turnNote}
                            slot={slot}
                            activeAction={activeAction}
                            onAction={onActionNow}
                            onAbility={onAbilityNow}
                            onEndPhase={endPhaseNow}
                            onPick={onPackPickNow}
                            onFree={dispatchNow}
                            onAbandon={abandonFor}
                            onFeature={openShopHere}
                            onInfoboard={openInfoboardNow}
                            group={group}
                            onUseTrait={traitHere}
                            onToggleTrait={toggleTraitHere}
                          />
                        )}
                      </>
                    ) : (
                      <>
                        <BiomeCard state={state} />
                        <DayBar state={state} />
                        <TurnChip state={state} />
                        {partyPlate({
                          left: 1050,
                          top: state.endless ? 128 : 86,
                          transform: 'translateX(-100%)',
                        })}
                        <EndlessRows
                          state={state}
                          best={pass?.record.bestBlackDiamond?.climbed}
                          style={{ left: 1050, top: 86, transform: 'translateX(-100%)' }}
                        />
                        {/* The party goal is out until objectives come in Phase 13 (39-phase-12c.md, #8). */}
                        <AbundanceCard state={state} />
                        <LevelRow
                          on={tracker}
                          style={{ left: 470, top: 86 }}
                          onOpen={() => setPerfectOpen(true)}
                        >
                          <PartyLevel
                            state={state}
                            onOpen={() => setCamp({ step: 'picker', ending: false })}
                            style={tracker ? {} : { left: 470, top: 86 }}
                          />
                        </LevelRow>
                        <MenuButton
                          onTitle={onQuit}
                          {...(debugOn ? { testing } : {})}
                          {...(endHikeFromMenu ? { onEndHike: endHikeFromMenu } : {})}
                          {...cashOutFromMenu}
                          {...(customRules ? { rules: customRulesLines } : {})}
                        />
                        <PartyFrames
                          covered={windowOpen}
                          top={156}
                          state={state}
                          selectedId={selected?.id ?? null}
                          onSelect={pickHikerNow}
                          order={order}
                          picking={picking}
                          onPicking={onPickingNow}
                          onAbandon={abandonFor}
                          onInjure={setConfirmInjure}
                          onUseTrait={focusTraitNow}
                          onTrails={openTrailsNow}
                          onToggleTrait={toggleTraitNow}
                        />
                        {selected && (
                          <TurnPanel
                            wheel={wheelLook}
                            focusAbility={focusAbility}
                            state={state}
                            hiker={selected}
                            note={turnNote}
                            slot={slot}
                            onAction={onActionNow}
                            onAbility={onAbilityNow}
                            onEndPhase={endPhaseNow}
                            onPick={onPackPickNow}
                            onFree={dispatchNow}
                            onAbandon={abandonFor}
                            onFeature={openShopHere}
                            onInfoboard={openInfoboardNow}
                            group={group}
                            onUseTrait={traitHere}
                            onToggleTrait={toggleTraitHere}
                          />
                        )}
                      </>
                    )}
                    {!phoneLayout && <TrailLog state={state} />}
                    {/* After the party frames, so it's above them anywhere on the stage (53-dec-7, section 2). */}
                    {!phoneLayout && <MapControls {...mapTools} />}
                    {/* Everyone has acted: move on (36-phase-12b.md, section 7). The phone layout places its own. */}
                    {!phoneLayout && view === 'map' && !camp && (
                      <NextStepButton
                        next={step}
                        covered={windowOpen || !!loadingBiome}
                        auto={moveOn}
                        onPress={endThePhase}
                      />
                    )}
                    {!phoneLayout && view === 'map' && !camp && (
                      <BigDoneButton
                        done={bigDoneNow}
                        covered={windowOpen || !!loadingBiome}
                        onPress={endPhaseNow}
                      />
                    )}
                    {/* The Merchant, Trader or Infoboard where the hiker stands (47, section 15.4). */}
                    {!phoneLayout && view === 'map' && !camp && selected && (
                      <EncounterButtons
                        encounters={encountersFor(state, selected)}
                        at={`${selected.id}@${selected.tileId}`}
                        covered={
                          windowOpen ||
                          !!loadingBiome ||
                          !!shopTile ||
                          infoboardOpen ||
                          !!springsTile
                        }
                        raised={!!step || !!bigDoneNow}
                        onPick={(e) => {
                          if (e.kind === 'infoboard') openInfoboard();
                          else if (e.kind === 'hotSprings') setSpringsTile(selected.tileId);
                          else if (e.kind === 'geoCache') openGeoCache(selected.tileId);
                          else setShopTile(selected.tileId);
                        }}
                      />
                    )}
                  </div>

                  {wheelLook && selected && wheelTile && wheelAt && showWheel && (
                    <FollowCamera
                      store={cameraStore}
                      committed={camera}
                      bounds={bounds}
                      at={wheelTile}
                    >
                      <ActionWheel
                        key={`${selected.id}-${state.phase}`}
                        actions={wheelActionsFor(state, selected, group)}
                        at={wheelAt}
                        title={panelHeader(state, selected.name)}
                        night={state.phase === 'night'}
                        extra={extraActionFrom(state, selected)}
                        {...(wheelSidesAt ? { sidesAt: wheelSidesAt } : {})}
                        onClose={() => setWheelOpen(false)}
                        onPick={(a) => {
                          setWheelOpen(false);
                          if (a.id === 'abilities') setAbilitiesOpen(true);
                          else onAction(a.id);
                        }}
                      />
                    </FollowCamera>
                  )}
                  {wheelLook &&
                    selected &&
                    wheelTile &&
                    wheelAt &&
                    !showWheel &&
                    !windowOpen &&
                    wheelCard && (
                      <FollowCamera
                        store={cameraStore}
                        committed={camera}
                        bounds={bounds}
                        at={wheelTile}
                      >
                        <WheelCard at={wheelAt} label={`${selected.name}’s turn`}>
                          {wheelCard}
                        </WheelCard>
                      </FollowCamera>
                    )}
                  {/* With the wheel, notes ("Click a glowing tile…") are a toast at the bottom. */}
                  {wheelLook && turnNote && !wheelCard && !windowOpen ? (
                    <p
                      className={wheelStyles.toast}
                      role="status"
                      style={toastAt}
                      data-phone={phoneLayout || undefined}
                    >
                      {turnNote}
                      {onCancelMode && <CancelButton onCancel={onCancelMode} />}
                    </p>
                  ) : (
                    onCancelMode &&
                    !windowOpen && (
                      <div
                        className={wheelStyles.toast}
                        style={toastAt}
                        data-phone={phoneLayout || undefined}
                      >
                        <CancelButton onCancel={onCancelMode} />
                      </div>
                    )
                  )}
                  {selected && pendingTile && pendingCenter && !askBring && (
                    <FollowCamera
                      store={cameraStore}
                      committed={camera}
                      bounds={bounds}
                      at={pendingCenter}
                    >
                      <MovePopover
                        key={`${selected.id}-${pendingTile}-${mode.kind}`}
                        hiker={selected}
                        choices={bringChoices(state, selected, pendingTile, riding)}
                        startWithAll={mode.kind === 'moveAll'}
                        previewFor={(bring) =>
                          movePreview(
                            state,
                            selected,
                            riding
                              ? { kind: 'moveAll', bring: bring ?? [], ride: true }
                              : bring
                                ? { kind: 'moveAll', bring }
                                : { kind: 'move' },
                            pendingTile,
                          )
                        }
                        above={worldToStage(
                          camera,
                          { x: pendingCenter.x, y: pendingCenter.y - halfH },
                          bounds,
                        )}
                        below={worldToStage(
                          camera,
                          { x: pendingCenter.x, y: pendingCenter.y + halfH },
                          bounds,
                        )}
                        view={viewOf(bounds)}
                        onCancel={() => setPendingTile(null)}
                        onGo={(bring) => {
                          const theirs = theirBring(state, selected, bring);
                          if (online && bring) {
                            // Theirs who can't be asked: they've acted already (87, section 4.6).
                            const acted = hikers.filter(
                              (h) =>
                                h.tileId === selected.tileId &&
                                h.status === 'active' &&
                                h.acted &&
                                !isUp(state, h.id),
                            );
                            if (acted.length)
                              setSkipNote(acted.map((h) => REQUEST.acted(h.name)).join(' '));
                          }
                          // Online the others are asked on their own screens.
                          if (!online && bring && theirs.length) {
                            const where =
                              movePreview(
                                state,
                                selected,
                                { kind: 'moveAll', bring, ...(riding ? { ride: true } : {}) },
                                pendingTile,
                              )?.where ?? '';
                            setAskBring({
                              moverId: selected.id,
                              tileId: pendingTile,
                              bring,
                              theirs,
                              where,
                              ride: riding,
                            });
                            return;
                          }
                          dispatch(popupAction(selected, pendingTile, bring, riding));
                        }}
                        onPreview={setPopoverAction}
                        playerOf={(id) => {
                          const c = state.coop;
                          if (!c || ownerOf(state, id) === ownerOf(state, selected.id)) return null;
                          return playerAt(c, ownerOf(state, id));
                        }}
                      />
                    </FollowCamera>
                  )}

                  {stash && selected && (
                    <StashMenu
                      state={state}
                      hiker={selected}
                      pick={stash}
                      onDispatch={dispatch}
                      onClose={() => setStash(null)}
                      onMapTool={(itemUid) => startTool(selected, itemUid)}
                    />
                  )}

                  {flies.map((f) => (
                    <TakeFly
                      key={f.key}
                      fly={f}
                      onDone={() => setFlies((all) => all.filter((x) => x.key !== f.key))}
                    />
                  ))}
                  {/* On the phone layout it's a full-screen sheet of its own (70-phone-hike.md, section 9.1). */}
                  {(state.scavenge || scavLeaving) && (
                    <ScavengeWindow
                      state={
                        state.scavenge || !scavLeaving ? state : { ...state, scavenge: scavLeaving }
                      }
                      leaving={!state.scavenge}
                      onDispatch={(a) => dispatch(a)}
                      simple={simple}
                      onFlip={(cards) => dispatch({ type: 'scavengeFlip', cards })}
                      onCancel={() => dispatch({ type: 'scavengeCancel' })}
                      onReroll={(card) => dispatch({ type: 'scavengeReroll', card })}
                      onTake={takeCard}
                    />
                  )}

                  {/* At a station, its Workbench crafts instead. A Present's deal shows here too. */}
                  {crafter && !state.challenge && !state.station && (
                    <ComputerBox z="var(--layer-windows)">
                      <CraftWindow
                        key={crafter}
                        state={state}
                        hikerId={crafter}
                        tab={craftOpen?.tab ?? 'craft'}
                        simple={simple}
                        onTab={(tab) => setCraftOpen({ hikerId: crafter, tab })}
                        onDispatch={dispatch}
                        onClose={() => setCraftOpen(null)}
                      />
                    </ComputerBox>
                  )}

                  {shopTile && !state.challenge && !state.scavenge && !result && !state.station && (
                    <ComputerBox z="var(--layer-windows)">
                      <TrailShopWindow
                        state={state}
                        tileId={shopTile}
                        onDispatch={dispatch}
                        onClose={() => setShopTile(null)}
                      />
                    </ComputerBox>
                  )}

                  {infoboardOpen &&
                    !state.challenge &&
                    !state.scavenge &&
                    !result &&
                    !state.station && (
                      <ComputerBox z="var(--layer-windows)">
                        <InfoboardWindow
                          state={state}
                          dispatch={(action) => dispatch(action)}
                          onClose={() => setInfoboardOpen(false)}
                          onShow={showFound}
                        />
                      </ComputerBox>
                    )}

                  {tracker && perfectOpen && (
                    <ComputerBox z="var(--layer-windows)">
                      <PerfectionTrackerWindow
                        state={state}
                        onClose={() => setPerfectOpen(false)}
                      />
                    </ComputerBox>
                  )}
                  {state.challenge && minigame && !autoPass && windowShows && online && (
                    <OnlineMinigame
                      key={frame.id}
                      room={mgRoom}
                      onPlaying={setMinigamePlaying}
                      challenge={minigame.challenge}
                      hikers={minigame.hikers}
                      settings={minigame.challenge.settings ?? {}}
                      practices={{ id: practiceId, limit: practicesOf(state) }}
                      peers={practicePeers}
                      {...(minigameMods ? { mods: minigameMods } : {})}
                      away={awaySeats}
                      host={isHost}
                      {...(state.challenge.replaced
                        ? {
                            straight: {
                              abundance: state.abundance,
                              secs: Number(minigame.challenge.settings?.length),
                            },
                          }
                        : {})}
                      {...(crashed ? { lightDemo: demoAfterCrash(crashed) } : {})}
                      onFinish={(result, spent, skipped) =>
                        dispatch(finishAction(state, result, spent, skipped))
                      }
                      changesFor={(result, spent, skipped) =>
                        changesOf(state, finishAction(state, result, spent, skipped))
                      }
                    />
                  )}
                  {state.challenge && minigame && !autoPass && windowShows && !online && (
                    <MinigameFlow
                      key={`${state.challenge.tileId}:${state.challenge.cardId}`}
                      onPlaying={setMinigamePlaying}
                      challenge={minigame.challenge}
                      hikers={minigame.hikers}
                      settings={minigame.challenge.settings ?? {}}
                      practices={{ id: practiceId, limit: practicesOf(state) }}
                      {...(minigameMods ? { mods: minigameMods } : {})}
                      {...(minigame.coop
                        ? {
                            coop: minigame.coop,
                            onPass: (player: 0 | 1) => dispatch({ type: 'passDevice', player }),
                          }
                        : {})}
                      // The Woods Monster: straight in, with the Abundance as his clock (84, section 3).
                      {...(state.challenge.replaced
                        ? {
                            straight: {
                              abundance: state.abundance,
                              secs: Number(minigame.challenge.settings?.length),
                            },
                          }
                        : {})}
                      // After a crash its demo waits for PLAY; twice in a row, there's none (68, section 5).
                      {...(crashed ? { lightDemo: demoAfterCrash(crashed) } : {})}
                      onFinish={(result, spent, skipped) =>
                        dispatch(finishAction(state, result, spent, skipped))
                      }
                      changesFor={(result, spent, skipped) =>
                        changesOf(state, finishAction(state, result, spent, skipped))
                      }
                    />
                  )}
                  {/* The one-button opportunities and Hot Springs (47, section 7.1). */}
                  {state.challenge && !minigame && windowShows && oneButton && (
                    <ComputerBox z="var(--layer-windows)">
                      <OpportunityWindow
                        state={state}
                        view={{ kind: 'open' }}
                        onAct={(a, then) => dispatch(a, { then })}
                        onDone={() => dispatch({ type: 'closeOpportunity' })}
                      />
                    </ComputerBox>
                  )}
                  {springsTile && !state.challenge && (
                    <ComputerBox z="var(--layer-windows)">
                      <OpportunityWindow
                        state={state}
                        view={{ kind: 'springs', tileId: springsTile }}
                        onAct={(a, then) => dispatch(a, { then })}
                        onDone={() => setSpringsTile(null)}
                      />
                    </ComputerBox>
                  )}
                  {state.challenge &&
                    !minigame &&
                    windowShows &&
                    !oneButton &&
                    !state.challenge.gifts && (
                      <ComputerBox z="var(--layer-windows)">
                        <ChallengeWindow
                          state={state}
                          simple={simple}
                          onResolve={resolveChallenge}
                          onAccept={() => dispatch({ type: 'acceptTrial' })}
                          onPress={(action) => dispatch(action)}
                        />
                      </ComputerBox>
                    )}
                  {entrance && (
                    <ComputerBox z="calc(var(--layer-windows) + 20)">
                      <WoodsMonsterEntrance
                        key={entrance.key}
                        card={entrance.card}
                        version={entrance.version}
                        {...(entrance.gifts ? { gifts: entrance.gifts } : {})}
                        {...(entrance.hikerId ? { hikerId: entrance.hikerId } : {})}
                        biome={state.section.biome}
                        landDelaySec={BALANCE.audio.walkSec}
                        resumed={entrance.key === resumedKey || !!crashed}
                        pickedUp={!!crashed}
                        onCovers={setMonsterCovers}
                        onOpen={() => setRevealOpened(entrance.key)}
                        onPick={(pick) => {
                          // Held first: the store's change shows at once, before a plain state's would.
                          flushSync(() => setGiftLeaving(entrance));
                          if (!dispatch({ type: 'takeMonsterGift', pick })) setGiftLeaving(null);
                        }}
                        onDone={() => {
                          setRevealGone(entrance.key);
                          setGiftLeaving(null);
                        }}
                        {...(online && entrance.gifts
                          ? {
                              votes: {
                                taps: entrance.gifts.map((_, i) => tapColors(state, i)),
                                taken: giftLeaving ? giftTook : null,
                                onTap: (pick: number) => {
                                  if (dispatch({ type: 'takeMonsterGift', pick })) sfx('ui.click');
                                },
                              },
                            }
                          : {})}
                      />
                    </ComputerBox>
                  )}
                  {burst && (
                    <NatureBurst
                      key={burst.id}
                      took={burst}
                      biome={state.section.biome}
                      onDone={() => setBurst(null)}
                    />
                  )}
                  {revealShows && !entrance && openChallenge && revealKey && (
                    <ComputerBox z="calc(var(--layer-windows) + 20)">
                      <CardReveal
                        key={revealKey}
                        cards={revealCards}
                        faceUp={!!openChallenge.faceUp}
                        {...((openChallenge.leaderId ?? openChallenge.hikerIds[0])
                          ? { hikerId: openChallenge.leaderId ?? openChallenge.hikerIds[0] }
                          : {})}
                        landDelaySec={BALANCE.audio.walkSec}
                        resumed={revealKey === resumedKey || !!crashed}
                        pickedUp={!!crashed}
                        onPick={(cardId) => {
                          if (dispatch({ type: 'chooseChallenge', cardId }))
                            setSplitMine(revealKey);
                        }}
                        onOpen={() => setRevealOpened(revealKey)}
                        onDone={() => setRevealGone(revealKey)}
                      />
                    </ComputerBox>
                  )}
                  {passed && !revealShows && (
                    <ComputerBox z="calc(var(--layer-windows) + 20)">
                      <CardReveal
                        key={`passed-${passed.id}`}
                        cards={[passed.card]}
                        faceUp={passed.faceUp}
                        {...(passed.hikerId ? { hikerId: passed.hikerId } : {})}
                        landDelaySec={BALANCE.audio.walkSec}
                        onOpen={() => {}}
                        onDone={() => setPassed(null)}
                      />
                    </ComputerBox>
                  )}
                  {/* On the phone layout they're with the extra chips under the top row (70, section 3). */}
                  {!phoneLayout && (
                    <div className={screen.panels} data-hidden={mainWindow || undefined}>
                      <TrialChips
                        state={state}
                        style={
                          simple
                            ? { left: 768, top: 112, translate: '-50% 0' }
                            : { left: 470, top: 84 }
                        }
                        onOpen={setTrialOpen}
                      />
                    </div>
                  )}
                  {trialOpen && !state.challenge && (
                    <ComputerBox z="var(--layer-windows)">
                      <TrialDetails
                        state={state}
                        uid={trialOpen}
                        onClose={() => setTrialOpen(null)}
                      />
                    </ComputerBox>
                  )}
                  {result && (
                    <ComputerBox z="calc(var(--layer-windows) + 10)">
                      <ChallengeResult
                        state={state}
                        result={result}
                        onClose={() => setResult(null)}
                      />
                    </ComputerBox>
                  )}
                  {revealedOpen && !state.challenge && (
                    <ComputerBox z="calc(var(--layer-windows) + 5)">
                      <RevealedCard
                        state={state}
                        tileId={revealedOpen}
                        onClose={() => setRevealedOpen(null)}
                      />
                    </ComputerBox>
                  )}
                  {nightShown && (
                    <NightEventWindow
                      key={nightShown.id}
                      state={state}
                      event={nightShown}
                      onClose={() => {
                        if (online) reads.read(`night:${nightShown.id}`);
                        setNightShown(null);
                      }}
                    />
                  )}
                  {/* The weather waits for the map (after a loading screen) and for a recap that's up first. */}
                  {weatherShown && weatherCanShow({ pending: true, bigOk, camp: !!camp }) && (
                    <ComputerBox z="calc(var(--layer-windows) + 10)">
                      <WeatherScreen
                        weather={weatherShown.weather}
                        days={weatherShown.days}
                        onReady={() => setWeatherShown(null)}
                      />
                    </ComputerBox>
                  )}
                  {/* The storm's first-time notice (once a hike), after the weather (54, section 6.4). */}
                  {stormNoticeUp && (
                    <ComputerBox z="calc(var(--layer-windows) + 10)">
                      <StormNotice
                        fast={stormRowsADay(state) > 1}
                        // Shown again as it speeds up in the last third (56, section 13.1).
                        speedUp={stormFast(state) && state.day > 1}
                        onClose={() =>
                          online ? reads.read(stormRead) : dispatch({ type: 'stormNotice' })
                        }
                      />
                    </ComputerBox>
                  )}
                  {smogNoticeUp && (
                    <ComputerBox z="calc(var(--layer-windows) + 10)">
                      <SmogNotice
                        onClose={() =>
                          online ? reads.read(smogRead) : dispatch({ type: 'smogNotice' })
                        }
                      />
                    </ComputerBox>
                  )}
                  {/* Black Diamond's summit (56, section 15.1): keep going, or end the hike. */}
                  {state.summitChoice && bigOk && !state.traitPick && (
                    <ComputerBox z="calc(var(--layer-windows) + 10)">
                      <TrailGoesOn
                        onKeepGoing={() => dispatch({ type: 'keepGoing' })}
                        onEndHike={() => dispatch({ type: 'endHike' })}
                      />
                    </ComputerBox>
                  )}
                  {/* A level-up (or an Old Photo) waits for the night and the weather to be read. */}
                  {state.traitPick && !nightShown && !weatherShown && !stormNoticeUp && bigOk && (
                    <ComputerBox z="var(--layer-overlays)">
                      <LevelUpScreen
                        // A new pick (the next level-up, or the next hiker's) starts fresh.
                        key={`${state.traitPick.hikerId}-${state.traitPick.source}-${state.traitPick.level ?? state.traitPick.slot}`}
                        state={state}
                        onAction={dispatch}
                      />
                    </ComputerBox>
                  )}
                  {/* A challenge space's reward crates, once its result (if any) is read and any level-up picked (49, section 6). */}
                  {state.crates && !result && !passed && !state.traitPick && bigOk && (
                    <ComputerBox z="var(--layer-overlays)">
                      <CrateScreen
                        key={`crates-${state.crates.id}`}
                        state={state}
                        onAction={(a) => dispatch(a)}
                      />
                    </ComputerBox>
                  )}
                  {/* The Geocache's capsules (76, section 3.3): its own phone layout on the phone stage. */}
                  {state.geoCache && !state.traitPick && bigOk && (
                    <GeoCacheScreen
                      key={`geo-${state.geoCache.id}`}
                      state={state}
                      phone={phoneLayout}
                      onAction={(a) => dispatch(a)}
                    />
                  )}
                  {/* Never over the station (36-phase-12b.md, section 13). */}
                  {trailsOpen && !nightShown && !weatherShown && bigOk && (
                    <ComputerBox
                      z={
                        trailsOpen.full
                          ? 'calc(var(--layer-overlays) + 4)'
                          : 'calc(var(--layer-windows) + 5)'
                      }
                    >
                      <SkillTrails
                        state={state}
                        hikerId={trailsOpen.hikerId}
                        full={trailsOpen.full}
                        note={trailsOpen.note}
                        onPickHiker={(id) => setTrailsOpen({ ...trailsOpen, hikerId: id })}
                        onAction={dispatch}
                        onClose={() => setTrailsOpen(null)}
                      />
                    </ComputerBox>
                  )}
                  {camp?.step === 'recap' && bigOk && (
                    <ComputerBox z="var(--layer-overlays)">
                      <NightCamp
                        state={state}
                        night={camp.ending}
                        online={online}
                        // Online the night's is marked as it closes for everyone.
                        onSeen={() => {
                          if (!online || !camp.ending) dispatch({ type: 'campRecap' });
                        }}
                        onSpend={() => setCamp({ ...camp, step: 'picker' })}
                        onDone={closeCamp}
                        onAction={dispatch}
                      />
                    </ComputerBox>
                  )}
                  {camp?.step === 'picker' && bigOk && (
                    <ComputerBox z="calc(var(--layer-overlays) + 2)">
                      <HikerPicker
                        state={state}
                        {...(online ? { only: mineIds } : {})}
                        onPick={(id) => setCamp({ ...camp, step: 'trails', hikerId: id })}
                        onClose={closeCamp}
                      />
                    </ComputerBox>
                  )}
                  {camp?.step === 'trails' && camp.hikerId && bigOk && (
                    <ComputerBox
                      z={
                        camp.ending
                          ? 'calc(var(--layer-overlays) + 4)'
                          : 'calc(var(--layer-windows) + 5)'
                      }
                    >
                      <SkillTrails
                        state={state}
                        hikerId={camp.hikerId}
                        full={camp.ending}
                        onPickHiker={(id) => setCamp({ ...camp, hikerId: id })}
                        onAction={dispatch}
                        onBack={() => setCamp({ ...camp, step: 'picker' })}
                        onClose={() => setCamp({ ...camp, step: 'picker' })}
                      />
                    </ComputerBox>
                  )}
                  {/* Pass and play (72, section 4): the handoff. */}
                  {handoffTo !== null && state.coop && (
                    <HandoffScreen
                      name={playerAt(state.coop, handoffTo).name}
                      colorId={playerAt(state.coop, handoffTo).colorId}
                      phone={phoneLayout}
                      onContinue={() => dispatch({ type: 'passDevice', player: handoffTo })}
                    />
                  )}
                  {/* Opening a Present (and Choosy's pick), or smashing one. */}
                  {!state.station && <PresentFx state={state} />}
                  {wonderOpen && !state.challenge && !state.scavenge && !result && (
                    <ComputerBox z="calc(var(--layer-windows) + 2)">
                      <WonderWindow
                        state={state}
                        tileId={wonderOpen}
                        onClose={() => setWonderOpen(null)}
                        onAccomplish={(action) => dispatch(action)}
                      />
                    </ComputerBox>
                  )}

                  {stationShown?.station && (
                    // A new station starts fresh: the greeting, the Shop tab (keyed by its checkpoint).
                    <ComputerBox z="var(--layer-windows)">
                      <StationScreen
                        key={stationShown.station.checkpoint}
                        state={stationShown}
                        simple={simple}
                        onDispatch={dispatch}
                      />
                    </ComputerBox>
                  )}

                  {view === 'over' && isHikeOver(state) && (
                    <ComputerBox z="var(--layer-overlays)">
                      <HikeEnd
                        state={state}
                        levelOpened={blackDiamondOpened}
                        onTitle={() => setLeaving(() => onQuit)}
                        onNewHike={endNext(
                          summitReached(state) ? onNewHike : (onTryAgain ?? onNewHike),
                        )}
                      />
                    </ComputerBox>
                  )}
                  {view === 'over' && isHikeOver(state) && (
                    <HikeEndStamps state={state} going={leaving} onSeeStamps={onSeeStamps} />
                  )}
                  {preview && (
                    <ComputerBox z="var(--layer-overlays)">
                      <PreviewEnd
                        key={`${preview.abandoned}-${preview.sample}`}
                        state={state}
                        preview={preview}
                        onClose={() => summitPreview.set(null)}
                      />
                    </ComputerBox>
                  )}
                  {loadingBiome && (
                    <ComputerBox z="calc(var(--layer-overlays) + 50)">
                      <LoadingScreen
                        biome={loadingBiome}
                        painted={trailPainted}
                        onDone={() => {
                          spotlight({
                            change: () => setLoadingBiome(null),
                            to: () => partyPoint.current(),
                          });
                        }}
                      />
                    </ComputerBox>
                  )}

                  {abilityTileId && abilityTile && selected && (
                    <ConfirmDialog
                      title={`Use ${abilityTile.ability.label}?`}
                      message={`On ${
                        abilityTile.choices?.find((c) => c.id === abilityTileId)?.label ??
                        (section.tiles[abilityTileId]
                          ? tileName(section.tiles[abilityTileId])
                          : 'that tile')
                      }. ${abilityTile.usesLeft - 1} use${abilityTile.usesLeft - 1 === 1 ? '' : 's'} left this section after this.${
                        pickOptions.length ? ' Pick what it becomes:' : ''
                      }`}
                      confirmLabel="Yes, use it"
                      cancelLabel="Not now"
                      options={pickOptions}
                      onOption={(option) => {
                        const id = abilityTileId;
                        setAbilityTileId(null);
                        setMode({ kind: 'idle' });
                        setNote(undefined);
                        onAbility(abilityTile.ability.id, `${id}|${option}`);
                      }}
                      onCancel={() => setAbilityTileId(null)}
                      onConfirm={() => {
                        const id = abilityTileId;
                        setAbilityTileId(null);
                        setMode({ kind: 'idle' });
                        setNote(undefined);
                        onAbility(abilityTile.ability.id, id);
                      }}
                    />
                  )}
                  {binoculars && (
                    <ComputerBox z="var(--layer-windows)">
                      <BinocularsWindow
                        state={state}
                        tileId={binoculars.tileId}
                        {...(binoculars.usesLeft !== undefined
                          ? { usesLeft: binoculars.usesLeft }
                          : {})}
                        onClose={() => setBinoculars(null)}
                      />
                    </ComputerBox>
                  )}
                  {injuring && (
                    <ConfirmDialog
                      title={`Submit ${injuring.name} to an injury?`}
                      head={
                        <div className={screen.injureDiamonds}>
                          <InjuryDiamonds
                            taken={injuring.injuries + 1}
                            limit={injuryLimit(state)}
                            size={16}
                            next
                          />
                        </div>
                      }
                      message={injureMessage(injuring, injuryLimit(state), injuryRaiseTo(state))}
                      confirmLabel="Take the injury"
                      cancelLabel="Not now"
                      focusCancel
                      onCancel={() => setConfirmInjure(null)}
                      onConfirm={() => {
                        setConfirmInjure(null);
                        dispatch({ type: 'submitToInjury', hikerId: injuring.id });
                      }}
                    />
                  )}
                  {confirmEndHike && state.endless && !isHikeOver(state) && (
                    <ConfirmDialog
                      title="End the hike here?"
                      message={`The try ends with ${blackDiamondScore(state).climbed} rows climbed. It can’t be undone.`}
                      confirmLabel="End the hike"
                      cancelLabel="Keep going"
                      focusCancel
                      onCancel={() => setConfirmEndHike(false)}
                      onConfirm={() => {
                        setConfirmEndHike(false);
                        dispatch({ type: 'endHike' });
                      }}
                    />
                  )}
                  {confirmCashOut && cashOut && (
                    <ConfirmDialog
                      title={cashOutTitle(gameStore.where()?.slot ?? null)}
                      message={cashOutLine(cashOut)}
                      confirmLabel={CASH_OUT}
                      cancelLabel={KEEP_HIKING}
                      focusCancel
                      onCancel={() => setConfirmCashOut(false)}
                      onConfirm={() => {
                        setConfirmCashOut(false);
                        dispatch({ type: 'cashOut' });
                      }}
                    />
                  )}
                  {abandoning && (
                    <ConfirmDialog
                      title={`Abandon the hike for ${abandoning.name}?`}
                      message={abandonMessage(state, abandoning)}
                      confirmLabel="Abandon"
                      cancelLabel={`Keep ${abandoning.name}`}
                      focusCancel
                      onCancel={() => setConfirmAbandon(null)}
                      onConfirm={() => {
                        setConfirmAbandon(null);
                        dispatch({ type: 'abandon', hikerId: abandoning.id });
                      }}
                    />
                  )}

                  {confirmTurn && (
                    <ConfirmDialog
                      {...(({ title, message, keep, end }) => ({
                        title,
                        message,
                        cancelLabel: keep,
                        confirmLabel: end,
                      }))(endTurnCheck(waiting.map((h) => h.name)))}
                      onCancel={() => setConfirmTurn(false)}
                      onConfirm={() => {
                        setConfirmTurn(false);
                        dispatch({ type: 'endTurn' });
                      }}
                    />
                  )}
                  {confirmEnd === roundKey(state) && (
                    <ConfirmDialog
                      title={`End the ${phaseWord}?`}
                      message={
                        waiting.length
                          ? `${
                              waiting.length === hikers.filter((h) => h.status === 'active').length
                                ? 'Nobody has'
                                : `${listNames(waiting.map((h) => h.name))} ${waiting.length === 1 ? 'hasn’t' : 'haven’t'}`
                            } acted yet.${overnight.length ? ' And traits will cost Morale tomorrow morning:' : ` End the ${phaseWord} anyway?`}`
                          : 'Traits will cost Morale tomorrow morning:'
                      }
                      lines={overnight.map(lossLine)}
                      {...(overnight.length
                        ? { extra: <DontAskAgain checked={dontAsk} onChange={setDontAsk} /> }
                        : {})}
                      confirmLabel={`End ${phaseWord}`}
                      onCancel={() => {
                        if (dontAsk) quietChecks(state.seed);
                        setConfirmEnd(null);
                      }}
                      onConfirm={() => {
                        if (dontAsk) quietChecks(state.seed);
                        setConfirmEnd(null);
                        endThePhase();
                      }}
                    />
                  )}
                  {askBring && (
                    <BringAskDialog
                      state={state}
                      moverId={askBring.moverId}
                      theirs={askBring.theirs}
                      where={askBring.where}
                      onYes={() => {
                        const mover = hikers.find((h) => h.id === askBring.moverId);
                        setAskBring(null);
                        if (mover)
                          dispatch(
                            popupAction(mover, askBring.tileId, askBring.bring, askBring.ride),
                          );
                      }}
                      onNo={() => {
                        const mover = hikers.find((h) => h.id === askBring.moverId);
                        setAskBring(null);
                        const without =
                          mover &&
                          bringWithout(
                            mover,
                            askBring.tileId,
                            askBring.bring,
                            askBring.theirs,
                            askBring.ride,
                          );
                        if (without) dispatch(without);
                        else reset();
                      }}
                      onDontMove={() => {
                        setAskBring(null);
                        reset();
                      }}
                    />
                  )}
                  {/* A trade with another player (97-co-op-changes.md, section 5). */}
                  {trades.view && (
                    <TradeWindow
                      key={`${trades.view.draft.id}-${trades.view.reading}-${trades.view.draft.me}`}
                      state={state}
                      view={trades.view}
                      trades={trades}
                      passPlay={!online}
                    />
                  )}
                  {!online && state.coop && <TradeBits trades={trades} phone={phoneLayout} own />}
                  {traitCheck && (
                    <ConfirmDialog
                      title={checkTitle(traitCheck.action, nameOf)}
                      message="Traits will cost Morale:"
                      lines={traitCheck.losses.map(lossLine)}
                      extra={<DontAskAgain checked={dontAsk} onChange={setDontAsk} />}
                      confirmLabel={
                        traitCheck.action.type === 'move' || traitCheck.action.type === 'moveAll'
                          ? 'Move anyway'
                          : 'Go ahead'
                      }
                      cancelLabel="Cancel"
                      focusCancel
                      onCancel={() => {
                        if (dontAsk) quietChecks(state.seed);
                        setTraitCheck(null);
                      }}
                      onConfirm={() => {
                        if (dontAsk) quietChecks(state.seed);
                        const { action } = traitCheck;
                        setTraitCheck(null);
                        dispatch(action, { checked: true });
                      }}
                    />
                  )}
                  {ask && <DropAsk {...ask} onCancel={() => setAsk(null)} />}
                  {/* After a sudden ending, the music waits (75, section 6). */}
                  {suddenMusic.toast && (
                    <SuddenMusicToast
                      onPlay={suddenMusic.playMusic}
                      style={toastAt}
                      phone={phoneLayout}
                    />
                  )}
                  {online && (
                    <OnlineLayer
                      state={state}
                      send={(a) => dispatch(a)}
                      onNote={setNote}
                      away={awaySeats}
                      // Nothing asks over a game this player is in the middle of.
                      quiet={moving || !!loadingBiome || (minigameUp && myGo(mgRoom.me, frame))}
                      game={gameUp}
                      frameStrip={
                        // Not over this player's own practice (94, section 2.5).
                        gameUp && !(minigamePlaying && !frame.turns)
                          ? frameChips(mgRoom, frame, practicing, onWatch)
                          : null
                      }
                      leaving={leaveAsked}
                      onLeaving={setLeaveAsked}
                      onQuit={onQuit}
                      phone={phoneLayout}
                      trade={<TradeBits trades={trades} phone={phoneLayout} />}
                    />
                  )}
                  {/* A hiker hurt: the red flash and a strip each (59, section 1). */}
                  <InjuryFlash state={state} group={injuryFlash.group} onEnd={injuryFlash.end} />
                </ItemDropsContext.Provider>
              </TradeWaysContext.Provider>
            </DragLayer>
          </PreviewLayer>
        </TraitViewContext.Provider>
      </Stage>
    </OnlineHikeContext.Provider>
  );
}

/** The newest weather change not yet seen (not one from before a reload). */
function useWeatherChange(state: GameState) {
  const [shown, setShown] = useState<{ weather: WeatherId; days: number } | null>(null);
  const [seen, setSeen] = useState(() => state.nextEventId);
  if (state.nextEventId !== seen) {
    setSeen(state.nextEventId);
    const change = state.log.findLast((e) => e.id >= seen && e.kind === 'weatherChanged');
    if (change?.kind === 'weatherChanged') setShown({ weather: change.to, days: change.days });
  }
  return [shown, setShown] as const;
}

/** The newest night event that hit someone, not yet seen (not one from before a reload). */
function useNightEvent(state: GameState) {
  const [shown, setShown] = useState<NightEventShown | null>(null);
  const [seen, setSeen] = useState(() => state.nextEventId);
  if (state.nextEventId !== seen) {
    setSeen(state.nextEventId);
    const night = state.log.findLast((e) => e.id >= seen && e.kind === 'nightEvent');
    if (night?.kind === 'nightEvent' && night.hits.length) setShown(night);
  }
  return [shown, setShown] as const;
}

/**
 * Which Wonder's pop-up is open. It opens by itself when a Wonder is found
 * (landing there or an early reveal) and when a hiker arrives at one that
 * isn't accomplished yet; the debug panel can open it too. If a challenge is
 * open, it waits behind it.
 */
function useWonderOpener(state: GameState) {
  const [open, setOpen] = useState<TileId | null>(null);
  const [seen, setSeen] = useState(() => state.nextEventId);
  if (state.nextEventId !== seen) {
    setSeen(state.nextEventId);
    for (const e of state.log) {
      if (e.id < seen) continue;
      const to = e.kind === 'move' || e.kind === 'moved' ? e.to : undefined;
      const w = to ? state.section.tiles[to]?.wonder : undefined;
      if (e.kind === 'wonderRevealed') setOpen(e.tileId);
      else if (to && isRevealed(w) && !isAccomplished(w)) setOpen(to);
    }
  }
  useEffect(() => {
    const onOpen = () => {
      const tile = gameStore.getState() && wonderTile(gameStore.getState()!);
      if (tile && isRevealed(tile.wonder)) setOpen(tile.id);
    };
    window.addEventListener(OPEN_WONDER_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_WONDER_EVENT, onOpen);
  }, []);
  return [open, setOpen] as const;
}

/** How long a tile Predator Bait made easier stays blue after its pop-up closes. */
const EASIER_SHOWS_MS = 5000;

/**
 * Tiles Predator Bait just made easier: collected from the log as they happen,
 * and cleared a few seconds after the pop-up (and its results) close.
 */
function useEasierTiles(state: GameState, busy: boolean): TileId[] {
  // Each tile's net change from the presses so far: −1 easier, +1 harder.
  const [shift, setShift] = useState<Record<TileId, number>>({});
  const [seen, setSeen] = useState(() => state.nextEventId);
  const newest = state.nextEventId;
  if (newest !== seen) {
    const fresh = state.log.filter((e) => e.id >= seen && e.kind === 'pressed' && e.easier);
    setSeen(newest);
    if (fresh.length) {
      setShift((was) => {
        const next = { ...was };
        for (const e of fresh) {
          if (e.kind !== 'pressed') continue;
          if (e.easier) next[e.easier] = (next[e.easier] ?? 0) - 1;
          if (e.harder) next[e.harder] = (next[e.harder] ?? 0) + 1;
        }
        return next;
      });
    }
  }
  // Only tiles that ended up easier get the blue ring.
  const tiles = Object.entries(shift)
    .filter(([, n]) => n < 0)
    .map(([id]) => id);
  const any = Object.keys(shift).length > 0;
  useEffect(() => {
    if (busy || !any) return;
    const timer = setTimeout(() => setShift({}), EASIER_SHOWS_MS);
    return () => clearTimeout(timer);
  }, [busy, any]);
  return tiles;
}

/** The tile with the most active hikers (the first such, on a tie). */
function busiestTile(hikers: readonly Hiker[]): TileId | undefined {
  const counts = new Map<TileId, number>();
  for (const h of hikers) {
    if (h.status === 'active') counts.set(h.tileId, (counts.get(h.tileId) ?? 0) + 1);
  }
  let best: TileId | undefined;
  let most = 0;
  for (const [tile, n] of counts) {
    if (n > most) [best, most] = [tile, n];
  }
  return best;
}

/** The Trail Signs in use, the tiles each shows, and the event of the latest arrival (opens the banner). */
function signsInUse(state: GameState) {
  return signsShowing(state).map((s) => {
    let look = 0;
    for (const e of state.log) if (e.kind === 'signLook' && e.tileId === s.signId) look = e.id;
    return { ...s, look };
  });
}
