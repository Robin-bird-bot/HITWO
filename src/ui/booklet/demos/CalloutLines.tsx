/**
 * A demo's callout lines (81-booklet-second-edition.md, section 7): thin and
 * dark (cream over the dark), a dot at one end and a ring at the other, in one SVG layer over
 * what they name. They take no clicks.
 */
import { calloutPath, type Callout } from './callouts';
import styles from './HikerDemos.module.css';

export function CalloutLines({
  lines,
  show,
  light = false,
}: {
  lines: readonly Callout[];
  show: boolean;
  /** Cream, over something dark (Skill Trails' map). */
  light?: boolean;
}) {
  return (
    <svg
      className={styles.callouts}
      data-show={show || undefined}
      data-light={light || undefined}
      aria-hidden="true"
    >
      {lines.map((l, i) => (
        <g key={i} data-callout={l.id}>
          <path d={calloutPath(l)} />
          <circle cx={l.from.x} cy={l.from.y} r={5} />
          <circle cx={l.to.x} cy={l.to.y} r={6} data-ring="" />
        </g>
      ))}
    </svg>
  );
}
