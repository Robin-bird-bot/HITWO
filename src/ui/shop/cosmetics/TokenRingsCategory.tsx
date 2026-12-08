/**
 * The Cosmetics tab's TOKEN RINGS (55-medium-fixes-caps-and-the-shop.md,
 * section 16.1): No Ring (everyone's) and the four rings, each round a token
 * of the pass's favorite hiker, with its price, `EQUIP` or `EQUIPPED`. On the
 * right, the picked ring round the party's tokens on a tile of a real map.
 */
import { useState, type CSSProperties } from 'react';
import { asset } from '../../../config/assets';
import { BALANCE } from '../../../config/balance';
import { readyHikerIds } from '../../../content/hikerLocks';
import { PARTY_COLORS } from '../../../content/partyColors';
import { TOKEN_RING_BY_ID, TOKEN_RINGS, type TokenRingId } from '../../../content/tokenRings';
import { owns, type Price } from '../../../store/shop';
import { passStore } from '../../app/gameStore';
import { lookId, withEquipped } from '../../cosmetics/equip';
import { RingedToken } from '../../cosmetics/RingedToken';
import { equippedRing } from '../../cosmetics/ringLook';
import { HEX } from '../../map/mapLayout';
import { SPREAD } from '../../map/tokenSpread';
import { useShop } from '../shopContext';
import { LookCard } from './LookCard';
import { NO_RING, ringThing } from './lookWords';
import looks from './Looks.module.css';
import styles from './MoreLooks.module.css';

const PRICE: Partial<Record<TokenRingId, Price>> = BALANCE.cosmetics.rings.price;
const NONE = 'none';
type Choice = TokenRingId | typeof NONE;
const OPTIONS: readonly { id: Choice; name: string }[] = [
  { id: NONE, name: NO_RING },
  ...TOKEN_RINGS,
];

/** The big picture: a tile of the Boreal Forest's menu still, as the FLAGS map is. */
const BIG = { w: 374, h: 290 };
const STILL = {
  file: 'menu/maps/borealForest.webp',
  size: { w: 2305, h: 2713 },
  tileWidth: 176.7,
  tile: { x: 1047.4, y: 1136.7 },
  cropW: 400,
};

export function TokenRingsCategory() {
  const { pass } = useShop();
  const on: Choice = equippedRing(pass) ?? NONE;
  const [picked, setPicked] = useState<Choice>(on);
  const equip = (id: Choice) =>
    passStore.setStyle(pass.id, (s) => withEquipped(s, 'ring', id === NONE ? undefined : id));
  const party = [pass.favorite, ...readyHikerIds().filter((id) => id !== pass.favorite)].slice(
    0,
    4,
  );
  const lead = PARTY_COLORS[0] ?? '#E2683C';
  const shown = picked === NONE ? undefined : TOKEN_RING_BY_ID[picked];
  // The map's world pixels in the big picture's.
  const k = BIG.w / STILL.cropW;
  const world = (STILL.tileWidth / HEX.w) * k;
  const size = Math.round(40 * world);
  const edge = Math.round(3 * world);
  const crop = { x: STILL.tile.x - STILL.cropW / 2, y: STILL.tile.y - BIG.h / k / 2 };
  return (
    <div className={looks.layout} data-category="rings">
      <div className={looks.grid}>
        {OPTIONS.map((o) => {
          const id = lookId('ring', o.id);
          return (
            <LookCard
              key={o.id}
              id={id}
              name={o.name}
              thing={ringThing(o.name)}
              owned={o.id === NONE || owns(pass, id)}
              on={on === o.id}
              picked={picked === o.id}
              price={o.id === NONE ? undefined : PRICE[o.id]}
              onPick={() => setPicked(o.id)}
              onEquip={() => equip(o.id)}
            >
              <div className={`${styles.pic} ${styles.paper}`}>
                <RingedToken
                  hikerId={pass.favorite}
                  color={lead}
                  size={56}
                  edge={3}
                  ring={o.id === NONE ? undefined : TOKEN_RING_BY_ID[o.id]}
                />
              </div>
            </LookCard>
          );
        })}
      </div>
      <aside className={looks.side}>
        <p className={looks.label}>{(shown?.name ?? NO_RING).toUpperCase()}</p>
        <div
          className={`${styles.big} ${styles.map}`}
          data-ring-preview={picked}
          style={
            {
              width: BIG.w,
              height: BIG.h,
              backgroundImage: `url(${asset(STILL.file)})`,
              backgroundSize: `${STILL.size.w * k}px ${STILL.size.h * k}px`,
              backgroundPosition: `${-crop.x * k}px ${-crop.y * k}px`,
            } as CSSProperties
          }
        >
          {party.map((id, i) => {
            const [dx, dy] = SPREAD[party.length]?.[i] ?? [0, 0];
            return (
              <span
                key={id}
                style={{
                  left: (STILL.tile.x - crop.x) * k + dx * world - size / 2,
                  top: (STILL.tile.y - crop.y) * k + dy * world - size / 2,
                }}
              >
                <RingedToken
                  hikerId={id}
                  color={PARTY_COLORS[i] ?? lead}
                  size={size}
                  edge={edge}
                  ring={shown}
                />
              </span>
            );
          })}
        </div>
      </aside>
    </div>
  );
}
