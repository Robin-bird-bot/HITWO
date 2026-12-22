/**
 * One page of the booklet (78-the-booklet.md, sections 4.3 to 4.4 and 7):
 * the section and part tabs, the title, the words in Wyatt's small markup
 * (`bookText.ts`), the demo on the right when there is one (section 6), and
 * the page's cut-outs. The contents and the back cover have their own looks
 * (`ContentsPage.tsx`, `BackCover` below).
 */
import {
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { BALANCE } from '../../config/balance';
import { bookArt } from '../../content/booklet/art';
import { BOOK_PAGES } from '../../content/booklet/pages';
import { BOOK_SECTION_BY_ID, type ArtPlace, type BookPage } from '../../content/booklet/sections';
import { asset } from '../../config/assets';
import { sfx } from '../../audio/engine';
import { addedChallenges } from '../levels/howHard';
import { pageColor } from './bookPages';
import { parseBook, type Block, type Inline } from './bookText';
import { BOOK_DEMOS } from './demos';
import { artBox, columns, panelBox, reserveFor, type Box } from './layout';
import styles from './Booklet.module.css';

/** Long lists on a page without a demo go in two columns (Claude's call, 4.3). */
const LONG_LIST = 7;

const boxStyle = (b: Box): CSSProperties => ({
  left: b.left,
  top: b.top,
  width: b.width,
  height: b.height,
});

// ------------------------------------------------------------ the words

function InlineWords({
  pieces,
  onLink,
}: {
  pieces: readonly Inline[];
  onLink(page: string): void;
}): ReactNode {
  return pieces.map((p, i) => {
    switch (p.t) {
      case 'text':
        return p.s;
      case 'bold':
        return (
          <b key={i}>
            <InlineWords pieces={p.children} onLink={onLink} />
          </b>
        );
      case 'italic':
        return (
          <i key={i}>
            <InlineWords pieces={p.children} onLink={onLink} />
          </i>
        );
      case 'link':
        return (
          <button
            key={i}
            type="button"
            className={styles.link}
            style={{ '--to': pageColor(p.page) } as CSSProperties}
            onClick={() => onLink(p.page)}
          >
            {p.words}
          </button>
        );
    }
  });
}

/** The acorn's picture (the title's pixel cursor, section 7). */
const ACORN = asset('title/title-cursor-acorn.png');

/** The blocks as React elements. The secret line shows only once its acorn is tapped. */
export function BookText({
  blocks,
  onLink,
  full,
  secretOpen,
  onSecret,
}: {
  blocks: readonly Block[];
  onLink(page: string): void;
  /** Words across the whole page (no demo): long lists in two columns. */
  full: boolean;
  secretOpen: boolean;
  onSecret(): void;
}) {
  return blocks.map((b, i) => {
    switch (b.kind) {
      case 'heading':
        return (
          <h3 key={i}>
            <InlineWords pieces={b.inline} onLink={onLink} />
          </h3>
        );
      case 'para':
        return (
          <p key={i}>
            <InlineWords pieces={b.inline} onLink={onLink} />
          </p>
        );
      case 'note':
        return (
          <p key={i} className={styles.note}>
            <InlineWords pieces={b.inline} onLink={onLink} />
          </p>
        );
      case 'list':
        return (
          <ul key={i} data-long={(full && b.items.length >= LONG_LIST) || undefined}>
            {b.items.map((item, j) => (
              <li key={j}>
                <InlineWords pieces={item} onLink={onLink} />
              </li>
            ))}
          </ul>
        );
      case 'steps':
        return (
          <ol key={i}>
            {b.items.map((item, j) => (
              <li key={j}>
                <InlineWords pieces={item} onLink={onLink} />
              </li>
            ))}
          </ol>
        );
      case 'live': {
        const items = addedChallenges('blackDiamond');
        return (
          <ul key={i} data-long={(full && items.length >= LONG_LIST) || undefined}>
            {items.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        );
      }
      case 'secret':
        return secretOpen ? (
          <div key={i} className={styles.secret} data-secret="">
            <button
              type="button"
              className={styles.secretAcorn}
              aria-label="Fold the secret away"
              onClick={onSecret}
            >
              <img src={ACORN} alt="" draggable={false} />
            </button>
            <span>
              <InlineWords pieces={b.inline} onLink={onLink} />
            </span>
          </div>
        ) : null;
      case 'unknown':
        return null;
    }
  });
}

// ------------------------------------------------------------ the cut-outs

/**
 * Cut-outs drawn twice, one over the other: the wordmark's faces came out of
 * the sheet 60 to 90% opaque, and doubled they read solid, as on the mock-up
 * (Claude's call; a solid cut is on section 10.2's list).
 */
const DOUBLED: ReadonlySet<string> = new Set(['wordmark']);

/** One cut-out, with the words on its board (the signpost). */
export function ArtPiece({ place, box }: { place: ArtPlace; box: Box }) {
  const src = bookArt(place.art);
  return (
    <div className={styles.art} style={boxStyle(box)} data-art={place.art}>
      <img src={src} alt="" draggable={false} decoding="async" />
      {DOUBLED.has(place.art) && (
        <img className={styles.artTwice} src={src} alt="" draggable={false} decoding="async" />
      )}
      {place.label && (
        <span className={styles.artLabel} style={{ fontSize: Math.round(box.height * 0.095) }}>
          {place.label}
        </span>
      )}
    </div>
  );
}

/** A page's cut-outs on the computer stage (hidden on a phone, 4.4). */
export function PageArt({ page }: { page: BookPage }) {
  return page.art.map((place) => (
    <ArtPiece key={`${page.id}:${place.art}`} place={place} box={artBox(place)} />
  ));
}

// ------------------------------------------------------------ a page

/**
 * Whether a page's words scroll: the dev-only fit check (section 12) warns
 * in the console on the computer stage, so a page can be cut down.
 */
function useFitCheck(
  ref: React.RefObject<HTMLDivElement | null>,
  page: BookPage,
  live: boolean,
  phone: boolean,
): boolean {
  const [scrolls, setScrolls] = useState(false);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !live) return;
    let gone = false;
    const check = () => {
      if (gone) return;
      const over = el.scrollHeight - el.clientHeight;
      setScrolls(over > 1);
      if (over > 1 && !phone && import.meta.env.DEV) {
        console.warn(`[booklet] Page "${page.id}"'s words scroll by ${over}px on the computer.`);
      }
    };
    check();
    void document.fonts?.ready.then(check);
    return () => {
      gone = true;
    };
  }, [ref, page, live, phone]);
  return scrolls;
}

export interface PageProps {
  page: BookPage;
  /** 0-based, in BOOK_PAGES. */
  index: number;
  phone: boolean;
  stage: { width: number; height: number };
  /** Showing and done turning: the demo mounts (section 3), and the fit check runs. */
  live: boolean;
  onLink(page: string): void;
  /** The phone's CONTENTS and ✕, at the tab row's right end (4.4). */
  tabButtons?: ReactNode;
}

/** A page in a section: tabs, words and its demo. */
export function SectionPage({ page, index, phone, stage, live, onLink, tabButtons }: PageProps) {
  const section = BOOK_SECTION_BY_ID.get(page.section!)!;
  const blocks = useMemo(() => parseBook(page.text), [page.text]);
  const demo = page.demo ? BOOK_DEMOS[page.demo] : undefined;
  const panel = panelBox(page, phone, stage);
  const cols = columns(page, !!demo);
  const wordsReserve = phone ? 0 : reserveFor(cols.words, page.art);
  const demoReserve = phone || !cols.demo ? 0 : reserveFor(cols.demo, page.art);
  const wordsRef = useRef<HTMLDivElement>(null);
  const scrolls = useFitCheck(wordsRef, page, live, phone);
  const [secretOpen, setSecretOpen] = useState(false);
  const hasSecret = blocks.some((b) => b.kind === 'secret');
  const toggleSecret = () => {
    sfx('card.flip');
    setSecretOpen((o) => !o);
  };
  const acorn = BALANCE.booklet.acorn;
  return (
    <section
      className={styles.panel}
      style={
        {
          ...boxStyle(panel),
          '--color': section.color,
          '--light': section.light,
        } as CSSProperties
      }
      aria-label={`${page.title}, page ${index + 1} of ${BOOK_PAGES.length}`}
      data-page={page.id}
    >
      <div className={styles.tabs}>
        <span className={styles.sectionTab}>{section.name}</span>
        <span className={styles.partTab}>{page.part}</span>
        {phone ? (
          <span className={styles.tabButtons}>{tabButtons}</span>
        ) : (
          <span className={styles.pageNum}>
            {index + 1} / {BOOK_PAGES.length}
          </span>
        )}
      </div>
      <div className={styles.body} data-full={!demo || undefined}>
        <div className={styles.wordsWrap} style={{ marginBottom: wordsReserve }}>
          <div ref={wordsRef} className={styles.words} data-scrolls={scrolls || undefined}>
            <h2 className={styles.title}>{page.title}</h2>
            <BookText
              blocks={blocks}
              onLink={onLink}
              full={!demo}
              secretOpen={secretOpen}
              onSecret={toggleSecret}
            />
          </div>
          {hasSecret && !secretOpen && (
            <button
              type="button"
              className={styles.acorn}
              style={
                {
                  '--acorn': `${acorn.size}px`,
                  '--acorn-opacity': acorn.opacity,
                } as CSSProperties
              }
              aria-label="An acorn"
              data-acorn=""
              onClick={toggleSecret}
            >
              <img src={ACORN} alt="" draggable={false} />
            </button>
          )}
        </div>
        {demo && (
          <div className={styles.demo} style={{ marginBottom: demoReserve }}>
            <span className={styles.tryIt}>TRY IT</span>
            <p className={styles.prompt}>{demo.prompt}</p>
            <div className={styles.demoStage} data-demo={page.demo}>
              {live && <demo.Demo phone={phone} onLink={onLink} />}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

/** The back cover (2.5): its two lines, centered, and two buttons. */
export function BackCover({
  page,
  phone,
  stage,
  onContents,
  onClose,
  tabButtons,
}: PageProps & { onContents(): void; onClose(): void }) {
  const blocks = useMemo(() => parseBook(page.text), [page.text]);
  const panel = panelBox(page, phone, stage);
  return (
    <section
      className={styles.panel}
      style={boxStyle(panel)}
      aria-label={`${page.title}, the back cover`}
      data-page={page.id}
    >
      <div className={styles.contentsHead}>
        <h2>{page.title}</h2>
        {phone && <span className={styles.tabButtons}>{tabButtons}</span>}
      </div>
      <div className={styles.backBody}>
        <BookText blocks={blocks} onLink={() => {}} full secretOpen={false} onSecret={() => {}} />
        <div className={styles.backButtons}>
          <button type="button" className={styles.btn} data-main="" onClick={onContents}>
            BACK TO CONTENTS
          </button>
          <button type="button" className={styles.btn} onClick={onClose}>
            CLOSE THE BOOKLET
          </button>
        </div>
      </div>
    </section>
  );
}
