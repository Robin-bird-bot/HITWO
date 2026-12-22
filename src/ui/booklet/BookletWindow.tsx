/**
 * The booklet (78-the-booklet.md, sections 2 and 3): a full-screen layer
 * over whatever is behind it, the menu or a hike, one page at a time.
 *
 * - ‹ and › (or ← → and PageUp/PageDown) turn a page; Home and End jump to
 *   the contents and the back cover; the dots under the page jump to any.
 * - ☰ CONTENTS and ✕ sit top right (in the tab row on a phone); Esc closes.
 * - A link flips to its page, and `‹ BACK TO …` takes you back.
 * - A page turns over around its left edge (or crossfades, with reduced
 *   motion); the next page's demo waits until the flip ends.
 * - Tab stays inside it, and nothing behind it hears a key.
 *
 * `BookletLayer` is mounted once, beside the app, and shows the booklet
 * while `bookletStore` says it's open.
 */
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import { sfx } from '../../audio/engine';
import { BALANCE } from '../../config/balance';
import { BOOK_PAGES } from '../../content/booklet/pages';
import { BOOK_SECTION_BY_ID, CONTENTS_COLOR, type BookPage } from '../../content/booklet/sections';
import { usePhoneLayout } from '../app/device';
import { DragLayer } from '../drag/DragLayer';
import { fromScreen } from '../app/fromScreen';
import { inertRef } from '../gallery/inert';
import { backgroundFile } from '../hikers/cardData';
import { Stage, StageBleed } from '../stage/Stage';
import { useStageSize } from '../stage/StageContext';
import { BackCover, PageArt, ArtPiece, SectionPage, type PageProps } from './BookPage';
import { pageIndex } from './bookPages';
import { closeBooklet, setBookletPage, useBooklet } from './bookletStore';
import { ContentsCover, ContentsPage } from './ContentsPage';
import { DemoWindowLayer } from './demos/kit';
import {
  bookKey,
  flipMs,
  navAt,
  navStep,
  prefersReducedMotion,
  sheetDir,
  type BookNav,
  type NavEvent,
} from './flip';
import { panelBox, phoneBackArt, type Box } from './layout';
import styles from './Booklet.module.css';

const LAST = BOOK_PAGES.length - 1;

/** How far the backdrop reaches past the stage's edges (Booklet.module.css, `.backdrop`). */
const BACKDROP_PAD = 240;
/** A page's dot and phone-bar color: its section's tab, or the contents' green. */
const dotColor = (p: BookPage): string =>
  p.section ? BOOK_SECTION_BY_ID.get(p.section)!.color : CONTENTS_COLOR;

/** The booklet over everything while it's open, with its open and close sounds. */
export function BookletLayer() {
  const view = useBooklet();
  const phone = usePhoneLayout();
  const was = useRef(view.open);
  useEffect(() => {
    if (view.open === was.current) return;
    was.current = view.open;
    sfx(view.open ? 'ui.windowOpen' : 'ui.windowClose');
  }, [view.open]);
  if (!view.open) return null;
  return (
    <div className={styles.layer} role="dialog" aria-modal="true" aria-label="The booklet">
      <Stage layout={phone ? 'phone' : 'computer'} backdrop={<div className={styles.letterbox} />}>
        {/* The demos' drags (the Team Builder's classes, the hiker on the trail), as on the game's screens. */}
        <DragLayer>
          <BookletWindow start={pageIndex(view.page)} phone={phone} onClose={closeBooklet} />
        </DragLayer>
      </Stage>
    </div>
  );
}

const FOCUSABLE =
  'button:not([disabled]), [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

export function BookletWindow({
  start,
  phone,
  onClose,
}: {
  /** The page it opens on. */
  start: number;
  phone: boolean;
  onClose(): void;
}) {
  const stage = useStageSize();
  const [nav, setNav] = useState<BookNav>(() => navAt(start));
  // Where a demo's real windows open, over the whole booklet (78, section 6).
  const [windowLayer, setWindowLayer] = useState<HTMLDivElement | null>(null);
  const { flip, back } = nav;
  const reduced = prefersReducedMotion();
  const ms = flipMs(phone, reduced);
  const rootRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const navRef = useRef(nav);
  useLayoutEffect(() => {
    navRef.current = nav;
  });

  /** A move (section 3: one flip, however far), with its sound, and the store told the page. */
  const move = useCallback((e: NavEvent) => {
    const before = navRef.current;
    const after = navStep(before, e, LAST);
    if (after === before) return;
    navRef.current = after;
    setNav(after);
    if (after.flip.page !== before.flip.page) {
      sfx('book.page');
      setBookletPage(BOOK_PAGES[after.flip.page]!.id);
    }
  }, []);
  const go = useCallback((to: number) => move({ kind: 'go', to }), [move]);
  const next = useCallback(() => go(navRef.current.flip.page + 1), [go]);
  const prev = useCallback(() => go(navRef.current.flip.page - 1), [go]);
  const link = useCallback((id: string) => move({ kind: 'link', to: pageIndex(id) }), [move]);

  // The flip ends: settled after its time (or its animation's end, whichever is first).
  const settleFlip = useCallback((n: number) => {
    setNav((v) => {
      const after = navStep(v, { kind: 'settle', n }, LAST);
      navRef.current = after;
      return after;
    });
  }, []);
  useEffect(() => {
    if (flip.phase === 'idle') return;
    const t = window.setTimeout(() => settleFlip(flip.n), ms + 60);
    return () => window.clearTimeout(t);
  }, [flip.phase, flip.n, ms, settleFlip]);

  // ✕ takes the focus first (2.2).
  useLayoutEffect(() => {
    closeRef.current?.focus({ preventScroll: true });
  }, []);

  // The keys, before anything behind the booklet hears them.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      // A window a demo opened over the booklet handles its own keys.
      if (rootRef.current?.querySelector('[data-booklet-window]')) return;
      const key = bookKey(e);
      if (key) {
        if (key === 'next') next();
        else if (key === 'prev') prev();
        else if (key === 'first') go(0);
        else if (key === 'last') go(LAST);
        else onClose();
        e.preventDefault();
      } else if (e.key === 'Tab') {
        trapTab(e);
      } else if (
        e.key === 'ArrowRight' ||
        e.key === 'ArrowLeft' ||
        e.key === 'PageUp' ||
        e.key === 'PageDown'
      ) {
        // A held arrow's repeats: nothing, and nothing behind hears them.
        e.preventDefault();
      }
      e.stopImmediatePropagation();
    };
    /** Tab and Shift+Tab go round the booklet's buttons, ✕ first (2.2). */
    const trapTab = (e: KeyboardEvent) => {
      const root = rootRef.current;
      if (!root) return;
      const all = [...root.querySelectorAll<HTMLElement>(FOCUSABLE)];
      const close = closeRef.current;
      const order = close ? [close, ...all.filter((el) => el !== close)] : all;
      if (!order.length) return;
      const at = order.indexOf(document.activeElement as HTMLElement);
      const to = e.shiftKey
        ? at <= 0
          ? order.length - 1
          : at - 1
        : at < 0 || at >= order.length - 1
          ? 0
          : at + 1;
      order[to]!.focus();
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [go, next, prev, onClose]);

  // A swipe left or right turns the page on a phone, unless it starts in a demo (2.2).
  const swipe = useRef<{ x: number; y: number; id: number } | null>(null);
  const onPointerDown = (e: ReactPointerEvent) => {
    if (!phone || (e.target as HTMLElement).closest('[data-demo], [data-booklet-window]')) return;
    const at = fromScreen(e.clientX, e.clientY);
    swipe.current = { x: at.x, y: at.y, id: e.pointerId };
  };
  const onPointerUp = (e: ReactPointerEvent) => {
    const s = swipe.current;
    swipe.current = null;
    if (!s || s.id !== e.pointerId) return;
    // In the app's own turn, so PLAY SIDEWAYS ANYWAY swipes the right way (63, section 16).
    const at = fromScreen(e.clientX, e.clientY);
    const dx = at.x - s.x;
    const dy = at.y - s.y;
    if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    if (dx < 0) next();
    else prev();
  };

  const page = BOOK_PAGES[flip.page]!;
  const turning = flip.phase !== 'idle';
  const dir = sheetDir(reduced, flip.phase);
  // Forward: the new page waits under the turning one. Back: the page before turns in over it.
  const underIndex = turning && dir === 'back' ? flip.from : flip.page;
  const sheetIndex = turning ? (dir === 'back' ? flip.page : flip.from) : null;

  const contentsButton = (small: boolean) =>
    flip.page === 0 ? null : (
      <button
        type="button"
        className={styles.pill}
        aria-label="Contents"
        onClick={() => go(0)}
        data-small={small || undefined}
      >
        ☰ CONTENTS
      </button>
    );
  const closeButton = (
    <button
      ref={closeRef}
      type="button"
      className={styles.round}
      aria-label="Close the booklet"
      onClick={onClose}
    >
      ✕
    </button>
  );
  const tabButtons = phone ? (
    <>
      {contentsButton(true)}
      {closeButton}
    </>
  ) : undefined;

  const pageAt = (index: number, live: boolean) => {
    const p = BOOK_PAGES[index]!;
    const props: PageProps = {
      page: p,
      index,
      phone,
      stage,
      live,
      onLink: link,
      ...(live ? { tabButtons } : {}),
    };
    if (p.id === 'contents') return <ContentsPage {...props} onJump={(i) => go(i)} />;
    if (p.section === null)
      return <BackCover {...props} onContents={() => go(0)} onClose={onClose} />;
    return <SectionPage {...props} />;
  };

  const panelOf = (index: number): Box => panelBox(BOOK_PAGES[index]!, phone, stage);
  const raysAt = raysCenter(page, phone, stage);
  const pines = backgroundFile('backgrounds/239-forest-misty.webp', phone ? 'list' : 'lift');

  return (
    <DemoWindowLayer.Provider value={windowLayer}>
      <div
        ref={rootRef}
        className={styles.book}
        data-phone={phone || undefined}
        style={{ touchAction: phone ? 'pan-y' : undefined } as CSSProperties}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={() => (swipe.current = null)}
      >
        {/* The backdrop reaches the whole window, past the stage's edges (as the menu's map does). */}
        <StageBleed>
          <div className={styles.backdrop} aria-hidden="true">
            <div
              className={styles.rays}
              style={{ left: raysAt.x + BACKDROP_PAD, top: raysAt.y + BACKDROP_PAD }}
            />
            <div className={styles.dots} />
            <div className={styles.pines} style={{ backgroundImage: `url(${pines})` }} />
            <div
              className={styles.pines}
              data-half=""
              style={{ backgroundImage: `url(${pines})` }}
            />
          </div>
        </StageBleed>

        <div
          className={styles.pages}
          style={
            {
              '--flip-ms': `${ms}ms`,
              perspective: `${BALANCE.booklet.perspective}px`,
              perspectiveOrigin: `${panelOf(sheetIndex ?? underIndex).left}px 50%`,
            } as CSSProperties
          }
        >
          <div
            className={styles.pageLayer}
            key={`under-${underIndex}`}
            // React 18 doesn't know `inert`: nothing under a turning page takes a click or the focus.
            ref={(el) => el?.toggleAttribute('inert', turning)}
          >
            {pageAt(underIndex, !turning)}
            {turning && dir !== 'fade' && (
              <UnderShade box={panelOf(underIndex)} dir={dir} key={flip.n} />
            )}
          </div>
          {sheetIndex !== null && (
            <Sheet
              key={flip.n}
              dir={dir}
              box={panelOf(sheetIndex)}
              onEnd={() => settleFlip(flip.n)}
            >
              {pageAt(sheetIndex, false)}
            </Sheet>
          )}
        </div>

        {/* The page's cut-outs over its edges, fading in once it's done turning. */}
        {!turning && (
          <div className={styles.pageLayer} aria-hidden="true" key={`art-${page.id}`}>
            {page.id === 'contents' ? (
              <ContentsCover page={page} phone={phone} stage={stage} />
            ) : phone ? (
              page.section === null &&
              phoneBackArt(page.art, panelOf(flip.page)).map(({ place, box }) => (
                <ArtPiece key={place.art} place={place} box={box} />
              ))
            ) : (
              <PageArt page={page} />
            )}
          </div>
        )}

        {back !== null && !turning && (
          <button
            type="button"
            className={styles.chip}
            style={chipSpot(panelOf(flip.page), phone)}
            onClick={() => move({ kind: 'back' })}
          >
            ‹ BACK TO {BOOK_PAGES[back]!.title.toUpperCase()}
          </button>
        )}

        {phone ? (
          <PhoneBar box={panelOf(flip.page)} index={flip.page} onPrev={prev} onNext={next} />
        ) : (
          <>
            <div className={styles.topButtons}>
              {contentsButton(false)}
              {closeButton}
            </div>
            {flip.page > 0 && (
              <button
                type="button"
                className={styles.arrow}
                style={{ left: 156, top: 520 }}
                aria-label="Back a page"
                onClick={prev}
              >
                ‹
              </button>
            )}
            {flip.page < LAST && (
              <button
                type="button"
                className={styles.arrow}
                style={flip.page === 0 ? { left: 1546, top: 500 } : { left: 1444, top: 520 }}
                aria-label="Next page"
                onClick={next}
              >
                ›
              </button>
            )}
            <nav className={styles.dotRow} aria-label="Pages">
              {BOOK_PAGES.map((p, i) => (
                <button
                  key={p.id}
                  type="button"
                  className={styles.dot}
                  style={{ '--c': dotColor(p) } as CSSProperties}
                  aria-label={`Page ${i + 1}: ${p.title}`}
                  aria-current={i === flip.page ? 'page' : undefined}
                  onClick={() => go(i)}
                />
              ))}
            </nav>
          </>
        )}

        <div ref={setWindowLayer} className={styles.windowLayer} />
      </div>
    </DemoWindowLayer.Provider>
  );
}

/** The turning page: its front, its cream back, and its shadow. */
function Sheet({
  dir,
  box,
  onEnd,
  children,
}: {
  dir: 'forward' | 'back' | 'fade';
  box: Box;
  onEnd(): void;
  children: ReactNode;
}) {
  return (
    <div
      className={styles.sheet}
      style={{ inset: 0, transformOrigin: `${box.left}px 50%` }}
      data-dir={dir}
      onAnimationEnd={(e) => {
        if (e.target === e.currentTarget) onEnd();
      }}
      aria-hidden="true"
    >
      <div className={styles.face} ref={inertRef}>
        {children}
        {dir !== 'fade' && <div className={styles.sheetShade} style={boxStyle(box)} />}
      </div>
      {dir !== 'fade' && <div className={styles.backFace} style={boxStyle(box)} />}
    </div>
  );
}

/** The soft shadow sweeping across the page under a turning one. */
function UnderShade({ box, dir }: { box: Box; dir: 'forward' | 'back' }) {
  return (
    <div
      style={{ ...boxStyle(box), position: 'absolute', overflow: 'hidden', borderRadius: 30 }}
      aria-hidden="true"
    >
      <div className={styles.underShade} data-dir={dir === 'back' ? 'back' : undefined} />
    </div>
  );
}

/** The phone's bottom bar (4.4): ‹, `7 / 34 · GAMEPLAY` and ›. */
function PhoneBar({
  box,
  index,
  onPrev,
  onNext,
}: {
  box: Box;
  index: number;
  onPrev(): void;
  onNext(): void;
}) {
  const p = BOOK_PAGES[index]!;
  const name = p.section ? BOOK_SECTION_BY_ID.get(p.section)!.name : p.title;
  return (
    <div
      className={styles.phoneBar}
      style={{ left: box.left, width: box.width, top: box.top + box.height - 56, height: 56 }}
    >
      <button
        type="button"
        className={styles.arrow}
        aria-label="Back a page"
        onClick={onPrev}
        style={{ visibility: index > 0 ? 'visible' : 'hidden' }}
      >
        ‹
      </button>
      <span>
        {index + 1} / {BOOK_PAGES.length} · {name.toUpperCase()}
      </span>
      <button
        type="button"
        className={styles.arrow}
        aria-label="Next page"
        onClick={onNext}
        style={{ visibility: index < LAST ? 'visible' : 'hidden' }}
      >
        ›
      </button>
    </div>
  );
}

const boxStyle = (b: Box): CSSProperties => ({
  left: b.left,
  top: b.top,
  width: b.width,
  height: b.height,
});

/** The BACK chip: above the page's top left on a computer, in the bottom bar's middle on a phone. */
function chipSpot(panel: Box, phone: boolean): CSSProperties {
  if (phone) {
    return {
      left: panel.left + panel.width / 2,
      top: panel.top + panel.height - 47,
      transform: 'translateX(-50%)',
      height: 32,
      fontSize: 11,
    };
  }
  return { left: panel.left, top: panel.top - 50 };
}

/** The sunburst's middle: behind the cover on the contents, else behind the page's left third (4.1). */
function raysCenter(
  page: BookPage,
  phone: boolean,
  stage: { width: number; height: number },
): { x: number; y: number } {
  if (phone) {
    return page.id === 'contents'
      ? { x: stage.width * 0.11, y: stage.height / 2 }
      : { x: stage.width / 3, y: stage.height / 2 };
  }
  return page.id === 'contents' ? { x: 335, y: 470 } : { x: 210 + 1180 / 3, y: 520 };
}
