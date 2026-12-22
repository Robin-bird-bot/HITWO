/**
 * The Resource Slots (81-booklet-second-edition.md, section 7, `slots`): one
 * item reel and one resource reel from the real packing machine (TrailMate's
 * `Reel`, on its strip or as simple reels), landing on what the machine's own
 * rolls give. SPIN spins both, and a tap on a reel spins that one. Nothing is
 * packed or kept.
 */
import { useEffect, useRef, useState } from 'react';
import { BALANCE } from '../../../config/balance';
import type { RngState } from '../../../engine';
import { seedRng } from '../../../engine/rng';
import { rollBundle, rollItem, type ReelSymbol } from '../../../packing/logic';
import { useSimpleReels } from '../../app/device';
import { useReducedMotion } from '../../app/useReducedMotion';
import type { ReelView } from '../../packing/machine';
import { TRAILMATE_SOUNDS } from '../../packing/trailmate/sounds';
import { Reel, ReelLabel } from '../../packing/trailmate/TrailMate';
import machine from '../../packing/trailmate/TrailMate.module.css';
import { reelView } from '../../packing/useDirector';
import { Board, DemoButton, DemoButtons, DemoColumn, DemoLine } from './DemoParts';
import { gotWords } from './demoWords';
import type { DemoProps } from './index';
import styles from './HikerDemos.module.css';

const A = BALANCE.packing.anim;
/** TrailMate's own reel widths: five item reels, three resource reels. */
const REELS = [
  { kind: 'item', name: 'items', left: 40, width: 126 },
  { kind: 'bundle', name: 'resources', left: 206, width: 190 },
] as const;
const BOARD = { w: 436, h: 356 };
/** Filler symbols pass at one every [72] ms, as on the machine; ticks every [55] ms. */
const CELL_MS = 72;
const TICK_MS = 55;

const roll = (rng: RngState, i: number): ReelSymbol =>
  REELS[i]!.kind === 'item' ? rollItem(rng) : rollBundle(rng);

export function SlotsDemo({ phone }: DemoProps) {
  const [rng] = useState(() => seedRng(Math.floor(Math.random() * 2 ** 31)));
  const [reels, setReels] = useState<ReelView[]>(() =>
    REELS.map((_, i) => ({
      ...reelView(true),
      shown: roll(rng, i),
      above: roll(rng, i),
      below: roll(rng, i),
    })),
  );
  const [spun, setSpun] = useState(false);
  const simple = useSimpleReels();
  const reduced = useReducedMotion();
  const ids = useRef(0);
  const timers = useRef<{ stops: number[]; tick: number | null }>({ stops: [], tick: null });
  const spinning = reels.some((r) => r.spin);

  // The ticking stops with the last reel, and when the page turns.
  useEffect(() => {
    const t = timers.current;
    if (!spinning && t.tick !== null) {
      window.clearInterval(t.tick);
      t.tick = null;
    }
  }, [spinning]);
  useEffect(() => {
    const t = timers.current;
    return () => {
      t.stops.forEach((id) => window.clearTimeout(id));
      if (t.tick !== null) window.clearInterval(t.tick);
    };
  }, []);

  /** Spins these reels, one stopping after the other, each onto the machine's own roll. */
  const spin = (which: readonly number[]) => {
    const ready = which.filter((i) => !reels[i]?.spin);
    if (!ready.length) return;
    setSpun(true);
    TRAILMATE_SOUNDS.ratchet();
    timers.current.tick ??= window.setInterval(() => TRAILMATE_SOUNDS.tick(), TICK_MS);
    ready.forEach((i, order) => {
      const ms = A.firstStopMs + order * A.bundleStopGapMs;
      const value = roll(rng, i);
      const prev = roll(rng, i);
      const cells = Math.max(4, Math.round(ms / CELL_MS));
      const list = [
        value,
        ...Array.from({ length: cells - 1 }, () => roll(rng, i)),
        reels[i]?.shown ?? roll(rng, i),
      ];
      const id = ++ids.current;
      const change = (next: Partial<ReelView>) =>
        setReels((all) => all.map((r, k) => (k === i ? { ...r, ...next } : r)));
      change({ spin: { list, prev, ms, id } });
      timers.current.stops.push(
        window.setTimeout(() => {
          TRAILMATE_SOUNDS.stop(order);
          change({ spin: null, shown: value, above: prev, below: list[1] ?? null, stopId: id });
        }, ms),
      );
    });
  };

  const landed = reels.map((r) => r.shown).filter((v): v is ReelSymbol => !!v);
  return (
    <DemoColumn phone={phone}>
      <Board width={BOARD.w} height={BOARD.h} maxScale={1.25} className={styles.slotsBoard}>
        <div className={`${machine.screen} ${styles.slotsDevice}`}>
          <div className={styles.slotsReels}>
            {REELS.map(({ name, left, width }, i) => (
              <Reel
                key={name}
                view={reels[i]!}
                i={i}
                left={left}
                width={width}
                selected={false}
                hiker={null}
                handlers={{
                  role: 'button',
                  tabIndex: 0,
                  'aria-label': `Spin the ${name} reel`,
                  onClick: () => spin([i]),
                  onKeyDown: (e) => {
                    if (e.key !== 'Enter' && e.key !== ' ') return;
                    e.preventDefault();
                    spin([i]);
                  },
                }}
                simple={simple}
                reduced={reduced}
              />
            ))}
          </div>
          <div className={`${machine.labels} ${styles.slotsLabels}`}>
            {REELS.map(({ name, left, width }, i) => (
              <ReelLabel key={name} view={reels[i]!} left={left} width={width} />
            ))}
          </div>
        </div>
      </Board>
      <DemoLine>
        {spinning ? 'Scanning…' : spun ? gotWords(landed) : 'An item reel, and a resource reel.'}
      </DemoLine>
      <DemoButtons>
        <DemoButton main disabled={spinning} onClick={() => spin([0, 1])}>
          SPIN
        </DemoButton>
      </DemoButtons>
    </DemoColumn>
  );
}
