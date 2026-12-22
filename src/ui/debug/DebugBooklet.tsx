/**
 * #debug-booklet (dev, or the live site with ?debug): the booklet's contact
 * sheet (81-booklet-second-edition.md, section 10): every page at once, small,
 * each with its number and id, demos in their opening state and nothing
 * moving. COMPUTER and PHONE switch how they're laid out. A click on a page
 * opens the booklet on it at full size.
 *
 * `#debug-booklet?phone=1` starts on the phone's; `&from=2&to=20` shows only
 * those pages (for a PR's pictures); `?page=bars` opens the booklet itself on
 * one page (Claude's call).
 */
import { useState, type CSSProperties } from 'react';
import { BOOK_PAGES } from '../../content/booklet/pages';
import { usePhoneLayout } from '../app/device';
import { Backdrop } from '../booklet/Backdrop';
import { ArtPiece, BackCover, EdgeArt, PageArt, SectionPage } from '../booklet/BookPage';
import { ContentsPage } from '../booklet/ContentsPage';
import { BookletWindow } from '../booklet/BookletWindow';
import { pageIndex } from '../booklet/bookPages';
import { panelBox, phoneBackArt } from '../booklet/layout';
import { DragLayer } from '../drag/DragLayer';
import { Stage } from '../stage/Stage';
import { StageContext, StageLayoutContext } from '../stage/StageContext';
import { STAGE_HEIGHT, STAGE_WIDTH, type StageFit } from '../stage/fitStage';
import { BALANCE } from '../../config/balance';
import book from '../booklet/Booklet.module.css';
import map from './DebugMap.module.css';
import styles from './DebugBooklet.module.css';

/** A page's scale on the sheet (section 10): a quarter; a phone page is small already, so half. */
const SCALE = { computer: 0.25, phone: 0.5 };
/** An iPhone 15's phone stage: 852 × 393 with its safe areas. */
const PHONE_STAGE = { width: 790, height: BALANCE.phone.layout.stageHeight };
const COMPUTER_STAGE = { width: STAGE_WIDTH, height: STAGE_HEIGHT };

const nothing = () => undefined;

function SheetPage({ index, phone }: { index: number; phone: boolean }) {
  const page = BOOK_PAGES[index]!;
  const stage = phone ? PHONE_STAGE : COMPUTER_STAGE;
  const scale = phone ? SCALE.phone : SCALE.computer;
  const fit: StageFit = { scale, left: 0, top: 0, ...stage };
  const props = { page, index, phone, stage, live: true, onLink: nothing };
  return (
    <figure className={styles.cell} data-sheet-page={page.id}>
      <figcaption>
        <b>{index + 1}</b> {page.id}
      </figcaption>
      <a
        className={styles.frame}
        href={`#debug-booklet?page=${page.id}`}
        aria-label={`Page ${index + 1}, ${page.title}`}
        style={{ width: stage.width * scale, height: stage.height * scale }}
      >
        <StageContext.Provider value={fit}>
          <StageLayoutContext.Provider value={phone ? 'phone' : 'computer'}>
            <div
              className={styles.page}
              style={{ ...stage, transform: `scale(${scale})` } as CSSProperties}
            >
              <DragLayer>
                <div className={book.book} data-phone={phone || undefined} data-still="">
                  <Backdrop phone={phone} stage={stage} still />
                  <div className={book.behind}>{!phone && <EdgeArt page={page} />}</div>
                  <div className={book.pages}>
                    {page.id === 'contents' ? (
                      <ContentsPage {...props} onJump={nothing} />
                    ) : page.section === null ? (
                      <BackCover {...props} onContents={nothing} onClose={nothing} />
                    ) : (
                      <SectionPage {...props} />
                    )}
                  </div>
                  <div className={book.pageLayer}>
                    {!phone ? (
                      <PageArt page={page} />
                    ) : (
                      page.id === 'happy-trails' &&
                      phoneBackArt(page.art, panelBox(true, stage)).map(({ place, box }) => (
                        <ArtPiece key={place.art} place={place} box={box} />
                      ))
                    )}
                  </div>
                </div>
              </DragLayer>
            </div>
          </StageLayoutContext.Provider>
        </StageContext.Provider>
      </a>
    </figure>
  );
}

export function DebugBooklet({ hash }: { hash: string }) {
  const q = new URLSearchParams(hash.split('?')[1] ?? '');
  const [phone, setPhone] = useState(q.get('phone') === '1');
  const phoneDevice = usePhoneLayout();
  const only = q.get('page');
  if (only) {
    return (
      <Stage layout={phoneDevice ? 'phone' : 'computer'}>
        <DragLayer>
          <BookletWindow
            key={only}
            start={pageIndex(only)}
            phone={phoneDevice}
            onClose={() => (window.location.hash = '#debug-booklet')}
          />
        </DragLayer>
      </Stage>
    );
  }
  const from = Math.max(1, Number(q.get('from')) || 1);
  const to = Math.min(BOOK_PAGES.length, Number(q.get('to')) || BOOK_PAGES.length);
  const indexes = BOOK_PAGES.map((_, i) => i).slice(from - 1, to);
  return (
    <div className={map.page}>
      <h1 className={map.title}>The booklet: {BOOK_PAGES.length} pages</h1>
      <div className={styles.switch}>
        <button type="button" aria-pressed={!phone} onClick={() => setPhone(false)}>
          COMPUTER
        </button>
        <button type="button" aria-pressed={phone} onClick={() => setPhone(true)}>
          PHONE
        </button>
      </div>
      <div className={styles.sheet}>
        {indexes.map((i) => (
          <SheetPage key={`${phone}:${i}`} index={i} phone={phone} />
        ))}
      </div>
    </div>
  );
}
