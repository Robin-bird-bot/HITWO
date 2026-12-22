/**
 * The contents and the cover (78-the-booklet.md, section 2.4): Wyatt's 3D
 * wordmark on the sunburst, the signpost lettered `A game made for Mom`, and
 * the contents' panel: its header, its two short paragraphs and a box per
 * section listing its parts with their first pages. The list is made from
 * BOOK_PAGES, so it never goes out of date. On a phone the cover is a strip
 * with the wordmark only, and the boxes stack in one scrolling column.
 */
import { useMemo, type CSSProperties } from 'react';
import { BOOK_SECTIONS, type BookPage } from '../../content/booklet/sections';
import { ArtPiece, BookText, type PageProps } from './BookPage';
import { contentsList } from './bookPages';
import { parseBook } from './bookText';
import { COVER, panelBox, phoneWordmark } from './layout';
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
  const panel = panelBox(page, phone, stage);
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
      <div className={styles.contentsBody}>
        <BookText blocks={blocks} onLink={() => {}} full secretOpen={false} onSecret={() => {}} />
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

/**
 * The cover beside the contents: the wordmark and the lettered signpost (on
 * a phone, the wordmark alone in its strip). It stays put while the page turns.
 */
export function ContentsCover({
  page,
  phone,
  stage,
}: {
  page: BookPage;
  phone: boolean;
  stage: { width: number; height: number };
}) {
  const wordmark = page.art.find((a) => a.art === 'wordmark');
  const signpost = page.art.find((a) => a.art === 'signpost');
  if (phone) return wordmark ? <ArtPiece place={wordmark} box={phoneWordmark(stage)} /> : null;
  return (
    <>
      {wordmark && <ArtPiece place={wordmark} box={COVER.wordmark} />}
      {signpost && <ArtPiece place={signpost} box={COVER.signpost} />}
    </>
  );
}
