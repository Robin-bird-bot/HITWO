/**
 * Trail Gauntlet on the GPS (48-hikers-games-and-gallery.md, section 9.10):
 * one little game after another, with the Dec 6 look
 * (50-gallery-mode-fixes-and-new-looks.md, section 10; mock-up
 * `docs/mockups/dec6/trail-gauntlet/jump.png`): a forest trail; a ribbon
 * banner with the big word and its timer running down under it; the run's
 * games in a row; and each little game played on the trail (the rolling log
 * for JUMP). The pixel art is in `GauntletScene.tsx` and `art.ts`.
 */
import { useEffect, useRef, useState } from 'react';
import { BALANCE } from '../../../config/balance';
import { RED } from '../../../minigames/greens';
import { current, playing as hikerPlaying, turnWord } from '../../../minigames/quick/turns';
import { gauntletBot, type GauntletAction } from '../../../minigames/trailGauntlet/bot';
import {
  hatTo,
  newGauntlet,
  press,
  PROMPT,
  result,
  swatKey,
  tick,
  type Key,
} from '../../../minigames/trailGauntlet/logic';
import { useReducedMotion } from '../../app/useReducedMotion';
import { useDemoBot, useDemoMode } from '../demo';
import { tierOf, type PuzzleRunProps } from '../puzzleProps';
import { toScene } from '../sceneCoords';
import { mgSfx } from '../sound';
import { Squares } from '../quick/TurnBar';
import { useFixedLoop, useKeys, useReportOnce } from '../quick/useQuick';
import { GameShell, Scene } from '../shell/GameShell';
import { ALL_ART, DODGE_TAP_Y, LAYER, SWAT_SPOTS, timerLeft } from './art';
import { GamesRow, GauntletBanner, MicroScene } from './GauntletScene';

const TG = BALANCE.minigames.trailGauntlet;
const KEY: Readonly<Record<string, Key>> = {
  ArrowUp: 'up',
  w: 'up',
  ArrowDown: 'down',
  s: 'down',
  ArrowLeft: 'left',
  a: 'left',
  ArrowRight: 'right',
  d: 'right',
  ' ': 'action',
  Enter: 'action',
};
export function TrailGauntlet({ settings, hikers, seed, onDone, still = false }: PuzzleRunProps) {
  const tier = tierOf(settings);
  const [game, setGame] = useState(() =>
    newGauntlet(
      { tier },
      hikers.map((h) => h.id),
      seed,
    ),
  );
  const sceneRef = useRef<HTMLDivElement>(null);
  const running = !still && !game.over;
  const demo = useDemoMode();
  const reduced = useReducedMotion();
  // The little games' art, loaded up front so each shows as it starts.
  useEffect(() => {
    if (still) return;
    for (const src of ALL_ART) new Image().src = src;
  }, [still]);
  useFixedLoop(running, setGame, tick);
  useReportOnce(game, still, onDone, result);
  const who = current(game.turns);
  const byId = (id: string) => hikers.find((h) => h.id === id)!;

  const act = (a: GauntletAction) => {
    const out = typeof a === 'object' ? hatTo(game, a.hat) : press(game, a);
    if (out === game) return;
    if (typeof a !== 'object')
      mgSfx(game.micro.kind === 'mash' ? 'mg.tick' : 'ui.click', { volume: 0.6 });
    setGame(out);
  };
  useKeys(running, (k) => {
    const key = KEY[k];
    if (!key) return false;
    act(key);
    return true;
  });
  useDemoBot(demo && running, game, gauntletBot, act);

  const verdict = game.stage === 'result' ? (game.won ? 'won' : 'lost') : '';
  useEffect(() => {
    if (verdict) mgSfx(verdict === 'won' ? 'mg.point' : 'mg.miss');
  }, [verdict]);

  const m = game.micro;
  const t = game.stageTime;
  const play = game.stage === 'play' && hikerPlaying(game.turns);
  const name = who ? byId(who).name.toUpperCase() : '';
  const hiker = who ? byId(who) : hikers[0];
  const tap = (x: number, y: number) => {
    switch (m.kind) {
      case 'swat': {
        const [fx, fy] = SWAT_SPOTS[m.spot]!;
        act(Math.hypot(x - fx, y - fy) < 26 ? swatKey(m.spot) : swatKey((m.spot + 1) % 4));
        return;
      }
      case 'pick':
        act(x < 135 ? 'left' : x < 185 ? 'down' : 'right');
        return;
      case 'dodge':
        act(y < DODGE_TAP_Y ? 'up' : 'down');
        return;
      case 'duck':
        act('down');
        return;
      case 'catch':
        act({ hat: x });
        return;
      default:
        act('action');
    }
  };

  // The banner: the game's word, then GOT IT! or MISSED! (red, a mistake); empty between hikers.
  const live = hikerPlaying(game.turns) && !game.over;
  const bannerWord = !live
    ? ''
    : game.stage === 'result'
      ? game.won
        ? 'GOT IT!'
        : 'MISSED!'
      : PROMPT[m.kind];

  return (
    <GameShell
      ref={sceneRef}
      still={still}
      name="TRAIL GAUNTLET"
      tier={tier}
      meter={{
        label: `GAME ${game.index + 1} OF ${game.order.length}`,
        value: game.index / game.order.length,
      }}
      hint="DO WHAT THE BIG WORD SAYS, QUICK! ARROWS, SPACE, OR TAP."
      banner={!game.over && who && !hikerPlaying(game.turns) ? `${name}, YOUR TURN` : null}
      hikers={hikers}
      word={(id) => turnWord(game.turns, id)}
      active={game.over ? undefined : who}
      extra={(id) =>
        id === who && !game.over ? (
          <Squares total={TG.tiers[tier].lives} lit={game.lives} label="Lives" />
        ) : null
      }
      onPointerMove={(e) => {
        if (!running || demo || m.kind !== 'catch') return;
        const p = toScene(sceneRef.current, e.clientX, e.clientY);
        setGame((s) => hatTo(s, p.x));
      }}
      onPointerDown={(e) => {
        if (!running || demo || !play) return;
        e.preventDefault();
        const p = toScene(sceneRef.current, e.clientX, e.clientY);
        tap(p.x, p.y);
      }}
    >
      <Scene>
        <image
          href={LAYER.forest}
          width={320}
          height={240}
          style={{ imageRendering: 'pixelated' }}
        />
        <MicroScene game={game} hiker={hiker} motion={!still && !reduced} />
        <GamesRow order={game.order} index={game.index} />
        <GauntletBanner
          word={bannerWord}
          left={timerLeft(game.stage, t, m.sec, live)}
          {...(game.stage === 'result' && !game.won ? { color: RED } : {})}
        />
      </Scene>
    </GameShell>
  );
}
