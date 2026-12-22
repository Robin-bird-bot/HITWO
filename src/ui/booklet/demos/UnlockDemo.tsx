/**
 * Unlocking Hikers (81-booklet-second-edition.md, section 7, `unlock`): the
 * two ways to get a hiker. On the left a Random Hiker pack from the shop:
 * OPEN plays the real opening over the booklet, on a made-up pass
 * (`demoPass.ts`), and the hiker kept shows in its place. On the right Duke's
 * real Locked card: UNLOCK plays the real unlock, and the card opens. The
 * real pass never changes, and RESET puts both back.
 */
import { useEffect, useRef, useState } from 'react';
import { sfx } from '../../../audio/engine';
import { keyCost } from '../../../content/hikerLocks';
import { PACKS } from '../../../content/packs';
import { ROSTER_BY_ID } from '../../../content/roster';

import { CARD_H, CARD_W, HikerCard } from '../../hikers/HikerCard';
import { UNLOCK, UNLOCK_MS } from '../../select/keyWords';
import { Padlock } from '../../select/parts';
import select from '../../select/HikerSelect.module.css';
import { PackRip } from '../../shop/opening/PackRip';
import { PackFront } from '../../shop/packs/PackArt';
import { ShopContext } from '../../shop/shopContext';
import { ComputerBox } from '../../stage/ComputerBox';
import { prefersReducedMotion } from '../flip';
import {
  DemoButton,
  DemoButtons,
  DemoClose,
  DemoColumn,
  DemoLine,
  DemoWindow,
  Scaled,
} from './DemoParts';
import { packTable } from './demoPass';
import type { DemoProps } from './index';
import demos from './Demos.module.css';
import styles from './HikerDemos.module.css';

const LOCKED = 'duke';
/** Hiker Select's list card, whose padlock and unlock are drawn at this size. */
const LIST_W = 240;
const LIST_SCALE = LIST_W / CARD_W;
const LIST_H = CARD_H * LIST_SCALE;

const nameOf = (id: string) => ROSTER_BY_ID.get(id)?.name ?? id;

export function UnlockDemo({ phone }: DemoProps) {
  const [table, setTable] = useState<ReturnType<typeof packTable> | null>(null);
  /** The hiker kept from the pack, or `repeat` when a repeat was cashed in. */
  const [kept, setKept] = useState<string | null>(null);
  const [duke, setDuke] = useState<'locked' | 'lock' | 'card' | 'open'>('locked');
  const [line, setLine] = useState('');
  const timers = useRef<number[]>([]);
  const stop = () => timers.current.splice(0).forEach((t) => window.clearTimeout(t));
  useEffect(() => stop, []);

  const open = () =>
    setTable(
      packTable(Math.random, (out) => {
        const id = out.kept[0]?.id;
        setKept(id ?? 'repeat');
        setLine(
          id
            ? `${nameOf(id)} came out of the pack. In the shop, they’d be yours.`
            : 'A repeat pays golden caps or keys.',
        );
      }),
    );

  const unlock = () => {
    sfx('ui.unlock');
    const done = () => {
      setDuke('open');
      setLine(`${nameOf(LOCKED)} has joined your hikers!`);
    };
    if (prefersReducedMotion()) return done();
    setDuke('lock');
    timers.current.push(
      window.setTimeout(() => setDuke('card'), UNLOCK_MS / 2),
      window.setTimeout(done, UNLOCK_MS),
    );
  };

  const reset = () => {
    stop();
    setKept(null);
    setDuke('locked');
    setLine('');
  };

  const cost = keyCost(LOCKED);
  const scale = phone ? 0.86 : 0.88;
  const turning = duke === 'lock' || duke === 'card';
  const keptHiker = kept && kept !== 'repeat' ? kept : null;
  return (
    <DemoColumn phone={phone} side>
      <div className={`${styles.unlockRow} ${demos.sideMain}`}>
        <div className={styles.unlockSide}>
          {keptHiker ? (
            <Scaled width={LIST_W} height={LIST_H} scale={scale}>
              <HikerCard hikerId={keptHiker} scale={LIST_SCALE} art="list" foil={null} />
            </Scaled>
          ) : (
            <span className={styles.packStand} data-empty={!!kept || undefined}>
              <PackFront pack="randomHiker" height={Math.round(LIST_H * scale)} />
            </span>
          )}
          <DemoButton
            main
            disabled={!!kept}
            onClick={open}
            label={`Open the ${PACKS.randomHiker.name} pack`}
          >
            OPEN
          </DemoButton>
        </div>
        <div className={styles.unlockSide}>
          <Scaled width={LIST_W} height={LIST_H} scale={scale}>
            {duke === 'open' ? (
              <HikerCard hikerId={LOCKED} scale={LIST_SCALE} art="list" foil={null} />
            ) : (
              <div
                className={select.cellCard}
                data-locked=""
                data-lock="locked"
                data-unlocking={turning ? duke : undefined}
              >
                <HikerCard
                  hikerId={LOCKED}
                  scale={LIST_SCALE}
                  silhouette={duke !== 'card'}
                  noFlip
                  art="list"
                  foil={null}
                />
                <span className={select.padlock} data-falling={turning || undefined}>
                  <Padlock />
                </span>
              </div>
            )}
          </Scaled>
          <DemoButton main disabled={duke !== 'locked'} onClick={unlock} label="Unlock Duke">
            {UNLOCK}
          </DemoButton>
        </div>
      </div>
      <DemoLine>
        {line ||
          `A pack gives one hiker of three. ${nameOf(LOCKED)} takes ${cost} golden ${cost === 1 ? 'key' : 'keys'}.`}
      </DemoLine>
      <DemoButtons>
        <DemoButton onClick={reset} disabled={turning}>
          RESET
        </DemoButton>
      </DemoButtons>
      {table && (
        <DemoWindow dark>
          <ComputerBox z="1">
            <ShopContext.Provider value={table.shop}>
              <PackRip
                passId={table.passId}
                index={0}
                pack="randomHiker"
                inBundle={false}
                keeper={table.keeper}
                closeLabel="BACK TO THE BOOKLET"
                onStage={() => undefined}
                onBack={() => setTable(null)}
                onClose={() => setTable(null)}
              />
            </ShopContext.Provider>
          </ComputerBox>
          <DemoClose onClose={() => setTable(null)} />
        </DemoWindow>
      )}
    </DemoColumn>
  );
}
