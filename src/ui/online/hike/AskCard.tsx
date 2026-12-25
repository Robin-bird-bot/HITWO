/** A small window over an online screen, in a player's color: a request, a vote, a lost connection (87, section 5). */
import type { CSSProperties, ReactNode } from 'react';
import styles from './onlineHike.module.css';

export function AskCard({
  color,
  title,
  lines = [],
  children,
  label,
}: {
  color: string;
  title: string;
  lines?: readonly string[];
  children?: ReactNode;
  label: string;
}) {
  return (
    <div
      className={styles.askCard}
      style={{ '--c': color } as CSSProperties}
      role="dialog"
      aria-label={label}
    >
      <p className={styles.askTitle}>{title}</p>
      {lines.map((l) => (
        <p key={l} className={styles.askLine}>
          {l}
        </p>
      ))}
      {children && <div className={styles.askButtons}>{children}</div>}
    </div>
  );
}

export const AskButton = ({
  children,
  onClick,
  plain,
  sound,
}: {
  children: ReactNode;
  onClick(): void;
  plain?: boolean;
  sound?: string;
}) => (
  <button
    type="button"
    className={styles.askButton}
    data-plain={plain || undefined}
    data-sound={sound}
    onClick={onClick}
  >
    {children}
  </button>
);
