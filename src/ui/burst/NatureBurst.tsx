/**
 * Draws the burst into nature (`burstPlan.ts`) over the map: the hiker's
 * token vanishes in a puff of leaves, petals and sprouts (the GPS greens,
 * the petals in the biome's flower color), the bits fly to the Abundance bar,
 * which steps up with a +4, and the hiker forms again from a swirl of leaves.
 *
 * Reduced motion: each token fades out and in, and the bar steps up. Lighter
 * effects: fewer bits. The bits move by the browser's own animations
 * (transform and opacity), so nothing re-renders as they fly.
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { sfx } from '../../audio/engine';
import { BALANCE } from '../../config/balance';
import type { BiomeId } from '../../engine/types';
import { useLighter } from '../app/device';
import { boxOf, type Box } from '../app/fromScreen';
import { useReducedMotion } from '../app/useReducedMotion';
import { PALETTES, paletteFor } from '../map/illustrated/land/palette';
import { holdAbundance } from '../panels/shownAbundance';
import { useStage } from '../stage/StageContext';
import { bitKinds, burstEnds, burstPlan, type BitKind, type MonsterTook } from './burstPlan';
import styles from './NatureBurst.module.css';

const B = BALANCE.woodsMonster.burst;
const GREENS = ['#7F9D62', '#BAC995', '#5C7A46', '#94B173'] as const;

/** A bit's pixels (4 stage px each): `x` its color, `o` a darker one. */
const SHAPES: Readonly<Record<BitKind, readonly string[]>> = {
  leaf: ['..xx', '.xxx', 'xxo.', 'oo..'],
  petal: ['.xx.', 'xxxx', '.xx.'],
  sprout: ['x.x', 'xxx', '.o.', '.o.'],
};

function bitSvg(kind: BitKind, color: string): string {
  const rows = SHAPES[kind];
  const rects = rows.flatMap((row, y) =>
    [...row].flatMap((c, x) =>
      c === '.'
        ? []
        : [
            `<rect x="${x}" y="${y}" width="1" height="1" fill="${c === 'x' ? color : '#3C4E2F'}"/>`,
          ],
    ),
  );
  const w = rows[0]!.length;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${rows.length}" width="${w * 4}" height="${rows.length * 4}" shape-rendering="crispEdges">${rects.join('')}</svg>`;
}

/** The bar on screen (the top bar's, the pill's or the phone's). */
const abundanceBar = () => document.querySelector('[role="meter"][aria-label="Abundance"]');

export function NatureBurst({
  took,
  biome,
  onDone,
}: {
  took: MonsterTook;
  biome: BiomeId;
  onDone(): void;
}) {
  const reduced = useReducedMotion();
  const light = useLighter();
  const fit = useStage();
  const root = useRef<HTMLDivElement>(null);
  const [gained, setGained] = useState<{ key: number; gave: number; x: number; y: number } | null>(
    null,
  );
  const latest = useRef({ onDone, fit });
  useLayoutEffect(() => {
    latest.current = { onDone, fit };
  });

  // The bar waits where it was before the first paint.
  useLayoutEffect(() => {
    holdAbundance(took.from);
    return () => holdAbundance(null);
  }, [took]);

  useEffect(() => {
    const plan = burstPlan(took);
    const timers: number[] = [];
    const running: Animation[] = [];
    // real time: the map's own, with no game clock.
    const at = (sec: number, fn: () => void) => timers.push(window.setTimeout(fn, sec * 1000));
    const center = (box: Box | null) => {
      const stage = boxOf(root.current);
      const s = latest.current.fit.scale || 1;
      return box && stage
        ? {
            x: (box.left + box.width / 2 - stage.left) / s,
            y: (box.top + box.height / 2 - stage.top) / s,
          }
        : null;
    };
    const flowers = PALETTES[paletteFor(biome)].flowers;
    const petals = flowers.length ? flowers : ['#E9B44C'];

    /** Puts the bits of one burst on screen, each with its own way to go. */
    const spray = (
      kinds: readonly BitKind[],
      from: { x: number; y: number },
      frames: (i: number) => { frames: Keyframe[]; options: KeyframeAnimationOptions },
    ) => {
      const el = root.current;
      if (!el) return;
      kinds.forEach((kind, i) => {
        const bit = document.createElement('span');
        bit.className = styles.bit ?? '';
        bit.style.left = `${from.x}px`;
        bit.style.top = `${from.y}px`;
        bit.innerHTML = bitSvg(
          kind,
          kind === 'petal' ? petals[i % petals.length]! : GREENS[i % GREENS.length]!,
        );
        el.append(bit);
        const go = frames(i);
        const a = bit.animate(go.frames, { fill: 'both', ...go.options });
        running.push(a);
        a.onfinish = () => bit.remove();
      });
    };

    plan.forEach((turn, i) => {
      at(turn.at, () => {
        const token = document.querySelector<HTMLElement>(
          `[data-token="${CSS.escape(turn.hikerId)}"]`,
        );
        const backAt = B.backSec / (B.backSec + B.formSec);
        if (token)
          running.push(
            token.animate(
              reduced
                ? [
                    { opacity: 1 },
                    { opacity: 0, offset: 0.3 },
                    { opacity: 0, offset: backAt },
                    { opacity: 1 },
                  ]
                : [
                    { opacity: 1, scale: '1' },
                    { opacity: 0, scale: '1.35', offset: 0.08 },
                    { opacity: 0, scale: '0.6', offset: backAt },
                    { opacity: 1, scale: '1' },
                  ],
              { duration: (B.backSec + B.formSec) * 1000, easing: 'ease-out' },
            ),
          );
        const from = center(token ? boxOf(token) : null);
        if (reduced || !from) return;
        sfx('dodge.crumbs');
        const to = center(boxOf(abundanceBar())) ?? { x: from.x, y: -40 };
        const count = light ? B.bitsLighter : B.bits;
        const total = B.outSec + B.flySec;
        spray(bitKinds(count), from, (k) => {
          const angle = (k / count) * Math.PI * 2 + (k % 3) * 0.4;
          const far = 46 + ((k * 37) % 60);
          const out = { x: Math.cos(angle) * far, y: Math.sin(angle) * far - 14 };
          const spin = ((k * 97) % 360) - 180;
          return {
            frames: [
              { transform: 'translate(-50%, -50%) rotate(0deg) scale(0.4)', opacity: 1 },
              {
                transform: `translate(calc(-50% + ${out.x}px), calc(-50% + ${out.y}px)) rotate(${spin}deg) scale(1)`,
                opacity: 1,
                offset: B.outSec / total,
                easing: 'cubic-bezier(0.5, 0, 0.9, 0.6)',
              },
              {
                transform: `translate(calc(-50% + ${to.x - from.x}px), calc(-50% + ${to.y - from.y}px)) rotate(${spin * 2}deg) scale(0.6)`,
                opacity: 0.9,
              },
            ],
            options: {
              duration: (total - 0.12 + (k % 6) * 0.024) * 1000,
              easing: 'cubic-bezier(0.2, 0.7, 0.4, 1)',
            },
          };
        });
      });
      at(turn.lands, () => {
        holdAbundance(turn.level);
        if (turn.gave <= 0) return;
        sfx('res.fiber');
        const bar = center(boxOf(abundanceBar()));
        if (bar) setGained({ key: i, gave: turn.gave, x: bar.x, y: bar.y });
      });
      // They come back from a swirl of leaves.
      if (!reduced)
        at(turn.at + B.backSec - 0.25, () => {
          const token = document.querySelector(`[data-token="${CSS.escape(turn.hikerId)}"]`);
          const here = center(token ? boxOf(token) : null);
          if (!here) return;
          const count = light ? 5 : 9;
          spray(
            Array.from({ length: count }, () => 'leaf' as const),
            here,
            (k) => {
              const a = (k / count) * 360;
              const swirl = (turnDeg: number, r: number, scale: number) =>
                `translate(-50%, -50%) rotate(${turnDeg}deg) translateX(${r}px) scale(${scale})`;
              return {
                frames: [
                  { transform: swirl(a, 74, 0.6), opacity: 0 },
                  { transform: swirl(a + 150, 44, 1), opacity: 1, offset: 0.45 },
                  { transform: swirl(a + 330, 6, 0.4), opacity: 0 },
                ],
                options: { duration: (0.25 + B.formSec) * 1000, easing: 'ease-in-out' },
              };
            },
          );
        });
    });
    at(burstEnds(plan), () => latest.current.onDone());
    return () => {
      timers.forEach((id) => window.clearTimeout(id));
      running.forEach((a) => a.cancel());
    };
    // One event, played once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [took]);

  return (
    <div ref={root} className={styles.root} data-nature-burst="" aria-hidden="true">
      {gained && (
        <span key={gained.key} className={styles.gain} style={{ left: gained.x, top: gained.y }}>
          +{gained.gave}
        </span>
      )}
    </div>
  );
}
