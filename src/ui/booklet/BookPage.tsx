/**
 * One page of the booklet (78-the-booklet.md, sections 4.3 to 4.4 and 7;
 * 81-booklet-second-edition.md, sections 4 and 5): the section and part tabs,
 * the title, the words in Wyatt's small markup (`bookText.ts`), the demo on
 * the right when there is one, and the page's cut-outs: on it, behind it and
 * around it. The contents and the back cover have their own looks
 * (`ContentsPage.tsx`, `BackCover` below).
 */
import {
  Fragment,
  useContext,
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
import {
  BOOK_SECTION_BY_ID,
  type ArtMotion,
  type ArtPlace,
  type BookPage,
} from '../../content/booklet/sections';
import { asset } from '../../config/assets';
import { sfx } from '../../audio/engine';
import { addedChallenges } from '../levels/howHard';
import { pageColor } from './bookPages';
import { DOES } from '../game/wheel';
import { parseBook, partsOf, type Block, type Inline } from './bookText';
import { BOOK_DEMOS } from './demos';
import { LitStepContext, PageLayer } from './demos/kit';
import { PhoneDemo } from './demos/PhoneDemo';
import { HeadingIcon } from './HeadingIcons';
import {
  artBox,
  columns,
  cornerIn,
  onBox,
  panelBox,
  reserveFor,
  WORDS_SHARE,
  type Box,
} from './layout';
import styles from './Booklet.module.css';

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

/** A heading's words without their marks, for a screen reader. */
const plain = (pieces: readonly Inline[]): string =>
  pieces.map((p) => (p.t === 'text' ? p.s : p.t === 'link' ? p.words : plain(p.children))).join('');

/** The blocks as React elements. The secret line shows only once its acorn is tapped. */
export function BookText({
  blocks,
  onLink,
  secretOpen,
  onSecret,
}: {
  blocks: readonly Block[];
  onLink(page: string): void;
  secretOpen: boolean;
  onSecret(): void;
}) {
  // The heading whose icon was tapped: its line shows, or its part is lit.
  const [tapped, setTapped] = useState<number | null>(null);
  return partsOf(blocks).map((part, i) => {
    const on = tapped === i;
    const words = part.blocks.map((b, j) => (
      <BlockView
        key={j}
        block={b}
        onLink={onLink}
        secretOpen={secretOpen}
        onSecret={onSecret}
        on={on}
        onIcon={() => setTapped(on ? null : i)}
      />
    ));
    return part.lights ? (
      <div key={i} className={styles.modePart} data-lit={on || undefined}>
        {words}
      </div>
    ) : (
      <Fragment key={i}>{words}</Fragment>
    );
  });
}

function BlockView({
  block: b,
  onLink,
  secretOpen,
  onSecret,
  on,
  onIcon,
}: {
  block: Block;
  onLink(page: string): void;
  secretOpen: boolean;
  onSecret(): void;
  /** Its heading's icon was tapped. */
  on: boolean;
  onIcon(): void;
}) {
  switch (b.kind) {
    case 'heading': {
      const words = <InlineWords pieces={b.inline} onLink={onLink} />;
      if (!b.icon) return <h3 data-heading={plain(b.inline)}>{words}</h3>;
      return (
        <>
          <h3 data-icon={b.icon.kind}>
            <HeadingIcon icon={b.icon} words={plain(b.inline)} on={on} onTap={onIcon} />
            <span>{words}</span>
          </h3>
          {b.icon.kind === 'wheel' && on && (
            <p className={styles.does} aria-live="polite">
              {DOES[b.icon.id]}
            </p>
          )}
        </>
      );
    }
    case 'para':
      return (
        <p>
          <InlineWords pieces={b.inline} onLink={onLink} />
        </p>
      );
    case 'note':
      return (
        <p className={styles.note}>
          <InlineWords pieces={b.inline} onLink={onLink} />
        </p>
      );
    case 'list':
      return (
        <ul>
          {b.items.map((item, j) => (
            <li key={j}>
              <InlineWords pieces={item} onLink={onLink} />
            </li>
          ))}
        </ul>
      );
    case 'steps':
      return <Steps items={b.items} onLink={onLink} />;
    case 'live':
      return (
        <ul>
          {addedChallenges('blackDiamond').map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      );
    case 'secret':
      return secretOpen ? (
        <div className={styles.secret} data-secret="">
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
}

/** A numbered list; the page's demo can light one of its lines (81, section 7, `pass`). */
function Steps({
  items,
  onLink,
}: {
  items: readonly (readonly Inline[])[];
  onLink(page: string): void;
}) {
  const { step } = useContext(LitStepContext);
  return (
    <ol>
      {items.map((item, j) => (
        <li key={j} data-lit={step === j || undefined}>
          <InlineWords pieces={item} onLink={onLink} />
        </li>
      ))}
    </ol>
  );
}

// ------------------------------------------------------------ the cut-outs

/**
 * Cut-outs drawn twice, one over the other: the wordmark's faces came out of
 * the sheet 60 to 90% opaque, and doubled they read solid, as on the mock-up
 * (Claude's call; a solid cut is on section 10.2's list).
 */
const DOUBLED: ReadonlySet<string> = new Set(['wordmark']);

/** One loop of each motion, in ms (81, section 4.3; the same times as Booklet.module.css). */
const LOOP_MS: Record<ArtMotion, number> = {
  bob: 4500,
  sway: 6000,
  spin: 60000,
  drift: 9000,
  breathe: 4000,
};

/** Where in its loop a cut-out starts, from its name, so no two move in step. */
const loopStart = (art: string, motion: ArtMotion): number =>
  [...art].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, 7) % LOOP_MS[motion];

/** One cut-out, turned, mirrored and moving as its place says, with the words on its board (the signpost). */
export function ArtPiece({ place, box }: { place: ArtPlace; box: Box }) {
  const src = bookArt(place.art);
  const turned = [
    place.rotate ? `rotate(${place.rotate}deg)` : '',
    // Mirrored before it's turned: CSS works from the right.
    place.flip ? 'scaleX(-1)' : '',
  ]
    .filter(Boolean)
    .join(' ');
  return (
    <div className={styles.art} style={boxStyle(box)} data-art={place.art} data-at={place.at}>
      <div
        className={styles.artMove}
        data-motion={place.motion}
        style={
          place.motion ? { animationDelay: `-${loopStart(place.art, place.motion)}ms` } : undefined
        }
      >
        <div className={styles.artTurn} style={turned ? { transform: turned } : undefined}>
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
      </div>
    </div>
  );
}

const key = (page: BookPage, place: ArtPlace) => `${page.id}:${place.art}`;

/** A page's cut-outs around it, over its edges, on the computer stage (hidden on a phone, 4.4). */
export function PageArt({ page }: { page: BookPage }) {
  return page.art
    .filter((a) => a.at !== 'on' && a.at !== 'edge')
    .map((place) => <ArtPiece key={key(page, place)} place={place} box={artBox(place)} />);
}

/** Its cut-outs out from behind its edges (81, section 4.2): drawn under the page. */
export function EdgeArt({ page }: { page: BookPage }) {
  return page.art
    .filter((a) => a.at === 'edge')
    .map((place) => <ArtPiece key={key(page, place)} place={place} box={artBox(place)} />);
}

/** Its cut-outs on the page itself: over the cream, under the words and the demo. */
export function OnArt({ page }: { page: BookPage }) {
  return page.art
    .filter((a) => a.at === 'on')
    .map((place) => <ArtPiece key={key(page, place)} place={place} box={onBox(place)} />);
}

// ------------------------------------------------------------ a page

/** How a page's words fit: as they are, with their lines a little closer, or scrolling. */
type Fit = 'fits' | 'tight' | 'scrolls';

/**
 * Whether a page's words fit. On the computer, words a little too long first
 * get their lines closer together (81, Claude's call); only then do they
 * scroll, and the dev-only check (section 12) warns in the console, so the
 * page can be cut down.
 */
function useFitCheck(
  ref: React.RefObject<HTMLDivElement | null>,
  page: BookPage,
  live: boolean,
  phone: boolean,
): Fit {
  const [fit, setFit] = useState<Fit>('fits');
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !live) return;
    let gone = false;
    const check = () => {
      if (gone) return;
      const over = () => el.scrollHeight - el.clientHeight;
      delete el.dataset.tight;
      let next: Fit = over() > 1 ? 'scrolls' : 'fits';
      if (next === 'scrolls' && !phone) {
        el.dataset.tight = '';
        if (over() <= 1) next = 'tight';
        else {
          delete el.dataset.tight;
          if (import.meta.env.DEV) {
            console.warn(
              `[booklet] Page "${page.id}"'s words scroll by ${over()}px on the computer.`,
            );
          }
        }
      }
      setFit(next);
    };
    check();
    void document.fonts?.ready.then(check);
    return () => {
      gone = true;
    };
  }, [ref, page, live, phone]);
  return fit;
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
  const layout = page.layout ?? 'split';
  // A `words` page has no TRY IT box: its headings' icons are its demo (81, section 5.1).
  const demo = page.demo && layout !== 'words' ? BOOK_DEMOS[page.demo] : undefined;
  const panel = panelBox(phone, stage);
  const cols = columns(page, !!demo);
  const wordsReserve = phone ? 0 : reserveFor(cols.words, page.art);
  const corner = phone || !cols.demo ? 0 : cornerIn(cols.demo, page.art);
  const demoReserve = demo?.keepClear && !phone ? reserveFor(cols.demo!, page.art) : 0;
  const wordsRef = useRef<HTMLDivElement>(null);
  const fit = useFitCheck(wordsRef, page, live, phone);
  const [layer, setLayer] = useState<HTMLElement | null>(null);
  // The numbered step the demo lit (Starting a Hike).
  const [step, light] = useState<number | null>(null);
  const lit = useMemo(() => ({ step, light }), [step]);
  const [secretOpen, setSecretOpen] = useState(false);
  const hasSecret = blocks.some((b) => b.kind === 'secret');
  const toggleSecret = () => {
    sfx('card.flip');
    setSecretOpen((o) => !o);
  };
  const acorn = BALANCE.booklet.acorn;
  const body = (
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
      {!phone && <OnArt page={page} />}
      <div className={styles.body} data-full={!demo || undefined}>
        <div
          className={styles.wordsWrap}
          style={{
            marginBottom: wordsReserve,
            flex: `0 0 ${phone ? (demo ? `${WORDS_SHARE.phone.split * 100}%` : '100%') : `${cols.words.width}px`}`,
          }}
        >
          <div
            ref={wordsRef}
            className={styles.words}
            data-tight={fit === 'tight' ? '' : undefined}
            data-scrolls={fit === 'scrolls' || undefined}
          >
            <h2 className={styles.title}>{page.title}</h2>
            <BookText
              blocks={blocks}
              onLink={onLink}
              secretOpen={secretOpen}
              onSecret={toggleSecret}
            />
            {demo?.Words && <demo.Words />}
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
          <div
            className={styles.demo}
            style={
              {
                marginBottom: demoReserve,
                '--corner': `${demoReserve ? 0 : corner}px`,
              } as CSSProperties
            }
          >
            <span className={styles.tryIt}>TRY IT</span>
            <p className={styles.prompt}>{demo.prompt}</p>
            <div className={styles.demoStage} data-demo={page.demo}>
              {live && (
                <PageLayer.Provider value={phone ? null : layer}>
                  {phone && demo.full ? (
                    <PhoneDemo demo={demo} color={section.color} onLink={onLink} />
                  ) : (
                    <demo.Demo phone={phone} onLink={onLink} />
                  )}
                </PageLayer.Provider>
              )}
            </div>
          </div>
        )}
      </div>
      {demo && <div ref={setLayer} className={styles.pageLayer} aria-hidden="true" />}
    </section>
  );
  return <LitStepContext.Provider value={lit}>{body}</LitStepContext.Provider>;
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
  const panel = panelBox(phone, stage);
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
        <BookText blocks={blocks} onLink={() => {}} secretOpen={false} onSecret={() => {}} />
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
