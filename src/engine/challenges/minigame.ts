/**
 * A minigame challenge played from a tile (docs/design/25-challenges-on-the-map.md,
 * section 3). The pop-up and the game run in the UI; when the end screen's
 * Continue is pressed, the UI sends one action with how it went and what
 * Prepare spent, and the engine:
 *
 * 1. checks and spends the Prepare fills, all or nothing (resources come out
 *    of the givers' packs; an item loses a use, and is gone at none);
 * 2. applies the game's own costs when the card keeps them (Rock Climb's
 *    Energy for each fall, what Raccoon Shuffle and Squirrel Theft stole);
 * 3. gives each hiker who passed XP (passXpPerTier × the card's tier, as cards do);
 *    not played (SKIP IT, Minigame Master), every active hiker in the party
 *    gains it instead (59-injuries-slots-and-black-diamond.md, section 20);
 * 4. gives each hiker who failed the challenge's punishment, with the
 *    shortfall penalty (passing challenges send them back first: their
 *    punishment starts with going back). The hiker the game hurt (Sketchy
 *    Bridge's breaker) takes the card's `hurt` instead. Fly Swatter's landed
 *    flies each cost the card's `perFly`, pass or fail (47, section 1.3).
 * 5. A passing challenge nobody got past stays face up on the tile; any
 *    other is done, and the tile is clear.
 * 6. On a challenge space (or an extreme one), the hikers who passed get the
 *    reward crates (crates.ts; 49-tutorial-gallery-and-rewards.md, section 6).
 *    Not after SKIP IT: nobody played it.
 *
 * SKIP IT (Gun Bear Attack!) passes everyone without playing.
 *
 * The Woods Monster's Dodge ends the same way, and each hiker who failed
 * gives Abundance back (84-woods-monster-entrance-gift-and-song.md, section 3.3).
 */
import { BALANCE } from '../../config/balance';
import { ITEMS } from '../../content';
import { RESOURCES } from '../../content/resources';
import { changeAbundance } from '../abundance';
import { countChallenge, countMinigame } from '../counters';
import { countBeaten, countDodgeClean, countGameBeaten } from '../stampCounts';
import {
  failEase,
  fireChallengeBeaten,
  fireChallengeResult,
  fireMinigameOpen,
  waivedFailures,
} from '../effects';
import { earnFreeMove } from '../items/freeMoves';
import { resourceCount, resourceLimit } from '../inventory';
import { usesLeftOf } from '../items/make';
import { loseUses } from '../items/wear';
import { cardSource } from '../injuries';
import { pushEvent } from '../log';
import { changeStat } from '../stats';
import { gainXp } from '../xp';
import type { GameState, Hiker, HikerId, OpenChallenge, ResourceId } from '../types';
import { applyEffects, type EffectResult } from './applyEffects';
import { offerCrates } from './crates';
import { challengeHikers, keepIfItStays, shortfallFor } from './resolve';
import { openNext, revealTile } from './reveal';
import { openCardOf } from './woodsMonster';
import { everyonePassXp } from './removedXp';
import type { ChallengeDef, MinigameVersion } from './types';

/** What a game's own result says (src/minigames/types.ts, MinigameResult), as the engine needs it. */
export interface MinigameOutcome {
  /** The hikers who passed. */
  passed: HikerId[];
  /** The game's own costs, by hiker (energy, random resources, stolen resources, conditions). */
  pays?: Record<
    HikerId,
    {
      energy?: number;
      appetite?: number;
      morale?: number;
      resources?: number;
      stolen?: string[];
      conditions?: string[];
      /** Fly Swatter: the flies that landed (each costs the card's `perFly`). */
      flies?: number;
    }
  >;
  /** SKIP IT: everyone passes without playing. */
  skipped?: true;
  /** The order the hikers played in, picked on the pop-up's start screen (Fluff Armor). */
  order?: HikerId[];
  /** Hikers who went over the edge (Coastal Cliff): they get the card's `fall`, and stay. */
  fell?: HikerId[];
  /**
   * Resources hikers picked up in the game and keep, by id, one each
   * (Abandoned Ranger Station's; 48-hikers-games-and-gallery.md, section 6.4).
   */
  found?: Record<HikerId, string[]>;
  /** Won with no life lost (Dodge): the Untouchable stamp (74, section 3.4). */
  clean?: true;
}

/** One thing Prepare took: a resource (count of them) or an item's use (count of them). */
export interface PrepSpend {
  hiker: HikerId;
  kind: 'resource' | 'item';
  id: string;
  count: number;
}

export interface ResolveMinigameAction {
  type: 'resolveMinigameChallenge';
  outcome: MinigameOutcome;
  spent: PrepSpend[];
}

/**
 * The open challenge's card, if it's a minigame challenge. The Woods
 * Monster's carries the punishment of the card he replaced (53-dec-7, section 17).
 */
export function openMinigameCard(open: OpenChallenge | undefined): ChallengeDef | undefined {
  const card = open && openCardOf(open);
  // A challenge, or an opportunity that plays a game (47, section 5.4).
  return card && card.kind !== 'trial' && card.minigame ? card : undefined;
}

/** The open card, if it's a minigame challenge (not an opportunity). */
const openMinigameChallenge = (open: OpenChallenge | undefined): ChallengeDef | undefined => {
  const card = openMinigameCard(open);
  return card?.kind === 'challenge' ? card : undefined;
};

/** A minigame card's version on a tile (or its first, or none): its settings and art. */
export function versionOf(
  card: ChallengeDef,
  version: number | undefined,
): MinigameVersion | undefined {
  const versions = card.minigame?.versions;
  if (!versions?.length) return undefined;
  return versions[version ?? 0] ?? versions[0];
}

/**
 * A card's name on a tile: its version's name when the version is known and
 * has one (49-tutorial-gallery-and-rewards.md, section 8.2), else the card's.
 */
export function nameFor(
  card: { readonly name: string; readonly minigame?: ChallengeDef['minigame'] },
  version?: number,
): string {
  if (version === undefined) return card.name;
  const versions = card.minigame?.versions;
  return versions?.[version]?.name ?? card.name;
}

/** The game's settings for this open challenge: the card's, its version's, and the tile's tier. */
export function minigameSettings(
  card: ChallengeDef,
  open: Pick<OpenChallenge, 'version' | 'shownTier' | 'tier'>,
): Record<string, string | number> {
  return {
    ...(card.minigame?.settings ?? {}),
    ...(versionOf(card, open.version)?.settings ?? {}),
    tier: open.shownTier ?? open.tier,
  };
}

/** A hiker's pack for Prepare: their resources, and their bag's items with uses. */
export function prepPack(h: Hiker): {
  resources: Partial<Record<string, number>>;
  items: { uid: string; itemId: string; usesLeft?: number }[];
} {
  return {
    resources: { ...h.inventory.resources },
    items: h.inventory.bag.map((i) => {
      const uses = ITEMS[i.itemId]?.uses !== undefined;
      return { uid: i.uid, itemId: i.itemId, ...(uses ? { usesLeft: usesLeftOf(i) } : {}) };
    }),
  };
}

export function validateResolveMinigame(
  state: GameState,
  action: ResolveMinigameAction,
): string | undefined {
  const open = state.challenge;
  const card = openMinigameChallenge(open);
  if (!open || !card) return 'There’s no minigame challenge open.';
  const here = challengeHikers(state, open);
  const ids = new Set(here.map((h) => h.id));
  if (action.outcome.passed.some((id) => !ids.has(id))) return 'Only hikers here can pass it.';
  if (
    (action.outcome.fell ?? []).some((id) => !ids.has(id) || action.outcome.passed.includes(id))
  ) {
    return 'Only hikers here who failed can go over the edge.';
  }
  for (const [id, found] of Object.entries(action.outcome.found ?? {})) {
    if (!ids.has(id)) return 'Only hikers on this tile can keep what they found.';
    if (found.some((r) => !RESOURCES.some((x) => x.id === r))) return 'That isn’t a resource.';
  }
  return validatePrepSpend(here, action.spent);
}

/**
 * What Prepare used (a challenge's or an opportunity's): all or nothing; the
 * givers have to be on the tile and have it all.
 */
export function validatePrepSpend(
  here: readonly Hiker[],
  spent: readonly PrepSpend[],
): string | undefined {
  const ids = new Set(here.map((h) => h.id));
  const need = new Map<string, number>();
  for (const s of spent) {
    if (!ids.has(s.hiker)) return 'Only hikers on this tile can spend for Prepare.';
    if (!Number.isInteger(s.count) || s.count < 1) return 'Spend things one at a time.';
    const key = `${s.hiker}|${s.kind}|${s.id}`;
    need.set(key, (need.get(key) ?? 0) + s.count);
  }
  for (const [key, n] of need) {
    const [who, kind, id] = key.split('|') as [HikerId, 'resource' | 'item', string];
    const h = here.find((x) => x.id === who)!;
    if (kind === 'resource') {
      if ((h.inventory.resources[id as ResourceId] ?? 0) < n) {
        const name = RESOURCES.find((r) => r.id === id)?.name ?? id;
        return `${h.name} doesn’t have ${n} ${name}.`;
      }
    } else if (h.inventory.bag.filter((i) => i.itemId === id).length < 1) {
      return `${h.name} doesn’t have that item.`;
    }
  }
  return undefined;
}

/** Spends what Prepare used: resources out of the pack; an item loses a use for each. */
export function spendPrepare(
  state: GameState,
  here: readonly Hiker[],
  spent: readonly PrepSpend[],
  cause: string,
) {
  for (const s of spent) {
    const h = here.find((x) => x.id === s.hiker);
    if (!h) continue;
    if (s.kind === 'resource') {
      const id = s.id as ResourceId;
      const left = (h.inventory.resources[id] ?? 0) - s.count;
      if (left > 0) h.inventory.resources[id] = left;
      else delete h.inventory.resources[id];
      pushEvent(state, {
        kind: 'lost',
        hikerId: h.id,
        resources: Array.from({ length: s.count }, () => id),
        items: [],
        cause,
      });
      continue;
    }
    for (let k = 0; k < s.count; k++) {
      const item = h.inventory.bag.find((i) => i.itemId === s.id);
      if (item) loseUses(state, h, item, 1, cause);
    }
  }
}

/** Resources a hiker found in the game, into their pack as far as it has room. */
function giveFound(state: GameState, h: Hiker, found: readonly string[], cause: string) {
  if (!found.length) return;
  const room = Math.max(0, resourceLimit(state, h) - resourceCount(h));
  const got = found.slice(0, room) as ResourceId[];
  for (const id of got) h.inventory.resources[id] = (h.inventory.resources[id] ?? 0) + 1;
  const noRoom = found.length - got.length;
  pushEvent(state, {
    kind: 'gained',
    hikerId: h.id,
    resources: got,
    items: [],
    ...(noRoom > 0 ? { noRoom } : {}),
    cause,
  });
}

/** The game's own costs, for a card that keeps them. */
function payGameCosts(
  state: GameState,
  h: Hiker,
  pay: NonNullable<MinigameOutcome['pays']>[HikerId] | undefined,
  cause: string,
) {
  if (!pay) return;
  if (pay.energy) changeStat(state, h, 'energy', -pay.energy, cause);
  if (pay.appetite) changeStat(state, h, 'appetite', -pay.appetite, cause);
  if (pay.morale) changeStat(state, h, 'morale', -pay.morale, cause);
  // A stat stolen shows by the frame like a resource (42-phase-12e.md, section 2).
  const stats = {
    ...(pay.energy ? { energy: pay.energy } : {}),
    ...(pay.appetite ? { appetite: pay.appetite } : {}),
    ...(pay.morale ? { morale: pay.morale } : {}),
  };
  if (Object.keys(stats).length)
    pushEvent(state, { kind: 'lost', hikerId: h.id, resources: [], items: [], stats, cause });
  const stolen = (pay.stolen ?? []).filter(
    (id) => (h.inventory.resources[id as ResourceId] ?? 0) > 0,
  );
  for (const id of stolen) {
    const r = id as ResourceId;
    const left = (h.inventory.resources[r] ?? 0) - 1;
    if (left > 0) h.inventory.resources[r] = left;
    else delete h.inventory.resources[r];
  }
  if (stolen.length)
    pushEvent(state, {
      kind: 'lost',
      hikerId: h.id,
      resources: stolen as ResourceId[],
      items: [],
      cause,
    });
}

export function applyResolveMinigame(
  state: GameState,
  action: ResolveMinigameAction,
  { mastered = false }: { mastered?: boolean } = {},
): void {
  const open = state.challenge;
  const card = openMinigameChallenge(open);
  if (!open || !card) throw new Error('applyResolveMinigame: no minigame challenge open');
  const here = challengeHikers(state, open);
  const game = card.minigame!;
  const passed = (h: Hiker) => action.outcome.skipped || action.outcome.passed.includes(h.id);
  const xp = BALANCE.challenges.passXpPerTier * open.tier;
  // Not played (59, section 20): SKIP IT and Minigame Master give the whole
  // party the pass XP, once each, in place of the hikers here.
  const everyone = action.outcome.skipped ? 'skipped' : mastered ? 'mastered' : undefined;
  const shortfall = shortfallFor(card, open);
  const tier = open.shownTier ?? open.tier;
  const pays = action.outcome.pays ?? {};
  // The version's own name (Traffic Crossing…) in the log's causes (49, section 8.2).
  const name = nameFor(card, open.version);
  const named = name === card.name ? card : { ...card, name };
  // The hiker the game hurt (Sketchy Bridge: whoever broke it).
  const hurtOf = (h: Hiker) => !!game.hurt && (pays[h.id]?.conditions?.length ?? 0) > 0;
  // Over the edge (Coastal Cliff): the card's fall instead, and they stay.
  const fellOf = (h: Hiker) => !!game.fall && (action.outcome.fell ?? []).includes(h.id);

  // Fluff Armor (44-phase-12g.md, section 13): some failed hikers' take is waived.
  const waived = action.outcome.skipped
    ? new Set<string>()
    : waivedFailures(state, {
        failed: here.filter((h) => !passed(h)).map((h) => h.id),
        order: action.outcome.order ?? here.map((h) => h.id),
        tileId: open.tileId,
      });
  pushEvent(state, {
    kind: 'challenge',
    cardId: card.id,
    ...(open.version !== undefined ? { version: open.version } : {}),
    tileId: open.tileId,
    party: false,
    results: here.map((h) => ({
      hikerId: h.id,
      passed: passed(h),
      ...(passed(h) && xp ? { xp } : {}),
      ...(waived.has(h.id) ? { waived: true as const } : {}),
      ...(!passed(h) && fellOf(h) ? { fell: true as const } : {}),
    })),
  });

  spendPrepare(state, here, action.spent, `${name}: Prepare`);
  // What they picked up and keep (Abandoned Ranger Station).
  if (!action.outcome.skipped) {
    for (const h of here) giveFound(state, h, action.outcome.found?.[h.id] ?? [], name);
  }
  if (game.keepsPays && !action.outcome.skipped) {
    // A waived hiker pays nothing: no punishment and no cost.
    for (const h of here) if (!waived.has(h.id)) payGameCosts(state, h, pays[h.id], name);
  }

  const entered: EffectResult['entered'] = [];
  const runFor = (h: Hiker) => ({
    card: named,
    source: cardSource(card),
    tileId: open.tileId,
    targets: [h],
    onTile: here,
    rolls: open.rolls,
    tier,
    ...(shortfall ? { shortfall } : {}),
  });
  // Fly Swatter: each fly that landed costs the card's perFly, pass or fail.
  if (game.perFly?.length && !action.outcome.skipped) {
    for (const h of here) {
      const flies = pays[h.id]?.flies ?? 0;
      if (waived.has(h.id) || flies <= 0) continue;
      const each = Array.from({ length: flies }, () => game.perFly!).flat();
      entered.push(...applyEffects(state, runFor(h), each).entered);
    }
  }
  // The score's challenges beaten so far: the stamps count this one if it's a first (74, section 3.4).
  const beatenBefore = state.score?.beaten ?? 0;
  for (const h of here) {
    h.lastChallengeDay = state.day;
    countChallenge(state, h.id, passed(h));
    if (passed(h)) {
      if (!everyone) gainXp(state, h, xp, 'challenge', name);
      earnFreeMove(state, h, 'afterChallenge');
      continue;
    }
    // No One Left Behind (58, section 4): a Move All's leader may ease the fail.
    const ease = failEase(state, open.leaderId, h.id);
    if (ease?.xpShare && xp)
      gainXp(state, h, Math.floor(xp * ease.xpShare), 'challenge', ease.source);
    if (waived.has(h.id)) continue;
    const all = fellOf(h)
      ? game.fall!
      : hurtOf(h)
        ? [game.hurt!, card.penalty.filter((e) => e.op === 'move')].flat()
        : card.penalty;
    const effects = ease?.stays ? all.filter((e) => e.op !== 'move') : all;
    const run = ease?.less ? { ...runFor(h), less: ease.less } : runFor(h);
    entered.push(...applyEffects(state, run, effects).entered);
  }
  if (everyone) everyonePassXp(state, open.tier, everyone, name);
  const anyPassed = here.some(passed);
  // The pass's unlocks count these (58, section 17): failures, and Tier V wins by the tier shown.
  countMinigame(state, {
    tier,
    failed: here.filter((h) => !passed(h)).length,
    anyPassed,
    skipped: !!action.outcome.skipped,
  });
  fireChallengeResult(state, open.tileId, {
    passed: anyPassed,
    hikerIds: here.map((h) => h.id),
    passedIds: here.filter(passed).map((h) => h.id),
  });
  // Soccer Player (58, section 2): hikers who beat it (SKIP IT too), at the tier it showed.
  fireChallengeBeaten(state, {
    hikerIds: here.filter(passed).map((h) => h.id),
    tier,
    tileId: open.tileId,
  });
  // The stamps (74, section 3.4): a first win at its tier; the game, when someone
  // really played and passed; Dodge with no life lost.
  const winners = here.filter(passed).map((h) => h.id);
  if ((state.score?.beaten ?? 0) > beatenBefore) countBeaten(state, tier, winners);
  if (!everyone) countGameBeaten(state, game.game, winners);
  if (!everyone && action.outcome.clean) countDodgeClean(state, winners);

  // A passing challenge nobody got past stays on the tile, face up.
  const tile = state.section.tiles[open.tileId];
  if (game.passing && !anyPassed && tile) {
    tile.revealedCard = {
      cardId: card.id,
      tier: open.tier,
      scale: open.scale,
      ...(open.shownTier ? { shownTier: open.shownTier } : {}),
      ...(open.version !== undefined ? { version: open.version } : {}),
    };
  }
  // Or its hikers' traits keep it there (Shifty: one Pepper faced alone).
  if (!action.outcome.skipped) {
    keepIfItStays(
      state,
      open,
      card,
      here.filter(passed).map((h) => h.id),
    );
  }

  // The Woods Monster's Dodge gives Abundance back for each hiker who failed (84, section 3.3).
  if (open.replaced) {
    burstIntoNature(
      state,
      open,
      here.filter((h) => !passed(h)).map((h) => h.id),
    );
  }

  delete state.challenge;
  // A challenge space's crates come first; tiles landed on wait for them.
  if (!action.outcome.skipped)
    offerCrates(
      state,
      open,
      here.filter(passed).map((h) => h.id),
    );
  for (const e of entered) revealTile(state, e.tileId, e.hikerIds);
  openNext(state);
}

/**
 * After the Woods Monster's Dodge (84, section 3.3): each hiker who failed
 * bursts into nature and gives [4] Abundance back, one after another, never
 * past the top of the bar. The event says how much each gave, for the burst
 * on the map and the trail log.
 */
function burstIntoNature(state: GameState, open: OpenChallenge, failed: readonly HikerId[]): void {
  if (!open.replaced) return;
  const from = state.abundance;
  const gave = failed.map((hikerId) => {
    const before = state.abundance;
    changeAbundance(state, BALANCE.woodsMonster.perFail);
    return { hikerId, abundance: state.abundance - before };
  });
  pushEvent(state, {
    kind: 'monsterTook',
    replaced: open.replaced,
    tileId: open.tileId,
    failed: gave,
    from,
    to: state.abundance,
  });
}

/**
 * A minigame challenge that just opened, not waiting on a Choice: a trait
 * may pass it for everyone without playing, as if they all passed (Minigame
 * Master; 26-fixes-and-wyatt-trees.md, section 5.2). Each opened challenge
 * is looked at once; passing it may open the next one queued.
 */
export function passIfMastered(state: GameState): void {
  for (let guard = 0; guard < 10; guard++) {
    const open = state.challenge;
    if (!open || open.alternative || open.looked || !openMinigameChallenge(open)) return;
    // Nothing gets anyone past the Woods Monster without playing (84, section 3.1).
    if (open.replaced) return;
    open.looked = true;
    const here = challengeHikers(state, open);
    if (!fireMinigameOpen(state, here, open.tileId)) return;
    applyResolveMinigame(
      state,
      {
        type: 'resolveMinigameChallenge',
        outcome: { passed: here.map((h) => h.id) },
        spent: [],
      },
      { mastered: true },
    );
  }
}
