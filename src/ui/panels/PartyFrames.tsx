/**
 * The party frames (35-ui-overhaul.md, section 3): each hiker is a small
 * paper tag down the left, in both screen modes.
 *
 * - **The tag:** the portrait on the party color with a faint sunburst (grey,
 *   with an ACTED stamp, once they've acted), a ribbon with the name and the
 *   3 injury diamonds, and thin Energy, Appetite and Morale bars (Stuffing
 *   for plush hikers) with their numbers and a notch at each threshold
 *   (Fatigued, Hungry, and where Luck turns). A dot on the portrait's corner
 *   is colored by the worst condition, with how many; pointing at it (or a
 *   long-press) lists them.
 * - **Selected:** the tag slides out with a party-color outline.
 * - **Opened:** the small ▾ under the portrait opens the rest of it: the
 *   numbers with thresholds, condition chips with days left, trait badges,
 *   the party's level and XP, and what they're wearing. The ▴ at the bottom
 *   (or under the portrait) closes it. Neither selects the hiker; clicking
 *   the tag itself only selects (39-phase-12c.md, #5). Several can be open
 *   at once (Wyatt).
 * - **When a stat changes:** the bar jumps, a pale ghost of the old amount
 *   drains after it, the change floats up, and the tag nudges on a loss.
 *
 * Shift- or Ctrl-click (or Select, on touch) picks hikers for a group
 * instead. Pack things dropped on a tag give, eat or feed, as before.
 */
import {
  memo,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { sfx } from '../../audio/engine';
import { BALANCE } from '../../config/balance';
import { injuryLimit } from '../../config/difficulty';
import { hikerColor } from '../../content/characters';
import type { PlayerColorId } from '../../content/playerColors';
import { colorBar } from '../cosmetics/playerColorBar';
import { ITEMS } from '../../content';
import { inStorm, moraleForecast, type GameState, type Hiker, type HikerId } from '../../engine';
import { moraleLuck } from '../../engine/scavenge/rarity';
import { ConditionPill } from '../conditions/ConditionBadges';
import { thresholdLooks, timedLooks } from '../conditions/hikerConditions';
import type { ConditionLook } from '../conditions/conditionLook';
import { useDrop, useDragState, useLastDrag, type DropProps } from '../drag/drag';
import { packCount, type PackCount } from '../drag/dropRules';
import { FrameStrips } from './FrameStrips';
import { NO_DROP, useItemDrops } from '../drag/itemDrops';
import { HikerPortrait } from '../hikers/HikerPortrait';
import { InjuryDiamonds } from '../hikers/InjuryDiamonds';
import { useReducedMotion } from '../app/useReducedMotion';
import { Icon } from '../icons/Icon';
import { ASSETS } from '../../config/assets';
import { SLOT_NAME } from '../items/itemLook';
import { AtRiskTag } from '../traits/AtRiskTag';
import { TraitBadgeRow } from '../traits/TraitBadge';
import { traitBadges } from '../traits/badges';
import { useTraitView } from '../traits/forecastView';
import { MoraleTypeMark } from '../trails/MoraleTypeMark';
import { TrailsButton } from '../trails/TrailsButton';
import { shownProgress } from '../trails/partyProgress';
import { SelectToggle } from './GroupBits';
import {
  BAR_LEVELS,
  STAT_META,
  barPenalty,
  carryNote,
  energizedNote,
  hikerBars,
  statNote,
  type BarStat,
} from './hikerInfo';
import { useStageSize } from '../stage/StageContext';
import styles from './PartyFrames.module.css';

const UI = BALANCE.ui.overhaul;

export interface PartyFramesProps {
  state: GameState;
  selectedId: HikerId | null;
  /** `add`: Shift- or Ctrl-click, or the Select toggle: add to (or take out of) the group. */
  onSelect(id: HikerId, add?: boolean): void;
  /** Multi-select: each grouped hiker's turn-order number. */
  order?: Partial<Record<HikerId, number>>;
  /** The Select toggle, for touch: taps pick hikers for the group. */
  picking?: boolean;
  onPicking?(on: boolean): void;
  /** Asks to confirm abandoning the hike for this hiker. */
  onAbandon?(id: HikerId): void;
  /** Asks to confirm taking an injury on purpose (a way out when stuck). */
  onInjure?(id: HikerId): void;
  /** A usable trait's badge was tapped: open the Abilities panel at it. */
  onUseTrait?(id: HikerId, abilityId: string): void;
  /** Open this hiker's Skill Trails. */
  onTrails?(id: HikerId): void;
  /** A toggle trait's badge was clicked: switch it (Leash Puller). */
  onToggleTrait?(id: HikerId, traitId: string): void;
  /** Where the column starts (stage pixels): lower in Informative, under the biome card. */
  top: number;
  /** A window is open over the map: the frames show no hints (36-phase-12b.md, section 1). */
  covered?: boolean;
}

/** Memoised (68, section 2): the game screen passes steady props, so a pan's end doesn't redo it. */
export const PartyFrames = memo(function PartyFrames(props: PartyFramesProps) {
  const { state, selectedId, onSelect, order = {}, picking = false, onPicking, top } = props;
  const [opened, setOpened] = useState<ReadonlySet<HikerId>>(() => new Set());
  // Pack things dropped on a tag: give, eat or feed (Nov 14 update).
  const drops = useItemDrops();
  const portrait = useDrop('hiker', drops.portrait ?? NO_DROP);
  const column = useRef<HTMLElement>(null);
  // Down to the stage's foot: 1000, or the phone stage's (70-phone-hike.md, section 9.2).
  const stage = useStageSize();
  const active = state.hikers.filter((h) => h.status === 'active');
  const acted = active.filter((h) => h.acted).length;

  const press = (h: Hiker, add: boolean) => {
    // Picking for a group: just in or out of the group.
    if (add || picking) {
      onSelect(h.id, true);
      return;
    }
    // Clicking the tag only selects (39-phase-12c.md, #5).
    if (h.id !== selectedId) onSelect(h.id);
  };
  /** The ▾ / ▴ buttons: open or close the tag without selecting. */
  const toggle = (h: Hiker) => {
    const open = opened.has(h.id);
    sfx(open ? 'ui.frameClose' : 'ui.frameOpen');
    setOpened((was) => {
      const next = new Set(was);
      if (open) next.delete(h.id);
      else next.add(h.id);
      return next;
    });
  };

  return (
    <>
      <aside
        ref={column}
        className={styles.column}
        data-tut="party-frames"
        style={{ top, maxHeight: stage.height - top - 12 }}
        data-covered={props.covered || undefined}
        data-lost={state.hikers.some((h) => lostShows(state, h)) || undefined}
        aria-label="Party"
      >
        {onPicking && (
          <div className={styles.strip}>
            <span>
              {acted} of {active.length} acted
            </span>
            <SelectToggle on={picking} onChange={onPicking} />
          </div>
        )}
        {state.hikers.map((h) => (
          <Frame
            key={h.id}
            {...props}
            hiker={h}
            selected={h.id === selectedId}
            open={opened.has(h.id)}
            turn={order[h.id]}
            drop={portrait.props(h.id)}
            note={drops.notes?.find((n) => n.hikerId === h.id)}
            onPress={(add) => press(h, add)}
            onToggle={() => toggle(h)}
          />
        ))}
      </aside>
      {/* Gains and losses beside the frames (42-phase-12e.md, section 1). */}
      <FrameStrips state={state} column={column} />
    </>
  );
});

/** Lost's card text (54-game-text.md): the chip's hover. */
const LOST_CARD =
  'Caught in the storm. Each phase in it: Lost goes up by 1, and the hiker loses 1 Energy for each Lost. Lost never goes away.';

/** Lost shows as a chip only while the storm has them (54, section 6.3). */
const lostShows = (state: GameState, h: Hiker): boolean =>
  h.lost > 0 && h.status !== 'abandoned' && inStorm(state, h.tileId);

/** What the tag's label says about a hiker who isn't active. */
const OUT_WORDS: Partial<Record<Hiker['status'], string>> = {
  passedOut: ' (passed out)',
  abandoned: ' (left the hike)',
  checkedIn: ' (checked in)',
};

/** The worst condition's tone: red bad, yellow a threshold, green good. */
function worstTone(looks: readonly ConditionLook[]): 'bad' | 'state' | 'good' | null {
  if (looks.some((l) => l.tone === 'negative' || l.tone === 'injury')) return 'bad';
  if (looks.some((l) => l.tone === 'state')) return 'state';
  return looks.length ? 'good' : null;
}

/** Where the bar's notch goes: Fatigued, Hungry, low Stuffing, or where Luck turns. */
function notchOf(stat: BarStat): number {
  if (stat === 'morale') {
    // The first Morale with no bad Luck.
    let m = 0;
    while (m < BALANCE.stats.max && moraleLuck(m) < 0) m += 1;
    return m;
  }
  return BAR_LEVELS[stat].low;
}

function Frame({
  state,
  hiker: h,
  selected,
  open,
  turn,
  drop,
  note: dropNote,
  onPress,
  onToggle,
  onAbandon,
  onInjure,
  onUseTrait,
  onTrails,
  onToggleTrait,
}: PartyFramesProps & {
  hiker: Hiker;
  selected: boolean;
  open: boolean;
  turn: number | undefined;
  drop: DropProps;
  /** Why a drop couldn't be given (42-phase-12e.md, section 7). */
  note?: { text: string; key: number } | undefined;
  onPress(add: boolean): void;
  onToggle(): void;
}) {
  const color = hikerColor(h);
  const traitView = useTraitView();
  const looks = [...thresholdLooks(h), ...timedLooks(h)];
  const tone = worstTone(looks);
  const out = h.status !== 'active';
  // The numbers, once per game state (68, section 2): a hover or a drag's preview reuses them.
  const { bars, carry, forecast } = useMemo(() => {
    const all = hikerBars(state, h);
    return {
      bars: all,
      carry: carryNote(state, h),
      forecast: all.some((b) => b.stat === 'morale') ? moraleForecast(state, h) : undefined,
    };
  }, [state, h]);
  const note =
    h.status === 'passedOut' && carry
      ? `Passed out · ${carry.short}`
      : h.status === 'abandoned'
        ? 'Left the hike'
        : carry?.text;
  // The tag nudges on any loss: a counter that bumps when a bar goes down.
  const nudge = useLossCount(bars.map((b) => b.value));
  const names = looks.map((l) => `${l.name}${l.short ? ` · ${l.short}` : ''}`);
  const count = usePackCount(state, h.id);
  const shaker = useRefusedShake(dropNote?.key);
  return (
    <div
      ref={shaker}
      className={styles.frame}
      data-frame={h.id}
      data-tut={`frame-${h.id}`}
      data-selected={selected || undefined}
      data-open={open || undefined}
      data-acted={(h.acted && !out) || undefined}
      data-out={out || undefined}
      data-nudge={nudge ? nudge % 2 : undefined}
      data-bad={(tone === 'bad' && !out) || undefined}
      data-grouped={turn !== undefined || undefined}
      style={{ '--c': color, '--slide': `${UI.selectedSlide}px` } as CSSProperties}
    >
      <button
        type="button"
        className={styles.head}
        aria-expanded={open}
        aria-pressed={selected}
        aria-label={`${h.name}${OUT_WORDS[h.status] ?? (h.acted ? ' (has acted)' : '')}${
          names.length ? `: ${names.join(', ')}` : ''
        }${note ? `. ${note}` : ''}`}
        onClick={(e) => onPress(e.shiftKey || e.ctrlKey || e.metaKey)}
        {...drop}
      >
        {dropNote && (
          <span key={dropNote.key} className={styles.dropNote} role="status">
            {dropNote.text}
          </span>
        )}
        <span className={styles.portrait}>
          <HikerPortrait hikerId={h.id} className={styles.face} hats />
          <span className={styles.stamp} aria-hidden="true">
            ACTED
          </span>
          <AtRiskTag hikerId={h.id} name={h.name} />
        </span>
        <PackBadge count={count} />
        {tone && (
          <span className={styles.dot} data-tone={tone} title={names.join(', ')}>
            {looks.length}
          </span>
        )}
        {turn !== undefined && (
          <span className={styles.turn} aria-label={`Turn ${turn}`}>
            {turn}
          </span>
        )}
        {/* The header ribbon in the hiker's player color, moving if it's animated (56, section 19.5). */}
        <PlayerBanner colorId={h.colorId}>
          <span className={styles.name}>{h.name.toUpperCase()}</span>
          {/* One diamond for each injury up to the level's limit (54, section 4; 55, section 3). */}
          <InjuryDiamonds
            className={styles.injuries}
            taken={h.injuries}
            limit={injuryLimit(state)}
            title={`Injuries: ${h.injuries} of ${injuryLimit(state)}`}
          />
        </PlayerBanner>
        <span className={styles.bars}>
          {bars.map((b) => (
            <FrameBar
              key={b.stat}
              tut={`${b.stat}-${h.id}`}
              stat={b.stat}
              value={b.value}
              max={b.max}
              stacks={b.stacks}
              forecast={b.stat === 'morale' ? forecast : undefined}
            />
          ))}
        </span>
        {note && <span className={styles.note}>{note}</span>}
        {lostShows(state, h) && (
          <span className={styles.lost} title={LOST_CARD}>
            LOST {h.lost}
          </span>
        )}
      </button>
      <button
        type="button"
        className={styles.opener}
        aria-expanded={open}
        aria-label={open ? `Close ${h.name}’s details` : `Show ${h.name}’s details`}
        title={open ? 'Close' : 'Show details'}
        onClick={onToggle}
      >
        {open ? '▴' : '▾'}
      </button>
      {open && (
        <>
          <More
            state={state}
            hiker={h}
            looks={looks}
            traitView={traitView.view ?? undefined}
            {...{ onAbandon, onInjure, onUseTrait, onTrails, onToggleTrait }}
          />
          <button
            type="button"
            className={styles.closer}
            aria-label={`Close ${h.name}’s details`}
            onClick={onToggle}
          >
            ▴
          </button>
        </>
      )}
    </div>
  );
}

/** Counts the times any of these values went down. */
function useLossCount(values: readonly number[]): number {
  const [seen, setSeen] = useState({ values, losses: 0 });
  if (seen.values.join() !== values.join()) {
    const lost = values.some((v, i) => v < (seen.values[i] ?? v));
    setSeen({ values, losses: seen.losses + (lost ? 1 : 0) });
  }
  return seen.losses;
}

interface Float {
  id: number;
  text: string;
  up: boolean;
  at: number;
}

let floatIds = 0;

/**
 * A thin bar with its number and a notch at its threshold. When it changes,
 * the bar jumps, a pale ghost of the old amount drains after it, and the
 * change floats up (−1 red, +1 green).
 */
function FrameBar({
  stat,
  value,
  max,
  stacks = 0,
  forecast,
  tut,
}: {
  stat: BarStat;
  /** The tutorial's name for it: "appetite-wyatt". */
  tut?: string;
  value: number;
  max: number;
  /** Energized's stacks: gold segments past the Energy, spent first. */
  stacks?: number | undefined;
  forecast?: 1 | -1 | 0 | 'unknown' | undefined;
}) {
  const [shown, setShown] = useState<{ value: number; ghost: number; floats: Float[] }>({
    value,
    ghost: value,
    floats: [],
  });
  if (shown.value !== value) {
    const diff = value - shown.value;
    setShown({
      value,
      // A loss leaves the old amount behind to drain; a gain fills at once.
      ghost: diff < 0 ? Math.max(shown.ghost, shown.value) : value,
      floats: [
        ...shown.floats,
        {
          id: ++floatIds,
          text: `${diff > 0 ? '+' : '−'}${Math.abs(diff)}`,
          up: diff > 0,
          at: value,
        },
      ],
    });
  }
  const draining = shown.ghost !== shown.value;
  const latest = shown.floats.at(-1)?.id;
  useEffect(() => {
    if (!draining) return;
    // One frame with the ghost where it was, then it drains (its CSS transition).
    const frame = requestAnimationFrame(() => setShown((s) => ({ ...s, ghost: s.value })));
    return () => cancelAnimationFrame(frame);
  }, [draining]);
  useEffect(() => {
    if (latest === undefined) return;
    const t = window.setTimeout(
      () => setShown((s) => ({ ...s, floats: s.floats.filter((f) => f.id > latest) })),
      UI.floatMs,
    );
    return () => window.clearTimeout(t);
  }, [latest]);

  const pct = (v: number) => `${Math.max(0, Math.min(100, (v / max) * 100))}%`;
  const meta = STAT_META[stat];
  const coming =
    forecast === 1 ? ' Going up 1 tonight.' : forecast === -1 ? ' Going down 1 tonight.' : '';
  // Stacks sit past the Energy; with no room left they cover its last segments.
  const gold = Math.min(stacks, max);
  const goldFrom = Math.max(0, Math.min(value, max - gold));
  const energized = stacks > 0 ? ` ${energizedNote(stacks)}.` : '';
  return (
    <span
      className={styles.bar}
      data-stat={stat}
      data-tut={tut}
      data-penalty={barPenalty(stat, value) || undefined}
      role="img"
      aria-label={`${meta.label} ${value}/${max}.${energized}${coming}`}
      title={`${meta.label} ${value}/${max}${energized ? `.${energized}` : ''}`}
    >
      <Icon name={meta.icon} size={13} strokeWidth={2.4} />
      <span className={styles.track}>
        <i className={styles.ghost} style={{ width: pct(shown.ghost) }} />
        <i className={styles.fill} style={{ width: pct(value) }} />
        {gold > 0 && (
          <i
            className={styles.stacks}
            style={
              {
                left: pct(goldFrom),
                width: pct(gold),
                '--seg': `${100 / gold}%`,
                '--gold': BALANCE.conditions.energized.color,
              } as CSSProperties
            }
          />
        )}
        <i className={styles.notch} style={{ left: pct(notchOf(stat)) }} />
        {forecast === 1 && value < max && (
          <i className={styles.gain} style={{ left: pct(value), width: pct(1) }} />
        )}
      </span>
      <b>
        {value}
        {stacks > 0 && <em className={styles.plus}>+{stacks}</em>}
      </b>
      {shown.floats.map((f) => (
        <span
          key={f.id}
          className={styles.float}
          data-up={f.up || undefined}
          style={{ left: pct(f.at) }}
          aria-hidden="true"
        >
          {f.text}
        </span>
      ))}
    </span>
  );
}

/** The opened part: numbers with thresholds, conditions, traits, the party's level, and what they wear. */
function More({
  state,
  hiker: h,
  looks,
  traitView,
  onAbandon,
  onInjure,
  onUseTrait,
  onTrails,
  onToggleTrait,
}: Pick<
  PartyFramesProps,
  'state' | 'onAbandon' | 'onInjure' | 'onUseTrait' | 'onTrails' | 'onToggleTrait'
> & {
  hiker: Hiker;
  looks: readonly ConditionLook[];
  traitView: Parameters<typeof traitBadges>[2];
}) {
  const party = shownProgress(state);
  // Lost (54, section 6.3): a chip in the storm; out of it, one quiet grey line.
  const lostHere = lostShows(state, h);
  return (
    <div className={styles.more}>
      <div className={styles.stats}>
        {hikerBars(state, h).map((b) => (
          <span key={b.stat} className={styles.statRow}>
            <Icon name={STAT_META[b.stat].icon} size={14} />
            <span>{STAT_META[b.stat].label}</span>
            <b>
              {b.value}/{b.max}
            </b>
            <span className={styles.statNote}>
              {b.stacks ? energizedNote(b.stacks) : statNote(b.stat, b.value)}
            </span>
          </span>
        ))}
      </div>

      <span className={styles.label}>CONDITIONS</span>
      <div className={`${styles.row} ${styles.chips}`}>
        {looks.length || lostHere ? (
          <>
            {lostHere && (
              <span className={styles.lostPill} title={LOST_CARD}>
                LOST {h.lost}
              </span>
            )}
            {looks.map((l) => (
              <ConditionPill key={l.key} look={l} />
            ))}
          </>
        ) : (
          <span className={styles.hint}>None right now</span>
        )}
      </div>
      {h.lost > 0 && !lostHere && (
        <span className={styles.lostQuiet}>
          Lost {h.lost} (shows again if the storm catches them)
        </span>
      )}

      <span className={styles.labelRow}>
        <span className={styles.label}>TRAITS · PARTY LV {party.level}</span>
        <span className={styles.xp} aria-label={`Party XP ${Math.round(party.fill * 100)}%`}>
          <i style={{ width: `${party.fill * 100}%` }} />
        </span>
        {h.moraleType && <MoraleTypeMark type={h.moraleType} />}
        {onTrails && h.trails && <TrailsButton onClick={() => onTrails(h.id)} />}
      </span>
      <div className={styles.row}>
        <TraitBadgeRow
          badges={traitBadges(state, h, traitView)}
          {...(onUseTrait ? { onUse: (abilityId: string) => onUseTrait(h.id, abilityId) } : {})}
          {...(onToggleTrait
            ? { onToggle: (traitId: string) => onToggleTrait(h.id, traitId) }
            : {})}
        />
      </div>

      <span className={styles.label}>WEARING</span>
      <div className={styles.row}>
        {(['body', 'feet', 'gear'] as const).map((slot) => {
          const item = h.inventory.equipped[slot];
          const def = item && ITEMS[item.itemId];
          return def ? (
            <span key={slot} className={styles.gear} data-full title={def.name}>
              <img src={ASSETS.itemArt(def.art ?? def.id)} alt={def.name} />
            </span>
          ) : (
            <span key={slot} className={styles.gear} title={`${SLOT_NAME[slot]}: empty`}>
              <Icon
                name={slot === 'body' ? 'shirt' : slot === 'feet' ? 'boot' : 'backpack'}
                size={16}
              />
            </span>
          );
        })}
      </div>

      {((onInjure && h.status === 'active') ||
        (onAbandon && (h.status === 'active' || h.status === 'passedOut'))) && (
        <div className={styles.lastResorts}>
          {onInjure && h.status === 'active' && (
            <button
              type="button"
              className={styles.lastResort}
              onClick={() => onInjure(h.id)}
              title="Take an injury: every stat below 5 rises to 5."
            >
              Submit to injury…
            </button>
          )}
          {onAbandon && (h.status === 'active' || h.status === 'passedOut') && (
            <button type="button" className={styles.lastResort} onClick={() => onAbandon(h.id)}>
              Abandon the hike…
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * While a resource or item is dragged, how full this hiker is (55-medium-
 * fixes-caps-and-the-shop.md, section 4). After the drag ends the badge
 * fades out still showing it.
 */
function usePackCount(
  state: GameState,
  hikerId: HikerId,
): { count: PackCount | null; on: boolean } {
  const drag = useDragState();
  const last = useLastDrag();
  const payload = drag?.payload ?? last;
  return { count: payload ? packCount(state, payload, hikerId) : null, on: !!drag };
}

/** The badge at the portrait's bottom left: a bag and `7/10`, red when full. */
function PackBadge({ count: { count, on } }: { count: { count: PackCount | null; on: boolean } }) {
  if (!count) return null;
  const what = count.kind === 'resource' ? 'Resources' : 'Bag';
  return (
    <span
      className={styles.packBadge}
      data-on={on || undefined}
      data-full={count.full || undefined}
      aria-hidden={!on}
      aria-label={`${what}: ${count.held} of ${count.limit}${count.full ? ', full' : ''}`}
      style={{ '--fade': `${BALANCE.ui.dragCounts.fade}s` } as CSSProperties}
    >
      <Icon name="bag" size={14} strokeWidth={2.5} />
      {count.held}/{count.limit}
    </span>
  );
}

/** A frame refuses a drop with a short shake (55, section 4): each new refusal's note shakes it once. */
function useRefusedShake(key: number | undefined) {
  const ref = useRef<HTMLDivElement>(null);
  const still = useReducedMotion();
  useEffect(() => {
    if (key === undefined || still) return;
    const { shake, shakePx: d } = BALANCE.ui.dragCounts;
    ref.current?.animate?.(
      [0, -d, d, -d * 0.6, d * 0.6, 0].map((x) => ({ translate: `${x}px 0` })),
      { duration: shake * 1000, easing: 'ease-out' },
    );
  }, [key, still]);
  return ref;
}

/** A frame's header ribbon in a player color: the moving fill, gleam and ink of an animated one. */
function PlayerBanner({
  colorId,
  children,
}: {
  colorId: PlayerColorId | undefined;
  children: ReactNode;
}) {
  if (!colorId) return <span className={styles.banner}>{children}</span>;
  const bar = colorBar(colorId);
  return (
    <span {...bar} className={`${styles.banner} ${bar.className}`}>
      {children}
    </span>
  );
}
