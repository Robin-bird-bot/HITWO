/**
 * The icons a heading can start with (81-booklet-second-edition.md, section
 * 5.3), on Rest and the Fire and on Special Modes: the action wheel's own
 * button for an action, with its cost, and the menu's own icon for a mode.
 * They're those pages' demos: a tap on a wheel button says what it does, and
 * a tap on a mode's icon lights its part of the page.
 */
import { WheelButton } from '../game/ActionWheel';
import { MenuIcon } from '../menu/menuIcons';
import type { HeadingIcon as Icon } from './bookText';
import { nightAction } from './nightAction';
import styles from './Booklet.module.css';

export function HeadingIcon({
  icon,
  words,
  on,
  onTap,
}: {
  icon: Icon;
  /** The heading's own words, for a screen reader. */
  words: string;
  /** Its line shows (a wheel button), or its part is lit (a mode). */
  on: boolean;
  onTap(): void;
}) {
  if (icon.kind === 'wheel')
    return <WheelButton action={nightAction(icon.id)} pressed={on} onPress={onTap} />;
  return (
    <button
      type="button"
      className={styles.modeIcon}
      aria-label={words}
      aria-pressed={on}
      onClick={onTap}
    >
      <MenuIcon name={icon.id} size={30} />
    </button>
  );
}
