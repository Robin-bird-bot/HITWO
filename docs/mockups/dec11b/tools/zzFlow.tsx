/** Throwaway: a minigame's pop-up and flow on the stage, for phone checks. #zz-flow?game=hailstorm */
import { defaultSettings, MINIGAME_BY_ID } from './minigames/catalog';
import { hashParams } from './ui/app/useHash';
import { MinigameFlow } from './ui/minigames/MinigameFlow';
import { TEST_HIKERS } from './ui/minigames/testingSettings';
import { challengeFor, testHikers } from './ui/minigames/testPlay';
import { Stage } from './ui/stage/Stage';

export function ZzFlow() {
  const p = hashParams(window.location.hash);
  const id = p.get('game') ?? 'hailstorm';
  const info = MINIGAME_BY_ID.get(id)!;
  const ids = TEST_HIKERS.slice(0, 3);
  const settings = { ...defaultSettings(info), tier: 2, hikers: ids };
  const hikers = testHikers(ids, 'lots');
  const challenge = challengeFor(info, settings)!;
  return (
    <Stage>
      <MinigameFlow challenge={challenge} hikers={hikers} settings={settings} testMode={p.get("test") === "1"} onFinish={() => undefined} />
    </Stage>
  );
}
