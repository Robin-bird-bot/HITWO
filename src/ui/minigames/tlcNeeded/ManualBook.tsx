/**
 * The Repair Manual, open (docs/design/98-new-games.md, section 6.4): the
 * rules on the left page, the pictures on the right, and a tab for each part
 * down its edge. Every word is `MANUAL`'s.
 */
import { useEffect, useRef, type CSSProperties } from 'react';
import {
  MANUAL,
  printed,
  TAB_NAMES,
  WIRE_RULES,
  type ManualLine,
  type PageId,
  type Tab,
  type WireCount,
} from '../../../minigames/tlcNeeded/manual';
import { pageCount, pageNumber } from '../../../minigames/tlcNeeded/logic';
import { COLUMNS, WORDS } from '../../../minigames/tlcNeeded/parts';
import { TIER_LABELS, type Tier } from '../../../minigames/types';
import { FINE, fontReady } from './boardArt';
import { drawPicture, PAGE, signAt, wirePictures } from './manualArt';
import type { SwitchScene } from './switching';
import styles from './TlcNeeded.module.css';

/** A small cog: this line looks at another part. */
const Cog = () => (
  <svg className={styles.cog} viewBox="0 0 9 9" aria-hidden>
    <path
      d="M3 0h3v1h1v1h1v1h1v3h-1v1h-1v1h-1v1h-3v-1h-1v-1h-1v-1h-1v-3h1v-1h1v-1h1zM3 3v3h3v-3z"
      fillRule="evenodd"
    />
  </svg>
);

function Lines({ lines, tier }: { lines: readonly ManualLine[]; tier: Tier }) {
  return printed(lines, tier).map((l) => (
    <p
      key={l.text}
      data-cog={l.from === 4 || undefined}
      data-label={l.text === l.text.toUpperCase() || undefined}
    >
      {l.from === 4 && <Cog />}
      {l.text}
    </p>
  ));
}

function Picture({ page, tier, count }: { page: PageId; tier: Tier; count: WireCount }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const font = fontReady();
  useEffect(() => {
    const c = ref.current?.getContext('2d');
    if (!c) return;
    c.setTransform(FINE, 0, 0, FINE, 0, 0);
    drawPicture(c, page, tier, count);
  }, [page, tier, count, font]);
  return (
    <canvas ref={ref} className={styles.picture} width={PAGE.w * FINE} height={PAGE.h * FINE} />
  );
}

export function ManualBook({
  tier,
  tabs,
  page,
  count,
  live,
  look,
  onPage,
  onCount,
}: {
  tier: Tier;
  /** This reader's tabs. */
  tabs: readonly Tab[];
  page: PageId;
  count: WireCount;
  live: boolean;
  /** While the one device switches: where it is, how open, and how far its pages have riffled. */
  look: NonNullable<SwitchScene['book']>;
  onPage(to: PageId): void;
  onCount(to: WireCount): void;
}) {
  const { open, riffle } = look;
  const all: readonly PageId[] = ['front', ...tabs];
  const at = all.indexOf(page);
  const text = MANUAL[page];
  // The cover goes over the right page and then lies under the left one.
  const cover = 1 - 2 * open;
  /** Three leaves, one after another. */
  const leaf = riffle < 1 ? Math.cos(((riffle * 3) % 1) * Math.PI) : null;
  const read = riffle > 0.66;
  return (
    <div
      className={styles.book}
      style={{ transform: `translate(${(open - 1) * 73}px, ${look.y}px)` }}
      data-switching={!live || undefined}
    >
      {open > 0.5 && (
        <section
          className={styles.left}
          style={{ transform: `scaleX(${2 * open - 1})` }}
          aria-label="The manual’s rules"
        >
          {read && (
            <>
              <h3>{text.title}</h3>
              {page === 'front' && (
                <h4 className={styles.edition}>TIER {TIER_LABELS[tier]} EDITION</h4>
              )}
              <Lines lines={text.lines} tier={tier} />
              {page === 'wires' && (
                <>
                  <h4>{count} WIRES</h4>
                  <Lines lines={WIRE_RULES[count]} tier={tier} />
                </>
              )}
              {page === 'light' && (
                <ol className={styles.words}>
                  {WORDS.map((w, i) => (
                    <li key={w}>
                      <b>{w}</b> {i + 1}
                    </li>
                  ))}
                </ol>
              )}
            </>
          )}
          {live && at > 0 && (
            <button
              type="button"
              className={styles.corner}
              data-back
              aria-label="The page before"
              onClick={() => onPage(all[at - 1]!)}
            />
          )}
        </section>
      )}
      <section className={styles.right} aria-label="The manual’s pictures">
        {read && (
          <>
            <Picture page={page} tier={tier} count={count} />
            <span className={styles.number}>
              PAGE {pageNumber(tier, page)} OF {pageCount(tier)}
            </span>
            {page === 'wires' &&
              wirePictures(tier).map(({ n, r }) => (
                <button
                  key={n}
                  type="button"
                  className={styles.count}
                  style={{ left: r.x, top: r.y, width: r.w, height: r.h }}
                  disabled={!live}
                  aria-pressed={n === count}
                  aria-label={`${n} wires`}
                  onClick={() => onCount(n)}
                />
              ))}
            {page === 'keys' &&
              COLUMNS.map((signs, c) =>
                signs.map((s, r) => {
                  const p = signAt(c, r);
                  return (
                    <span
                      key={`${c}${s}`}
                      className={styles.sign}
                      title={s}
                      style={{ left: p.x, top: p.y - 3 }}
                    />
                  );
                }),
              )}
            {text.side.length > 0 && (
              <div className={styles.side}>
                <Lines lines={text.side} tier={tier} />
              </div>
            )}
          </>
        )}
        {live && at < all.length - 1 && (
          <button
            type="button"
            className={styles.corner}
            aria-label="The next page"
            onClick={() => onPage(all[at + 1]!)}
          />
        )}
      </section>
      {leaf !== null && open >= 1 && (
        <i className={styles.leaf} style={{ transform: `scaleX(${leaf})` } as CSSProperties} />
      )}
      {cover > 0 && (
        <div className={styles.cover} style={{ transform: `scaleX(${cover})` }}>
          <b>REPAIR MANUAL</b>
          <span>TRAILMATE 2</span>
          <em>TIER {TIER_LABELS[tier]} EDITION</em>
        </div>
      )}
      {open >= 1 && (
        <nav className={styles.tabs} aria-label="The manual’s parts">
          {tabs.map((t) => (
            <button
              key={t}
              type="button"
              disabled={!live}
              aria-current={t === page || undefined}
              onClick={() => onPage(t)}
            >
              <span>{TAB_NAMES[t]}</span>
            </button>
          ))}
        </nav>
      )}
    </div>
  );
}
