/** Where what's said online over a window or a game goes (87-online-co-op.md, section 4). */
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useIsPhone } from '../../app/device';
import { usePhoneScreen } from '../../minigames/phone/screen';
import styles from './onlineHike.module.css';

/**
 * On a phone a minigame has the whole screen, over everything (60, section
 * 5), so this goes in front of it there, inside the safe areas.
 */
export function OverLayer({
  phone,
  game,
  children,
}: {
  phone: boolean;
  game: boolean;
  children: ReactNode;
}) {
  const onPhone = useIsPhone();
  if (!onPhone || !game) {
    return (
      <div className={styles.layer} data-phone={phone || undefined}>
        {children}
      </div>
    );
  }
  return createPortal(<OverGame>{children}</OverGame>, document.body);
}

function OverGame({ children }: { children: ReactNode }) {
  const { safe } = usePhoneScreen();
  return (
    <div
      className={styles.layer}
      data-phone=""
      data-over-game=""
      style={{ left: safe.left, right: safe.right, top: safe.top, bottom: safe.bottom }}
    >
      {children}
    </div>
  );
}
