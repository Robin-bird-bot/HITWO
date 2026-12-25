/**
 * The hiker selection screen (Phase 10b, docs/mockups/HikerSelect.png): the
 * screen for a new run.
 *
 * - **Top:** CHOOSE YOUR HIKERS, BACK, RANDOM (fills the empty spots) and
 *   START HIKE · N HIKERS (1 to 4).
 * - **Four spots** in the party colors. Drag a card onto one; dropping on a
 *   filled spot swaps, spot to spot swaps, and dragging out of the spots
 *   removes. × removes too.
 * - **The list:** every hiker's card, filtered by family and sorted
 *   (sorting.ts), under a ribbon per group. A click flips a card; Enter or a
 *   double-click adds it to the first empty spot. Cards in the party dim with
 *   IN PARTY; variants kept out by no cloning dim too, with who's in the way.
 * - Phase 10.7: locked hikers are silhouettes that can't be picked. A
 *   designed hiker in a spot shows their 3 starting traits: pick one (it can
 *   change until START). BY STARTING TRAIT lists each hiker once per start.
 * - Phase 12d (41-phase-12d.md, sections 1 and 2): the cards are trading
 *   cards, 5 to a row in the list, and the spots use the same card, whose
 *   path rows pick the starting trait. PATHS (or P on a focused card) opens
 *   the hiker's Skill Trails, look only.
 * - Phase 12e (42-phase-12e.md, sections 18 and 19): the bar's ORDER and
 *   GROUP BY drop-downs and ONE CARD PER PATH, the category strip (a click
 *   hides or shows a group; the magnifier jumps to it), and a click on a card
 *   lifts it to the middle, where a click on its left or right side turns it
 *   over and a click anywhere else (or Esc) puts it back.
 * - Phase 12g (44-phase-12g.md, sections 1 and 3): the lifted card turns by
 *   its sides (an arrow shows on the side the pointer is on) and a click in
 *   its middle does nothing; on every card, hovering a trait tab reads its
 *   Tier I step and clicking it picks that path, and only the rest of the
 *   card lifts it.
 * - Phase 12g (section 4): grouped, each category is one row that scrolls
 *   sideways with arrows at its ends; the strip's chips are circles (a click
 *   goes to the row, × hides it, + brings it back); SHOW LOCKED leaves locked
 *   hikers out; and past the strip a sidebar rings the row in view.
 * - Character Keys (49-tutorial-gallery-and-rewards.md, section 3): six
 *   hikers are open from the start; the other hikers with Skill Trails are
 *   Locked (a silhouette with a padlock) until a key opens them on this pass,
 *   and hikers without Skill Trails are WIP (a WIP stamp; never pickable).
 *   KEYS ∞ beside RANDOM turns on key mode; clicking a Locked hiker (in key
 *   mode or not) asks UNLOCK / CANCEL. Dev mode opens every Locked hiker.
 * - Player colors (56-custom-black-diamond-and-shop.md, section 19.3): each
 *   spot's color tag has a ▾ that opens a picker under it: the colors the
 *   pass owns as round swatches (the animated ones moving; the spot's own
 *   ringed), then `MORE IN THE SHOP ▸`. Picking a color another spot has
 *   swaps the two. Enter on a tag opens it; arrows move; Enter picks; Esc
 *   closes. The spot's ring, tag and the list's IN PARTY show the color, and
 *   the run's hikers take it (`colorId`).
 * - ADD TO PARTY (69-hiker-select-tap-and-drag.md, section 2): the lifted
 *   card has a big button between ◂ TURN and TURN ▸ that adds the hiker to
 *   the first open spot (the card then lands there) or takes them out.
 * - A lighter drag (69, section 3): the ghost follows the pointer by its own
 *   writes, not re-renders; the list cards don't re-render as it hovers; the
 *   near-card watcher waits; and the spots' boxes are read once per drag.
 *
 * The Minigame Gallery has its own Who's Playing? (`gallery/GalleryHikerPick`,
 * 52-gallery-dodge-biome-games-and-muffin.md, section 1.1).
 */
import { sfx } from '../../audio/engine';
import {
  memo,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type FocusEvent,
  type MouseEvent,
  type ReactNode,
} from 'react';
import { BALANCE } from '../../config/balance';
import { DEFAULT_PLAYER_COLORS, playerColor, type PlayerColorId } from '../../content/playerColors';
import { swapColor } from '../../store/playerColors';
import { PlayerEdge } from '../cosmetics/playerColorLook';
import { keyCost, lockOf, type HikerLock } from '../../content/hikerLocks';
import type { KeyKind } from '../../content/packs';
import { ROSTER, ROSTER_BY_ID } from '../../content/roster';
import { deviceLine, useIsPhone, useLighter } from '../app/device';
import { liftWaitMs, nextTap, type Tap } from '../touch/touch';
import { useReducedMotion } from '../app/useReducedMotion';
import { useShowDifficulty } from '../debug/debugFlags';
import type { HikerSetup } from '../../engine/newGame';
import { useDrag, useDragState, useDrop, type DragState, type DropProps } from '../drag/drag';
import { DragLayer } from '../drag/DragLayer';
import { cardFor, sizedArt } from '../hikers/cardData';
import { decodeFirst, useDecoded } from '../app/decodeFirst';
import { CARD_H, CARD_W, HikerCard } from '../hikers/HikerCard';
import { PathsContext } from '../hikers/pathsContext';
import { Icon } from '../icons/Icon';
import { Glyph } from '../trails/classGlyphs';
import { Key } from '../parchment/Key';
import { ParchConfirm } from '../parchment/ParchWindow';
import { PreviewLayer } from '../preview/PreviewLayer';
import { eagerCard, holdNearCards, scheduleNearCheck, useNearCard } from './nearCards';
import {
  addFromLift,
  emptySpotWords,
  inWayWords,
  liftButtonFor,
  type LiftButton,
} from './liftButton';
import { PartyButton } from './PartyButton';
import { SelectGhost } from './SelectGhost';
import { PathsWindow } from './PathsWindow';
import { EMPTY_BUILDS, noneFit, pickTeam, type Lineup, type TeamBuilds } from './teamBuilder';
import { TeamBuilderWindow } from './TeamBuilderWindow';
import { useCoverBackground } from './background/cover';
import styles from './HikerSelect.module.css';
import {
  CANCEL,
  GO_TO_SHOP,
  keysLabel,
  needKeys,
  UNLOCK,
  unlockFor,
  unlockFree,
  USE_PRISM_KEY,
  UNLOCK_MS,
} from './keyWords';
import { turnSideAt, type TurnSide } from './liftSides';
import {
  add,
  blocker,
  canPlace,
  canStart,
  EMPTY_PARTY,
  fillRandom,
  members,
  needsStart,
  place,
  randomStarts,
  remove,
  spotOf,
  startingParty,
  startLabel,
  toggleStart,
  type Fits,
  type Party,
  type Starts,
} from './selection';
import {
  cardCount,
  groupHere,
  groupsFor,
  paintOf,
  groupWord,
  hiddenFor,
  listHikers,
  ORDERS,
  pickCount,
  toggleHidden,
  type Category,
  type HikerGroup,
  type ListEntry,
} from './sorting';
import { useSelectPrefs } from './selectPrefs';
import { boxOf, fromScreen, fromScreenBox } from '../app/fromScreen';
import { CategoryIcon, ColorTag, KeyIcon, Padlock, SpotColorTag } from './parts';
import {
  SpotColorsContext,
  SpotInfo,
  SpotLabelsContext,
  TakenSpotsContext,
} from './spotColorsContext';
import { WhoHasChips } from './WhoHasChips';
import { OwnerTag, PlayersBar, type SelectPlayer } from '../coop/PlayersBar';
import coopStyles from '../coop/coop.module.css';
import {
  eachHasHiker,
  handOver,
  notUnlockedWords,
  refusalOf,
  spotColorsOf,
  spotFitsOf,
  START_OWNERS,
  withPlayers,
  type HasHiker,
} from '../coop/coopSetup';
import type { PlayerIndex } from '../../engine/coop';
import {
  colorsOf,
  dimSpotsLine,
  hasThem,
  mergeStarts,
  mineOp,
  onlineButton,
  ownStarts,
  spotTakes,
  takenName,
  theirEmpty,
  theirName,
  type OnlineSelect,
} from '../online/onlineSelect';
import { ComputerBox } from '../stage/ComputerBox';
import { usePhoneStage, useStage, useStageSize } from '../stage/StageContext';
import { LIFT, listWidth, phoneCard, phoneColumns, sortWords, tileTap } from './phone/layout';
import { LiftPanel, type UnlockAskRow } from './phone/LiftPanel';
import { PartyTiles, TileGhost } from './phone/PartyTiles';
import { ListBar, PhoneTop } from './phone/PhoneTop';
import { SortDrawer } from './phone/SortDrawer';

/** A list card: 240 × 336, 5 to a row (41-phase-12d.md, section 1). */
const LIST_SCALE = 240 / 300;
/** A party spot's card: 250 × 350, a little bigger. */
const SPOT_SCALE = 350 / 420;

const nameOf = (id: string) => ROSTER_BY_ID.get(id)?.name ?? id;

/** The spots as they were, so coming back from packing keeps the party. */
export interface Selection {
  party: Party;
  starts: Starts;
  /** Pass and play (72, section 2): who plays each spot, and each player's color. */
  owners?: PlayerIndex[];
  coopColors?: [PlayerColorId, PlayerColorId];
}

/**
 * Pass and play's Hiker Select (72, section 2): the two players, each with
 * their name, first color and their own pass's colors.
 */
export interface CoopSelect {
  players: readonly [SelectPlayer, SelectPlayer];
}

/** A pass and play player (`PlayerIndex` reaches 3 for online; pass and play has two). */
const coopPlayer = (coop: CoopSelect | undefined, p: PlayerIndex): SelectPlayer | undefined =>
  (coop?.players as readonly SelectPlayer[] | undefined)?.[p];

/**
 * What Hiker Select needs from the pass: its unlocks, dev mode, its keys and
 * a way to unlock (49, section 3; 55-medium-fixes-caps-and-the-shop.md,
 * section 12).
 */
export interface Keys {
  /** The Locked hikers this pass has opened. */
  unlocked: readonly string[];
  /** Dev mode (`?debug`): every Locked hiker is open. */
  dev: boolean;
  /** The pass's golden and prismatic keys; null when keys are free (the tutorial). */
  wallet: Readonly<Record<KeyKind, number>> | null;
  /** Keys opened this hiker: golden keys or a prismatic one (null: free). */
  onUnlock(id: string, key: KeyKind | null): void;
  /** GO TO THE SHOP, when the pass hasn't enough keys: the party so far comes back after. */
  onShop?(selection: Selection): void;
}

const NO_KEYS: Keys = { unlocked: [], dev: false, wallet: null, onUnlock: () => undefined };

/** The Team Builder's CUSTOM lineups, kept on the pass (49, section 4.2). */
export interface Team {
  builds: TeamBuilds;
  onSave(builds: TeamBuilds): void;
}

const NO_TEAM: Team = { builds: EMPTY_BUILDS, onSave: () => undefined };

/**
 * The spots' player colors, kept on the pass (56, section 19.3). Without
 * them (the tutorial) the four defaults, swapped here and never saved.
 */
export interface SpotColors {
  /** Each spot's color, Player 1 to 4. */
  spots: readonly PlayerColorId[];
  /** The colors the pass owns, in the shop's order. */
  owned: readonly PlayerColorId[];
  /** Puts a color on a spot; the spot that had it takes this one's. */
  onPick(spot: number, id: PlayerColorId): void;
  /** MORE IN THE SHOP ▸: the Trading Post's PLAYER COLORS; the party so far comes back after. */
  onShop?(selection: Selection): void;
}

export function HikerSelect({
  remembered,
  keys = NO_KEYS,
  team = NO_TEAM,
  colors,
  coop,
  online,
  onStart,
  onBack,
}: {
  remembered?: Selection | null;
  keys?: Keys;
  team?: Team;
  /** The pass's spot colors (56, section 19.3); left out: the defaults, not saved. */
  colors?: SpotColors;
  /** Pass and play (72, section 2): the players bar and spots that belong to players. */
  coop?: CoopSelect;
  /** Online co-op (87, section 3): the room's four spots, on every device at once. */
  online?: OnlineSelect | undefined;
  /** The run's hikers, in spot order, in their spot colors. */
  onStart(hikers: HikerSetup[], selection: Selection): void;
  onBack(): void;
}) {
  // Lighter effects: the dragged card is plain, with no drop-shadow filter (69, section 3).
  const lite = useLighter();
  // Leaving mid-drag: the near-card watcher goes back to work.
  useEffect(() => () => holdNearCards(false), []);
  return (
    <PreviewLayer>
      <DragLayer cacheSpots plainGhost={lite} onDragChange={holdDuringDrag}>
        <SelectScreen
          remembered={remembered ?? null}
          keys={keys}
          team={team}
          colors={colors}
          coop={coop}
          online={online}
          onStart={onStart}
          onBack={onBack}
        />
      </DragLayer>
    </PreviewLayer>
  );
}

/** The near-card watcher waits while a card is dragged, then checks once (69, section 3). */
const holdDuringDrag = (drag: DragState | null) => holdNearCards(!!drag);

/**
 * Unlocking a Locked hiker (55, section 12): "Unlock {name} for {n} golden
 * keys?" with UNLOCK, and USE A PRISMATIC KEY when the pass has one. Without
 * enough golden keys it says how many more, and offers GO TO THE SHOP. Free
 * keys (the tutorial) just ask.
 */
function UnlockAsk({
  hikerId,
  wallet,
  onUnlock,
  onShop,
  onCancel,
}: {
  hikerId: string;
  wallet: Readonly<Record<KeyKind, number>> | null;
  onUnlock(key: KeyKind | null): void;
  onShop?(): void;
  onCancel(): void;
}) {
  const name = nameOf(hikerId);
  if (!wallet) {
    return (
      <ParchConfirm
        title={unlockFree(name)}
        confirmLabel={UNLOCK}
        cancelLabel={CANCEL}
        confirmColor="#2E7D6B"
        onConfirm={() => onUnlock(null)}
        onCancel={onCancel}
      />
    );
  }
  const n = keyCost(hikerId);
  const short = Math.max(0, n - wallet.gold);
  const prism =
    wallet.prism > 0 ? { label: USE_PRISM_KEY, onPick: () => onUnlock('prism') } : undefined;
  return (
    <ParchConfirm
      title={unlockFor(name, n)}
      {...(short > 0 ? { message: needKeys(short) } : {})}
      confirmLabel={short > 0 ? GO_TO_SHOP : UNLOCK}
      cancelLabel={CANCEL}
      confirmColor={short > 0 ? '#B8860B' : '#2E7D6B'}
      {...(prism ? { more: prism } : {})}
      onConfirm={() => (short > 0 ? (onShop ?? onCancel)() : onUnlock('gold'))}
      onCancel={onCancel}
    />
  );
}

const LOCKED_TIP = 'Locked. Use a key to unlock this hiker.';
const WIP_TIP = 'Work in progress: this hiker’s Skill Trails aren’t in the game yet.';

function SelectScreen({
  remembered,
  keys,
  team,
  colors,
  coop,
  online,
  onStart,
  onBack,
}: {
  remembered: Selection | null;
  keys: Keys;
  team: Team;
  colors: SpotColors | undefined;
  coop: CoopSelect | undefined;
  online: OnlineSelect | undefined;
  onStart(hikers: HikerSetup[], selection: Selection): void;
  onBack(): void;
}) {
  const { unlocked, dev, wallet, onUnlock, onShop } = keys;
  const phone = useIsPhone();
  // The phone stage (71-phone-select-and-audit.md, section 10): the same screen, state and
  // rules, on its own layout.
  const phoneLayout = usePhoneStage();
  const stage = useStageSize();
  const fit = useStage();
  const [sortOpen, setSortOpen] = useState(false);
  const lock = useCallback((id: string) => lockOf(id, unlocked, dev), [unlocked, dev]);
  const isOpen = useCallback((id: string) => lock(id) === 'open', [lock]);
  // Pass and play (72, section 2): each spot's player, and each player's one color.
  const [ownOwners, setOwners] = useState<PlayerIndex[]>(() => [
    ...(remembered?.owners ?? START_OWNERS),
  ]);
  // Online, a spot the settings board left empty has no player.
  const owners = online ? (online.shared.owners as (PlayerIndex | null)[]) : ownOwners;
  // Pass and play (74, section 1.3): each player has their own pass's hikers (and the
  // starters), and a hiker goes only in a spot whose player has them.
  const has = useCallback<HasHiker>(
    (p, id) => !coop || lockOf(id, coopPlayer(coop, p)?.unlocked ?? [], dev) === 'open',
    [coop, dev],
  );
  // Online (87, section 3): only this player's own spots, and nobody another player has.
  const shared = online?.shared;
  const seat = online?.seat ?? 0;
  const fits = useMemo<Fits | undefined>(
    () =>
      shared
        ? (id, spot) => spotTakes(shared, seat, id, spot)
        : coop
          ? spotFitsOf(ownOwners, has)
          : undefined,
    [shared, seat, coop, ownOwners, has],
  );
  // A remembered party (TRY AGAIN) keeps only hikers this pass (in pass and play, the
  // spot's player) can pick.
  const [ownParty, setOwnParty] = useState<Party>(
    () =>
      remembered?.party.map((id, i) => (id && isOpen(id) && (!fits || fits(id, i)) ? id : null)) ??
      EMPTY_PARTY,
  );
  const [ownPicks, setStarts] = useState<Starts>(
    () =>
      remembered?.starts ??
      // Back in the room (from How Hard? or packing): the paths it has.
      (shared ? ownStarts(shared.party, shared, seat, shared.starts) : {}),
  );
  /**
   * Online, the party is the room's: a change is sent, and shows at once
   * (session.ts, `shownSelect`). The paths are picked here, on any hiker, and
   * sent with this player's own.
   */
  const party = shared ? shared.party : ownParty;
  const starts = useMemo<Starts>(
    () => (shared ? mergeStarts(shared, seat, ownPicks) : ownPicks),
    [shared, seat, ownPicks],
  );
  const room = useRef({ online, picks: ownPicks });
  useEffect(() => {
    room.current = { online, picks: ownPicks };
  });
  const setParty = useCallback((change: Party | ((p: Party) => Party)) => {
    const { online: o, picks } = room.current;
    if (!o) {
      setOwnParty(change);
      return;
    }
    const now = o.now();
    if (!now) return;
    const next = typeof change === 'function' ? change(now.party) : change;
    const op = mineOp(now, o.seat, next, picks);
    if (op) o.send(op);
  }, []);
  // A path picked for one of this player's hikers: sent once (one the host won't have isn't sent again).
  const wantStarts = shared ? JSON.stringify(ownStarts(shared.party, shared, seat, ownPicks)) : '';
  const haveStarts = shared
    ? JSON.stringify(ownStarts(shared.party, shared, seat, shared.starts))
    : '';
  const sentStarts = useRef('');
  useEffect(() => {
    const { online: o, picks } = room.current;
    if (!o || wantStarts === haveStarts || wantStarts === sentStarts.current) return;
    sentStarts.current = wantStarts;
    const now = o.now();
    const op = now && mineOp(now, o.seat, now.party, picks);
    if (op) o.send(op);
  }, [wantStarts, haveStarts]);
  // The spots' player colors (19.3): the pass's, or the defaults swapped here (the tutorial).
  const [ownColors, setOwnColors] = useState<readonly PlayerColorId[]>(DEFAULT_PLAYER_COLORS);
  const [coopColors, setCoopColors] = useState<[PlayerColorId, PlayerColorId]>(
    () =>
      remembered?.coopColors ?? [
        coop?.players[0].colorId ?? 'orange',
        coop?.players[1].colorId ?? 'blue',
      ],
  );
  const roomPlayers = online?.players;
  const coopPlayers = useMemo<readonly SelectPlayer[] | null>(
    () =>
      roomPlayers ??
      (coop
        ? [
            { ...coop.players[0], colorId: coopColors[0] },
            { ...coop.players[1], colorId: coopColors[1] },
          ]
        : null),
    [roomPlayers, coop, coopColors],
  );
  const spotColors = shared
    ? spotColorsOf(owners, colorsOf(shared))
    : coop
      ? spotColorsOf(owners, coopColors)
      : (colors?.spots ?? ownColors);
  const ownedColors = colors?.owned ?? DEFAULT_PLAYER_COLORS;
  const pickColor = (spot: number, id: PlayerColorId) => {
    if (colors) colors.onPick(spot, id);
    else setOwnColors((c) => swapColor(c, spot, id));
  };
  const colorShop = colors?.onShop;
  /** A card from BY STARTING TRAIT brings its start along. */
  const withStart = useCallback((hikerId: string, start?: string) => {
    if (start) setStarts((s) => ({ ...s, [hikerId]: start }));
  }, []);
  // On the trail pass (71-phone-select-and-audit.md, section 8).
  const sorting = useSelectPrefs();
  const { order, group: savedGroup, perPath, showLocked, hiddenJson } = sorting.choices;
  // GROUP BY PLAYER is pass and play's (74, section 1.3): elsewhere a saved PLAYER reads as NONE.
  const grouping = groupHere(savedGroup, !!coop);
  const hidden = useMemo(() => hiddenFor(hiddenJson, grouping), [hiddenJson, grouping]);
  const groupPlayers = useMemo(
    () =>
      coopPlayers && !online
        ? coopPlayers.map((who, p) => ({
            name: who.name,
            color: playerColor(who.colorId).shade,
            has: (id: string) => has(p as PlayerIndex, id),
          }))
        : null,
    [coopPlayers, online, has],
  );
  const { groups, categories } = useMemo(
    () =>
      listHikers(ROSTER, {
        order,
        group: grouping,
        perPath,
        hidden,
        showLocked,
        lock,
        ...(groupPlayers ? { players: [groupPlayers[0]!, groupPlayers[1]!] as const } : {}),
      }),
    [order, grouping, perPath, hidden, showLocked, lock, groupPlayers],
  );
  // The list moved without a scroll (sorted, grouped, SHOW LOCKED): which cards are near now (66, section 3).
  useEffect(() => scheduleNearCheck(), [groups]);
  // Lighter effects (63, section 1; 66, section 5): the list cards hold still and go flat.
  const lite = useLighter();
  /**
   * Character Keys (49, section 3.3): key mode, the hiker asked about, the
   * one being unlocked (the padlock falls, then the card turns), the
   * "has joined" note, and a WIP card's note.
   */
  const [keyMode, setKeyMode] = useState(false);
  const [asking, setAsking] = useState<string | null>(null);
  const [unlocking, setUnlocking] = useState<{ id: string; card: boolean } | null>(null);
  const [joined, setJoined] = useState<{ text: string; n: number } | null>(null);
  const [wipNote, setWipNote] = useState<{ id: string; n: number } | null>(null);
  const unlockTimers = useRef<number[]>([]);
  /**
   * The Team Builder (49, section 4): its window, and the brief note for a
   * class spot nobody could fill.
   */
  const [teamOpen, setTeamOpen] = useState(false);
  const [teamNote, setTeamNote] = useState<{ lines: string[]; n: number } | null>(null);
  useEffect(() => {
    if (!teamNote) return;
    const t = window.setTimeout(() => setTeamNote(null), 3200);
    return () => window.clearTimeout(t);
  }, [teamNote]);
  /** PICK MY TEAM: the new team replaces the party, each on their spot's class path. */
  const pickMyTeam = (lineup: Lineup) => {
    setTeamOpen(false);
    const pick = pickTeam(lineup, isOpen, Math.random, fits);
    setParty(pick.party);
    setStarts(pick.starts);
    // Online, only this player's own spots are theirs to fill.
    const missing = pick.missing.filter((m) => !online || owners[m.spot] === seat);
    const lines = [...new Set(missing.map((m) => noneFit(m.cls)))];
    if (lines.length) setTeamNote((t) => ({ lines, n: (t?.n ?? 0) + 1 }));
  };
  useEffect(() => () => unlockTimers.current.forEach((t) => window.clearTimeout(t)), []);
  useEffect(() => {
    if (!joined) return;
    const t = window.setTimeout(() => setJoined(null), 2600);
    return () => window.clearTimeout(t);
  }, [joined]);
  useEffect(() => {
    if (!wipNote) return;
    const t = window.setTimeout(() => setWipNote(null), 2600);
    return () => window.clearTimeout(t);
  }, [wipNote]);
  // Esc leaves key mode (the unlock question has its own Esc).
  useEffect(() => {
    if (!keyMode || asking) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      setKeyMode(false);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [keyMode, asking]);
  const unlockNow = (id: string, key: KeyKind | null) => {
    setAsking(null);
    setKeyMode(false);
    sfx('ui.unlock');
    const done = () => {
      onUnlock(id, key);
      online?.send({ op: 'unlocked', ids: [id] });
      setUnlocking(null);
      setJoined((j) => ({ text: `${nameOf(id)} has joined your hikers!`, n: (j?.n ?? 0) + 1 }));
    };
    if (reduced) {
      done();
      return;
    }
    setUnlocking({ id, card: false });
    unlockTimers.current.push(
      window.setTimeout(() => setUnlocking({ id, card: true }), UNLOCK_MS / 2),
      window.setTimeout(done, UNLOCK_MS),
    );
  };
  /** A Locked card asks to unlock; a WIP card shakes and says why. */
  const pressLocked = useCallback(
    (id: string, l: HikerLock) => {
      if (unlocking) return;
      if (l === 'locked') setAsking(id);
      else {
        sfx('ui.error');
        setWipNote((w) => ({ id, n: (w?.n ?? 0) + 1 }));
      }
    },
    [unlocking],
  );
  const grouped = categories.length > 0;
  const showDifficulty = useShowDifficulty();
  const listRef = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  /** A new order or grouping starts the list from the top. */
  const toTop = () => listRef.current?.scrollTo({ top: 0 });
  /**
   * A chip's circle or the sidebar (44-phase-12g.md, section 4): show the row
   * if it's hidden, scroll smoothly to it (its top [20 px] from the list's
   * top), and flash its ribbon gold once.
   */
  const [flash, setFlash] = useState<{ key: string; n: number } | null>(null);
  const R = BALANCE.ui.selectRows;
  // After the row shows (it may have been hidden), scroll to it.
  useEffect(() => {
    const list = listRef.current;
    const el = flash && list?.querySelector<HTMLElement>(`[data-group="${flash.key}"]`);
    if (!el || !list) return;
    list.scrollTo({
      top: el.offsetTop - R.topPx,
      behavior: reduced ? 'auto' : 'smooth',
    });
  }, [flash, reduced, R.topPx]);
  const findGroup = (key: string) => {
    if (hidden.has(key)) sorting.setHidden(toggleHidden(hiddenJson, grouping, key, false));
    setFlash((f) => ({ key, n: (f?.n ?? 0) + 1 }));
  };
  /** The sidebar: shown once the strip has scrolled out of view, with the row in view ringed. */
  const stripRef = useRef<HTMLDivElement>(null);
  const [rail, setRail] = useState<{ on: boolean; here: string | undefined }>({
    on: false,
    here: undefined,
  });
  // Followed by IntersectionObservers, at most once a frame, reading no
  // layout (71-phone-select-and-audit.md, section 4.2): the sidebar shows
  // once the strip has left the list's view; the row in view is the last one
  // that's crossed the line at `inViewShare` of the list's height.
  useEffect(() => {
    const list = listRef.current;
    const strip = stripRef.current;
    if (!list || !strip || typeof IntersectionObserver === 'undefined') {
      setRail((r) => (r.on ? { on: false, here: undefined } : r));
      return;
    }
    const rows = [...list.querySelectorAll<HTMLElement>('[data-group]')];
    const order = rows.map((r) => r.dataset.group ?? '');
    const crossed = new Map<string, boolean>();
    let on = false;
    let here = order[0];
    let frame = 0;
    const publish = () => {
      frame = 0;
      let at: string | undefined;
      for (const k of order) if (crossed.get(k)) at = k;
      if (at !== undefined) here = at;
      setRail((r) => (r.on === on && r.here === here ? r : { on, here }));
    };
    const soon = () => {
      if (!frame) frame = requestAnimationFrame(publish);
    };
    const stripSeen = new IntersectionObserver(
      (entries) => {
        const e = entries[entries.length - 1];
        if (!e) return;
        on = !e.isIntersecting && e.boundingClientRect.bottom <= (e.rootBounds?.top ?? 0) + 1;
        soon();
      },
      { root: list },
    );
    const rowsSeen = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const key = (e.target as HTMLElement).dataset.group ?? '';
          // Above the line (or across it): crossed. Below it: not yet.
          crossed.set(
            key,
            e.isIntersecting || e.boundingClientRect.bottom <= (e.rootBounds?.top ?? 0),
          );
        }
        soon();
      },
      { root: list, rootMargin: `0px 0px -${Math.round((1 - R.inViewShare) * 100)}% 0px` },
    );
    stripSeen.observe(strip);
    for (const r of rows) rowsSeen.observe(r);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      stripSeen.disconnect();
      rowsSeen.disconnect();
    };
  }, [R.inViewShare, groups, grouped]);
  /** The card lifted to the middle (42-phase-12e.md, section 19). */
  const [lifted, setLifted] = useState<Lifted | null>(null);
  const screenRef = useRef<HTMLDivElement>(null);
  /** Where an element sits on the stage (the stage is scaled to fit the window). */
  const stageRect = useCallback(
    (el: Element | null | undefined): Rect | null => {
      const root = screenRef.current;
      const box = boxOf(root);
      const r = boxOf(el);
      if (!box || !r) return null;
      const k = box.width / fit.width || 1;
      return { x: (r.left - box.left) / k, y: (r.top - box.top) / k, w: r.width / k };
    },
    [fit.width],
  );
  /** Where a card sits on the stage, by its lift key. */
  const rectOf = useCallback(
    (key: string): Rect | null =>
      stageRect(
        screenRef.current?.querySelector<HTMLElement>(`[data-lift-key="${CSS.escape(key)}"]`),
      ),
    [stageRect],
  );
  const lift = useCallback(
    (card: Omit<Lifted, 'from'>) => {
      if (lifted) return;
      const from = rectOf(card.key);
      if (from) setLifted({ ...card, from });
    },
    [lifted, rectOf],
  );
  /** ADD TO PARTY: the hiker who'll land in a spot, whose shine sweeps as they do (69, section 2). */
  const landing = useRef<string | null>(null);
  const drag = useDragState();
  const picking = drag?.payload.kind === 'pick' ? drag.payload : null;
  /** The Paths window's hiker, and the list's hikers with paths, in order. */
  const [paths, setPaths] = useState<string | null>(null);
  const pathOrder = useMemo(
    () => [
      ...new Set(
        groups
          .flatMap((g) => g.cards.filter((c) => isOpen(c.hiker.id) && cardFor(c.hiker.id)?.trees))
          .map((c) => c.hiker.id),
      ),
    ],
    [groups, isOpen],
  );
  const opener = useMemo(
    () => ({
      open: (id: string) => {
        setLifted(null);
        setPaths(id);
      },
    }),
    [setPaths],
  );

  /** A dropped card: the shine sweeps across it once as it settles (section 2). */
  const [swept, setSwept] = useState<{ id: string; to: 'spot' | 'list' } | null>(null);
  useEffect(() => {
    if (!swept) return;
    const t = window.setTimeout(() => setSwept(null), BALANCE.ui.trailPost.sweepSec * 1000);
    return () => window.clearTimeout(t);
  }, [swept]);
  /**
   * Pass and play (74, section 1.3): a spot whose player doesn't have the
   * hiker takes the drop only to refuse it, with a shake and a toast, so a
   * hiker from another spot stays put instead of leaving the party.
   */
  const refusal = (id: string, spot: number) =>
    online && fits
      ? canPlace(party, id, spot, isOpen, fits)
        ? null
        : { hiker: id, player: owners[spot] ?? 0 }
      : coop
        ? refusalOf(party, ownOwners, id, spot, has)
        : null;
  const [refused, setRefused] = useState<{ spot: number; n: number } | null>(null);
  useEffect(() => {
    if (!refused) return;
    const t = window.setTimeout(() => setRefused(null), 450);
    return () => window.clearTimeout(t);
  }, [refused]);
  const notUnlocked = (hikerId: string, player: PlayerIndex) =>
    setTeamNote((t) => ({
      lines: [notUnlockedWords(nameOf(hikerId), coopPlayer(coop, player)?.name ?? '')],
      n: (t?.n ?? 0) + 1,
    }));
  const spots = useDrop('spot', {
    accepts: (p, arg) =>
      p.kind === 'pick' &&
      (canPlace(party, p.hikerId, Number(arg), isOpen, fits) ||
        (!!refusal(p.hikerId, Number(arg)) && canPlace(party, p.hikerId, Number(arg), isOpen))),
    onDrop: (p, arg) => {
      if (p.kind !== 'pick') return;
      const why = refusal(p.hikerId, Number(arg));
      if (why) {
        sfx('ui.error');
        setRefused((r) => ({ spot: Number(arg), n: (r?.n ?? 0) + 1 }));
        // Online, another player's spot only shakes: its tag says whose it is.
        if (!online) notUnlocked(why.hiker, why.player);
        return;
      }
      if (p.spot === null) sfx('select.add');
      setParty((q) => place(q, p.hikerId, Number(arg), isOpen, fits));
      withStart(p.hikerId, p.start);
      setSwept({ id: p.hikerId, to: 'spot' });
    },
  });
  /** A spot's drop marks: a spot that would refuse the card dims, and one that just did shakes. */
  const spotProps = (i: number): DropProps & { 'data-refuse'?: 'a' | 'b' } => {
    const props: DropProps & { 'data-refuse'?: 'a' | 'b' } = { ...spots.props(String(i)) };
    if (picking && props['data-drop'] && refusal(picking.hikerId, i)) props['data-drop'] = 'no';
    if (refused?.spot === i) props['data-refuse'] = refused.n % 2 ? 'a' : 'b';
    return props;
  };
  // Out of a spot and dropped anywhere else: out of the party.
  const away = useDrop('away', {
    accepts: (p) => p.kind === 'pick' && p.spot !== null,
    onDrop: (p) => {
      if (p.kind !== 'pick') return;
      sfx('select.remove');
      setParty((q) => remove(q, spotOf(q, p.hikerId)));
      setSwept({ id: p.hikerId, to: 'list' });
    },
  });
  /** A path tab on any card picks (or unpicks) that hiker's starting tree (44, section 3). */
  const pickStart = useCallback(
    (id: string, tree: string) => setStarts((s) => toggleStart(s, id, tree)),
    [],
  );
  /** Enter, a double-click or a double tap: into the first open spot, with the drop's sweep (69). */
  const addHiker = useCallback(
    (id: string, start?: string) => {
      const o = room.current.online;
      if (o && takenName(o, id) !== null) {
        sfx('ui.error');
        return;
      }
      sfx('select.add');
      setParty((q) => add(q, id, isOpen, fits));
      withStart(id, start);
      setSwept({ id, to: 'spot' });
    },
    [isOpen, fits, withStart, setParty],
  );
  /**
   * The lifted card's button (69, section 2): ADD TO PARTY puts the hiker in
   * the first open spot with the path the card shows, and the card lands
   * there; TAKE OUT takes them out, and the card goes back to its list card.
   * Each gives where the card lands (null: its own place).
   */
  const liftedTaken = lifted && online ? takenName(online, lifted.hikerId) : null;
  const liftButton: LiftButton =
    liftedTaken !== null
      ? { kind: 'theirs', player: liftedTaken }
      : lifted
        ? liftButtonFor(
            party,
            lifted.hikerId,
            lock(lifted.hikerId),
            isOpen,
            fits,
            online
              ? online.players[seat]?.name
              : coop?.players.find((_, p) => has(p as PlayerIndex, lifted.hikerId))?.name,
          )
        : null;
  const addLifted = (): Rect | null => {
    if (!lifted || liftButton?.kind !== 'add') return null;
    const next = addFromLift(party, starts, lifted.hikerId, lifted.start, perPath, isOpen, fits);
    if (next.spot === null) return null;
    sfx('select.add');
    setParty(next.party);
    setStarts(next.starts);
    landing.current = lifted.hikerId;
    const to = `spot-${next.spot}`;
    setLifted({ ...lifted, to });
    // The spot's card isn't drawn yet: it lands on the spot itself, the same size.
    return stageRect(screenRef.current?.querySelector(`[data-spot="${next.spot}"]`));
  };
  const takeOutLifted = (): Rect | null => {
    if (!lifted || liftButton?.kind !== 'out') return null;
    sfx('select.remove');
    setParty((q) => remove(q, liftButton.spot));
    // From the list, it goes back to its own place; from a spot, to the hiker's list card.
    if (!lifted.key.startsWith('spot-')) return null;
    const cell = listCellOf(
      screenRef.current,
      listRef.current,
      lifted.hikerId,
      starts[lifted.hikerId],
    );
    const key = cell?.dataset.listKey;
    if (!cell || !key) return null;
    setLifted({ ...lifted, to: key });
    return stageRect(cell);
  };
  const removing =
    picking?.spot !== null && picking?.spot !== undefined && drag?.hover?.id === 'away';
  /** The place left empty for the lifted card: where it came from, or where it's landing. */
  const upKey = lifted ? (lifted.to ?? lifted.key) : undefined;

  const fillEmpty = () => {
    const next = fillRandom(party, Math.random, isOpen, fits);
    setParty(next);
    setStarts((s) => randomStarts(next, s, Math.random));
  };
  const openTeam = () => setTeamOpen(true);
  // Pass and play (74, section 1.3): who has each hiker, for the cards' chips.
  const whoHas = useMemo(
    () =>
      coopPlayers
        ? (id: string) =>
            coopPlayers.filter(
              // Online (87, section 3.1): only this player's own.
              (_, p) => (!online || p === seat) && has(p as PlayerIndex, id),
            )
        : null,
    [coopPlayers, online, seat, has],
  );
  const startTitle = members(party).some((id) => needsStart(id, starts))
    ? 'Pick a starting trait for each hiker first.'
    : undefined;
  // The phone's picked cards name their player (72, section 2).
  const spotLabels = useMemo(
    () =>
      coopPlayers
        ? owners.map((o) => (o === null ? '' : (coopPlayers[o]?.name ?? '').toUpperCase()))
        : null,
    [coopPlayers, owners],
  );
  // Online: whose each spot is, when it's another player's (their hikers can't be picked).
  const theirSpots = useMemo(
    () => (online ? owners.map((_, i) => theirName(online, i)) : null),
    [online, owners],
  );
  const takenTags = useMemo(
    () => theirSpots?.map((name) => (name ? hasThem(name) : null)) ?? null,
    [theirSpots],
  );
  const coopReady = !coop || eachHasHiker(party, ownOwners);
  const startTitle2 = coopReady ? startTitle : 'Each player needs a hiker.';
  /** An empty spot this player can fill. */
  const anyEmpty = party.some((id, i) => !id && !theirSpots?.[i]);
  // Online: READY for a joiner, GO for the host once everyone is (87, section 3).
  const roomGo = online ? onlineButton(online) : null;
  const pressRoomGo = () => {
    if (!online || !roomGo?.act) return;
    if (roomGo.act === 'go') online.send({ op: 'stage', stage: 'going' });
    else online.send({ op: 'ready', on: roomGo.act === 'ready' });
  };
  const startButton = roomGo
    ? {
        label: roomGo.label,
        disabled: !roomGo.act,
        title: roomGo.act ? undefined : startTitle,
        onClick: pressRoomGo,
      }
    : {
        label: startLabel(party),
        disabled: !canStart(party, starts) || !coopReady,
        title: startTitle2,
        onClick: () => startHike(),
      };
  const startHike = () =>
    coop
      ? onStart(withPlayers(startingParty(party, starts, spotColors), party, ownOwners), {
          party,
          starts,
          owners: ownOwners,
          coopColors,
        })
      : onStart(startingParty(party, starts, spotColors), { party, starts });
  const ownerTag = (i: number, className?: string) =>
    coopPlayers && owners[i] !== null ? (
      <OwnerTag
        spot={i}
        hikerName={party[i] ? nameOf(party[i]) : null}
        owner={owners[i] ?? 0}
        players={coopPlayers}
        onOwner={
          online
            ? undefined
            : (p) => {
                // A player who doesn't have the spot's hiker: they come out (74, section 1.3).
                const next = handOver(party, ownOwners, i, p, has);
                setOwners(next.owners);
                if (next.out) {
                  setParty(next.party);
                  notUnlocked(next.out, p);
                }
              }
        }
        {...(className ? { className } : {})}
      />
    ) : undefined;
  const playersBar = (compact: boolean) =>
    coopPlayers ? (
      <PlayersBar
        players={coopPlayers}
        compact={compact}
        onColor={(p, id) =>
          online
            ? online.send({ op: 'color', colorId: id })
            : setCoopColors((c) => (p === 0 ? [id, c[1]] : [c[0], id]))
        }
        {...(online
          ? {
              mine: seat,
              ready: online.shared.ready,
              line: dimSpotsLine(online.players.filter((_, p) => p !== seat).map((p) => p.name)),
            }
          : {})}
      />
    ) : null;
  /**
   * A Locked hiker lifted on the phone (10.4): today's unlock ask, in the
   * panel's bottom row. Each answer puts the card back first.
   */
  const askRow = (id: string, close: () => void): UnlockAskRow => {
    const name = nameOf(id);
    const w = dev ? null : wallet;
    const unlockWith = (key: KeyKind | null) => () => {
      close();
      unlockNow(id, key);
    };
    if (!w) {
      return {
        title: unlockFree(name),
        confirm: { label: UNLOCK, color: '#2E7D6B', onClick: unlockWith(null) },
      };
    }
    const n = keyCost(id);
    const short = Math.max(0, n - w.gold);
    return {
      title: unlockFor(name, n),
      line: short > 0 ? needKeys(short) : undefined,
      confirm:
        short > 0
          ? {
              label: GO_TO_SHOP,
              color: '#B8860B',
              onClick: () => {
                close();
                onShop?.({ party, starts });
              },
            }
          : { label: UNLOCK, color: '#2E7D6B', onClick: unlockWith('gold') },
      more: w.prism > 0 ? { label: USE_PRISM_KEY, onClick: unlockWith('prism') } : undefined,
    };
  };
  const groupList = groups.map((group, index) => (
    <Group
      key={group.key}
      index={index}
      phoneStage={phoneLayout}
      lite={lite}
      group={group}
      row={grouped}
      party={party}
      starts={starts}
      swept={swept?.to === 'list' ? swept.id : null}
      dragged={picking?.spot === null && picking.copy === group.key ? picking : null}
      up={upKey}
      flash={flash?.key === group.key ? flash.n : undefined}
      showDifficulty={showDifficulty}
      lock={lock}
      keyMode={keyMode}
      unlocking={unlocking}
      wipNote={wipNote}
      onLocked={pressLocked}
      onAdd={addHiker}
      onLift={lift}
      onPickStart={pickStart}
    />
  ));
  const card = phoneCard();

  return (
    <PathsContext.Provider value={opener}>
      <SpotColorsContext.Provider value={spotColors}>
        <SpotInfo labels={spotLabels} whoHas={whoHas} taken={takenTags}>
          <div
            ref={screenRef}
            className={styles.screen}
            data-layout={phoneLayout ? 'phone' : undefined}
            data-key-mode={keyMode || undefined}
            {...away.props()}
            onClick={(e) => {
              // Key mode: a click on empty space (not a card or a button) leaves it.
              const at = e.target as HTMLElement;
              if (keyMode && !at.closest('[data-lift-key], button, [role="dialog"]'))
                setKeyMode(false);
            }}
          >
            {phoneLayout ? (
              <>
                <PhoneTop
                  width={stage.width}
                  onBack={onBack}
                  random={{ disabled: !anyEmpty, onClick: fillEmpty }}
                  onTeam={openTeam}
                  keys={{
                    on: keyMode,
                    label: keysLabel(dev ? null : wallet),
                    wallet: dev || !wallet ? null : wallet,
                    onClick: () => setKeyMode((k) => !k),
                  }}
                  start={{ ...startButton, label: roomGo ? roomGo.label : null }}
                />
                <PartyTiles
                  party={party}
                  starts={starts}
                  colors={spotColors}
                  owned={ownedColors}
                  onPickColor={pickColor}
                  onColorShop={colorShop ? () => colorShop({ party, starts }) : undefined}
                  dragging={!!picking}
                  leaving={picking && picking.spot !== null ? picking.hikerId : null}
                  hovered={drag?.hover?.id === 'spot' ? Number(drag.hover.arg) : null}
                  dropProps={spotProps}
                  up={upKey}
                  swept={swept?.to === 'spot' ? swept.id : null}
                  {...(coopPlayers
                    ? { tag: (i: number) => ownerTag(i, coopStyles.ownerInline) }
                    : {})}
                  {...(theirSpots ? { theirs: theirSpots } : {})}
                  onTap={(i) => {
                    const tap = tileTap(party, i);
                    if (!tap) return;
                    const start = starts[tap.hikerId];
                    lift({ ...tap, ...(start ? { outline: start } : {}) });
                  }}
                />
                <ListBar
                  width={listWidth(stage.width)}
                  count={pickCount(ROSTER, showLocked, lock)}
                  sort={sortWords(grouping, order)}
                  onSort={() => setSortOpen(true)}
                >
                  {playersBar(true)}
                </ListBar>
                <div
                  ref={listRef}
                  className={styles.list}
                  data-layout="phone"
                  // The near watcher's screen: the phone's own list (71, sections 4.3 and 10.3).
                  data-near-root=""
                  data-removing={removing || undefined}
                  data-grouped={grouped || undefined}
                  style={
                    {
                      width: listWidth(stage.width),
                      '--cols': phoneColumns(stage.width),
                      '--cw': `${card.width}px`,
                      '--ch': `${card.height}px`,
                      '--cg': `${BALANCE.phone.select.colGap}px`,
                      '--rg': `${BALANCE.phone.select.rowGap}px`,
                    } as CSSProperties
                  }
                >
                  {groupList}
                </div>
                <SortDrawer
                  open={sortOpen}
                  width={stage.width}
                  height={stage.height}
                  order={order}
                  group={grouping}
                  groups={groupsFor(!!coop)}
                  perPath={perPath}
                  showLocked={showLocked}
                  categories={categories}
                  hidden={hidden}
                  onOrder={(id) => {
                    sorting.set({ order: id });
                    toTop();
                  }}
                  onGroup={(id) => {
                    sorting.set({ group: id });
                    toTop();
                  }}
                  onPerPath={() => sorting.set({ perPath: !perPath })}
                  onShowLocked={() => sorting.set({ showLocked: !showLocked })}
                  onToggleRow={(key) => sorting.setHidden(toggleHidden(hiddenJson, grouping, key))}
                  onGoRow={findGroup}
                  onClose={() => setSortOpen(false)}
                />
              </>
            ) : (
              <>
                <header className={styles.top} data-online={online ? '' : undefined}>
                  <h1 className={styles.heading}>CHOOSE YOUR HIKERS</h1>
                  {playersBar(false) ?? (
                    <p className={styles.help}>
                      {phone
                        ? 'Drag a card into a spot. Press and hold a trait to read it, tap it to pick it. Tap anywhere else on a card to lift it up. Start with 1 to 4 hikers.'
                        : 'Drag a card into a spot. Hover a trait to read it, click it to pick it. Click anywhere else on a card to lift it up. Start with 1 to 4 hikers.'}
                    </p>
                  )}
                </header>
                <div className={styles.actions}>
                  <button type="button" className={styles.back} onClick={onBack}>
                    BACK
                  </button>
                  <button
                    type="button"
                    className={styles.random}
                    disabled={!anyEmpty}
                    onClick={fillEmpty}
                  >
                    RANDOM
                  </button>
                  <>
                    <button
                      type="button"
                      className={styles.random}
                      data-team-builder
                      onClick={openTeam}
                    >
                      TEAM BUILDER
                    </button>
                    <button
                      type="button"
                      className={styles.keys}
                      aria-pressed={keyMode}
                      aria-label={keysLabel(dev ? null : wallet)}
                      data-keys
                      onClick={() => setKeyMode((k) => !k)}
                    >
                      <KeyIcon />
                      KEYS
                      {dev || !wallet ? (
                        /* ∞: Edit Undo has no ∞, so it's drawn. */
                        <svg className={styles.infinity} viewBox="0 0 26 12" aria-hidden="true">
                          <path
                            d="M7 2.2a3.8 3.8 0 1 0 0 7.6c3.2 0 8.8-7.6 12-7.6a3.8 3.8 0 1 1 0 7.6c-3.2 0-8.8-7.6-12-7.6z"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.4"
                          />
                        </svg>
                      ) : (
                        <span className={styles.keyCounts} aria-hidden="true">
                          <span data-key-count="gold">
                            <Key kind="gold" size={22} />
                            {wallet.gold}
                          </span>
                          <span data-key-count="prism">
                            <Key kind="prism" size={22} />
                            {wallet.prism}
                          </span>
                        </span>
                      )}
                    </button>
                  </>
                  <button
                    type="button"
                    className={styles.start}
                    disabled={startButton.disabled}
                    data-sound="select.go"
                    data-waiting={roomGo?.act === 'unready' || undefined}
                    title={startButton.title}
                    onClick={startButton.onClick}
                  >
                    {startButton.label}
                  </button>
                </div>

                <div className={styles.spots} data-tut="party-spots">
                  {party.map((id, i) => (
                    <Spot
                      key={i}
                      index={i}
                      colorId={spotColors[i] ?? DEFAULT_PLAYER_COLORS[i] ?? 'orange'}
                      ownedColors={ownedColors}
                      onPickColor={(c) => pickColor(i, c)}
                      {...(colorShop ? { onColorShop: () => colorShop({ party, starts }) } : {})}
                      hikerId={id}
                      dragging={!!picking}
                      leaving={!!id && picking?.hikerId === id && picking.spot !== null}
                      hovered={drag?.hover?.id === 'spot' && drag.hover.arg === String(i)}
                      dropProps={spotProps(i)}
                      onRemove={() => {
                        sfx('select.remove');
                        setParty((q) => remove(q, i));
                      }}
                      start={id ? starts[id] : undefined}
                      sweep={!!id && swept?.to === 'spot' && swept.id === id}
                      onPickStart={(tree) => id && pickStart(id, tree)}
                      up={upKey === `spot-${i}`}
                      onLift={() =>
                        id &&
                        lift({
                          key: `spot-${i}`,
                          hikerId: id,
                          ...(starts[id] ? { outline: starts[id] } : {}),
                        })
                      }
                      tag={ownerTag(i)}
                      theirs={theirSpots?.[i] ?? null}
                    />
                  ))}
                </div>

                <div className={styles.listBar} data-grouped={grouped || undefined}>
                  <h2 className={styles.listTitle}>
                    HIKERS <small>· {pickCount(ROSTER, showLocked, lock)}</small>
                  </h2>
                  <Dropdown
                    word="ORDER"
                    value={order}
                    options={ORDERS}
                    onPick={(id) => {
                      sorting.set({ order: id });
                      toTop();
                    }}
                  />
                  <Dropdown
                    word="GROUP BY"
                    value={grouping}
                    options={groupsFor(!!coop)}
                    onPick={(id) => {
                      sorting.set({ group: id });
                      toTop();
                    }}
                  />
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={perPath}
                    className={styles.check}
                    data-sound="select.sort"
                    onClick={() => sorting.set({ perPath: !perPath })}
                  >
                    <i aria-hidden="true" />
                    ONE CARD PER PATH
                  </button>
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={showLocked}
                    className={styles.check}
                    data-sound="select.sort"
                    onClick={() => sorting.set({ showLocked: !showLocked })}
                  >
                    <i aria-hidden="true" />
                    SHOW LOCKED
                  </button>
                </div>

                <div
                  ref={listRef}
                  className={styles.list}
                  // The near watcher's screen: the list that scrolls (71, section 4.3).
                  data-near-root=""
                  data-removing={removing || undefined}
                  data-grouped={grouped || undefined}
                >
                  {grouped && (
                    <div ref={stripRef} className={styles.strip}>
                      {categories.map((c) => (
                        <CategoryChip
                          key={c.key}
                          category={c}
                          hidden={hidden.has(c.key)}
                          onToggle={() =>
                            sorting.setHidden(toggleHidden(hiddenJson, grouping, c.key))
                          }
                          onGo={() => findGroup(c.key)}
                        />
                      ))}
                      <p className={styles.stripNote}>
                        {deviceLine(
                          'Click a category to go to its row. Press × to hide a row, + to bring it back.',
                          phone,
                        )}
                      </p>
                    </div>
                  )}
                  {groupList}
                </div>
                {grouped && (
                  <Sidebar
                    word={groupWord(grouping)}
                    rows={groups.flatMap((g) => (g.category ? [g.category] : []))}
                    on={rail.on}
                    here={rail.here}
                    onGo={findGroup}
                    onTop={() =>
                      listRef.current?.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' })
                    }
                  />
                )}
              </>
            )}
            {removing && <div className={styles.removeHint}>DROP TO REMOVE</div>}
            {keyMode && (
              <div className={styles.keyBanner} role="status">
                <KeyIcon size={18} />
                Pick a locked hiker to unlock.
              </div>
            )}
            {joined && (
              <div key={joined.n} className={styles.joined} role="status">
                {joined.text}
              </div>
            )}
            {teamNote && (
              <div key={teamNote.n} className={styles.teamNote} role="status">
                {teamNote.lines.map((line) => (
                  <span key={line}>{line}</span>
                ))}
              </div>
            )}
            {teamOpen && (
              // Bigger than the phone stage: today's look in a 1600 × 1000 box (10.6).
              <ComputerBox z="var(--layer-windows)">
                <TeamBuilderWindow
                  builds={team.builds}
                  onSaveBuilds={team.onSave}
                  onPick={pickMyTeam}
                  onClose={() => setTeamOpen(false)}
                />
              </ComputerBox>
            )}
            {asking && (
              <UnlockAsk
                hikerId={asking}
                wallet={dev ? null : wallet}
                onUnlock={(key) => unlockNow(asking, key)}
                {...(onShop ? { onShop: () => onShop({ party, starts }) } : {})}
                onCancel={() => setAsking(null)}
              />
            )}
            {lifted && (
              <LiftedCard
                key={lifted.key}
                lifted={lifted}
                pick={{
                  start: starts[lifted.hikerId],
                  onPick: (tree) => pickStart(lifted.hikerId, tree),
                }}
                button={liftButton}
                onAdd={addLifted}
                onTakeOut={takeOutLifted}
                backTo={() => rectOf(lifted.to ?? lifted.key)}
                silhouette={lock(lifted.hikerId) !== 'open'}
                phonePanel={
                  phoneLayout
                    ? (ctl) => {
                        const l = lock(lifted.hikerId);
                        const data = cardFor(lifted.hikerId);
                        return (
                          <LiftPanel
                            width={stage.width}
                            hikerId={lifted.hikerId}
                            picked={starts[lifted.hikerId]}
                            canPick={l === 'open' && !!data?.trees}
                            onPick={(tree) => pickStart(lifted.hikerId, tree)}
                            button={liftButton}
                            onAdd={ctl.add}
                            onTakeOut={ctl.takeOut}
                            onTurn={ctl.turn}
                            onPaths={
                              l === 'open' && data?.trees ? () => opener.open(lifted.hikerId) : null
                            }
                            onClose={ctl.close}
                            ask={l === 'locked' ? askRow(lifted.hikerId, ctl.close) : null}
                            wip={l === 'wip' ? WIP_TIP : null}
                          />
                        );
                      }
                    : undefined
                }
                onDone={() => {
                  // Landed in its new spot: the shine sweeps across it, as after a drop.
                  const id = landing.current;
                  landing.current = null;
                  setLifted(null);
                  if (id) setSwept({ id, to: 'spot' });
                }}
              />
            )}
            {paths && (
              <ComputerBox z="var(--layer-windows)">
                <PathsWindow
                  hikerId={paths}
                  order={pathOrder.includes(paths) ? pathOrder : [paths, ...pathOrder]}
                  onShow={setPaths}
                  onClose={() => setPaths(null)}
                />
              </ComputerBox>
            )}
          </div>
        </SpotInfo>
      </SpotColorsContext.Provider>
    </PathsContext.Provider>
  );
}

/**
 * A chip in the strip (44-phase-12g.md, section 4.2): a circle in the
 * category's color with its glyph, a name banner and a count of the row's
 * cards. A click on the circle goes to the row (showing it if it was
 * hidden); the × on hover hides the row, and a hidden chip's gold + brings
 * it back.
 */
function CategoryChip({
  category,
  hidden,
  onToggle,
  onGo,
}: {
  category: Category;
  hidden: boolean;
  onToggle(): void;
  onGo(): void;
}) {
  const name = category.name.toUpperCase();
  const phone = useIsPhone();
  return (
    <span
      className={styles.cat}
      data-hidden={hidden || undefined}
      data-cat={category.key}
      style={{ '--cc': category.color, '--cp': paintOf(category) } as CSSProperties}
    >
      <button
        type="button"
        className={styles.catButton}
        aria-label={`${category.name}: ${cardCount(category.cards)}. ${deviceLine(hidden ? 'Hidden: click to show it and go there.' : 'Click to go there.', phone)}`}
        title={
          hidden
            ? `${category.name}: hidden. ${deviceLine('Click to show it.', phone)}`
            : `Go to ${category.name}`
        }
        onClick={onGo}
      >
        <span className={styles.catCount}>{category.cards}</span>
        <span className={styles.catCircle}>
          <CategoryIcon glyph={category.glyph} size={32} />
        </span>
        <span className={styles.catBanner}>{name}</span>
      </button>
      <button
        type="button"
        className={styles.catHide}
        aria-label={hidden ? `Show ${category.name}` : `Hide ${category.name}`}
        title={hidden ? 'Show it again' : 'Hide this row'}
        onClick={onToggle}
      >
        {hidden ? '+' : '×'}
      </button>
    </span>
  );
}

/**
 * The sidebar (44-phase-12g.md, section 4.4): once the strip has scrolled out
 * of view, a slim rail at the right edge with a circle for each shown row.
 * The row in view is ringed and larger, with its name tag; hovering another
 * shows its tag instead, and a click goes there. ▲ TOP goes back to the top.
 */
function Sidebar({
  word,
  rows,
  on,
  here,
  onGo,
  onTop,
}: {
  word: string;
  rows: readonly Category[];
  on: boolean;
  here: string | undefined;
  onGo(key: string): void;
  onTop(): void;
}) {
  return (
    <aside className={styles.side} data-on={on || undefined} aria-hidden={!on || undefined}>
      <h4>{word}</h4>
      <ol>
        {rows.map((c) => (
          <li
            key={c.key}
            data-here={c.key === here || undefined}
            style={{ '--cc': c.color, '--cp': paintOf(c) } as CSSProperties}
          >
            <button
              type="button"
              aria-label={`Go to ${c.name}`}
              tabIndex={on ? 0 : -1}
              onClick={() => onGo(c.key)}
            >
              <i>
                <CategoryIcon glyph={c.glyph} size={16} />
              </i>
            </button>
            <span className={styles.sideTag}>
              {c.name.toUpperCase()} <small>· {c.cards}</small>
            </span>
          </li>
        ))}
      </ol>
      <button
        type="button"
        className={styles.sideTop}
        tabIndex={on ? 0 : -1}
        aria-label="Back to the top"
        onClick={onTop}
      >
        <b>▲</b>TOP
      </button>
    </aside>
  );
}

/**
 * A category's row (44-phase-12g.md, section 4.1): its cards in a line that
 * scrolls sideways and snaps gently to cards. A round arrow at each end that
 * has more scrolls [80%] of the row, and a dark fade marks that end.
 */
function Row({
  label,
  count,
  children,
}: {
  label: string;
  /** How many cards: the arrows look again when it changes. */
  count: number;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const [can, setCan] = useState({ left: false, right: false });
  const update = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const left = el.scrollLeft > 10;
    const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 4;
    setCan((c) => (c.left === left && c.right === right ? c : { left, right }));
  }, []);
  // A sideways scroll looks once a frame, after the frame's cards are built (71, section 4).
  const frame = useRef(0);
  const soon = useCallback(() => {
    if (frame.current) return;
    frame.current = requestAnimationFrame(() => {
      frame.current = 0;
      update();
    });
  }, [update]);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);
  // When it opens, when its cards change and when the window does: not on every render (69, section 3).
  useLayoutEffect(update, [update, count]);
  useEffect(() => {
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, [update]);
  const by = (d: -1 | 1) => {
    const el = ref.current;
    if (!el) return;
    el.scrollBy({
      left: d * el.clientWidth * BALANCE.ui.selectRows.arrowShare,
      behavior: reduced ? 'auto' : 'smooth',
    });
  };
  return (
    <div
      className={styles.rowWrap}
      data-left={can.left || undefined}
      data-right={can.right || undefined}
    >
      <div ref={ref} className={styles.row} data-near-row="" onScroll={soon} aria-label={label}>
        {children}
      </div>
      <button
        type="button"
        className={styles.arrow}
        data-at="left"
        aria-label={`Scroll ${label} left`}
        tabIndex={can.left ? 0 : -1}
        onClick={() => by(-1)}
      >
        ‹
      </button>
      <button
        type="button"
        className={styles.arrow}
        data-at="right"
        aria-label={`Scroll ${label} right`}
        tabIndex={can.right ? 0 : -1}
        onClick={() => by(1)}
      >
        ›
      </button>
    </div>
  );
}

/** A drop-down: its word, the current choice, and the list it opens (a ✓ on the current one). */
function Dropdown<T extends string>({
  word,
  value,
  options,
  onPick,
}: {
  word: string;
  value: T;
  options: readonly (readonly [T, string])[];
  onPick(id: T): void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      setOpen(false);
    };
    window.addEventListener('pointerdown', away, true);
    window.addEventListener('keydown', esc, true);
    return () => {
      window.removeEventListener('pointerdown', away, true);
      window.removeEventListener('keydown', esc, true);
    };
  }, [open]);
  const label = options.find(([id]) => id === value)?.[1] ?? value;
  return (
    <div className={styles.ctl} ref={ref}>
      <span className={styles.ctlWord}>{word}</span>
      <div className={styles.dd} data-open={open || undefined}>
        <button
          type="button"
          className={styles.ddButton}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-label={`${word}: ${label}`}
          onClick={() => setOpen((o) => !o)}
        >
          {label}
          <span aria-hidden="true">▾</span>
        </button>
        {open && (
          <ul className={styles.ddList} role="listbox" aria-label={word}>
            {options.map(([id, text]) => (
              <li key={id} role="option" aria-selected={id === value}>
                <button
                  type="button"
                  data-sound="select.sort"
                  onClick={() => {
                    setOpen(false);
                    if (id !== value) onPick(id);
                  }}
                >
                  {text}
                  {id === value && <span aria-hidden="true">✓</span>}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

/**
 * A ribbon across the list (none when GROUP BY is None), then the group's
 * cards. Kept as it is while a drag moves from spot to spot (69, section 3):
 * its props hold still, so neither it nor its cards draw again.
 */
const Group = memo(function Group({
  index,
  phoneStage,
  lite,
  group,
  row,
  party,
  starts,
  swept,
  dragged,
  up,
  flash,
  showDifficulty,
  lock,
  keyMode,
  unlocking,
  wipNote,
  onLocked,
  onAdd,
  onLift,
  onPickStart,
}: {
  /** The group's place in the list: the first groups' first cards are built at once (66, section 3). */
  index: number;
  /** On the phone stage (71, section 10.3): smaller cards, in as many columns as fit. */
  phoneStage: boolean;
  /** Lighter effects: the list cards hold still and go flat (66, section 5). */
  lite: boolean;
  group: HikerGroup;
  /** Grouped: one row that scrolls sideways; otherwise the grid. */
  row: boolean;
  party: Party;
  starts: Starts;
  /** The hiker just dropped back in the list: their cards' shine sweeps. */
  swept: string | null;
  /** The list card being dragged, if any. */
  dragged: { hikerId: string; copy?: string; start?: string } | null;
  /** The lifted card's key: its place stays empty. */
  up: string | undefined;
  /** Bumped by a chip or the sidebar: the ribbon flashes gold once. */
  flash: number | undefined;
  showDifficulty: boolean;
  lock(id: string): HikerLock;
  keyMode: boolean;
  unlocking: { id: string; card: boolean } | null;
  wipNote: { id: string; n: number } | null;
  onLocked(id: string, lock: HikerLock): void;
  onAdd(id: string, start?: string): void;
  onLift(card: Omit<Lifted, 'from'>): void;
  onPickStart(id: string, tree: string): void;
}) {
  const c = group.category;
  const cards = group.cards.map((entry, at) => {
    const key = `${group.key}/${entry.key}`;
    return (
      <ListCard
        key={entry.key}
        eager={eagerCard(index, at)}
        phoneStage={phoneStage}
        lite={lite}
        entry={entry}
        liftKey={key}
        copy={group.key}
        party={party}
        starts={starts}
        sweep={swept === entry.hiker.id}
        dragged={
          dragged?.hikerId === entry.hiker.id &&
          dragged.copy === group.key &&
          dragged.start === entry.start
        }
        up={up === key}
        difficulty={showDifficulty ? entry.hiker.difficulty : undefined}
        lock={lock(entry.hiker.id)}
        keyMode={keyMode}
        unlocking={unlocking?.id === entry.hiker.id ? unlocking : null}
        wipNote={wipNote?.id === entry.hiker.id ? wipNote.n : undefined}
        onLocked={onLocked}
        onAdd={onAdd}
        onPickStart={onPickStart}
        onLift={onLift}
      />
    );
  });
  return (
    <section
      className={styles.group}
      data-phone={phoneStage || undefined}
      data-group={group.key}
      id={`group-${group.key}`}
      aria-label={c?.name ?? 'Hikers'}
    >
      {c && (
        <h2
          key={flash}
          className={styles.ribbon}
          data-flash={flash !== undefined || undefined}
          style={{ background: paintOf(c, true) }}
        >
          <CategoryIcon glyph={c.glyph} size={18} />
          {c.name.toUpperCase()}
          <span className={styles.ribbonCount}>· {cardCount(group.cards.length)}</span>
        </h2>
      )}
      {row ? (
        <Row label={c?.name ?? 'Hikers'} count={group.cards.length}>
          {cards}
        </Row>
      ) : (
        <div className={styles.grid}>{cards}</div>
      )}
    </section>
  );
});

/** A card in the list; it draws again only when its own props change (69, section 3). */
export const ListCard = memo(function ListCard({
  eager,
  phoneStage,
  lite,
  entry,
  liftKey,
  copy,
  party,
  starts,
  sweep,
  dragged,
  up,
  difficulty,
  lock,
  keyMode,
  unlocking,
  wipNote,
  onLocked,
  onAdd,
  onLift,
  onPickStart,
}: {
  /** Built at once, before the watcher answers (66, section 3). */
  eager: boolean;
  /** On the phone stage (71, section 10.3): smaller, dragged as a tile, and a Locked card lifts. */
  phoneStage: boolean;
  /** Lighter effects: it holds still and goes flat (66, section 5). */
  lite: boolean;
  entry: ListEntry;
  /** Just dropped back in the list: the shine sweeps across it. */
  sweep: boolean;
  liftKey: string;
  /** Which group this copy is in (Mom shows in several). */
  copy: string;
  party: Party;
  starts: Starts;
  /** Being dragged: a dashed outline stays in its place. */
  dragged: boolean;
  /** Lifted to the middle: its place stays empty. */
  up: boolean;
  /** Debug only: the hidden difficulty, in the corner. */
  difficulty: number | undefined;
  /** Open, Locked or WIP on this pass (49, section 3). */
  lock: HikerLock;
  /** Key mode: Locked cards glow with a keyhole; the rest dim. */
  keyMode: boolean;
  /** Being unlocked: the padlock falls, then (`card`) the hiker shows. */
  unlocking: { card: boolean } | null;
  /** A WIP card was clicked: it shakes and says why (bumped each click). */
  wipNote: number | undefined;
  onLocked(id: string, lock: HikerLock): void;
  onAdd(id: string, start?: string): void;
  onLift(card: Omit<Lifted, 'from'>): void;
  onPickStart(id: string, tree: string): void;
}) {
  const hikerId = entry.hiker.id;
  const start = entry.start;
  const lift = () =>
    onLift({
      key: liftKey,
      hikerId,
      ...(start ? { start } : {}),
      ...(entry.outline ? { outline: entry.outline } : {}),
    });
  const locked = lock !== 'open' || !!unlocking;
  // A click lifts the card a moment later, unless it's the first of a double-click (add).
  const wait = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(wait.current), []);
  // Phone mode: a double tap, told by the taps' timing, not the browser's dblclick (60, section 10).
  const phone = useIsPhone();
  const lastTap = useRef<Tap | null>(null);
  const press = (e?: MouseEvent<HTMLDivElement>) => {
    window.clearTimeout(wait.current);
    if (!e) {
      lift();
      return;
    }
    if (phone) {
      const tap = nextTap(lastTap.current, {
        ...fromScreen(e.clientX, e.clientY),
        t: e.timeStamp,
      });
      lastTap.current = tap.last;
      if (tap.double) addNow();
      else wait.current = window.setTimeout(lift, liftWaitMs(true, BALANCE.ui.cardLift.waitMs));
      return;
    }
    if (e.detail > 1) return;
    wait.current = window.setTimeout(lift, BALANCE.ui.cardLift.waitMs);
  };
  const addNow = () => {
    window.clearTimeout(wait.current);
    onAdd(hikerId, start);
  };
  const spot = spotOf(party, hikerId);
  const takenTags = useContext(TakenSpotsContext);
  // Online (87, section 3): another player's hiker stays put.
  const still = locked || (spot >= 0 && !!takenTags?.[spot]);
  const drag = useDrag(
    still ? null : { kind: 'pick', hikerId, spot: null, copy, ...(start ? { start } : {}) },
    still ? null : phoneStage ? (
      <TileGhost hikerId={hikerId} start={start} />
    ) : (
      <SelectGhost hikerId={hikerId} start={start} />
    ),
  );
  const spotColors = useContext(SpotColorsContext);
  const spotLabels = useContext(SpotLabelsContext);
  // Built only near the screen (66, section 3); always while dragged, lifted, sweeping, focused or chosen.
  const [focused, setFocused] = useState(false);
  const [nearRef, built] = useNearCard(eager, dragged || up || sweep || focused || spot >= 0);
  const focus = {
    onFocus: () => setFocused(true),
    onBlur: (e: FocusEvent<HTMLDivElement>) => {
      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocused(false);
    },
  };
  const inWay = spot < 0 && !locked ? blocker(party, hikerId) : undefined;
  // Online (87, section 3): another player has them (or another version of them).
  const takenSpot = spot >= 0 ? spot : inWay ? spotOf(party, inWay) : -1;
  const taken = takenTags?.[takenSpot] ?? null;
  // One card per path: once the hiker is in, their other starts grey out.
  const otherStart = spot >= 0 && !!start && starts[hikerId] !== start;
  const corner = difficulty !== undefined && (
    <span className={styles.difficulty} data-difficulty={difficulty} title="Hidden difficulty">
      {difficulty}
    </span>
  );
  // Where TAKE OUT finds the hiker's card in the list, built or not (69, section 2).
  const place = {
    'data-list-hiker': hikerId,
    'data-list-key': liftKey,
    ...(start ? { 'data-list-start': start } : {}),
  };
  if (!built) {
    // Its place, with a faint outline, so a fast scroll shows shapes, not holes.
    return (
      <div ref={nearRef} className={styles.cell} {...place}>
        <div className={styles.cellCard} data-empty aria-hidden="true" />
      </div>
    );
  }
  if (locked) {
    const l: HikerLock = lock === 'open' ? 'locked' : lock;
    return (
      <div ref={nearRef} className={styles.cell} {...focus}>
        <div
          className={styles.cellCard}
          data-locked
          data-lock={l}
          data-key-glow={(keyMode && l === 'locked') || undefined}
          data-dim={(keyMode && l === 'wip') || undefined}
          data-unlocking={unlocking ? (unlocking.card ? 'card' : 'lock') : undefined}
          data-shake={wipNote !== undefined ? wipNote % 2 : undefined}
          data-lift-key={liftKey}
          data-up={up || undefined}
          title={l === 'locked' ? LOCKED_TIP : WIP_TIP}
        >
          <HikerCard
            hikerId={hikerId}
            scale={phoneStage ? BALANCE.phone.select.cardScale : LIST_SCALE}
            silhouette={!unlocking?.card}
            // On the phone a Locked or WIP card lifts, with the ask or the line in its panel
            // (71, section 10.4); in key mode it asks at once, as today.
            onPress={() => (phoneStage && !keyMode ? lift() : onLocked(hikerId, l))}
            art="list"
            lite={lite}
          />
          {l === 'locked' && (
            <span className={styles.padlock} data-falling={unlocking ? true : undefined}>
              <Padlock />
            </span>
          )}
          {l === 'wip' && <span className={styles.wipStamp}>WIP</span>}
          {keyMode && l === 'locked' && <span className={styles.keyhole} aria-hidden="true" />}
        </div>
        {wipNote !== undefined && (
          <span key={wipNote} className={styles.wipNote} role="status">
            {WIP_TIP}
          </span>
        )}
        {corner}
      </div>
    );
  }
  const startTree = start ? cardFor(hikerId)?.paths.find((p) => p.id === start) : undefined;
  // The phone's chosen look (71, section 10.3): the spot's tag and outline, not dimmed.
  const picked = phoneStage && spot >= 0 && !otherStart && !taken;
  return (
    <div
      ref={nearRef}
      className={styles.cell}
      {...place}
      {...focus}
      data-picked={picked || undefined}
      style={
        picked ? ({ '--pc': playerColor(spotColors[spot]).shade } as CSSProperties) : undefined
      }
    >
      <div
        className={styles.cellCard}
        data-dim={
          (phoneStage ? otherStart : spot >= 0) || !!inWay || !!taken || keyMode || undefined
        }
        data-lifted={dragged || undefined}
        data-sweep={sweep || undefined}
        data-lift-key={liftKey}
        data-up={up || undefined}
      >
        <HikerCard
          hikerId={hikerId}
          start={start}
          outline={entry.outline}
          scale={phoneStage ? BALANCE.phone.select.cardScale : LIST_SCALE}
          tips
          pick={{ start: starts[hikerId], onPick: (tree) => onPickStart(hikerId, tree) }}
          onEnter={addNow}
          onPress={press}
          rootProps={{ ...drag, ...(phone ? {} : { onDoubleClick: addNow }) }}
          art="list"
          lite={lite}
        />
      </div>
      {startTree && !up && (
        <span className={styles.startTag} style={{ background: startTree.color }}>
          {startTree.name.replace(/ (Path|Trail|Loop)$/, '').toUpperCase()} START
        </span>
      )}
      {taken && (
        <ColorTag className={styles.tag} colorId={spotColors[takenSpot]}>
          {taken}
        </ColorTag>
      )}
      {spot >= 0 &&
        !otherStart &&
        !taken &&
        (phoneStage ? (
          <ColorTag className={styles.pickedTag} colorId={spotColors[spot]}>
            {spotLabels?.[spot] ?? `HIKER ${spot + 1}`}
          </ColorTag>
        ) : (
          <ColorTag className={styles.tag} colorId={spotColors[spot]}>
            IN PARTY
          </ColorTag>
        ))}
      {inWay && !taken && <span className={styles.tag}>{inWayWords(nameOf(inWay))}</span>}
      {!up && !taken && <WhoHasChips hikerId={hikerId} phone={phoneStage} />}
      {dragged && <span className={styles.outline} />}
      {corner}
    </div>
  );
});

/**
 * TAKE OUT on a spot's card (69, section 2): the hiker's place in the list
 * it goes back to, built or not. The one with their path (ONE CARD PER PATH),
 * then one in view, then the first.
 */
function listCellOf(
  root: HTMLElement | null,
  list: HTMLElement | null,
  hikerId: string,
  start: string | undefined,
): HTMLElement | null {
  const cells = [
    ...(root?.querySelectorAll<HTMLElement>(`[data-list-hiker="${CSS.escape(hikerId)}"]`) ?? []),
  ];
  const onPath = cells.filter((c) => c.dataset.listStart === start);
  const pool = onPath.length ? onPath : cells;
  const view = boxOf(list);
  const seen = view
    ? pool.find((c) => {
        const b = boxOf(c);
        return (
          !!b &&
          b.right > view.left &&
          b.left < view.right &&
          b.bottom > view.top &&
          b.top < view.bottom
        );
      })
    : undefined;
  return seen ?? pool[0] ?? null;
}

/** A card's place on the stage: its top left and width (the card is 300 × 420, scaled). */
export interface Rect {
  x: number;
  y: number;
  w: number;
}

/** The lifted card: where it came from, and how it shows (a start, an outlined path). */
export interface Lifted {
  key: string;
  hikerId: string;
  start?: string;
  outline?: string;
  from: Rect;
  /**
   * Where it goes back down, when that's not its own place: the spot ADD TO
   * PARTY put the hiker in, or (TAKE OUT from a spot) their list card. That
   * place stays empty until it lands, so there's never a second card.
   */
  to?: string;
}

/** What the phone's lifted panel can do to the card (71, section 10.4). */
interface LiftControls {
  turn(d: -1 | 1): void;
  /** ✕: back to its place. */
  close(): void;
  /** ADD TO PARTY and TAKE OUT: the change, then back down where it lands. */
  add(): void;
  takeOut(): void;
}

/** The phone's panel, drawn with the card's controls. */
function PanelSlot({ render, ctl }: { render(ctl: LiftControls): ReactNode; ctl: LiftControls }) {
  return <>{render(ctl)}</>;
}

const transformOf = (r: Rect) => `translate(${r.x}px, ${r.y}px) scale(${r.w / CARD_W})`;

/**
 * The card lifted to the middle (42-phase-12e.md, section 19): it grows to
 * [84%] of the screen's height over a blurred, darkened screen. A click
 * outside it, or Esc, turns it face up and flies it back to its place.
 *
 * Its sides (44-phase-12g.md, section 1): with the pointer on the outer
 * [25%] of either side, front or back, a round arrow pops in half over that
 * edge and a soft light shades that side; a click there turns the card that
 * way, as ◂ TURN and TURN ▸ under it do. Over a trait tab, a stamp on the
 * back or the morale chip, the side does nothing and the click does what
 * that thing does. A click in the middle does nothing.
 *
 * ADD TO PARTY (69-hiker-select-tap-and-drag.md, section 2) sits between the
 * TURN buttons: it adds the hiker and the card goes down onto their new spot;
 * TAKE OUT takes them out and the card goes back to its list card.
 */
export function LiftedCard({
  lifted,
  pick,
  button,
  onAdd,
  onTakeOut,
  backTo,
  onDone,
  silhouette = false,
  phonePanel,
}: {
  lifted: Lifted;
  /** The tabs pick the hiker's start, as they do in the list. */
  pick: { start: string | undefined; onPick(tree: string): void };
  /** ADD TO PARTY, TAKE OUT, dimmed, or none (Locked and WIP). */
  button: LiftButton;
  /** Each does its change and gives where the card lands (null: its place, `backTo`). */
  onAdd(): Rect | null;
  onTakeOut(): Rect | null;
  /** Where its place is now (the list may have scrolled). */
  backTo(): Rect | null;
  onDone(): void;
  /** A Locked or WIP hiker, lifted on the phone (71, section 10.4): their silhouette. */
  silhouette?: boolean;
  /**
   * The phone layout (71, section 10.4): the card goes to the left at full
   * size, over a darker dim, and this panel goes beside it in place of the
   * row under it. It's given the card's turn, close and button.
   */
  phonePanel?: ((ctl: LiftControls) => ReactNode) | undefined;
}) {
  const L = BALANCE.ui.cardLift;
  const reduced = useReducedMotion();
  const phone = useIsPhone();
  const boxRef = useRef<HTMLDivElement>(null);
  const [turn, setTurn] = useState(0);
  const [leaving, setLeaving] = useState(false);
  // The swirl holds still behind the veil (63-phone-patch.md, section 2), until the card goes back.
  useCoverBackground(!leaving);
  const [side, setSide] = useState<TurnSide | null>(null);
  const w = (1000 * L.height * CARD_W) / CARD_H;
  const middle: Rect = phonePanel
    ? { x: LIFT.cardLeft, y: LIFT.top, w: CARD_W }
    : { x: (1600 - w) / 2, y: (1000 - 1000 * L.height) / 2 - 10, w };
  // Its big art is decoded before it rises; until then it shows the list's
  // copies (71-phone-select-and-audit.md, section 2).
  const bigArt = sizedArt(cardFor(lifted.hikerId), 'lift')?.cardArt.src;
  const artReady = useDecoded(bigArt);
  // Put back before it rose (a quick second tap): it doesn't rise after.
  const goneBack = useRef(false);

  useLayoutEffect(() => {
    let live = true;
    const rise = () => {
      if (!live || goneBack.current) return;
      boxRef.current?.animate(
        [{ transform: transformOf(lifted.from) }, { transform: transformOf(middle) }],
        {
          duration: reduced ? 0 : L.liftMs,
          easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
          fill: 'forwards',
        },
      );
    };
    if (reduced || !bigArt) rise();
    else void decodeFirst(bigArt).then(rise);
    return () => {
      live = false;
    };
    // Only when it's lifted.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Lifted with the keyboard: the focus goes to the button, and comes back to the card after.
  const rowRef = useRef<HTMLDivElement>(null);
  const returnTo = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    const was = document.activeElement;
    if (!(was instanceof HTMLElement) || !keyboardFocus(was)) return;
    returnTo.current = was;
    const row = rowRef.current;
    const to =
      row?.querySelector<HTMLElement>('[data-party-button]:not(:disabled)') ??
      row?.querySelector<HTMLElement>('button');
    to?.focus({ preventScroll: true });
  }, []);
  const done = useRef(onDone);
  useLayoutEffect(() => {
    done.current = onDone;
  });

  /** Back down: to `land` (a new spot, or the list card after TAKE OUT), else its own place. */
  const putBack = (land?: Rect | null) => {
    if (leaving) return;
    goneBack.current = true;
    setLeaving(true);
    setSide(null);
    setTurn(0);
    const to = land ?? backTo() ?? lifted.from;
    const box = boxRef.current;
    const finish = () => {
      const back = returnTo.current;
      if (back?.isConnected) back.focus({ preventScroll: true });
      // The latest: ADD TO PARTY's sweep is known once the party has changed.
      done.current();
    };
    if (!box) {
      finish();
      return;
    }
    const a = box.animate([{ transform: transformOf(middle) }, { transform: transformOf(to) }], {
      duration: reduced ? 0 : L.backMs,
      easing: 'cubic-bezier(0.4, 0, 0.2, 1)',
      fill: 'forwards',
    });
    a.onfinish = finish;
  };
  const latest = useRef(() => putBack());
  useEffect(() => {
    latest.current = () => putBack();
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      latest.current();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);

  const turnBy = (d: -1 | 1) => {
    sfx('select.flip');
    setTurn((t) => t + d * 180);
  };
  const sideOf = (
    e: { clientX: number; clientY: number; target: EventTarget },
    card: HTMLElement,
  ) => {
    const r = fromScreenBox(card.getBoundingClientRect());
    const x = fromScreen(e.clientX, e.clientY).x;
    return turnSideAt(e.target as Element, (x - r.left) / r.width, L.side.share);
  };
  const press = (e?: MouseEvent<HTMLDivElement>) => {
    if (leaving) return;
    // Space on the focused card turns it, as a click on its right side does.
    if (!e) {
      turnBy(1);
      return;
    }
    const at = sideOf(e, e.currentTarget);
    if (at) turnBy(at === 'left' ? -1 : 1);
  };
  const arrow = { '--arrow': `${L.side.arrowPx}px`, '--fade': `${L.side.fadeSec}s` };
  return (
    <>
      <div
        className={styles.veil}
        data-leaving={leaving || undefined}
        data-phone={phonePanel ? '' : undefined}
        style={
          phonePanel ? ({ '--dim': BALANCE.phone.select.liftDim } as CSSProperties) : undefined
        }
        onClick={() => putBack()}
      />
      {!phonePanel && (
        <p className={styles.liftHint} data-leaving={leaving || undefined}>
          {deviceLine(
            'Click the card’s left or right side to turn it over · click outside it to put it back',
            phone,
          )}
        </p>
      )}
      <div
        ref={boxRef}
        className={styles.liftBox}
        // Lighter effects hold loops still, but not the lifted card's (68, section 3).
        data-keep-moving=""
        data-side={(!leaving && side) || undefined}
        style={
          {
            width: CARD_W,
            height: CARD_H,
            transform: transformOf(lifted.from),
            '--light': L.side.light,
            ...arrow,
          } as CSSProperties
        }
      >
        <HikerCard
          hikerId={lifted.hikerId}
          art={artReady ? 'lift' : 'list'}
          start={lifted.start}
          outline={lifted.outline}
          silhouette={silhouette}
          turn={turn}
          pick={pick}
          onPress={press}
          className={styles.liftCard}
          rootProps={{
            onPointerMove: (e) => setSide(sideOf(e, e.currentTarget)),
            onPointerLeave: () => setSide(null),
          }}
        />
        <WhoHasChips hikerId={lifted.hikerId} />
        <span className={styles.sideLight} data-at="left" aria-hidden="true" />
        <span className={styles.sideLight} data-at="right" aria-hidden="true" />
        <span className={styles.turnArrow} data-at="left" aria-hidden="true">
          <Glyph path={TURN_LEFT} size={22} color="#2b2520" strokeWidth={2.6} />
        </span>
        <span className={styles.turnArrow} data-at="right" aria-hidden="true">
          <Glyph path={TURN_RIGHT} size={22} color="#2b2520" strokeWidth={2.6} />
        </span>
      </div>
      {!leaving && phonePanel && (
        <PanelSlot
          render={phonePanel}
          ctl={{
            turn: turnBy,
            close: () => putBack(),
            add: () => putBack(onAdd()),
            takeOut: () => putBack(onTakeOut()),
          }}
        />
      )}
      {!leaving && !phonePanel && (
        <div
          ref={rowRef}
          className={styles.turnButtons}
          style={
            {
              top: middle.y + CARD_H * (middle.w / CARD_W) + 16,
              '--row': `${L.button.rowPx}px`,
            } as CSSProperties
          }
        >
          <TurnButton onClick={() => turnBy(-1)}>◂ TURN</TurnButton>
          <PartyButton
            button={button}
            minWidth={L.button.minWidthPx}
            onAdd={() => putBack(onAdd())}
            onTakeOut={() => putBack(onTakeOut())}
          />
          <TurnButton onClick={() => turnBy(1)}>TURN ▸</TurnButton>
        </div>
      )}
    </>
  );
}

/** Was this focused with the keyboard? (False where the browser can't tell.) */
function keyboardFocus(el: Element): boolean {
  try {
    return el.matches(':focus-visible');
  } catch {
    return false;
  }
}

/** The turning arrows (↶ and ↷), the prototype's. */
const TURN_LEFT = 'M9 7H5V3M5 7a8 8 0 1 1 -1 7';
const TURN_RIGHT = 'M15 7h4V3M19 7a8 8 0 1 0 1 7';

function TurnButton({ onClick, children }: { onClick(): void; children: ReactNode }) {
  return (
    <button type="button" className={styles.turn} data-sound="none" onClick={onClick}>
      {children}
    </button>
  );
}

export function Spot({
  index,
  colorId,
  ownedColors,
  onPickColor,
  onColorShop,
  hikerId,
  dragging,
  leaving,
  hovered,
  dropProps,
  onRemove,
  start,
  sweep,
  onPickStart,
  up,
  onLift,
  tag,
  theirs = null,
}: {
  index: number;
  /** Pass and play (72, section 2): the spot's player tag, in place of its color tag. */
  tag?: ReactNode;
  /** Online (87, section 3): another player's spot, by name, only to look at ('': nobody's). */
  theirs?: string | null;
  /** The spot's player color (19.3). */
  colorId: PlayerColorId;
  ownedColors: readonly PlayerColorId[];
  onPickColor(id: PlayerColorId): void;
  onColorShop?: () => void;
  /** Just dropped here: the shine sweeps across it. */
  sweep: boolean;
  hikerId: string | null;
  /** Lifted to the middle: its card's place stays empty. */
  up: boolean;
  onLift(): void;
  /** The tree whose Tier 1 this hiker starts with (Phase 10.7). */
  start: string | undefined;
  onPickStart(tree: string): void;
  /** A card is being dragged: every spot glows. */
  dragging: boolean;
  /** This spot's hiker is the one being dragged. */
  leaving: boolean;
  hovered: boolean;
  dropProps: ReturnType<ReturnType<typeof useDrop>['props']>;
  onRemove(): void;
}) {
  const color = playerColor(colorId).shade;
  const data = hikerId ? cardFor(hikerId) : undefined;
  const phone = useIsPhone();
  const mine = theirs === null;
  const drag = useDrag(
    hikerId && mine ? { kind: 'pick', hikerId, spot: index } : null,
    hikerId && mine ? <SelectGhost hikerId={hikerId} start={start} /> : null,
  );
  // An empty box on the settings board is no spot at all (87, section 3.1).
  if (theirs === '') return null;
  return (
    <div
      className={styles.spot}
      style={{ '--c': color, '--theirs': BALANCE.online.theirOpacity } as CSSProperties}
      // A chosen card and its color keep moving with Lighter effects on (68, section 3).
      data-keep-moving={mine ? '' : undefined}
      data-glow={(dragging && mine) || undefined}
      data-full={!!data || undefined}
      data-theirs={!mine || undefined}
      // Where ADD TO PARTY's card lands before the spot's own card is drawn (69, section 2).
      data-spot={index}
      data-leaving={leaving || undefined}
      aria-label={data ? `Hiker ${index + 1}: ${data.name}` : `Hiker ${index + 1}: empty`}
      {...dropProps}
      {...drag}
    >
      {/* An animated color moves round the spot (19.5). */}
      <PlayerEdge colorId={colorId} width={3} radius={16} />
      {tag ?? (
        <SpotColorTag
          index={index}
          colorId={colorId}
          owned={ownedColors}
          onPick={onPickColor}
          onShop={onColorShop}
        />
      )}
      {data ? (
        <div
          className={styles.spotBody}
          data-lift-key={`spot-${index}`}
          data-up={up || undefined}
          data-sweep={sweep || undefined}
        >
          <HikerCard
            hikerId={data.id}
            scale={SPOT_SCALE}
            art="list"
            noFlip
            {...(mine ? { onPress: onLift } : {})}
            className={styles.spotCard}
            tips
            {...(data.trees && mine ? { pick: { start, onPick: onPickStart, urge: true } } : {})}
            {...(!mine && start ? { start } : {})}
          />
          {mine && (
            <button
              type="button"
              className={styles.removeButton}
              aria-label={`Take ${data.name} out of the party`}
              title="Take out of the party"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={onRemove}
            >
              <Icon name="x" size={14} strokeWidth={3} />
            </button>
          )}
          {data.trees && !start && mine && (
            <span className={styles.pickHint}>PICK A STARTING TRAIT</span>
          )}
        </div>
      ) : mine ? (
        <div className={styles.empty}>
          <span className={styles.plus}>
            <Icon name="plus" size={24} strokeWidth={2.6} />
          </span>
          {emptySpotWords(phone)}
        </div>
      ) : (
        <div className={styles.empty}>{theirEmpty(theirs)}</div>
      )}
      {hovered && <div className={styles.dropHere}>{data ? 'DROP TO SWAP' : 'DROP TO ADD'}</div>}
    </div>
  );
}
