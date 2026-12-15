/**
 * Black Diamond's party injuries on the trail (59-injuries-slots-and-black-
 * diamond.md, section 3; mock-up `party-injuries.png`): a dark plate at the
 * top, right of the day strip, reading `PARTY` / `INJURIES`, with a slot for
 * each injury the party can share.
 *
 * - An empty slot is a dark recess; a filled one is red with a white cross.
 * - **Filling:** with the injury flash, the hurt hiker's portrait chip flies
 *   from their party frame to the slot along a dashed red line; the slot then
 *   stamps red, and a gold tag says `{NAME} HURT · 1 SLOT LEFT`. Until then
 *   the slot shows empty.
 * - **Full:** the plate's border pulses red, slowly.
 * - **Healing:** with the area banner, the freed slot sparkles and says `+1`.
 * - Hover or long-press: what the slots do.
 */
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { BALANCE } from '../../config/balance';
import type { GameState } from '../../engine';
import { partyFilled, partyInjuryRule } from '../../engine/injuries';
import { useReducedMotion } from '../app/useReducedMotion';
import { HikerPortrait } from '../hikers/HikerPortrait';
import { useTooltip } from '../layout/Tooltip';
import { useStage } from '../stage/StageContext';
import {
  landSec,
  partyInjuriesTip,
  slotsShown,
  slotTagWords,
  type InjuryGroup,
} from './injuryStrips';
import styles from './PartyInjuries.module.css';
import { fromScreenBox } from '../app/fromScreen';

const F = BALANCE.injuries.flash;
const P = BALANCE.injuries.plate;

/** The plate's tooltip: on hover, or a long-press (focus). None outside a stage. */
function usePlateTip(text: string) {
  const t = useTooltip(text, { prefer: 'below', className: styles.tip, tap: true });
  return { anchorProps: t.inline ? {} : t.anchor, floating: t.inline ? null : t.tip };
}

/** The latest slot the party got back, if any. */
function lastHeal(state: GameState) {
  for (let i = state.log.length - 1; i >= 0; i--) {
    const e = state.log[i]!;
    if (e.kind === 'partyInjuryHealed') return e;
  }
  return undefined;
}

export function PartyInjuries({
  state,
  group,
  queuedFills,
  hold,
  style,
  phone = false,
}: {
  state: GameState;
  /** The injury flash's group showing now (its chips fly here). */
  group: InjuryGroup | null;
  /** Party fills still waiting in the flash's queue. */
  queuedFills: number;
  /** A window or big screen is over the trail: the +1 waits. */
  hold: boolean;
  style?: CSSProperties;
  /** The hike's phone layout (70-phone-hike.md, section 3): an extra chip, 36 tall. */
  phone?: boolean;
}) {
  const rule = partyInjuryRule(state);
  const slots = rule?.slots ?? 0;
  const reduced = useReducedMotion();
  const fit = useStage();
  const slotEls = useRef<(HTMLSpanElement | null)[]>([]);
  const chipEls = useRef<(HTMLSpanElement | null)[]>([]);
  const lineEls = useRef<(HTMLSpanElement | null)[]>([]);
  const [landed, setLanded] = useState<string | null>(null);
  const [tagGone, setTagGone] = useState<string | null>(null);
  const tip = usePlateTip(partyInjuriesTip(slots, rule?.backEachArea ?? 1));

  const fills = group?.fills ?? 0;
  const key = group?.key ?? null;
  const flying = fills > 0 && landed !== key ? fills : 0;
  const shown = slotsShown(partyFilled(state), slots, queuedFills, flying);
  const chips = (group?.strips ?? []).filter((s) => s.party);

  // The slots stamp as the last chip lands.
  useEffect(() => {
    if (!group || !group.fills) return;
    const at = landSec(group, { staggerSec: F.staggerSec, flySec: P.flySec });
    const t = window.setTimeout(() => setLanded(group.key), at * 1000);
    return () => window.clearTimeout(t);
  }, [group]);

  // The gold tag stays a while after they land.
  useEffect(() => {
    if (!key || landed !== key) return;
    const t = window.setTimeout(() => setTagGone(key), P.tagSec * 1000);
    return () => window.clearTimeout(t);
  }, [key, landed]);

  // Each chip's path: from its hiker's frame to its slot, in stage pixels.
  useLayoutEffect(() => {
    chips.forEach((s, i) => {
      const chip = chipEls.current[i];
      const line = lineEls.current[i];
      const slot = slotEls.current[(s.party?.filled ?? 1) - 1];
      const frame = document.querySelector<HTMLElement>(`[data-frame="${s.hikerId}"]`);
      if (!chip || !line || !slot || !frame) return;
      const centre = (el: HTMLElement) => {
        const r = fromScreenBox(el.getBoundingClientRect());
        return {
          x: (r.left + r.width / 2 - fit.left) / fit.scale,
          y: (r.top + r.height / 2 - fit.top) / fit.scale,
        };
      };
      const from = centre(frame);
      const to = centre(slot);
      chip.style.setProperty('--fx', `${from.x}px`);
      chip.style.setProperty('--fy', `${from.y}px`);
      chip.style.setProperty('--tx', `${to.x}px`);
      chip.style.setProperty('--ty', `${to.y}px`);
      chip.dataset.go = '';
      line.style.left = `${from.x}px`;
      line.style.top = `${from.y}px`;
      line.style.width = `${Math.hypot(to.x - from.x, to.y - from.y)}px`;
      line.style.transform = `rotate(${Math.atan2(to.y - from.y, to.x - from.x)}rad)`;
      line.dataset.go = '';
    });
    // Measured once a group (its chips mount with it).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  // The +1, with the area banner: once the trail is free.
  const heal = lastHeal(state);
  const [healSeen, setHealSeen] = useState(() => heal?.id ?? 0);
  const healId = heal?.id;
  const healing = healId !== undefined && healId > healSeen && !hold;
  useEffect(() => {
    if (!healing || healId === undefined) return;
    const t = window.setTimeout(() => setHealSeen(healId), P.healSec * 1000);
    return () => window.clearTimeout(t);
  }, [healing, healId]);

  if (!slots) return null;
  const stampFrom = key && landed === key ? shown - fills : shown;
  const lastChip = chips.at(-1);
  const tag =
    key && landed === key && tagGone !== key && lastChip?.party
      ? slotTagWords(
          state.hikers.find((h) => h.id === lastChip.hikerId)?.name ?? 'A hiker',
          lastChip.party.slots - lastChip.party.filled,
        )
      : null;
  // The timings, on the plate and on each flight (the flights sit beside the plate, not in it).
  const timings = {
    '--fly': `${P.flySec}s`,
    '--stagger': `${F.staggerSec}s`,
    '--pulse': `${P.pulseSec}s`,
    '--heal': `${P.healSec}s`,
  } as CSSProperties;
  const vars = { ...style, ...timings } as CSSProperties;

  return (
    <>
      <div
        {...tip.anchorProps}
        className={styles.plate}
        style={vars}
        data-full={shown >= slots || undefined}
        data-phone={phone || undefined}
        tabIndex={0}
        aria-label={`Party injuries: ${shown} of ${slots}. ${partyInjuriesTip(slots, rule?.backEachArea ?? 1)}`}
      >
        <small className={styles.label}>
          PARTY
          <br />
          INJURIES
        </small>
        {Array.from({ length: slots }, (_, i) => (
          <span
            key={i}
            ref={(el) => {
              slotEls.current[i] = el;
            }}
            className={styles.slot}
            data-on={i < shown || undefined}
            data-stamp={(i < shown && i >= stampFrom && !reduced) || undefined}
          >
            {i < shown && (
              <svg className={styles.cross} viewBox="0 0 24 24" aria-hidden="true">
                <path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z" />
              </svg>
            )}
            {healing && heal && i === heal.filled && (
              <span className={styles.heal} aria-hidden="true">
                +1
              </span>
            )}
          </span>
        ))}
        {tag && <span className={styles.tag}>{tag}</span>}
        {tip.floating}
      </div>
      {!reduced &&
        flying > 0 &&
        chips.map((s, i) => (
          <span key={s.key} className={styles.flight} style={timings} aria-hidden="true">
            <span
              ref={(el) => {
                lineEls.current[i] = el;
              }}
              className={styles.trail}
              style={{ '--i': i } as CSSProperties}
            />
            <span
              ref={(el) => {
                chipEls.current[i] = el;
              }}
              className={styles.chip}
              style={{ '--i': i } as CSSProperties}
            >
              <HikerPortrait hikerId={s.hikerId} view="face" small />
            </span>
          </span>
        ))}
    </>
  );
}
