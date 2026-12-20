/**
 * Who has this hiker (74-stamps-daily-and-pass-and-play.md, section 1.3;
 * mock-up docs/mockups/dec20/select-who-has-it.png): in pass and play, a chip
 * per player whose pass has the hiker, white on their color, at the card's
 * top right riding its edge. Nothing outside pass and play.
 */
import { useContext, type CSSProperties } from 'react';
import { playerColor } from '../../content/playerColors';
import { WhoHasContext } from './spotColorsContext';
import styles from './HikerSelect.module.css';

export function WhoHasChips({ hikerId, phone = false }: { hikerId: string; phone?: boolean }) {
  const whoHas = useContext(WhoHasContext);
  const players = whoHas?.(hikerId) ?? [];
  if (!players.length) return null;
  return (
    <span className={styles.whoHas} data-who-has={hikerId} data-phone={phone || undefined}>
      {players.map((p) => {
        const c = playerColor(p.colorId);
        return (
          <span
            key={p.name}
            className={styles.whoChip}
            style={{ '--c': c.shade, '--ink': c.light ? '#2b2520' : '#ffffff' } as CSSProperties}
          >
            {p.name.toUpperCase()}
          </span>
        );
      })}
    </span>
  );
}
