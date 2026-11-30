import type { GameState } from '../../engine';

/** A stable key for a craft deal, so its window keeps its picks while cards flip. */
export const dealKey = (state: GameState): string =>
  state.crafting
    ? `${state.crafting.hikerId}:${state.crafting.options.map((o) => o.itemId).join(',')}:${state.crafting.paid.length}`
    : 'none';
