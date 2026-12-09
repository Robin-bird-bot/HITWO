/**
 * The Cosmetics tab's FLAGS (55-medium-fixes-caps-and-the-shop.md, section
 * 18; shop-flags.png):
 *
 * - **Left:** the flags, each waving in its sky with its name and its
 *   price, `EQUIP` or `EQUIPPED`. Party Color is everyone's. The eighteen
 *   after Rainbow are 56's (section 20); Fiery, Tie Dye and Icy move and
 *   have an `ANIMATED` tag, and so does Party Color in an animated color.
 *   The grid scrolls.
 * - **Right:** WHERE IT FLIES, the switch, and the picked flag on beaten
 *   tiles and at the summit. A card shows in the pictures when it's clicked
 *   (the equipped one at first).
 */
import { useMemo, useState } from 'react';
import { BALANCE } from '../../../config/balance';
import { DEFAULT_FLAG, FLAGS, type FlagId } from '../../../content/flags';
import { playerColor } from '../../../content/playerColors';
import { passColors } from '../../../store/playerColors';
import { ownLook, owns, type Price } from '../../../store/shop';
import { passStore } from '../../app/gameStore';
import { lookId, withEquipped } from '../../cosmetics/equip';
import { equippedFlag, flagColors, flagLookOf } from '../../cosmetics/flagLook';
import { PixelFlag } from '../../cosmetics/PixelFlag';
import { PriceButton, StateButton } from '../ShopButtons';
import { useShop } from '../shopContext';
import { ANIMATED, EQUIP, EQUIPPED } from '../shopWords';
import { FlagMapPreview, FlagSummitPreview } from './FlagPreviews';
import { flagThing, WHERE_IT_FLIES, WHERE_IT_FLIES_LINE } from './flagWords';
import { PlantFlagsToggle } from './PlantFlagsToggle';
import styles from './Looks.module.css';

const PRICE: Partial<Record<FlagId, Price>> = BALANCE.cosmetics.flags.price;

export function FlagsCategory() {
  const { pass, buy } = useShop();
  const on = equippedFlag(pass);
  const [picked, setPicked] = useState<FlagId>(on);
  // Party Color is the leader's: the first spot's player color (56, section 19.5).
  const leaderId = passColors(pass)[0] ?? 'orange';
  const leader = playerColor(leaderId);
  const colors = useMemo(
    () => flagColors({ color: pass.color }, leader.shade, leader.id),
    [pass.color, leader.shade, leader.id],
  );
  const looks = useMemo(
    () => new Map(FLAGS.map((f) => [f.id, flagLookOf(f.id, colors)])),
    [colors],
  );
  const equip = (id: FlagId) =>
    passStore.setStyle(pass.id, (s) =>
      withEquipped(s, 'flag', id === DEFAULT_FLAG ? undefined : id),
    );
  const pickedLook = looks.get(picked) ?? flagLookOf(picked, colors);
  return (
    <div className={styles.layout} data-category="flags">
      <div className={styles.grid} data-cols="4" data-scroll="">
        {FLAGS.map((f, i) => {
          const id = lookId('flag', f.id);
          const owned = f.id === DEFAULT_FLAG || owns(pass, id);
          const price = PRICE[f.id];
          const look = looks.get(f.id)!;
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
                <PixelFlag cloth={look.cloth} at={look.at} px={5} phase={i * 0.27} />
                {look.at && <span className={styles.tagAnimated}>{ANIMATED}</span>}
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
        <FlagMapPreview
          cloth={picked === DEFAULT_FLAG ? null : pickedLook.cloth}
          at={picked === DEFAULT_FLAG ? undefined : pickedLook.at}
        />
        <FlagSummitPreview
          cloth={pickedLook.cloth}
          at={pickedLook.at}
          leaderId={pass.favorite}
          color={leader.shade}
        />
      </aside>
    </div>
  );
}
