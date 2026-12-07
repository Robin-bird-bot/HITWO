/**
 * The day bar's storm chip (54-difficulty-storm-and-food.md, section 6.4;
 * words in 54-game-text.md): a cloud and STORM, in a biome with the storm.
 */
import { stormRowsADay, type GameState } from '../../engine';
import { Icon } from '../icons/Icon';
import styles from './StormChip.module.css';

/** "The storm moves up 1 row each morning. Hikers in it get Lost." */
function stormHover(state: GameState): string {
  const rows = stormRowsADay(state);
  return `The storm moves up ${rows} row${rows === 1 ? '' : 's'} each morning. Hikers in it get Lost.`;
}

/** `beside`: Simple mode's pill puts it just right of itself. */
export function StormChip({ state, beside = false }: { state: GameState; beside?: boolean }) {
  const hover = stormHover(state);
  return (
    <span
      className={styles.chip}
      data-beside={beside || undefined}
      title={hover}
      role="note"
      aria-label={`Storm. ${hover}`}
    >
      <Icon name="rain" size={18} />
      STORM
    </span>
  );
}
