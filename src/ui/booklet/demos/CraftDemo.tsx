/**
 * Crafting (81-booklet-second-edition.md, section 7, `craft`): the five basic
 * recipes at Tier I, from the recipe book's own rows. A tap opens the real
 * craft window with only that recipe, its bench filled with what Wyatt has
 * been given: CRAFT, flip 3 of the 9 cards, keep one. What he makes goes in
 * his real bag, under the recipes.
 *
 * `BlueprintCards` is the other half: three example blueprints under the
 * page's words, each showing its recipe on a tap.
 */
import { useState, type CSSProperties } from 'react';
import { ASSETS } from '../../../config/assets';
import { ITEMS } from '../../../content';
import { basicKey, CRAFT_TYPES, validateAction, type ItemTypeName } from '../../../engine';
import type { Recipe } from '../../../engine/items/recipe';
import { CraftWindow } from '../../craft/CraftWindow';
import { partImages } from '../../craft/partImages';
import { partWords, rowFor } from '../../craft/recipeRows';
import { TYPE_LOOK } from '../../items/itemLook';
import { Bag } from '../../panels/TurnPanel';
import { ComputerBox } from '../../stage/ComputerBox';
import { DemoButton, DemoButtons, DemoColumn, DemoLine, DemoWindow } from './DemoParts';
import { craftGame, craftReady, demoHiker } from './demoState';
import type { DemoProps } from './index';
import { useDemoGame } from './kit';
import styles from './Demos.module.css';

/** A recipe's parts: "2× [Metal] / [Wood] +3 [Mountain] [Forest]". */
function Parts({ recipe }: { recipe: Recipe }) {
  // A trinket's: one each of different resources.
  if (recipe.length > 3 && recipe.every((p) => p.n === 1)) {
    return (
      <span className={styles.parts}>
        <b>{recipe.length} different</b>
        {recipe.map((p) => (
          <img key={partWords(p)} src={partImages(p)[0]} alt={partWords(p)} />
        ))}
      </span>
    );
  }
  return (
    <span className={styles.parts}>
      {recipe.map((p, i) => {
        const imgs = partImages(p);
        return (
          <span key={partWords(p)} title={partWords(p)}>
            <b>{i ? `+${p.n}` : `${p.n}×`}</b>
            {imgs.map((src, k) => (
              <span key={src}>
                {k > 0 && !!p.ids && '/'}
                <img src={src} alt="" />
              </span>
            ))}
            {!imgs.length && <b>any</b>}
          </span>
        );
      })}
    </span>
  );
}

export function CraftDemo({ phone }: DemoProps) {
  const game = useDemoGame(craftGame);
  const { state } = game;
  const wyatt = demoHiker(state, 'wyatt');
  /** The recipe its window is open on. */
  const [open, setOpen] = useState<ItemTypeName | null>(null);
  return (
    <DemoColumn phone={phone} scroll>
      <div className={styles.recipes}>
        {CRAFT_TYPES.map((type) => {
          const row = rowFor(state, wyatt, basicKey(type, 1));
          if (!row) return null;
          return (
            <button
              key={type}
              type="button"
              className={styles.recipe}
              style={{ '--tc': TYPE_LOOK[type].accent } as CSSProperties}
              onClick={() => {
                game.start(craftReady(state, type));
                setOpen(type);
              }}
            >
              <span className={styles.recipeHead}>
                <i aria-hidden="true" />
                <b>{TYPE_LOOK[type].label}</b>
                <small>TIER I</small>
              </span>
              <Parts recipe={row.parts} />
            </button>
          );
        })}
      </div>
      <div className={styles.paper}>
        <Bag state={state} hiker={wyatt} cardPx={phone ? 54 : 92} />
      </div>
      <DemoLine>
        {wyatt.inventory.bag.length
          ? 'Try another. Every deal is different.'
          : 'What Wyatt makes goes in his bag.'}
      </DemoLine>
      <DemoButtons>
        <DemoButton onClick={game.reset}>RESET</DemoButton>
      </DemoButtons>
      {open && (
        <DemoWindow>
          <ComputerBox z="1">
            <CraftWindow
              state={state}
              hikerId="wyatt"
              tab="craft"
              simple={false}
              only={{ key: basicKey(open, 1), type: open }}
              onTab={() => undefined}
              onDispatch={(action) => {
                if (validateAction(state, action)) return false;
                game.dispatch(action);
                return true;
              }}
              onClose={() => setOpen(null)}
            />
          </ComputerBox>
        </DemoWindow>
      )}
    </DemoColumn>
  );
}

/** Three real items' blueprints (Claude's call: which). */
const BLUEPRINTS = ['binoculars', 'rainJacket', 'trailMix'] as const;

export function BlueprintCards() {
  const [on, setOn] = useState<string | null>(null);
  const recipe = on ? ITEMS[on]?.recipe : undefined;
  return (
    <div className={styles.blueprints}>
      {BLUEPRINTS.map((id) => {
        const def = ITEMS[id]!;
        return (
          <button
            key={id}
            type="button"
            className={styles.blueprint}
            aria-pressed={on === id}
            onClick={() => setOn(on === id ? null : id)}
          >
            <i
              style={{ '--art': `url("${ASSETS.itemArt(def.art ?? def.id)}")` } as CSSProperties}
              aria-hidden="true"
            />
            <b>{def.name}</b>
            <small>BLUEPRINT</small>
          </button>
        );
      })}
      {recipe && (
        <p className={styles.blueprintRecipe} aria-live="polite">
          <Parts recipe={recipe} />
        </p>
      )}
    </div>
  );
}
