/**
 * DETAILS (65-play-together-fix.md, section 5): a small button at the bottom
 * of every Play Together screen after HOST or JOIN, and the panel it opens,
 * for finding out why two devices won't connect. It stays open from screen to
 * screen, so `useDetails` (useDetails.ts) holds it and each panel only draws it.
 */
import { useEffect, useRef } from 'react';
import { DETAILS_WORDS as W } from './detailsWords';
import type { DetailsBox } from './useDetails';
import styles from './Details.module.css';

export function DetailsPanel({ box }: { box: DetailsBox }) {
  const panel = useRef<HTMLDivElement>(null);
  const { open } = box;
  // On a short window it opens below the edge: bring it up.
  useEffect(() => {
    if (open) panel.current?.scrollIntoView({ block: 'nearest' });
  }, [open]);
  return (
    <div className={styles.details}>
      <button
        type="button"
        className={styles.toggle}
        aria-expanded={open}
        data-sound="ui.click"
        onClick={box.toggle}
      >
        {open ? W.hide : W.open}
      </button>
      {open && (
        <div ref={panel} className={styles.box}>
          <dl>
            {box.rows.map((r) => (
              <div key={r.id} data-row={r.id}>
                <dt>{r.label}</dt>
                <dd>
                  {r.id === 'check' ? (
                    <>
                      {r.value !== '—' && <span role="status">{r.value}</span>}
                      <button
                        type="button"
                        data-sound="ui.confirm"
                        disabled={!box.canTest}
                        onClick={box.test}
                      >
                        {W.test}
                      </button>
                    </>
                  ) : (
                    r.value
                  )}
                </dd>
              </div>
            ))}
          </dl>
          <button type="button" className={styles.copy} data-sound="ui.confirm" onClick={box.copy}>
            {box.copied ? W.copied : W.copy}
          </button>
        </div>
      )}
    </div>
  );
}
