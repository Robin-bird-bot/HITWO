/**
 * What the turned GPS plays (docs/design/11-minigames-puzzles.md, "Line up";
 * 16-challenge-end-screen.md): for a puzzle game with 2 or more hikers, Line
 * up first; then the game with the hikers in that order; then the shared end
 * screen (Challenge Passed or Challenge Failed). A tap there turns the GPS
 * back, and the pop-up shows how it went (with Play again in test mode).
 *
 * In a game hikers can sit out of (Hiker Dice, 49-tutorial-gallery-and-rewards.md,
 * section 5.4), only the players play: the game, its result's order and
 * wins, and the end screen are theirs.
 *
 * The timed games count in after Line up (59-injuries-slots-and-black-diamond.md,
 * section 4): the game comes up and sits still (its clock at speed 0, its
 * keys off, a layer over it taking the pointer) while 3, 2, 1 and GO! show
 * with their sounds. The rest play only `mg.go` as they start.
 *
 * With `intro` (the Woods Monster's Dodge: 84-woods-monster-entrance-gift-and-song.md,
 * section 3.2) there's no Line up: his Dodge comes up standing still, the
 * hike's Abundance bar becomes its clock, and then it counts in.
 *
 * Online (88-minigames-online.md, section 1), it starts on every device at
 * one moment (`startAt`): the game sits still until then, and a device that
 * comes back after the count-in goes straight in.
 *
 * Pass and play (72-pass-and-play.md, section 7): with `coop`, a `turns` or
 * `time` game plays each player's hikers together, the player whose turn it
 * is first. When the device passes (the other player's first hiker in a
 * `turns` game, a new part in a `time` one) the game stands still under the
 * handoff box; in a `time` game CONTINUE runs the 3-2-1 again.
 *
 * With `practice` (94-practice-postcards-and-version.md, section 2) nothing
 * counts: a strip says so, a second one keeps the first's Line up, and its
 * end offers another or the way back to the pop-up. Its result goes nowhere.
 * Watching another player's (97-co-op-changes.md, section 4.2), where it is
 * (Line up, the count-in, its end) comes from them, like the game itself.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { endInfo } from '../../minigames/catalog';
import { countsIn } from '../../minigames/countIn';
import { beforeGameMs, useBegun } from './startTogether';
import { placesOf, playedAlone, swapJobs, type SeatHikers } from '../../minigames/coopGames/frame';
import { needsLineUp, playersOf } from '../../minigames/lineup';
import {
  isOpportunityGame,
  type MinigameHiker,
  type MinigameInfo,
  type MinigameResult,
  type MinigameSettings,
} from '../../minigames/types';
import { speedOf } from '../../minigames/customMods';
import { coopOrder, sideOf, type CoopTeams, type Side } from '../../minigames/coop';
import { CoopSeats } from './coopGames/coopSeats';
import { CoopPlay, type CoopPlayContext } from './coopPlay';
import { AbundanceClock, type ClockIntro } from './AbundanceClock';
import { CountIn } from './CountIn';
import { HandoffBox } from './HandoffBox';
import { useIsPhone } from '../app/device';
import { useHeldUpright } from '../device/heldUpright';
import { EndScreen, type ChangesByHiker } from './EndScreen';
import { CountingIn, GameSpeed } from './gameClock';
import { LineUp } from './LineUp';
import { LineUpJobs } from './LineUpJobs';
import type { PracticeSays } from './gpsStop';
import { PracticeStrip } from './PracticeStrip';
import { PUZZLES } from './runners';
import { mgSfx } from './sound';
import { useFed } from './fed';

/** A practice (94, section 2): its Line up once it's set, what's left, and the ways on from its end. */
export interface PlayPractice {
  /** Practices left after this one; null is no limit. */
  left: number | null;
  /** The Line up an earlier one set: this one doesn't ask again. */
  order: readonly string[] | null;
  sitting: readonly string[];
  /** Online: who has which hikers, for a co-op game's places (bots play the others'). */
  seats?: readonly SeatHikers[] | undefined;
  onLined(order: readonly string[], sitting: readonly string[]): void;
  /** Its game has started: Line up and the count-in are done. */
  onBegan(): void;
  /** Its end screen is up. */
  onOver(): void;
  /** Null: none left. */
  onAgain: (() => void) | null;
  onBack(): void;
  /** Online: who watches it, or whose it is when this player only watches (97, section 4.2). */
  says?: PracticeSays | undefined;
}

export function PlayStage({
  info,
  settings,
  hikers,
  seed,
  changesFor,
  coop,
  onPass,
  intro,
  startAt,
  practice,
  onDone,
  onEnd,
}: {
  info: MinigameInfo;
  settings: MinigameSettings;
  hikers: readonly MinigameHiker[];
  seed: number;
  /** A real challenge: what each hiker will lose, for the end screen (42-phase-12e.md, section 1). */
  changesFor?(result: MinigameResult): ChangesByHiker;
  /** Pass and play: who plays which hiker, and who's first. */
  coop?: CoopTeams;
  /** Pass and play: the device passed to this player (its CONTINUE). */
  onPass?(side: Side): void;
  /** The Woods Monster's Dodge: the Abundance that becomes its clock. */
  intro?: ClockIntro;
  /** Online: when it starts, on this device's clock (ms). */
  startAt?: number;
  /** A practice: nothing about it counts, and `onDone` is never called. */
  practice?: PlayPractice;
  onDone(result: MinigameResult): void;
  /**
   * An online hike (88, section 1): the result as the game ends, in place of
   * its end screen: everyone's comes at the end, together.
   */
  onEnd?(result: MinigameResult): void;
}) {
  const lineUp =
    !intro &&
    !!info.lineUp &&
    needsLineUp(hikers.length) &&
    !practice?.order &&
    !playedAlone(info, settings, practice?.seats);
  const [step, setStep] = useFed<'lineup' | 'game'>('stage.step', lineUp ? 'lineup' : 'game');
  // Pass and play: Line up starts with each player's hikers together, the first player's first.
  const [order, setOrder] = useFed<string[]>('stage.order', () => {
    if (practice?.order) return [...practice.order];
    const ids = hikers.map((h) => h.id);
    return coop && info.coop !== 'together' ? coopOrder(ids, coop.owners, coop.first) : ids;
  });
  // Who sits out (only where the game allows it).
  const [sitting, setSitting] = useFed<string[]>('stage.sitting', () => [
    ...(practice?.sitting ?? []),
  ]);
  const [result, setResult] = useFed<MinigameResult | null>('stage.result', null);
  // The count-in, once the game is up (only the games with `countIn`).
  const countIn = countsIn(info);
  // Online: back in a game that's been going a while, there's nothing to count in.
  const [comesLate] = useState(
    () => startAt !== undefined && Date.now() > startAt + beforeGameMs(info, intro),
  );
  const [counted, setCounted] = useFed('stage.counted', comesLate);
  const [introOn, setIntroOn] = useState(!!intro && !comesLate);
  const begun = useBegun(startAt);
  const counting = step === 'game' && countIn && !counted;
  const end = endInfo(info, settings);
  const upright = useHeldUpright();
  const phone = useIsPhone();
  // Worked out once the game ends (the engine previews the resolve).
  const changes = useMemo(
    () => (result && changesFor ? changesFor(result) : undefined),
    [result, changesFor],
  );

  // Pass and play: who holds the device, the handoff showing (and what goes
  // on after it), and the 3-2-1 after a `time` game's handoff.
  const kind = coop ? info.coop : undefined;
  const holderRef = useRef<Side>(coop?.first ?? 0);
  const [handoff, setHandoff] = useState<{ side: Side; go?: () => void } | null>(null);
  const [recount, setRecount] = useState<{ side: Side; go: () => void } | null>(null);
  const active = useCallback(
    (id: string | undefined) => {
      if (!coop || id === undefined) return;
      const side = sideOf(coop.owners, id);
      if (side !== holderRef.current) setHandoff((h) => h ?? { side });
    },
    [coop],
  );
  const wait = useCallback((side: Side, go: () => void) => {
    if (side === holderRef.current) go();
    else setHandoff((h) => (h?.side === side && h.go ? h : { side, go }));
  }, []);
  const coopCtx = useMemo<CoopPlayContext | null>(
    () => (coop && kind ? { teams: coop, kind, active, wait } : null),
    [coop, kind, active, wait],
  );
  const pass = () => {
    if (!handoff) return;
    const { side, go } = handoff;
    holderRef.current = side;
    setHandoff(null);
    onPass?.(side);
    if (!go) return;
    if (countIn) setRecount({ side, go });
    else go();
  };

  // A game without the count-in plays GO as it comes up (after Line up); the
  // count-in plays its own beeps with its numbers.
  useEffect(() => {
    if (step === 'game' && !countIn && begun) mgSfx('mg.go');
  }, [step, countIn, begun]);

  // A practice is used once its game has started, and says when its end is up (94, section 2.4).
  const practiceRef = useRef(practice);
  useEffect(() => {
    practiceRef.current = practice;
  });
  const started = step === 'game' && (!countIn || counted);
  useEffect(() => {
    if (started) practiceRef.current?.onBegan();
  }, [started]);
  const ended = result !== null;
  useEffect(() => {
    if (ended) practiceRef.current?.onOver();
  }, [ended]);
  // A phone's screen is all game: there it's beside it, over the hint (PhoneGameLayer).
  const theirs = !!practice?.says?.watching;
  const strip =
    practice && (!ended || theirs) && !phone ? (
      <PracticeStrip left={practice.left} says={practice.says} />
    ) : null;

  // The game stands still while the device passes (and counts in again after).
  const still = !!handoff || !!recount || !begun;
  const lined = playersOf(order, sitting);
  // Pass and play: each player's hikers together, the first player's first.
  const players = coop && kind !== 'together' ? coopOrder(lined, coop.owners, coop.first) : lined;
  // One steady callback for the game: its pause before the result starts over when
  // this changes, and online the stage can draw again every second.
  const ends = useRef<(r: MinigameResult) => void>(() => {});
  useEffect(() => {
    ends.current = (r) => {
      const ended = { ...r, order: players };
      if (onEnd) onEnd(ended);
      else setResult(ended);
    };
  });
  const gameDone = useCallback((r: MinigameResult) => ends.current(r), []);
  const Game = PUZZLES[info.id];
  if (!Game) return null;

  const ordered = players.flatMap((id) => hikers.filter((h) => h.id === id));
  // A co-op game's jobs, on one device: every hiker's a player (89-co-op-games.md, section 2).
  if (step === 'lineup' && info.jobs) {
    // An online hike's practice has the real players' places (94, section 2.2).
    const each = practice?.seats ?? hikers.map((h, seat) => ({ seat, hikers: [h.id] }));
    const places = placesOf(ordered, practice?.seats);
    return (
      <>
        <LineUpJobs
          places={
            practice?.seats
              ? places
              : places.map((p) => ({ ...p, seat: hikers.findIndex((h) => h.id === p.hiker.id) }))
          }
          jobs={info.jobs(places.length)}
          onSwap={(seat, to) => setOrder(swapJobs(order, each, seat, to))}
          onGo={() => {
            practice?.onLined(order, []);
            setStep('game');
          }}
        />
        {strip}
      </>
    );
  }
  if (step === 'lineup') {
    return (
      <>
        <LineUp
          hikers={hikers}
          initial={order}
          {...(isOpportunityGame(info) ? { why: 'Everyone gets a turn.' } : {})}
          {...(info.sitOut ? { sitOut: true } : {})}
          onGo={(next, out) => {
            practice?.onLined(next, out);
            setOrder(next);
            setSitting(out);
            setStep('game');
          }}
        />
        {strip}
      </>
    );
  }
  return (
    <>
      {/* The runner's clock: a Custom hike's Slower Minigames slows every game (56, section 9.7);
          stopped while it counts in (59, section 4) and while a phone is held upright (60, section 3). */}
      <GameSpeed.Provider value={counting || upright || still ? 0 : speedOf(settings)}>
        <CountingIn.Provider value={counting || still}>
          <CoopPlay.Provider value={coopCtx}>
            <CoopSeats.Provider value={practice?.seats ?? null}>
              <Game settings={settings} hikers={ordered} seed={seed} onDone={gameDone} />
            </CoopSeats.Provider>
          </CoopPlay.Provider>
        </CountingIn.Provider>
      </GameSpeed.Provider>
      {begun && intro && introOn && (
        <AbundanceClock intro={intro} onDone={() => setIntroOn(false)} />
      )}
      {begun && counting && !introOn && (
        <CountIn info={info} players={ordered} onDone={() => setCounted(true)} />
      )}
      {handoff && coop && !result && (
        <HandoffBox
          name={coop.players[handoff.side].name}
          color={coop.players[handoff.side].color}
          onContinue={pass}
        />
      )}
      {recount && !handoff && !result && (
        <CountIn
          info={info}
          players={ordered.filter((h) => coop && sideOf(coop.owners, h.id) === recount.side)}
          onDone={() => {
            const { go } = recount;
            setRecount(null);
            go();
          }}
        />
      )}
      {strip}
      {result && (
        <EndScreen
          result={result}
          hikers={ordered}
          subtitle={end.subtitle}
          thing={end.thing}
          seed={seed}
          {...(changes ? { changes } : {})}
          {...(practice
            ? {
                practice: {
                  onAgain: practice.onAgain,
                  onBack: practice.onBack,
                  watching: theirs,
                },
              }
            : {})}
          onContinue={() => onDone(result)}
        />
      )}
    </>
  );
}
