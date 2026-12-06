/**
 * Small boxes shown under the action grid: the Sleep, Keep Watch and Tend
 * confirms. (Who comes along for Move All is picked in the move pop-up.)
 */
import { useEffect, useRef } from 'react';
import { BALANCE } from '../../config/balance';
import styles from './TurnExtras.module.css';

interface SleepConfirmProps {
  name: string;
  gain: number;
  from: number;
  to: number;
  onConfirm(): void;
  onCancel(): void;
}

export function SleepConfirm({ name, gain, from, to, onConfirm, onCancel }: SleepConfirmProps) {
  const confirmRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    confirmRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCancel]);

  return (
    <div className={styles.box} data-tut="confirm">
      <span className={styles.kicker}>
        {gain > 0 ? `SLEEP · +${gain} ENERGY` : 'SLEEP · NO ENERGY LOST'}
      </span>
      <span className={styles.text}>
        {gain > 0 ? (
          <>
            {name} sleeps for the night: Energy {from} → <b>{to}</b>.
          </>
        ) : (
          <>
            {name} sleeps for the night and keeps <b>{from}</b> Energy. A shelter gives Energy.
          </>
        )}{' '}
        A night without sleep costs {BALANCE.night.noSleepEnergy} Energy.
      </span>
      <div className={styles.buttons}>
        <button type="button" className={styles.cancel} onClick={onCancel}>
          Cancel
        </button>
        <button ref={confirmRef} type="button" className={styles.confirm} onClick={onConfirm}>
          Sleep
        </button>
      </div>
    </div>
  );
}

/** Tactical (Phase 10a): this hiker picks a tile ahead to see, at the start of the biome. */
export function TacticalPick({ name, onSkip }: { name: string; onSkip(): void }) {
  return (
    <div className={styles.box}>
      <span className={styles.kicker}>TACTICAL · {name.toUpperCase()}</span>
      <span className={styles.text}>
        Pick a tile on the map. Its nodes and card show for the rest of this biome.
      </span>
      <div className={styles.buttons}>
        <button type="button" className={styles.cancel} onClick={onSkip}>
          Skip
        </button>
      </div>
    </div>
  );
}

interface WatchConfirmProps {
  name: string;
  /** Everyone else on the tile, who'll be safe too. */
  others: string[];
  /** What the night without sleep costs. */
  noSleep: number;
  onConfirm(): void;
  onCancel(): void;
}

/** Keep Watch: who it keeps safe, and that the watcher doesn't sleep. */
export function WatchConfirm({ name, others, noSleep, onConfirm, onCancel }: WatchConfirmProps) {
  const confirmRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    confirmRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCancel]);

  // "Ash is", "Ash and Birch are", "Ash, Birch and Cedar are".
  const all = [name, ...others];
  const who =
    all.length === 1 ? `${name} is` : `${all.slice(0, -1).join(', ')} and ${all.at(-1)} are`;
  return (
    <div className={styles.box} data-tut="confirm">
      <span className={styles.kicker}>KEEP WATCH · SAFE TONIGHT</span>
      <span className={styles.text}>
        {name} keeps watch tonight. {who} safe from the night event. {name} won’t sleep, so the
        night costs {noSleep} Energy.
      </span>
      <div className={styles.buttons}>
        <button type="button" className={styles.cancel} onClick={onCancel}>
          Cancel
        </button>
        <button ref={confirmRef} type="button" className={styles.confirm} onClick={onConfirm}>
          Keep Watch
        </button>
      </div>
    </div>
  );
}

interface FireConfirmProps {
  name: string;
  /** The others sitting by the fire on this tile already. */
  sitting: readonly string[];
  /** Morale they'd gain: when someone's already there, or with a Substitute Friend. */
  morale: number;
  onConfirm(): void;
  onCancel(): void;
}

/** Sit by the Fire (39-phase-12c.md, section 22): no cost, but it uses the action. */
export function FireConfirm({ name, sitting, morale, onConfirm, onCancel }: FireConfirmProps) {
  const confirmRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    confirmRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCancel]);

  const with_ = sitting.length
    ? `${sitting.join(' and ')} ${sitting.length === 1 ? 'is' : 'are'} there already: ${
        sitting.length === 1 ? 'both' : 'everyone sitting'
      } gain ${morale} Morale.`
    : morale
      ? `${name} gains ${morale} Morale even alone.`
      : `When someone joins ${name} this phase, they both gain Morale.`;
  return (
    <div className={styles.box} data-tut="confirm">
      <span className={styles.kicker}>SIT BY THE FIRE · USES THE ACTION</span>
      <span className={styles.text}>
        {name} sits by the fire. {with_}
      </span>
      <div className={styles.buttons}>
        <button type="button" className={styles.cancel} onClick={onCancel}>
          Cancel
        </button>
        <button ref={confirmRef} type="button" className={styles.confirm} onClick={onConfirm}>
          Sit by the Fire
        </button>
      </div>
    </div>
  );
}

interface TendConfirmProps {
  name: string;
  /** Abundance now, and after Tend. */
  from: number;
  to: number;
  /** Tend's Energy cost. */
  energy: number;
  onConfirm(): void;
  onCancel(): void;
}

/** Tend: raise the biome's Abundance, for 1 Energy (29-core-loop.md, section 1). */
export function TendConfirm({ name, from, to, energy, onConfirm, onCancel }: TendConfirmProps) {
  const confirmRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    confirmRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCancel]);

  return (
    <div className={styles.box} data-tut="confirm">
      <span className={styles.kicker}>
        TEND · +{to - from} ABUNDANCE · −{energy} ENERGY
      </span>
      <span className={styles.text}>
        {name} tends the land: Abundance {from} → <b>{to}</b>.
      </span>
      <div className={styles.buttons}>
        <button type="button" className={styles.cancel} onClick={onCancel}>
          Cancel
        </button>
        <button ref={confirmRef} type="button" className={styles.confirm} onClick={onConfirm}>
          Tend
        </button>
      </div>
    </div>
  );
}

const GROUP_WORD = {
  move: 'MOVE',
  scavenge: 'SCAVENGE',
  tend: 'TEND',
  sleep: 'SLEEP',
  watch: 'KEEP WATCH',
} as const;

interface GroupConfirmProps {
  kind: keyof typeof GROUP_WORD;
  /** The hikers' names, in turn order. */
  names: string[];
  /** Move: the tile, once it's picked (until then, it asks for one). */
  where?: string;
  onGo(): void;
  onCancel(): void;
}

/** Multi-select (Nov 14 update): one action for the group, each hiker in turn. */
export function GroupConfirm({ kind, names, where, onGo, onCancel }: GroupConfirmProps) {
  const goRef = useRef<HTMLButtonElement>(null);
  const cancelRef = useRef(onCancel);
  const ready = kind !== 'move' || !!where;
  useEffect(() => {
    cancelRef.current = onCancel;
  });
  // Go takes the focus once it shows, not again on every redraw.
  useEffect(() => {
    if (ready) goRef.current?.focus();
  }, [ready]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') cancelRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className={styles.box} data-tut="confirm">
      <span className={styles.kicker}>
        {GROUP_WORD[kind]} · {names.length} HIKERS
      </span>
      <span className={styles.text}>
        {kind === 'move' && !where
          ? 'Pick a tile on the map (or drag one of them there).'
          : `${kind === 'move' ? `To ${where}. ` : ''}One after another: ${names.join(', then ')}.${
              kind === 'move' ? ' Each pays their own way.' : ''
            }`}
      </span>
      <div className={styles.buttons}>
        <button type="button" className={styles.cancel} onClick={onCancel}>
          Cancel
        </button>
        {ready && (
          <button ref={goRef} type="button" className={styles.confirm} onClick={onGo}>
            Go
          </button>
        )}
      </div>
    </div>
  );
}

/** A grouped move: this hiker couldn't reach the tile, so they pick their own, or skip. */
export function GroupOwnTile({ name, onSkip }: { name: string; onSkip(): void }) {
  return (
    <div className={styles.box}>
      <span className={styles.kicker}>{name.toUpperCase()}’S TURN</span>
      <span className={styles.text}>
        {name} can’t reach that tile. Pick another tile for {name}, or skip.
      </span>
      <div className={styles.buttons}>
        <button type="button" className={styles.cancel} onClick={onSkip}>
          Skip {name}
        </button>
      </div>
    </div>
  );
}
