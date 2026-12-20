/**
 * The Cosmetics tab's hats (55-medium-fixes-caps-and-the-shop.md, section
 * 17.4; shop-hats.png).
 *
 * - **Left:** the three hats, each with its picture, name, `HEAD` or `FACE`,
 *   and its price or `OWNED`. A click picks the one to try on.
 * - **Right, TRY IT ON · {HAT}:** a strip of the pass's hikers' faces (a
 *   variant's is grey: "Variants don't wear hats."), the picked hiker big in a
 *   round frame and on their card, wearing it; `PUT IT ON {NAME}` and
 *   `TAKE IT OFF`; `WEARING NOW: {names}`.
 *
 * Trying on is free and never saved. Putting on needs the hat owned; it's
 * saved per pass in `pass.style.hats`.
 */
import { useMemo, useState } from 'react';
import { BALANCE } from '../../../config/balance';
import { canWearHats, HAT_BY_ID, hatCosmetic, HATS, type HatId } from '../../../content/hats';
import { openHikerIds } from '../../../content/hikerLocks';
import { ROSTER_BY_ID } from '../../../content/roster';
import { hatsOn, ownsHat, putOn, takeOff, tryOn, wearing } from '../../../store/hats';
import { ownLook } from '../../../store/shop';
import { passStore } from '../../app/gameStore';
import { hatSrc } from '../../hats/hatFit';
import { HikerCard } from '../../hikers/HikerCard';
import { HikerPortrait } from '../../hikers/HikerPortrait';
import { PriceButton, StateButton } from '../ShopButtons';
import { useShop } from '../shopContext';
import { OWNED } from '../shopWords';
import styles from './HatsCategory.module.css';
import {
  hatThing,
  HATS_LINE,
  putItOn,
  SLOT_WORDS,
  TAKE_IT_OFF,
  tryItOn,
  VARIANTS_NO_HATS,
  wearingNow,
} from './hatWords';

/** The card beside the big round face: 300 × 420 at this scale (shop-hats.png). */
const CARD_SCALE = 1;

const nameOf = (id: string) => ROSTER_BY_ID.get(id)?.name ?? id;

export function HatsCategory() {
  const { pass, buy } = useShop();
  const hikers = useMemo(() => openHikerIds(pass.record.unlocked, false), [pass.record.unlocked]);
  const [hatId, setHatId] = useState<HatId>(HATS[0]!.id);
  const [pick, setPick] = useState<string | undefined>(() =>
    canWearHats(pass.favorite) && hikers.includes(pass.favorite)
      ? pass.favorite
      : hikers.find(canWearHats),
  );
  const who = pick && hikers.includes(pick) ? pick : hikers.find(canWearHats);
  const hat = HAT_BY_ID.get(hatId) ?? HATS[0]!;
  const owned = ownsHat(pass, hat.id);
  const on = who ? hatsOn(pass, who) : null;
  const wearsIt = on?.[hat.slot] === hat.id;
  const trying = tryOn(on, hat.id);
  const names = wearing(pass, hat.id, hikers).map(nameOf);

  return (
    <div className={styles.hats} data-category="hats">
      <div className={styles.left}>
        {HATS.map((h) => {
          const price = BALANCE.cosmetics.hats.price[h.id];
          return (
            <div
              key={h.id}
              className={styles.item}
              data-on={h.id === hat.id || undefined}
              data-hat-item={h.id}
            >
              <button
                type="button"
                className={styles.pickHat}
                aria-pressed={h.id === hat.id}
                aria-label={`Try on the ${h.name}`}
                onClick={() => setHatId(h.id)}
              >
                <img src={hatSrc(h)} alt="" draggable={false} />
              </button>
              <div className={styles.itemText}>
                <b>{h.name}</b>
                <small>{SLOT_WORDS[h.slot]}</small>
                {ownsHat(pass, h.id) ? (
                  <StateButton>{OWNED}</StateButton>
                ) : (
                  <PriceButton
                    price={price}
                    label={hatThing(h.name)}
                    onBuy={() => {
                      setHatId(h.id);
                      buy({
                        thing: hatThing(h.name),
                        price,
                        give: (p) => ownLook(p, hatCosmetic(h.id)),
                      });
                    }}
                  />
                )}
              </div>
            </div>
          );
        })}
        <p className={styles.note}>{HATS_LINE}</p>
      </div>

      <div className={styles.try}>
        <p className={styles.label}>{tryItOn(hat.name)}</p>
        <ul className={styles.strip} aria-label="Your hikers">
          {hikers.map((id) => {
            const can = canWearHats(id);
            return (
              <li key={id}>
                <button
                  type="button"
                  className={styles.stripFace}
                  data-on={id === who || undefined}
                  data-variant={!can || undefined}
                  data-try-hiker={id}
                  aria-disabled={!can || undefined}
                  aria-pressed={id === who}
                  aria-label={can ? nameOf(id) : `${nameOf(id)}. ${VARIANTS_NO_HATS}`}
                  title={can ? nameOf(id) : VARIANTS_NO_HATS}
                  data-sound={can ? undefined : 'none'}
                  onClick={() => can && setPick(id)}
                >
                  <HikerPortrait art="list" hikerId={id} className={styles.stripPortrait} />
                </button>
              </li>
            );
          })}
        </ul>

        {who && (
          <div className={styles.stage}>
            <HikerPortrait hikerId={who} className={styles.big} hats={trying} />
            <div className={styles.card}>
              <HikerCard key={who} hikerId={who} side="front" scale={CARD_SCALE} hat={trying} />
            </div>
          </div>
        )}

        {who && (
          <div className={styles.actions}>
            <button
              type="button"
              className={styles.put}
              disabled={!owned || wearsIt}
              data-hat-action="put"
              onClick={() => passStore.setStyle(pass.id, (s) => putOn(s, pass, who, hat.id))}
            >
              {putItOn(nameOf(who))}
            </button>
            <button
              type="button"
              className={styles.off}
              disabled={!wearsIt}
              data-hat-action="off"
              onClick={() => passStore.setStyle(pass.id, (s) => takeOff(s, who, hat.id))}
            >
              {TAKE_IT_OFF}
            </button>
            <span className={styles.wearing} data-wearing="">
              {wearingNow(names)}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
