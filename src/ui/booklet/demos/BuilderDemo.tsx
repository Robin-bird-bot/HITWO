/**
 * The Team Builder (78-the-booklet.md, section 6.1, `builder`): the real
 * lineup row and class cards from the Team Builder. Drag a class onto a spot
 * (or off it), then PICK MY TEAM runs the real `pickTeam` against this pass's
 * open hikers and shows the four. Nothing changes in Hiker Select, and the
 * pass is only read.
 */
import { useState, type CSSProperties } from 'react';
import { CLASS_NAMES } from '../../../content/classes';
import { lockOf } from '../../../content/hikerLocks';
import { ROSTER_BY_ID } from '../../../content/roster';
import { CLASS_IDS, type ClassId } from '../../../engine/types';
import { usePasses } from '../../app/gameStore';
import { debugEnabled } from '../../debug/debugEnabled';
import { useDrop } from '../../drag/drag';
import { HikerPortrait } from '../../hikers/HikerPortrait';
import parch from '../../parchment/parchment.module.css';
import {
  EMPTY_LINEUP,
  noneFit,
  pickTeam,
  setSpot,
  type Lineup,
  type TeamPick,
} from '../../select/teamBuilder';
import team from '../../select/TeamBuilder.module.css';
import { LineupSpot, StripCard } from '../../select/TeamBuilderWindow';
import { Board, DemoButton, DemoButtons, DemoColumn, DemoLine } from './DemoParts';
import type { DemoProps } from './index';
import styles from './Demos.module.css';

/** A spot's arg: `yours:2` (as the Team Builder names them). */
const spotOf = (arg: string | undefined): number | null => {
  const m = /^yours:(\d)$/.exec(arg ?? '');
  return m ? Number(m[1]) : null;
};

export function BuilderDemo({ phone }: DemoProps) {
  const [lineup, setLineup] = useState<Lineup>(EMPTY_LINEUP);
  const [picked, setPicked] = useState<TeamPick | null>(null);
  const unlocked = usePasses().active?.record.unlocked ?? [];
  const dev = debugEnabled();

  const change = (next: Lineup) => {
    setLineup(next);
    setPicked(null);
  };
  /** A class from the strip fills a spot; from another spot it moves there; off every spot, it leaves. */
  const drop = (cls: ClassId, from: string | undefined, to: string | null) => {
    const fromSpot = spotOf(from);
    let next = fromSpot === null ? lineup : setSpot(lineup, fromSpot, null);
    const toSpot = spotOf(to ?? undefined);
    if (toSpot !== null) next = setSpot(next, toSpot, cls);
    change(next);
  };
  const spots = useDrop('bookTeamSpot', {
    accepts: (p) => p.kind === 'class',
    onDrop: (p, arg) => {
      if (p.kind === 'class' && arg) drop(p.cls, p.from, arg);
    },
  });
  const off = useDrop('bookTeamOff', {
    accepts: (p) => p.kind === 'class' && !!p.from,
    onDrop: (p) => {
      if (p.kind === 'class') drop(p.cls, p.from, null);
    },
  });

  const pick = () =>
    setPicked(pickTeam(lineup, (id) => lockOf(id, unlocked, dev) === 'open', Math.random));

  return (
    <DemoColumn phone={phone} side>
      <div className={`${styles.builderBoard} ${styles.sideMain}`} {...off.props()}>
        <Board width={660} height={phone ? 545 : 470}>
          <div className={team.yours}>
            <span className={`${parch.pix} ${team.label}`}>YOUR TEAM</span>
            <div className={team.bigSpots}>
              {lineup.map((cls, s) => (
                <LineupSpot
                  key={s}
                  arg={`yours:${s}`}
                  cls={cls}
                  size="big"
                  drop={spots.props(`yours:${s}`)}
                  onClear={() => change(setSpot(lineup, s, null))}
                />
              ))}
            </div>
          </div>
          <span className={`${parch.pix} ${team.label} ${styles.builderLabel}`}>
            DRAG A CLASS ONTO A SPOT
          </span>
          <div className={`${team.classStrip} ${styles.builderStrip}`}>
            {CLASS_IDS.map((cls) => (
              <StripCard key={cls} cls={cls} />
            ))}
          </div>
        </Board>
      </div>
      {picked ? (
        <div className={styles.portraits} aria-label="Your team">
          {picked.party.map((id, i) =>
            id ? (
              <span
                key={i}
                className={styles.portraitWrap}
                title={ROSTER_BY_ID.get(id)?.name}
                style={{ '--c': '#2E7D6B' } as CSSProperties}
              >
                <HikerPortrait
                  hikerId={id}
                  view="face"
                  aspect={1}
                  art="list"
                  small
                  foil={null}
                  style={{ width: 52, height: 52, borderRadius: '50%' }}
                />
              </span>
            ) : null,
          )}
          <DemoLine>
            {picked.missing.length
              ? picked.missing.map((m) => noneFit(m.cls)).join(' ')
              : picked.party
                  .map((id) => (id ? ROSTER_BY_ID.get(id)?.name : null))
                  .filter(Boolean)
                  .join(', ')}
          </DemoLine>
        </div>
      ) : (
        <DemoLine>
          {lineup.some(Boolean)
            ? `Your team: ${lineup.map((c) => (c ? CLASS_NAMES[c] : 'Any class')).join(', ')}.`
            : 'Empty spots take any class.'}
        </DemoLine>
      )}
      <DemoButtons>
        <DemoButton main onClick={pick}>
          PICK MY TEAM
        </DemoButton>
        <DemoButton
          onClick={() => {
            setLineup(EMPTY_LINEUP);
            setPicked(null);
          }}
        >
          RESET
        </DemoButton>
      </DemoButtons>
    </DemoColumn>
  );
}
