/**
 * The trade window (97-co-op-changes.md, sections 5.2 and 5.3; the look is
 * docs/mockups/dec25/97-trade-window.png and 97-trade-reply.png): two packs
 * side by side, what's picked from each in a tray at its foot, and the
 * request's buttons. The same window turned round is the other player's
 * answer: `MOM WOULD LIKE`, `AND GIVES`, with ACCEPT, DECLINE and CHANGE IT.
 *
 * Things go in with a click or a drag to the tray (a resource one at a time;
 * Shift takes the stack), and come out with the tray's ×. A stack's number
 * opens − and + and ALL.
 */
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { ASSETS } from '../../config/assets';
import { hikerColor } from '../../content/characters';
import { playerColor } from '../../content/playerColors';
import { ITEMS } from '../../content';
import { RESOURCES } from '../../content/resources';
import { artOf } from '../../content/items/artOf';
import {
  bagSlots,
  isEmptySide,
  type GameState,
  type Hiker,
  type ItemInstance,
  type ResourceId,
} from '../../engine';
import { playerAt } from '../../engine/coop';
import { deviceLine, useIsPhone } from '../app/device';
import { mergeHandlers } from '../app/mergeHandlers';
import { useFocusOnOpen } from '../app/useFocusOnOpen';
import { colorBar } from '../cosmetics/playerColorBar';
import { useDrag, useDrop, type DragPayload } from '../drag/drag';
import { HikerPortrait } from '../hikers/HikerPortrait';
import { Icon } from '../icons/Icon';
import { usePreview } from '../preview/preview';
import { resourceName } from '../scavenge/cardLook';
import { usePhoneStage, useWindowBox } from '../stage/StageContext';
import {
  byWalkie,
  draftWhy,
  isEmptyDraft,
  put,
  takeOut,
  tradersFor,
  withHiker,
  type DraftSide,
  type TradeDraft,
} from './draft';
import { columnWords, TRADE, whyLine, type ColumnWords } from './tradeWords';
import type { Trades, TradeView } from './useTrades';
import styles from './TradeWindow.module.css';

type Counting = { side: DraftSide; resource: ResourceId } | null;

export function TradeWindow({
  state,
  view,
  trades,
  passPlay,
}: {
  state: GameState;
  view: TradeView;
  trades: Pick<Trades, 'edit' | 'send' | 'accept' | 'decline' | 'change' | 'cancel' | 'close'>;
  /** Pass and play: the answer is given on the same screen, so the window says whose it is. */
  passPlay: boolean;
}) {
  const { reading, draft: d, changed } = view;
  const phone = usePhoneStage();
  /** Phone mode's words: tap, not click. */
  const touch = useIsPhone();
  const win = useWindowBox();
  const root = useFocusOnOpen<HTMLDivElement>();
  const [asked, setAsked] = useState(false);
  /** The resource whose number is open, and whose. */
  const [counting, setCounting] = useState<Counting>(null);
  const close = useRef(trades.close);
  useEffect(() => {
    close.current = trades.close;
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const c = state.coop!;
  const them = playerAt(c, d.them);
  const my = state.hikers.find((h) => h.id === d.myHiker);
  const their = state.hikers.find((h) => h.id === d.theirHiker);
  if (!my || !their) return null;
  const editing = reading === 'new' || reading === 'change';
  const who = { player: them.name, theirHiker: their.name, myHiker: my.name };
  // The answer has the sender's hiker on the right, as the sender does.
  const mineFirst = reading === 'reply' || reading === 'change';
  const why = editing ? draftWhy(state, d) : null;
  const line = why && (!isEmptyDraft(d) || asked) ? whyLine(why) : null;

  const column = (mine: boolean) => (
    <Column
      key={mine ? 'mine' : 'theirs'}
      state={state}
      hiker={mine ? my : their}
      colorId={playerAt(c, mine ? d.me : d.them).colorId}
      words={columnWords(reading, mine, who)}
      draft={d}
      side={mine ? 'give' : 'get'}
      choices={
        editing ? tradersFor(state, mine ? d.theirHiker : d.myHiker, mine ? d.me : d.them) : []
      }
      onEdit={editing ? trades.edit : null}
      counting={counting?.side === (mine ? 'give' : 'get') ? counting.resource : null}
      onCounting={setCounting}
    />
  );
  const [left, right] = mineFirst ? [my, their] : [their, my];
  const small =
    reading === 'reply'
      ? changed
        ? TRADE.changedIt(them.name)
        : TRADE.sentA(them.name)
      : reading === 'sent'
        ? TRADE.waiting(them.name)
        : TRADE.how(byWalkie(state, my.id, their.id));

  return (
    <div
      ref={root}
      tabIndex={-1}
      className={styles.backdrop}
      data-phone={phone || undefined}
      data-drop-wall=""
      style={
        phone
          ? {
              left: win.left,
              top: win.top,
              width: win.right - win.left,
              height: win.bottom - win.top,
            }
          : undefined
      }
      onClick={(e) => {
        if (e.target === e.currentTarget && !editing) trades.close();
      }}
    >
      <section
        className={styles.window}
        role="dialog"
        aria-modal="true"
        aria-labelledby="trade-title"
      >
        {passPlay && reading === 'reply' && (
          <p className={styles.answer} style={{ '--c': hikerColor(my) } as CSSProperties}>
            {TRADE.yourAnswer(playerAt(c, d.me).name)}
          </p>
        )}
        <header className={styles.head}>
          <p className={styles.small} data-gold={changed || undefined}>
            {small}
          </p>
          <h2 id="trade-title" className={styles.title}>
            {reading === 'reply' ? TRADE.from(them.name) : TRADE.with(them.name)}
          </h2>
          <p className={styles.pair}>
            <Face hiker={right} />
            {right.name.toUpperCase()}
            <Icon name="swap" size={18} strokeWidth={2.4} />
            <Face hiker={left} />
            {left.name.toUpperCase()}
          </p>
        </header>
        <div className={styles.columns}>
          {mineFirst ? [column(true), column(false)] : [column(false), column(true)]}
        </div>
        <footer className={styles.foot}>
          <p
            className={styles.hint}
            data-why={line ? '' : undefined}
            role={line ? 'status' : undefined}
          >
            {line ??
              (reading === 'reply'
                ? TRADE.replyHint(them.name)
                : editing
                  ? deviceLine(TRADE.hint(them.name), touch)
                  : '')}
          </p>
          <div className={styles.buttons}>
            {reading === 'reply' ? (
              <>
                <Press tone="no" sound="ui.cancel" onClick={trades.decline}>
                  {TRADE.decline}
                </Press>
                <Press onClick={trades.change}>{TRADE.change}</Press>
                <Press tone="go" sound="ui.confirm" onClick={trades.accept}>
                  {TRADE.accept}
                </Press>
              </>
            ) : (
              <>
                <Press sound="ui.cancel" onClick={trades.cancel}>
                  {TRADE.cancel}
                </Press>
                {editing && (
                  <Press
                    tone="go"
                    sound={why ? 'ui.error' : 'ui.confirm'}
                    off={!!why}
                    title={why ? whyLine(why) : undefined}
                    onClick={() => (why ? setAsked(true) : trades.send())}
                  >
                    {reading === 'change' ? TRADE.sendBack : TRADE.send}
                  </Press>
                )}
              </>
            )}
          </div>
        </footer>
        {!(passPlay && reading === 'reply') && !editing && (
          <button
            type="button"
            className={styles.close}
            aria-label="Close"
            data-sound="ui.cancel"
            onClick={trades.close}
          >
            ✕
          </button>
        )}
      </section>
    </div>
  );
}

const Face = ({ hiker }: { hiker: Hiker }) => (
  <HikerPortrait
    art="list"
    hikerId={hiker.id}
    className={styles.face}
    style={{ '--c': hikerColor(hiker) } as CSSProperties}
  />
);

function Press({
  tone,
  off,
  sound,
  title,
  onClick,
  children,
}: {
  tone?: 'go' | 'no';
  off?: boolean;
  sound?: string;
  title?: string | undefined;
  onClick(): void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      className={styles.press}
      data-tone={tone}
      aria-disabled={off || undefined}
      data-sound={sound}
      title={title}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

/** One hiker's pack, and what's picked from it. */
function Column({
  state,
  hiker,
  colorId,
  words,
  draft,
  side,
  choices,
  onEdit,
  counting,
  onCounting,
}: {
  state: GameState;
  hiker: Hiker;
  colorId: Parameters<typeof colorBar>[0];
  words: ColumnWords;
  draft: TradeDraft;
  side: DraftSide;
  /** Who else of that player's could trade instead. */
  choices: readonly Hiker[];
  /** Null: it's only to read. */
  onEdit: ((d: TradeDraft) => void) | null;
  /** The resource whose number is open here: one at a time in the window. */
  counting: ResourceId | null;
  onCounting(c: Counting): void;
}) {
  const touch = useIsPhone();
  const setCounting = (r: ResourceId | null) =>
    onCounting(r === null ? null : { side, resource: r });
  const picked = draft[side];
  const [picking, setPicking] = useState(false);
  const bar = colorBar(colorId);
  const held = RESOURCES.filter((r) => (hiker.inventory.resources[r.id] ?? 0) > 0);
  const slots = Math.max(bagSlots(state, hiker).total, hiker.inventory.bag.length);
  const have = (r: ResourceId) => hiker.inventory.resources[r] ?? 0;
  const setCount = (r: ResourceId, n: number) => {
    onEdit?.(put(draft, side, { resource: r, n: Math.max(0, Math.min(have(r), n)) }));
  };
  const toggle = (uid: string) =>
    onEdit?.(
      picked.items.includes(uid) ? takeOut(draft, side, uid) : put(draft, side, { item: uid }),
    );
  const mine = (p: DragPayload) =>
    !!onEdit && (p.kind === 'item' || p.kind === 'resource') && p.hikerId === hiker.id;
  const tray = useDrop(`trade-${side}`, {
    accepts: mine,
    onDrop: (p) => {
      if (p.kind === 'item') onEdit?.(put(draft, side, { item: p.itemUid }));
      else if (p.kind === 'resource') {
        setCount(p.resource, p.all ? have(p.resource) : (picked.resources[p.resource] ?? 0) + 1);
        setCounting(have(p.resource) > 1 ? p.resource : null);
      }
    },
  });
  const chosen = held.filter((r) => picked.resources[r.id]);
  const open = counting && picked.resources[counting] ? counting : null;

  return (
    <section className={styles.column} aria-label={words.title}>
      <div
        {...bar}
        className={`${styles.bar} ${bar.className}`}
        style={{ ...bar.style, '--player': playerColor(colorId).shade } as CSSProperties}
      >
        <Face hiker={hiker} />
        <h3>{words.title}</h3>
        {choices.length > 1 ? (
          <span className={styles.picker}>
            <button
              type="button"
              className={styles.who}
              aria-expanded={picking}
              onClick={() => setPicking(!picking)}
            >
              {hiker.name.toUpperCase()} ▾
            </button>
            {picking && (
              <span className={styles.list}>
                {choices.map((h) => (
                  <button
                    key={h.id}
                    type="button"
                    aria-pressed={h.id === hiker.id}
                    onClick={() => {
                      setPicking(false);
                      setCounting(null);
                      onEdit?.(withHiker(draft, side, h.id));
                    }}
                  >
                    <Face hiker={h} />
                    {h.name.toUpperCase()}
                  </button>
                ))}
              </span>
            )}
          </span>
        ) : (
          <span className={styles.who} data-one="">
            {hiker.name.toUpperCase()}
          </span>
        )}
      </div>
      <div className={styles.pack}>
        <p className={styles.label}>{TRADE.bag(hiker.name)}</p>
        <div className={styles.cells}>
          {Array.from({ length: slots }, (_, i) => {
            const item = hiker.inventory.bag[i];
            if (!item) return <span key={`empty-${i}`} className={styles.empty} />;
            return (
              <Thing
                key={item.uid}
                payload={{ kind: 'item', hikerId: hiker.id, itemUid: item.uid }}
                item={item}
                tag={picked.items.includes(item.uid) ? words.tag(1) : null}
                onPick={onEdit ? () => toggle(item.uid) : null}
              />
            );
          })}
        </div>
        <p className={styles.label}>{TRADE.resources}</p>
        <div className={styles.cells}>
          {held.map((r) => {
            const n = picked.resources[r.id] ?? 0;
            return (
              <Thing
                key={r.id}
                payload={{
                  kind: 'resource',
                  hikerId: hiker.id,
                  resource: r.id,
                  stack: have(r.id),
                }}
                resource={r.id}
                count={have(r.id)}
                tag={n ? words.tag(n) : null}
                // One more each click, until they're all in.
                onPick={
                  onEdit
                    ? () => {
                        setCount(r.id, n + 1);
                        setCounting(have(r.id) > 1 ? r.id : null);
                      }
                    : null
                }
                onCount={
                  onEdit && have(r.id) > 1
                    ? () => {
                        if (!n) setCount(r.id, 1);
                        setCounting(open === r.id ? null : r.id);
                      }
                    : null
                }
              />
            );
          })}
        </div>
      </div>
      <div className={styles.trayBox}>
        {open && onEdit && (
          <div className={styles.count} role="group" aria-label={`How many ${resourceName(open)}`}>
            <img src={ASSETS.resources[open]} alt="" draggable={false} />
            <button
              type="button"
              aria-label="One fewer"
              onClick={() => setCount(open, (picked.resources[open] ?? 0) - 1)}
            >
              <Icon name="minus" size={18} strokeWidth={2.6} />
            </button>
            <b aria-live="polite">
              {picked.resources[open]}/{have(open)}
            </b>
            <button
              type="button"
              aria-label="One more"
              disabled={(picked.resources[open] ?? 0) >= have(open)}
              onClick={() => setCount(open, (picked.resources[open] ?? 0) + 1)}
            >
              <Icon name="plus" size={18} strokeWidth={2.6} />
            </button>
            <button type="button" data-all="" onClick={() => setCount(open, have(open))}>
              {TRADE.all}
            </button>
          </div>
        )}
        <div className={styles.tray} {...tray.props()}>
          {isEmptySide(picked) ? (
            <p className={styles.none}>{onEdit ? deviceLine(TRADE.empty, touch) : TRADE.nothing}</p>
          ) : (
            <>
              <p className={styles.trayLabel}>{words.tray}</p>
              <div className={styles.chosen}>
                {hiker.inventory.bag
                  .filter((i) => picked.items.includes(i.uid))
                  .map((i) => (
                    <Chosen
                      key={i.uid}
                      name={ITEMS[i.itemId]?.name ?? 'item'}
                      src={itemArt(i)}
                      onOut={onEdit ? () => onEdit(takeOut(draft, side, i.uid)) : null}
                    />
                  ))}
                {chosen.map((r) => (
                  <Chosen
                    key={r.id}
                    name={r.name}
                    src={ASSETS.resources[r.id]}
                    count={picked.resources[r.id] ?? 0}
                    onCount={
                      onEdit && have(r.id) > 1
                        ? () => setCounting(open === r.id ? null : r.id)
                        : null
                    }
                    onOut={onEdit ? () => setCount(r.id, 0) : null}
                  />
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

const itemArt = (item: ItemInstance): string => {
  const def = ITEMS[item.itemId];
  return ASSETS.itemArt((def && artOf(def, item)) ?? '');
};

/** A bag item or a stack in a pack: a click puts it in, and a drag to the tray. */
function Thing({
  payload,
  item,
  resource,
  count = 0,
  tag,
  onPick,
  onCount,
}: {
  payload: DragPayload;
  item?: ItemInstance;
  resource?: ResourceId;
  /** How many of it they have. */
  count?: number;
  /** `TAKE 2`: it's in the trade. */
  tag: string | null;
  onPick: (() => void) | null;
  onCount?: (() => void) | null;
}) {
  const phone = useIsPhone();
  const name = item ? (ITEMS[item.itemId]?.name ?? 'Item') : resourceName(resource!);
  const src = item ? itemArt(item) : ASSETS.resources[resource!];
  const preview = usePreview(item ? { kind: 'item', itemId: item.itemId, item } : null);
  const drag = useDrag(
    onPick ? payload : null,
    <img src={src} alt="" width={64} height={64} draggable={false} />,
  );
  return (
    <span className={styles.thing} data-picked={tag ? '' : undefined}>
      <button
        type="button"
        className={styles.cell}
        aria-label={`${name}${count > 1 ? ` ×${count}` : ''}${tag ? `, ${tag.toLowerCase()}` : ''}`}
        aria-pressed={!!tag}
        data-still={onPick ? undefined : ''}
        {...(item || phone ? {} : { title: name })}
        {...mergeHandlers(onPick ? { onClick: onPick } : {}, preview, drag)}
      >
        <img src={src} alt="" draggable={false} />
      </button>
      {count > 0 &&
        (onCount ? (
          <button
            type="button"
            className={styles.number}
            aria-label={`How many ${name}`}
            onClick={onCount}
          >
            {count}
          </button>
        ) : (
          <span className={styles.number}>{count}</span>
        ))}
      {tag && <b className={styles.tag}>{tag}</b>}
    </span>
  );
}

/** Something in the tray, with its × and its number. */
function Chosen({
  name,
  src,
  count = 0,
  onCount,
  onOut,
}: {
  name: string;
  src: string | undefined;
  count?: number;
  onCount?: (() => void) | null;
  onOut: (() => void) | null;
}) {
  return (
    <span className={styles.chose} title={name}>
      <img src={src} alt={name} draggable={false} />
      {count > 0 &&
        (onCount ? (
          <button
            type="button"
            className={styles.number}
            aria-label={`How many ${name}`}
            onClick={onCount}
          >
            {count}
          </button>
        ) : (
          <span className={styles.number}>{count}</span>
        ))}
      {onOut && (
        <button
          type="button"
          className={styles.out}
          aria-label={`Take out ${name}`}
          onClick={onOut}
        >
          ✕
        </button>
      )}
    </span>
  );
}
