/**
 * The party strip on the hike's phone layout (70-phone-hike.md, section 4):
 * a paper tile per hiker down the left, from top 64. Each holds the portrait
 * on the party color and three upright bars (Energy, Appetite, and Morale or
 * Stuffing), filled from the bottom.
 *
 * - Selected: the tile slides [6] right with a party-color outline. Acted: a
 *   grey portrait with a ✓. Out: grey, with a ribbon (PASSED OUT, LEFT,
 *   CHECKED IN). Injuries: red diamonds at the portrait's top-left. The
 *   worst condition's dot, with the count, at its top-right. In a group: the
 *   turn number. While a pack thing is dragged: PackBadge.
 * - A stat change looks as on today's frames (frameParts): the bar jumps, a
 *   ghost drains after it, the change floats up beside the tile, and the tile
 *   nudges on a loss.
 * - The whole tile takes drops (giving, eating, feeding), and shakes when one
 *   is refused.
 * - A tap and a long-press are the game screen's to decide (`onTap`,
 *   `onHold`): see PhoneHike.
 * - More than 4 hikers: the tiles shrink to share the space (stripLayout);
 *   under [48] tall the strip scrolls.
 */
import { isOnline, isUp, ownerOf, playerUp } from '../../engine/coop';
import { meOf } from '../online/translate';
import { theirHikerLabel } from '../coop/coopWords';
import { playerColor } from '../../content/playerColors';
import { memo, useMemo, useRef, type CSSProperties } from 'react';
import { injuryLimit } from '../../config/difficulty';
import { hikerColor } from '../../content/characters';
import type { GameState, Hiker, HikerId } from '../../engine';
import { mergeHandlers } from '../app/mergeHandlers';
import { thresholdLooks, timedLooks } from '../conditions/hikerConditions';
import { useDrop, type DropProps } from '../drag/drag';
import { NO_DROP, useItemDrops } from '../drag/itemDrops';
import { HikerPortrait } from '../hikers/HikerPortrait';
import { InjuryDiamonds } from '../hikers/InjuryDiamonds';
import { Icon } from '../icons/Icon';
import { FrameStrips } from '../panels/FrameStrips';
import {
  OUT_WORDS,
  useBarChange,
  useLossCount,
  usePackCount,
  useRefusedShake,
  worstTone,
} from '../panels/frameParts';
import { STAT_META, barPenalty, hikerBars, type BarStat } from '../panels/hikerInfo';
import { PackBadge } from '../panels/PackBadge';
import { useLongPress } from '../touch/useLongPress';
import { BALANCE } from '../../config/balance';
import { stripLayout } from './layout';
import styles from './PartyStrip.module.css';

const S = BALANCE.phone.hike.strip;

/** A tile's ribbon for a hiker who isn't active (70-game-text.md). */
const OUT_RIBBON: Partial<Record<Hiker['status'], string>> = {
  passedOut: 'PASSED OUT',
  abandoned: 'LEFT',
  checkedIn: 'CHECKED IN',
};

export interface PartyStripProps {
  state: GameState;
  selectedId: HikerId | null;
  /** Multi-select: each grouped hiker's turn-order number. */
  order?: Partial<Record<HikerId, number>>;
  /** A tap: `add` with Shift or Ctrl (a keyboard on a phone), as on today's frames. */
  onTap(id: HikerId, add: boolean): void;
  /** A long-press: their details. */
  onHold(id: HikerId): void;
  /** A window is open over the map: no hints. */
  covered?: boolean;
}

export const PartyStrip = memo(function PartyStrip({
  state,
  selectedId,
  order = {},
  onTap,
  onHold,
  covered,
}: PartyStripProps) {
  const drops = useItemDrops();
  const portrait = useDrop('hiker', drops.portrait ?? NO_DROP);
  const column = useRef<HTMLElement>(null);
  const layout = stripLayout(state.hikers.length);
  return (
    <>
      <aside
        ref={column}
        className={styles.strip}
        data-scrolls={layout.scrolls || undefined}
        data-covered={covered || undefined}
        aria-label="Party"
        style={
          {
            '--tile': `${layout.tile}px`,
            '--pic': `${layout.portrait}px`,
            '--slide': `${S.selectedSlide}px`,
          } as CSSProperties
        }
      >
        {state.hikers.map((h) => (
          <Tile
            key={h.id}
            state={state}
            hiker={h}
            selected={h.id === selectedId}
            turn={order[h.id]}
            drop={portrait.props(h.id)}
            note={drops.notes?.find((n) => n.hikerId === h.id)}
            onTap={onTap}
            onHold={onHold}
          />
        ))}
      </aside>
      {/* Gains and losses beside the tiles (42-phase-12e.md, section 1). */}
      <FrameStrips
        state={state}
        column={column}
        left={S.left + S.tileWidth + S.selectedSlide + 8}
      />
    </>
  );
});

function Tile({
  state,
  hiker: h,
  selected,
  turn,
  drop,
  note,
  onTap,
  onHold,
}: {
  state: GameState;
  hiker: Hiker;
  selected: boolean;
  turn: number | undefined;
  drop: DropProps;
  /** Why a drop couldn't be given (42-phase-12e.md, section 7). */
  note: { text: string; key: number } | undefined;
  onTap(id: HikerId, add: boolean): void;
  onHold(id: HikerId): void;
}) {
  const looks = [...thresholdLooks(h), ...timedLooks(h)];
  const tone = worstTone(looks);
  const out = h.status !== 'active';
  const bars = useMemo(() => hikerBars(state, h), [state, h]);
  const nudge = useLossCount(bars.map((b) => b.value));
  const count = usePackCount(state, h.id);
  const shaker = useRefusedShake(note?.key);
  const hold = useLongPress(() => onHold(h.id));
  const names = looks.map((l) => `${l.name}${l.short ? ` · ${l.short}` : ''}`);
  const limit = injuryLimit(state);
  // Pass and play (72, section 3.3): dimmed when not up; the other player's, named.
  // Online (87, section 6) nobody waits for a turn: only the name shows.
  const online = isOnline(state);
  const notUp = !!state.coop && !online && !out && !isUp(state, h.id);
  const owner = state.coop?.players[ownerOf(state, h.id)];
  const theirs = online
    ? !out && ownerOf(state, h.id) !== meOf(state)
    : notUp && ownerOf(state, h.id) !== playerUp(state);
  return (
    <div
      ref={shaker}
      data-not-up={notUp || undefined}
      className={styles.tile}
      data-frame={h.id}
      data-selected={selected || undefined}
      data-acted={(h.acted && !out) || undefined}
      data-out={out || undefined}
      data-nudge={nudge ? nudge % 2 : undefined}
      style={{ '--c': hikerColor(h) } as CSSProperties}
    >
      <button
        type="button"
        className={styles.hit}
        aria-pressed={selected}
        aria-label={`${h.name}${OUT_WORDS[h.status] ?? (h.acted ? ' (has acted)' : '')}${
          names.length ? `: ${names.join(', ')}` : ''
        }`}
        data-own-press=""
        {...mergeHandlers(hold, {
          onClick: (e: React.MouseEvent) => onTap(h.id, e.shiftKey || e.ctrlKey || e.metaKey),
        })}
        {...drop}
      >
        <span className={styles.pic}>
          <HikerPortrait art="list" hikerId={h.id} className={styles.face} />
          {h.injuries > 0 && (
            <InjuryDiamonds
              className={styles.injuries}
              taken={h.injuries}
              limit={h.injuries}
              size={8}
              title={`Injuries: ${h.injuries} of ${limit}`}
            />
          )}
          {h.acted && !out && (
            <span className={styles.check} aria-hidden="true">
              <Icon name="check" size={13} strokeWidth={3} />
            </span>
          )}
        </span>
        <span className={styles.bars}>
          {bars.map((b, i) => (
            <StripBar
              key={b.stat}
              stat={b.stat}
              value={b.value}
              max={b.max}
              past={(bars.length - 1 - i) * 12 + 12}
              luck={b.luck}
            />
          ))}
        </span>
        {out && OUT_RIBBON[h.status] && (
          <span className={styles.ribbon}>{OUT_RIBBON[h.status]}</span>
        )}
        {theirs && owner && (
          <span
            className={styles.ribbon}
            data-theirs=""
            style={{
              background: playerColor(owner.colorId).shade,
              color: playerColor(owner.colorId).light ? '#2b2520' : '#ffffff',
            }}
          >
            {online ? owner.name.toUpperCase() : theirHikerLabel(state, h)}
          </span>
        )}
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
        <PackBadge count={count} className={styles.packBadge} />
      </button>
      {note && (
        <span key={note.key} className={styles.dropNote} role="status">
          {note.text}
        </span>
      )}
    </div>
  );
}

/**
 * An upright bar, filled from the bottom. When it changes, it jumps, a pale
 * ghost of the old amount drains after it, and the change floats up beside
 * the tile (`past`: how far right of the bar, so it clears the tile).
 */
function StripBar({
  stat,
  value,
  max,
  past,
  luck,
}: {
  stat: BarStat;
  value: number;
  max: number;
  past: number;
  /** Morale's Luck, when a trait bends it (Rotten). */
  luck?: number | undefined;
}) {
  const shown = useBarChange(value);
  const pct = (v: number) => `${Math.max(0, Math.min(100, (v / max) * 100))}%`;
  const meta = STAT_META[stat];
  return (
    <span
      className={styles.bar}
      data-stat={stat}
      data-penalty={barPenalty(stat, value, luck) || undefined}
      role="img"
      aria-label={`${meta.label} ${value}/${max}`}
    >
      <span className={styles.track}>
        <i className={styles.ghost} style={{ height: pct(shown.ghost) }} />
        <i className={styles.fill} style={{ height: pct(value) }} />
      </span>
      {shown.floats.map((f) => (
        <span
          key={f.id}
          className={styles.float}
          data-up={f.up || undefined}
          style={{ left: `calc(100% + ${past}px)` }}
          aria-hidden="true"
        >
          {f.text}
        </span>
      ))}
    </span>
  );
}
