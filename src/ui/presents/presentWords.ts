/** The words on a Present's row in the PRESENTS tab (85, section 2.1): what it takes, and its Quality. */
import type { PresentRecipe } from '../../engine';

/** "5 resources of one node, any mix", "3 pairs of resources", "A Present and a few resources". */
export function costWords(cost: PresentRecipe['cost']): string {
  switch (cost.kind) {
    case 'oneNode':
      return `${cost.n} resources of one node, any mix`;
    case 'same':
      return cost.groups === 1
        ? `${cost.n} of the same resource`
        : `${cost.groups} pairs of resources`;
    case 'different':
      return `${cost.n} different resources`;
    case 'green':
      return 'A Present from the pack, and resources for its type';
  }
}

/** "Always Quality 5", "Quality 3 at most", "2 Quality less than that Present". */
export function qualityWords(recipe: PresentRecipe): string {
  if (recipe.fixedQuality) return `Always Quality ${recipe.fixedQuality}`;
  if (recipe.cost.kind === 'green') {
    return recipe.drop
      ? `${recipe.drop} Quality less than that Present`
      : 'The same Quality as that Present';
  }
  return recipe.limit < 5 ? `Quality ${recipe.limit} at most` : 'Quality like any craft';
}
