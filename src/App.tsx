import { useState } from 'react';
import { sfx } from './audio/engine';
import { useAmbience } from './audio/useAmbience';
import { useMusic } from './audio/useMusic';
import { usePackingLook } from './ui/packing/packingSettings';
import { DEFAULT_PARTY } from './content/roster';
import { TEST_HIKERS } from './content/testHikers';
import {
  createGame,
  isHikeOver,
  type HikerSetup,
  type LoadFailure,
  type NewGameOptions,
} from './engine';
import { autoPack } from './packing/logic';
import { seatsFor } from './packing/seats';
import { gameStore, passStore, useGame, usePasses } from './ui/app/gameStore';
import { useReducedMotion } from './ui/app/useReducedMotion';
import { SLOT_INDEXES, type SlotIndex, type TrailPass } from './store/passes';
import { WhiteFlash } from './ui/menu/WhiteFlash';
import { whiteFlash } from './ui/menu/flashStore';
import { WhosHiking } from './ui/who/WhosHiking';
import { useHash } from './ui/app/useHash';
import { DebugItems } from './ui/debug/DebugItems';
import { DebugCards } from './ui/debug/DebugCards';
import { DebugChallenges } from './ui/debug/DebugChallenges';
import { ConditionsMockup } from './ui/mockup/ConditionsMockup';
import { CraftingMockup } from './ui/mockup/CraftingMockup';
import { StationExtrasMockup } from './ui/mockup/StationExtrasMockup';
import { HikerCardsMockup } from './ui/mockup/HikerCardsMockup';
import { HikerSelect, type Selection } from './ui/select/HikerSelect';
import { selectionOf } from './ui/select/selection';
import { PackingBackdrop, PackingScreen } from './ui/packing/PackingScreen';
import { useSkipPacking } from './ui/debug/testingSettings';
import { DebugMap } from './ui/debug/DebugMap';
import { DebugPanel } from './ui/debug/DebugPanel';
import { SelectDebugPanel } from './ui/debug/SelectDebugPanel';
import { SelectBackground } from './ui/select/background/SelectBackground';
import { TestHikerPicker } from './ui/debug/DebugTraits';
import { debugEnabled } from './ui/debug/debugEnabled';
import { ConfirmDialog } from './ui/game/ConfirmDialog';
import { GameScreen } from './ui/game/GameScreen';
import { Stage } from './ui/stage/Stage';
import { describeSave, shortSave } from './ui/title/describeSave';
import { TitleScreen } from './ui/title/TitleScreen';
import { MinigameTesting } from './ui/minigames/MinigameTesting';
import { Spotlight } from './ui/transition/Spotlight';
import { spotlight } from './ui/transition/transition';

const randomSeed = () => Math.floor(Math.random() * 2 ** 31);

const NOTICES: Record<LoadFailure, string | null> = {
  empty: null,
  corrupt: 'Your saved hike couldn’t be read, so it can’t be continued. Start a new hike below.',
  tooNew: 'Your saved hike is from a newer version of the game. Reload the page to get it.',
  unsupported: 'This run is from an older version and can’t continue. Start a new hike below.',
};

/**
 * A new hike's slot (until the menu's Pick a Trail Slot): the first empty
 * one, else the first that's over or can't be read (replaced without
 * asking), else Slot 1, which asks first.
 */
function newHikeSlot(pass: TrailPass): { slot: SlotIndex; ask: boolean } {
  const empty = SLOT_INDEXES.find((i) => !passStore.peekSlot(pass.id, i).ok && !pass.slots[i]);
  if (empty !== undefined) return { slot: empty, ask: false };
  const done = SLOT_INDEXES.find((i) => {
    const peek = passStore.peekSlot(pass.id, i);
    return !peek.ok || isHikeOver(peek.state);
  });
  return done !== undefined ? { slot: done, ask: false } : { slot: 0, ask: true };
}

/** Every full-screen change goes through the spotlight (35-ui-overhaul.md, section 10). */
const go = (change: () => void) => {
  spotlight({ change });
};

export function App() {
  return (
    <>
      <Screens />
      <Spotlight />
      <WhiteFlash />
    </>
  );
}

function Screens() {
  const hash = useHash();
  const game = useGame();
  const { active } = usePasses();
  const reduced = useReducedMotion();
  // Who's Hiking is the first screen, every launch (46-menu-and-trail-passes.md, section 2.1).
  const [screen, setScreen] = useState<'who' | 'title' | 'select' | 'pack' | 'game' | 'minigames'>(
    'who',
  );
  /** Who's Hiking fades up from black at launch, not when coming back to it. */
  const [whoFadeIn, setWhoFadeIn] = useState(true);
  /** The slot a new hike goes in (section 3.2): its old save goes only when the new hike starts. */
  const [newSlot, setNewSlot] = useState<SlotIndex | null>(null);
  /** New Hike on a pass whose slots all hold hikes: "Replace this hike?" first. */
  const [asking, setAsking] = useState<SlotIndex | null>(null);
  /** Hiker select's spots, kept while packing so Back returns to the same party. */
  const [selection, setSelection] = useState<Selection | null>(null);
  /** The packing screen's run (27-packing-screen.md): its seed and hikers. */
  const [packing, setPacking] = useState<{ seed: number; hikers: readonly HikerSetup[] } | null>(
    null,
  );
  const skipPacking = useSkipPacking();
  const packingLook = usePackingLook();
  /** Just in from the title or packing: the hike opens on its loading screen. */
  const [entering, setEntering] = useState(false);
  // The title sets its own wildlife (41-phase-12d.md, section 7), and the game screen its own;
  // Who's Hiking has none (46, section 7).
  useAmbience(screen === 'title' || (screen === 'game' && game) ? null : { place: 'none' });

  // The screen's music (32-audio-system.md, section 5); the hike and minigames set their own.
  // The title plays the menu song, with its wildlife under it (45-biome-songs.md, section 4.2).
  useMusic(
    screen === 'title'
      ? { place: 'title' }
      : screen === 'select'
        ? { place: 'select' }
        : screen === 'pack'
          ? { place: 'packing', look: packingLook }
          : null,
  );

  if (hash.startsWith('#debug-map')) return <DebugMap hash={hash} />;
  if (hash.startsWith('#debug-cards') && debugEnabled()) return <DebugCards />;
  if (hash.startsWith('#debug-items') && debugEnabled()) return <DebugItems />;
  if (hash.startsWith('#debug-challenges') && debugEnabled()) return <DebugChallenges />;
  if (hash.startsWith('#mockup-conditions') && debugEnabled()) return <ConditionsMockup />;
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
  ) => {
    const slot = newSlot ?? gameStore.where()?.slot ?? 0;
    if (active) gameStore.open(active.id, slot);
    gameStore.newGame(createGame({ seed, hikers, ...(packed ? { packed } : {}) }));
    sfx('hike.start');
    setNewSlot(null);
    // Packing → the hike's loading screen → the map.
    go(() => {
      setPacking(null);
      setSelection(null);
      setEntering(true);
      setScreen('game');
    });
  };
  /** Hiker select's Start: the party packs for the hike (Testing → Skip packing: at random). */
  const pack = (hikers: readonly HikerSetup[]) => {
    const seed = randomSeed();
    if (skipPacking) startNew(seed, hikers, autoPack({ seed, seats: seatsFor(seed, hikers) }));
    else {
      go(() => {
        setPacking({ seed, hikers });
        setScreen('pack');
      });
    }
  };
  /** Hiker select for a new hike in this slot. */
  const toSelect = (slot: SlotIndex | null, picked: Selection | null = null) =>
    go(() => {
      setNewSlot(slot);
      setSelection(picked);
      setScreen('select');
    });
  /** The title's New Hike: the first empty slot, or asks to replace Slot 1. */
  const newHike = () => {
    if (!active) return;
    const { slot, ask } = newHikeSlot(active);
    if (ask) setAsking(slot);
    else toSelect(slot);
  };
  /** The end screens' New hike: hiker select for the same slot (46, section 1.1). */
  const newHikeHere = () => toSelect(gameStore.where()?.slot ?? null);
  /** Hike Abandoned's TRY AGAIN: hiker select with the same party and their starts (43, section 13). */
  const tryAgain = () =>
    toSelect(gameStore.where()?.slot ?? null, game ? selectionOf(game.hikers) : null);
  const toTitle = () => go(() => setScreen('title'));
  /** A pass is picked on Who's Hiking: the white flash opens onto the title. */
  const picked = (id: string, t0: number) => {
    passStore.pick(id);
    whiteFlash.start({
      t0,
      reduced,
      ready: () => true,
      onSwitch: () => {
        gameStore.close();
        setScreen('title');
      },
    });
  };
  /** SWITCH PASS: back to Who's Hiking, without the fade up from black. */
  const switchPass = () =>
    go(() => {
      setWhoFadeIn(false);
      setScreen('who');
    });
  /** Dev only: a hike with test hikers (Phase 10a). */
  const testHikers = (ids: string[]) =>
    ids.flatMap((id) => TEST_HIKERS.find((h) => h.id === id) ?? []);

  if (screen === 'game' && game) {
    return (
      <>
        <GameScreen
          key={game.seed}
          state={game}
          onQuit={toTitle}
          onNewHike={newHikeHere}
          onTryAgain={tryAgain}
          entering={entering}
        />
        {debugEnabled() && (
          <DebugPanel
            state={game}
            onQuit={toTitle}
            onNewGame={startNew}
            onNewTestHike={(ids) => startNew(randomSeed(), testHikers(ids))}
          />
        )}
      </>
    );
  }

  const asked = asking !== null && active ? passStore.peekSlot(active.id, asking) : null;
  const replaceDialog = asking !== null && (
    <ConfirmDialog
      title="Replace this hike?"
      message={`Your hike in Slot ${asking + 1}${asked?.ok ? ` (${describeSave(asked.state)})` : ''} will be gone when the new one starts. This can’t be undone.`}
      confirmLabel="Replace it"
      cancelLabel="Keep my hike"
      onCancel={() => setAsking(null)}
      onConfirm={() => {
        setAsking(null);
        toSelect(asking);
      }}
    />
  );

  // Who's Hiking? (section 2): first thing at launch, and from SWITCH PASS.
  if (screen === 'who') {
    return (
      <Stage backdrop={<SelectBackground preset="who" />}>
        <WhosHiking key={whoFadeIn ? 'launch' : 'again'} fadeIn={whoFadeIn} onPicked={picked} />
      </Stage>
    );
  }

  if (screen === 'select') {
    return (
      <>
        <Stage backdrop={<SelectBackground />}>
          <HikerSelect
            remembered={selection}
            onStart={(hikers, picked) => {
              setSelection(picked);
              pack(hikers);
            }}
            onBack={toTitle}
          />
          {replaceDialog}
        </Stage>
        {debugEnabled() && <SelectDebugPanel />}
      </>
    );
  }

  // Packing for the hike (Phase 10.9), between hiker select and the hike. Never saved.
  if (screen === 'pack' && packing) {
    return (
      <Stage backdrop={<PackingBackdrop />}>
        <PackingScreen
          key={packing.seed}
          seed={packing.seed}
          hikers={packing.hikers}
          onBack={() =>
            go(() => {
              setPacking(null);
              setScreen('select');
            })
          }
          onTitle={() =>
            go(() => {
              setPacking(null);
              setSelection(null);
              setScreen('title');
            })
          }
          onDone={(packed) => startNew(packing.seed, packing.hikers, packed)}
        />
      </Stage>
    );
  }

  // Minigame testing (Phase 10.8): its own screen, which never touches the saved hike.
  if (screen === 'minigames') {
    return (
      <Stage>
        <MinigameTesting onBack={toTitle} />
      </Stage>
    );
  }

  // Until the trail-map menu (46, section 4): the title continues the pass's last-played slot.
  const lastSlot = active?.lastSlot ?? null;
  const last = active && lastSlot !== null ? passStore.peekSlot(active.id, lastSlot) : null;
  const saved = last?.ok ? last.state : null;
  return (
    <Stage>
      <TitleScreen
        saved={saved ? `${describeSave(saved)} · ${partyWords(saved)}` : null}
        savedShort={saved ? shortSave(saved) : null}
        notice={last && !last.ok ? NOTICES[last.reason] : null}
        onContinue={() => {
          // The hike opens on its loading screen (a finished one, straight onto its end).
          if (!active || lastSlot === null || !saved) return;
          go(() => {
            gameStore.open(active.id, lastSlot);
            setEntering(!isHikeOver(saved));
            setScreen('game');
          });
        }}
        onNewHike={newHike}
        onMinigames={() => go(() => setScreen('minigames'))}
        passName={active?.name ?? null}
        onSwitchPass={switchPass}
        {...(debugEnabled()
          ? {
              testPicker: (
                <TestHikerPicker onStart={(ids) => startNew(randomSeed(), testHikers(ids))} />
              ),
            }
          : {})}
      />
      {replaceDialog}
    </Stage>
  );
}

/** "4 hikers", for the title's Continue. */
function partyWords(game: { hikers: readonly { status: string }[] }): string {
  const n = game.hikers.filter((h) => h.status !== 'abandoned').length;
  return `${n} hiker${n === 1 ? '' : 's'}`;
}
