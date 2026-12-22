/**
 * Leveling Up (81-booklet-second-edition.md, section 7, `levelup`): LEVEL 1
 * to LEVEL 5, the level the party is reaching. A tap plays the night's real
 * level-up in the box: the XP bar fills, PARTY LEVEL N! stamps on, then the
 * reel spins with that level's real odds until STOP. Each play is a new roll
 * by the engine, in the demo's own game; AGAIN plays the same level again.
 */
import { useEffect, useState } from 'react';
import { sfx } from '../../../audio/engine';
import { BALANCE } from '../../../config/balance';
import { partyOf, xpForLevel } from '../../../engine';
import { useReducedMotion } from '../../app/useReducedMotion';
import { LevelReel } from '../../night/LevelReel';
import night from '../../night/NightCamp.module.css';
import { PartyBar } from '../../night/PartyBar';
import { oddsChips } from '../../night/reel';
import { Board, DemoButton, DemoButtons, DemoColumn } from './DemoParts';
import { levelUpGame } from './demoState';
import type { DemoProps } from './index';
import { useDemoGame } from './kit';
import demos from './Demos.module.css';
import styles from './HikerDemos.module.css';

const LEVELS = [1, 2, 3, 4, 5] as const;
/** The board: the recap's bar and reel at their own size, the reel's window cut to this width. */
const BOARD = { w: 640, h: 566 };
const REEL_W = 600;
/** How long the bar takes to fill (Claude's call). */
const FILL_MS = 900;

/** Another seed each play: a new landing. */
const newSeed = () => Math.floor(Math.random() * 1e9);

type Stage = 'pick' | 'start' | 'fill' | 'stamp' | 'reel';

export function LevelUpDemo({ phone }: DemoProps) {
  const reduced = useReducedMotion();
  const [level, setLevel] = useState(1);
  const [play, setPlay] = useState(0);
  const [stage, setStage] = useState<Stage>('pick');
  const [won, setWon] = useState(false);
  const [bonus, setBonus] = useState(0);
  const g = useDemoGame(() => levelUpGame(1, newSeed()));

  const start = (l: number) => {
    setLevel(l);
    setPlay((n) => n + 1);
    setWon(false);
    setBonus(0);
    setStage(reduced ? 'stamp' : 'start');
    g.start(levelUpGame(l, newSeed()));
  };

  // The bar fills, the level stamps on, then the reel comes up under it.
  useEffect(() => {
    if (stage === 'pick' || stage === 'reel') return;
    if (stage === 'start') {
      const frame = requestAnimationFrame(() => setStage('fill'));
      return () => cancelAnimationFrame(frame);
    }
    if (stage === 'stamp') sfx('levelUp');
    const next = window.setTimeout(
      () => setStage(stage === 'fill' ? 'stamp' : 'reel'),
      stage === 'fill' ? FILL_MS : BALANCE.ui.overhaul.camp.reel.afterStampMs,
    );
    return () => window.clearTimeout(next);
  }, [stage, play]);

  const up = stage === 'stamp' || stage === 'reel';
  // Until it's reached, the bar is the level before's; with the reel up, the new one's.
  const barLevel = stage === 'reel' ? level : level - 1;
  const of = xpForLevel(barLevel + 1) - xpForLevel(barLevel);
  const into = stage === 'reel' ? bonus : up || stage === 'fill' ? of : 0;
  const points = partyOf(g.state).points;

  return (
    <DemoColumn phone={phone} side>
      <div className={demos.chips} role="group" aria-label="The level the party reaches">
        {LEVELS.map((l) => (
          <button
            key={l}
            type="button"
            className={demos.chip}
            data-on={(stage !== 'pick' && level === l) || undefined}
            aria-pressed={stage !== 'pick' && level === l}
            onClick={() => start(l)}
          >
            LEVEL {l}
          </button>
        ))}
      </div>
      <Board width={BOARD.w} height={BOARD.h} className={styles.nightBoard}>
        <div key={play} className={`${styles.levelNight} ${demos.gameText}`}>
          {up && <div className={night.rays} data-won={won || undefined} aria-hidden="true" />}
          <PartyBar
            level={up ? level : level - 1}
            pop={up}
            share={Math.min(1, into / of)}
            into={into}
            of={of}
            stamped={up ? level : undefined}
            bonus={bonus > 0}
            reduced={reduced}
            width={REEL_W}
            {...(stage === 'fill' ? { fillMs: FILL_MS } : {})}
          />
          {stage === 'reel' ? (
            <LevelReel
              state={g.state}
              level={level}
              reduced={reduced}
              demo={{ width: REEL_W }}
              onRoll={() => g.dispatch({ type: 'rollLevel' })}
              onGive={(hikerId) => g.dispatch({ type: 'giveRollTrinket', hikerId })}
              onLanded={(e) => {
                setWon(!!e);
                if (e?.outcome === 'xp' && e.xp) setBonus((b) => b + e.xp!);
              }}
            />
          ) : (
            stage === 'pick' && (
              <div className={styles.levelOdds}>
                <b>THE REEL’S ODDS AT LEVEL 1</b>
                <ul>
                  {oddsChips(1).map((c) => (
                    <li key={c.key}>
                      <i style={{ background: c.color }} />
                      {c.label} <em>{c.chance}</em>
                    </li>
                  ))}
                </ul>
              </div>
            )
          )}
        </div>
      </Board>
      <DemoButtons>
        <DemoButton main disabled={stage === 'pick'} onClick={() => start(level)}>
          AGAIN
        </DemoButton>
        {points > 0 && won && (
          <span className={styles.levelPoints} role="status">
            {points} {points === 1 ? 'point' : 'points'} to spend.
          </span>
        )}
      </DemoButtons>
    </DemoColumn>
  );
}
