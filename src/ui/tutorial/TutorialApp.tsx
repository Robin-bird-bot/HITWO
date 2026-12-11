/**
 * The tutorial (49-tutorial-gallery-and-rewards.md, section 9): the real
 * screens, driven by the script (controller.ts), with Ranger Finn's layer
 * over them.
 *
 * Nothing is kept but the lessons finished: Hiker Select's unlocks and
 * lineups live in memory here, packing goes nowhere, the game is the store's
 * sandbox, and the run clock stays off.
 *
 * Coming to the trail from another screen, it opens on the loading screen
 * as a hike does, and Ranger Finn waits behind it (63-phone-patch.md,
 * section 8).
 */
import { useState, useSyncExternalStore } from 'react';
import { LESSONS } from '../../content/tutorial';
import type { TrailPass } from '../../store/passes';
import { back, boxAt, jump, next, nextLesson, skip } from '../../tutorial/run';
import { opensOnLoading, type TutSetup } from '../../tutorial/setups';
import { skipAction } from '../../tutorial/skip';
import { resolveTargets } from '../../tutorial/targets';
import { gameStore, useGame } from '../app/gameStore';
import { GameScreen } from '../game/GameScreen';
import { useLoadingShown } from '../loading/loadingShown';
import type { MenuWindow } from '../menu/menuFlow';
import { MenuScreen } from '../menu/MenuScreen';
import { PackingBackdrop, PackingScreen } from '../packing/PackingScreen';
import { SelectBackground } from '../select/background/SelectBackground';
import { HikerSelect } from '../select/HikerSelect';
import { EMPTY_BUILDS, type TeamBuilds } from '../select/teamBuilder';
import { Stage } from '../stage/Stage';
import type { Tutorial } from './controller';
import { TutorialOverlay } from './TutorialOverlay';

const noop = () => undefined;

export function TutorialApp({
  tutorial,
  pass,
  onExit,
}: {
  tutorial: Tutorial;
  pass: TrailPass;
  /** Leaves the tutorial for the menu, with this window open. */
  onExit(window: MenuWindow): void;
}) {
  const { run, setup } = useSyncExternalStore(tutorial.subscribe, tutorial.get);
  const box = run.end ? null : boxAt(LESSONS, run);
  const game = useGame();
  const key = run.setupKey;

  // Hiker Select's unlocks and lineups, in memory only.
  const [unlocked, setUnlocked] = useState<string[]>([]);
  const [builds, setBuilds] = useState<TeamBuilds>(EMPTY_BUILDS);

  // The screen before this subsection's, so the trail knows if it's being come to.
  const [shown, setShown] = useState<{
    key: number;
    screen: TutSetup['screen'];
    entering: boolean;
  }>(() => ({ key, screen: setup.screen, entering: opensOnLoading(null, setup.screen) }));
  if (shown.key !== key) {
    setShown({ key, screen: setup.screen, entering: opensOnLoading(shown.screen, setup.screen) });
  }
  const entering = shown.key === key ? shown.entering : opensOnLoading(shown.screen, setup.screen);
  const loading = useLoadingShown();

  const onSkip = () => {
    const action = skipAction(box?.wait, gameStore.getState());
    // The game hears it and the box moves on; otherwise it just moves on.
    if (action && gameStore.dispatch(action).ok) return;
    tutorial.update((r) => skip(LESSONS, r));
  };

  let screen = null;
  switch (setup.screen) {
    case 'menu':
      screen = (
        <Stage>
          <MenuScreen
            key={key}
            pass={pass}
            intro={false}
            onContinue={noop}
            onNewHike={noop}
            onSwitchPass={noop}
            tutorialWindow={box?.view === 'slots' ? 'slotsNew' : null}
          />
        </Stage>
      );
      break;
    case 'select':
      screen = (
        <Stage backdrop={<SelectBackground />}>
          <HikerSelect
            key={key}
            remembered={null}
            keys={{
              unlocked,
              dev: false,
              // Keys are free in the tutorial: nothing on a pass is spent.
              wallet: null,
              onUnlock: (id) => setUnlocked((u) => (u.includes(id) ? u : [...u, id])),
            }}
            team={{ builds, onSave: setBuilds }}
            onStart={noop}
            onBack={noop}
          />
        </Stage>
      );
      break;
    case 'pack':
      screen = (
        <Stage backdrop={<PackingBackdrop look="trailmate" />}>
          <PackingScreen
            key={key}
            seed={setup.seed}
            hikers={setup.hikers}
            look="trailmate"
            onBack={noop}
            onTitle={noop}
            onDone={noop}
          />
        </Stage>
      );
      break;
    case 'game':
      screen = game && (
        <GameScreen
          key={key}
          state={game}
          sandbox
          entering={entering}
          onQuit={() => onExit('tutorials')}
        />
      );
      break;
  }

  return (
    <>
      {screen}
      {!loading && (
        <TutorialOverlay
          lessons={LESSONS}
          run={run}
          targets={resolveTargets(box?.targets ?? [], game)}
          onNext={() => tutorial.update((r) => next(LESSONS, r))}
          onBack={() => tutorial.update((r) => back(LESSONS, r))}
          onSkip={onSkip}
          onJump={(lesson, sub) => tutorial.update((r) => jump(r, lesson, sub))}
          onLeave={() => onExit('tutorials')}
          onNextLesson={() => tutorial.update((r) => nextLesson(LESSONS, r))}
          onToTutorials={() => onExit('tutorials')}
          onStartHike={() => onExit('slotsNew')}
          onMenu={() => onExit(null)}
        />
      )}
    </>
  );
}
