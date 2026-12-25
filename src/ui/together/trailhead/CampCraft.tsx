/**
 * The camp kitchen and the workbench (87-online-co-op.md, section 2.3;
 * mock-ups 87-lobby-kitchen.png and 87-lobby-bench.png): the recipes for
 * what this pass has seen in the Gallery, and making one from the pouch at
 * any Quality. It stays at the Trailhead.
 */
import { useState } from 'react';
import { ASSETS } from '../../../config/assets';
import { RESOURCES } from '../../../content/resources';
import type { ItemDef } from '../../../engine/effects';
import { fullCounters } from '../../../engine/items/make';
import type { Quality } from '../../../engine/items/quality';
import type { RecipePart } from '../../../engine/items/recipe';
import { itemText } from '../../../engine/items/text';
import {
  BENCH_TYPES,
  payFor,
  qualityFor,
  recipesFor,
  type CampType,
  type Pouch,
} from '../../../net/campCraft';
import type { Camp } from '../../../net/campRoom';
import { CampWindow, Diamonds } from './CampWindow';
import {
  alwaysQ,
  CAMP_WORDS,
  countLine,
  craftOnly,
  kindLine,
  makeAt,
  moreToFind,
  partWords,
  roman,
} from './trailheadWords';
import styles from './CampWindow.module.css';

const W = CAMP_WORDS.craft;
const QUALITIES: readonly Quality[] = [1, 2, 3, 4, 5];

/** The pouch's finds in a row. */
export function Finds({ pouch }: { pouch: Pouch }) {
  const have = RESOURCES.filter((r) => pouch.finds[r.id]);
  return (
    <>
      {have.map((r) => (
        <span key={r.id} className={styles.it} title={r.name}>
          <img src={ASSETS.resourceTrim(r.id)} alt={r.name} draggable={false} />
          {pouch.finds[r.id]}
        </span>
      ))}
    </>
  );
}

/** One part of the recipe: what the pouch has of it, or what will do. */
function PartChip({ part, pouch, short }: { part: RecipePart; pouch: Pouch; short: boolean }) {
  const [id] = part.ids ?? [];
  if (id && part.ids?.length === 1) {
    const have = Math.min(part.n, pouch.finds[id] ?? 0);
    const r = RESOURCES.find((x) => x.id === id);
    return (
      <span className={styles.chip} data-short={have < part.n || undefined}>
        <img src={ASSETS.resourceTrim(id)} alt="" draggable={false} />
        {`${have}/${part.n}`} <small>{r?.name.toUpperCase()}</small>
      </span>
    );
  }
  return (
    <span className={styles.chip} data-any="" data-short={short || undefined}>
      {partWords(part)}
    </span>
  );
}

export function CampCraft({
  camp,
  at,
  seenItems,
  all,
  onClose,
}: {
  camp: Camp;
  at: 'kitchen' | 'bench';
  seenItems: readonly string[];
  /** Where debug shows everything. */
  all: boolean;
  onClose(): void;
}) {
  const food = at === 'kitchen';
  const [tab, setTab] = useState<CampType>(food ? 'food' : 'tool');
  const [picked, setPicked] = useState<Partial<Record<CampType, string>>>({});
  const [quality, setQuality] = useState<Quality>(3);
  const { seen, hidden } = recipesFor(tab, seenItems, all);
  const { pouch } = camp;
  const can = (def: ItemDef) => !!def.recipe && !!payFor(pouch.finds, def.recipe);
  // The one picked, or the first that can be made as the window opens.
  const [first] = useState(() => new Map<CampType, string>());
  if (!first.has(tab)) first.set(tab, (seen.find(can) ?? seen[0])?.id ?? '');
  const now = seen.find((d) => d.id === (picked[tab] ?? first.get(tab)));
  return (
    <CampWindow title={food ? W.kitchen : W.bench} wide onClose={onClose}>
      {!food && (
        <div className={styles.row} role="tablist">
          {BENCH_TYPES.map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={t === tab}
              className={styles.btn}
              data-on={t === tab || undefined}
              data-sound="ui.click"
              onClick={() => setTab(t)}
            >
              {W.tabs[t]}
            </button>
          ))}
        </div>
      )}
      <div className={styles.pouchline}>
        <b>{W.pouch}</b>
        {RESOURCES.some((r) => pouch.finds[r.id]) ? (
          <Finds pouch={pouch} />
        ) : (
          <span className={styles.none}>{W.empty}</span>
        )}
      </div>
      {seen.length ? (
        <div className={styles.craft}>
          <div className={styles.grid}>
            {seen.map((d) => (
              <button
                key={d.id}
                type="button"
                className={styles.square}
                data-on={d === now || undefined}
                data-can={can(d) || undefined}
                aria-pressed={d === now}
                title={d.name}
                data-sound="ui.click"
                onClick={() => setPicked((p) => ({ ...p, [tab]: d.id }))}
              >
                <img src={ASSETS.itemArt(d.art ?? d.id)} alt={d.name} loading="lazy" />
                <i>{roman(d.tier)}</i>
              </button>
            ))}
            {Array.from({ length: hidden }, (_, i) => (
              <span key={i} className={styles.square} data-locked="">
                ?
              </span>
            ))}
          </div>
          {now && (
            <Detail
              key={now.id}
              def={now}
              pouch={pouch}
              quality={quality}
              onQuality={setQuality}
              onMake={() => camp.make(now.id, qualityFor(now, quality))}
            />
          )}
        </div>
      ) : (
        <p className={styles.words}>{W.none}</p>
      )}
      <p className={styles.words}>
        {hidden > 0 && seen.length > 0 && `${moreToFind(hidden)} `}
        <em>{craftOnly(food)}</em>
      </p>
    </CampWindow>
  );
}

/** The picked item: its art, what it does at this Quality, and what it takes. */
function Detail({
  def,
  pouch,
  quality,
  onQuality,
  onMake,
}: {
  def: ItemDef;
  pouch: Pouch;
  quality: Quality;
  onQuality(q: Quality): void;
  onMake(): void;
}) {
  const q = qualityFor(def, quality);
  const fixed = def.fixedQuality !== undefined;
  const able = !!def.recipe && !!payFor(pouch.finds, def.recipe);
  const count = countLine(fullCounters(def, q));
  return (
    <div className={styles.detail}>
      <div className={styles.head}>
        <span className={styles.big}>
          <img src={ASSETS.itemArt(def.art ?? def.id)} alt="" draggable={false} />
        </span>
        <div>
          <h3>{def.name.toUpperCase()}</h3>
          <small>{kindLine(def)}</small>
          {count && <small>{count}</small>}
        </div>
      </div>
      <h4>
        {W.quality} {fixed && <small>{alwaysQ(q)}</small>}
      </h4>
      <div className={styles.qualities} role="radiogroup" aria-label={W.quality}>
        {QUALITIES.map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={n === q}
            aria-label={`${W.quality} ${n}`}
            className={styles.btn}
            data-on={n === q || undefined}
            disabled={fixed}
            data-sound="ui.click"
            onClick={() => onQuality(n)}
          >
            <Diamonds q={n} />
          </button>
        ))}
      </div>
      <p className={styles.text}>{itemText(def, q)}</p>
      <h4>{W.recipe}</h4>
      <div className={styles.row}>
        {def.recipe?.map((part, i) => (
          <PartChip key={i} part={part} pouch={pouch} short={!able} />
        ))}
      </div>
      <button
        type="button"
        className={`${styles.btn} ${styles.make}`}
        disabled={!able}
        data-sound="none"
        onClick={onMake}
      >
        {able ? makeAt(def, q) : W.short}
      </button>
    </div>
  );
}
