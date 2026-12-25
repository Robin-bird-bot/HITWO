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
 * With `straight` (the Woods Monster's Dodge: 84-woods-monster-entrance-gift-and-song.md,
 * sections 2.2 and 3) there's no pop-up and no Prepare: the game is up from
 * the start, on a dark screen, and its end goes straight back to the trail.
 *
 * In test mode (the Minigame testing tab) the pop-up then offers Back to
 * testing and Play again, and nothing is saved anywhere but the tab's own
 * settings: the flow never touches the game store.
 *
 * Practice (94-practice-postcards-and-version.md, section 2): in a hike, a
 * click on the demo plays the game with what's in Prepare right now, and
 * nothing about it counts: no result, nothing spent, another seed each time.
 * RESTART and EXIT are the TrailMate's side buttons, and its end goes back to
 * the pop-up as it was.
 *
 * The crash guard (68-hike-lag-and-crashes.md, section 5): in a hike, the
 * busy marker is kept from the pop-up to the end. After a crash on this
 * challenge, the demo holds one still frame until PLAY; twice in a row, it
 * isn't there at all.
 */
import { audio, sfx } from '../../audio/engine';
import { useTmHum } from '../../audio/useTmHum';
import { MUSIC_LAYER, useMusic } from '../../audio/useMusic';
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { BALANCE } from '../../config/balance';
import type { MinigameChallenge } from '../../content/minigameChallenges';
import { passFailResult } from '../../minigames/lineup';
import {
  emptySlot,
  fillSlot,
  freeKeys,
  spend,
  type Fills,
  type Spent,
} from '../../minigames/prepare';
import type { MinigameHiker, MinigameResult, MinigameSettings } from '../../minigames/types';
import { useStage } from '../stage/StageContext';
import type { ClockIntro } from './AbundanceClock';
import { ChallengePopup } from './ChallengePopup';
import { DemoRunner } from './DemoRunner';
import { gpsTurned, type Rect } from './gpsLayout';
import { flowSteps, stopFor, type FlowStage, type SideButtons } from './gpsStop';
import { PartyGps, type DemoPractice } from './PartyGps';
import type { ChangesByHiker } from './EndScreen';
import { PlayStage } from './PlayStage';
import { PhoneGameLayer } from './phone';
import { EXIT, practiceLabel, RESTART } from './practiceWords';
import { usePractice, type PracticeLimit } from './usePractice';
import { useIsPhone } from '../app/device';
import { useBusy } from '../app/busyMarker';
import styles from './MinigameFlow.module.css';
import type { MinigameMods } from '../../minigames/customMods';
import { boxInFlow, NO_SLOT, useFlowSettings } from './flowSettings';
import type { CoopTeams, Side } from '../../minigames/coop';

const G = BALANCE.minigames.gps;

type Stage = FlowStage;

/** A fresh seed for each game (the screen's own randomness: test games aren't part of a run). */
const newSeed = () => Math.floor(Math.random() * 2 ** 31);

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
  straight,
  practices,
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
  /** No pop-up: straight into the game, with the Abundance bar becoming its clock. */
  straight?: ClockIntro;
  /** A hike's challenge: how often it can be practiced first. */
  practices?: PracticeLimit;
}) {
  const fit = useStage();
  const phone = useIsPhone();
  const layout = gpsTurned(fit.scale < G.phoneBelowScale);
  const [stage, setStage] = useState<Stage>(straight ? 'playing' : 'popup');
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

  const ids = hikers.map((h) => h.id);
  const { info, popup, base, cards, slots, packs, prepared, skip } = useFlowSettings({
    challenge,
    settings,
    hikers,
    fills,
    seed,
    mods,
  });

  // Practice: never in test mode (START is already a free try), nor for the Woods Monster (no pop-up).
  const practice = usePractice(testMode || straight ? undefined : practices, seed);
  /** The TrailMate turns sideways, powers on and plays. */
  const turnOn = () => {
    setMoved(true);
    // A computer turns the TrailMate first; a phone goes straight to playing (63, section 8).
    const steps = flowSteps(phone);
    setStage(steps.play);
    // The party GPS powers on (the game counts itself in as it starts: PlayStage).
    sfx('chal.start');
    if (steps.playingAfterMs > 0) later(steps.playingAfterMs, () => setStage('playing'));
  };
  /** And back upright, in the pop-up. */
  const turnBack = (back: () => void) => {
    const steps = flowSteps(phone);
    // A computer turns the TrailMate back first; a phone is back at once (63, section 8).
    if (steps.popupAfterMs > 0) {
      setStage(steps.end);
      later(steps.popupAfterMs, back);
    } else back();
  };
  const startPractice = () => {
    if (stage === 'popup' && !result && !skip && practice.open()) turnOn();
  };
  const exitPractice = () => {
    practice.close();
    turnBack(() => setStage('popup'));
  };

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
    turnOn();
  };
  const done = (r: MinigameResult) => {
    if (straight) {
      onFinish?.(r, [], false);
      return;
    }
    setResult(r);
    turnBack(() => {
      setStage('popup');
      // The next play is a new run: a new seed (and version).
      setSeed(newSeed());
    });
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
    stage === 'playing' && info && practice.on ? (
      // Practice: no handoffs in pass and play, and nothing it does reaches the hike.
      <PlayStage
        key={`practice-${practice.on.n}`}
        info={info}
        settings={prepared}
        hikers={hikers}
        seed={practice.seed}
        practice={{
          left: practice.left,
          order: practice.on.order,
          sitting: practice.on.sitting,
          onLined: practice.lined,
          onBegan: practice.began,
          onOver: practice.over,
          onAgain: practice.canRestart ? practice.again : null,
          onBack: exitPractice,
        }}
        onDone={() => {}}
      />
    ) : stage === 'playing' && info ? (
      <PlayStage
        key={seed}
        info={info}
        settings={prepared}
        hikers={hikers}
        seed={seed}
        {...(coop ? { coop } : {})}
        {...(onPass ? { onPass } : {})}
        {...(straight ? { intro: straight } : {})}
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
  // The demo starts a practice when it's clicked, until the challenge has been played.
  const demoPractice: DemoPractice | undefined =
    practice.has && info && demo && !skip && !result
      ? { label: practiceLabel(info.name), left: practice.left, onStart: startPractice }
      : undefined;
  // RESTART and EXIT, from Line up to its end screen, which has its own two buttons (94, section 2.2).
  const sides: SideButtons | undefined =
    stage === 'playing' && practice.on && !practice.on.over
      ? {
          top: { label: RESTART, onPress: practice.canRestart ? practice.again : null },
          bottom: { label: EXIT, onPress: exitPractice },
          left: practice.left,
        }
      : undefined;
  // The pop-up's minigame preview is a TrailMate screen: it hums (36-phase-12b.md, section 3).
  useTmHum(stage === 'popup');
  // The music (32-audio-system.md, section 5): the game's piece under the
  // pop-up and while it plays (47-opportunities-and-new-challenges.md,
  // section 4.2: "the minigame music plays during the preview"): its tier's
  // song (40-music-placeholders.md, section 4.2), its own placeholder (the
  // spooky and opportunity games), or The Woods Await for the Woods Monster
  // (84, section 6). In a run, the card reveal already started it.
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
    <div className={styles.flow} data-flow-root="" style={{ '--dim': G.dim } as CSSProperties}>
      {straight ? (
        <div className={styles.straight} />
      ) : (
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
          {...(phone ? { demo: stage === 'popup' ? demo : null, practice: demoPractice } : {})}
        />
      )}
      {/* Phone mode: the game on the phone layer, no GPS (60, section 5). PLAY goes
          straight to playing there, so the layer opens with the game in it (63, section 8). */}
      {phone && turned && (
        <PhoneGameLayer {...stopFor(testMode, stage, onStop)} sides={sides}>
          {playStage}
        </PhoneGameLayer>
      )}
      {!phone && (slot || straight) && (
        <PartyGps
          turned={turned}
          // With no pop-up it never stands upright in a slot.
          slot={slot ?? NO_SLOT}
          layout={layout}
          mode={stage === 'playing' ? 'game' : 'demo'}
          showContent={(stage === 'popup' && !!demo) || stage === 'playing'}
          moved={moved}
          playing={stage === 'playing'}
          skipped={skip}
          {...stopFor(testMode, stage, onStop)}
          sides={sides}
          practice={stage === 'popup' ? demoPractice : undefined}
          content={playStage ?? demo}
        />
      )}
    </div>
  );
}
