import { useEffect, useState } from 'react';
import { audio, sfx } from './audio/engine';
import { music } from './audio/musicPlayer';
import { useAmbience } from './audio/useAmbience';
import { useMusic } from './audio/useMusic';
import { useLandAhead } from './ui/map/illustrated/landAhead';
import { usePackingLook } from './ui/packing/packingSettings';
import { DEFAULT_PARTY } from './content/roster';
import { TEST_HIKERS } from './content/testHikers';
import { BALANCE } from './config/balance';
import { isOnline, type PlayerIndex } from './engine/coop';
import { createGame, isHikeOver, type HikerSetup, type NewGameOptions } from './engine';
import { kitPicksFor } from './config/difficulty';
import { autoPack } from './packing/logic';
import { newOnlinePacking } from './packing/online';
import { seatsFor } from './packing/seats';
import { gameStore, passStore, useGame, usePasses } from './ui/app/gameStore';
import { useReducedMotion } from './ui/app/useReducedMotion';
import { dailyPicks, type SlotIndex, type SlotPlace, type TrailPass } from './store/passes';
import { dailyFor, dailyState } from './store/daily';
import { todayKey } from './store/dailyDay';
import { dailySetups, dailyStarts } from './ui/daily/dailyStart';
import { triesToday } from './ui/daily/dailyWords';
import { WhiteFlash } from './ui/menu/WhiteFlash';
import { whiteFlash } from './ui/menu/flashStore';
import { menuReady, preloadMenu } from './ui/menu/menuMaps';
import type { LevelPick } from './ui/levels/howHard';
import { MenuScreen } from './ui/menu/MenuScreen';
import type { MenuWindow } from './ui/menu/menuFlow';
import { WhosHiking } from './ui/who/WhosHiking';
import { coopStart, coopUnlocks, firstColors } from './ui/coop/coopSetup';
import { switchAt } from './ui/who/whoTimeline';
import { useHash } from './ui/app/useHash';
import { DebugItems } from './ui/debug/DebugItems';
import { GreenSheet } from './ui/debug/GreenSheet';
import { DebugBooklet } from './ui/debug/DebugBooklet';
import { DebugCards } from './ui/debug/DebugCards';
import { DebugChallenges } from './ui/debug/DebugChallenges';
import { ConditionsMockup } from './ui/mockup/ConditionsMockup';
import { JumpscareMockup } from './ui/mockup/JumpscareMockup';
import { CraftingMockup } from './ui/mockup/CraftingMockup';
import { StationExtrasMockup } from './ui/mockup/StationExtrasMockup';
import { HikerCardsMockup } from './ui/mockup/HikerCardsMockup';
import { GalleryMode } from './ui/gallery/GalleryMode';
import { HikerSelect, type Selection } from './ui/select/HikerSelect';
import { SelectStage } from './ui/select/SelectStage';
import { EMPTY_BUILDS } from './ui/select/teamBuilder';
import { selectionOf } from './ui/select/selection';
import { PackingOnline } from './ui/packing/PackingOnline';
import { PackingBackdrop, PackingScreen } from './ui/packing/PackingScreen';
import { preloadSheets } from './ui/packing/sheets';
import { useSkipPacking } from './ui/debug/testingSettings';
import { DebugMap } from './ui/debug/DebugMap';
import { DebugPanel } from './ui/debug/DebugPanel';
import { SelectDebugPanel } from './ui/debug/SelectDebugPanel';
import { SelectBackground } from './ui/select/background/SelectBackground';
import { TestHikerPicker } from './ui/debug/DebugTraits';
import { debugEnabled } from './ui/debug/debugEnabled';
import { GameScreen } from './ui/game/GameScreen';
import { Stage } from './ui/stage/Stage';
import { DebugMinigame } from './ui/debug/DebugMinigame';
import { formatRoomCode } from './net/roomCode';
import {
  onlineStore,
  useCalled,
  useGalGame,
  useIsHost,
  useJoinedHike,
  usePackingKey,
  useResumeSlot,
} from './ui/online/onlineStore';
import { resumeAction } from './ui/online/onlineHike';
import { forgetWayBack, keepWayBack } from './ui/online/wayBack';
import { cardOf, unlockedOf } from './ui/together/togetherState';
import type { OnlineReopen } from './ui/menu/menuFlow';
import { PlayTogether } from './ui/together/PlayTogether';
import { closeTogether, isTogetherHash, openTogether } from './ui/together/togetherRoute';
import { ShopBackground } from './ui/shop/ShopBackground';
import { TradingPost } from './ui/shop/TradingPost';
import type { CosmeticCategory } from './ui/shop/shopWords';
import { ownedColors, passColors } from './store/playerColors';
import { Spotlight } from './ui/transition/Spotlight';
import { spotlight } from './ui/transition/transition';
import { deviceFromThisUrl, isPhone } from './ui/app/device';
import { DevicePick } from './ui/device/DevicePick';
import { HomeScreenTip } from './ui/device/HomeScreenTip';
import { homeTipDue } from './ui/device/homeTip';
import { TurnSideways } from './ui/device/TurnSideways';
import { useSidewaysPage } from './ui/device/sideways';
import { usePhonePage } from './ui/device/usePhonePage';
import { useLighterPage } from './ui/device/lighterPage';
import { busyGuard, slotToReopen } from './ui/app/busyMarker';
import { crumbs } from './ui/app/crumbs';
import { musicHold } from './ui/app/musicHoldApp';

const randomSeed = () => Math.floor(Math.random() * 2 ** 31);

/** The room's code, kept with its hike so it can open again (87-online-co-op.md, section 7). */
const roomOf = (): { room?: string } => {
  const code = onlineStore.get()?.get().code;
  return code ? { room: formatRoomCode(code) } : {};
};

/** The open hike is an online one of this pass's: its room opens again, with its code (87, section 7). */
const openRoomAgain = (pass: TrailPass | null) => {
  const state = gameStore.getState();
  if (!pass || !state?.coop || !isOnline(state) || isHikeOver(state)) return;
  onlineStore.reopen(state.coop, {
    ...cardOf(pass),
    unlocked: unlockedOf(pass, debugEnabled()),
    pass: pass.id,
  });
};

/** The song while switching passes from the menu: 8 dB down (46, section 2.9). */
const SWITCH_DUCK = Math.pow(10, BALANCE.ui.who.duckWhenSwitching / 20);

/** Every full-screen change goes through the spotlight (35-ui-overhaul.md, section 10). */
const go = (change: () => void) => {
  spotlight({ change });
};

export function App() {
  usePhonePage();
  // The crash guard (68-hike-lag-and-crashes.md, section 5): the busy marker left behind is
  // read once, first thing, before any moment writes its own.
  const [recoveredMoment] = useState(() => busyGuard.recover());
  // Crash breadcrumbs (74, section 5.3): where the last session was, if it ended suddenly.
  const [suddenCrumb] = useState(() => crumbs.recover());
  // That hike's music waits when it reopens (75-phone-memory-for-real.md, section 6).
  useState(() => musicHold.arm({ crumb: suddenCrumb, marker: recoveredMoment }));
  // How are you playing? (60-phone-controls.md, section 1): asked every launch,
  // unless the URL already says (`?device=phone`, for testing).
  const [picked, setPicked] = useState(() => deviceFromThisUrl() !== null);
  // PLAY SIDEWAYS ANYWAY (63-phone-patch.md, section 16): held upright with it on,
  // the whole page is drawn turned (not over the pick itself).
  useSidewaysPage(picked);
  // The Safari tip (section 4), as Phone mode starts: once a launch at most.
  const [tip, setTip] = useState(() => picked && homeTipDue(isPhone()));
  return (
    <>
      <Screens
        devicePicked={picked}
        onDevicePicked={() => {
          setPicked(true);
          setTip(homeTipDue(isPhone()));
        }}
      />
      <Spotlight />
      <WhiteFlash />
      {tip && <HomeScreenTip onClose={() => setTip(false)} />}
      {/* Phone mode held upright: turn sideways (section 3), or play sideways anyway. Not over the pick itself. */}
      {picked && <TurnSideways />}
    </>
  );
}

function Screens({
  devicePicked,
  onDevicePicked,
}: {
  devicePicked: boolean;
  onDevicePicked(): void;
}) {
  const hash = useHash();
  const game = useGame();
  const { active, list: passList } = usePasses();
  const reduced = useReducedMotion();
  // Who's Hiking is the first screen, every launch (46-menu-and-trail-passes.md, section 2.1).
  // The Minigame Gallery is a screen of its own (50-gallery-mode-fixes-and-new-looks.md, section 1.1).
  // The Trading Post too (55-medium-fixes-caps-and-the-shop.md, section 10.1).
  const [screen, setScreen] = useState<
    'who' | 'who2' | 'menu' | 'select' | 'pack' | 'game' | 'minigames' | 'shop'
  >('who');
  // The breadcrumbs follow the screen; in a hike, the game screen says trail or station.
  useEffect(() => {
    if (screen !== 'game') crumbs.screen(screen);
  }, [screen]);
  /** Pass and play (72, section 1.2): player 2's pass, once picked. */
  const [coopP2, setCoopP2] = useState<string | null>(null);
  const partner = coopP2 ? (passList.passes.find((p) => p.id === coopP2) ?? null) : null;
  /** Who's Hiking fades up from black at launch, not when coming back to it. */
  const [whoFadeIn, setWhoFadeIn] = useState(true);
  /** The slot a new hike goes in (section 3.2): its old save goes only when the new hike starts. */
  const [newSlot, setNewSlot] = useState<SlotPlace | null>(null);
  /**
   * The menu makes its entrance the first time, in from Who's Hiking; after
   * that (SWITCH PASS, or back from a hike) it's already settled (4.7, 2.9).
   */
  const [menuIntro, setMenuIntro] = useState(true);
  /** Where EXIT leaves the Trading Post for: the menu, or Hiker Select's GO TO THE SHOP (55, section 12). */
  const [shopFrom, setShopFrom] = useState<'menu' | 'select'>('menu');
  /** Hiker Select's MORE IN THE SHOP ▸ opens the Cosmetics tab on PLAYER COLORS (56, section 19.3). */
  const [shopCosmetic, setShopCosmetic] = useState<CosmeticCategory | null>(null);
  /** Hiker select's spots, kept while packing (and shopping) so Back returns to the same party. */
  const [selection, setSelection] = useState<Selection | null>(null);
  /** The packing screen's run (27-packing-screen.md): its seed, hikers and level. */
  const [packing, setPacking] = useState<{
    seed: number;
    hikers: readonly HikerSetup[];
    level: LevelPick | null;
    /** Online: the room's packing (87, section 3.2), by its key. */
    room?: string;
  } | null>(null);
  /**
   * The new hike's level and length, picked on How Hard? (54-difficulty-storm-
   * and-food.md, section 5), carried through hiker select and packing.
   */
  const [level, setLevel] = useState<LevelPick | null>(null);
  /** How Hard?'s slot when the menu opens on it (an end screen's New hike). */
  const [menuSlot, setMenuSlot] = useState<SlotIndex | null>(null);
  const skipPacking = useSkipPacking();
  const packingLook = usePackingLook();
  /** Just in from the title or packing: the hike opens on its loading screen. */
  const [entering, setEntering] = useState(false);
  /** The menu's window when it opens (once: the next visit opens on none). */
  const [menuStart, setMenuStart] = useState<MenuWindow>(null);
  // Lighter effects hold the page's loops still (68-hike-lag-and-crashes.md, section 3), but not
  // in the Trading Post, where players look at animated colors and covers before buying.
  useLighterPage(screen === 'shop');
  // The menu sets its biome's ambience, and the game screen its own; Who's Hiking has none (46, section 7).
  useAmbience(screen === 'menu' || (screen === 'game' && game) ? null : { place: 'none' });

  // The hike's map is drawn from the moment there's a hike (97, section 1.2).
  useLandAhead();

  // The screen's music (32-audio-system.md, section 5); the hike and minigames set their own.
  // The menu plays its song (45-biome-songs.md); Who's Hiking at launch plays none, and from
  // the menu keeps the song, 8 dB down (46, sections 2.9 and 7).
  const switching = screen === 'who' && !whoFadeIn;
  useMusic(
    screen === 'menu' || switching
      ? { place: 'title' }
      : screen === 'select'
        ? { place: 'select' }
        : screen === 'pack'
          ? { place: 'packing', look: packingLook }
          : screen === 'shop'
            ? { place: 'shop' }
            : null,
  );
  useEffect(() => {
    if (switching) audio.duck('music', 'whosHiking', SWITCH_DUCK, 0.5);
  }, [switching]);
  // While Who's Hiking is up: the menu's first map still loads.
  useEffect(() => {
    if (screen === 'who') preloadMenu();
    // While hiker select is up: the packing machine's sheets load (59, section 7).
    if (screen === 'select') preloadSheets();
  }, [screen]);
  // Back on the menu: this device leaves its room (87), unless the room's screens are up over it.
  useEffect(() => {
    if ((screen === 'menu' || screen === 'who') && !isTogetherHash(window.location.hash)) {
      onlineStore.close();
    }
  }, [screen]);
  /**
   * An online hike joined (87-online-co-op.md, section 5): it opens here when
   * the host's arrives, wherever this device was in the room's screens. This
   * pass keeps the room's code for a day, sees what's in the hike, and gets
   * it at its end.
   */
  const joined = useJoinedHike();
  const passId = active?.id ?? null;
  /**
   * CONTINUE HIKE at the Trailhead (93-co-op-continue-and-resume.md, section
   * 2.4), on the host's device: the saved hike opens with everyone in the
   * room in its places, and they all get it. No Hiker Select or packing.
   */
  const resuming = useResumeSlot();
  useEffect(() => {
    const room = onlineStore.get()?.get();
    if (resuming === null || !active || !room?.code) return;
    gameStore.open(active.id, resuming as SlotIndex);
    const went = gameStore.dispatch(resumeAction(room, active.id, formatRoomCode(room.code)));
    // (A slot that changed under it: nothing to play, so the room closes.)
    if (went.ok) onlineStore.startHike();
    else gameStore.close();
    go(() => {
      if (isTogetherHash(window.location.hash)) closeTogether();
      setMenuIntro(false);
      setMenuStart(null);
      setPacking(null);
      setSelection(null);
      setEntering(went.ok);
      setScreen(went.ok ? 'game' : 'menu');
    });
    // As the host presses it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resuming]);
  useEffect(() => {
    if (!joined) return;
    go(() => {
      if (isTogetherHash(window.location.hash)) closeTogether();
      setMenuIntro(false);
      setMenuStart(null);
      setPacking(null);
      setSelection(null);
      setEntering(true);
      setScreen('game');
    });
  }, [joined]);
  /**
   * The Gallery with friends (88-minigames-online.md, section 8): the lobby's
   * GALLERY goes to the Minigame Gallery with the link still up; so does
   * everyone else in the room once someone starts a game there. Leaving it is
   * the lobby again, and so is the host's START HIKE.
   */
  const [galleryStart, setGalleryStart] = useState<'pick' | 'games'>('pick');
  const toFriends = (start: 'pick' | 'games') => {
    onlineStore.gallery.here(true);
    go(() => {
      if (isTogetherHash(window.location.hash)) closeTogether();
      setMenuIntro(false);
      setGalleryStart(start);
      setScreen('minigames');
    });
  };
  const backToRoom = () =>
    go(() => {
      openTogether();
      setMenuIntro(false);
      setMenuStart(null);
      setScreen('menu');
      onlineStore.gallery.here(false);
    });
  /**
   * Packing online (87-online-co-op.md, section 3.2): a joiner's screen opens
   * when the host's does. It ends in the hike (above), or back at the room's
   * screens: Hiker Select again, or the link is lost.
   */
  const packingKey = usePackingKey();
  const hosting = useIsHost();
  useEffect(() => {
    if (packingKey && !hosting) {
      // From here on a lost player can come back in, so this device keeps the code.
      const code = onlineStore.get()?.get().code;
      if (passId && code) keepWayBack(passId, formatRoomCode(code));
      go(() => {
        if (isTogetherHash(window.location.hash)) closeTogether();
        setMenuIntro(false);
        setMenuStart(null);
        setPacking({ seed: 0, hikers: [], level: null, room: packingKey });
        setScreen('pack');
      });
    } else if (!packingKey && packing?.room && packing.level === null && !joined) {
      backToRoom();
    }
    // As it opens and ends.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [packingKey]);
  const friendsGame = !!useGalGame();
  const called = useCalled();
  useEffect(() => {
    if (friendsGame && screen !== 'minigames') toFriends('games');
    // As a game starts: this device may be in the lobby.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [friendsGame]);
  useEffect(() => {
    if (called && screen === 'minigames') backToRoom();
    // As the host starts a hike.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [called]);
  useEffect(() => {
    const room = onlineStore.get()?.get();
    if (!joined || !passId || !room) return;
    if (room.code) keepWayBack(passId, formatRoomCode(room.code));
    const me = room.mySeat as PlayerIndex;
    const see = () => {
      const hike = gameStore.online.get();
      if (!hike) return;
      const left = !!hike.coop?.left?.includes(me);
      passStore.sawOnline(passId, hike, me, left);
      if (left || isHikeOver(hike)) forgetWayBack(passId);
    };
    see();
    return gameStore.listen(see);
  }, [joined, passId]);
  /**
   * The crash guard (68-hike-lag-and-crashes.md, section 5; Wyatt, Dec 14): the page
   * closed during a heavy moment in a hike, so after the device pick that hike opens by
   * itself, as Continue opens it (its loading screen), skipping Who's Hiking and the menu.
   * Once a visit; anything that doesn't check out starts as usual.
   */
  const reopenAfterCrash = (through: (change: () => void) => void) => {
    const at = slotToReopen(busyGuard.takeReopen(), passStore.getSnapshot().list, (id, slot) =>
      passStore.peekSlot(id, slot),
    );
    if (!at) return;
    through(() => {
      passStore.pick(at.passId);
      gameStore.open(at.passId, at.slot);
      // An online hike's room opens again with it, so the others can come back (87, section 7).
      openRoomAgain(passStore.getSnapshot().active);
      setEntering(true);
      setMenuStart(null);
      setScreen('game');
    });
  };
  /** How are you playing?'s pick: a hike the game closed on opens at once, on its loading screen. */
  const pickedDevice = () => {
    onDevicePicked();
    reopenAfterCrash((change) => change());
  };
  // The device already picked at launch (`?device=` in the URL): through the spotlight.
  useEffect(() => {
    if (devicePicked) reopenAfterCrash(go);
    // Once, at launch; after the pick, the pick's own press does it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (hash.startsWith('#debug-map')) return <DebugMap hash={hash} />;
  if (hash.startsWith('#debug-cards') && debugEnabled()) return <DebugCards />;
  if (hash.startsWith('#debug-items') && debugEnabled()) return <DebugItems />;
  if (hash.startsWith('#debug-booklet') && debugEnabled()) return <DebugBooklet hash={hash} />;
  if (hash.startsWith('#debug-green-sheet') && debugEnabled()) return <GreenSheet />;
  if (hash.startsWith('#debug-challenges') && debugEnabled()) return <DebugChallenges />;
  if (hash.startsWith('#debug-minigame') && debugEnabled()) return <DebugMinigame hash={hash} />;
  if (hash.startsWith('#mockup-conditions') && debugEnabled()) return <ConditionsMockup />;
  if (hash.startsWith('#mockup-jumpscare') && debugEnabled()) return <JumpscareMockup />;
  if (hash.startsWith('#mockup-crafting') && debugEnabled()) return <CraftingMockup />;
  if (hash.startsWith('#mockup-station-extras') && debugEnabled()) return <StationExtrasMockup />;
  if (hash.startsWith('#mockup-hiker-cards') && debugEnabled()) return <HikerCardsMockup />;

  /**
   * A new hike starts in its slot (section 3.2): the chosen one, else the open
   * one, else Slot 1 (the debug hikes). The slot's old save goes now.
   */
  const startNew = (
    seed = randomSeed(),
    hikers: readonly HikerSetup[] = DEFAULT_PARTY,
    packed?: NewGameOptions['packed'],
    picked: LevelPick | null = null,
  ) => {
    // A daily's try goes in the pass's daily slot (74, section 4.6).
    const slot = picked?.daily
      ? 'daily'
      : (picked?.online?.slot ?? newSlot ?? gameStore.where()?.slot ?? 0);
    if (active) gameStore.open(active.id, slot);
    // A hike without a level (the dev test hikes) is today's: 3 biomes of 5 rows, Medium's dials.
    gameStore.newGame(
      createGame({
        seed,
        hikers,
        ...(packed ? { packed } : {}),
        ...(picked ? { difficulty: picked.difficulty, length: picked.length } : {}),
        // Pass and play (72): the two players, each in the color their hikers wear.
        ...(picked?.coop && active
          ? { coop: coopStart(active, picked.coop, hikers, partner) }
          : {}),
        // Online co-op (87, section 3): everyone in the room, the host first.
        ...(picked?.online
          ? {
              coop: {
                players: picked.online.players,
                order: 'normal',
                mode: 'online',
                ...roomOf(),
                ...(picked.online.timer ? { timer: picked.online.timer } : {}),
              },
            }
          : {}),
        // A Custom hike (56, section 9.1): its rules, and the preset's name when one was loaded.
        ...(picked?.custom
          ? {
              custom: picked.custom.rules,
              ...(picked.custom.preset ? { customPreset: picked.custom.preset } : {}),
            }
          : {}),
        // The Daily Challenge (74, section 4.6): a Custom hike underneath, with its own rules.
        ...(picked?.daily ? { daily: picked.daily } : {}),
      }),
    );
    // An online hike: everyone in the room gets it.
    if (picked?.online) onlineStore.startHike();
    sfx('hike.start');
    setNewSlot(null);
    setLevel(null);
    // Packing → the hike's loading screen → the map.
    go(() => {
      if (picked?.online) closeTogether();
      setPacking(null);
      setSelection(null);
      setEntering(true);
      setMenuStart(null);
      setScreen('game');
    });
  };
  /** Hiker select's Start: the party packs for the hike (Testing → Skip packing: at random). */
  const pack = (
    hikers: readonly HikerSetup[],
    picked: LevelPick | null = level,
    seed = randomSeed(),
  ) => {
    if (skipPacking) {
      const kit = picked ? { kit: kitPicksFor(picked.difficulty, picked.custom?.rules) } : {};
      startNew(
        seed,
        hikers,
        autoPack({ seed, seats: seatsFor(seed, hikers, picked?.custom?.rules), ...kit }),
        picked,
      );
    } else {
      // Online everyone packs their own hikers, each on their own device (87, section 3.2).
      const table = picked?.online && onlineStore.packing();
      if (picked?.online && table) {
        table.start(
          newOnlinePacking({
            seed,
            seats: seatsFor(seed, hikers, picked.custom?.rules),
            kit: kitPicksFor(picked.difficulty, picked.custom?.rules),
            playerOf: hikers.map((h) => h.player ?? 0),
            players: picked.online.players.length,
          }),
        );
      }
      go(() => {
        // An online hike starts from the room's screens (87, section 3), which the room outlives.
        if (picked?.online) closeTogether();
        setPacking({ seed, hikers, level: picked, ...(table ? { room: table.key() } : {}) });
        setScreen('pack');
      });
    }
  };
  /**
   * The Daily Challenge's Start (74, section 4.10): today's daily for this
   * pass, straight to packing (no Hiker Select or How Hard?), on the day's
   * seed so every try has the same trail. Its try number is today's next.
   */
  const startDaily = (dayKey: string) => {
    if (!active) return;
    const tryNo = triesToday(active, dayKey) + 1;
    const daily = dailyFor(
      dayKey,
      { unlocked: active.record.unlocked, dev: debugEnabled() },
      tryNo,
    );
    // Each hiker's path (76, section 1.4): the theme's class, the pass's pick or the try's roll.
    const starts = dailyStarts(daily, dailyPicks(active, dayKey), tryNo);
    setMenuStart(null);
    pack(
      dailySetups(daily, starts, passColors(active)),
      {
        difficulty: 'medium',
        length: 'normal',
        custom: { rules: daily.rules, preset: null },
        daily: dailyState(daily, tryNo, starts),
      },
      daily.seed,
    );
  };
  /** Hiker select for a new hike in this slot. */
  const toSelect = (slot: SlotIndex | null, picked: Selection | null = null) =>
    go(() => {
      setNewSlot(slot);
      setSelection(picked);
      setMenuStart(null);
      setScreen('select');
    });
  /**
   * The end screens' New hike: How Hard? for the same slot (46, section 1.1;
   * 54, section 5.1), over the menu, then hiker select.
   */
  const newHikeHere = () => {
    const slot = gameStore.where()?.slot ?? null;
    // A daily's NEW HIKE: the Daily Challenge window again (74, section 4.10).
    if (slot === 'daily' || game?.daily) {
      go(() => {
        setMenuIntro(false);
        setPacking(null);
        setMenuSlot(null);
        setMenuStart('daily');
        setScreen('menu');
      });
      return;
    }
    if (slot === null) {
      toSelect(null);
      return;
    }
    go(() => {
      setMenuIntro(false);
      setPacking(null);
      setMenuSlot(slot);
      // A Custom hike's NEW HIKE opens the Custom Hike window again (56, section 1).
      setMenuStart(game?.custom ? 'custom' : 'howHard');
      setScreen('menu');
    });
  };
  /**
   * Hike Abandoned's TRY AGAIN: hiker select with the same party and their
   * starts (43, section 13), on the same level and length (Claude's call).
   */
  const tryAgain = () => {
    // A daily tries again: today's daily, a new try (an earlier day's: today's).
    if (game?.daily) {
      startDaily(todayKey(new Date()));
      return;
    }
    // A Custom hike tries again with the same rules (Claude's call).
    setLevel(
      game
        ? {
            difficulty: game.difficulty ?? 'medium',
            length: game.length,
            ...(game.custom
              ? { custom: { rules: game.custom, preset: game.customPreset ?? null } }
              : {}),
          }
        : null,
    );
    const at = gameStore.where()?.slot ?? null;
    toSelect(at === 'daily' ? null : at, game ? selectionOf(game.hikers) : null);
  };
  /** New stamps!'s See stamps (74, section 3.10): the menu, on the Gallery's STAMPS. */
  const seeStamps = () =>
    go(() => {
      setMenuIntro(false);
      setPacking(null);
      setMenuStart('gallery');
      setMenuSlot(null);
      setScreen('menu');
    });
  /** Back to the menu from a hike, hiker select, packing or the Minigame Gallery: already settled. */
  const toMenu = () =>
    go(() => {
      setMenuIntro(false);
      setPacking(null);
      setMenuStart(null);
      setMenuSlot(null);
      setScreen('menu');
    });
  /**
   * A pass is picked on Who's Hiking: the menu song starts decoding, and the
   * white flash opens onto the menu as it starts (section 2.6).
   */
  const picked = (id: string, t0: number) => {
    passStore.pick(id);
    music.preload('title');
    whiteFlash.start({
      t0,
      reduced,
      ready: menuReady,
      onSwitch: () => {
        gameStore.close();
        // Under the white, the song comes back up to full over 1 s.
        audio.duck('music', 'whosHiking', 1, 1);
        setScreen('menu');
      },
    });
  };
  /** Continue: the slot opens on its loading screen (a finished hike, straight onto its end). */
  const continueSlot = (slot: SlotPlace, online?: OnlineReopen) => {
    if (!active) return;
    const peek = passStore.peekSlot(active.id, slot);
    go(() => {
      gameStore.open(active.id, slot);
      // An online hike (87, section 7): without the others, or its room open again for them.
      if (online === 'alone') gameStore.dispatch({ type: 'playOnAlone' });
      else if (online === 'wait') openRoomAgain(active);
      setEntering(peek.ok && !isHikeOver(peek.state));
      setMenuStart(null);
      setScreen('game');
    });
  };
  /**
   * CASH OUT in the slots window (95-injuries-and-cash-out.md, section 3): the hike
   * ends where it is, then opens straight onto its end, as a finished one does.
   */
  const cashOutSlot = (slot: SlotPlace) => {
    if (!active) return;
    go(() => {
      gameStore.open(active.id, slot);
      gameStore.dispatch({ type: 'cashOut' });
      setEntering(false);
      setMenuStart(null);
      setScreen('game');
    });
  };
  /** SWITCH PASS: back to Who's Hiking, without the fade up from black. */
  const switchPass = () =>
    go(() => {
      setWhoFadeIn(false);
      setMenuIntro(false);
      setMenuStart(null);
      setScreen('who');
    });
  /** Dev only: a hike with test hikers (Phase 10a). */
  const testHikers = (ids: string[]) =>
    ids.flatMap((id) => TEST_HIKERS.find((h) => h.id === id) ?? []);

  // Play Together (61-play-together-test.md; 87-online-co-op.md, section 3): from the menu's
  // Multiplayer, for a pass that's picked (debug opens it without one). A hike that's up
  // stays up. After what starts a hike: the host's starts from here.
  if (isTogetherHash(hash) && (debugEnabled() || (devicePicked && active)) && screen !== 'game')
    return (
      <PlayTogether
        hash={hash}
        onClose={closeTogether}
        onHike={({ hikers, level: picked }) => {
          setLevel(picked);
          pack(hikers, picked);
        }}
        onGallery={() => toFriends('pick')}
      />
    );

  // How are you playing? (60, section 1): first, every launch, before Who's Hiking and its deal.
  if (!devicePicked) return <DevicePick onPicked={pickedDevice} />;

  if (screen === 'game' && game) {
    return (
      <>
        <GameScreen
          key={game.seed}
          state={game}
          onQuit={toMenu}
          onNewHike={newHikeHere}
          onTryAgain={tryAgain}
          onSeeStamps={seeStamps}
          entering={entering}
        />
        {debugEnabled() && (
          <DebugPanel
            state={game}
            onQuit={toMenu}
            onNewGame={startNew}
            onNewTestHike={(ids) => startNew(randomSeed(), testHikers(ids))}
          />
        )}
      </>
    );
  }

  // Who's Hiking? (section 2): first thing at launch, and from SWITCH PASS.
  if (screen === 'who' || !active) {
    return (
      <Stage backdrop={<SelectBackground preset="who" />}>
        <WhosHiking key={whoFadeIn ? 'launch' : 'again'} fadeIn={whoFadeIn} onPicked={picked} />
      </Stage>
    );
  }

  // Pass and play's player 2 (72-pass-and-play.md, section 1.2): Who's Hiking? without
  // player 1's pass; the stamp, then How do you take turns? over the menu.
  if (screen === 'who2') {
    return (
      <Stage backdrop={<SelectBackground preset="who" />}>
        <WhosHiking
          key="player2"
          fadeIn={false}
          player2={{
            p1: active,
            onBack: () =>
              go(() => {
                setMenuIntro(false);
                setMenuStart('multi');
                setScreen('menu');
              }),
          }}
          onPicked={(id) => {
            setCoopP2(id);
            window.setTimeout(
              () =>
                go(() => {
                  setMenuIntro(false);
                  setMenuStart('coopTurns');
                  setScreen('menu');
                }),
              Math.max(0, switchAt(reduced) - 0.5) * 1000,
            );
          }}
        />
      </Stage>
    );
  }

  if (screen === 'select') {
    return (
      <>
        <SelectStage>
          <HikerSelect
            remembered={selection}
            keys={{
              // Character Keys (49, section 3; 55, section 12): this pass's unlocks and keys;
              // dev mode opens every Locked hiker.
              // Pass and play (74, section 1.3): a card is open when either pass has it.
              unlocked: coopUnlocks(active, level?.coop ? partner : null).either,
              dev: debugEnabled(),
              wallet: active?.keys ?? null,
              onUnlock: (id, key) => {
                if (active && key) passStore.unlockHiker(active.id, id, key);
              },
              onShop: (kept) =>
                go(() => {
                  setSelection(kept);
                  setShopFrom('select');
                  setShopCosmetic(null);
                  setScreen('shop');
                }),
            }}
            colors={{
              // Player colors (56, section 19.3): each spot's, kept on the pass.
              spots: passColors(active),
              owned: ownedColors(active).map((c) => c.id),
              onPick: (spot, id) => passStore.setSpotColor(active.id, spot, id),
              onShop: (kept) =>
                go(() => {
                  setSelection(kept);
                  setShopFrom('select');
                  setShopCosmetic('colors');
                  setScreen('shop');
                }),
            }}
            {...(level?.coop && partner && active
              ? {
                  coop: {
                    players: [
                      {
                        name: active.name,
                        colorId: firstColors(active, partner)[0],
                        owned: ownedColors(active).map((c) => c.id),
                        unlocked: active.record.unlocked,
                      },
                      {
                        name: partner.name,
                        colorId: firstColors(active, partner)[1],
                        owned: ownedColors(partner).map((c) => c.id),
                        unlocked: partner.record.unlocked,
                      },
                    ],
                  },
                }
              : {})}
            team={{
              // The Team Builder's CUSTOM lineups (49, section 4.2).
              builds: active?.record.teamBuilds ?? EMPTY_BUILDS,
              onSave: (builds) => active && passStore.setTeamBuilds(active.id, builds),
            }}
            onStart={(hikers, picked) => {
              setSelection(picked);
              pack(hikers);
            }}
            onBack={toMenu}
          />
        </SelectStage>
        {debugEnabled() && <SelectDebugPanel />}
      </>
    );
  }

  // Packing for the hike (Phase 10.9), between hiker select and the hike. Never saved.
  if (screen === 'pack' && packing?.room) {
    return (
      <Stage backdrop={<PackingBackdrop />}>
        <PackingOnline
          key={packing.room}
          onBack={() => {
            if (hosting) {
              // The room's Hiker Select again, for everyone.
              go(() => {
                setPacking(null);
                setMenuIntro(false);
                setMenuStart(null);
                onlineStore.get()?.select({ op: 'stage', stage: 'hikers' });
                openTogether();
                setScreen('menu');
              });
              return;
            }
            // Out of the room: the host packs for their hikers, and has them on the hike.
            onlineStore.packing()?.act({ do: 'leave' });
            onlineStore.get()?.act('leave');
          }}
          onTitle={() => {
            if (!hosting) onlineStore.packing()?.act({ do: 'leave' });
            toMenu();
          }}
          onDone={(packed) => startNew(packing.seed, packing.hikers, packed, packing.level)}
        />
      </Stage>
    );
  }
  if (screen === 'pack' && packing) {
    return (
      <Stage backdrop={<PackingBackdrop />}>
        <PackingScreen
          key={packing.seed}
          seed={packing.seed}
          hikers={packing.hikers}
          onBack={() =>
            // A daily skipped Hiker Select: its Back returns to the Daily Challenge window.
            packing.level?.daily
              ? go(() => {
                  setPacking(null);
                  setMenuIntro(false);
                  setMenuStart('daily');
                  setScreen('menu');
                })
              : go(() => {
                  setPacking(null);
                  setScreen('select');
                })
          }
          onTitle={() => {
            setSelection(null);
            toMenu();
          }}
          {...(packing.level
            ? { levelKit: kitPicksFor(packing.level.difficulty, packing.level.custom?.rules) }
            : {})}
          custom={packing.level?.custom?.rules}
          onDone={(packed) => startNew(packing.seed, packing.hikers, packed, packing.level)}
        />
      </Stage>
    );
  }

  // The Minigame Gallery's own mode (50, section 1.1): the menu (its map, wildlife and song) is
  // unmounted while it's up.
  if (screen === 'minigames') {
    return (
      <Stage backdrop={<SelectBackground />}>
        <GalleryMode
          pass={active}
          dev={debugEnabled()}
          start={galleryStart}
          onPicks={(ids) => passStore.setGalleryHikers(active.id, ids)}
          // With a room still open, it's the lobby again (88, section 8).
          onExit={() => (onlineStore.get() ? backToRoom() : toMenu())}
        />
      </Stage>
    );
  }

  // The Trading Post's own mode (55, section 10.1): the menu is unmounted while it's up.
  if (screen === 'shop') {
    return (
      <Stage backdrop={<ShopBackground />}>
        <TradingPost
          pass={active}
          {...(shopCosmetic ? { start: 'cosmetics' as const, cosmetic: shopCosmetic } : {})}
          onExit={shopFrom === 'select' ? () => go(() => setScreen('select')) : toMenu}
        />
      </Stage>
    );
  }

  // The menu: the trail map (46, sections 4–8).
  return (
    <Stage>
      <MenuScreen
        key={active.id}
        pass={active}
        intro={menuIntro}
        onContinue={continueSlot}
        onCashOut={cashOutSlot}
        onNewHike={(slot, picked) => {
          setLevel(picked ?? null);
          toSelect(slot);
        }}
        onSwitchPass={switchPass}
        // Pass and play (72, section 1).
        onPassAndPlay={() =>
          go(() => {
            setMenuIntro(false);
            setScreen('who2');
          })
        }
        partner={partner}
        onCoopBack={() =>
          go(() => {
            setMenuIntro(false);
            setScreen('who2');
          })
        }
        startWindow={menuStart}
        startSlot={menuSlot}
        onDaily={startDaily}
        onMinigames={() =>
          go(() => {
            setMenuIntro(false);
            setGalleryStart('pick');
            setScreen('minigames');
          })
        }
        onShop={() =>
          go(() => {
            setMenuIntro(false);
            setShopFrom('menu');
            setShopCosmetic(null);
            setScreen('shop');
          })
        }
        {...(debugEnabled()
          ? {
              testPicker: (
                <TestHikerPicker onStart={(ids) => startNew(randomSeed(), testHikers(ids))} />
              ),
            }
          : {})}
      />
    </Stage>
  );
}
