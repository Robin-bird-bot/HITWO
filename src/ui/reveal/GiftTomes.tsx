/**
 * The Woods Monster's three tomes (84-woods-monster-entrance-gift-and-song.md,
 * section 4.1): they rise in front of him one after another, each with its
 * two-line label, and the party picks one gift for everyone. The picked one
 * glides to the middle and opens with turning rays; its result line shows.
 *
 * Click or tap one, or ← → then SPACE or ENTER. Reduced motion: they fade in
 * where they stop, with no rays and no bob.
 */
import { useEffect, useState, type CSSProperties } from 'react';
import { sfx } from '../../audio/engine';
import { BALANCE } from '../../config/balance';
import type { MonsterGift } from '../../engine/types';
import { GIFT_PROMPT, giftLook, ITEM_TOMES, nextTome } from './monsterGifts';
import { VOTE } from '../online/onlineWords';
import styles from './GiftTomes.module.css';

const M = BALANCE.ui.cardReveal.monster;

export type PickStage = 'glide' | 'open' | 'result' | 'gone';

/** The tomes' centers across the stage (px). */
const CENTERS = [416, 800, 1184] as const;

/** Which rune color the item tome shows: a step every [0.3] s (still under Reduced Motion). */
function useRune(on: boolean): number {
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (!on) return;
    const id = window.setInterval(() => setStep((s) => s + 1), M.colorSec * 1000);
    return () => window.clearInterval(id);
  }, [on]);
  return step % ITEM_TOMES.length;
}

export function GiftTomes({
  gifts,
  reduced,
  picked,
  onPick,
  taps,
}: {
  gifts: readonly MonsterGift[];
  reduced: boolean;
  picked: { index: number; stage: PickStage } | null;
  onPick(index: number): void;
  /** Online: the colors of the players who tapped each (87, section 4.7). */
  taps?: readonly (readonly string[])[];
}) {
  const [chosen, setChosen] = useState<number | null>(null);
  const rune = useRune(!reduced && gifts.some((g) => g.kind === 'item'));
  const choose = (i: number | null) => {
    if (picked || i === chosen) return;
    setChosen(i);
    if (i !== null) sfx('ui.hover');
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === '`' || e.metaKey || e.ctrlKey || e.altKey) return;
      e.preventDefault();
      e.stopPropagation();
      if (picked) return;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight')
        choose(nextTome(chosen, e.key, gifts.length));
      else if ((e.key === 'Enter' || e.key === ' ') && chosen !== null && !e.repeat) onPick(chosen);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  });

  return (
    <div
      className={styles.tomes}
      data-reduced={reduced || undefined}
      role="group"
      aria-label={GIFT_PROMPT}
    >
      {gifts.map((gift, i) => {
        const look = giftLook(gift);
        const shown = gift.kind === 'item' ? ITEM_TOMES[rune]! : look;
        const mine = picked?.index === i;
        const open = mine && picked.stage !== 'glide';
        return (
          <button
            key={i}
            type="button"
            className={styles.tome}
            style={
              {
                left: CENTERS[i],
                '--tint': shown.color,
                '--delay': `${i * M.gifts.tomeGapSec}s`,
                '--rise': `${M.gifts.tomeSec}s`,
                '--glide': `${M.gifts.glideSec}s`,
                '--to-middle': `${CENTERS[1] - CENTERS[i]!}px`,
              } as CSSProperties
            }
            data-gift={gift.kind}
            data-chosen={(!picked && chosen === i) || undefined}
            data-picked={mine || undefined}
            data-open={open || undefined}
            data-out={(picked && !mine) || undefined}
            data-gone={(mine && picked.stage === 'gone') || undefined}
            disabled={!!picked}
            aria-label={`${look.label}. ${look.sub}`}
            onPointerEnter={() => choose(i)}
            onPointerLeave={() => choose(null)}
            onFocus={() => choose(i)}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onPick(i);
            }}
          >
            <span className={styles.pool} />
            <span className={styles.glow} />
            {open && !reduced && <span className={styles.rays} />}
            <span className={styles.bob} style={{ animationDelay: `${-i * 0.4}s` }}>
              <img
                className={styles.book}
                src={open ? look.open : shown.tome}
                alt=""
                draggable={false}
              />
            </span>
            <span className={styles.label}>
              {look.label}
              <small>{look.sub}</small>
            </span>
            {!picked && !!taps?.[i]?.length && (
              <span className={styles.taps} aria-hidden="true">
                {taps[i].map((color) => (
                  <i key={color} style={{ background: color }} />
                ))}
              </span>
            )}
          </button>
        );
      })}
      <p className={styles.prompt} data-out={picked ? '' : undefined}>
        {taps ? VOTE.gift : GIFT_PROMPT}
      </p>
      {picked && (picked.stage === 'result' || picked.stage === 'gone') && (
        <p
          className={styles.result}
          data-gone={picked.stage === 'gone' || undefined}
          style={{ color: giftLook(gifts[picked.index]!).color }}
          role="status"
        >
          {giftLook(gifts[picked.index]!).result}
        </p>
      )}
    </div>
  );
}
