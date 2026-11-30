/**
 * The night event window (docs/mockups/NightEvent.dc.html): a small side
 * window beside the right-hand panel. It doesn't dim or blur the map, it can
 * be shrunk with − and moved by its ribbon, and OK closes it.
 *
 * From the top: the midnight-blue ribbon, the creature's art and name, one
 * line for each hiker hit (portrait, sentence, result chip), and who was safe.
 *
 * An event that mixed up a hiker's resources (39-phase-12c.md, #20): its
 * chip opens what changed, before and after, side by side.
 */
import { useOpenSound } from '../../audio/uiSounds';
import { colorOfHiker } from '../app/hikerLook';
import { useEffect, useRef, useState } from 'react';
import { ASSETS } from '../../config/assets';
import { NIGHT_CREATURE_BY_ID } from '../../content/nightEvents';
import type { GameEvent, GameState, ResourceId } from '../../engine';
import { RESOURCE_BY_ID } from '../../content/resources';
import { Icon } from '../icons/Icon';
import { useDraggable } from '../windows/useDraggable';
import { safeLines, swapsOf } from './nightLines';
import styles from './NightEventWindow.module.css';
import { HikerPortrait } from '../hikers/HikerPortrait';

const SAFE_ICON = { watch: 'eye', shelter: 'tent', lamp: 'flame', item: 'shield' } as const;

export type NightEventShown = Extract<GameEvent, { kind: 'nightEvent' }>;

export function NightEventWindow({
  state,
  event,
  onClose,
}: {
  state: GameState;
  event: NightEventShown;
  onClose(): void;
}) {
  // Something was lost or hurt (the window only opens when the event hit someone).
  useOpenSound(null, 'night.bad');
  const [small, setSmall] = useState(false);
  const ok = useRef<HTMLButtonElement>(null);
  const { ref, windowProps, translate } = useDraggable<HTMLElement>('nightEvent');
  useEffect(() => ok.current?.focus({ preventScroll: true }), []);
  const creature = NIGHT_CREATURE_BY_ID[event.creatureId];
  const name = creature?.name ?? event.creatureId;
  const hikerName = (id: string) => state.hikers.find((h) => h.id === id)?.name ?? id;
  const [opened, setOpened] = useState<string | null>(null);

  return (
    <aside
      ref={ref}
      className={styles.window}
      style={{ translate }}
      role="dialog"
      aria-label={`Night event: ${name}`}
      data-small={small}
      onKeyDown={(e) => {
        if (e.key === 'Escape') onClose();
      }}
      {...windowProps}
    >
      <header
        className={styles.ribbon}
        data-drag-handle=""
        title="Drag to move. Double-click to put it back."
      >
        <Icon name="moon" size={15} strokeWidth={2.5} />
        <span className={styles.kicker}>NIGHT EVENT</span>
        <span className={styles.day}>DAY {event.day}</span>
        <button
          type="button"
          className={styles.toggle}
          onClick={() => setSmall((s) => !s)}
          aria-expanded={!small}
          aria-label={small ? 'Show the night event' : 'Shrink the night event'}
          title={small ? 'Show' : 'Shrink'}
        >
          {small ? '+' : '−'}
        </button>
      </header>
      {!small && (
        <>
          <div className={styles.banner}>
            <img src={ASSETS.nightEvent(event.creatureId)} alt="" draggable={false} />
            <span className={styles.fade} />
            <h2 className={styles.name}>{name.toUpperCase()}</h2>
          </div>
          <div className={styles.body}>
            {event.hits.map((hit) => {
              const swap = swapsOf(state, event, hit.hikerId);
              const open = swap && opened === hit.hikerId;
              return (
                <div key={hit.hikerId} className={styles.row}>
                  <HikerPortrait
                    hikerId={hit.hikerId}
                    className={styles.portrait}
                    style={{ boxShadow: `0 0 0 2px ${colorOfHiker(hit.hikerId)}` }}
                  />
                  <div className={styles.words}>
                    <span className={styles.line}>{hit.text}</span>
                    {swap ? (
                      <button
                        type="button"
                        className={`${styles.chip} ${styles.chipButton}`}
                        aria-expanded={!!open}
                        onClick={() => setOpened(open ? null : hit.hikerId)}
                      >
                        {hit.chip} {open ? '▴' : '▾'}
                      </button>
                    ) : (
                      <span className={styles.chip}>{hit.chip}</span>
                    )}
                    {open && <SwapView before={swap.before} after={swap.after} />}
                  </div>
                </div>
              );
            })}
            {safeLines(event.safe, hikerName).map((s) => (
              <p key={s.text} className={styles.safe}>
                <Icon name={SAFE_ICON[s.why]} size={13} strokeWidth={2} />
                {s.text}
              </p>
            ))}
            <button ref={ok} type="button" className={styles.ok} onClick={onClose}>
              OK
            </button>
          </div>
        </>
      )}
    </aside>
  );
}

/** What changed: the resources before (taken) and after (put back), side by side. */
function SwapView({ before, after }: { before: ResourceId[]; after: ResourceId[] }) {
  const icons = (ids: ResourceId[]) =>
    ids.map((id, k) => (
      <img
        key={`${id}-${k}`}
        src={ASSETS.resources[id]}
        alt={RESOURCE_BY_ID.get(id)?.name ?? id}
        title={RESOURCE_BY_ID.get(id)?.name ?? id}
      />
    ));
  return (
    <div className={styles.swap}>
      <span className={styles.swapSide}>
        <small>BEFORE</small>
        <span className={styles.swapIcons}>{icons(before)}</span>
      </span>
      <span className={styles.swapArrow} aria-hidden="true">
        →
      </span>
      <span className={styles.swapSide}>
        <small>AFTER</small>
        <span className={styles.swapIcons}>{icons(after)}</span>
      </span>
    </div>
  );
}
