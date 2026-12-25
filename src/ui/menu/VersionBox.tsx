/**
 * The version at the menu's bottom left, like the biome tag at its right
 * (94-practice-postcards-and-version.md, section 1): `B1.4` and the update's
 * title under it. Hover it (or hold it on a phone) for when it was built.
 */
import { VERSION, versionLabel, versionTip } from '../../config/version';
import { useTooltip } from '../layout/Tooltip';
import styles from './MenuScreen.module.css';

export function VersionBox() {
  const tip = useTooltip(versionTip(VERSION.major, __VERSION_MINOR__, __BUILD_DATE__), {
    className: styles.versionTip,
  });
  return (
    <div
      className={`${styles.pix} ${styles.tag} ${styles.version}`}
      data-version=""
      {...tip.anchor}
    >
      <b>{versionLabel(VERSION.major, __VERSION_MINOR__)}</b>
      <small>{VERSION.title.toUpperCase()}</small>
      {tip.tip}
    </div>
  );
}
