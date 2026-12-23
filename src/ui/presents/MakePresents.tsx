/**
 * The PRESENTS tab (85-holiday-hikers-skill-trails.md, section 2.1): one row
 * for each Present this hiker's steps teach, by color and tier, in the
 * crafting window and at a station's Workbench.
 *
 * - **Red** takes resources of one node, and **Yellow** some of the same: the
 *   player picks which, and the one there's most of comes first.
 * - **Purple** takes all different ones: nothing to pick.
 * - **Green** takes a Present from the maker's bag and a few resources: the
 *   player picks what it's full of, and which Present.
 * - The spaces fill from the maker's own resources first, then the others' on
 *   the tile, like any craft.
 */
import { useEffect, useRef, useState } from 'react';
import { ASSETS } from '../../config/assets';
import { insideOf, presentArt, presentName, PRESENT_TYPE_NAME } from '../../content/items/presents';
import { RESOURCES } from '../../content/resources';
import {
  greenSources,
  oneNodeChoices,
  presentParts,
  presentRecipesFor,
  presentSlots,
  PRESENT_TYPES,
  sameResourceChoices,
  validateAction,
  type Action,
  type GameState,
  type Hiker,
  type NodeType,
  type PresentPicks,
  type PresentRecipe,
  type PresentTier,
  type ResourceId,
} from '../../engine';
import { tierLabel } from '../../minigames/types';
import { Icon } from '../icons/Icon';
import { ItemCard } from '../items/ItemCard';
import { TIER_LOOK, TYPE_ICON } from '../items/itemLook';
import { NODE_IMAGE, NODE_NAME } from '../map/looks';
import { Face } from '../craft/CraftWindow';
import craft from '../craft/CraftWindow.module.css';
import { costWords, qualityWords } from './presentWords';
import styles from './MakePresents.module.css';

const resName = (id: ResourceId) => RESOURCES.find((r) => r.id === id)?.name ?? id;

/** The recipes, or the Present just made. */
export function MakePresents({
  state,
  hiker,
  onDispatch,
  onDone,
  compact = false,
}: {
  state: GameState;
  hiker: Hiker;
  onDispatch(action: Action): boolean;
  onDone(): void;
  /** The station's Workbench: smaller rows. */
  compact?: boolean;
}) {
  // After making one: the log from here on says what it was.
  const [madeFrom, setMadeFrom] = useState<number | null>(null);
  const made =
    madeFrom !== null &&
    state.log.some((e) => e.id >= madeFrom && e.kind === 'wrapped' && e.hikerId === hiker.id);
  const make = (action: Action) => {
    const from = state.nextEventId;
    if (onDispatch(action)) setMadeFrom(from);
  };
  if (made) {
    return (
      <MadePresent
        hiker={hiker}
        compact={compact}
        onDone={compact ? () => setMadeFrom(null) : onDone}
      />
    );
  }
  return (
    <div className={styles.list} data-compact={compact || undefined}>
      {presentRecipesFor(state, hiker).map((r) => (
        <RecipeRow
          key={`${r.color}-${r.tier ?? 0}`}
          state={state}
          hiker={hiker}
          recipe={r}
          onMake={make}
        />
      ))}
    </div>
  );
}

function RecipeRow({
  state,
  hiker,
  recipe,
  onMake,
}: {
  state: GameState;
  hiker: Hiker;
  recipe: PresentRecipe;
  onMake(action: Action): void;
}) {
  const [picks, setPicks] = useState<PresentPicks>({});
  const { cost } = recipe;
  const found = presentParts(state, hiker, recipe, picks);
  // A pick that ran out falls back to the best there is.
  const made = found ?? presentParts(state, hiker, recipe);
  const now = made?.picks ?? {};
  const slots = made ? presentSlots(state, hiker, made.parts) : [];
  const sources = cost.kind === 'green' ? greenSources(hiker) : [];
  const source = sources.find((i) => i.uid === now.presentUid);
  const tier: PresentTier = recipe.tier ?? (source ? insideOf(source).tier : 1);
  const { resources, ...rest } = now;
  const action: Action = {
    type: 'wrapPresent',
    hikerId: hiker.id,
    color: recipe.color,
    tier,
    ...rest,
    ...(resources ? { resources: [...resources] } : {}),
  };
  const reason = validateAction(state, action);
  const chip = TIER_LOOK[tier];
  const wants = made ? wantedIcons(made.parts) : [];

  return (
    <div className={styles.row} data-ready={!reason || undefined}>
      <img
        className={styles.box}
        src={ASSETS.itemArt(presentArt({ present: { color: recipe.color, tier, quality: 3 } }))}
        alt=""
      />
      <div className={styles.what}>
        <span className={styles.name}>
          {presentName(recipe).toUpperCase()}
          <span
            className={styles.tier}
            style={{ backgroundImage: chip?.fill ?? undefined }}
            aria-label={`Tier ${tierLabel(tier)}`}
          >
            {tierLabel(tier)}
          </span>
        </span>
        <span className={styles.small}>{costWords(cost)}</span>
        <span className={styles.small}>{qualityWords(recipe)}</span>
      </div>

      <div className={styles.middle}>
        {cost.kind === 'oneNode' && (
          <NodePick
            nodes={oneNodeChoices(state, hiker, cost.n)}
            value={now.node}
            onPick={(node) => setPicks({ node })}
          />
        )}
        {cost.kind === 'same' && (
          <SamePick
            ids={sameResourceChoices(state, hiker, cost.n)}
            groups={cost.groups}
            value={now.resources ?? []}
            onPick={(resources) => setPicks({ resources })}
          />
        )}
        {cost.kind === 'green' && (
          <>
            <div className={styles.choices} role="radiogroup" aria-label="Full of">
              {PRESENT_TYPES.map((t) => (
                <button
                  key={t}
                  type="button"
                  role="radio"
                  aria-checked={(now.itemType ?? picks.itemType ?? 'food') === t}
                  className={styles.chip}
                  onClick={() => setPicks((p) => ({ ...p, itemType: t }))}
                >
                  <Icon name={TYPE_ICON[t]} size={15} /> {PRESENT_TYPE_NAME[t]}
                </button>
              ))}
            </div>
            {sources.length > 1 && (
              <div className={styles.choices} role="radiogroup" aria-label="Made from">
                {sources.map((i) => {
                  const inside = insideOf(i);
                  const words = `${presentName(inside)}, Tier ${tierLabel(inside.tier)}, Quality ${inside.quality}`;
                  return (
                    <button
                      key={i.uid}
                      type="button"
                      role="radio"
                      aria-checked={i.uid === now.presentUid}
                      aria-label={words}
                      title={words}
                      className={styles.choice}
                      onClick={() => setPicks((p) => ({ ...p, presentUid: i.uid }))}
                    >
                      <img src={ASSETS.itemArt(presentArt(i))} alt="" width={30} height={30} />
                    </button>
                  );
                })}
              </div>
            )}
          </>
        )}
        <div className={styles.spaces} aria-label="What it takes">
          {cost.kind === 'green' && (
            <span className={styles.space} data-empty={!source || undefined}>
              <img
                src={ASSETS.itemArt(presentArt(source))}
                alt={source ? presentName(insideOf(source)) : 'A Present'}
                title={source ? presentName(insideOf(source)) : 'A Present'}
                width={32}
                height={32}
              />
            </span>
          )}
          {made
            ? slots.map((slot, i) => {
                const id = slot?.resource;
                const want = wants[i];
                return (
                  <span key={i} className={styles.space} data-empty={!slot || undefined}>
                    {id ? (
                      <img src={ASSETS.resources[id]} alt={resName(id)} title={resName(id)} />
                    ) : (
                      want && <img src={want.src} alt={want.alt} title={want.alt} />
                    )}
                    {slot && slot.from !== hiker.id && (
                      <span className={styles.giver}>
                        <Face id={slot.from} size={18} />
                      </span>
                    )}
                  </span>
                );
              })
            : Array.from({ length: emptySpaces(recipe) }, (_, i) => (
                <span key={i} className={styles.space} data-empty />
              ))}
        </div>
        {reason && <span className={styles.why}>{reason}</span>}
      </div>

      <button
        type="button"
        className={styles.wrap}
        disabled={!!reason}
        title={reason ?? undefined}
        onClick={() => onMake(action)}
      >
        <Icon name="package" size={18} /> MAKE
      </button>
    </div>
  );
}

/** How many spaces a recipe has while there's nothing here to fill them. */
function emptySpaces({ cost }: PresentRecipe): number {
  switch (cost.kind) {
    case 'same':
      return cost.n * cost.groups;
    case 'green':
      return 0;
    default:
      return cost.n;
  }
}

/** What an empty space wants: its resource, or its node. */
function wantedIcons(
  parts: NonNullable<ReturnType<typeof presentParts>>['parts'],
): ({ src: string | undefined; alt: string } | undefined)[] {
  return parts.flatMap((p) => {
    const id = p.ids?.length === 1 ? p.ids[0] : undefined;
    const node = p.nodes?.[0];
    const icon = id
      ? { src: ASSETS.resources[id], alt: resName(id) }
      : node
        ? { src: NODE_IMAGE[node], alt: NODE_NAME[node] }
        : p.ids
          ? { src: ASSETS.resources[p.ids[0]!], alt: p.ids.map(resName).join(' or ') }
          : undefined;
    return Array.from({ length: p.n }, () => icon);
  });
}

function NodePick({
  nodes,
  value,
  onPick,
}: {
  nodes: readonly NodeType[];
  value: NodeType | undefined;
  onPick(node: NodeType): void;
}) {
  if (nodes.length < 2) return null;
  return (
    <div className={styles.choices} role="radiogroup" aria-label="Which type">
      {nodes.map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={n === value}
          className={styles.choice}
          title={NODE_NAME[n]}
          onClick={() => onPick(n)}
        >
          <img src={NODE_IMAGE[n]} alt={NODE_NAME[n]} width={24} height={27} />
        </button>
      ))}
    </div>
  );
}

/** Which resource (or which of each pair): the newest picks count. */
function SamePick({
  ids,
  groups,
  value,
  onPick,
}: {
  ids: readonly ResourceId[];
  groups: number;
  value: readonly ResourceId[];
  onPick(next: ResourceId[]): void;
}) {
  if (ids.length <= groups) return null;
  return (
    <div className={styles.choices} role="group" aria-label="Which resource">
      {ids.map((id) => (
        <button
          key={id}
          type="button"
          role="checkbox"
          aria-checked={value.includes(id)}
          className={styles.choice}
          title={resName(id)}
          onClick={() => {
            if (!value.includes(id)) onPick([...value, id].slice(-groups));
          }}
        >
          <img src={ASSETS.resources[id]} alt={resName(id)} width={26} height={26} />
        </button>
      ))}
    </div>
  );
}

/** The Present just made, in its wrapping. */
function MadePresent({
  hiker,
  compact,
  onDone,
}: {
  hiker: Hiker;
  compact: boolean;
  onDone(): void;
}) {
  const done = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    done.current?.focus();
  }, []);
  const present = [...hiker.inventory.bag].reverse().find((i) => i.itemId === 'present');
  return (
    <>
      <div className={craft.made}>
        {present && <ItemCard itemId={present.itemId} item={present} width={compact ? 130 : 240} />}
        <p className={craft.madeWords}>
          {hiker.name} made a {presentName(insideOf(present))}. It’s in their pack.
        </p>
      </div>
      <footer className={craft.foot}>
        <span className={craft.summary} />
        <button ref={done} type="button" className={craft.go} onClick={onDone}>
          DONE
        </button>
      </footer>
    </>
  );
}
