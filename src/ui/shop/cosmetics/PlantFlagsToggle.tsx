/**
 * "Plant a flag on every challenge we beat" (55-medium-fixes-caps-and-the-shop.md,
 * section 18.2): a switch saved per pass (`pass.style.plantFlags`), on by
 * default. With Party Color on it greys, with "Equip a flag to plant it on
 * the map." The same switch is in Settings (Map).
 */
import { sfx } from '../../../audio/engine';
import type { TrailPass } from '../../../store/passes';
import { passStore } from '../../app/gameStore';
import { canPlantFlags } from '../../cosmetics/flagLook';
import { EQUIP_A_FLAG, PLANT_FLAGS } from './flagWords';
import styles from './PlantFlagsToggle.module.css';

export function PlantFlagsToggle({ pass }: { pass: TrailPass }) {
  const usable = canPlantFlags(pass);
  const on = pass.style.plantFlags;
  return (
    <div className={styles.wrap} data-plant-flags="" data-off={usable ? undefined : ''}>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        disabled={!usable}
        className={styles.toggle}
        data-sound="none"
        onClick={() => {
          sfx(on ? 'ui.toggleOff' : 'ui.toggleOn');
          passStore.setStyle(pass.id, (s) => ({ ...s, plantFlags: !on }));
        }}
      >
        <span className={styles.track} aria-hidden="true">
          <span className={styles.knob} />
        </span>
        <span className={styles.text}>{PLANT_FLAGS}</span>
      </button>
      {!usable && <p className={styles.line}>{EQUIP_A_FLAG}</p>}
    </div>
  );
}
