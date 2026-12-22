/**
 * Item Types (78-the-booklet.md, section 6.1, `items`; 81, section 7): one
 * real ItemCard of each type, a tap turning it to its back (ItemBack) and
 * back again. Pointing at one, or holding it on a phone, opens the game's
 * big preview (the booklet sits inside its `PreviewLayer`).
 */
import { useState } from 'react';
import { ITEMS } from '../../../content';
import { ItemCard } from '../../items/ItemCard';
import { Previewable } from '../../preview/Previewable';
import { ItemBack } from '../../scavenge/ItemBack';
import { Board, DemoColumn, DemoLine } from './DemoParts';
import type { DemoProps } from './index';
import styles from './Demos.module.css';

/** A Tier I card of each type: a tool, clothes, food, a drink, a shelter and a trinket. */
const TYPE_CARDS = [
  { id: 'binoculars', kind: 'Tool' },
  { id: 'plainShirt', kind: 'Clothes' },
  { id: 'trailMix', kind: 'Food' },
  { id: 'waterBottle', kind: 'Drink' },
  { id: 'tent', kind: 'Shelter' },
  { id: 'fieldNotebook', kind: 'Trinket' },
] as const;

const W = 150;
const COLS = 3;
const GAP = 14;
/** The card's height at its width (the TrailMate card is 220 × 308), and the name under it. */
const H = Math.round(W * 1.4) + 22;

export function ItemsDemo({ phone }: DemoProps) {
  const [back, setBack] = useState<ReadonlySet<string>>(new Set());
  const [last, setLast] = useState<string | null>(null);
  const turn = (id: string) => {
    setLast(id);
    setBack((b) => {
      const next = new Set(b);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };
  const lastDef = last ? ITEMS[last] : undefined;
  return (
    <DemoColumn phone={phone}>
      <Board width={COLS * W + (COLS - 1) * GAP} height={2 * H + GAP} maxScale={1.3}>
        <div className={styles.cards}>
          {TYPE_CARDS.map(({ id, kind }) => {
            const def = ITEMS[id]!;
            const turned = back.has(id);
            return (
              <button
                key={id}
                type="button"
                className={styles.cardButton}
                aria-label={`${def.name}, ${kind}: ${turned ? 'back' : 'front'}`}
                aria-pressed={turned}
                onClick={() => turn(id)}
              >
                <Previewable content={turned ? null : { kind: 'item', itemId: id }}>
                  <span className={styles.cardTurn} data-back={turned || undefined}>
                    <ItemCard itemId={id} width={W} />
                    <ItemBack type={def.type} {...(def.drink ? { drink: true } : {})} width={W} />
                  </span>
                </Previewable>
                <span className={styles.cardName}>{kind.toUpperCase()}</span>
              </button>
            );
          })}
        </div>
      </Board>
      <DemoLine>
        {lastDef ? (
          <>
            <b>{lastDef.name}</b>:{' '}
            {back.has(lastDef.id)
              ? 'its back, as it lies face down in a deal.'
              : `a ${TYPE_CARDS.find((t) => t.id === lastDef.id)!.kind.toLowerCase()}.`}
          </>
        ) : (
          'Every type has its own color and back.'
        )}
      </DemoLine>
    </DemoColumn>
  );
}
