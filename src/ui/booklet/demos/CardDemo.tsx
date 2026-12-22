/**
 * Meet the Hikers (81-booklet-second-edition.md, section 7, `card`; mock-up
 * docs/mockups/dec21e/booklet2-meet-hikers.png): Mom's real hiker card from
 * Hiker Select, as tall as its box. Two callout lines run across the page:
 * from FAMILIES to the card's family icon, and from MORALE TYPES to its
 * morale ribbon. On its own (a phone's full screen) they're labels by the
 * card instead.
 *
 * A tap lifts it; then a tap on its left or right side turns it, with the
 * same side lights and turning as Hiker Select's lifted card (`turnSideAt`,
 * `cardLift`). A tap beside it puts it back. The lines fade while it's up.
 * The chips switch hikers: Mom (a human), Finn (a dog), and a cat or plush
 * hiker if this pass has one open, else Pearl. The pass is only read.
 */
import { useContext, useState, type CSSProperties, type MouseEvent } from 'react';
import { createPortal } from 'react-dom';
import { sfx } from '../../../audio/engine';
import { BALANCE } from '../../../config/balance';
import { lockOf } from '../../../content/hikerLocks';
import { ROSTER, ROSTER_BY_ID } from '../../../content/roster';
import { usePasses } from '../../app/gameStore';
import { fromScreen, fromScreenBox } from '../../app/fromScreen';
import { debugEnabled } from '../../debug/debugEnabled';
import { CARD_H, CARD_W, HikerCard } from '../../hikers/HikerCard';
import { turnSideAt, type TurnSide } from '../../select/liftSides';
import select from '../../select/HikerSelect.module.css';
import { CalloutLines } from './CalloutLines';
import { boxIn, useMeasured, type Callout } from './callouts';
import { DemoColumn } from './DemoParts';
import type { DemoProps } from './index';
import { PageLayer } from './kit';
import demos from './Demos.module.css';
import styles from './HikerDemos.module.css';

const L = BALANCE.ui.cardLift;
/** The card in its box, and lifted: never smaller than Hiker Select's own (section 7). */
const AT_REST = { computer: 1.06, phone: 0.86 };
const LIFTED = { computer: 1.13, phone: 1.02 };

/** The words' headings and the card's parts the lines join, and the labels in their place. */
const CALLOUTS = [
  { id: 'family', heading: 'Families', part: '[data-family]', label: 'FAMILY' },
  { id: 'morale', heading: 'Morale types', part: '[data-morale]', label: 'MORALE TYPE' },
] as const;
/** How far past the words' column a line starts, in stage px. */
const PAST_WORDS = 8;

const isSame = (a: string | undefined, b: string) => a?.toLowerCase() === b.toLowerCase();

/** The lines, measured on the page: heading to card part. */
function pageLines(layer: HTMLElement): Callout[] {
  const page = layer.parentElement;
  const card = page?.querySelector('[data-book-card]');
  const edge = boxIn(layer, card);
  if (!page || !card || !edge) return [];
  const headings = [...page.querySelectorAll<HTMLElement>('[data-heading]')];
  return CALLOUTS.flatMap(({ id, heading, part }) => {
    const h = headings.find((el) => isSame(el.dataset.heading, heading));
    const from = boxIn(layer, h);
    const to = boxIn(layer, card.querySelector(part));
    if (!from || !to) return [];
    return [
      {
        id,
        from: { x: from.left + from.width + PAST_WORDS, y: from.midY },
        // The ring sits on the part's near edge, so its words still read (Claude's call).
        to: { x: to.left, y: to.midY },
        level: edge.left,
      },
    ];
  });
}

/** On its own: each label's line, from the label beside the card. */
function labelLines(layer: HTMLElement): Callout[] {
  const table = layer.parentElement;
  const card = table?.querySelector('[data-book-card]');
  const edge = boxIn(layer, card);
  if (!table || !card || !edge) return [];
  return CALLOUTS.flatMap(({ id, part }) => {
    const from = boxIn(layer, table.querySelector(`[data-label="${id}"]`));
    const to = boxIn(layer, card.querySelector(part));
    if (!from || !to) return [];
    return [
      {
        id,
        from: { x: from.left + from.width + PAST_WORDS, y: from.midY },
        to: { x: to.left, y: to.midY },
        level: edge.left,
      },
    ];
  });
}

export function CardDemo({ phone }: DemoProps) {
  const unlocked = usePasses().active?.record.unlocked ?? [];
  const dev = debugEnabled();
  // A cat or plush hiker this pass has open, else Pearl.
  const third =
    ROSTER.find(
      (h) => (h.family === 'cat' || h.family === 'plush') && lockOf(h.id, unlocked, dev) === 'open',
    )?.id ?? 'pearl';
  const chips = ['mom', 'finn', third];
  const [hikerId, setHikerId] = useState('mom');
  const [lifted, setLifted] = useState(false);
  const [turn, setTurn] = useState(0);
  const [side, setSide] = useState<TurnSide | null>(null);
  const page = useContext(PageLayer);
  const [own, setOwn] = useState<HTMLElement | null>(null);
  const layer = page ?? own;
  const lines = useMeasured(
    layer,
    page ? pageLines : labelLines,
    `${hikerId} ${lifted}`,
    L.liftMs + 40,
  );

  const sideOf = (e: { clientX: number; clientY: number; target: EventTarget }, card: Element) => {
    const r = fromScreenBox(card.getBoundingClientRect());
    const x = fromScreen(e.clientX, e.clientY).x;
    return turnSideAt(e.target as Element, (x - r.left) / r.width, L.side.share);
  };
  const press = (e?: MouseEvent<HTMLDivElement>) => {
    if (!lifted) {
      setLifted(true);
      return;
    }
    const at = e ? sideOf(e, e.currentTarget) : 'right';
    if (!at) return;
    sfx('select.flip');
    setTurn((t) => t + (at === 'left' ? -180 : 180));
  };
  const putBack = () => {
    setLifted(false);
    setTurn(0);
    setSide(null);
  };
  const drawn = <CalloutLines lines={lines ?? []} show={!lifted} />;

  return (
    <DemoColumn phone={phone} side>
      <div className={`${styles.cardTable} ${demos.sideMain}`} onClick={() => lifted && putBack()}>
        <div
          className={`${select.liftBox} ${styles.bigCard}`}
          data-side={(lifted && side) || undefined}
          data-lifted={lifted || undefined}
          data-book-card=""
          style={
            {
              width: CARD_W,
              height: CARD_H,
              '--at': (lifted ? LIFTED : AT_REST)[phone ? 'phone' : 'computer'],
              '--lift-ms': `${L.liftMs}ms`,
              '--light': L.side.light,
              '--arrow': `${L.side.arrowPx}px`,
              '--fade': `${L.side.fadeSec}s`,
            } as CSSProperties
          }
          onClick={(e) => e.stopPropagation()}
        >
          <HikerCard
            key={hikerId}
            hikerId={hikerId}
            art={lifted ? 'lift' : 'list'}
            turn={turn}
            onPress={press}
            className={select.liftCard}
            rootProps={{
              onPointerMove: (e) => lifted && setSide(sideOf(e, e.currentTarget)),
              onPointerLeave: () => setSide(null),
            }}
          />
          <span className={select.sideLight} data-at="left" aria-hidden="true" />
          <span className={select.sideLight} data-at="right" aria-hidden="true" />
        </div>
        {!page && (
          <>
            {CALLOUTS.map((c) => (
              <span
                key={c.id}
                className={styles.cardLabel}
                data-label={c.id}
                data-show={!lifted || undefined}
              >
                {c.label}
              </span>
            ))}
            <div ref={setOwn} className={styles.cardLayer}>
              {drawn}
            </div>
          </>
        )}
      </div>
      {page && createPortal(drawn, page)}
      <div className={demos.chips} role="group" aria-label="Hikers">
        {chips.map((id) => (
          <button
            key={id}
            type="button"
            className={demos.chip}
            data-on={hikerId === id || undefined}
            aria-pressed={hikerId === id}
            onClick={() => {
              setHikerId(id);
              putBack();
            }}
          >
            {(ROSTER_BY_ID.get(id)?.name ?? id).toUpperCase()}
          </button>
        ))}
      </div>
    </DemoColumn>
  );
}
