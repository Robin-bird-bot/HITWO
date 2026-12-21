/**
 * The Cosmetics tab (55-medium-fixes-caps-and-the-shop.md, section 16;
 * shop-hats.png, shop-flags.png, shop-tables.png): a row of category chips
 * and the picked category under it. Each category is its own file.
 *
 * PLAYER COLORS took TOKEN RINGS' place (56-custom-black-diamond-and-shop.md,
 * section 19.2). HATS is gone (76-daily-paths-geocache-and-gallery.md,
 * section 2), so FLAGS comes first.
 *
 * Owned looks show `EQUIP`, or `EQUIPPED` on the one that's on, saved per
 * pass in `pass.style` (`passStore.setStyle`). Buying goes through
 * `useShop().buy` with `ownLook` (store/shop.ts).
 */
import { useState, type ComponentType } from 'react';
import { ShopPane } from '../ShopPane';
import { COSMETICS, COSMETIC_CATEGORIES, type CosmeticCategory } from '../shopWords';
import { DeviceColorsCategory } from './DeviceColorsCategory';
import { FlagsCategory } from './FlagsCategory';
import { PassCoversCategory } from './PassCoversCategory';
import { PlayerColorsCategory } from './PlayerColorsCategory';
import { TableSkinsCategory } from './TableSkinsCategory';
import styles from './CosmeticsPane.module.css';

const SHOWS: Record<CosmeticCategory, ComponentType> = {
  flags: FlagsCategory,
  tables: TableSkinsCategory,
  colors: PlayerColorsCategory,
  devices: DeviceColorsCategory,
  covers: PassCoversCategory,
};

export function CosmeticsPane({ start = 'flags' }: { start?: CosmeticCategory }) {
  const [cat, setCat] = useState<CosmeticCategory>(start);
  const Shows = SHOWS[cat];
  return (
    <ShopPane heading={COSMETICS} pane="cosmetics">
      <div className={styles.chips} role="tablist" aria-label={COSMETICS}>
        {COSMETIC_CATEGORIES.map((c) => (
          <button
            key={c.id}
            type="button"
            role="tab"
            aria-selected={c.id === cat}
            data-on={c.id === cat || undefined}
            data-cosmetic-chip={c.id}
            data-sound="ui.tab"
            className={styles.chip}
            onClick={() => setCat(c.id)}
          >
            {c.label}
          </button>
        ))}
      </div>
      <div className={styles.body} role="tabpanel">
        <Shows />
      </div>
    </ShopPane>
  );
}
