/**
 * The Card Art tab (55-medium-fixes-caps-and-the-shop.md, section 15.4;
 * shop-art.png).
 *
 * - **Left:** the pass's hikers as small round faces, a gold dot for a golden
 *   card owned and a rainbow one for prismatic, and three repeat pips under
 *   each name (13.4). A click picks one.
 * - **Right:** the picked hiker's three versions side by side, each with
 *   `SHOWING`, `OWNED · SHOW THIS`, or its price (buying asks first, then
 *   the card shows at once).
 * - **Under them:** what the medallion and the postmark mean.
 */
import { useMemo, useState, type CSSProperties } from 'react';
import { BALANCE } from '../../../config/balance';
import { passStore } from '../../app/gameStore';
import { HikerCard } from '../../hikers/HikerCard';
import { HikerLooksContext, looksOf } from '../../hikers/hikerLooks';
import { HikerPortrait } from '../../hikers/HikerPortrait';
import { PriceButton, StateButton } from '../ShopButtons';
import { ShopPane } from '../ShopPane';
import { useShop } from '../shopContext';
import { CARD_ART, CARD_ART_LINE, SHOW_THIS, SHOWING } from '../shopWords';
import { artHikers, artPrice, buyArt, versionState } from './cardArt';
import styles from './CardArtPane.module.css';
import { cardThing, DOTS_KEY, faceLabel, underCards, VERSIONS } from './cardArtWords';

/** The three cards' size: 300 × 420 at this scale. */
const CARD_SCALE = 0.92;

export function CardArtPane() {
  const { pass, buy } = useShop();
  const hikers = useMemo(() => artHikers(pass), [pass]);
  const looks = useMemo(() => looksOf(pass), [pass]);
  const [pick, setPick] = useState<string | undefined>(() =>
    hikers.some((h) => h.id === pass.favorite) ? pass.favorite : hikers[0]?.id,
  );
  const picked = hikers.find((h) => h.id === pick) ?? hikers[0];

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
                  <HikerPortrait hikerId={h.id} className={styles.round} />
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
                      <b className={styles.vname}>{v.name}</b>
                      {state === 'showing' && <StateButton on>{SHOWING}</StateButton>}
                      {state === 'owned' && (
                        <StateButton onClick={() => passStore.showArt(pass.id, picked.id, foil)}>
                          {SHOW_THIS}
                        </StateButton>
                      )}
                      {state === 'buy' && foil && (
                        <PriceButton
                          price={artPrice(foil)}
                          label={cardThing(foil, picked.name)}
                          onBuy={() =>
                            buy({
                              thing: cardThing(foil, picked.name),
                              price: artPrice(foil),
                              give: buyArt(picked.id, foil),
                            })
                          }
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            </HikerLooksContext.Provider>
            <p className={styles.under}>{underCards(picked.name)}</p>
          </div>
        )}
      </div>
    </ShopPane>
  );
}
