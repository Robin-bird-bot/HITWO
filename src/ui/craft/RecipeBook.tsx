/**
 * The recipe book (35-ui-overhaul.md, section 6): every cost up front, like
 * Catan's building costs. Tabs: Starred, Tools, Clothes, Food, Shelters and
 * Trinkets (`book.page`).
 *
 * - A type's left page has its basic recipes, Tier I to IV, with the tiers
 *   above the crafter's faded; every tier from I up to the crafter's can be
 *   made (44-phase-12g.md, section 7.1). Trinkets have one recipe (section
 *   7.3). The right page has the blueprints this hiker knows.
 * - Each row: a star, an icon, the name and what it does, then the cost as
 *   small cards (dashed red where the party is missing one), ending READY or
 *   NEEDS 2.
 * - The Starred tab lists the starred recipes, ready ones first, then the
 *   starred resources with the node they come from.
 *
 * Read-only from the scavenge window's Looking for: rows can't be picked
 * there, but stars still work.
 */
import { useState, type CSSProperties } from 'react';
import { sfx } from '../../audio/engine';
import { ASSETS } from '../../config/assets';
import { ITEMS } from '../../content';
import { RESOURCES } from '../../content/resources';
import {
  autoPay,
  basicKey,
  blueprintKey,
  craftRecipe,
  craftSetup,
  craftTier,
  itemText,
  recipeSubs,
  spaceParts,
  stepRecipeKey,
  stepRecipesFor,
  swapRecipeKey,
  CRAFT_TYPES,
  type Action,
  type GameState,
  type Hiker,
  type ItemTypeName,
  type Recipe,
} from '../../engine';
import type { RecipePart } from '../../engine/items/recipe';
import { Icon } from '../icons/Icon';
import { TYPE_ICON, TYPE_LOOK } from '../items/itemLook';
import { PartIcon } from './PartIcon';
import { NODE_IMAGE, NODE_NAME } from '../map/looks';
import { recipeOf } from '../scavenge/needed';
import styles from './RecipeBook.module.css';

export type BookTab = 'starred' | ItemTypeName;

const TAB_NAME: Record<ItemTypeName, string> = {
  tool: 'TOOLS',
  clothes: 'CLOTHES',
  food: 'FOOD',
  shelter: 'SHELTERS',
  trinket: 'TRINKETS',
};
/** The general recipes' tiers, I–IV (37-item-tiers.md, section 4: crafting never makes a V). */
const TIERS = [1, 2, 3, 4] as const;
const ROMAN = ['I', 'II', 'III', 'IV', 'V'];

/** A row's recipe: how it's paid now (null spaces: missing), and whether it can be made. */
export interface Row {
  key: string;
  name: string;
  sub: string;
  type: ItemTypeName;
  blueprint?: string;
  parts: Recipe;
  paid: readonly boolean[];
  /** locked: above the crafter's tier (every tier from I up to it is open). */
  state: 'open' | 'locked';
}

const resourceName = (id: string) => RESOURCES.find((r) => r.id === id)?.name ?? id;

/** "Metal, Stone or Flint". */
const orList = (ids: readonly string[]) => {
  const names = ids.map(resourceName);
  return names.length > 1
    ? `${names.slice(0, -1).join(', ')} or ${names[names.length - 1]}`
    : (names[0] ?? '');
};

/** What a swap recipe's stand-ins do to Quality, at the step's level (as its words say it). */
const swapQualityWords = (q: number) =>
  q < 0 ? `${-q} Quality lower` : q > 0 ? `${q} Quality higher` : 'loses no Quality';

/**
 * A swap recipe's line (Ellie's Garbage recipe, 53-dec-7, section 1.1):
 * "Food with Metal, Stone or Flint in place of Meat, Fish or Mushroom · 2 Quality lower".
 */
function swapSub(state: GameState, hiker: Hiker, type: ItemTypeName): string {
  const subs = recipeSubs(state, hiker, type);
  if (!subs) return '';
  const what = TAB_NAME[type].charAt(0) + TAB_NAME[type].slice(1).toLowerCase();
  return `${what} with ${orList(subs.with)} in place of ${orList(subs.for)} · ${swapQualityWords(subs.quality)}`;
}

function partWords(part: RecipePart | undefined): string {
  if (!part) return '';
  if (part.ids) return part.ids.map(resourceName).join(' or ');
  if (part.nodes?.length) return `Any ${part.nodes.map((n) => NODE_NAME[n]).join(' or ')}`;
  return 'Any resource';
}

/** A recipe in words: "3 Grass, 1 Fur, 2 any". */
function recipeWords(parts: Recipe): string {
  return parts.map((p) => `${p.n} ${partWords(p)}`).join(', ');
}

function rowFor(state: GameState, hiker: Hiker, key: string): Row | null {
  const r = recipeOf(state, hiker, key);
  if (!r) return null;
  const [kind, a, b] = key.split(':');
  // A recipe a step teaches (Dec 5, Truffle Food): open whatever the crafter's tier.
  const taught = kind === 'step' ? stepRecipesFor(state, hiker).find((x) => x.id === a) : undefined;
  if (taught) {
    const parts = taught.recipe;
    return {
      key,
      name: r.name,
      sub: `${recipeWords(parts)} · Tier ${ROMAN[taught.tier - 1]} ${TAB_NAME[taught.type].toLowerCase()}, +${taught.quality} Quality`,
      type: taught.type,
      parts,
      paid: autoPay(state, hiker, parts).map((x) => !!x),
      state: 'open',
    };
  }
  // A swap recipe (Ellie's Garbage recipe): learned, so it's open, at the crafter's tier.
  if (kind === 'swap') {
    const type = a as ItemTypeName;
    return {
      key,
      name: r.name,
      sub: swapSub(state, hiker, type),
      type,
      parts: r.parts,
      paid: autoPay(state, hiker, r.parts).map((x) => !!x),
      state: 'open',
    };
  }
  const type = (kind === 'bp' ? ITEMS[a ?? '']?.type : a) as ItemTypeName;
  const tier = craftTier(state, hiker, type);
  const own = kind === 'basic' ? Number(b) : (ITEMS[a ?? '']?.tier ?? 1);
  // A starred blueprint this hiker doesn't know can't be made (yet).
  const known = kind !== 'bp' || (hiker.blueprints ?? []).includes(a ?? '');
  // Trinkets' one recipe is open whatever the crafter's tier.
  const rowState: Row['state'] =
    kind === 'basic'
      ? type !== 'trinket' && own > tier
        ? 'locked'
        : 'open'
      : !known || own > tier
        ? 'locked'
        : 'open';
  const parts =
    kind === 'basic' && rowState === 'open'
      ? (craftRecipe(state, hiker, type, undefined, own) ?? r.parts)
      : r.parts;
  const paid = autoPay(state, hiker, parts).map((s) => !!s);
  const def = kind === 'bp' ? ITEMS[a ?? ''] : undefined;
  return {
    key,
    name: r.name,
    sub: !known
      ? `${hiker.name} doesn’t know this blueprint yet`
      : rowState === 'locked'
        ? `Unlocks at crafter Tier ${ROMAN[own - 1]}`
        : def
          ? itemText(def)
          : recipeWords(parts),
    type,
    ...(def ? { blueprint: def.id } : {}),
    parts,
    paid,
    state: rowState,
  };
}

/**
 * A type's left page: its basic recipes, Tier I to IV (trinkets' one), then
 * the recipes the hiker's steps teach (Truffle Food), then a swap recipe
 * they've learned (Ellie's Garbage recipe, 53-dec-7, section 1.1).
 */
export function typePage(state: GameState, hiker: Hiker, tab: ItemTypeName): Row[] {
  return [
    ...(tab === 'trinket' ? [1] : TIERS).flatMap(
      (t) => rowFor(state, hiker, basicKey(tab, t)) ?? [],
    ),
    ...stepRecipesFor(state, hiker)
      .filter((x) => x.type === tab)
      .flatMap((x) => rowFor(state, hiker, stepRecipeKey(x.id)) ?? []),
    ...(tab === 'trinket'
      ? []
      : [rowFor(state, hiker, swapRecipeKey(tab))].flatMap((r) => r ?? [])),
  ];
}

export function RecipeBook({
  state,
  hiker,
  readOnly = false,
  picked,
  onPick,
  onDispatch,
}: {
  state: GameState;
  hiker: Hiker;
  readOnly?: boolean;
  /** The row the bench is making. */
  picked?: string | null;
  onPick?(row: { key: string; type: ItemTypeName; blueprint?: string }): void;
  /** Stars go through the game (they're saved with the hike). */
  onDispatch(action: Action): void;
}) {
  const [tab, setTab] = useState<BookTab>(state.starred?.recipes.length ? 'starred' : 'tool');
  const starredRecipes = state.starred?.recipes ?? [];
  const starredResources = state.starred?.resources ?? [];
  const star = (what: 'recipe' | 'resource', id: string, on: boolean) => {
    sfx(on ? 'ui.star' : 'ui.unstar');
    onDispatch({ type: 'star', what, id, on });
  };
  const turn = (t: BookTab) => {
    if (t === tab) return;
    sfx('book.page');
    setTab(t);
  };

  const left: Row[] =
    tab === 'starred'
      ? starredRecipes
          .flatMap((k) => rowFor(state, hiker, k) ?? [])
          .sort((a, b) => missing(a) - missing(b))
      : typePage(state, hiker, tab);
  const right: Row[] =
    tab === 'starred'
      ? []
      : (hiker.blueprints ?? [])
          .filter((id) => ITEMS[id]?.type === tab)
          .flatMap((id) => rowFor(state, hiker, blueprintKey(id)) ?? []);
  const tier = tab === 'starred' ? 0 : craftTier(state, hiker, tab);
  // Efficient Crafter II and other bonuses add flips (37-item-tiers.md, section 4).
  const flips = tab === 'starred' ? 0 : craftSetup(state, hiker, tab).flips;

  const row = (r: Row) => {
    const miss = missing(r);
    const canPick = !readOnly && r.state === 'open' && !!onPick;
    return (
      <div
        key={r.key}
        className={styles.row}
        data-state={r.state}
        data-picked={picked === r.key || undefined}
        style={{ '--tc': TYPE_LOOK[r.type].accent } as CSSProperties}
      >
        <button
          type="button"
          className={styles.star}
          aria-pressed={starredRecipes.includes(r.key)}
          aria-label={`${starredRecipes.includes(r.key) ? 'Unstar' : 'Star'} ${r.name}`}
          data-sound="none"
          onClick={() => star('recipe', r.key, !starredRecipes.includes(r.key))}
        >
          <Icon name="star" size={18} strokeWidth={2} solid={starredRecipes.includes(r.key)} />
        </button>
        <button
          type="button"
          className={styles.pick}
          disabled={!canPick}
          aria-label={`${r.name}: ${r.state === 'locked' ? 'locked' : miss ? `needs ${miss}` : 'ready'}. ${
            canPick ? 'Fill the bench' : ''
          }`}
          onClick={() =>
            canPick &&
            onPick?.({
              key: r.key,
              type: r.type,
              ...(r.blueprint ? { blueprint: r.blueprint } : {}),
            })
          }
        >
          <span className={styles.icon} data-basic={!r.blueprint || undefined}>
            {r.blueprint ? (
              <img src={ASSETS.itemArt(ITEMS[r.blueprint]?.art ?? r.blueprint)} alt="" />
            ) : (
              <Icon name={TYPE_ICON[r.type]} size={20} color="#fff" />
            )}
          </span>
          <span className={styles.words}>
            <span className={styles.name}>{r.blueprint ? r.name : r.name.toUpperCase()}</span>
            <small>{r.sub}</small>
            {r.state !== 'locked' && (
              <Tokens parts={r.parts} paid={r.paid} spread={picked === r.key} />
            )}
          </span>
          <span className={styles.status} data-ok={r.state === 'open' && !miss ? true : undefined}>
            {r.state === 'locked' ? 'LOCKED' : miss ? `NEEDS ${miss}` : '✓ READY'}
          </span>
        </button>
      </div>
    );
  };

  return (
    <div className={styles.book} data-read-only={readOnly || undefined}>
      <div className={styles.tabs} role="tablist" aria-label="Recipe book">
        {(['starred', ...CRAFT_TYPES] as BookTab[]).map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            className={styles.tab}
            aria-selected={tab === t}
            data-sound="none"
            style={{ '--tc': t === 'starred' ? '#C98D16' : TYPE_LOOK[t].accent } as CSSProperties}
            onClick={() => turn(t)}
          >
            <Icon name={t === 'starred' ? 'star' : TYPE_ICON[t]} size={14} strokeWidth={2.5} />
            {t === 'starred' ? 'STARRED' : TAB_NAME[t]}
          </button>
        ))}
      </div>
      {tab !== 'starred' && tab !== 'trinket' && !readOnly && (
        <div className={styles.tiers} aria-label={`Crafter tier ${ROMAN[tier - 1]}`}>
          {TIERS.map((t) => (
            <span key={t} data-on={t <= tier || undefined}>
              TIER {ROMAN[t - 1]}
            </span>
          ))}
        </div>
      )}
      <div className={styles.pages}>
        <div className={styles.page}>
          {tab === 'starred' ? (
            <>
              <h5>
                STARRED RECIPES <span>ready first</span>
              </h5>
              {left.length ? (
                left.map(row)
              ) : (
                <p className={styles.empty}>
                  Star a recipe with ☆ to keep it here and on the scavenge screen.
                </p>
              )}
            </>
          ) : (
            <>
              <h5>
                BASIC RECIPES <span>flip {flips}, keep 1</span>
              </h5>
              {left.map(row)}
            </>
          )}
        </div>
        <div className={styles.page}>
          {tab === 'starred' ? (
            <>
              <h5>
                STARRED RESOURCES <span>where to find them</span>
              </h5>
              {starredResources.length ? (
                starredResources.map((id) => {
                  const res = RESOURCES.find((r) => r.id === id);
                  if (!res) return null;
                  return (
                    <div key={id} className={styles.row}>
                      <button
                        type="button"
                        className={styles.star}
                        aria-pressed
                        aria-label={`Unstar ${res.name}`}
                        data-sound="none"
                        onClick={() => star('resource', id, false)}
                      >
                        <Icon name="star" size={18} strokeWidth={2} solid />
                      </button>
                      <span className={styles.pick}>
                        <span className={styles.icon}>
                          <img src={ASSETS.resources[id]} alt="" />
                        </span>
                        <span className={styles.words}>
                          <span className={styles.name}>{res.name}</span>
                          <small>
                            {NODE_NAME[res.node]} nodes · {hiker.name} has{' '}
                            {hiker.inventory.resources[id] ?? 0}
                          </small>
                        </span>
                        <img
                          className={styles.node}
                          src={NODE_IMAGE[res.node]}
                          alt={NODE_NAME[res.node]}
                        />
                      </span>
                    </div>
                  );
                })
              ) : (
                <p className={styles.empty}>
                  Star resources in the tray to save them from auto-fill and spot them while
                  scavenging.
                </p>
              )}
            </>
          ) : (
            <>
              <h5>
                BLUEPRINTS <span>you get exactly this</span>
              </h5>
              {right.length ? (
                right.map(row)
              ) : (
                <p className={styles.empty}>
                  No {TAB_NAME[tab].toLowerCase()} blueprints yet. Find them while scavenging, or
                  have someone teach you.
                </p>
              )}
            </>
          )}
        </div>
      </div>
      {readOnly && <span className={styles.readOnly}>Read only while scavenging</span>}
    </div>
  );
}

const missing = (r: Row) => r.paid.filter((p) => !p).length;

/**
 * The cost as small cards: filled where the party has it, dashed red where
 * it's missing. A slot that takes several resources shows each in turn, or
 * all of them side by side on the open row (`spread`; 39-phase-12c.md, #13).
 */
export function Tokens({
  parts,
  paid,
  spread = false,
}: {
  parts: Recipe;
  paid: readonly boolean[];
  spread?: boolean;
}) {
  const spaces = spaceParts(parts);
  return (
    <span className={styles.tokens}>
      {spaces.map((p, k) => {
        const part = parts[p];
        const many = (part?.ids?.length ?? part?.nodes?.length ?? 0) > 1;
        return (
          <span
            key={k}
            className={styles.token}
            data-missing={!paid[k] || undefined}
            data-spread={(spread && many) || undefined}
            title={partWords(part)}
          >
            <PartIcon part={part} spread={spread} />
          </span>
        );
      })}
    </span>
  );
}
