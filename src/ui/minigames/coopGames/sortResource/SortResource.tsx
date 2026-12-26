/**
 * Sort Resource (89-co-op-games.md, section 3; mock-ups 89-sort-t2.png,
 * 89-sort-t4.png, 89-sort-end.png, and from Dec 25 89-sort-rack.png and
 * 89-sort-effects.png), Wyatt's design. The table is the same on every
 * screen; the notes, the tools and the bins are this player's own.
 *
 * - **Drag** a thing into one of your bins, or anywhere on the table: it
 *   stays there for everyone.
 * - **Tap** a thing to point at it: a ring in your color, on every screen.
 * - **Tools** lie on a rack beside the table. Tap one and it's in your hand,
 *   then tap a thing: everyone sees what it shows, drawn on the thing.
 *
 * On a phone the notes and the table are side by side, and a thing is held
 * above the finger.
 */
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { BALANCE } from '../../../../config/balance';
import { sortBot } from '../../../../minigames/coopGames/sortResource/bot';
import {
  cooling,
  mistakesAllowed,
  newSort,
  passed,
  showing,
  SORT_RULES,
  sortedCount,
  sortSec,
  taken,
  type SortEnd,
  type SortState,
} from '../../../../minigames/coopGames/sortResource/logic';
import type { Line, Thing } from '../../../../minigames/coopGames/sortResource/table';
import {
  binName,
  binText,
  TOOL_WORDS,
  type Tool,
} from '../../../../minigames/coopGames/sortResource/words';
import type { CoopPlace } from '../../../../minigames/coopGames/frame';
import type { MinigameHiker } from '../../../../minigames/types';
import { usePieceTouch } from '../../phone/pieces';
import { usePhoneInput } from '../../phone/usePhoneInput';
import { tierOf, type PuzzleRunProps } from '../../puzzleProps';
import { toScene } from '../../sceneCoords';
import { mgSfx, useClockTicks, useFrameSounds } from '../../sound';
import { useMinigameColor, useMinigameColors } from '../../useMinigameColor';
import ui from '../../gpsUi.module.css';
import { CoopShell } from '../CoopShell';
import { useCoopGame } from '../useCoopGame';
import { tapWith, type Tapped } from './hand';
import { SORT_PHONE } from './phoneSort';
import { onTable, sortLayout, spotAt, thingAt, thingUnder } from './sortLayout';
import { ShownOver, ShownUnder, ThingPic, ToolPic } from './ToolShow';
import styles from './SortResource.module.css';
import { useFed } from '../../fed';

const SR = BALANCE.coopGames.sortResource;
/** How far a press moves before it's a drag (scene units), and how long a sorted thing takes to go. */
const DRAG_FROM = 3;
const GOING_SEC = 0.45;
const TOAST_SEC = 2.6;
/** Someone else has it: how long it shakes (s). */
const SHAKE_SEC = 0.4;
/** What a tool shows is over every other thing. */
const FOUND_Z = 40;
/** With more than this many unsorted, their notes don't fit: four steps each, or two. */
const MOST_LONG = 10;
const MOST_SHORT = 16;

const END: Readonly<Record<SortEnd, string>> = {
  sorted: 'ALL SORTED!',
  time: 'TIME’S UP',
  mistakes: 'TOO MANY MISTAKES',
};

const nameOf = (it: Pick<Thing, 'kind' | 'color' | 'mark'>): string =>
  [it.color, it.mark === 'plain' ? '' : it.mark, it.kind].filter(Boolean).join(' ');

/** A note, with the bin it names underlined. */
function Note({ line }: { line: Line }) {
  if (line.type !== 'bin') return line.text;
  const bin = binText(line.bin);
  const [before, after] = line.text.split(bin);
  return (
    <>
      {before}
      <b className={styles.binName}>{bin}</b>
      {after}
    </>
  );
}

interface Drag {
  thing: number;
  finger: number;
  x: number;
  y: number;
  from: { x: number; y: number };
  moved: boolean;
}

export function SortResource({ settings, hikers, seed, onDone, still = false }: PuzzleRunProps) {
  const tier = tierOf(settings);
  const coop = useCoopGame({
    hikers,
    settings,
    seed,
    still,
    onDone,
    make: (players, s) => newSort(tier, players, s, sortSec(tier, players, settings)),
    rules: SORT_RULES,
    bot: sortBot,
    passed,
  });
  const { game, places, me, live, act, hold } = coop;
  const { table, time } = game;
  const mine = places[me]!;
  const myColor = useMinigameColor(mine.hiker);
  const playing = live && !game.end;

  const touch = usePieceTouch();
  const phone = usePhoneInput(SORT_PHONE, { active: mine.hiker });
  const sceneRef = useRef<HTMLDivElement>(null);
  /** The tool in this player's hand: theirs alone. It's drawn at the mouse. */
  const [inHand, setHand] = useFed<Tool | null>('inHand', null);
  const handRef = useRef<HTMLDivElement | null>(null);
  const mouse = useRef({ x: 0, y: 0 });
  const [drag, setDrag] = useFed<Drag | null>('drag', null);
  /** Just let go: it's drawn here until every device has it. */
  const [landing, setLanding] = useFed<{ thing: number; x: number; y: number } | null>(
    'landing',
    null,
  );
  /** Someone else had it first. */
  const [shaken, setShaken] = useFed<{ thing: number; at: number } | null>('shaken', null);
  const sent = useRef(0);
  const [said, setSaid] = useFed<{ text: string; until: number } | null>('said', null);

  const myBins = table.bins.filter((b) => b.owner === me);
  const hand = table.hands[me]!;
  // The radio adds one: there's room for it from the start, so the table never moves.
  const [most] = useState(
    () => Math.max(...table.notes.map((n) => n.length)) + (SR.tiers[tier].radio ? 1 : 0),
  );
  const look = sortLayout({
    phone: touch.look,
    lines: most,
    bins: myBins.length,
    tools: table.tools.length > 0,
  });

  useClockTicks(game.left, playing);
  useFrameSounds(game, (a, b) => {
    if (still) return [];
    if (b.end && !a.end) return b.end.why === 'mistakes' ? ['mg.wrong'] : [];
    return [
      ...(sortedCount(b) > sortedCount(a) ? ['mg.point'] : []),
      ...(b.mistakes > a.mistakes ? ['mg.wrong'] : []),
      ...(b.shown !== a.shown ? ['mg.pop'] : []),
      ...(b.points.length > a.points.length ? ['mg.place'] : []),
      ...(b.radio && !a.radio ? ['mg.ready'] : []),
    ];
  });

  // ── Dragging, pointing and tools ──
  const at = (e: ReactPointerEvent) => toScene(sceneRef.current, e.clientX, e.clientY);
  /** Where a thing lies, or where whoever has it is holding it. */
  const placeOf = (it: Thing) => thingAt(look, game.carried[it.id] ?? game.spots[it.id]!);
  const onIt = table.things.flatMap((it) =>
    game.sorted[it.id]
      ? []
      : [{ id: it.id, ...game.spots[it.id]!, ...(game.carried[it.id] ?? {}) }],
  );
  const drawn = (d: Drag) => ({ x: d.x, y: d.y - (d.moved ? touch.lift : 0) });
  const over = (p: { x: number; y: number }) =>
    look.bins.findIndex(
      (b) => p.x >= b.x - 3 && p.x <= b.x + b.w + 3 && p.y >= b.y - 8 && p.y <= b.y + b.h + 4,
    );
  const follow = (p: { x: number; y: number }) => {
    mouse.current = p;
    if (!handRef.current) return;
    handRef.current.style.left = `${p.x}px`;
    handRef.current.style.top = `${p.y}px`;
  };
  const tap = (what: Tapped) => {
    const next = tapWith(inHand, what);
    if (next.held !== inHand) {
      if (next.held) mgSfx('ui.dragPick');
      else if (next.does !== 'use') mgSfx('ui.dragDrop');
      setHand(next.held);
    }
    return next.does;
  };
  /** Someone else has it: a shake, and it isn't this player's. */
  const refuse = (thing: number) => {
    setDrag(null);
    setShaken({ thing, at: time });
    mgSfx('ui.dragNo');
  };
  const down = (e: ReactPointerEvent) => {
    if (!playing || drag || e.button > 0 || (e.target as Element).closest('button')) return;
    const p = at(e);
    follow(p);
    if ((e.target as Element).closest('[data-rack]')) {
      tap({ on: 'rack' });
      return;
    }
    const it = thingUnder(look, p, onIt, touch.reach);
    if (!it) {
      if (inHand && !(e.target as Element).closest('[data-notes]')) tap({ on: 'table' });
      return;
    }
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setDrag({ thing: it.id, finger: e.pointerId, ...p, from: p, moved: false });
  };
  const carry = (d: Drag, now: number) => {
    if (now - sent.current < 1000 / SR.dragHz) return;
    sent.current = now;
    hold({ k: 'carry', thing: d.thing, ...spotAt(look, drawn(d)) });
  };
  const move = (e: ReactPointerEvent) => {
    const p = at(e);
    follow(p);
    if (!drag || e.pointerId !== drag.finger) return;
    const goes =
      drag.moved || (!inHand && Math.hypot(p.x - drag.from.x, p.y - drag.from.y) > DRAG_FROM);
    const next = { ...drag, ...p, moved: goes };
    if (goes && !drag.moved) {
      if (taken(game, drag.thing, me)) {
        refuse(drag.thing);
        return;
      }
      sent.current = -Infinity;
    }
    if (goes) carry(next, e.timeStamp);
    setDrag(next);
  };
  const up = (e: ReactPointerEvent) => {
    if (!drag || e.pointerId !== drag.finger) return;
    setDrag(null);
    if (!playing) return;
    const { thing } = drag;
    if (!drag.moved) {
      const tool = inHand;
      if (tap({ on: 'thing' }) === 'use' && tool) act({ k: 'use', tool, thing });
      else act({ k: 'point', thing });
      return;
    }
    const p = drawn({ ...drag, ...at(e) });
    const bin = myBins[over(p)];
    const stays = onTable(look, p);
    setLanding(bin || stays ? { thing, ...p } : null);
    // Sent at once: nothing that waited to be sent comes after it.
    if (bin) hold({ k: 'drop', thing, bin: bin.label }, true);
    else if (stays) hold({ k: 'move', thing, ...spotAt(look, p) }, true);
    else hold({ k: 'letGo', thing }, true);
    if (!bin) mgSfx(stays ? 'ui.dragDrop' : 'ui.dragNo');
  };
  const cancel = () => {
    if (drag?.moved) hold({ k: 'letGo', thing: drag.thing }, true);
    setDrag(null);
  };
  const pickUp = (tool: Tool) => {
    if (!playing) return;
    if (tap({ on: 'tool', tool, cooling: cooling(game, me, tool) > 0 }) !== 'cooling') return;
    const { name } = TOOL_WORDS[tool];
    setSaid({ text: `THE ${name.toUpperCase()} IS STILL COOLING DOWN`, until: time + TOAST_SEC });
  };
  // Something held as it's sorted, or as the game ends, is let go. So is one somebody else got first.
  const lost = !!drag?.moved && taken(game, drag.thing, me);
  const gone = drag && (game.sorted[drag.thing] || !playing || lost);
  const letGo = useRef(() => {});
  useEffect(() => {
    letGo.current = () => (lost ? refuse(drag.thing) : setDrag(null));
  });
  useEffect(() => {
    if (!gone) return;
    // real time: at once, just after this draw.
    const t = window.setTimeout(() => letGo.current(), 0);
    return () => window.clearTimeout(t);
  }, [gone]);
  // Esc puts the tool back, before anything else hears it.
  const holding = !!inHand && playing;
  useEffect(() => {
    if (!holding) return;
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopImmediatePropagation();
      mgSfx('ui.dragDrop');
      setHand(tapWith(null, { on: 'esc' }).held);
    };
    window.addEventListener('keydown', esc, true);
    return () => window.removeEventListener('keydown', esc, true);
  }, [holding, setHand]);

  const held = drag?.moved && !gone ? drag : null;
  const lit = held ? over(drawn(held)) : -1;
  /** This player's, as they let go, until the shared copy has it too. */
  const settling = (it: Thing) =>
    landing?.thing === it.id && game.carried[it.id]?.by === me ? landing : null;
  /** The last thing moved lies on top. */
  const rank = (it: Thing) =>
    game.spots[it.id]!.move && game.spots.filter((p) => p.move <= game.spots[it.id]!.move).length;
  const justNow = (when: number | undefined, sec: number) =>
    when !== undefined && time - when < sec;
  const { wrong, radio } = game;
  const toast = justNow(radio?.at, TOAST_SEC + 1)
    ? 'RADIO: ONE OF THE NOTES JUST CHANGED'
    : said && said.until > time
      ? said.text
      : justNow(wrong?.at, TOAST_SEC)
        ? `NOT IN ${binName(wrong!.bin)}: IT WENT BACK TO THE TABLE`
        : null;
  const allowed = mistakesAllowed(game);
  const colors = useMinigameColors(places.map((p) => p.hiker));
  const colorOf = (place: number) => colors[places[place]!.hiker.id]!;
  const failed = !!game.end && !passed(game);
  const box = (b: { x: number; y: number; w: number; h: number }): CSSProperties => ({
    left: b.x,
    top: b.y,
    width: b.w,
    height: b.h,
  });

  return (
    <CoopShell
      ref={sceneRef}
      still={still}
      name="SORT RESOURCE"
      tier={tier}
      hikers={hikers}
      hint={SORT_PHONE.hint!}
      meter={{
        label: `${sortedCount(game)} OF ${table.things.length} SORTED`,
        value: game.left / game.total,
        live: true,
      }}
      toast={toast}
      // In the notes' heading row: over nothing that's read, nor anything on the table.
      toastAt={{ x: look.notes.x + look.notes.w / 2, y: look.notes.y + 1 }}
      end={game.end && !failed ? END[game.end.why] : null}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={cancel}
    >
      {/* The notes: this player's alone. */}
      <section
        className={styles.notes}
        data-notes
        data-touch-look={touch.look || undefined}
        style={
          {
            ...box(look.notes),
            '--line': `${look.notes.line}px`,
            '--font': `${look.notes.font}px`,
          } as CSSProperties
        }
        aria-label={`${mine.hiker.name}’s field notes`}
      >
        <header className={styles.notesHead}>
          <span className={ui.text}>{mine.hiker.name}’S FIELD NOTES</span>
          {allowed ? (
            <span className={`${ui.text} ${styles.mistakes}`}>
              MISTAKES
              {Array.from({ length: allowed }, (_, i) => (
                <i key={i} data-on={i < game.mistakes || undefined} />
              ))}
            </span>
          ) : (
            <span className={ui.text}>MISTAKES COST {SR.mistakeSec} S</span>
          )}
        </header>
        <ul style={{ columnCount: look.notes.columns }}>
          {table.notes[me]!.map((id) => {
            const l = table.lines[id]!;
            return (
              <li
                key={id}
                data-crossed={l.crossed}
                data-radio={(l.type === 'is' && l.radio) || undefined}
              >
                <Note line={l} />
              </li>
            );
          })}
        </ul>
      </section>

      {/* The table: the same things in the same spots on every screen. */}
      <div className={styles.table} style={box(look.top)} />

      {look.rack && (
        <div
          className={styles.rack}
          data-rack
          data-touch-look={touch.look || undefined}
          style={
            {
              ...box(look.rack),
              '--shelf-w': `${look.rack.shelf.w}px`,
              '--shelf-h': `${look.rack.shelf.h}px`,
            } as CSSProperties
          }
        >
          <span className={styles.rackName}>YOUR TOOLS</span>
          {hand.map((tool) => {
            const wait = cooling(game, me, tool);
            const out = inHand === tool;
            return (
              <button
                key={tool}
                type="button"
                className={styles.holder}
                data-tool={tool}
                aria-pressed={out}
                data-cooling={wait > 0 || undefined}
                title={touch.look ? undefined : TOOL_WORDS[tool].help}
                onClick={() => pickUp(tool)}
              >
                <span className={styles.shelf}>
                  <i />
                  <i />
                  {!out && (
                    <ToolPic tool={tool} px={look.rack!.toolPx} className={styles.toolPic} />
                  )}
                  {wait > 0 && (
                    <span
                      className={styles.cool}
                      style={{ width: `${100 * (1 - wait / SR.toolCoolSec)}%` }}
                    />
                  )}
                </span>
                {TOOL_WORDS[tool].name}
              </button>
            );
          })}
          <p className={styles.rackHelp}>
            {inHand
              ? `Tap an item to use the ${TOOL_WORDS[inHand].name}. Tap the rack to put it back.`
              : 'Pick up a tool, then tap an item.'}
          </p>
        </div>
      )}

      <div
        className={styles.field}
        data-holding={holding || undefined}
        style={
          {
            '--size': `${look.thing}px`,
            '--u': `${look.thing / 46}px`,
            '--tilt': `${SR.rack.handTilt}deg`,
            '--swing': `${SR.draw.toolSec}s`,
            '--drop': `${SR.draw.dropSec}s`,
          } as CSSProperties
        }
      >
        {myBins.map((b, i) => {
          const inIt = table.things.filter(
            (it) => it.bin === b.label && justSorted(game, it.id) !== null,
          );
          return (
            <div
              key={b.label}
              className={styles.bin}
              data-bin={b.label}
              data-lit={lit === i || undefined}
              data-wrong={
                (justNow(wrong?.at, 0.5) && wrong!.by === me && wrong!.bin === b.label) || undefined
              }
              style={
                { ...box(look.bins[i]!), '--c': myColor, '--lid': `${look.lid}px` } as CSSProperties
              }
            >
              <span className={styles.lid}>{binName(b.label)}</span>
              <span className={styles.crate}>
                {inIt.map((it) => (
                  <ThingPic key={it.id} kind={it.kind} color={it.color} mark={it.mark} size={9} />
                ))}
              </span>
            </div>
          );
        })}
        {!failed &&
          table.things.map((it) => {
            const was = game.sorted[it.id];
            if (was && time - was.at > GOING_SEC) return null;
            const found = showing(game, it.id);
            const ring = game.points.find((p) => p.thing === it.id);
            const mineNow = held?.thing === it.id;
            const lands = settling(it);
            const carrier = mineNow || lands || was ? undefined : game.carried[it.id]?.by;
            const bin = was ? myBins.findIndex((b) => b.label === it.bin) : -1;
            const b = look.bins[bin];
            const p = mineNow
              ? drawn(held)
              : b
                ? { x: b.x + b.w / 2, y: b.y + b.h / 2 }
                : (lands ?? placeOf(it));
            const inTheAir = mineNow || !!lands || !!was || carrier !== undefined;
            const whose = was?.by ?? carrier ?? ring?.by;
            return (
              <div
                key={it.id}
                className={styles.thing}
                data-thing={it.id}
                data-held={mineNow || !!lands || undefined}
                data-carried={carrier !== undefined || undefined}
                data-refused={
                  (shaken?.thing === it.id && justNow(shaken.at, SHAKE_SEC)) || undefined
                }
                // Its labels stay on the table.
                data-edge={
                  p.x < look.table.x + (touch.look ? 34 : 24)
                    ? 'left'
                    : p.x > 286
                      ? 'right'
                      : undefined
                }
                data-high={p.y - look.thing / 2 - 9 < look.table.y || undefined}
                data-going={was ? (b ? 'bin' : 'away') : undefined}
                data-shows={found ? `${found.tool} ${found.yes ? 'yes' : 'no'}` : undefined}
                style={
                  {
                    left: p.x,
                    top: p.y,
                    zIndex: inTheAir ? undefined : found ? FOUND_Z : rank(it),
                    ...(whose === undefined ? {} : { '--c': colorOf(whose) }),
                  } as CSSProperties
                }
              >
                {(ring || carrier !== undefined) && <span className={styles.ring} />}
                {found && !was && (
                  <ShownUnder
                    key={`u${found.at}`}
                    tool={found.tool}
                    yes={found.yes}
                    size={look.thing}
                  />
                )}
                <span className={styles.pic} key={found ? found.at : 'pic'}>
                  <ThingPic
                    kind={it.kind}
                    color={
                      found?.tool === 'pipette' && found.yes && time - found.at >= SR.draw.dropSec
                        ? 'purple'
                        : it.color
                    }
                    mark={it.mark}
                    size={look.thing}
                  />
                </span>
                {found && !was && (
                  <ShownOver
                    key={`o${found.at}`}
                    tool={found.tool}
                    yes={found.yes}
                    size={look.thing}
                  />
                )}
                <span className={styles.name}>{nameOf(it)}</span>
              </div>
            );
          })}
      </div>
      {holding && look.rack && !touch.look && (
        <div
          // Where the mouse is, as it's picked up; after that it follows.
          ref={(el) => {
            handRef.current = el;
            if (el) follow(mouse.current);
          }}
          className={styles.hand}
          style={{ '--tilt': `${SR.rack.handTilt}deg` } as CSSProperties}
        >
          <ToolPic tool={inHand} px={look.rack.handPx} />
        </div>
      )}
      {failed && (
        <Answers game={game} places={places} colorOf={colorOf} phone={touch.look || phone.on} />
      )}
    </CoopShell>
  );
}

/** Sorted long enough ago to be lying in its bin. */
const justSorted = (s: SortState, thing: number): number | null => {
  const x = s.sorted[thing];
  return x && s.time - x.at > GOING_SEC ? x.at : null;
};

/**
 * Not sorted in time: where the rest goes, and the notes that say so, with
 * whose they are (89-sort-end.png). On a phone, or with a lot left, there's
 * only room for the bins.
 */
function Answers({
  game,
  places,
  colorOf,
  phone,
}: {
  game: SortState;
  places: readonly CoopPlace[];
  colorOf(place: number): string;
  phone: boolean;
}) {
  const { table } = game;
  const left = table.things.filter((it) => !game.sorted[it.id]);
  // The notes only when there's room for them; a phone has room for the bins alone.
  const brief = phone || left.length > (left[0] && left[0].why.length > 2 ? MOST_LONG : MOST_SHORT);
  const nameAt = (place: number): MinigameHiker => places[place]!.hiker;
  return (
    <section
      className={styles.answers}
      data-brief={brief || undefined}
      data-many={left.length > 7 || undefined}
      data-few={left.length < 6 || undefined}
    >
      <h3>{END[game.end!.why]}</h3>
      <ul>
        {left.map((it) => {
          const owner = table.bins.find((b) => b.label === it.bin)!.owner;
          return (
            <li key={it.id}>
              <ThingPic
                kind={it.kind}
                color={it.color}
                mark={it.mark}
                size={brief || left.length < 6 ? 18 : 12}
              />
              {!brief && (
                <p>
                  {it.why.map((id, i) => {
                    const l = table.lines[id]!;
                    return (
                      <span key={id}>
                        {i > 0 && ' → '}
                        {l.text} <b style={{ color: colorOf(l.owner) }}>{nameAt(l.owner).name}</b>
                      </span>
                    );
                  })}
                </p>
              )}
              <span className={styles.answerBin} style={{ background: colorOf(owner) }}>
                {binName(it.bin)}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
