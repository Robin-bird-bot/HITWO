/**
 * The Cosmetics tab's TABLE SKINS (55-medium-fixes-caps-and-the-shop.md,
 * section 19; shop-tables.png): the four skins on small benches, each with
 * its name and its price, `EQUIP` or `EQUIPPED`; then `PREVIEW · {SKIN}`, the
 * picked one on a full bench (click a card to pick it; the equipped one at
 * first), and the line saying both benches use it.
 */
import { useState } from 'react';
import { BALANCE } from '../../../config/balance';
import {
  DEFAULT_TABLE_SKIN,
  TABLE_SKIN_BY_ID,
  TABLE_SKINS,
  type TableSkinId,
} from '../../../content/tableSkins';
import { ownLook, owns, type Price } from '../../../store/shop';
import { passStore } from '../../app/gameStore';
import { lookId, withEquipped } from '../../cosmetics/equip';
import { equippedTableSkin } from '../../cosmetics/tableSkin';
import { PriceButton, StateButton } from '../ShopButtons';
import { useShop } from '../shopContext';
import { EQUIP, EQUIPPED } from '../shopWords';
import { BenchPreview } from './BenchPreview';
import { BOTH_BENCHES, previewOf, skinThing } from './tableWords';
import looks from './Looks.module.css';
import styles from './TableSkinsCategory.module.css';

const PRICE: Partial<Record<TableSkinId, Price>> = BALANCE.cosmetics.tables.price;

export function TableSkinsCategory() {
  const { pass, buy } = useShop();
  const on = equippedTableSkin(pass).id;
  const [picked, setPicked] = useState<TableSkinId>(on);
  const equip = (id: TableSkinId) =>
    passStore.setStyle(pass.id, (s) =>
      withEquipped(s, 'table', id === DEFAULT_TABLE_SKIN ? undefined : id),
    );
  const shown = TABLE_SKIN_BY_ID[picked];
  return (
    <div className={styles.layout} data-category="tables">
      <div className={looks.grid} data-cols="2">
        {TABLE_SKINS.map((skin) => {
          const id = lookId('table', skin.id);
          const owned = skin.id === DEFAULT_TABLE_SKIN || owns(pass, id);
          const price = PRICE[skin.id];
          return (
            <div
              key={skin.id}
              className={looks.card}
              role="button"
              tabIndex={0}
              aria-pressed={picked === skin.id}
              aria-label={skin.name}
              data-look={id}
              data-picked={picked === skin.id || undefined}
              data-sound="none"
              onClick={() => setPicked(skin.id)}
              onKeyDown={(e) => {
                if (e.target !== e.currentTarget || (e.key !== 'Enter' && e.key !== ' ')) return;
                e.preventDefault();
                setPicked(skin.id);
              }}
            >
              <div className={styles.small}>
                <BenchPreview skin={skin} width={500} />
              </div>
              <div className={looks.row}>
                <b className={looks.name}>{skin.name}</b>
                {on === skin.id ? (
                  <StateButton on>{EQUIPPED}</StateButton>
                ) : owned ? (
                  <StateButton onClick={() => equip(skin.id)}>{EQUIP}</StateButton>
                ) : price ? (
                  <PriceButton
                    price={price}
                    label={skinThing(skin.name)}
                    onBuy={() =>
                      buy({ thing: skinThing(skin.name), price, give: (p) => ownLook(p, id) })
                    }
                  />
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
      <p className={looks.label}>{previewOf(shown.name)}</p>
      <BenchPreview skin={shown} width={1124} />
      <p className={looks.label}>{BOTH_BENCHES}</p>
    </div>
  );
}
