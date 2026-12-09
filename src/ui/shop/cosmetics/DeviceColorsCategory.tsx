/**
 * The Cosmetics tab's DEVICE COLORS (55-medium-fixes-caps-and-the-shop.md,
 * section 16.1): the minigame GPS in each color, with its price, `EQUIP` or
 * `EQUIPPED`. Trail Green (today's) is everyone's. On the right, the picked
 * one, big. Prismatic, Golden and Nightmare are unlocked first
 * (58-hikers-unlocks-and-crafters.md, section 17).
 */
import { useMemo, useState } from 'react';
import { BALANCE } from '../../../config/balance';
import {
  DEFAULT_DEVICE,
  DEVICE_COLOR_BY_ID,
  DEVICE_COLORS,
  type DeviceColorId,
} from '../../../content/deviceColors';
import { owns, type Price } from '../../../store/shop';
import type { UnlockId } from '../../../content/unlocks';
import { unlockRecordOf } from '../../../store/unlocks';
import { passStore } from '../../app/gameStore';
import { equippedDevice } from '../../cosmetics/deviceLook';
import { DeviceSwatch } from '../../cosmetics/DeviceSwatch';
import { lookId, withEquipped } from '../../cosmetics/equip';
import { DontCount } from '../Locked';
import { useShop } from '../shopContext';
import { shopLock, useNewUnlocks } from '../unlockState';
import { LookCard } from './LookCard';
import { deviceThing } from './lookWords';
import looks from './Looks.module.css';
import styles from './MoreLooks.module.css';

const PRICE: Partial<Record<DeviceColorId, Price>> = BALANCE.cosmetics.devices.price;
/** The ones unlocked first: looked at when the category shows. */
const UNLOCKS: readonly UnlockId[] = DEVICE_COLORS.flatMap((d) => (d.unlock ? [d.unlock] : []));

export function DeviceColorsCategory() {
  const { pass } = useShop();
  const on = equippedDevice(pass).id;
  const [picked, setPicked] = useState<DeviceColorId>(on);
  const equip = (id: DeviceColorId) =>
    passStore.setStyle(pass.id, (s) =>
      withEquipped(s, 'device', id === DEFAULT_DEVICE ? undefined : id),
    );
  const shown = DEVICE_COLOR_BY_ID[picked];
  const record = useMemo(() => unlockRecordOf(pass), [pass]);
  const isNew = useNewUnlocks(pass, UNLOCKS);
  const lockOf = (d: (typeof DEVICE_COLORS)[number]) =>
    d.unlock ? shopLock(pass, d.unlock, record) : null;
  const anyLocked = DEVICE_COLORS.some((d) => !owns(pass, lookId('device', d.id)) && lockOf(d));
  return (
    <div className={looks.layout} data-category="devices">
      {/* Seven colors with the unlockable ones (58, section 17): the grid scrolls. */}
      <div className={looks.grid} data-scroll="">
        {DEVICE_COLORS.map((d) => {
          const id = lookId('device', d.id);
          return (
            <LookCard
              key={d.id}
              id={id}
              name={d.name}
              thing={deviceThing(d.name)}
              owned={d.id === DEFAULT_DEVICE || owns(pass, id)}
              on={on === d.id}
              picked={picked === d.id}
              price={PRICE[d.id]}
              onPick={() => setPicked(d.id)}
              onEquip={() => equip(d.id)}
              lock={lockOf(d)}
              isNew={!!d.unlock && isNew(d.unlock)}
            >
              <div className={`${styles.pic} ${styles.table}`}>
                <DeviceSwatch device={d} height={92} />
              </div>
            </LookCard>
          );
        })}
      </div>
      <aside className={looks.side}>
        <p className={looks.label}>{shown.name.toUpperCase()}</p>
        <div
          className={`${styles.big} ${styles.table}`}
          data-device-preview={picked}
          style={{ width: 374, height: 520 }}
        >
          <DeviceSwatch device={shown} height={430} />
        </div>
        {anyLocked && <DontCount />}
      </aside>
    </div>
  );
}
