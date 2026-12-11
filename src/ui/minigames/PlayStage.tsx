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
 */
import { useEffect, useMemo, useState } from 'react';
import { endInfo } from '../../minigames/catalog';
import { countsIn } from '../../minigames/countIn';
import { needsLineUp, playersOf } from '../../minigames/lineup';
import {
  isOpportunityGame,
  type MinigameHiker,
  type MinigameInfo,
  type MinigameResult,
  type MinigameSettings,
} from '../../minigames/types';
import { speedOf } from '../../minigames/customMods';
import { CountIn } from './CountIn';
import { useHeldUpright } from '../device/heldUpright';
import { EndScreen, type ChangesByHiker } from './EndScreen';
import { CountingIn, GameSpeed } from './gameClock';
import { LineUp } from './LineUp';
import { PUZZLES } from './runners';
import { mgSfx } from './sound';

export function PlayStage({
  info,
  settings,
  hikers,
  seed,
  changesFor,
  onDone,
}: {
  info: MinigameInfo;
  settings: MinigameSettings;
  hikers: readonly MinigameHiker[];
  seed: number;
  /** A real challenge: what each hiker will lose, for the end screen (42-phase-12e.md, section 1). */
  changesFor?(result: MinigameResult): ChangesByHiker;
  onDone(result: MinigameResult): void;
}) {
  const lineUp = !!info.lineUp && needsLineUp(hikers.length);
  const [step, setStep] = useState<'lineup' | 'game'>(lineUp ? 'lineup' : 'game');
  const [order, setOrder] = useState<string[]>(() => hikers.map((h) => h.id));
  // Who sits out (only where the game allows it).
  const [sitting, setSitting] = useState<string[]>([]);
  const [result, setResult] = useState<MinigameResult | null>(null);
  // The count-in, once the game is up (only the games with `countIn`).
  const countIn = countsIn(info);
  const [counted, setCounted] = useState(false);
  const counting = step === 'game' && countIn && !counted;
  const end = endInfo(info, settings);
  const upright = useHeldUpright();
  // Worked out once the game ends (the engine previews the resolve).
  const changes = useMemo(
    () => (result && changesFor ? changesFor(result) : undefined),
    [result, changesFor],
  );

  // A game without the count-in plays GO as it comes up (after Line up); the
  // count-in plays its own beeps with its numbers.
  useEffect(() => {
    if (step === 'game' && !countIn) mgSfx('mg.go');
  }, [step, countIn]);

  const Game = PUZZLES[info.id];
  if (!Game) return null;

  const players = playersOf(order, sitting);
  const ordered = players.flatMap((id) => hikers.filter((h) => h.id === id));
  if (step === 'lineup') {
    return (
      <LineUp
        hikers={hikers}
        initial={order}
        {...(isOpportunityGame(info) ? { why: 'Everyone gets a turn.' } : {})}
        {...(info.sitOut ? { sitOut: true } : {})}
        onGo={(next, out) => {
          setOrder(next);
          setSitting(out);
          setStep('game');
        }}
      />
    );
  }
  return (
    <>
      {/* The runner's clock: a Custom hike's Slower Minigames slows every game (56, section 9.7);
          stopped while it counts in (59, section 4) and while a phone is held upright (60, section 3). */}
      <GameSpeed.Provider value={counting || upright ? 0 : speedOf(settings)}>
        <CountingIn.Provider value={counting}>
          <Game
            settings={settings}
            hikers={ordered}
            seed={seed}
            onDone={(r) => setResult({ ...r, order: players })}
          />
        </CountingIn.Provider>
      </GameSpeed.Provider>
      {counting && <CountIn info={info} players={ordered} onDone={() => setCounted(true)} />}
      {result && (
        <EndScreen
          result={result}
          hikers={ordered}
          subtitle={end.subtitle}
          thing={end.thing}
          seed={seed}
          {...(changes ? { changes } : {})}
          onContinue={() => onDone(result)}
        />
      )}
    </>
  );
}
