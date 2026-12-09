/**
 * One minigame on its own, full screen, for checking a game quickly
 * (dev only): `#debug-minigame?game=ropeSwing&tier=2&hikers=3&seed=4`.
 * The hikers are the testing tab's, in the four default colors, with made-up
 * packs. `&demo=1`: the game's bot plays it (for stills).
 */
import { useState } from 'react';
import { defaultSettings, MINIGAME_BY_ID } from '../../minigames/catalog';
import { spotHiker, testPack } from '../../minigames/hikers';
import type { MinigameResult } from '../../minigames/types';
import { hashParams } from '../app/useHash';
import { DemoContext } from '../minigames/demo';
import { PUZZLES } from '../minigames/runners';
import { TEST_HIKERS } from '../minigames/testingSettings';

export function DebugMinigame({ hash }: { hash: string }) {
  const p = hashParams(hash);
  const id = p.get('game') ?? 'resourceMemory';
  const info = MINIGAME_BY_ID.get(id);
  const Game = PUZZLES[id];
  const [done, setDone] = useState<MinigameResult | null>(null);
  if (!info || !Game) return <p style={{ color: '#fff' }}>No game “{id}”.</p>;
  const count = Number(p.get('hikers') ?? 3);
  const ids = TEST_HIKERS.slice(0, Math.max(1, Math.min(6, count)));
  const seed = Number(p.get('seed') ?? 1);
  // The four default colors, in order (58, section 19).
  const hikers = ids.map((h, i) => ({ ...spotHiker(h, i), pack: testPack(seed, h) }));
  // Anything else in the hash is a setting: &skin=rattlesnake, &floor=hot, &animal=bear.
  const extra = Object.fromEntries(
    [...p.entries()].filter(([k]) => !['game', 'tier', 'hikers', 'seed', 'demo'].includes(k)),
  );
  const settings = {
    ...defaultSettings(info),
    ...extra,
    tier: Number(p.get('tier') ?? 1),
    hikers: ids,
  };
  return (
    <div style={{ position: 'fixed', inset: 0, background: '#111a10' }}>
      <div style={{ position: 'absolute', left: 0, top: 0, width: 1280, height: 960 }}>
        <DemoContext.Provider value={p.get('demo') === '1'}>
          <Game settings={settings} hikers={hikers} seed={seed} onDone={setDone} />
        </DemoContext.Provider>
      </div>
      {done && (
        <pre
          data-result
          style={{ position: 'absolute', left: 1290, top: 0, color: '#d3dfaf', fontSize: 12 }}
        >
          {JSON.stringify(done, null, 1)}
        </pre>
      )}
    </div>
  );
}
