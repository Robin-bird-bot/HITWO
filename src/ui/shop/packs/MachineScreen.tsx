/**
 * The machine's screen (55-medium-fixes-caps-and-the-shop.md, section 11.3;
 * shop-packs-v2.png, shop-family.png, shop-confirm.png): a dark teal display
 * with scanlines, showing the picked item.
 *
 * - Its code and kind, its name and its art, small.
 * - What it draws and its description.
 * - A pack's odds by rarity (the Lucky Pack's lean rarer, with its note);
 *   a bundle's four Random packs; a key's count.
 * - A Choice pack's type picker: each type's faces, name and `n NEW OF total`,
 *   or `NONE YET`.
 * - Its price, and the confirm, which asks here (10.4).
 */
import type { CSSProperties } from 'react';
import { BALANCE } from '../../../config/balance';
import { RARITIES } from '../../../content/hikerLocks';
import {
  PACKS,
  RANDOM_PACKS,
  RARITY_COLORS,
  itemName,
  keyOf,
  type ItemId,
  type PackId,
} from '../../../content/packs';
import { holdsAll, machinePrice, typeChoices } from '../../../store/packs';
import { costsOf } from '../../../store/shop';
import { HikerPortrait } from '../../hikers/HikerPortrait';
import { Cap } from '../../parchment/Cap';
import { BuyConfirm } from '../BuyConfirm';
import { useShop } from '../shopContext';
import {
  DESCRIPTIONS,
  drawLine,
  EACH_ONE_IS_A,
  GOLDEN_CAPS,
  kindLine,
  LUCKIER,
  newOf,
  onlyN,
  OR,
  pickA,
  PRISMATIC_CAPS,
  RARITY_WORDS,
  SOLD_OUT_LINE,
  youHave,
} from './machineWords';
import styles from './MachineScreen.module.css';
import { ItemArt, PackFront } from './PackArt';

export function MachineScreen({
  item,
  code,
  isSoldOut,
  type,
  onType,
}: {
  item: ItemId;
  code: string;
  isSoldOut: boolean;
  /** A Choice pack's picked type. */
  type: string | null;
  onType(id: string): void;
}) {
  const { pass, asking, answer } = useShop();
  const key = keyOf(item);
  const pack = key ? null : PACKS[item as PackId];
  const picking = !!pack?.choice && !isSoldOut;
  const draws = drawLine(item);
  const small =
    pack && !pack.bundle && !isSoldOut ? holdsAll(pass, pack.id, type ?? undefined) : null;
  const odds = pack?.lucky ? BALANCE.packs.luckyOdds : BALANCE.packs.odds;
  const costs = costsOf(machinePrice(item));
  return (
    <div className={styles.screen} data-machine-screen={item} data-picking={picking || undefined}>
      <div className={styles.disp}>
        <p className={styles.kind}>{kindLine(code, item)}</p>
        <h2 className={styles.title}>{itemName(item)}</h2>

        <div className={styles.about}>
          <span className={styles.art}>
            <ItemArt item={item} height={picking ? 84 : item === 'boosterBox' ? 84 : 112} />
          </span>
          <div className={styles.words}>
            {draws && <span className={styles.chip}>{draws}</span>}
            <p>{isSoldOut ? SOLD_OUT_LINE : DESCRIPTIONS[item]}</p>
            {key && <p className={styles.have}>{youHave(pass.keys[key])}</p>}
            {small !== null && <p className={styles.small}>{onlyN(small)}</p>}
          </div>
        </div>

        {picking && pack?.type && (
          <div className={styles.pick} role="radiogroup" aria-label={pickA(pack.type)}>
            <b>{pickA(pack.type)}</b>
            <div className={styles.types}>
              {typeChoices(pass, pack.type).map((c) => (
                <button
                  key={c.type.id}
                  type="button"
                  role="radio"
                  aria-checked={c.type.id === type}
                  disabled={!c.offered}
                  data-on={c.type.id === type || undefined}
                  data-type={c.type.id}
                  className={styles.type}
                  onClick={() => onType(c.type.id)}
                >
                  <span className={styles.faces}>
                    {c.faces.map((id) => (
                      <HikerPortrait key={id} hikerId={id} className={styles.face} />
                    ))}
                  </span>
                  <i>
                    {c.type.name}
                    <em>{newOf(c.fresh, c.total, c.offered)}</em>
                  </i>
                </button>
              ))}
            </div>
          </div>
        )}

        {pack && !pack.bundle && !picking && !isSoldOut && (
          <>
            <div className={styles.odds}>
              {RARITIES.map((r) => (
                <span key={r} style={{ '--rc': RARITY_COLORS[r] } as CSSProperties} data-odds={r}>
                  {RARITY_WORDS[r]}
                  <b>{odds[r]}%</b>
                </span>
              ))}
            </div>
            {pack.lucky && <p className={styles.lucky}>{LUCKIER}</p>}
          </>
        )}

        {pack?.bundle && !isSoldOut && (
          <div className={styles.each}>
            <b>{EACH_ONE_IS_A}</b>
            <span>
              {RANDOM_PACKS.map((p) => (
                <PackFront key={p} pack={p} height={58} />
              ))}
            </span>
          </div>
        )}

        <div className={styles.price} data-two={costs.length > 1 || undefined}>
          {costs.map((c, i) => (
            <span key={c.kind} className={styles.cost}>
              {i > 0 && <span className={styles.or}>{OR}</span>}
              <Cap kind={c.kind} size={26} />
              {c.n}
            </span>
          ))}
          {costs.length === 1 && (
            <small>{costs[0]?.kind === 'prism' ? PRISMATIC_CAPS : GOLDEN_CAPS}</small>
          )}
        </div>

        {asking?.inPlace && (
          <div className={styles.asking}>
            <BuyConfirm
              className={styles.confirm}
              purchase={asking}
              caps={pass.caps}
              onBuy={(cost) => answer(cost)}
              onCancel={() => answer(null)}
            />
          </div>
        )}
      </div>
    </div>
  );
}
