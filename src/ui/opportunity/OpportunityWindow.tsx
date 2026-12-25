/**
 * The one-button opportunities' window (47-opportunities-and-new-challenges.md,
 * section 7.1), in the menu's parchment style: the poster card on the left
 * (the one the reveal lifted in), the name, the tier and the opportunity's
 * text on the right, and one big button per hiker in their color, with their
 * token and name: "TAKE A NAP". A hiker who has used it shows USED.
 *
 * - **A press** happens at once: what the hiker got flies off the poster to
 *   their button as chips (+2 ENERGY, NAPPING 1 PHASE), with the
 *   opportunity's own little effect over the poster.
 * - **DONE** closes it (Secret Tunnel's hikers go through then). Anything
 *   unpressed keeps its use. Only DONE closes it, so a stray click loses
 *   nothing.
 * - **Hot Springs** (7.8) opens here too, from the reveal or from the
 *   encounter button: SOAK per hiker who still has their action this phase.
 * - **The music:** It's Showtime! (4.2).
 */
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { BALANCE } from '../../config/balance';
import { sfx } from '../../audio/engine';
import { MUSIC_LAYER, useMusic } from '../../audio/useMusic';
import { hikerColor } from '../../content/characters';
import type { Action, GameState } from '../../engine';
import { changesBetween, type Change } from '../../engine/changes';
import { tierLabel } from '../../minigames/types';
import { cardText } from '../challenge/cardText';
import { HikerPortrait } from '../hikers/HikerPortrait';
import { signed, hasIcon, chipText } from '../minigames/endChips';
import parch from '../parchment/parchment.module.css';
import { Poster } from '../reveal/Poster';
import { posterFor } from '../reveal/posterPath';
import {
  opportunityButtons,
  soaksLeft,
  viewCard,
  type OpportunityView,
} from './opportunityButtons';
import styles from './OpportunityWindow.module.css';

/** Each opportunity's little effect over the poster (47, sections 7.2–7.8). */
const FLOURISH: Readonly<Record<string, { glyph: string; look: string }>> = {
  'secret-tunnel': { glyph: '▼', look: 'tunnel' },
  airlift: { glyph: '⇡', look: 'ladder' },
  'nap-time': { glyph: 'Z z z', look: 'zzz' },
  'mysterious-berries': { glyph: '✸', look: 'splat' },
  'predators-den': { glyph: '▲', look: 'growl' },
  'mysterious-pill': { glyph: '✦', look: 'spin' },
  'hot-springs': { glyph: '∿ ∿ ∿', look: 'steam' },
};

/** "+2 ENERGY", "NAPPING 1 PHASE", "+1 WOOD". */
const chipLabel = (c: Change): string =>
  hasIcon(c) ? `${signed(c.count ?? 0)} ${c.text}` : chipText(c);

export function OpportunityWindow({
  state,
  view,
  onAct,
  onDone,
}: {
  state: GameState;
  view: OpportunityView;
  /** Dispatches an action; `then` hears the game before and after it, once it has happened. */
  onAct(action: Action, then: (before: GameState, after: GameState) => void): void;
  onDone(): void;
}) {
  useMusic({ place: 'opportunity' }, MUSIC_LAYER.window);
  const [flights, setFlights] = useState<{ id: number; hikerId: string; chips: string[] }[]>([]);
  const [flourish, setFlourish] = useState(0);
  const flightId = useRef(0);
  // Presses wait until the card has lifted in, so the click that opened it can't press one.
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    const t = window.setTimeout(() => setArmed(true), BALANCE.ui.cardReveal.liftSec * 1000 + 150);
    return () => window.clearTimeout(t);
  }, []);
  const card = viewCard(state, view);
  if (!card) return null;
  const open = view.kind === 'open' ? state.challenge : undefined;
  const tier = open?.shownTier ?? open?.tier ?? card.tier;
  const buttons = opportunityButtons(state, view);
  const soaks = soaksLeft(state, view);
  const look = FLOURISH[card.id];
  // The card's words, with Hot Springs' soaks as they are now.
  const rolls = open?.rolls ?? { x: {}, y: {}, includes: {}, luck: 0 };
  const shown = cardText(card, card.rewardText ?? [], {
    rolls: soaks !== undefined ? { ...rolls, x: { ...rolls.x, soaks } } : rolls,
    ...(open ? { scale: open.scale } : {}),
  }).replace(/\b1 soaks\b/, '1 soak');

  const press = (action: Action, hikerId: string) => {
    if (!armed) return;
    onAct(action, (before, after) => {
      sfx('ui.confirm');
      const chips = (changesBetween(before, after, [hikerId])[hikerId] ?? []).map(chipLabel);
      setFlourish((n) => n + 1);
      if (chips.length) {
        flightId.current += 1;
        const id = flightId.current;
        setFlights((f) => [...f, { id, hikerId, chips }]);
      }
    });
  };

  return (
    <div className={parch.dim} data-dim-on="">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Opportunity: ${card.name}`}
        className={`${parch.parch} ${parch.window} ${styles.window}`}
      >
        <span
          className={`${parch.pix} ${parch.kicker}`}
          style={{ '--k': '#2F6FA8' } as CSSProperties}
        >
          OPPORTUNITY · TIER {tierLabel(tier)}
        </span>
        <h2 className={parch.title}>{card.name}</h2>
        <div className={styles.body}>
          <div className={styles.posterSide}>
            {/* The card reveal lifts its card into this spot (47, section 3.1). */}
            <div className={styles.poster} data-reveal-target="">
              <Poster
                src={posterFor(card)}
                id={card.id}
                name={card.name}
                kind="opportunity"
                tier={tier}
              />
              {look && flourish > 0 && (
                <span key={flourish} className={styles.flourish} data-look={look.look} aria-hidden>
                  {look.glyph}
                </span>
              )}
            </div>
          </div>
          <div className={styles.side}>
            <p className={styles.words}>{shown}</p>
            {soaks !== undefined && (
              <span className={`${parch.pix} ${styles.soaks}`}>
                {soaks > 0
                  ? `${soaks} ${soaks === 1 ? 'SOAK' : 'SOAKS'} LEFT`
                  : 'THE SPRING IS GONE'}
              </span>
            )}
            <div className={styles.buttons}>
              {buttons.map((b) => (
                <div key={b.hiker.id} className={styles.slot}>
                  <button
                    type="button"
                    className={styles.hiker}
                    style={{ '--c': hikerColor(b.hiker) } as CSSProperties}
                    data-state={b.state}
                    disabled={!b.action}
                    title={b.why}
                    data-sound="none"
                    onClick={() => b.action && press(b.action, b.hiker.id)}
                  >
                    <HikerPortrait art="list" hikerId={b.hiker.id} className={styles.token} />
                    <span className={styles.who}>
                      <span className={parch.pix}>{b.hiker.name}</span>
                      <b>{b.label}</b>
                    </span>
                    {b.left !== undefined && (
                      <span className={`${parch.pix} ${styles.left}`}>{b.left} LEFT</span>
                    )}
                  </button>
                  {flights
                    .filter((f) => f.hikerId === b.hiker.id)
                    .map((f) => (
                      <span
                        key={f.id}
                        className={styles.flight}
                        onAnimationEnd={() => setFlights((all) => all.filter((x) => x.id !== f.id))}
                      >
                        {f.chips.map((c) => (
                          <span key={c} className={`${parch.pix} ${styles.chip}`}>
                            {c}
                          </span>
                        ))}
                      </span>
                    ))}
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className={styles.foot}>
          <button
            type="button"
            className={`${parch.btn} ${parch.go}`}
            style={{ '--c': '#2F6FA8' } as CSSProperties}
            onClick={onDone}
          >
            DONE
          </button>
        </div>
      </div>
    </div>
  );
}
