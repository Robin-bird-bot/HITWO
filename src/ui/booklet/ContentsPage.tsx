/**
 * The contents (78-the-booklet.md, section 2.4; 81-booklet-second-edition.md,
 * section 3): a page the size of every other. Its left part is the cover:
 * Wyatt's 3D wordmark on a sunburst, and the signpost lettered `A game made
 * for Mom`, its post running off the page's bottom edge (on a phone, the
 * wordmark alone). The rest is its two short paragraphs and a box per section
 * listing its parts with their first pages, made from BOOK_PAGES, so it never
 * goes out of date.
 */
import { useMemo, type CSSProperties } from 'react';
import { BOOK_SECTIONS } from '../../content/booklet/sections';
import { ArtPiece, BookText, OnArt, type PageProps } from './BookPage';
import { contentsList } from './bookPages';
import { parseBook } from './bookText';
import { coverBox, panelBox, phoneWordmark } from './layout';
import styles from './Booklet.module.css';

export function ContentsPage({
  page,
  phone,
  stage,
  onJump,
  tabButtons,
}: PageProps & {
  /** To a page, by its index. */
  onJump(index: number): void;
}) {
  const blocks = useMemo(() => parseBook(page.text), [page.text]);
  const list = useMemo(() => contentsList(), []);
  const panel = panelBox(phone, stage);
  const cover = coverBox(panel, phone);
  const wordmark = page.art.find((a) => a.art === 'wordmark');
  return (
    <section
      className={styles.panel}
      style={{
        left: panel.left,
        top: panel.top,
        width: panel.width,
        height: panel.height,
      }}
      aria-label="Contents, page 1"
      data-page={page.id}
    >
      <div className={styles.contentsHead}>
        <h2>{page.title}</h2>
        {phone ? (
          <span className={styles.tabButtons}>{tabButtons}</span>
        ) : (
          page.kicker && <span>{page.kicker}</span>
        )}
      </div>
      <div className={styles.cover} style={cover} aria-hidden="true">
        <div className={styles.coverRays} />
        {phone && wordmark && <ArtPiece place={wordmark} box={phoneWordmark(cover)} />}
      </div>
      {!phone && <OnArt page={page} />}
      <div className={styles.contentsBody} style={{ marginLeft: cover.width }}>
        <BookText blocks={blocks} onLink={() => {}} secretOpen={false} onSecret={() => {}} />
        <div className={styles.boxes}>
          {list.map((s) => {
            const section = BOOK_SECTIONS.find((x) => x.id === s.id)!;
            return (
              <div
                key={s.id}
                className={styles.box}
                style={{ '--color': section.color } as CSSProperties}
                data-section={s.id}
              >
                <button
                  type="button"
                  className={styles.boxHead}
                  aria-label={`${section.name}, page ${s.index + 1}`}
                  onClick={() => onJump(s.index)}
                >
                  {section.name}
                  <small>p. {s.index + 1}</small>
                </button>
                <ul className={styles.parts}>
                  {s.parts.map((part) => (
                    <li key={part.name}>
                      <button
                        type="button"
                        className={styles.part}
                        aria-label={`${part.name}, page ${part.index + 1}`}
                        onClick={() => onJump(part.index)}
                      >
                        <span>{part.name}</span>
                        <b>{part.index + 1}</b>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
