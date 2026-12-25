import { signalBars } from '../../net/ping';
import styles from './Together.module.css';

/** Signal bars: as many lit as the ping earns (61, section 4). */
export function Bars({ ms, className }: { ms: number | null; className?: string }) {
  const lit = signalBars(ms);
  return (
    <span className={className ?? styles.bars} aria-hidden="true">
      {[5, 9, 13, 17].map((h, i) => (
        <i key={h} style={{ height: `${(h / 17) * 100}%` }} data-lit={i < lit ? '' : undefined} />
      ))}
    </span>
  );
}
