/**
 * #debug-items (dev, or the live site with ?debug): every item in
 * docs/design/03-items.md as a card, at any Quality, to check the art, the
 * text at each Quality and the counters. Compact cards are the bag's sizes.
 */
import { useState } from 'react';
import { TABLE_ITEMS } from '../../content/items';
import { TIER_3_STAND_INS } from '../../content/items/others';

const NUMERAL = ['', 'I', 'II', 'III', 'IV', 'V'];
import { QUALITIES, recipeSize, type ItemType, type Quality } from '../../engine';
import { ItemCard } from '../items/ItemCard';
import { TYPE_LOOK } from '../items/itemLook';
import map from './DebugMap.module.css';
import styles from './DebugItems.module.css';

const TYPES: (ItemType | 'all')[] = ['all', 'tool', 'clothes', 'food', 'shelter', 'trinket'];

export function DebugItems() {
  const [quality, setQuality] = useState<Quality>(3);
  const [type, setType] = useState<ItemType | 'all'>('all');
  const [width, setWidth] = useState(210);
  const [tier, setTier] = useState<number | 'all' | 'each'>('all');
  // Tier V placeholders are in TIER_3_STAND_INS, not the tables: shown with the tier filter.
  const all = [...TABLE_ITEMS, ...TIER_3_STAND_INS];
  const shown = all.filter((i) => (type === 'all' || i.type === type) && i.enabled !== false);
  const items =
    tier === 'each'
      ? [1, 2, 3, 4, 5].flatMap((t) => shown.find((i) => i.tier === t) ?? [])
      : shown.filter((i) => (tier === 'all' ? i.tier < 5 : i.tier === tier));
  const noArt = TABLE_ITEMS.filter((i) => !i.art).map((i) => i.name);

  return (
    <div className={map.page}>
      <header className={map.header}>
        <h1 className={map.title}>Items</h1>
        <span className={styles.note}>
          {items.length} of {TABLE_ITEMS.length} · no art yet: {noArt.join(', ') || 'none'}
        </span>
        <label className={map.field}>
          Quality
          <span className={styles.buttons}>
            {QUALITIES.map((q) => (
              <button
                key={q}
                type="button"
                className={map.button}
                aria-pressed={quality === q}
                onClick={() => setQuality(q)}
              >
                {q}
              </button>
            ))}
          </span>
        </label>
        <label className={map.field}>
          Type
          <select
            className={map.select}
            value={type}
            onChange={(e) => setType(e.target.value as ItemType | 'all')}
          >
            {TYPES.map((t) => (
              <option key={t} value={t}>
                {t === 'all' ? 'All' : TYPE_LOOK[t].label}
              </option>
            ))}
          </select>
        </label>
        <label className={map.field}>
          Tier
          <select
            className={map.select}
            value={tier}
            onChange={(e) => {
              const v = e.target.value;
              setTier(v === 'all' || v === 'each' ? v : Number(v));
            }}
          >
            {(['all', 'each', 1, 2, 3, 4, 5] as const).map((t) => (
              <option key={t} value={t}>
                {t === 'all' ? 'All' : t === 'each' ? 'One of each' : `Tier ${NUMERAL[t]}`}
              </option>
            ))}
          </select>
        </label>
        <label className={map.field}>
          Width
          <select
            className={map.select}
            value={width}
            onChange={(e) => setWidth(Number(e.target.value))}
          >
            {[150, 210, 260, 320].map((w) => (
              <option key={w} value={w}>
                {w}px
              </option>
            ))}
          </select>
        </label>
        <a className={map.back} href="#">
          Back to the game
        </a>
      </header>
      <div className={styles.grid}>
        {items.map((def) => (
          <figure key={def.id} className={styles.cell}>
            <ItemCard itemId={def.id} quality={quality} width={width} />
            <figcaption className={styles.caption}>
              <span>
                {def.id} · Tier {NUMERAL[def.tier]}
              </span>
              <span className={styles.compact}>
                <ItemCard itemId={def.id} quality={quality} width={64} compact />
                <ItemCard itemId={def.id} quality={quality} width={46} compact />
              </span>
              <span className={styles.recipe}>
                {def.notCrafted
                  ? 'Not crafted'
                  : def.recipe
                    ? `Recipe: ${def.recipe
                        .map((p) => `${p.ids?.join('/') ?? p.nodes?.join('/') ?? 'any'} ${p.n}`)
                        .join(', ')} (${recipeSize(def.recipe)})`
                    : 'Generic recipe only'}
              </span>
            </figcaption>
          </figure>
        ))}
      </div>
    </div>
  );
}
