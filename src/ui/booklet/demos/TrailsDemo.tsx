/**
 * Skill Trails (81-booklet-second-edition.md, section 7, `trails`): Finn's
 * real Skill Trails with 6 points at party level 6, in the demo's own game.
 * Learning and leveling work, at the real costs. A label by each part has a
 * thin line to it: PATH, TIER, STEP, LEVEL, POINTS and NEXT. LABELS turns
 * them on and off.
 */
import { useState } from 'react';
import { HikerPortrait } from '../../hikers/HikerPortrait';
import { partyProgress } from '../../trails/partyProgress';
import { TrailsBody } from '../../trails/SkillTrails';
import trails from '../../trails/SkillTrails.module.css';
import { trailsView } from '../../trails/trailsView';
import { CalloutLines } from './CalloutLines';
import { boxIn, sideSpot, useMeasured, type Callout, type Side } from './callouts';
import { Board, DemoButton, DemoButtons, DemoColumn } from './DemoParts';
import { demoHiker, trailsGame } from './demoState';
import type { DemoProps } from './index';
import { useDemoGame } from './kit';
import demos from './Demos.module.css';
import styles from './HikerDemos.module.css';

/** The board: a small header, then the map and its side panel. */
const BOARD = { w: 920, h: 755 };
const HEAD = 62;

/** Finn's own columns on the map, between and beside which the labels stand. */
const GAP = { one: 209, two: 401 };

/** A part of the map a label names, and the sides its line joins. */
interface Part {
  part: string;
  out: Side;
  into: Side;
}

/** The nth Tier I step (one a path), if it's ready to learn. */
const readyFirst = (n: 2 | 3): string =>
  `${'button[data-tier="1"] ~ '.repeat(n - 1)}button[data-tier="1"][data-state="open"] [data-shape]`;

/**
 * The labels: where each stands on the board, and what its lines join: every
 * part, or for `first` the first one that's there (Copydog, or once it's
 * learned, Whatcha Up To?). One with nothing left to name goes.
 */
const LABELS: readonly {
  id: string;
  word: string;
  x: number;
  y: number;
  to: readonly Part[];
  first?: true;
}[] = [
  {
    id: 'points',
    word: 'POINTS',
    x: 500,
    y: 31,
    to: [{ part: '[data-points]', out: 'right', into: 'left' }],
  },
  {
    id: 'path',
    word: 'PATH',
    x: 44,
    y: 88,
    to: [{ part: '[data-tree-name]', out: 'right', into: 'top' }],
  },
  {
    id: 'tier',
    word: 'TIER',
    x: GAP.one,
    y: 374,
    // Both ways along its row.
    to: [
      { part: 'button[data-tier="2"] [data-shape]', out: 'left', into: 'right' },
      {
        part: 'button[data-tier="2"] ~ button[data-tier="2"] [data-shape]',
        out: 'right',
        into: 'left',
      },
    ],
  },
  {
    id: 'step',
    word: 'STEP',
    x: GAP.one,
    y: 554,
    to: [{ part: 'button[data-state="learned"] [data-shape]', out: 'left', into: 'right' }],
  },
  {
    id: 'next',
    word: 'NEXT',
    x: GAP.two,
    y: 554,
    first: true,
    to: [
      { part: readyFirst(3), out: 'right', into: 'left' },
      { part: readyFirst(2), out: 'left', into: 'right' },
    ],
  },
  {
    id: 'level',
    word: 'LEVEL',
    x: 60,
    y: 726,
    to: [{ part: 'button[data-state="learned"] [data-pips]', out: 'top', into: 'bottom' }],
  },
];

function lines(layer: HTMLElement): Callout[] {
  const board = layer.parentElement;
  if (!board) return [];
  return LABELS.flatMap(({ id, to, first }) => {
    const label = boxIn(layer, board.querySelector(`[data-label="${id}"]`));
    const found = to.flatMap(({ part, out, into }) => {
      const box = boxIn(layer, board.querySelector(part));
      if (!label || !box) return [];
      return [{ id, out, into, from: sideSpot(label, out), to: sideSpot(box, into, 9) }];
    });
    return first ? found.slice(0, 1) : found;
  });
}

export function TrailsDemo({ phone }: DemoProps) {
  const g = useDemoGame(trailsGame);
  const [labels, setLabels] = useState(true);
  const [layer, setLayer] = useState<HTMLElement | null>(null);
  const finn = demoHiker(g.state, 'finn');
  const { level, points } = partyProgress(g.state);
  const drawn = useMeasured(layer, lines, g.state, 60) ?? [];
  const has = new Set(drawn.map((l) => l.id));
  return (
    <DemoColumn phone={phone} side>
      <Board width={BOARD.w} height={BOARD.h} className={styles.trailsBoard}>
        <div className={`${styles.trailsBox} ${demos.gameText}`}>
          <header style={{ height: HEAD }}>
            <HikerPortrait hikerId="finn" small className={styles.trailsFace} />
            <b>FINN</b>
            <span className={trails.levelWord}>PARTY LV {level}</span>
            <span className={styles.trailsPoints} data-points="">
              <b>
                {points} {points === 1 ? 'point' : 'points'}
              </b>{' '}
              to spend
            </span>
          </header>
          <TrailsBody
            view={trailsView(g.state, finn)}
            width={BOARD.w}
            height={BOARD.h - HEAD}
            hikerName={finn.name}
            onLearn={(stepId) => g.dispatch({ type: 'learnStep', hikerId: 'finn', stepId })}
          />
          {LABELS.map((l) => (
            <span
              key={l.id}
              className={styles.trailsLabel}
              data-label={l.id}
              data-show={(labels && has.has(l.id)) || undefined}
              style={{ left: l.x, top: l.y }}
            >
              {l.word}
            </span>
          ))}
          <div ref={setLayer} className={styles.cardLayer}>
            <CalloutLines lines={drawn} show={labels} light />
          </div>
        </div>
      </Board>
      <DemoButtons>
        <DemoButton on={labels} onClick={() => setLabels((v) => !v)}>
          LABELS
        </DemoButton>
        <DemoButton onClick={g.reset}>RESET</DemoButton>
      </DemoButtons>
    </DemoColumn>
  );
}
