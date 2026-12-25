/**
 * Sort Resource (89-co-op-games.md, section 3; mock-ups 89-sort-t2.png,
 * 89-sort-t4.png and 89-sort-end.png), Wyatt's design. The table is the same
 * on every screen; the notes, the tools and the bins are this player's own.
 *
 * - **Drag** a thing into one of your bins.
 * - **Tap** a thing to point at it: a ring in your color, on every screen.
 * - **Tools:** tap one, then a thing. Everyone sees what it finds.
 *
 * On a phone the notes and the table are side by side, and a thing is held
 * above the finger.
 */
import {
  memo,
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
  type SortEnd,
  type SortState,
} from '../../../../minigames/coopGames/sortResource/logic';
import type { Line, Thing } from '../../../../minigames/coopGames/sortResource/table';
import {
  binName,
  binText,
  TOOL_WORDS,
  type Kind,
  type Mark,
  type ThingColor,
  type Tool,
} from '../../../../minigames/coopGames/sortResource/words';
import type { CoopPlace } from '../../../../minigames/coopGames/frame';
import type { MinigameHiker } from '../../../../minigames/types';
import { usePieceTouch } from '../../phone/pieces';
import { usePhoneInput } from '../../phone/usePhoneInput';
import { tierOf, type PuzzleRunProps } from '../../puzzleProps';
import { toScene } from '../../sceneCoords';
import { PixelSprite } from '../../shell/PixelSprite';
import { useClockTicks, useFrameSounds } from '../../sound';
import { useMinigameColor, useMinigameColors } from '../../useMinigameColor';
import ui from '../../gpsUi.module.css';
import { CoopShell } from '../CoopShell';
import { useCoopGame } from '../useCoopGame';
import { SORT_PHONE } from './phoneSort';
import { thingColors, thingRows, TOOL_ART, TOOL_COLORS } from './sortArt';
import { sortLayout, thingAt } from './sortLayout';
import styles from './SortResource.module.css';

const SR = BALANCE.coopGames.sortResource;
/** How far a press moves before it's a drag (scene units), and how long a sorted thing takes to go. */
const DRAG_FROM = 3;
const GOING_SEC = 0.45;
const TOAST_SEC = 2.6;
/** With more than this many unsorted, their notes don't fit: four steps each, or two. */
const MOST_LONG = 10;
const MOST_SHORT = 16;

const END: Readonly<Record<SortEnd, string>> = {
  sorted: 'ALL SORTED!',
  time: 'TIME’S UP',
  mistakes: 'TOO MANY MISTAKES',
};

const ThingPic = memo(function ThingPic({
  kind,
  color,
  mark,
  size,
}: {
  kind: Kind;
  color: ThingColor;
  mark: Mark;
  size: number;
}) {
  return (
    <svg viewBox="0 0 12 12" width={size} height={size} aria-hidden="true">
      <PixelSprite art={thingRows(kind, mark)} colors={thingColors(color)} x={0} y={0} />
    </svg>
  );
});

const ToolPic = memo(function ToolPic({ tool, size }: { tool: Tool; size: number }) {
  return (
    <svg viewBox="0 0 10 10" width={size} height={size} className={styles.tool} aria-hidden="true">
      <PixelSprite art={TOOL_ART[tool]} colors={TOOL_COLORS} x={0} y={0} />
    </svg>
  );
});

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
  const { game, places, me, live, act } = coop;
  const { table, time } = game;
  const mine = places[me]!;
  const myColor = useMinigameColor(mine.hiker);
  const playing = live && !game.end;

  const touch = usePieceTouch();
  const phone = usePhoneInput(SORT_PHONE, { active: mine.hiker });
  const sceneRef = useRef<HTMLDivElement>(null);
  const [armed, setArmed] = useState<Tool | null>(null);
  /** The tool the mouse is on: its hint shows. */
  const [overTool, setOver] = useState<Tool | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [said, setSaid] = useState<{ text: string; until: number } | null>(null);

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
    tools: hand.length > 0,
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
  const placeOf = (it: Thing) => thingAt(look, it);
  const near = (p: { x: number; y: number }): Thing | null => {
    const reach = look.thing / 2 + touch.reach;
    let best: Thing | null = null;
    let far = reach;
    for (const it of table.things) {
      if (game.sorted[it.id]) continue;
      const c = placeOf(it);
      const d = Math.max(Math.abs(c.x - p.x), Math.abs(c.y - p.y));
      if (d <= far) [far, best] = [d, it];
    }
    return best;
  };
  const drawn = (d: Drag) => ({ x: d.x, y: d.y - (d.moved ? touch.lift : 0) });
  const over = (p: { x: number; y: number }) =>
    look.bins.findIndex(
      (b) => p.x >= b.x - 3 && p.x <= b.x + b.w + 3 && p.y >= b.y - 8 && p.y <= b.y + b.h + 4,
    );
  const down = (e: ReactPointerEvent) => {
    if (!playing || drag || e.button > 0 || (e.target as Element).closest('button')) return;
    const p = at(e);
    const it = near(p);
    if (!it) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setDrag({ thing: it.id, finger: e.pointerId, ...p, from: p, moved: false });
  };
  const move = (e: ReactPointerEvent) => {
    if (!drag || e.pointerId !== drag.finger) return;
    const p = at(e);
    const moved = drag.moved || Math.hypot(p.x - drag.from.x, p.y - drag.from.y) > DRAG_FROM;
    setDrag({ ...drag, ...p, moved });
  };
  const up = (e: ReactPointerEvent) => {
    if (!drag || e.pointerId !== drag.finger) return;
    setDrag(null);
    if (!playing) return;
    if (drag.moved) {
      const bin = myBins[over(drawn({ ...drag, ...at(e) }))];
      if (bin) act({ k: 'drop', thing: drag.thing, bin: bin.label });
      return;
    }
    if (armed) {
      act({ k: 'use', tool: armed, thing: drag.thing });
      setArmed(null);
    } else act({ k: 'point', thing: drag.thing });
  };
  const arm = (tool: Tool) => {
    if (!playing) return;
    if (cooling(game, me, tool) > 0) {
      const { name } = TOOL_WORDS[tool];
      setSaid({
        text: `THE ${name.toUpperCase()} IS STILL COOLING DOWN`,
        until: time + TOAST_SEC,
      });
      return;
    }
    setArmed(armed === tool ? null : tool);
  };
  // Something held as it's sorted, or as the game ends, is let go.
  const gone = drag && (game.sorted[drag.thing] || !playing);
  useEffect(() => {
    if (!gone) return;
    // real time: at once, just after this draw.
    const t = window.setTimeout(() => setDrag(null), 0);
    return () => window.clearTimeout(t);
  }, [gone]);

  const held = drag?.moved && !gone ? drag : null;
  const lit = held ? over(drawn(held)) : -1;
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
      onPointerCancel={() => setDrag(null)}
    >
      {/* The notes: this player's alone. */}
      <section
        className={styles.notes}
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

      {look.tray && (
        <div
          className={styles.tray}
          data-touch-look={touch.look || undefined}
          style={box(look.tray)}
        >
          {!touch.look && <span className={styles.trayName}>YOUR TOOLS</span>}
          {hand.map((tool) => {
            const wait = cooling(game, me, tool);
            return (
              <button
                key={tool}
                type="button"
                className={ui.button}
                data-tool={tool}
                aria-pressed={armed === tool}
                data-cooling={wait > 0 || undefined}
                onClick={() => arm(tool)}
                onPointerEnter={() => setOver(tool)}
                onPointerLeave={() => setOver(null)}
              >
                <ToolPic tool={tool} size={touch.look ? 18 : 11} />
                {TOOL_WORDS[tool].name}
                <span
                  className={styles.cool}
                  style={{ width: `${(100 * wait) / SR.toolCoolSec}%` }}
                />
              </button>
            );
          })}
          {!touch.look && (
            <span className={styles.trayHint}>
              {armed
                ? `Tap an item to use the ${TOOL_WORDS[armed].name}.`
                : TOOL_WORDS[overTool ?? hand[0]!].help}
            </span>
          )}
        </div>
      )}

      {/* The table: the same things in the same spots on every screen. */}
      <div
        className={styles.table}
        style={{ ...box(look.table), height: 240 - look.table.y }}
        data-armed={!!armed || undefined}
      />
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
          const bin = was ? myBins.findIndex((b) => b.label === it.bin) : -1;
          const b = look.bins[bin];
          const p = mineNow
            ? drawn(held)
            : b
              ? { x: b.x + b.w / 2, y: b.y + b.h / 2 }
              : placeOf(it);
          return (
            <div
              key={it.id}
              className={styles.thing}
              data-thing={it.id}
              data-held={mineNow || undefined}
              // Its labels stay on the table.
              data-edge={p.x < look.table.x + 34 ? 'left' : p.x > 286 ? 'right' : undefined}
              data-going={was ? (b ? 'bin' : 'away') : undefined}
              data-glows={(found?.tool === 'lamp' && found.yes) || undefined}
              style={
                {
                  left: p.x,
                  top: p.y,
                  '--size': `${look.thing}px`,
                  ...(was ? { '--c': colorOf(was.by) } : ring ? { '--c': colorOf(ring.by) } : {}),
                } as CSSProperties
              }
            >
              {ring && <span className={styles.ring} />}
              <ThingPic
                kind={it.kind}
                color={found?.tool === 'pipette' && found.yes ? 'purple' : it.color}
                mark={it.mark}
                size={look.thing}
              />
              {found && (
                <span className={styles.found}>
                  <ToolPic tool={found.tool} size={touch.look ? 8 : 7} />
                  {found.yes ? TOOL_WORDS[found.tool].tagYes : TOOL_WORDS[found.tool].tagNo}
                </span>
              )}
              <span className={styles.name}>{nameOf(it)}</span>
            </div>
          );
        })}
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
