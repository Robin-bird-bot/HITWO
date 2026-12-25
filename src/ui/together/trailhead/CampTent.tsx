/**
 * Your tent (87-online-co-op.md, section 2.3; mock-up 87-lobby-tent.png):
 * your color in the room, from the ones your pass owns and nobody else has,
 * and the way to the Trading Post, with the room still open.
 */
import type { PlayerColorId } from '../../../content/playerColors';
import { PLAYER_COLORS } from '../../../content/playerColors';
import { ColorSwatch } from '../../cosmetics/playerColorLook';
import { CampWindow } from './CampWindow';
import { CAMP_WORDS, tentTitle } from './trailheadWords';
import styles from './CampWindow.module.css';

const W = CAMP_WORDS.tent;

export function CampTent({
  seat,
  names,
  colors,
  owned,
  onColor,
  onShop,
  onClose,
}: {
  seat: number;
  names: readonly string[];
  /** Each player's color, by seat. */
  colors: readonly string[];
  /** The colors this pass owns. */
  owned: readonly PlayerColorId[];
  onColor(id: PlayerColorId): void;
  /** To the Trading Post; null with no pass to shop on. */
  onShop: (() => void) | null;
  onClose(): void;
}) {
  return (
    <CampWindow title={tentTitle(names[seat] ?? '')} onClose={onClose}>
      <h4>{W.color}</h4>
      <div className={styles.colors}>
        {PLAYER_COLORS.map((c) => {
          const by = colors.indexOf(c.id);
          const mine = by === seat;
          const own = owned.includes(c.id);
          const word = mine
            ? W.yours
            : by >= 0
              ? (names[by] ?? '').toUpperCase()
              : own
                ? c.name.toUpperCase()
                : W.shop;
          return (
            <button
              key={c.id}
              type="button"
              className={styles.btn}
              data-on={mine || undefined}
              aria-pressed={mine}
              aria-label={`${c.name}: ${word}`}
              title={c.name}
              disabled={!mine && (by >= 0 || !own)}
              data-sound="ui.confirm"
              onClick={() => !mine && onColor(c.id)}
            >
              <ColorSwatch colorId={c.id} size={26} />
              <span>{word}</span>
            </button>
          );
        })}
      </div>
      {onShop && (
        <>
          <h4>{W.shop}</h4>
          <p className={styles.words}>{W.shopLine}</p>
          <button
            type="button"
            className={`${styles.btn} ${styles.make}`}
            data-sound="ui.confirm"
            onClick={onShop}
          >
            {W.open}
          </button>
        </>
      )}
    </CampWindow>
  );
}
