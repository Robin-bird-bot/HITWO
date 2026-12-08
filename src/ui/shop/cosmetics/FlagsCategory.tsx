/**
 * The Cosmetics tab's FLAGS (55-medium-fixes-caps-and-the-shop.md, section
 * 18; shop-flags.png):
 *
 * - **Left:** the nine flags, each waving in its sky with its name and its
 *   price, `EQUIP` or `EQUIPPED`. Party Color is everyone's.
 * - **Right:** WHERE IT FLIES, the switch, and the picked flag on beaten
 *   tiles and at the summit. A card shows in the pictures when it's clicked
 *   (the equipped one at first).
 */
import { useMemo, useState } from 'react';
import { BALANCE } from '../../../config/balance';
import { DEFAULT_FLAG, FLAGS, type FlagId } from '../../../content/flags';
import { PARTY_COLORS } from '../../../content/partyColors';
import { ownLook, owns, type Price } from '../../../store/shop';
import { passStore } from '../../app/gameStore';
import { lookId, withEquipped } from '../../cosmetics/equip';
import { clothOf, equippedFlag, flagColors } from '../../cosmetics/flagLook';
import { PixelFlag } from '../../cosmetics/PixelFlag';
import { PriceButton, StateButton } from '../ShopButtons';
import { useShop } from '../shopContext';
import { EQUIP, EQUIPPED } from '../shopWords';
import { FlagMapPreview, FlagSummitPreview } from './FlagPreviews';
import { flagThing, WHERE_IT_FLIES, WHERE_IT_FLIES_LINE } from './flagWords';
import { PlantFlagsToggle } from './PlantFlagsToggle';
import styles from './Looks.module.css';

/** The leader's color: hiker 1's spot. */
const LEADER = PARTY_COLORS[0] ?? '#E2683C';
const PRICE: Partial<Record<FlagId, Price>> = BALANCE.cosmetics.flags.price;

export function FlagsCategory() {
  const { pass, buy } = useShop();
  const on = equippedFlag(pass);
  const [picked, setPicked] = useState<FlagId>(on);
  // Party Color is the leader's: the first spot's color.
  const colors = flagColors(pass, LEADER);
  const equip = (id: FlagId) =>
    passStore.setStyle(pass.id, (s) =>
      withEquipped(s, 'flag', id === DEFAULT_FLAG ? undefined : id),
    );
  const pickedCloth = useMemo(
    () => clothOf(picked, { party: colors.party, pass: colors.pass }),
    [picked, colors.party, colors.pass],
  );
  return (
    <div className={styles.layout} data-category="flags">
      <div className={styles.grid}>
        {FLAGS.map((f, i) => {
          const id = lookId('flag', f.id);
          const owned = f.id === DEFAULT_FLAG || owns(pass, id);
          const price = PRICE[f.id];
          return (
            <div
              key={f.id}
              className={styles.card}
              role="button"
              tabIndex={0}
              aria-pressed={picked === f.id}
              aria-label={f.name}
              data-look={id}
              data-picked={picked === f.id || undefined}
              data-sound="none"
              onClick={() => setPicked(f.id)}
              onKeyDown={(e) => {
                if (e.target !== e.currentTarget || (e.key !== 'Enter' && e.key !== ' ')) return;
                e.preventDefault();
                setPicked(f.id);
              }}
            >
              <div className={styles.sky}>
                <PixelFlag cloth={clothOf(f.id, colors)} px={5} phase={i * 0.27} />
              </div>
              <b className={styles.name}>{f.name}</b>
              {on === f.id ? (
                <StateButton on>{EQUIPPED}</StateButton>
              ) : owned ? (
                <StateButton onClick={() => equip(f.id)}>{EQUIP}</StateButton>
              ) : price ? (
                <PriceButton
                  price={price}
                  label={flagThing(f.name)}
                  onBuy={() =>
                    buy({ thing: flagThing(f.name), price, give: (p) => ownLook(p, id) })
                  }
                />
              ) : null}
            </div>
          );
        })}
      </div>
      <aside className={styles.side}>
        <div className={styles.box}>
          <p className={styles.label}>{WHERE_IT_FLIES}</p>
          <p className={styles.text}>{WHERE_IT_FLIES_LINE}</p>
        </div>
        <PlantFlagsToggle pass={pass} />
        <FlagMapPreview cloth={picked === DEFAULT_FLAG ? null : pickedCloth} />
        <FlagSummitPreview cloth={pickedCloth} leaderId={pass.favorite} />
      </aside>
    </div>
  );
}
