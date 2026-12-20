/**
 * The Cosmetics tab's PLAYER COLORS (56-custom-black-diamond-and-shop.md,
 * section 19.4), in place of TOKEN RINGS:
 *
 * - **Left:** a card for each of the 38 colors, in order: a token (the pass's
 *   favorite hiker, ringed in the color), the name, and its price or
 *   `OWNED`. The animated ones say `ANIMATED`; the eight gems (58, section
 *   18), Gold, Holographic and Prismatic `SHINE` too. Four across (five hid
 *   the last column under TRY IT); the grid scrolls.
 * - **Right, `TRY IT · {COLOR}`:** the four spots' tokens on a map tile with
 *   the picked color on the chosen spot, a party frame with its header in
 *   it, the Party Color flag waving in it, `TRY ON PLAYER 1`…`4` (which spot
 *   the preview puts it on), and, for an owned color, `USE FOR PLAYER {n}`
 *   (sets that spot, swapping as Hiker Select does).
 *
 * Trying on is free and never saves; using needs the color owned.
 */
import { useMemo, useState, type CSSProperties } from 'react';
import { asset } from '../../../config/assets';
import { BALANCE } from '../../../config/balance';
import { readyHikerIds } from '../../../content/hikerLocks';
import {
  colorCosmetic,
  PLAYER_COLORS,
  PLAYER_SPOTS,
  playerColor,
  type PlayerColorId,
} from '../../../content/playerColors';
import { ROSTER_BY_ID } from '../../../content/roster';
import { ownsColor, passColors, swapColor } from '../../../store/playerColors';
import { ownLook, type Price } from '../../../store/shop';
import { passStore } from '../../app/gameStore';
import { ColorToken } from '../../cosmetics/ColorToken';
import { flagColors, flagLookOf } from '../../cosmetics/flagLook';
import { PixelFlag } from '../../cosmetics/PixelFlag';
import { colorBar } from '../../cosmetics/playerColorBar';
import { HikerPortrait } from '../../hikers/HikerPortrait';
import { HEX } from '../../map/mapLayout';
import { SPREAD } from '../../map/tokenSpread';
import { PriceButton, StateButton } from '../ShopButtons';
import { useShop } from '../shopContext';
import { ANIMATED, EQUIPPED, OWNED, SHINE } from '../shopWords';
import { colorThing, forPlayer, tryIt, tryOnPlayer } from './lookWords';
import looks from './Looks.module.css';
import more from './MoreLooks.module.css';
import styles from './PlayerColors.module.css';

const PRICE: Partial<Record<PlayerColorId, Price>> = BALANCE.cosmetics.colors.price;

/** The big picture: a tile of the Boreal Forest's menu still, as the FLAGS map is. */
const BIG = { w: 374, h: 190 };
const STILL = {
  file: 'menu/maps/borealForest.webp',
  size: { w: 2305, h: 2713 },
  tileWidth: 176.7,
  tile: { x: 1047.4, y: 1136.7 },
  cropW: 400,
};

export function PlayerColorsCategory() {
  const { pass, buy } = useShop();
  const spots = passColors(pass);
  const [picked, setPicked] = useState<PlayerColorId>(spots[0] ?? 'orange');
  /** Which spot the preview puts it on (0–3). */
  const [spot, setSpot] = useState(0);
  const color = playerColor(picked);
  const owned = ownsColor(pass, picked);
  // The preview: the pass's spots with the picked color tried on the chosen one (swapping).
  const tried = swapColor(spots, spot, picked);
  const party = useMemo(
    () =>
      [pass.favorite, ...readyHikerIds().filter((id) => id !== pass.favorite)].slice(
        0,
        PLAYER_SPOTS,
      ),
    [pass.favorite],
  );
  const flag = useMemo(
    () => flagLookOf('partyColor', flagColors({ color: pass.color }, color.shade, color.id)),
    [pass.color, color.shade, color.id],
  );
  const use = () => passStore.setSpotColor(pass.id, spot, picked);
  return (
    <div className={looks.layout} data-category="colors">
      <div className={`${looks.grid} ${styles.grid}`} data-scroll="">
        {PLAYER_COLORS.map((c) => {
          const has = ownsColor(pass, c.id);
          const price = PRICE[c.id];
          const thing = colorThing(c.name);
          return (
            <div
              key={c.id}
              className={looks.card}
              role="button"
              tabIndex={0}
              aria-pressed={picked === c.id}
              aria-label={c.name}
              data-look={colorCosmetic(c.id)}
              data-picked={picked === c.id || undefined}
              data-sound="none"
              onClick={() => setPicked(c.id)}
              onKeyDown={(e) => {
                if (e.target !== e.currentTarget || (e.key !== 'Enter' && e.key !== ' ')) return;
                e.preventDefault();
                setPicked(c.id);
              }}
            >
              <div className={styles.pic}>
                <ColorToken hikerId={pass.favorite} colorId={c.id} size={56} edge={4} />
                {(c.look || c.shine) && (
                  <span className={styles.tags}>
                    {c.look && <span data-color-tag="animated">{ANIMATED}</span>}
                    {c.shine && <span data-color-tag="shine">{SHINE}</span>}
                  </span>
                )}
              </div>
              <b className={looks.name}>{c.name}</b>
              {has ? (
                <StateButton on>{OWNED}</StateButton>
              ) : price ? (
                <PriceButton
                  price={price}
                  label={thing}
                  onBuy={() => buy({ thing, price, give: (p) => ownLook(p, colorCosmetic(c.id)) })}
                />
              ) : null}
            </div>
          );
        })}
      </div>
      <aside className={`${looks.side} ${styles.side}`} data-try-color={picked}>
        <p className={looks.label}>{tryIt(color.name)}</p>
        <TileOfTokens party={party} colors={tried} />
        <div className={styles.row}>
          <MiniFrame hikerId={party[spot] ?? pass.favorite} colorId={picked} />
          <div className={styles.sky} data-color-flag="">
            <PixelFlag cloth={flag.cloth} at={flag.at} px={5} />
          </div>
        </div>
        <div className={styles.chips} role="group" aria-label={tryIt(color.name)}>
          {Array.from({ length: PLAYER_SPOTS }, (_, i) => (
            <button
              key={i}
              type="button"
              className={styles.chip}
              aria-pressed={spot === i}
              data-on={spot === i || undefined}
              data-try-on={i + 1}
              data-sound="ui.tab"
              onClick={() => setSpot(i)}
            >
              {tryOnPlayer(i + 1)}
            </button>
          ))}
        </div>
        {owned &&
          (spots[spot] === picked ? (
            <StateButton on>{EQUIPPED}</StateButton>
          ) : (
            <StateButton onClick={use}>{forPlayer(spot + 1)}</StateButton>
          ))}
      </aside>
    </div>
  );
}

/** The four spots' tokens on a tile of a real map, each ringed in its color. */
function TileOfTokens({
  party,
  colors,
}: {
  party: readonly string[];
  colors: readonly PlayerColorId[];
}) {
  // The map's world pixels in the big picture's.
  const k = BIG.w / STILL.cropW;
  const world = (STILL.tileWidth / HEX.w) * k;
  const size = Math.round(40 * world);
  const edge = Math.round(3 * world);
  const crop = { x: STILL.tile.x - STILL.cropW / 2, y: STILL.tile.y - BIG.h / k / 2 };
  return (
    <div
      className={`${more.big} ${more.map}`}
      data-color-preview="map"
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
            <ColorToken hikerId={id} colorId={colors[i] ?? 'orange'} size={size} edge={edge} />
          </span>
        );
      })}
    </div>
  );
}

/** A party frame, small: the portrait and the header ribbon in the color. */
function MiniFrame({ hikerId, colorId }: { hikerId: string; colorId: PlayerColorId }) {
  const bar = colorBar(colorId);
  const name = ROSTER_BY_ID.get(hikerId)?.name ?? hikerId;
  return (
    <div
      className={styles.frame}
      data-color-preview="frame"
      style={{ '--c': playerColor(colorId).shade } as CSSProperties}
    >
      <span {...bar} className={`${styles.banner} ${bar.className}`}>
        {name.toUpperCase()}
      </span>
      <span className={styles.frameBody}>
        <HikerPortrait art="list" hikerId={hikerId} className={styles.frameFace} />
        <span className={styles.bars} aria-hidden="true">
          <i style={{ width: '80%' }} />
          <i style={{ width: '55%' }} />
          <i style={{ width: '70%' }} />
        </span>
      </span>
    </div>
  );
}
