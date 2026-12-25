/**
 * Your pouch at the Trailhead (87-online-co-op.md, section 2.3; mock-up
 * 87-lobby-pouch.png): the finds, and what you made, to eat, show or give.
 */
import { ASSETS } from '../../../config/assets';
import { ITEMS } from '../../../content/items';
import { RESOURCES } from '../../../content/resources';
import type { Camp } from '../../../net/campRoom';
import { CampWindow, Diamonds } from './CampWindow';
import { CAMP_WORDS, giveTo, tierLine } from './trailheadWords';
import styles from './CampWindow.module.css';

const W = CAMP_WORDS.pouch;

export function CampPouch({
  camp,
  names,
  onClose,
}: {
  camp: Camp;
  names: readonly string[];
  onClose(): void;
}) {
  const { pouch } = camp;
  const to = camp.beside();
  return (
    <CampWindow title={W.title} onClose={onClose}>
      <h4>{W.finds}</h4>
      <div className={styles.finds}>
        {RESOURCES.map((r) => (
          <span key={r.id} data-none={pouch.finds[r.id] ? undefined : ''}>
            <img src={ASSETS.resourceTrim(r.id)} alt="" draggable={false} />
            <b>{pouch.finds[r.id] ?? 0}</b>
            <small>{r.name.toUpperCase()}</small>
          </span>
        ))}
      </div>
      <h4>{W.made}</h4>
      {pouch.made.length ? (
        <div className={styles.made}>
          {pouch.made.map((m, i) => {
            const def = ITEMS[m.id];
            if (!def) return null;
            return (
              <div key={`${i}:${m.id}`}>
                <img src={ASSETS.itemArt(def.art ?? def.id)} alt="" draggable={false} />
                <span>
                  <b>{def.name.toUpperCase()}</b>
                  <small>
                    {tierLine(def)} · <Diamonds q={m.q} />
                  </small>
                </span>
                {def.type === 'food' ? (
                  <button
                    type="button"
                    className={styles.btn}
                    data-sound="none"
                    onClick={() => camp.eat(i)}
                  >
                    {W.eat}
                  </button>
                ) : (
                  <button
                    type="button"
                    className={styles.btn}
                    data-sound="ui.click"
                    onClick={() => camp.show(i)}
                  >
                    {W.show}
                  </button>
                )}
                <button
                  type="button"
                  className={styles.btn}
                  disabled={to === null}
                  data-sound="none"
                  onClick={() => camp.give(i)}
                >
                  {to === null ? W.give : giveTo(names[to] ?? '')}
                </button>
              </div>
            );
          })}
        </div>
      ) : (
        <p className={styles.words}>{W.noneMade}</p>
      )}
      <p className={styles.words}>
        {pouch.made.length > 0 && to === null && `${W.nobody} `}
        <em>{W.only}</em>
      </p>
    </CampWindow>
  );
}
