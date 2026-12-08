/**
 * Settings (Map): "Plant a flag on every challenge we beat"
 * (55-medium-fixes-caps-and-the-shop.md, section 18.2), the FLAGS category's
 * switch for the picked pass. Greyed, with its line, while Party Color is on.
 * No pass picked: nothing to switch.
 */
import { passStore, usePasses } from '../app/gameStore';
import { EQUIP_A_FLAG, PLANT_FLAGS } from '../shop/cosmetics/flagWords';
import { canPlantFlags } from './flagLook';
import styles from '../panels/TopBar.module.css';

export function PlantFlagsSetting() {
  const { active } = usePasses();
  if (!active) return null;
  const usable = canPlantFlags(active);
  return (
    <label
      className={styles.switchRow}
      data-plant-flags=""
      style={usable ? undefined : { opacity: 0.55 }}
    >
      <input
        type="checkbox"
        checked={active.style.plantFlags}
        disabled={!usable}
        onChange={(e) => {
          const on = e.target.checked;
          passStore.setStyle(active.id, (s) => ({ ...s, plantFlags: on }));
        }}
      />
      <span>
        {PLANT_FLAGS}
        {!usable && <span className={styles.small}> · {EQUIP_A_FLAG}</span>}
      </span>
    </label>
  );
}
