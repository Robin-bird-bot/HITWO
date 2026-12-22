/**
 * Hiker Select (81-booklet-second-edition.md, section 7, `select`; 78, section
 * 6.1): four real list cards and two real party spots, with Hiker Select's
 * own rules (`selection.ts`, `liftButton.ts`). Drag a card into a spot, tap
 * it to lift it (ADD TO PARTY, TAKE OUT), double-click it to add it, or take
 * a hiker out with × or by dragging them off. The path tabs pick a starting
 * trait. The party is the demo's own; nothing starts.
 */
import { useCallback, useRef, useState } from 'react';
import { sfx } from '../../../audio/engine';
import { DEFAULT_PLAYER_COLORS } from '../../../content/playerColors';
import { ROSTER_BY_ID } from '../../../content/roster';
import { useLighter } from '../../app/device';
import { useDragState, useDrop } from '../../drag/drag';
import { LiftedCard, ListCard, Spot, type Lifted, type Rect } from '../../select/HikerSelect';
import select from '../../select/HikerSelect.module.css';
import { addFromLift, liftButtonFor } from '../../select/liftButton';
import { ColorTag } from '../../select/parts';
import {
  add,
  canPlace,
  EMPTY_PARTY,
  members,
  needsStart,
  place,
  remove,
  spotOf,
  toggleStart,
  type Fits,
  type Party,
  type Starts,
} from '../../select/selection';
import type { ListEntry } from '../../select/sorting';
import { ComputerBox } from '../../stage/ComputerBox';
import { boxIn } from './callouts';
import { Board, DemoButton, DemoButtons, DemoColumn, DemoLine, DemoWindow } from './DemoParts';
import { DEMO_PARTY } from './demoState';
import type { DemoProps } from './index';
import styles from './HikerDemos.module.css';

/** The board: two spots over a row of four list cards. */
const BOARD = { w: 1064, h: 806 };
/** The demo's spots: the first two of the party's four. */
const SHOWN = [0, 1] as const;
const isOpen = () => true;
const fits: Fits = (_, spot) => spot < SHOWN.length;

const ENTRIES: readonly ListEntry[] = DEMO_PARTY.map((id) => ({
  key: id,
  hiker: ROSTER_BY_ID.get(id)!,
}));
const nameOf = (id: string) => ROSTER_BY_ID.get(id)?.name ?? id;

/** What to do next, for the line under the board. */
function lineFor(party: Party, starts: Starts): string {
  const names = members(party);
  const next = names.find((id) => needsStart(id, starts));
  if (next) return `Tap a path on ${nameOf(next)}’s card to pick a starting trait.`;
  if (names.length === SHOWN.length)
    return `${names.map(nameOf).join(' and ')} are ready. A real party has up to four.`;
  if (names.length) return `${nameOf(names[0]!)} is ready. Add another.`;
  return 'A tapped card lifts, with ADD TO PARTY under it.';
}

export function SelectDemo({ phone }: DemoProps) {
  const [party, setParty] = useState<Party>(EMPTY_PARTY);
  const [starts, setStarts] = useState<Starts>({});
  const [swept, setSwept] = useState<{ id: string; to: 'spot' | 'list' } | null>(null);
  /** The card being lifted: its place on the board, and where it goes back down. */
  const [lifted, setLifted] = useState<Omit<Lifted, 'from'> | null>(null);
  const landing = useRef<string | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const lite = useLighter();
  const drag = useDragState();
  const picking = drag?.payload.kind === 'pick' ? drag.payload : null;

  const spots = useDrop('bookSpot', {
    accepts: (p, arg) => p.kind === 'pick' && canPlace(party, p.hikerId, Number(arg), isOpen, fits),
    onDrop: (p, arg) => {
      if (p.kind !== 'pick') return;
      if (p.spot === null) sfx('select.add');
      setParty((q) => place(q, p.hikerId, Number(arg), isOpen, fits));
      setSwept({ id: p.hikerId, to: 'spot' });
    },
  });
  const away = useDrop('bookAway', {
    accepts: (p) => p.kind === 'pick' && p.spot !== null,
    onDrop: (p) => {
      if (p.kind !== 'pick') return;
      sfx('select.remove');
      setParty((q) => remove(q, spotOf(q, p.hikerId)));
      setSwept({ id: p.hikerId, to: 'list' });
    },
  });
  const pickStart = useCallback(
    (id: string, tree: string) => setStarts((s) => toggleStart(s, id, tree)),
    [],
  );
  const addHiker = useCallback((id: string) => {
    sfx('select.add');
    setParty((q) => add(q, id, isOpen, fits));
    setSwept({ id, to: 'spot' });
  }, []);
  const lift = useCallback((card: Omit<Lifted, 'from'>) => setLifted((l) => l ?? card), []);

  const find = (sel: string) => root.current?.querySelector<HTMLElement>(sel) ?? null;
  const button = lifted ? liftButtonFor(party, lifted.hikerId, 'open', isOpen, fits) : null;
  /** ADD TO PARTY: into the first open spot, where the card lands. */
  const addLifted = (): HTMLElement | null => {
    if (!lifted) return null;
    const next = addFromLift(party, starts, lifted.hikerId, lifted.start, false, isOpen, fits);
    if (next.spot === null) return null;
    sfx('select.add');
    setParty(next.party);
    landing.current = lifted.hikerId;
    setLifted({ ...lifted, to: `spot-${next.spot}` });
    return find(`[data-spot="${next.spot}"]`);
  };
  /** TAKE OUT: the card goes back to its place in the row. */
  const takeOutLifted = (): HTMLElement | null => {
    if (!lifted || button?.kind !== 'out') return null;
    sfx('select.remove');
    setParty((q) => remove(q, button.spot));
    const to = `list-${lifted.hikerId}`;
    setLifted({ ...lifted, to });
    return find(`[data-lift-key="${to}"]`);
  };

  const upKey = lifted ? (lifted.to ?? lifted.key) : null;
  return (
    <DemoColumn phone={phone} side>
      <Board width={BOARD.w} height={BOARD.h} className={styles.selectBoard}>
        <div ref={root} className={styles.selectTable} {...away.props()}>
          <div className={styles.selectSpots}>
            {SHOWN.map((i) => {
              const id = party[i] ?? null;
              return (
                <Spot
                  key={i}
                  index={i}
                  colorId={DEFAULT_PLAYER_COLORS[i]!}
                  ownedColors={[]}
                  onPickColor={() => undefined}
                  hikerId={id}
                  dragging={!!picking}
                  leaving={!!id && picking?.hikerId === id && picking.spot !== null}
                  hovered={drag?.hover?.id === 'bookSpot' && drag.hover.arg === String(i)}
                  dropProps={spots.props(String(i))}
                  onRemove={() => {
                    sfx('select.remove');
                    setParty((q) => remove(q, i));
                  }}
                  start={id ? starts[id] : undefined}
                  sweep={!!id && swept?.to === 'spot' && swept.id === id}
                  onPickStart={(tree) => id && pickStart(id, tree)}
                  up={upKey === `spot-${i}`}
                  onLift={() =>
                    id &&
                    lift({
                      key: `spot-${i}`,
                      hikerId: id,
                      ...(starts[id] ? { outline: starts[id] } : {}),
                    })
                  }
                  tag={
                    <span className={select.spotTabBox}>
                      <ColorTag colorId={DEFAULT_PLAYER_COLORS[i]} className={select.spotTab}>
                        HIKER {i + 1}
                      </ColorTag>
                    </span>
                  }
                />
              );
            })}
          </div>
          <div className={styles.selectCards}>
            {ENTRIES.map((entry) => (
              <ListCard
                key={entry.key}
                eager
                phoneStage={false}
                lite={lite}
                entry={entry}
                liftKey={`list-${entry.key}`}
                copy="book"
                party={party}
                starts={starts}
                sweep={swept?.to === 'list' && swept.id === entry.key}
                dragged={picking?.hikerId === entry.key && picking.spot === null}
                up={upKey === `list-${entry.key}`}
                difficulty={undefined}
                lock="open"
                keyMode={false}
                unlocking={null}
                wipNote={undefined}
                onLocked={() => undefined}
                onAdd={addHiker}
                onLift={lift}
                onPickStart={pickStart}
              />
            ))}
          </div>
        </div>
      </Board>
      <DemoLine>{lineFor(party, starts)}</DemoLine>
      <DemoButtons>
        <DemoButton
          onClick={() => {
            setParty(EMPTY_PARTY);
            setStarts({});
            setSwept(null);
          }}
        >
          RESET
        </DemoButton>
      </DemoButtons>
      {lifted && (
        <DemoWindow clear>
          <ComputerBox z="1">
            <LiftOver
              lifted={lifted}
              find={find}
              pick={{
                start: starts[lifted.hikerId],
                onPick: (tree) => pickStart(lifted.hikerId, tree),
              }}
              button={button}
              onAdd={addLifted}
              onTakeOut={takeOutLifted}
              onDone={() => {
                const id = landing.current;
                landing.current = null;
                setLifted(null);
                if (id) setSwept({ id, to: 'spot' });
              }}
            />
          </ComputerBox>
        </DemoWindow>
      )}
    </DemoColumn>
  );
}

/**
 * Hiker Select's lifted card over the booklet: it rises from its place on the
 * board, wherever the page has it, so its places are measured in this layer.
 */
function LiftOver({
  lifted,
  find,
  onAdd,
  onTakeOut,
  ...rest
}: {
  lifted: Omit<Lifted, 'from'>;
  find(sel: string): HTMLElement | null;
  pick: Parameters<typeof LiftedCard>[0]['pick'];
  button: Parameters<typeof LiftedCard>[0]['button'];
  onAdd(): HTMLElement | null;
  onTakeOut(): HTMLElement | null;
  onDone(): void;
}) {
  const layer = useRef<HTMLDivElement | null>(null);
  const [from, setFrom] = useState<Rect | null>(null);
  const rectOf = (el: HTMLElement | null): Rect | null => {
    const b = layer.current && boxIn(layer.current, el);
    return b ? { x: b.left, y: b.top, w: b.width } : null;
  };
  const placeOf = (key: string) => rectOf(find(`[data-lift-key="${key}"]`));
  /** Where the card was as it lifts, measured as this layer appears. */
  const mount = (el: HTMLDivElement | null) => {
    layer.current = el;
    if (!el || from) return;
    const at = placeOf(lifted.key);
    if (at) setFrom(at);
    else rest.onDone();
  };
  return (
    <div ref={mount} className={styles.liftLayer}>
      {from && (
        <LiftedCard
          {...rest}
          lifted={{ ...lifted, from }}
          onAdd={() => rectOf(onAdd())}
          onTakeOut={() => rectOf(onTakeOut())}
          backTo={() => placeOf(lifted.to ?? lifted.key)}
        />
      )}
    </div>
  );
}
