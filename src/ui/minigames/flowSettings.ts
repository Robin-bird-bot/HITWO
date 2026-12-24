/**
 * What a minigame's pop-up and game are made from (20-challenge-popup.md,
 * section 4): the settings with this run's version pinned, the cost cards and
 * their slots, the hikers' packs, and the settings with Prepare on top.
 * Shared by the flow on one device (MinigameFlow) and an online hike's
 * (OnlineMinigame), so both play the same game.
 */
import { useMemo } from 'react';
import type { MinigameChallenge } from '../../content/minigameChallenges';
import { MINIGAME_BY_ID } from '../../minigames/catalog';
import { withCustomMods, type MinigameMods } from '../../minigames/customMods';
import { POPUPS } from '../../minigames/popups';
import {
  applyPrepare,
  cardsFor,
  effects,
  slotsFor,
  type Fills,
  type Packs,
} from '../../minigames/prepare';
import type { MinigameHiker, MinigameSettings } from '../../minigames/types';
import type { Rect } from './gpsLayout';

/** No pop-up, so no slot: the TrailMate is turned from the start. */
export const NO_SLOT: Rect = { left: 0, top: 0, width: 300, height: 400 };

/** An element's box inside the flow (stage pixels), from offsets, so the stage's scale doesn't matter. */
export function boxInFlow(el: HTMLElement): Rect {
  let left = 0;
  let top = 0;
  let node: HTMLElement | null = el;
  while (node && !node.hasAttribute('data-flow-root')) {
    left += node.offsetLeft;
    top += node.offsetTop;
    node = node.offsetParent as HTMLElement | null;
  }
  return { left, top, width: el.offsetWidth, height: el.offsetHeight };
}

export function useFlowSettings({
  challenge,
  settings,
  hikers,
  fills,
  seed,
  mods,
}: {
  challenge: MinigameChallenge;
  settings: MinigameSettings;
  hikers: readonly MinigameHiker[];
  fills: Fills;
  seed: number;
  /** A Custom hike's Extra Heart and Slower Minigames (56, section 9.7). */
  mods?: MinigameMods | undefined;
}) {
  const info = MINIGAME_BY_ID.get(challenge.minigame);
  const popup = POPUPS[challenge.minigame];
  // The settings: the tab's (or the challenge's), the challenge's tier, and this run's version.
  const base = useMemo(() => {
    const s: MinigameSettings = {
      ...settings,
      ...(challenge.settings ?? {}),
      tier: challenge.tier,
    };
    return { ...s, ...(popup?.version?.(s, seed) ?? {}) };
  }, [settings, challenge, popup, seed]);
  const idKey = hikers.map((h) => h.id).join(',');
  // The cost cards (section 4.1): the game's options and the challenge's own, grouped by cost.
  const cards = useMemo(
    () =>
      cardsFor(
        [...(popup?.options(base) ?? []), ...(challenge.options ?? [])],
        base,
        idKey.split(',').length,
      ),
    [popup, base, challenge, idKey],
  );
  const slots = useMemo(() => slotsFor(cards), [cards]);
  const packs: Packs = useMemo(
    () =>
      Object.fromEntries(
        hikers.map((h) => [h.id, { resources: h.pack ?? {}, items: h.items ?? [] }]),
      ),
    [hikers],
  );
  const prepared = useMemo(
    () =>
      withCustomMods(
        challenge.minigame,
        applyPrepare(base, slots, fills),
        hikers.map((h) => h.id),
        mods,
      ),
    [base, slots, fills, challenge.minigame, hikers, mods],
  );
  const skip = effects(slots, fills).skip;
  return { info, popup, base, cards, slots, packs, prepared, skip };
}
