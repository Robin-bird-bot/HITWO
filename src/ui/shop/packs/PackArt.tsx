/**
 * The machine's items as pictures (55-medium-fixes-caps-and-the-shop.md,
 * sections 11.4 and 11.5):
 *
 * - **A pack:** Wyatt's art clipped to `pack-mask.png`, with `pack-overlay.png`
 *   on top, so it bends and shines like the foil pouch. Nothing is printed
 *   over his art. If his art won't load, the tinted foil pouch with the
 *   pack's name stands in.
 * - **The Booster Set:** two of his Booster Set packs, fanned, the back one
 *   darker.
 * - **The Booster Box:** his pixel-art picture.
 * - **A key:** on a hang card under a clear bubble.
 *
 * Sizes are stage pixels: a pack's height (its width follows the pouch's
 * 560 × 900).
 *
 * The machine's shelves and every small pack draw the half-size files in
 * `shop/packs/half/`; the pack being opened draws the full ones, since the
 * opening scales it up (71-phone-select-and-audit.md, section 2). Each art
 * is masked by the mask of its own size.
 */
import { useState, type CSSProperties } from 'react';
import { asset } from '../../../config/assets';
import { PACKS, keyOf, type ItemId, type KeyKind, type PackId } from '../../../content/packs';
import { Key } from '../../parchment/Key';
import { KEY_CARD } from './machineWords';
import styles from './PackArt.module.css';

const POUCH = 560 / 900;
const BOX = 1280 / 1152;
/** Which files a pack draws: `half` (560 × 900) or `full` (1120 × 1800). */
export type PackSize = 'half' | 'full';
const packFile = (name: string, size: PackSize = 'full') =>
  asset(size === 'half' ? `shop/packs/half/${name}.png` : `shop/packs/${name}.png`);

/** One pack, `height` tall; `full` only for the pack being opened. */
export function PackFront({
  pack,
  height,
  size: art = 'half',
}: {
  pack: PackId;
  height: number;
  size?: PackSize;
}) {
  const def = PACKS[pack];
  const [failed, setFailed] = useState(false);
  const size = { width: Math.round(height * POUCH), height } as CSSProperties;
  if (failed) return <StandIn pack={pack} height={height} />;
  return (
    <span className={styles.pack} style={size} data-pack-art={pack}>
      <img
        className={styles.art}
        src={packFile(`art/${def.art}`, art)}
        alt=""
        draggable={false}
        onError={() => setFailed(true)}
        style={{ maskImage: `url(${packFile('pack-mask', art)})` } as CSSProperties}
      />
      <img
        className={styles.overlay}
        src={packFile('pack-overlay', art)}
        alt=""
        draggable={false}
      />
    </span>
  );
}

/** The stand-in front (11.4): the tinted foil pouch and the pack's name, over its overlays. */
function StandIn({ pack, height }: { pack: PackId; height: number }) {
  const def = PACKS[pack];
  const width = Math.round(height * POUCH);
  return (
    <span
      className={styles.pack}
      style={{ width, height, fontSize: Math.round(width / 6) } as CSSProperties}
      data-pack-art={pack}
      data-stand-in=""
    >
      <img className={styles.art} src={packFile(def.foil)} alt="" draggable={false} />
      <span className={styles.standName}>{def.name.toUpperCase()}</span>
      <img className={styles.shade} src={packFile('shade')} alt="" draggable={false} />
      <img className={styles.spec} src={packFile('spec')} alt="" draggable={false} />
    </span>
  );
}

/** The Booster Set: two of its packs, one behind the other and fanned. */
export function BoosterSetArt({ height }: { height: number }) {
  const h = Math.round(height * 0.94);
  const w = Math.round(h * POUCH);
  return (
    <span
      className={styles.set}
      style={{ width: Math.round(w * 1.32), height } as CSSProperties}
      data-pack-art="boosterSet"
    >
      <span className={styles.setBack}>
        <PackFront pack="boosterSet" height={h} />
      </span>
      <span className={styles.setFront} style={{ left: Math.round(w * 0.3) }}>
        <PackFront pack="boosterSet" height={h} />
      </span>
    </span>
  );
}

/** The Booster Box: Wyatt's picture, `width` wide. */
export function BoosterBoxArt({ width }: { width: number }) {
  return (
    <img
      className={styles.box}
      src={packFile('art/booster-box', 'half')}
      alt=""
      draggable={false}
      width={width}
      height={Math.round(width / BOX)}
      data-pack-art="boosterBox"
    />
  );
}

/** A key on its hang card, `height` tall. */
export function KeyCard({ kind, height }: { kind: KeyKind; height: number }) {
  const w = Math.round(height / 1.36);
  const words = KEY_CARD[kind];
  return (
    <span
      className={styles.keyCard}
      style={{ width: w, height, fontSize: w / 10 } as CSSProperties}
      data-prism={kind === 'prism' || undefined}
      data-pack-art={`${kind}Key`}
    >
      <span className={styles.hole} />
      <span className={styles.keyTitle}>{words.title}</span>
      <span className={styles.bubble}>
        <Key kind={kind} size={Math.round(w * 0.66)} />
      </span>
      <span className={styles.keyFoot}>{words.foot}</span>
    </span>
  );
}

/**
 * Any machine item at about a pack's `height`: the Booster Set a little
 * shorter, the Box by its width, keys a little shorter (11.1's sizes).
 */
export function ItemArt({ item, height }: { item: ItemId; height: number }) {
  const key = keyOf(item);
  if (key) return <KeyCard kind={key} height={Math.round(height * 0.92)} />;
  if (item === 'boosterSet') return <BoosterSetArt height={Math.round(height * 0.95)} />;
  if (item === 'boosterBox') return <BoosterBoxArt width={Math.round(height * 1.08)} />;
  return <PackFront pack={item as PackId} height={height} />;
}
