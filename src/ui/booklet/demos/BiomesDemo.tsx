/**
 * Biomes (81-booklet-second-edition.md, section 7, `biomes`): three boxes,
 * one for each part of a hike, each a biome's map picture. A tap moves its
 * box to the next biome the game can pick there (`BALANCE.run.slots`).
 * Holding BLACK DIAMOND shows the Nightmare Lands in all three.
 *
 * The pictures are the biomes' map stills (public/assets/menu/maps/), cropped
 * to the trail and made small for this page (public/assets/booklet/biomes/):
 * three full-size stills at once would be about 75 MB decoded on a phone.
 */
import { useState } from 'react';
import { asset } from '../../../config/assets';
import { BALANCE } from '../../../config/balance';
import { BIOMES } from '../../../content/biomes';
import type { BiomeId } from '../../../engine';
import { DemoButton, DemoButtons, DemoColumn } from './DemoParts';
import type { DemoProps } from './index';
import styles from './Demos.module.css';

const SLOTS = BALANCE.run.slots;
const NIGHTMARE: BiomeId = 'nightmareLands';

export function BiomesDemo({ phone }: DemoProps) {
  const [at, setAt] = useState<readonly number[]>(() => SLOTS.map(() => 0));
  const [dark, setDark] = useState(false);
  return (
    <DemoColumn phone={phone}>
      <div className={styles.biomes}>
        {SLOTS.map((row, i) => {
          const id = dark ? NIGHTMARE : row[at[i]!]!;
          return (
            <button
              key={i}
              type="button"
              className={styles.biome}
              aria-label={`Biome ${i + 1}: ${BIOMES[id].name}. See another.`}
              onClick={() => setAt((a) => a.map((n, k) => (k === i ? (n + 1) % row.length : n)))}
            >
              <b>BIOME {i + 1}</b>
              <img
                key={id}
                src={asset(`booklet/biomes/${id}.webp`)}
                alt=""
                draggable={false}
                decoding="async"
              />
              <span>{BIOMES[id].name}</span>
            </button>
          );
        })}
      </div>
      <DemoButtons>
        {/* Shown while it's held, or while the key is down. */}
        <button
          type="button"
          className={styles.button}
          data-on={dark || undefined}
          aria-pressed={dark}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            setDark(true);
          }}
          onPointerUp={() => setDark(false)}
          onPointerCancel={() => setDark(false)}
          onContextMenu={(e) => e.preventDefault()}
          onKeyDown={(e) => (e.key === ' ' || e.key === 'Enter') && setDark(true)}
          onKeyUp={() => setDark(false)}
          onBlur={() => setDark(false)}
        >
          HOLD FOR BLACK DIAMOND
        </button>
        <DemoButton onClick={() => setAt(SLOTS.map(() => 0))}>RESET</DemoButton>
      </DemoButtons>
    </DemoColumn>
  );
}
