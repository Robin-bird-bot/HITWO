/**
 * The minigame GPS in a device color, small and still, for the shop
 * (55-medium-fixes-caps-and-the-shop.md, section 16.1): the shell, its
 * screen with a little LCD scene, TRAILMATE, the knob and the two buttons,
 * laid out as the party GPS is (PartyGps.module.css) and drawn `height` px
 * tall.
 */
import type { CSSProperties } from 'react';
import type { DeviceColor } from '../../content/deviceColors';
import { DEVICE } from '../minigames/gpsLayout';
import { deviceVars } from './deviceLook';
import styles from './DeviceSwatch.module.css';

export function DeviceSwatch({ device, height }: { device: DeviceColor; height: number }) {
  const u = height / DEVICE.height;
  return (
    <span
      className={styles.device}
      data-device={device.id}
      aria-hidden="true"
      style={
        {
          width: DEVICE.width * u,
          height,
          '--u': u,
          ...deviceVars(device),
        } as CSSProperties
      }
    >
      <span className={styles.nub} />
      <span className={styles.body}>
        <span className={styles.face} />
        <span className={styles.bezel}>
          <span className={styles.screen} />
        </span>
        <span className={styles.brand}>TRAILMATE</span>
        <span className={styles.knob}>
          <span />
        </span>
        <span className={`${styles.button} ${styles.left}`} />
        <span className={`${styles.button} ${styles.right}`} />
      </span>
    </span>
  );
}
