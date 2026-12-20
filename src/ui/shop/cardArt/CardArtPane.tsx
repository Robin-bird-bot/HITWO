/**
 * The Card Art tab (55-medium-fixes-caps-and-the-shop.md, section 15.4;
 * shop-art.png).
 *
 * - **Left:** the pass's hikers as small round faces, a gold dot for a golden
 *   card owned, a rainbow one for prismatic and a red one for nightmare, and
 *   three repeat pips under each name (13.4). A click picks one.
 * - **Right:** the picked hiker's four versions side by side (Nightmare is
 *   58-hikers-unlocks-and-crafters.md, section 14), each with `SHOWING`,
 *   `OWNED · SHOW THIS`, its price (buying asks first, then the card shows
 *   at once), or, not earned yet, `LOCKED` and what earns it. A card earned
 *   and not looked at has a `NEW` tag, on its face too.
 * - **The Nightmare card by area** (59-injuries-slots-and-black-diamond.md,
 *   section 12): its price by the furthest step a hike with the hiker
 *   reached, with the next steps under it; a summit gives it (owned, NEW,
 *   `FREE: DUKE SUMMITED BLACK DIAMOND`).
 * - **Under them:** what the medallion and the postmark mean, and that
 *   Custom hikes and the Gallery don't count.
 */
import { useMemo, useState, type CSSProperties } from 'react';
import { BALANCE } from '../../../config/balance';
import { CARD_FOILS, cardUnlockId, type UnlockId } from '../../../content/unlocks';
import { nightmareGiven, nightmareStepFor, unlockRecordOf } from '../../../store/unlocks';
import { passStore } from '../../app/gameStore';
import { HikerCard } from '../../hikers/HikerCard';
import { HikerLooksContext, looksOf } from '../../hikers/hikerLooks';
import { HikerPortrait } from '../../hikers/HikerPortrait';
import { DontCount, LockedBox, NewTag } from '../Locked';
import { PriceButton, StateButton } from '../ShopButtons';
import { ShopPane } from '../ShopPane';
import { useShop } from '../shopContext';
import { CARD_ART, CARD_ART_LINE, SHOW_THIS, SHOWING } from '../shopWords';
import { cardLock, useNewUnlocks } from '../unlockState';
import { nightmareGivenLine, nightmareNext } from '../unlockWords';
import { artHikers, artPrice, buyArt, versionState } from './cardArt';
import styles from './CardArtPane.module.css';
import { cardThing, DOTS_KEY, faceLabel, underCards, VERSIONS } from './cardArtWords';

/** The four cards' size: 300 × 420 at this scale. */
const CARD_SCALE = 0.68;

export function CardArtPane() {
  const { pass, buy } = useShop();
  const hikers = useMemo(() => artHikers(pass), [pass]);
  const looks = useMemo(() => looksOf(pass), [pass]);
  const [pick, setPick] = useState<string | undefined>(() =>
    hikers.some((h) => h.id === pass.favorite) ? pass.favorite : hikers[0]?.id,
  );
  const picked = hikers.find((h) => h.id === pick) ?? hikers[0];
  const record = useMemo(() => unlockRecordOf(pass), [pass]);
  // The picked hiker's cards are looked at.
  const onScreen = useMemo<UnlockId[]>(
    () => (picked ? CARD_FOILS.map((f) => cardUnlockId(f, picked.id)) : []),
    [picked],
  );
  const isNew = useNewUnlocks(pass, onScreen);
  /** A card earned, not looked at, and not owned (or given by a summit, 59 section 12). */
  const newCard = (id: string, owned: readonly string[]) =>
    CARD_FOILS.some(
      (f) =>
        (!owned.includes(f) || (f === 'nightmare' && nightmareGiven(pass, id))) &&
        isNew(cardUnlockId(f, id)),
    );

  return (
    <ShopPane heading={CARD_ART} line={CARD_ART_LINE} pane="art">
      <div className={styles.body}>
        <div className={styles.left}>
          <ul className={styles.faces} aria-label="Your hikers">
            {hikers.map((h) => (
              <li key={h.id}>
                <button
                  type="button"
                  className={styles.face}
                  data-on={h.id === picked?.id || undefined}
                  data-art-hiker={h.id}
                  aria-pressed={h.id === picked?.id}
                  aria-label={faceLabel(h.name, h.owned, h.repeats, BALANCE.packs.repeats)}
                  onClick={() => setPick(h.id)}
                >
                  <span className={styles.dots} aria-hidden="true">
                    {h.owned.map((f) => (
                      <i key={f} className={styles.dot} data-foil={f} />
                    ))}
                  </span>
                  {newCard(h.id, h.owned) && <NewTag />}
                  <HikerPortrait art="list" hikerId={h.id} className={styles.round} />
                  <span className={styles.name}>{h.name}</span>
                  <span className={styles.pips} aria-hidden="true">
                    {Array.from({ length: BALANCE.packs.repeats }, (_, i) => (
                      <i key={i} data-on={i < h.repeats || undefined} />
                    ))}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <p className={styles.key}>{DOTS_KEY}</p>
        </div>

        {picked && (
          <div className={styles.right}>
            <HikerLooksContext.Provider value={looks}>
              <div className={styles.versions}>
                {VERSIONS.map((v) => {
                  const state = versionState(pass, picked.id, v.foil);
                  const foil = v.foil;
                  const lock =
                    state === 'locked' && foil
                      ? cardLock(pass, foil, picked.id, picked.name, record)
                      : null;
                  // The Nightmare card's step (59, section 12): its price, the next steps, or given.
                  const step = foil === 'nightmare' ? nightmareStepFor(pass, picked.id) : null;
                  const given = step === 'summit' && state !== 'buy' && state !== 'locked';
                  const price = foil ? artPrice(foil, step) : null;
                  return (
                    <div
                      key={v.name}
                      className={styles.version}
                      data-version={foil ?? 'standard'}
                      data-state={state}
                    >
                      <div className={styles.card} style={{ '--cs': CARD_SCALE } as CSSProperties}>
                        <HikerCard
                          key={picked.id}
                          hikerId={picked.id}
                          foil={foil}
                          side="front"
                          scale={CARD_SCALE}
                        />
                      </div>
                      {(state === 'buy' || given) &&
                        foil &&
                        isNew(cardUnlockId(foil, picked.id)) && <NewTag />}
                      <b className={styles.vname}>{v.name}</b>
                      {state === 'showing' && <StateButton on>{SHOWING}</StateButton>}
                      {state === 'owned' && (
                        <StateButton onClick={() => passStore.showArt(pass.id, picked.id, foil)}>
                          {SHOW_THIS}
                        </StateButton>
                      )}
                      {given && (
                        <span className={styles.step} data-nightmare-given="">
                          {nightmareGivenLine(picked.name)}
                        </span>
                      )}
                      {lock && <LockedBox lock={lock} />}
                      {state === 'buy' && foil && price && (
                        <PriceButton
                          price={price}
                          label={cardThing(foil, picked.name)}
                          onBuy={() =>
                            buy({
                              thing: cardThing(foil, picked.name),
                              price,
                              give: buyArt(picked.id, foil),
                            })
                          }
                        />
                      )}
                      {state === 'buy' && step && nightmareNext(step, picked.name) && (
                        <span className={styles.step} data-nightmare-next="">
                          {nightmareNext(step, picked.name)}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </HikerLooksContext.Provider>
            <p className={styles.under}>{underCards(picked.name)}</p>
            {VERSIONS.some((v) => versionState(pass, picked.id, v.foil) === 'locked') && (
              <DontCount />
            )}
          </div>
        )}
      </div>
    </ShopPane>
  );
}
