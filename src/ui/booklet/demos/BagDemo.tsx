/**
 * Your Pack (81-booklet-second-edition.md, section 7, `bag`): Wyatt's real
 * bag and worn slots, his and Finn's real frames, and one map tile. A tap
 * uses an item (put on, eat, drink, set up), dragging one onto Finn gives it,
 * and dragging one onto the tile asks, then DROP. All through the game's own
 * rules (`packClick`, `portraitDrop`, `mapDropOptions`) and actions.
 */
import { useState } from 'react';
import { ITEMS } from '../../../content';
import { validateAction, type Action, type EquipSlot } from '../../../engine';
import { DropAsk, type DropAskProps } from '../../drag/DropAsk';
import { useDrop, type DragPayload } from '../../drag/drag';
import { mapDropOptions, portraitDrop, slotDrop } from '../../drag/dropRules';
import { ItemDropsContext, type ItemDrops } from '../../drag/itemDrops';
import { packClick, type PackClick } from '../../game/packClick';
import { Bag, Equipped, type StashPick } from '../../panels/TurnPanel';
import { PartyFrame } from '../../panels/PartyFrames';
import { BookBoard, type BookView } from './BookBoard';
import { DemoButton, DemoButtons, DemoColumn, DemoLine, DemoWindow, Scaled } from './DemoParts';
import { demoHiker, packGame } from './demoState';
import type { DemoProps } from './index';
import { useDemoGame } from './kit';
import styles from './Demos.module.css';

/** The strip of trail under the pack, and where it looks. */
const GROUND = { w: 551, h: 130 };
const VIEW: BookView = { zoom: 0.8, tile: 't-a', dx: 40 };

export function BagDemo({ phone }: DemoProps) {
  const game = useDemoGame(packGame);
  const { state, dispatch } = game;
  const wyatt = demoHiker(state, 'wyatt');
  const [said, setSaid] = useState<string | null>(null);
  const [ask, setAsk] = useState<Omit<DropAskProps, 'onCancel'> | null>(null);

  const itemOf = (p: DragPayload) =>
    p.kind === 'item'
      ? state.hikers.find((h) => h.id === p.hikerId)?.inventory.bag.find((i) => i.uid === p.itemUid)
      : undefined;
  const nameOf = (p: DragPayload) => ITEMS[itemOf(p)?.itemId ?? '']?.name ?? 'item';
  const run = (action: Action, line: string) => {
    const why = validateAction(state, action);
    if (!why) dispatch(action);
    setSaid(why ?? line);
  };
  const click = (c: PackClick) => {
    if (c.kind === 'do') run(c.action, c.line);
    else if (c.kind === 'blocked') setSaid(c.why);
  };
  const pick = (p: StashPick) => {
    if (p.kind === 'item') click(packClick(state, wyatt, p.uid));
    if (p.kind === 'equipped') {
      const name = ITEMS[wyatt.inventory.equipped[p.slot]?.itemId ?? '']?.name ?? 'clothes';
      run({ type: 'takeOff', hikerId: 'wyatt', slot: p.slot }, `Took off the ${name}.`);
    }
  };

  const drops: ItemDrops = {
    packs: true,
    slot: {
      accepts: (p, slot) => !!slot && !!slotDrop(state, p, slot as EquipSlot),
      onDrop: (p, slot) => {
        const action = slot ? slotDrop(state, p, slot as EquipSlot) : null;
        if (action) run(action, `Put on the ${nameOf(p)}.`);
      },
    },
    portrait: {
      accepts: (p, id) => !!id && !!portraitDrop(state, p, id),
      onDrop: (p, id) => {
        const d = id ? portraitDrop(state, p, id) : null;
        if (!d || !id) return;
        if (d.kind === 'no') setSaid(d.why);
        else if (d.kind === 'give') {
          const from = p.kind === 'item' ? demoHiker(state, p.hikerId).name : 'Wyatt';
          run(d.action, `${from} gave ${demoHiker(state, id).name} the ${nameOf(p)}.`);
        } else if (d.kind !== 'trade') run(d.action, `Ate a bite of ${nameOf(p)}.`);
      },
    },
  };
  const tileDrop = useDrop('bookPackTile', {
    accepts: (p) => mapDropOptions(state, p).length > 0,
    onDrop: (p, _arg, at) => {
      const name = nameOf(p);
      setAsk({
        at,
        title: name.toUpperCase(),
        options: mapDropOptions(state, p).map((o) => ({
          label: o.label,
          ...(o.kind === 'drop' ? { tone: 'danger' as const } : {}),
          onChoose: () => {
            setAsk(null);
            if (o.kind === 'use') click(o.click);
            else run(o.action, `Dropped the ${name}.`);
          },
        })),
      });
    },
  });
  const frame = phone ? 0.7 : 0.84;
  const card = phone ? 46 : 64;

  return (
    <ItemDropsContext.Provider value={drops}>
      <DemoColumn phone={phone} scroll className={styles.packColumn}>
        <div className={styles.packFrames}>
          {state.hikers.map((h) => (
            <Scaled key={h.id} width={306} height={112} scale={frame}>
              <PartyFrame state={state} hikerId={h.id} />
            </Scaled>
          ))}
        </div>
        <div className={`${styles.paper} ${styles.packRow}`}>
          <Bag state={state} hiker={wyatt} onPick={pick} cardPx={card} />
          <Equipped hiker={wyatt} onPick={pick} cardPx={card} />
        </div>
        <div className={styles.packGround} {...tileDrop.props('t-a')}>
          <BookBoard
            state={state}
            hikers={state.hikers}
            selectedId="wyatt"
            view={VIEW}
            board={GROUND}
          />
          <span>
            {demoHiker(state, 'finn').inventory.bag.length
              ? `Finn has: ${demoHiker(state, 'finn')
                  .inventory.bag.map((i) => ITEMS[i.itemId]?.name)
                  .join(', ')}.`
              : 'The tile Wyatt and Finn are on.'}
          </span>
        </div>
        <DemoLine>{said ?? 'Tap an item, or drag it onto Finn or the tile.'}</DemoLine>
        <DemoButtons>
          <DemoButton
            onClick={() => {
              setSaid(null);
              setAsk(null);
              game.reset();
            }}
          >
            RESET
          </DemoButton>
        </DemoButtons>
        {ask && (
          <DemoWindow clear>
            <DropAsk {...ask} onCancel={() => setAsk(null)} />
          </DemoWindow>
        )}
      </DemoColumn>
    </ItemDropsContext.Provider>
  );
}
