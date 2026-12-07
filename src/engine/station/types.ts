/**
 * Ranger station themes as data (docs/design/06-ranger-stations.md). A theme
 * only changes what is for sale: Quality, prices and the market are the same
 * at every station.
 */
import type { ItemType } from '../effects';
import type { ItemId } from '../types';

export type StationThemeId =
  | 'finn'
  | 'chefBear'
  | 'wink'
  | 'businessman'
  | 'roccoBoutique'
  | 'roccoResale'
  | 'drSckhunk'
  | 'bearEI'
  | 'bearnes';

/** Where a station's focus item slots (and its blueprints) come from. */
export type StationFocus =
  /** One item type (Finn's clothes, Ellie's food…). */
  | { type: ItemType }
  /** An explicit list: the featured items (Dr. Sckhunk, Bea-R-E-I, Bearnes). */
  | { items: readonly ItemId[] }
  /** Items the party used up or lost this run (Rocco's "Borrowed" Boutique). */
  | { usedOrLost: true }
  /** Anything (Rocco's Random Resale, and Rocco's blueprints). */
  | { any: true };

export interface StationTheme {
  id: StationThemeId;
  /** The hanging sign. */
  name: string;
  shopkeeper: {
    name: string;
    /** In public/assets/shopkeepers/, 465×800, anchored at the bottom. */
    portrait: string;
    /** A second layer in front of the counter (the Businessman's resting arm). */
    arm?: string;
    /**
     * How much bigger than the shared box, growing from its bottom right so
     * the feet stay on the floor: everyone as tall as Finn, Sleepy Wink much
     * bigger (36-phase-12b.md, section 14).
     */
    scale: number;
    /**
     * How they talk (section 15): their blip (`talk.<voice>`) at this rate,
     * a letter every `letterMs`.
     */
    voice: string;
    voiceRate?: number;
    letterMs: number;
  };
  focus: StationFocus;
  blueprints: StationFocus;
  /** Featured items: more likely in every item slot (and the only shop for Puked Nuggets). */
  featured: readonly ItemId[];
  /** When an item slot turns into a trinket: these are more likely (Bearnes: XP trinkets). */
  favoredTrinkets?: readonly ItemId[];
  /** Every item and blueprint is face-down until bought (Rocco's Random Resale). */
  mystery?: true;
  /** Resource bundles: some of them resource packs (Random Resale); `count` overrides how many. */
  bundles?: { count?: number; packs: true };
  /**
   * The ranger's pop-up on the trail (51-past-hikes-pop-up-shops-and-trail-signs.md,
   * section 2.4): its name, its specialty on the sign, its greeting and its
   * awning's color (TODO(wyatt): the colors are a first guess, look only).
   * `restock`: their line on NEW STOCK or a ↻ (53-dec-7, section 7; Claude's drafts).
   */
  popup: { name: string; specialty: string; greet: string; color: string; restock: string };
  /** Placeholder lines in the shopkeeper's voice. The first greeting is the doc's quote. */
  lines: {
    greet: readonly string[];
    selling: string;
    ahead: string;
    bye: string;
  };
  placeholder?: true;
}
