/**
 * The night event window as a trailcam screen (48-hikers-games-and-gallery.md,
 * section 8; docs/mockups/night-event/): a small, dark side window beside the
 * right-hand panel. It doesn't dim or blur the map, it can be shrunk with −
 * and moved by its header, and OK closes it.
 *
 * From the top: ● REC, NIGHT EVENT and the day; the trailcam picture in its
 * corner marks, with the stamp (camera, temperature, moon, day and time:
 * `trailcamStamp.ts`); the creature's name; one line for each hiker hit
 * (grayscale portrait in a ring of their color, the sentence, a red chip);
 * and who was safe, gray, under a dashed line.
 *
 * An event that mixed up a hiker's resources (39-phase-12c.md, #20): its
 * chip opens what changed, before and after, side by side.
 */
import { useOpenSound } from '../../audio/uiSounds';
import { colorOfHiker } from '../app/hikerLook';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { ASSETS } from '../../config/assets';
import { NIGHT_CREATURE_BY_ID } from '../../content/nightEvents';
import type { GameEvent, GameState, ResourceId } from '../../engine';
import { RESOURCE_BY_ID } from '../../content/resources';
import { useDraggable } from '../windows/useDraggable';
import { useIsPhone } from '../app/device';
import { BALANCE } from '../../config/balance';
import { usePhoneStage, useStageSize } from '../stage/StageContext';
import { safeLines, swapsOf } from './nightLines';
import { trailcamStamp } from './trailcamStamp';
import styles from './NightEventWindow.module.css';
import { HikerPortrait } from '../hikers/HikerPortrait';

export type NightEventShown = Extract<GameEvent, { kind: 'nightEvent' }>;

/** The window's foot, above the map tools (its CSS `bottom`). */
const FOOT_PX = 96;

export function NightEventWindow({
  state,
  event,
  onClose,
}: {
  state: GameState;
  event: NightEventShown;
  onClose(): void;
}) {
  const phone = useIsPhone();
  // Something was lost or hurt (the window only opens when the event hit someone).
  useOpenSound(null, 'night.bad');
  const [small, setSmall] = useState(false);
  const ok = useRef<HTMLButtonElement>(null);
  const { ref, windowProps, translate } = useDraggable<HTMLElement>('nightEvent');
  // On the phone stage (70-phone-hike.md, section 9.2): its stage-px size, kept on the stage,
  // against its right edge, foot where it is today.
  const phoneStage = usePhoneStage();
  const stage = useStageSize();
  const edge = BALANCE.phone.layout.edgePx;
  const place = phoneStage
    ? { left: 'auto', right: edge, maxHeight: stage.height - FOOT_PX - edge }
    : undefined;
  useEffect(() => ok.current?.focus({ preventScroll: true }), []);
  const creature = NIGHT_CREATURE_BY_ID[event.creatureId];
  const name = creature?.name ?? event.creatureId;
  const hikerName = (id: string) => state.hikers.find((h) => h.id === id)?.name ?? id;
  const [opened, setOpened] = useState<string | null>(null);

  const stamp = trailcamStamp(state, event);
  const lit = Math.round(stamp.moon * 100);

  return (
    <aside
      ref={ref}
      className={styles.window}
      style={place ? { translate, ...place } : { translate }}
      role="dialog"
      aria-label={`Night event: ${name}`}
      data-small={small}
      data-short={phoneStage || undefined}
      onKeyDown={(e) => {
        if (e.key === 'Escape') onClose();
      }}
      {...windowProps}
    >
      <header
        className={styles.top}
        data-drag-handle=""
        // Not on a phone: windows don't move there (60, section 10).
        title={phone ? undefined : 'Drag to move. Double-click to put it back.'}
      >
        <span className={styles.rec}>
          <i aria-hidden="true" />
          REC
        </span>
        <span>NIGHT EVENT</span>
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
          {/* The trailcam picture, its corner marks and its stamp. */}
          <div className={styles.photo}>
            <img src={ASSETS.nightEvent(event.creatureId)} alt="" draggable={false} />
            <span className={styles.vf} aria-hidden="true" />
            <div className={styles.stamp}>
              <span>{stamp.cam}</span>
              <span>{stamp.temp}</span>
              <span
                className={styles.moon}
                role="img"
                aria-label={`The moon, ${lit}% lit`}
                style={{
                  background: `linear-gradient(90deg, #fff ${lit}%, #333 ${lit}%)`,
                }}
              />
              <span className={styles.stampRight}>
                {stamp.day}&nbsp;&nbsp;{stamp.time}
              </span>
            </div>
          </div>
          <h2 className={styles.name}>{name.toUpperCase()}</h2>
          <div className={styles.rule} aria-hidden="true" />
          <div className={styles.body}>
            {event.hits.map((hit) => {
              const swap = swapsOf(state, event, hit.hikerId);
              const open = swap && opened === hit.hikerId;
              return (
                <div key={hit.hikerId} className={styles.row}>
                  <span
                    className={styles.ring}
                    style={{ '--c': colorOfHiker(hit.hikerId) } as CSSProperties}
                  >
                    <HikerPortrait art="list" hikerId={hit.hikerId} className={styles.portrait} />
                  </span>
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
                ▸ {s.text}
              </p>
            ))}
          </div>
          {/* Always in sight, however long the lines are (spec 91, section 8). */}
          <div className={styles.foot}>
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
