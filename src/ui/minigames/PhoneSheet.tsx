/**
 * The challenge pop-up on a phone (60-phone-controls.md, section 7; mock-up
 * docs/mockups/dec10/phone-pop.png): a full sheet inside the safe areas, in
 * the same paper and red, at the phone's own size (a portal over the
 * stage). The banner (CHALLENGE · TIER II, the game's name, ✕), the GPS
 * with the bot's demo on the left (60% of the height, 4:3) with the chips
 * and the demo's controls under it, and on the right the tabs HOW TO PLAY,
 * CONTROLS and PREPARE over a panel that scrolls, with PREPARE · 2 and a
 * big green PLAY ▶ at the bottom. Controls show only Phone mode's rows,
 * with the switch (STICK / DRAG) on its row.
 *
 * ChallengePopup keeps the state (the slots, the open panel) and hands the
 * blocks over; this only lays them out.
 */
import {
  Children,
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type Ref,
} from 'react';
import { createPortal } from 'react-dom';
import { BALANCE } from '../../config/balance';
import type { GamePopup, Phrase, PhoneRow, TouchInput } from '../../minigames/popups';
import { phoneRowsFor, rowsFor } from '../../minigames/popups/types';
import { Tri, TriText } from '../icons/Tri';
import { moreBelow } from '../layout/moreBelow';
import { FADE_IN, fadeStyle } from '../loading/fade';
import type { MinigameSettings } from '../../minigames/types';
import type { RuleLine } from '../../minigames/popups/types';
import { GAME, SCENE } from '../../minigames/screen';
import { resultLine } from '../../minigames/results';
import type { MinigameResult } from '../../minigames/types';
import { InputPic, type ReadyLook } from './ChallengePopup';
import type { DemoPractice } from './PartyGps';
import { clickToPractice, leftWords, NO_PRACTICES_LEFT } from './practiceWords';
import {
  controlsFor,
  createPhoneStore,
  PhoneControls,
  PhoneStoreContext,
  usePhoneChoice,
} from './phone';
import { DemoMarks } from './phone/DemoMarks';
import { unitPxOf } from './phone/pieces';
import { usePhoneScreen } from './phone/screen';
import { useStoreVersion } from './phone/store';
import styles from './ChallengePopup.module.css';

const P = BALANCE.phone.popup;

type Tab = 'how' | 'controls' | 'prepare';

const TABS: readonly { id: Tab; word: string }[] = [
  { id: 'how', word: 'HOW TO PLAY' },
  { id: 'controls', word: 'CONTROLS' },
  { id: 'prepare', word: 'PREPARE' },
];

/** A finger, for the rows' gestures, swipes and drags. */
const FINGER =
  'M9 11V4.5a1.5 1.5 0 0 1 3 0V10m0-1.5a1.5 1.5 0 0 1 3 0V11m0-1a1.5 1.5 0 0 1 3 0v4c0 4-2.5 7-6 7s-4.8-1.6-6.4-4.4L4.3 13.4a1.6 1.6 0 0 1 2.7-1.7L9 14';

/** One input in a phone Controls row: a stick, a button or a finger icon before its words. */
export function TouchInputPic({ input }: { input: TouchInput }): ReactNode {
  if (input === 'or') return <span className={styles.or}>or</span>;
  if ('button' in input)
    return (
      <span className={styles.touchButton}>
        <TriText text={input.button} />
      </span>
    );
  const stick = 'stick' in input;
  const words = stick
    ? `${input.stick === 'LEFT' ? 'Left' : 'Right'} stick`
    : 'swipe' in input
      ? `Swipe ${input.swipe}`
      : 'gesture' in input
        ? input.gesture
        : input.finger;
  return (
    <span className={styles.input}>
      <svg
        className={styles.ico}
        viewBox="0 0 24 24"
        fill="none"
        stroke="#2A2420"
        strokeWidth={2}
        strokeLinecap="round"
        aria-hidden="true"
      >
        {stick ? (
          <>
            <circle cx="12" cy="12" r="9" />
            <circle cx="12" cy="12" r="4" fill="#2A2420" />
          </>
        ) : (
          <path d={FINGER} />
        )}
      </svg>
      <TriText text={words} />
    </span>
  );
}

/**
 * Prepare on a phone (63-phone-patch.md, section 6): one card per row across
 * the panel, the name, cost and what it does on the left (a line each), the
 * slots on the right. The list scrolls up and down, and fades out at the
 * bottom while there's more below.
 */
export function PhoneCards({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState(false);
  const check = useCallback(() => {
    const el = ref.current;
    if (el) setMore(moreBelow(el.scrollTop, el.clientHeight, el.scrollHeight));
  }, []);
  const count = Children.count(children);
  useEffect(() => {
    check();
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    // The sheet changes size (a turn, the browser's bars), and the cards change height.
    const observer = new ResizeObserver(check);
    observer.observe(el);
    for (const card of Array.from(el.children)) observer.observe(card);
    return () => observer.disconnect();
  }, [check, count]);
  return (
    <div
      ref={ref}
      className={styles.phoneCards}
      data-more={more || undefined}
      style={{ '--fade': `${BALANCE.phone.screens.prepareFadePx}px` } as CSSProperties}
      onScroll={check}
    >
      {children}
    </div>
  );
}

const phrases = (ps: readonly Phrase[]) =>
  ps.map((p, i) =>
    p.red ? (
      <b key={i}>
        <TriText text={p.text} />
      </b>
    ) : (
      <span key={i}>
        <TriText text={p.text} />
      </span>
    ),
  );

export function PhoneSheet({
  sheetRef,
  gameId,
  corner,
  name,
  how,
  rules,
  blocks,
  chips,
  popup,
  settings,
  cards,
  filled,
  demo,
  result,
  testMode,
  skip,
  dimmed,
  onStart,
  onContinue,
  onBack,
  backLabel,
  onPlayAgain,
  ready,
  practice,
  panels,
}: {
  sheetRef: Ref<HTMLElement>;
  gameId: string;
  /** CHALLENGE · TIER II. */
  corner: string;
  name: string;
  how: readonly Phrase[];
  rules: readonly RuleLine[];
  /** IF YOU FAIL, THE CHALLENGE and the hikers, under How to play. */
  blocks: ReactNode;
  chips: readonly string[];
  popup: GamePopup | undefined;
  /** This run's settings: rows only some versions have (a dark Find the Object). */
  settings?: MinigameSettings | undefined;
  /** The cost cards (empty: no PREPARE). */
  cards: ReactNode[];
  /** How many slots are filled: PREPARE · 2. */
  filled: number;
  /** The bot's demo, laid out at 1280 × 960. */
  demo: ReactNode;
  result: MinigameResult | undefined;
  testMode: boolean;
  skip: boolean;
  dimmed: boolean;
  onStart(): void;
  onContinue?: (() => void) | undefined;
  onBack?: (() => void) | undefined;
  backLabel: string;
  onPlayAgain?: (() => void) | undefined;
  /** An online hike: READY, or who it waits for (88, section 1). */
  ready?: ReadyLook | undefined;
  /** The demo starts a practice when it's tapped (94-practice-postcards-and-version.md, section 2). */
  practice?: DemoPractice | undefined;
  /** The open Prepare panel (the thing, what it does, who gets it). */
  panels: ReactNode;
}) {
  const [tab, setTab] = useState<Tab>('how');
  const [choice, setChoice] = usePhoneChoice(gameId);
  const [demoStore] = useState(() => createPhoneStore(true));
  useStoreVersion(demoStore);
  const screen = usePhoneScreen();
  const { safe } = screen;
  const sheetH = screen.height - safe.top - safe.bottom;
  const gpsH = Math.round(sheetH * P.demoShare);
  const gpsW = Math.round((gpsH * GAME.width) / GAME.height);
  const hasCards = cards.length > 0 && !result;
  // After a game, How to play shows how each hiker did.
  const shown: Tab = tab === 'prepare' && !hasCards ? 'how' : tab;
  const scheme = demoStore.scheme();
  // The demo lays a game out as the phone layer would (Snagged Pack's board, 64, section 11).
  demoStore.setUnitPx(unitPxOf(screen));

  // Phone rows when the game has them (else the computer's, until it does: section 8).
  const phoneRows: readonly PhoneRow[] | null = popup?.phoneControls
    ? phoneRowsFor(popup.phoneControls, choice, settings)
    : null;
  const sw = popup?.phoneSwitch;

  // It fades in as it opens, over the card that lifts into it (63-phone-patch.md, section 8).
  return createPortal(
    <div className={`${styles.phoneBack} ${FADE_IN}`} style={fadeStyle()}>
      <section
        ref={sheetRef}
        className={styles.phoneSheet}
        data-dimmed={dimmed || undefined}
        aria-hidden={dimmed || undefined}
        aria-label={name}
        style={
          {
            left: safe.left,
            right: safe.right,
            top: safe.top,
            bottom: safe.bottom,
            '--text': `${P.textPx}px`,
            '--label': `${P.labelPx}px`,
            '--tap': `${P.buttonPx}px`,
          } as CSSProperties
        }
      >
        <header className={styles.phoneBanner}>
          <span>{corner}</span>
          <h2>{name}</h2>
          {onBack && !result && (
            <button
              type="button"
              className={styles.phoneClose}
              aria-label={backLabel}
              onClick={onBack}
            >
              ✕
            </button>
          )}
        </header>
        <div className={styles.phoneBody}>
          {/* The GPS with the bot's demo, the chips, and the controls the bot uses. */}
          <div className={styles.phoneGps}>
            <div className={styles.phoneScreen} style={{ width: gpsW, height: gpsH }}>
              <div
                style={{
                  width: GAME.width,
                  height: GAME.height,
                  transform: `scale(${gpsW / GAME.width})`,
                  transformOrigin: '0 0',
                }}
              >
                <PhoneStoreContext.Provider value={demoStore}>{demo}</PhoneStoreContext.Provider>
              </div>
              {/* The bot's taps, swipes and finger in the new picks (64-touch-reworks.md, section 13). */}
              <DemoMarks store={demoStore} unit={gpsW / SCENE.width} />
              {practice && (
                <button
                  type="button"
                  className={styles.phonePractice}
                  aria-label={
                    practice.left === null
                      ? practice.label
                      : `${practice.label}: ${practice.left === 0 ? 'none left' : `${practice.left} left`}`
                  }
                  disabled={practice.left === 0}
                  data-sound="none"
                  data-practice=""
                  onClick={practice.onStart}
                />
              )}
            </div>
            <div className={styles.phoneUnder}>
              <PhoneStoreContext.Provider value={demoStore}>
                <span className={styles.phoneMini}>
                  <PhoneControls
                    controls={controlsFor(scheme?.left, choice)}
                    scale={P.demoControls}
                  />
                </span>
                <span className={styles.phoneMid}>
                  {practice && (
                    <b
                      className={styles.phonePracticeLine}
                      data-off={practice.left === 0 || undefined}
                    >
                      {practice.left === 0 ? NO_PRACTICES_LEFT : clickToPractice(true)}
                      {!!practice.left && <small>{leftWords(practice.left)}</small>}
                    </b>
                  )}
                  <span className={styles.phoneChips}>
                    {[...chips.slice(0, 2), ...(demo ? ['BOT DEMO'] : [])].map((c, i) => (
                      <span key={`${c}${i}`}>{c}</span>
                    ))}
                  </span>
                </span>
                <span className={styles.phoneMini}>
                  <PhoneControls
                    controls={controlsFor(scheme?.right, choice)}
                    scale={P.demoControls}
                  />
                </span>
              </PhoneStoreContext.Provider>
            </div>
          </div>

          <div className={styles.phoneCol}>
            <div className={styles.phoneTabs} role="tablist">
              {TABS.filter((t) => t.id !== 'prepare' || hasCards).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={shown === t.id}
                  data-on={shown === t.id || undefined}
                  onClick={() => setTab(t.id)}
                >
                  {t.word}
                </button>
              ))}
            </div>
            <div className={styles.phonePanel} data-tab={shown}>
              {shown === 'how' && (
                <>
                  <p className={styles.howto}>{phrases(how)}</p>
                  {rules.length > 0 && (
                    <ul className={styles.also}>
                      {rules.map((r, i) => (
                        <li key={i}>
                          {phrases(r.text)}
                          {r.when && <span className={styles.when}>{r.when}</span>}
                        </li>
                      ))}
                    </ul>
                  )}
                  {blocks}
                </>
              )}
              {shown === 'controls' &&
                (phoneRows
                  ? phoneRows.map((r) => {
                      const switched = sw && sw.action === r.action;
                      const lit = switched ? sw.picks.find((p) => p.id === choice) : undefined;
                      return (
                        <div key={`${r.action}${r.when ?? ''}`} className={styles.phoneRow}>
                          <span className={styles.what}>{r.action}</span>
                          <span className={styles.phoneHow}>
                            {lit ? (
                              <TriText text={lit.line} />
                            ) : (
                              r.inputs.map((input, i) => <TouchInputPic key={i} input={input} />)
                            )}
                          </span>
                          {switched && (
                            <span
                              className={styles.phoneSwitch}
                              role="radiogroup"
                              aria-label={r.action}
                            >
                              {sw.picks.map((p) => (
                                <button
                                  key={p.id}
                                  type="button"
                                  role="radio"
                                  aria-checked={p.id === choice}
                                  data-on={p.id === choice || undefined}
                                  onClick={() => setChoice(p.id)}
                                >
                                  {p.word}
                                </button>
                              ))}
                            </span>
                          )}
                        </div>
                      );
                    })
                  : popup &&
                    rowsFor(popup.controls, settings).map((c) => (
                      <div key={c.action} className={styles.phoneRow}>
                        <span className={styles.what}>{c.action}</span>
                        <span className={styles.phoneHow}>
                          {c.inputs.map((input, i) => (
                            <InputPic key={i} input={input} />
                          ))}
                        </span>
                      </div>
                    )))}
              {shown === 'prepare' && <PhoneCards>{cards}</PhoneCards>}
            </div>
            <div className={styles.phonePlay} data-again={(result && testMode) || undefined}>
              {result ? (
                <>
                  <p className={styles.phoneResult} role="status">
                    {resultLine(result)}
                  </p>
                  {testMode ? (
                    <>
                      <button type="button" className={styles.phoneSecondary} onClick={onBack}>
                        {backLabel}
                      </button>
                      <button type="button" className={styles.phoneGo} onClick={onPlayAgain}>
                        PLAY AGAIN
                      </button>
                    </>
                  ) : (
                    <button type="button" className={styles.phoneGo} onClick={onContinue}>
                      CONTINUE
                    </button>
                  )}
                </>
              ) : (
                <>
                  {hasCards && (
                    <button
                      type="button"
                      className={styles.phoneSecondary}
                      data-on={shown === 'prepare' || undefined}
                      onClick={() => setTab('prepare')}
                    >
                      {filled > 0 ? `PREPARE · ${filled}` : 'PREPARE'}
                    </button>
                  )}
                  <button
                    type="button"
                    className={styles.phoneGo}
                    onClick={onStart}
                    data-sound={ready ? 'confirm' : skip ? undefined : 'none'}
                    {...(ready
                      ? { disabled: ready.off, 'aria-pressed': ready.pressed, 'data-small': '' }
                      : {})}
                  >
                    {ready ? (
                      ready.label
                    ) : skip ? (
                      'SKIP IT'
                    ) : (
                      <span>
                        PLAY <Tri dir="right" />
                      </span>
                    )}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
        {panels}
      </section>
    </div>,
    document.body,
  );
}
