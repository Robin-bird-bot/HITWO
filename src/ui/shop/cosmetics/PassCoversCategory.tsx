/**
 * The Cosmetics tab's PASS COVERS (55-medium-fixes-caps-and-the-shop.md,
 * section 16.1): the top of this pass in each cover, with its price, `EQUIP`
 * or `EQUIPPED`. Pass Color (today's) is everyone's. On the right, the whole
 * pass in the picked cover, as Who's Hiking? shows it.
 *
 * The nine after Sunset move (62-posters-covers-and-colors.md, section 4).
 * Golden, Prismatic and Nightmare are earned first (section 4.3), as the
 * flags you unlock are: dimmed with `LOCKED`, what earns it and its
 * progress, then a `NEW` tag.
 */
import { useMemo, useState } from 'react';
import { BALANCE } from '../../../config/balance';
import { PASS_COVER_BY_ID, PASS_COVERS, type PassCoverId } from '../../../content/passCovers';
import type { ShopUnlockId, UnlockId } from '../../../content/unlocks';
import type { TrailPass } from '../../../store/passes';
import { owns, type Price } from '../../../store/shop';
import { unlockRecordOf } from '../../../store/unlocks';
import { passStore } from '../../app/gameStore';
import { equippedCover } from '../../cosmetics/coverLook';
import { lookId, wearing, withEquipped } from '../../cosmetics/equip';
import { TrailPassCard } from '../../who/TrailPassCard';
import { DontCount } from '../Locked';
import { useShop } from '../shopContext';
import { shopLock, useNewUnlocks } from '../unlockState';
import { LookCard } from './LookCard';
import { coverThing, PASS_COLOR_COVER } from './lookWords';
import looks from './Looks.module.css';
import styles from './MoreLooks.module.css';

const PRICE: Partial<Record<PassCoverId, Price>> = BALANCE.cosmetics.covers.price;
const NONE = 'none';
type Choice = PassCoverId | typeof NONE;
const OPTIONS: readonly { id: Choice; name: string; unlock?: ShopUnlockId }[] = [
  { id: NONE, name: PASS_COLOR_COVER },
  ...PASS_COVERS,
];
/** The ones earned first: looked at when the category shows. */
const UNLOCKS: readonly UnlockId[] = OPTIONS.flatMap((o) => (o.unlock ? [o.unlock] : []));

/** The trail pass's size (stage px), and how much of its top a card shows. */
const PASS = { w: 400, h: 600, top: 190 };

export function PassCoversCategory() {
  const { pass } = useShop();
  const on: Choice = equippedCover(pass) ?? NONE;
  const [picked, setPicked] = useState<Choice>(on);
  const [now] = useState(() => new Date());
  const equip = (id: Choice) =>
    passStore.setStyle(pass.id, (s) => withEquipped(s, 'cover', id === NONE ? undefined : id));
  const dressed = (id: Choice): TrailPass => wearing(pass, 'cover', id === NONE ? undefined : id);
  const record = useMemo(() => unlockRecordOf(pass), [pass]);
  const isNew = useNewUnlocks(pass, UNLOCKS);
  const lockOf = (o: (typeof OPTIONS)[number]) =>
    o.unlock ? shopLock(pass, o.unlock, record) : null;
  const anyLocked = OPTIONS.some((o) => !owns(pass, lookId('cover', o.id)) && lockOf(o));
  const card = 208 / PASS.w;
  const big = 0.8;
  return (
    <div className={looks.layout} data-category="covers">
      {/* Thirteen covers with the ones that move (62, section 4.1): the grid scrolls. */}
      <div className={looks.grid} data-scroll="">
        {OPTIONS.map((o) => {
          const id = lookId('cover', o.id);
          return (
            <LookCard
              key={o.id}
              id={id}
              name={o.name}
              thing={coverThing(o.name)}
              owned={o.id === NONE || owns(pass, id)}
              on={on === o.id}
              picked={picked === o.id}
              price={o.id === NONE ? undefined : PRICE[o.id]}
              onPick={() => setPicked(o.id)}
              onEquip={() => equip(o.id)}
              lock={lockOf(o)}
              isNew={!!o.unlock && isNew(o.unlock)}
            >
              <div
                className={styles.passTop}
                aria-hidden="true"
                style={{ width: PASS.w * card, height: PASS.top * card }}
              >
                <div style={{ transform: `scale(${card})` }}>
                  <TrailPassCard pass={dressed(o.id)} now={now} inkDate="" />
                </div>
              </div>
            </LookCard>
          );
        })}
      </div>
      <aside className={looks.side}>
        <p className={looks.label}>
          {(picked === NONE ? PASS_COLOR_COVER : PASS_COVER_BY_ID[picked].name).toUpperCase()}
        </p>
        <div
          className={styles.wholePass}
          data-cover-preview={picked}
          aria-hidden="true"
          style={{ width: PASS.w * big, height: PASS.h * big + 12 }}
        >
          <div style={{ transform: `scale(${big})` }}>
            <TrailPassCard pass={dressed(picked)} now={now} inkDate="" />
          </div>
        </div>
        {anyLocked && <DontCount />}
      </aside>
    </div>
  );
}
