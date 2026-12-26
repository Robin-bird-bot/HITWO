/**
 * One minigame on its own, full screen, for checking a game quickly
 * (dev only): `#debug-minigame?game=ropeSwing&tier=2&hikers=3&seed=4`.
 * The hikers are the testing tab's, in the four default colors, with made-up
 * packs. `&demo=1`: the game's bot plays it (for stills). `&countin=1`: it
 * counts in first, as in play (59, section 4); `&countin=3` (or 2, 1, go)
 * stays on that step, for stills. In Phone mode (`?device=phone`) it plays
 * on the phone layer, with its strips (60-phone-controls.md, section 5).
 * `&popup=1`: its challenge pop-up first, on the stage, as the Gallery opens
 * it (PLAY, Prepare with made-up packs; the phone's sheet in Phone mode), for
 * stills of the pop-up and of PLAY (63-phone-patch.md, sections 6 and 8).
 * Abandoned Ranger Station's `&lit=1`: the lights on and every bear shown
 * (64-touch-reworks.md, sections 1–2), e.g.
 * `#debug-minigame?game=creepyStation&tier=2&seed=4&lit=1`. `&coop=1`: pass
 * and play (72-pass-and-play.md, section 7.4), through its pop-up like
 * `&popup=1`, with two pretend players (the first two hikers are player 1's).
 * `&practice=any` (or 3, 1, 0): the pop-up as a hike has it, with this many
 * practices from its demo (94-practice-postcards-and-version.md, section 2);
 * `&id=` names the challenge whose count it keeps.
 * `&redraw=1`: everything redraws twice a second, as an online hike's screen
 * does with its ping and the answer, so a wait a redraw starts over never runs
 * out here either (93-co-op-continue-and-resume.md, section 1.4).
 * `&watch=1`: beside it, the same game as a player watching it would see it
 * (97-co-op-changes.md, section 4.2; `DebugWatched`).
 */
import { useEffect, useReducer, useState } from 'react';
import { defaultSettings, MINIGAME_BY_ID } from '../../minigames/catalog';
import { spotHiker, testPack } from '../../minigames/hikers';
import { PASS_AND_PLAY, pretendHikers, pretendTeams } from '../../minigames/coopTest';
import type { MinigameResult } from '../../minigames/types';
import { hashParams } from '../app/useHash';
import { CountIn } from '../minigames/CountIn';
import { DemoContext } from '../minigames/demo';
import { CountingIn, GameSpeed } from '../minigames/gameClock';
import { PUZZLES } from '../minigames/runners';
import { TEST_HIKERS } from '../minigames/testingSettings';
import { useIsPhone } from '../app/device';
import { PhoneGameLayer } from '../minigames/phone';
import { MinigameFlow } from '../minigames/MinigameFlow';
import { challengeFor, testHikers } from '../minigames/testPlay';
import { Stage } from '../stage/Stage';
import { DebugWatched } from './DebugWatched';

/** `&countin=3`, `2`, `1` or `go`: the step to stay on. */
const HOLD: Readonly<Record<string, number>> = { '3': 0, '2': 1, '1': 2, go: 3 };

/** The keys that say how the page opens the game: never handed to it as settings. */
const NOT_SETTINGS = [
  'game',
  'tier',
  'hikers',
  'seed',
  'demo',
  'countin',
  'popup',
  'coop',
  'redraw',
  'practice',
  'id',
  'watch',
];

const ignore = () => {};

/** `&redraw=1`: how often everything redraws, ms (online: the ping, then its answer). */
const REDRAW_MS = 500;

export function DebugMinigame({ hash }: { hash: string }) {
  const p = hashParams(hash);
  const redraws = p.get('redraw') === '1';
  const [, redraw] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    if (!redraws) return;
    const id = window.setInterval(redraw, REDRAW_MS);
    return () => window.clearInterval(id);
  }, [redraws]);
  const id = p.get('game') ?? 'resourceMemory';
  const info = MINIGAME_BY_ID.get(id);
  const Game = PUZZLES[id];
  const [done, setDone] = useState<MinigameResult | null>(null);
  const countParam = p.get('countin');
  const [counted, setCounted] = useState(false);
  const counting = countParam !== null && !counted;
  const hold = HOLD[countParam ?? ''];
  const phone = useIsPhone();
  if (!info || !Game) return <p style={{ color: '#fff' }}>No game “{id}”.</p>;
  const count = Number(p.get('hikers') ?? 3);
  const ids = TEST_HIKERS.slice(0, Math.max(1, Math.min(6, count)));
  const seed = Number(p.get('seed') ?? 1);
  // The four default colors, in order (58, section 19).
  const hikers = ids.map((h, i) => ({ ...spotHiker(h, i), pack: testPack(seed, h) }));
  // Anything else in the hash is a setting: &skin=rattlesnake, &floor=hot, &animal=bear.
  const extra = Object.fromEntries([...p.entries()].filter(([k]) => !NOT_SETTINGS.includes(k)));
  const settings = {
    ...defaultSettings(info),
    ...extra,
    tier: Number(p.get('tier') ?? 1),
    hikers: ids,
  };
  const coopOn = p.get('coop') === '1';
  const practiceParam = p.get('practice');
  if (p.get('popup') === '1' || coopOn || practiceParam !== null) {
    const challenge = challengeFor(info, settings);
    if (!challenge) return <p style={{ color: '#fff' }}>No pop-up for “{id}”.</p>;
    const made = testHikers(ids, 'madeUp');
    const coop = coopOn ? pretendTeams(made, { [PASS_AND_PLAY.id]: 'on' }) : undefined;
    return (
      <Stage>
        {/* &demo=1: the game's bot plays the real game too (for stills of the handoffs). */}
        <DemoContext.Provider value={p.get('demo') === '1'}>
          <MinigameFlow
            key={hash}
            challenge={challenge}
            hikers={pretendHikers(made, coop)}
            {...(coop ? { coop } : {})}
            settings={settings}
            {...(practiceParam === null
              ? {
                  testMode: true,
                  onBack: () => {
                    window.location.hash = '';
                  },
                }
              : {
                  practices: {
                    id: `debug:${p.get('id') ?? id}`,
                    limit: practiceParam === 'any' ? null : Number(practiceParam),
                  },
                  onFinish: (r: MinigameResult) => {
                    setDone(r);
                    window.location.hash = '';
                  },
                })}
          />
        </DemoContext.Provider>
      </Stage>
    );
  }
  if (p.get('watch') === '1')
    return (
      <DebugWatched key={hash} demo={p.get('demo') === '1'}>
        <Game settings={settings} hikers={hikers} seed={seed} onDone={ignore} />
      </DebugWatched>
    );
  const game = (
    <DemoContext.Provider value={p.get('demo') === '1'}>
      <GameSpeed.Provider value={counting ? 0 : 1}>
        <CountingIn.Provider value={counting}>
          {/* A new hash is a new game (old state could name a hiker who isn't playing). */}
          <Game key={hash} settings={settings} hikers={hikers} seed={seed} onDone={setDone} />
        </CountingIn.Provider>
      </GameSpeed.Provider>
    </DemoContext.Provider>
  );
  const countIn = counting && (
    <CountIn
      info={info}
      players={hikers}
      {...(hold !== undefined ? { hold } : {})}
      onDone={() => setCounted(true)}
    />
  );
  if (phone)
    return (
      <PhoneGameLayer>
        {game}
        {countIn}
      </PhoneGameLayer>
    );
  return (
    <div style={{ position: 'fixed', inset: 0, background: '#111a10' }}>
      <div style={{ position: 'absolute', left: 0, top: 0, width: 1280, height: 960 }}>
        {game}
        {countIn}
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
