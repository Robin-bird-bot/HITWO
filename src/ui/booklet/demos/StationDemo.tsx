/**
 * Ranger Stations and Caps (81-booklet-second-edition.md, section 7,
 * `station`): a small counter at Finn's station, the real one cut down to
 * two items, a bundle and a blueprint from a real stock roll, and Wyatt's
 * real pack under it. Buying and selling use the station's own windows and
 * actions, on the demo's own game.
 */
import { useState } from 'react';
import { ITEMS } from '../../../content';
import { findOffer, type Action } from '../../../engine';
import type { DropTarget } from '../../drag/drag';
import { buyDrop, sellDrop } from '../../drag/dropRules';
import { BuyDialog } from '../../station/BuyDialog';
import { Counter } from '../../station/Counter';
import { Packs, type SaleRequest } from '../../station/Packs';
import { SellConfirm } from '../../station/SellConfirm';
import { offerName } from '../../station/stationLook';
import { resourceName } from '../../scavenge/cardLook';
import { DemoButton, DemoButtons, DemoColumn, DemoLine, DemoWindow, Scaled } from './DemoParts';
import { demoHiker, stationGame } from './demoState';
import type { DemoProps } from './index';
import { useDemoGame } from './kit';
import styles from './Demos.module.css';

export function StationDemo({ phone }: DemoProps) {
  const game = useDemoGame(stationGame);
  const { state } = game;
  const [buying, setBuying] = useState<string | null>(null);
  const [selling, setSelling] = useState<SaleRequest | null>(null);
  const [said, setSaid] = useState<string | null>(null);

  const run = (action: Action) => {
    if (action.type === 'buy') {
      const offer = state.station && findOffer(state.station, action.offerId);
      if (state.station && offer) {
        setSaid(`Bought: ${offerName(state.station, offer.id)}. ${offer.price} caps spent.`);
      }
    } else if (action.type === 'sell') {
      const wyatt = demoHiker(state, 'wyatt');
      const item = wyatt.inventory.bag.find((i) => i.uid === action.itemUid);
      const what = item
        ? (ITEMS[item.itemId]?.name ?? 'item')
        : `${action.count ?? 1} ${resourceName(action.resource ?? '')}`;
      setSaid(`Sold: ${what}.`);
    }
    game.dispatch(action);
    setBuying(null);
    setSelling(null);
  };
  const sellTarget: DropTarget = {
    accepts: (p) => !!sellDrop(state, p),
    onDrop: (p) => {
      const sale = sellDrop(state, p);
      if (sale) setSelling(sale);
    },
  };
  const buyTarget: DropTarget = {
    accepts: (p, id) => !!id && !!buyDrop(state, p, id),
    onDrop: (p, id) => {
      const action = id ? buyDrop(state, p, id) : null;
      if (action?.type === 'buy') setBuying(action.offerId);
    },
  };

  return (
    <DemoColumn phone={phone} side="fit">
      <Scaled
        width={640}
        height={408}
        scale={phone ? 0.77 : 0.712}
        className={`${styles.gameText} ${styles.sideMain}`}
      >
        <Counter state={state} flipped={null} onPick={setBuying} sellDrop={sellTarget} small />
      </Scaled>
      <Scaled width={368} height={170} scale={phone ? 0.68 : 0.76} className={styles.packSpot}>
        <Packs
          state={state}
          onSell={setSelling}
          onDispatch={game.dispatch}
          buyDrop={buyTarget}
          sellNote="You can also drag it onto the sell box."
        />
      </Scaled>
      <DemoLine>{said ?? 'Tap something in the pack to sell it.'}</DemoLine>
      <DemoButtons>
        <DemoButton
          onClick={() => {
            setSaid(null);
            game.reset();
          }}
        >
          RESET
        </DemoButton>
      </DemoButtons>
      {buying && (
        <DemoWindow>
          <BuyDialog state={state} offerId={buying} onBuy={run} onClose={() => setBuying(null)} />
        </DemoWindow>
      )}
      {selling && (
        <DemoWindow>
          <SellConfirm
            state={state}
            sale={selling}
            onSell={run}
            onCancel={() => setSelling(null)}
          />
        </DemoWindow>
      )}
    </DemoColumn>
  );
}
