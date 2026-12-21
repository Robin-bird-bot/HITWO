/**
 * A challenge played as a minigame (docs/design/10-minigames.md, "The
 * pieces"; 20-challenge-popup.md): the pop-up, with the upright party GPS
 * playing a demo; Start turns the GPS sideways and zooms it in, and the game
 * plays on its screen; Continue on the results card turns it back, and the
 * pop-up shows how it went.
 *
 * - **The run's seed** is picked when the pop-up opens, so its random
 *   version (night, fog) is known and pinned: the pop-up, the demo and the
 *   game all show the same one.
 * - **Prepare:** the fills live here. The demo and the game get the
 *   settings with Prepare on top. In a real challenge, Start notes what's
 *   in the slots, and Continue hands it to the game with the result: the
 *   engine spends it, all or nothing (25-challenges-on-the-map.md, section
 *   3). A filled SKIP IT passes everyone without playing.
 *
 * In Phone mode (60-phone-controls.md, sections 5 and 7) there's no GPS:
 * the pop-up is the phone's sheet, with the demo in its own screen, and the
 * game plays on the phone layer at the screen's size, with its controls in
 * the strips. With no TrailMate to turn, PLAY goes straight to playing and
 * the end straight back to the sheet, and the layer fades in
 * (63-phone-patch.md, section 8).
 *
 * In test mode (the Minigame testing tab) the pop-up then offers Back to
 * testing and Play again, and nothing is saved anywhere but the tab's own
 * settings: the flow never touches the game store.
 *
 * The crash guard (68-hike-lag-and-crashes.md, section 5): in a hike, the
 * busy marker is kept from the pop-up to the end. After a crash on this
 * challenge, the demo holds one still frame until PLAY; twice in a row, it
 * isn't there at all.
 */
import { audio, sfx } from '../../audio/engine';
import { useTmHum } from '../../audio/useTmHum';
import { MUSIC_LAYER, useMusic } from '../../audio/useMusic';
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { BALANCE } from '../../config/balance';
import type { MinigameChallenge } from '../../content/minigameChallenges';
import { MINIGAME_BY_ID } from '../../minigames/catalog';
import { passFailResult } from '../../minigames/lineup';
import { POPUPS } from '../../minigames/popups';
import {
  applyPrepare,
  cardsFor,
  effects,
  emptySlot,
  fillSlot,
  freeKeys,
  slotsFor,
  spend,
  type Fills,
  type Packs,
  type Spent,
} from '../../minigames/prepare';
import type { MinigameHiker, MinigameResult, MinigameSettings } from '../../minigames/types';
import { useStage } from '../stage/StageContext';
import { ChallengePopup } from './ChallengePopup';
import { DemoRunner } from './DemoRunner';
import { gpsTurned, type Rect } from './gpsLayout';
import { flowSteps, stopFor, type FlowStage } from './gpsStop';
import { PartyGps } from './PartyGps';
import type { ChangesByHiker } from './EndScreen';
import { PlayStage } from './PlayStage';
import { PhoneGameLayer } from './phone';
import { useIsPhone } from '../app/device';
import { useBusy } from '../app/busyMarker';
import styles from './MinigameFlow.module.css';
import { withCustomMods, type MinigameMods } from '../../minigames/customMods';
import type { CoopTeams, Side } from '../../minigames/coop';

const G = BALANCE.minigames.gps;

type Stage = FlowStage;

/** A fresh seed for each game (the screen's own randomness: test games aren't part of a run). */
const newSeed = () => Math.floor(Math.random() * 2 ** 31);

/** An element's box inside the flow (stage pixels), from offsets, so the stage's scale doesn't matter. */
function boxInFlow(el: HTMLElement): Rect {
  let left = 0;
  let top = 0;
  let node: HTMLElement | null = el;
  while (node && !node.hasAttribute('data-flow-root')) {
    left += node.offsetLeft;
    top += node.offsetTop;
    node = node.offsetParent as HTMLElement | null;
  }
  return { left, top, width: el.offsetWidth, height: el.offsetHeight };
}

export function MinigameFlow({
  challenge,
  hikers,
  settings,
  testMode = false,
  onBack,
  backLabel,
  onStop,
  onFinish,
  changesFor,
  mods,
  lightDemo,
  coop,
  onPass,
  onPlaying,
}: {
  challenge: MinigameChallenge;
  hikers: readonly MinigameHiker[];
  settings: MinigameSettings;
  testMode?: boolean;
  /** Test mode: Back to testing. */
  onBack?(): void;
  /** Test mode: what the way back says (BACK TO TESTING when not given). */
  backLabel?: string;
  /**
   * Test mode (the Gallery): the TrailMate's side buttons STOP a game while it
   * plays, with no result (49-tutorial-gallery-and-rewards.md, section 2).
   */
  onStop?(): void;
  /** A real challenge: Continue with the result, what Prepare spent, and whether SKIP IT skipped it. */
  onFinish?(result: MinigameResult, spent: readonly Spent[], skipped: boolean): void;
  /** A real challenge: what each hiker will lose, shown on the end screen (42-phase-12e.md, section 1). */
  changesFor?(result: MinigameResult, spent: readonly Spent[], skipped: boolean): ChangesByHiker;
  /** A Custom hike's Extra Heart and Slower Minigames (56, section 9.7). */
  mods?: MinigameMods;
  /** After a crash (68, section 5): the demo a still frame until PLAY, or none. */
  lightDemo?: 'still' | 'off';
  /** Pass and play (72, section 7): who plays which hiker, and who's first. */
  coop?: CoopTeams;
  /** Pass and play: the device passed to this player in the game. */
  onPass?(side: Side): void;
  /**
   * Past the pop-up's PLAY, until it turns back for the end screen: the game
   * covers the whole map, which hides (75-phone-memory-for-real.md, section 5).
   */
  onPlaying?(playing: boolean): void;
}) {
  const fit = useStage();
  const phone = useIsPhone();
  const layout = gpsTurned(fit.scale < G.phoneBelowScale);
  const [stage, setStage] = useState<Stage>('popup');
  const [moved, setMoved] = useState(false);
  const [result, setResult] = useState<MinigameResult | undefined>(undefined);
  const [seed, setSeed] = useState(newSeed);
  const [slot, setSlot] = useState<Rect | null>(null);
  const [fills, setFills] = useState<Fills>({});
  const timers = useRef<number[]>([]);
  const spentRef = useRef<readonly Spent[]>([]);
  useEffect(() => () => timers.current.forEach((t) => clearTimeout(t)), []);
  const later = (ms: number, fn: () => void) => {
    timers.current.push(window.setTimeout(fn, ms));
  };
  // The pop-up's GPS slot is measured once: the stage never changes size.
  const slotRef = useCallback((el: HTMLDivElement | null) => {
    if (el) setSlot(boxInFlow(el));
  }, []);

  const info = MINIGAME_BY_ID.get(challenge.minigame);
  const popup = POPUPS[challenge.minigame];
  const ids = hikers.map((h) => h.id);
  // The settings: the tab's (or the challenge's), the challenge's tier, and this run's version.
  const base = useMemo(() => {
    const s: MinigameSettings = {
      ...settings,
      ...(challenge.settings ?? {}),
      tier: challenge.tier,
    };
    return { ...s, ...(popup?.version?.(s, seed) ?? {}) };
  }, [settings, challenge, popup, seed]);
  const idKey = ids.join(',');
  // The cost cards (section 4.1): the game's options and the challenge's own, grouped by cost.
  const cards = useMemo(
    () =>
      cardsFor(
        [...(popup?.options(base) ?? []), ...(challenge.options ?? [])],
        base,
        idKey.split(',').length,
      ),
    [popup, base, challenge, idKey],
  );
  const slots = useMemo(() => slotsFor(cards), [cards]);
  const packs: Packs = useMemo(
    () =>
      Object.fromEntries(
        hikers.map((h) => [h.id, { resources: h.pack ?? {}, items: h.items ?? [] }]),
      ),
    [hikers],
  );
  const prepared = useMemo(
    () =>
      withCustomMods(
        challenge.minigame,
        applyPrepare(base, slots, fills),
        hikers.map((h) => h.id),
        mods,
      ),
    [base, slots, fills, challenge.minigame, hikers, mods],
  );
  const skip = effects(slots, fills).skip;

  const start = () => {
    if (stage !== 'popup') return;
    if (!testMode) {
      const free = freeKeys(fills, challenge.free?.count ?? 0);
      spentRef.current = spend(packs, slots, fills, free).spent;
    }
    if (skip) {
      // SKIP IT: everyone passes without playing.
      setResult(passFailResult(ids, () => true));
      return;
    }
    setResult(undefined);
    setMoved(true);
    // A computer turns the TrailMate first; a phone goes straight to playing (63, section 8).
    const steps = flowSteps(phone);
    setStage(steps.play);
    // The party GPS powers on (the game counts itself in as it starts: PlayStage).
    sfx('chal.start');
    if (steps.playingAfterMs > 0) later(steps.playingAfterMs, () => setStage('playing'));
  };
  const done = (r: MinigameResult) => {
    setResult(r);
    const steps = flowSteps(phone);
    const back = () => {
      setStage('popup');
      // The next play is a new run: a new seed (and version).
      setSeed(newSeed());
    };
    // A computer turns the TrailMate back first; a phone is back at once (63, section 8).
    if (steps.popupAfterMs > 0) {
      setStage(steps.end);
      later(steps.popupAfterMs, back);
    } else back();
  };
  const playAgain = () => {
    setResult(undefined);
    if (skip) return;
    start();
  };

  // No ambience while a minigame plays (36-phase-12b.md, section 8).
  useEffect(() => {
    if (stage !== 'playing') return;
    const { minigameDuck, minigameFadeSec } = BALANCE.audio.ambience;
    audio.duck('ambience', 'minigame', minigameDuck, minigameFadeSec);
    return () => audio.duck('ambience', 'minigame', 1, minigameFadeSec);
  }, [stage]);

  // The map hides under the game while it plays (75, section 5).
  const playingNow = stage === 'turning' || stage === 'playing';
  const onPlayingRef = useRef(onPlaying);
  useEffect(() => {
    onPlayingRef.current = onPlaying;
  });
  useEffect(() => {
    onPlayingRef.current?.(playingNow);
  }, [playingNow]);
  useEffect(() => () => onPlayingRef.current?.(false), []);

  // The crash guard: up from the pop-up to the end, in a hike (not the testing tab or the Gallery).
  useBusy('minigame', !testMode, { again: stage });

  const turned = stage === 'turning' || stage === 'playing';
  const playStage =
    stage === 'playing' && info ? (
      <PlayStage
        key={seed}
        info={info}
        settings={prepared}
        hikers={hikers}
        seed={seed}
        {...(coop ? { coop } : {})}
        {...(onPass ? { onPass } : {})}
        {...(changesFor
          ? { changesFor: (r: MinigameResult) => changesFor(r, spentRef.current, skip) }
          : {})}
        onDone={done}
      />
    ) : null;
  const demo =
    lightDemo === 'off' ? null : (
      <DemoRunner
        gameId={challenge.minigame}
        settings={prepared}
        hikers={hikers}
        still={skip || lightDemo === 'still'}
      />
    );
  // The pop-up's minigame preview is a TrailMate screen: it hums (36-phase-12b.md, section 3).
  useTmHum(stage === 'popup');
  // The music (32-audio-system.md, section 5): the game's piece under the
  // pop-up and while it plays (47-opportunities-and-new-challenges.md,
  // section 4.2: "the minigame music plays during the preview"): its tier's
  // song (40-music-placeholders.md, section 4.2), its own placeholder (the
  // spooky and opportunity games), or Big Trouble for the Woods Monster once
  // it has a song. In a run, the card reveal already started it.
  useMusic(
    {
      place: 'minigame',
      game: challenge.minigame,
      tier: challenge.tier,
      ...(base.animal === 'monster' ? { boss: true } : {}),
    },
    MUSIC_LAYER.window,
  );
  return (
    <div
      className={styles.flow}
      data-flow-root=""
      // The tutorial steps aside while a game plays.
      data-tut-playing={stage !== 'popup' || undefined}
      style={{ '--dim': G.dim } as CSSProperties}
    >
      <ChallengePopup
        challenge={challenge}
        info={info}
        popup={popup}
        base={base}
        settings={prepared}
        hikers={hikers}
        cards={cards}
        slots={slots}
        fills={fills}
        packs={packs}
        onFill={(key, tile, effect, target) => {
          const s = slots.find((x) => x.key === key);
          if (!s) return;
          sfx('chal.prepareSlot');
          setFills((f) => fillSlot(f, s, tile, effect, ids, target));
        }}
        onEmpty={(key) => {
          sfx('chal.prepareRemove');
          setFills((f) => emptySlot(f, key));
        }}
        skip={skip}
        testMode={testMode}
        result={stage === 'popup' ? result : undefined}
        dimmed={stage !== 'popup'}
        gpsSlotRef={slotRef}
        onStart={start}
        {...(onBack ? { onBack } : {})}
        {...(backLabel ? { backLabel } : {})}
        onPlayAgain={playAgain}
        onContinue={() => result && onFinish?.(result, spentRef.current, skip)}
        {...(phone ? { demo: stage === 'popup' ? demo : null } : {})}
      />
      {/* Phone mode: the game on the phone layer, no GPS (60, section 5). PLAY goes
          straight to playing there, so the layer opens with the game in it (63, section 8). */}
      {phone && turned && (
        <PhoneGameLayer {...stopFor(testMode, stage, onStop)}>{playStage}</PhoneGameLayer>
      )}
      {!phone && slot && (
        <PartyGps
          turned={turned}
          slot={slot}
          layout={layout}
          mode={stage === 'playing' ? 'game' : 'demo'}
          showContent={(stage === 'popup' && !!demo) || stage === 'playing'}
          moved={moved}
          playing={stage === 'playing'}
          skipped={skip}
          {...stopFor(testMode, stage, onStop)}
          content={playStage ?? demo}
        />
      )}
    </div>
  );
}
