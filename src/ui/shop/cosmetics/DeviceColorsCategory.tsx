/**
 * The Cosmetics tab's DEVICE COLORS (55-medium-fixes-caps-and-the-shop.md,
 * section 16.1): the minigame GPS in each color, with its price, `EQUIP` or
 * `EQUIPPED`. Trail Green (today's) is everyone's. On the right, the picked
 * one, big.
 */
import { useState } from 'react';
import { BALANCE } from '../../../config/balance';
import {
  DEFAULT_DEVICE,
  DEVICE_COLOR_BY_ID,
  DEVICE_COLORS,
  type DeviceColorId,
} from '../../../content/deviceColors';
import { owns, type Price } from '../../../store/shop';
import { passStore } from '../../app/gameStore';
import { equippedDevice } from '../../cosmetics/deviceLook';
import { DeviceSwatch } from '../../cosmetics/DeviceSwatch';
import { lookId, withEquipped } from '../../cosmetics/equip';
import { useShop } from '../shopContext';
import { LookCard } from './LookCard';
import { deviceThing } from './lookWords';
import looks from './Looks.module.css';
import styles from './MoreLooks.module.css';

const PRICE: Partial<Record<DeviceColorId, Price>> = BALANCE.cosmetics.devices.price;

export function DeviceColorsCategory() {
  const { pass } = useShop();
  const on = equippedDevice(pass).id;
  const [picked, setPicked] = useState<DeviceColorId>(on);
  const equip = (id: DeviceColorId) =>
    passStore.setStyle(pass.id, (s) =>
      withEquipped(s, 'device', id === DEFAULT_DEVICE ? undefined : id),
    );
  const shown = DEVICE_COLOR_BY_ID[picked];
  return (
    <div className={looks.layout} data-category="devices">
      <div className={looks.grid}>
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
      </aside>
    </div>
  );
}
