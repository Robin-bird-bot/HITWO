/**
 * Saves are versioned (CLAUDE.md rule 7). Bump SAVE_VERSION whenever the shape
 * of GameState changes, and add a migration from the old version. Loading
 * never throws: a save that can't be read comes back as { ok: false }.
 */
import { freshScore } from './score';
import { adoptPopup, startBiomePopup } from './station/popup';
import { rollTrailShop } from './station/trail';
import { openStation } from './station/stock';
import { BALANCE } from '../config/balance';
import { clampAbundance, freshAbundance } from './abundance';
import { freshCounters } from './counters';
import { isHikeOver } from './health';
import { WONDERS } from '../content/wonders';
import { STARTING_PARTY } from '../content/characters';
import { PARTY_COLORS } from '../content/partyColors';
import { TEST_HIKERS } from '../content/testHikers';
import { levelCount, STEPS, TREES_BY_HIKER } from '../content/trails/trees';
import { startTrails, syncTrailSlots } from './trails';
import { findableItems, ITEMS, RENAMED_ITEMS, type ItemsView } from '../content/items';
import type { ItemType } from './effects';
import { hashText, pick, seedRng } from './rng';
import { fullMana, hasMana, withDefaults } from './items/make';
import { shelterDeployments } from './items/shelters';
import {
  NODE_TYPES,
  PHASES,
  type ActiveTrial,
  type ClassId,
  type GameState,
  type Hiker,
  type ItemInstance,
  type NodeType,
  type Tile,
  type TraderTrade,
  type WeatherState,
} from './types';
import { freshWeather } from './weather';
import { CARDS } from '../content/challenges';
import { placePool } from './challenges/pool';
import { pickSignTargets } from './challenges/trailSign';
import { levelForXp } from './xp';
import { splitPoints } from './points';
import { CLASSIC_RUN } from './run';
import { stormInSection } from './storm';
import { closeSection, recordSection } from './trailRecord';
import {
  CLASSIC_LENGTH,
  CLASSIC_RULES,
  CLASSIC_SECTION_ROWS,
  DIFFICULTY,
  injuryLimit,
  readDifficulty,
} from '../config/difficulty';
import { readCustomRules } from './custom';

export const SAVE_VERSION = 80;

export type LoadFailure = 'empty' | 'corrupt' | 'tooNew' | 'unsupported';
export type LoadResult = { ok: true; state: GameState } | { ok: false; reason: LoadFailure };

type SaveData = Record<string, unknown>;

/** Upgrades a save from version N (the key) to N + 1. */
const MIGRATIONS: Record<number, (save: SaveData) => SaveData> = {
  // Phase 4: Abundance meters (a meter per node then, at its start value) and today's scavenges.
  1: (save) => ({ ...save, abundance: oldMeters(), scavengedToday: [] }),
  // Phase 5: which challenges this section has used.
  2: (save) => ({ ...save, usedCards: [] }),
  // Phase 5 (Nov 6 update): run counters for Wonder goals, starting from zero.
  3: (save) => ({ ...save, counters: freshCounters() }),
  // Phase 5 (Nov 6 update): every biome has a Wonder. An older trail gets one on a tile nobody has reached.
  4: (save) => addWonder(save),
  // Phase 6: real weather with a forecast. The old debug weather carries over as Storm or Heatwave.
  5: (save) => ({ ...save, weather: upgradeWeather(save) }),
  // Phase 7: a passed-out hiker's countdown, starting full; injuries stop at the pass-out line.
  6: (save) => ({
    ...save,
    hikers: Array.isArray(save.hikers) ? save.hikers.map(addCountdown) : [],
  }),
  // Phase 8: the Nov 7 item list. Old items become their replacements, and every
  // item gets a Quality (3) and full uses, bites or durability.
  7: (save) => upgradeItems(save),
  // Phase 8 step 5: a shelter on a tile is an object with its nights left (Ruins built ids).
  8: (save) => upgradeShelters(save),
  // Phase 8 step 7: crafting. Blueprints, craft tiers, an open craft and the trinket set are
  // all optional, so an older save needs nothing new.
  9: (save) => save,
  // Phase 9: check-ins, the station visit and the summit (all optional).
  10: (save) => save,
  // Phase 9 step 2: a station opened in step 1 had only its number. Stock it now.
  11: (save) => upgradeStation(save),
  // Phase 9 step 6: a Merchant or Trader someone already reached gets its wares.
  12: (save) => upgradeTrailShops(save),
  // Phase 9.5 (Nov 14 update): one Abundance bar, the average of the four meters.
  13: (save) => upgradeAbundance(save),
  // Phase 10a: hikers have classes, and the four Finders and Hounds are one trait each with a node.
  14: (save) => upgradeTraits(save),
  // Phase 10a step 6: levels start at 0 with new XP lines. XP already earned is
  // kept, and the levels it reaches wait for the next camp step.
  15: (save) => upgradeLevels(save),
  // Phase 10b: each hiker keeps a party color. Older hikers get the color they had.
  16: (save) => addPartyColors(save),
  // Holiday hikers (Nov 20): Planner Wink is Prepared Wink and Showgirl Gdog is Showqueen
  // Gdog, ids and names. Presents, wish lists and the rest are new and optional.
  17: (save) => upgradePresents(renameHikers(save)),
  // Phase 10.5: who walked each line, and the places found on the illustrated map. Both
  // optional, so an older save starts with nothing walked and nothing found.
  18: (save) => save,
  // Phase 10.6 (Simplify): Storm is gone, weather no longer changes nodes,
  // Wonders are off, and shelters are carried and set up.
  19: (save) => simplify(save),
  // Phase 10.7 (Skill Trails): party XP, trees and morale types for the 6 designed
  // hikers. Anyone else in a run keeps their old traits (they no longer level up).
  20: (save) => skillTrails(save),
  // Phase 10.8 step 7: challenges can show Tiers IV and V (`shownTier` on open and revealed
  // cards). The field is optional and old cards read as their own tier, so nothing changes.
  21: (save) => save,
  // Nov 26 evening: the challenge reset (24-challenges-reset.md) and the pool
  // on the tiles (25-challenges-on-the-map.md, section 1).
  22: (save) => challengeReset(save),
  // Nov 26 evening: Wyatt's new trees (26-fixes-and-wyatt-trees.md, section 5).
  // Steps that were removed or changed are unlearned and their points come back.
  23: (save) => wyattTrees(save),
  // Phase 12: the party's starred recipes and resources (35-ui-overhaul.md, section 6).
  // The field is optional, so an older save has none.
  24: (save) => save,
  // Phase 12: the night camp recap's mark on the party bar (35-ui-overhaul.md,
  // section 7). An older save starts it where the bar is now, so its first
  // recap lists the XP from here on.
  25: (save) => campRecapMark(save),
  // Phase 12b: the crafters' free-crafting levels are gone (36-phase-12b.md,
  // section 17). A save that bought levels 2 to 4 of those steps gets the
  // points back.
  26: (save) => refundFreeCraftLevels(save),
  // Phase 12c (37-item-tiers.md, section 11): the four node packs become a
  // Resource Pack of their node, shelters and trinkets get Quality 3, and
  // carried trinkets with Mana get their Quality 3 Mana. An open craft from
  // before the 3×3 deal keeps every card face up.
  27: (save) => phase12cItems(save),
  // Phase 12c (38-hiker-trees.md, rule 8): the trees changed under existing
  // steps, so every hiker's Skill Trails reset and their points come back.
  28: (save) => resetAllTrails(save),
  // Phase 12d (41-phase-12d.md, section 4): Biome 2 is the Boreal Forest. Its old id
  // becomes the new one everywhere it's stored: sections, the run's biomes, the log.
  29: (save) => renameBiome(save),
  // Phase 12e (42-phase-12e.md, section 20): Mom's three paths, Gdog's Trekker
  // (now Tailor) and Wink's Architect (now Smith) changed. Their steps there
  // are reset and the points come back to the party, with a line in the log.
  30: (save) => phase12eTrees(save),
  // Phase 12f (43-phase-12f.md, sections 4 and 9): the run's biomes are kept in
  // the state (an older run is the Meadow, the Boreal Forest and the Alpine),
  // and the Cement Mixer and the Taxi Service are gone.
  31: (save) => phase12fRun(save),
  // Phase 12f (43-phase-12f.md, section 11): the score's tally starts at 0,
  // marked partial ("Counted from when scoring arrived").
  32: (save) => {
    const state = save as unknown as GameState;
    state.score ??= { ...freshScore(), partial: true };
    return save;
  },
  // Phase 12g (44-phase-12g.md, section 7): a deal saved before this has no
  // energyCost, so its take pays nothing more (its Energy was paid already).
  // Trinkets have one recipe now: a starred Tier II–IV trinket recipe is the one.
  33: (save) => {
    const state = save as unknown as GameState;
    const recipes = state.starred?.recipes;
    if (state.starred && recipes) {
      state.starred.recipes = [
        ...new Set(recipes.map((k) => (k.startsWith('basic:trinket:') ? 'basic:trinket:1' : k))),
      ];
    }
    return save;
  },
  // Phase 12g (44-phase-12g.md, section 13): what was Inspired is Happy now (the
  // same effect); the new Inspired doubles XP.
  34: (save) => {
    const state = save as unknown as GameState;
    for (const h of state.hikers ?? []) {
      for (const c of h.conditions ?? []) if (c.id === 'inspired') c.id = 'happy';
    }
    return save;
  },
  // Phase 12g (44-phase-12g.md, section 14.4): levels give rolls now. Levels
  // an older save reached keep the points they gave, and owe no rolls.
  35: (save) => {
    const state = save as unknown as GameState;
    if (state.party) delete state.party.rolls;
    return save;
  },
  // Dec 4 (Wyatt): Daredevil is Challenger now, and the paths mostly about XP
  // (Hershal's Wise, Catie's Language Teacher) are Academic. Hikers' classes
  // come from their trees again; the trees' and steps' ids stay as they were,
  // so learned steps carry over.
  36: (save) => {
    const state = save as unknown as GameState;
    for (const h of state.hikers ?? []) {
      const trees = h.characterId ? TREES_BY_HIKER.get(h.characterId) : undefined;
      const old = (h.classes ?? []) as string[];
      h.classes = trees
        ? trees.trees.map((t) => t.cls)
        : old.map((c) => (c === 'daredevil' ? 'challenger' : c) as ClassId);
    }
    return save;
  },
  // Dec 5 (Wyatt): Merchant is Moneymaker, Watcher folds into Support, and
  // Mom's Agility Class path is the new Controller. Tree and step ids keep their names.
  37: (save) => {
    const state = save as unknown as GameState;
    for (const h of state.hikers ?? []) {
      const trees = h.characterId ? TREES_BY_HIKER.get(h.characterId) : undefined;
      const old = (h.classes ?? []) as string[];
      h.classes = trees
        ? trees.trees.map((t) => t.cls)
        : old.map(
            (c) => (c === 'merchant' ? 'moneymaker' : c === 'watcher' ? 'support' : c) as ClassId,
          );
    }
    return save;
  },
  // Dec 5 (48-hikers-games-and-gallery.md, section 6): four cards renamed, so
  // their ids (made from their names) change wherever a save holds one.
  38: (save) => renameCards(save, RENAMED_CARDS),
  // Dec 5 (48-hikers-games-and-gallery.md, section 3): Energized no longer
  // gives +1 Energy; its stacks pay Energy costs first. A hiker who has it
  // gives back what it gave (never below 0) and keeps a stack for each one.
  39: (save) => {
    const state = save as unknown as GameState;
    for (const h of state.hikers ?? []) {
      for (const c of h.conditions ?? []) {
        if (c.id !== 'energized') continue;
        const gave = c.applied?.energy ?? 0;
        if (gave > 0) h.stats.energy = Math.max(0, h.stats.energy - gave);
        delete c.applied;
        c.stacks = Math.max(1, c.stacks ?? 1);
      }
    }
    return save;
  },
  // Dec 5 (48-hikers-games-and-gallery.md, section 5): the Weather Totem is
  // the Weather App now, wherever a save holds its id (packs, blueprints,
  // station stock, the log).
  40: (save) => renameItemIds(save, { weatherTotem: 'weatherApp' }) as SaveData,
  // Dec 5 evening (49-tutorial-gallery-and-rewards.md, section 8.2): the log's
  // card events can carry their version, for its name and poster. The field is
  // optional, so older events read as the card's own name.
  41: (save) => save,
  // Dec 5 evening (49, sections 6 and 7): reward crates replace a challenge
  // space's old reward (an item, Lucky or double XP), so logged challenges
  // lose their `reward`. Crates and extreme spaces are new and optional.
  42: (save) => dropSpaceRewards(save),
  // Dec 6 evening (51-past-hikes-pop-up-shops-and-trail-signs.md, section
  // 6.1): Trail Signs show tiles now. A save's signs get their picks the way
  // a new biome's do, from their own stream, so nothing else changes.
  43: (save) => signPicks(save),
  // Dec 6 evening (51, sections 2 and 3): the Merchant is a moving pop-up,
  // one per biome, and the Trader has three trades. An old Merchant becomes
  // this biome's pop-up (its stock kept, a random ranger), a biome without
  // one gets one, and an old Trader's one trade becomes the first.
  44: (save) => popupShops(save),
  // Dec 7 (53-dec-7-fixes-games-and-dodge-weather.md, section 7): a pop-up
  // counts the new stock bought there (`rolls`, which seeds the next roll).
  // It's optional: an older pop-up has bought none. Section 5's starting caps
  // count from new hikes only, since a save doesn't keep what was packed.
  45: (save) => save,
  // Dec 7 (53-dec-7-fixes-games-and-dodge-weather.md, section 17): the Woods
  // Monster comes at most once a biome, and a section says when he has. An
  // older save's biome (and the next one, at a station) hasn't met him yet.
  46: (save) => monsterNotMet(save),
  // Dec 7, part 2 (54-difficulty-storm-and-food.md, section 1): food keeps
  // the bites it has left, and three foods remember who has eaten from them.
  // A card nobody has eaten from starts fresh; one already bitten (only
  // Quality 5 had a second bite) remembers the hiker carrying it.
  47: (save) => rememberEaters(save),
  // Dec 7, part 2 (54, sections 2 to 6): the four levels. Nightmare is Black
  // Diamond now, and a hike saves its length, middle rows and storm rule. An
  // older hike keeps today's shape: 3 biomes of 5 rows, no storm (and, with
  // no level, Medium's dials and injury limit).
  48: (save) => saveHikeShape(save),
  // Dec 7, part 2 (54, section 6): the Storm. Every hiker has Lost (0: never
  // caught). An older hike's rule is 'off', so it has no storm; a level picked
  // on How Hard? before this (Hard, Black Diamond) gets its storm behind the
  // trailhead.
  49: (save) => addStorm(save),
  // Dec 7, part 2 (54, section 7.1): challenges beaten, each once. An older
  // hike starts counting now, at 0.
  50: (save) => addBeaten(save),
  // Dec 7, part 2 (54-difficulty-storm-and-food.md, section 9.1): the hike
  // graph. An older hike has no history (its graph button hides until it has
  // one), and the tally's running totals by hiker start at 0.
  51: (save) => hikeGraphFields(save),
  // Dec 7, part 3 (55-medium-fixes-caps-and-the-shop.md, section 7.3): the
  // results table's running totals by hiker. An older hike counts from now
  // (its earlier snapshots have none, and show a dash).
  52: (save) => addTotals(save),
  // Dec 7, part 3 (55-medium-fixes-caps-and-the-shop.md, sections 27, 31 and
  // 32): Pepper's and Goldie's Skill Trails. What a step rolled for a hiker
  // (`trails.rolled`), a log line's pop-up and why a hiker sat a challenge out
  // are new and optional, so an older save has none and needs no change. A
  // Pepper or Goldie from an older hike keeps their old slots, as Muffin did.
  53: (save) => save,
  // Dec 7, part 3 (55, sections 28–30): Mindy's, Wywee's and Graduate Mom's
  // Skill Trails. The next station's market looked at ahead (`nextMarket`)
  // and a log line's mark on the map are new and optional, so an older save
  // has none and needs no change. A Mindy, Wywee or Graduate Mom from an
  // older hike keeps their old slots, as Muffin did.
  54: (save) => save,
  // Dec 8 (56-custom-black-diamond-and-shop.md, section 25): the storm's
  // speed-up is over the last third (`stormFastLastThird`, read from the old
  // `stormFastLastBiome`: with three biomes of the same length, the last third
  // is the last biome, so an older try plays as it did). The area reached
  // (`stage`), the storm catching up and smog are new and optional. A Black
  // Diamond hike saved before keeps its three biomes.
  55: (save) => renameStormRule(save),
  // Dec 8 (56, section 15.5): Endless past Black Diamond's summit. `endless`
  // and `summitChoice` are new and optional, so an older save has neither and
  // needs no change.
  56: (save) => save,
  // Dec 8 (56-custom-black-diamond-and-shop.md, sections 9.8 and 25): a
  // Custom hike carries its rules (`custom`, `customPreset`) and may end Out
  // of time (`outOfTime`). A save from before has none and plays as before;
  // rules from elsewhere are read leniently.
  57: (save) => readCustomSave(save),
  // Dec 8 (56-custom-black-diamond-and-shop.md, section 19.5): each hiker's
  // player color (`colorId`) is new and optional, so an older save has none
  // and shows its plain colors.
  58: (save) => save,
  // Dec 8 (57-minigame-changes.md, sections 11 and 12): Trail Gauntlet went.
  // The challenge reset's clean-up runs again: a card that no longer exists
  // leaves the tiles (the tile draws again on landing), the open challenge,
  // the sections' pools and the Infoboard's posters. The log keeps its name.
  59: (save) => dropGoneCards(save),
  // Dec 9 (58-hikers-unlocks-and-crafters.md, sections 12.2 and 23): what each
  // hiker crafted on this hike, by type and tier (`hiker.crafted`), is new and
  // optional. A hike in progress starts with none and counts from here.
  60: (save) => save,
  // Dec 9 (58-hikers-unlocks-and-crafters.md, sections 1 to 4): new and all
  // optional, so an older save loads as it is: a card waiting on its tile
  // (`waits`, Tiny) or shown without its tier (`tierHidden`), a tile's
  // lowerings (`lowered`), the pop-up's free refreshes used (`freeRefreshes`)
  // and whose free item it is (`freeBy`, Knows a Guy), a hiker's Luck for the
  // phase (`luckBonus`), and the craft's card a tier up (`swapUp`). Items made
  // before keep no `madeBy` and never count as anyone's.
  61: (save) => save,
  // Dec 9 (58-hikers-unlocks-and-crafters.md, sections 5 to 9 and 23): the
  // reworked trees. Learned steps stay by id; Chatter, Chatter II, the old
  // Game Sight III and Grandpa Wink's Packer steps go, and levels past a
  // step's new last level go, with their points back to the party. Classes
  // follow the trees (Wywee's Scout, Wink's Architect). Seeker's marks
  // (`scan.seeker`) are new and optional.
  62: (save) => dec9Trees(save),
  // Dec 9 (58-hikers-unlocks-and-crafters.md, sections 17 and 23): the hike
  // counts its minigame failures and Tier V wins for the pass's unlocks. A
  // hike in progress counts from here: both start at 0.
  63: (save) => countFromHere(save),
  // Dec 10 (59-injuries-slots-and-black-diamond.md, sections 1, 3 and 21): a
  // Black Diamond hike from before gets the party's injuries at 0 filled, and
  // older injury and passing-out lines get a source (`other`).
  64: (save) => partyInjuriesFrom(save),
  // Dec 10 (59-injuries-slots-and-black-diamond.md, sections 12 and 21): a
  // hiker who leaves keeps the area reached (`leftAtStage`). One who left
  // before has none: on a hike with areas, they're given the area reached
  // now, the most they could have seen (Claude's call).
  65: (save) => leftAtStageFromHere(save),
  // Dec 10 (59-injuries-slots-and-black-diamond.md, sections 16 and 18): a
  // Custom hike's dials gain `appetitePerDay` (Appetite lost once a day): an
  // older hike's rules are read again and get none a day, keeping their
  // per-phase value. A food card's `appetiteFrom` (why its Appetite changed)
  // is new and optional: an older card's change reads as a challenge's (a
  // loss) or Meatball Soup's (a gain).
  66: (save) => readCustomSave(save),
  // Dec 19 (72-pass-and-play.md, section 3.4): pass and play's `coop` is new
  // and optional. An older save has none, so it loads as single player.
  67: (save) => save,
  // Dec 20 (74-stamps-daily-and-pass-and-play.md, section 1.1): the Chosen
  // order is gone. A Chosen hike loads as Normal, on the turn of the player
  // whose hiker was up.
  68: (save) => chosenToNormal(save),
  // Dec 21 (76-daily-paths-geocache-and-gallery.md, section 11): the Geocache's
  // window (`geoCache`), `Tile.geoCacheOpened` and a daily try's `paths` are
  // new and optional, so an older save loads as it is.
  69: (save) => save,
  // Dec 21, part 2 (77-new-hikers-citro-tub-and-sounds.md, section 11): Wise
  // stops at Level 3 and the old Wise III goes; Mitchell's Wine Tasting II and
  // III swapped, so his learned ones go; Anni's Wine Expert is a Chef path;
  // the Gone Fishin' card is Citro Tub now.
  70: (save) => renameCards(dec21Trees(save), { 'gone-fishin': 'citro-tub' }),
  // Dec 21, part 5 (80-trail-recap-icon-costs-and-tier-v.md, section 1.1): the
  // hike keeps a trail record for its recap. One in progress starts its record
  // at the section it's on, with no moves (Claude's call). Item tiers stop at
  // IV: a Tier V placeholder becomes a Tier IV item of its type (section 4).
  71: (save) => trailFromHere(tierFourItems(save)),
  // Dec 22, part 3 (84-woods-monster-entrance-gift-and-song.md, section 7):
  // the Woods Monster rests by days (`woodsMonsterDay`), not once a biome. An
  // older save has none, so no rest is running; `monsterMet` is left unread.
  72: (save) => save,
  // Dec 22, part 4 (85-holiday-hikers-skill-trails.md, section 8): Presents
  // are remade, and the holiday hikers' old traits are Skill Trails now.
  73: (save) => holidayTrails(redPresents(save)),
  // Dec 24 (87-online-co-op.md, section 4.1): co-op hikes say how they're played;
  // every one so far is pass and play.
  74: (save) => (isRecord(save.coop) ? { ...save, coop: { mode: 'pass', ...save.coop } } : save),
  // Dec 25 (95-injuries-and-cash-out.md, section 1): a Custom hike from before
  // keeps bringing stats back up to 5; a daily plays as Medium.
  75: (save) => withRaiseDial(save),
  // Dec 25 (95, section 3.2): `cashedOut` is new and optional; a save without it wasn't.
  76: (save) => save,
  // Dec 25 (94-practice-postcards-and-version.md, section 2.4): a Custom hike's practices, Medium's.
  77: (save) => withPracticeDial(save),
  // Dec 25 (91-final-clean-up.md, section 7): Rocco's bundles still sold the four
  // node packs Phase 12c merged. One bought, or on a shelf, is a Resource Pack.
  78: (save) => mergedPacks(save),
  // Dec 25 (97-co-op-changes.md, section 7): in co-op each player has their own points.
  79: (save) => {
    splitPoints(save as unknown as GameState, 'down');
    return save;
  },
};

/** A Custom hike's (or a daily's) rules with its practices a challenge: Medium's 3. */
function withPracticeDial(save: SaveData): SaveData {
  const { custom } = save;
  if (!isRecord(custom) || !isRecord(custom.dials) || 'practices' in custom.dials) return save;
  const { practices } = DIFFICULTY.medium;
  return { ...save, custom: { ...custom, dials: { ...custom.dials, practices } } };
}

/** A Custom hike's rules with what an injury brings stats back up to: 5, as every hike did. */
function withRaiseDial(save: SaveData): SaveData {
  const { custom } = save;
  if (!isRecord(custom) || !isRecord(custom.dials) || 'injuryRaiseTo' in custom.dials) return save;
  const injuryRaiseTo = isRecord(save.daily) ? DIFFICULTY.medium.injuryRaiseTo : 5;
  return { ...save, custom: { ...custom, dials: { ...custom.dials, injuryRaiseTo } } };
}

/** This, without these keys. */
const without = (v: Record<string, unknown>, ...keys: string[]): Record<string, unknown> =>
  Object.fromEntries(Object.entries(v).filter(([k]) => !keys.includes(k)));

/** An older Present's grade, as the tier it has now. */
const GRADE_TIER: Readonly<Record<string, 1 | 2 | 3>> = { plain: 1, tier2plus: 2, tier3: 3 };

/**
 * Every Present in a save (a bag, a tile, the log) becomes a Red one of its
 * grade's tier at Quality 3 (85, section 8). One already opened, with its
 * items waiting for a Choosy pick, goes back in that hiker's bag unopened.
 */
function redPresents(save: SaveData): SaveData {
  const inside = (grade: unknown) => ({
    color: 'red',
    tier: GRADE_TIER[isString(grade) ? grade : ''] ?? 1,
    quality: 3,
  });
  const fix = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.map(fix);
    if (!isRecord(v)) return v;
    if (v.itemId === 'present' && isString(v.uid)) {
      const { grade, ...rest } = without(v, 'wrappedBy', 'colorway');
      return { ...rest, present: rest.present ?? inside(grade) };
    }
    if (v.kind === 'wrapped' || v.kind === 'presentOpened') {
      const { grade, itemId, ...rest } = without(v, 'recipe', 'wrappedBy', 'colorway');
      return {
        ...rest,
        ...inside(grade),
        ...(v.kind === 'wrapped' ? { paid: rest.paid ?? [] } : {}),
        ...(isString(itemId) ? { items: [{ itemId }] } : {}),
      };
    }
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, fix(x)]));
  };
  const { presentPick, ...rest } = without(save, 'lastPresentDay');
  const out = fix(rest) as SaveData;
  if (isRecord(presentPick) && Array.isArray(out.hikers)) {
    const n = isNumber(out.nextItemId) ? out.nextItemId : 0;
    const h = out.hikers.find(
      (x: unknown): x is SaveData => isRecord(x) && x.id === presentPick.hikerId,
    );
    if (h && isRecord(h.inventory) && Array.isArray(h.inventory.bag)) {
      h.inventory.bag.push({
        uid: `present-back-${n}`,
        itemId: 'present',
        present: inside(presentPick.grade),
      });
    }
  }
  return out;
}

/**
 * The holiday hikers' traits are gone (85, section 1): one in a hike from
 * before starts their first Skill Trail, free, with the classes they have now.
 */
function holidayTrails(save: SaveData): SaveData {
  const state = save as unknown as GameState & { hikers: (Hiker & Record<string, unknown>)[] };
  for (const h of state.hikers ?? []) {
    delete h.wishLists;
    delete h.lastWrapDay;
    const who = h.characterId ?? h.id;
    if (!['grammyClause', 'lelf', 'grinch', 'redolf'].includes(who)) continue;
    const trees = TREES_BY_HIKER.get(who);
    if (!trees || h.trails) continue;
    h.characterId = who;
    h.classes = [...new Set(trees.trees.map((t) => t.cls))];
    delete h.moraleType;
    startTrails(state, h);
  }
  return save;
}

/** The Tier V placeholders that went (80, section 4). The clothes were a Body one. */
const TIER_FIVE_ITEMS: Readonly<Record<string, { type: ItemType; slot?: 'body' }>> = {
  tier3Tool: { type: 'tool' },
  tier3Clothes: { type: 'clothes', slot: 'body' },
  tier3Trinket: { type: 'trinket' },
};

/**
 * Each Tier V placeholder a save holds (a bag, worn, a shop, the map, a
 * capsule) becomes a Tier IV item of its type at the same Quality, full. The
 * save's own seed picks which, so it's the same at every load, and the trail
 * log names it too. Clothes stay in their slot, so worn ones stay on.
 */
function tierFourItems(save: SaveData): SaveData {
  const rng = seedRng(hashText(`tier-four-items-${String(save.seed)}`));
  const swap: Record<string, string> = {};
  for (const [id, { type, slot }] of Object.entries(TIER_FIVE_ITEMS)) {
    const ofType = (state?: ItemsView) =>
      findableItems(type, 4, state).filter((d) => !slot || d.slot === slot);
    // A Custom hike with every one of them switched off still needs an item.
    const pool = ofType(save as ItemsView);
    swap[id] = pick(rng, pool.length ? pool : ofType()).id;
  }
  const walk = (v: unknown): unknown => {
    if (isString(v)) return swap[v] ?? v;
    if (Array.isArray(v)) return v.map(walk);
    if (!isRecord(v)) return v;
    const out: SaveData = Object.fromEntries(
      Object.entries(v).map(([k, x]) => [swap[k] ?? k, walk(x)]),
    );
    if (!isString(v.uid) || !isString(v.itemId) || !swap[v.itemId]) return out;
    // An item, not just its name: the old one's counters go, and it starts full.
    const { uid, itemId, quality } = out as unknown as ItemInstance;
    return withDefaults({ uid, itemId, ...(quality ? { quality } : {}) });
  };
  const { rng: own, ...rest } = save;
  return { ...(walk(rest) as SaveData), ...(own !== undefined ? { rng: own } : {}) };
}

/** A trail record from the section the hike is on now (80, section 1.1). A save it can't read keeps none. */
function trailFromHere(save: SaveData): SaveData {
  const state = save as unknown as GameState;
  try {
    recordSection(state);
    if (isHikeOver(state)) closeSection(state);
  } catch {
    delete state.trail;
  }
  return save;
}

/**
 * A Chosen hike as Normal (74, section 1.1). The turn goes to the owner of
 * the hiker who was up (player 1 when the morning still waited for its order,
 * or nobody was up), and that player counts as going first this phase, so the
 * other player's hikers who haven't acted still get their turn. From the next
 * phase on it's plain Normal. The day's order and the place in it go.
 */
function chosenToNormal(save: SaveData): SaveData {
  const coop = save.coop;
  if (!isRecord(coop) || coop.order !== 'chosen') return save;
  const hikers = Array.isArray(save.hikers) ? save.hikers.filter(isRecord) : [];
  const owner = isRecord(coop.owner) ? coop.owner : {};
  const ownerOf = (id: unknown): 0 | 1 => (typeof id === 'string' && owner[id] === 1 ? 1 : 0);
  const ids = hikers.map((h) => h.id).filter((id): id is string => typeof id === 'string');
  const set = (Array.isArray(coop.dayOrder) ? coop.dayOrder : []).filter(
    (id): id is string => typeof id === 'string' && ids.includes(id),
  );
  const rest = [
    ...ids.filter((id) => ownerOf(id) === 0),
    ...ids.filter((id) => ownerOf(id) === 1),
  ].filter((id) => !set.includes(id));
  const order = [...set, ...rest];
  const waiting = save.phase === 'morning' && coop.orderDay !== save.day;
  const upId = waiting ? undefined : order[isNumber(coop.place) ? coop.place : 0];
  const up = hikers.find((h) => h.id === upId && h.status === 'active');
  const player: 0 | 1 = up ? ownerOf(up.id) : 0;
  const kept = Object.fromEntries(
    Object.entries(coop).filter(([k]) => k !== 'dayOrder' && k !== 'orderDay' && k !== 'place'),
  );
  const turn = isRecord(coop.turn) ? coop.turn : {};
  return {
    ...save,
    coop: {
      ...kept,
      order: 'normal',
      turn: { at: typeof turn.at === 'string' ? turn.at : '', player, first: player },
    },
  };
}

/** Hikers who already left, on a hike with areas: the area reached now (59, section 21). */
function leftAtStageFromHere(save: SaveData): SaveData {
  if (!isNumber(save.stage) || !Array.isArray(save.hikers)) return save;
  const stage = save.stage;
  return {
    ...save,
    hikers: save.hikers.map((h: unknown) =>
      isRecord(h) && h.status === 'abandoned' && !isNumber(h.leftAtStage)
        ? { ...h, leftAtStage: stage }
        : h,
    ),
  };
}

/**
 * The party's injuries (59, section 3) on a save from before: a Black
 * Diamond hike (not Custom) starts at 0 filled. Older `injury` and
 * `passedOut` events get a source, and a passing out a cause.
 */
export function partyInjuriesFrom(save: SaveData): SaveData {
  const out: SaveData = { ...save };
  const level = save.difficulty === undefined ? undefined : readDifficulty(save.difficulty);
  if (
    level &&
    save.custom === undefined &&
    DIFFICULTY[level].partyInjuries &&
    !isRecord(save.partyInjuries)
  ) {
    out.partyInjuries = { filled: 0 };
  }
  if (Array.isArray(save.log)) {
    out.log = save.log.map((e: unknown) =>
      isRecord(e) && (e.kind === 'injury' || e.kind === 'passedOut') && !isRecord(e.source)
        ? {
            ...e,
            source: { kind: 'other' },
            ...(e.kind === 'passedOut' && !isString(e.cause) ? { cause: '' } : {}),
          }
        : e,
    );
  }
  return out;
}

/**
 * The unlocks' counts (58, section 23): a hike in progress starts them at 0.
 * A hike that had already ended has none, so its Past Hike doesn't count
 * them (Claude's reading of 58, sections 13 and 27).
 */
function countFromHere(save: SaveData): SaveData {
  if (!isRecord(save.counters) || !Array.isArray(save.hikers)) return save;
  if (isHikeOver(save as unknown as GameState)) return save;
  return {
    ...save,
    counters: {
      ...save.counters,
      minigameFails: isNumber(save.counters.minigameFails) ? save.counters.minigameFails : 0,
      tierVWins: isNumber(save.counters.tierVWins) ? save.counters.tierVWins : 0,
    },
  };
}

/** A save's Custom rules, read leniently (unknown keys dropped, numbers kept in range). */
export function readCustomSave(save: SaveData): SaveData {
  if (save.custom === undefined) return save;
  const { custom, customPreset, ...rest } = save;
  const rules = readCustomRules(custom);
  if (!rules) return rest;
  return {
    ...rest,
    custom: rules,
    ...(typeof customPreset === 'string' && customPreset ? { customPreset } : {}),
  };
}

/** `rules.stormFastLastBiome` is `rules.stormFastLastThird` now (56, section 13.1). */
export function renameStormRule(save: SaveData): SaveData {
  const rules = save.rules;
  if (!isRecord(rules) || !('stormFastLastBiome' in rules)) return save;
  const { stormFastLastBiome: fast, ...rest } = rules;
  return { ...save, rules: { ...rest, ...(fast ? { stormFastLastThird: true } : {}) } };
}

/** The results table's totals on an older save: empty, counting from the next event. */
export function addTotals(save: SaveData): SaveData {
  const state = save as unknown as GameState;
  const score = state.score as unknown;
  if (isRecord(score)) {
    if (!isRecord(score.by)) score.by = {};
    if (!isNumber(score.counted))
      score.counted = isNumber(state.nextEventId) ? state.nextEventId : 0;
  }
  return save;
}

/** The hike graph's fields on an older save: no history yet, and empty totals by hiker. */
export function hikeGraphFields(save: SaveData): SaveData {
  const state = save as unknown as GameState;
  if (!Array.isArray(state.history)) state.history = [];
  const score = state.score as unknown;
  if (isRecord(score)) {
    if (!isRecord(score.passedBy)) score.passedBy = {};
    if (!isRecord(score.craftedBy)) score.craftedBy = {};
  }
  return save;
}

/** A save from before `beaten`: it starts at 0. */
export function addBeaten(save: SaveData): SaveData {
  const state = save as unknown as GameState;
  const t = state.score;
  if (isRecord(t)) {
    if (!isNumber(t.beaten)) t.beaten = 0;
    if (!Array.isArray(t.beatenSeen)) t.beatenSeen = [];
  }
  return save;
}

/** A save from before the Storm: Lost 0, and a storm where the hike's rule gives one. */
export function addStorm(save: SaveData): SaveData {
  const state = save as unknown as GameState;
  for (const h of state.hikers ?? []) if (!isNumber(h.lost)) h.lost = 0;
  if (
    state.storm === undefined &&
    isRecord(state.rules) &&
    state.section &&
    !state.station &&
    stormInSection(state, state.sectionIndex ?? 0)
  ) {
    state.storm = { row: -1 };
  }
  return save;
}

/** A save from before levels: 'nightmare' renamed, and the classic shape saved on it. */
export function saveHikeShape(save: SaveData): SaveData {
  const out: SaveData = { ...save };
  if (save.difficulty !== undefined) out.difficulty = readDifficulty(save.difficulty);
  if (!isNumber(save.sectionRows)) out.sectionRows = CLASSIC_SECTION_ROWS;
  if (save.length !== 'normal' && save.length !== 'full') out.length = CLASSIC_LENGTH;
  if (!isRecord(save.rules)) out.rules = { ...CLASSIC_RULES };
  return out;
}

/** Old bites by Quality for the foods that now remember their eaters (1, 1, 1, 1, 2 before the audit). */
const OLD_TWO_BITES_AT_Q5 = new Set(['meatballSoup', 'oldSpaghettiFactory']);

/** A bitten Meatball Soup or Old Spaghetti Factory remembers its carrier as having eaten. */
export function rememberEaters(save: SaveData): SaveData {
  const state = save as unknown as GameState;
  for (const h of state.hikers ?? []) {
    for (const item of h.inventory?.bag ?? []) {
      if (!OLD_TWO_BITES_AT_Q5.has(item.itemId) || item.eatenBy) continue;
      if ((item.quality ?? 3) === 5 && item.bitesLeft === 1) item.eatenBy = [h.id];
    }
  }
  return save;
}

/** Marks a save's sections as not having met the Woods Monster yet. */
export function monsterNotMet(save: SaveData): SaveData {
  const state = save as unknown as GameState;
  for (const section of [state.section, state.station?.next]) {
    if (isRecord(section) && typeof section.monsterMet !== 'boolean') section.monsterMet = false;
  }
  return save;
}

/** The pop-up and the Trader's trades, for a save from before them. */
export function popupShops(save: SaveData): SaveData {
  const state = save as unknown as GameState;
  for (const section of [state.section, state.station?.next]) {
    for (const tile of Object.values(section?.tiles ?? {})) {
      const shop = tile.shop as unknown;
      if (!isRecord(shop) || shop.kind !== 'trader' || Array.isArray(shop.trades)) continue;
      const trade = {
        item: shop.item,
        wants: shop.wants,
        ...(shop.traded ? { traded: shop.traded } : {}),
      };
      tile.shop = { kind: 'trader', trades: [trade as TraderTrade] };
    }
  }
  // Mid-biome: its Merchant (or a new one). At a station, the next biome's opens when it starts.
  if (
    state.section?.tiles &&
    !state.section.popup &&
    !state.station &&
    typeof state.seed === 'number'
  ) {
    const placed = Object.values(state.section.tiles).find((t) => t.feature === 'merchant');
    if (placed) adoptPopup(state, placed);
    else startBiomePopup(state, true);
  }
  return save;
}

/** Gives the section's Trail Signs their tiles (a save from before they had any). */
export function signPicks(save: SaveData): SaveData {
  const state = save as unknown as GameState;
  if (state.section?.tiles && typeof state.seed === 'number') pickSignTargets(state);
  return save;
}

/** Takes the old challenge-space reward off every logged challenge's results. */
export function dropSpaceRewards(save: SaveData): SaveData {
  const log = (save as { log?: unknown }).log;
  if (!Array.isArray(log)) return save;
  for (const e of log) {
    if (!isRecord(e) || e.kind !== 'challenge' || !Array.isArray(e.results)) continue;
    for (const r of e.results) if (isRecord(r)) delete r.reward;
  }
  return save;
}

/** Swaps renamed item ids everywhere a save holds one: as a value, or as a key. */
export function renameItemIds(v: unknown, map: Readonly<Record<string, string>>): unknown {
  if (isString(v)) return map[v] ?? v;
  if (Array.isArray(v)) return v.map((x) => renameItemIds(x, map));
  if (!isRecord(v)) return v;
  return Object.fromEntries(
    Object.entries(v).map(([k, x]) => [map[k] ?? k, renameItemIds(x, map)]),
  );
}

/**
 * Cards renamed on Dec 5, old id → new id. Applied in one pass, so the old
 * opportunity becomes Bountiful before the challenge takes its name. The
 * hook game's card, Citro Tub then, was Gone Fishin' from here until Dec 21,
 * when it took the name Citro Tub back (77, section 11), so it keeps its id.
 */
export const RENAMED_CARDS: Readonly<Record<string, string>> = {
  'abandoned-ranger-station': 'bountiful-ranger-station',
  'creepy-ranger-station': 'abandoned-ranger-station',
  beekout: 'honey-beekout',
};

/** Fields that hold one card id, and fields that hold a list of them. */
const CARD_ID_KEYS = new Set(['cardId', 'over', 'alternative']);
const CARD_LIST_KEYS = new Set(['pool', 'lastPool', 'faceUp', 'guess', 'usedCards']);

/** Swaps renamed card ids wherever a save keeps one (only in card-id fields). */
export function renameCards(save: SaveData, map: Readonly<Record<string, string>>): SaveData {
  const swap = (id: unknown) => (isString(id) ? (map[id] ?? id) : id);
  const walk = (v: unknown): void => {
    if (Array.isArray(v)) {
      v.forEach(walk);
      return;
    }
    if (!isRecord(v)) return;
    for (const [k, x] of Object.entries(v)) {
      if (CARD_ID_KEYS.has(k) && isString(x)) v[k] = swap(x);
      else if (CARD_LIST_KEYS.has(k) && Array.isArray(x)) v[k] = x.map(swap);
      else walk(x);
    }
  };
  walk(save);
  return save;
}

/**
 * A save from before Phase 12f: its run was always the Meadow, the Boreal
 * Forest and the Alpine. A station's Cement Mixer offer is dropped, as are
 * the Taxi Service's marks and the log lines of either.
 */
function phase12fRun(save: SaveData): SaveData {
  const state = save as unknown as GameState & {
    rejoinsUsed?: number;
    station?: GameState['station'] & { rejoined?: true };
  };
  if (!Array.isArray(state.runBiomes) || !state.runBiomes.length) {
    state.runBiomes = [...CLASSIC_RUN];
  }
  delete state.rejoinsUsed;
  if (state.station) {
    delete state.station.rejoined;
    if ((state.station.special?.special as string | undefined) === 'cementMixer') {
      delete state.station.special;
    }
  }
  state.log = (state.log ?? []).filter((e) => {
    const kind = e.kind as string;
    if (kind === 'rejoined') return false;
    return !(kind === 'bought' && (e as { special?: string }).special === 'cementMixer');
  });
  return state as unknown as SaveData;
}

/** The paths that changed in Phase 12e, by hiker, and the path that starts them in each one's place. */
const CHANGED_12E: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  mom: {
    'mom-support': 'mom-support',
    'mom-merchant': 'mom-merchant',
    'mom-trekker': 'mom-packer',
  },
  gdog: { 'gdog-trekker': 'gdog-tailor' },
  grandpaWink: { 'wink-architect': 'wink-smith' },
};

function phase12eTrees(save: SaveData): SaveData {
  const state = save as unknown as GameState;
  let total = 0;
  for (const h of state.hikers ?? []) {
    const paths = h.characterId ? CHANGED_12E[h.characterId] : undefined;
    const trees = h.characterId ? TREES_BY_HIKER.get(h.characterId) : undefined;
    if (!paths || !trees || !h.trails) continue;
    h.classes = trees.trees.map((t) => t.cls);
    const treeOf = (id: string) => id.replace(/-t\d$/, '');
    const gone = h.trails.learned.filter((id) => treeOf(id) in paths);
    if (!gone.length) continue;
    // What the log says each step and level cost (the free start costs nothing).
    let refund = 0;
    for (const e of state.log ?? []) {
      if (e.kind === 'learned' && e.hikerId === h.id && gone.includes(e.stepId) && !e.start) {
        refund += e.cost;
      }
    }
    const first = h.trails.learned[0];
    const learned = h.trails.learned.filter((id) => !gone.includes(id));
    // Their starting step was on a changed path: that path's new Tier I starts them, free.
    if (first && gone.includes(first)) {
      const start = trees.trees.find((t) => t.id === paths[treeOf(first)]) ?? trees.trees[0]!;
      learned.unshift(start.steps[0]!.id);
    }
    // Only their free start, which stays as it was: nothing to reset.
    const same =
      learned.length === h.trails.learned.length &&
      learned.every((id, i) => id === h.trails?.learned[i]) &&
      !gone.some((id) => (h.trails?.levels?.[id] ?? 1) > 1);
    if (same) continue;
    h.trails.learned = learned;
    if (h.trails.levels) {
      const levels = { ...h.trails.levels };
      for (const id of gone) delete levels[id];
      h.trails.levels = levels;
    }
    if (h.trails.off) h.trails.off = h.trails.off.filter((id) => !gone.includes(id));
    syncTrailSlots(h);
    total += refund;
    state.log = [
      ...(state.log ?? []),
      {
        kind: 'trait',
        hikerId: h.id,
        trait: 'Skill Trails',
        text: `${h.name}’s changed paths were reset${refund ? `: ${refund} point${refund === 1 ? '' : 's'} back to the party` : ''}.`,
        id: state.nextEventId,
        day: state.day,
        phase: state.phase,
      },
    ];
    state.nextEventId += 1;
  }
  if (total) {
    const party = (state.party ??= { xp: 0, level: 0, points: 0 });
    party.points += total;
  }
  return save;
}

/** Biome 2's old id (before Phase 12d) and its new one. */
const OLD_BIOME = 'temperateRainforest';
const NEW_BIOME = 'borealForest';

/** Walks the save, renaming Biome 2's old id as a value and as a key. */
function renameBiomeIn(v: unknown): unknown {
  if (v === OLD_BIOME) return NEW_BIOME;
  if (Array.isArray(v)) return v.map(renameBiomeIn);
  if (!isRecord(v)) return v;
  const out: SaveData = {};
  for (const [k, x] of Object.entries(v)) out[k === OLD_BIOME ? NEW_BIOME : k] = renameBiomeIn(x);
  return out;
}

function renameBiome(save: SaveData): SaveData {
  // The RNG is numbers only; everything else might hold the id.
  const { rng, ...rest } = save;
  const out = renameBiomeIn(rest) as SaveData;
  return { ...out, ...(rng !== undefined ? { rng } : {}) };
}

/**
 * Every hiker's Skill Trails start over from the Path they started on (its
 * Tier 1, free; the first Path if that one's gone), and every point they
 * spent comes back: what the log says each step and level cost.
 */
function resetAllTrails(save: SaveData): SaveData {
  const state = save as unknown as GameState;
  let refund = 0;
  for (const h of state.hikers ?? []) {
    const trees = h.characterId ? TREES_BY_HIKER.get(h.characterId) : undefined;
    if (!trees) continue;
    // Only what they still hold: an older migration already refunded steps it took away.
    const held = new Set(h.trails?.learned ?? []);
    const levels = h.trails?.levels ?? {};
    for (const e of state.log ?? []) {
      if (e.kind !== 'learned' || e.hikerId !== h.id || e.start || !held.has(e.stepId)) continue;
      if (e.level && e.level > (levels[e.stepId] ?? 1)) continue;
      refund += e.cost;
    }
    const first = h.trails?.learned[0];
    const startTree = trees.trees.find((t) => first?.startsWith(`${t.id}-`)) ?? trees.trees[0]!;
    h.classes = trees.trees.map((t) => t.cls);
    h.moraleType = trees.moraleType;
    h.trails = { learned: [startTree.steps[0]!.id] };
    syncTrailSlots(h);
  }
  if (refund) {
    const party = (state.party ??= { xp: 0, level: 0, points: 0 });
    party.points += refund;
  }
  return save;
}

/** The four node packs, merged into the Resource Pack (37-item-tiers.md, section 7). */
const OLD_PACKS: Readonly<Record<string, NodeType>> = {
  forestPack: 'forest',
  riverPack: 'river',
  wildlifePack: 'wildlife',
  mountainPack: 'mountain',
};

/** One item (an instance, a placed shelter or a deal's card) for Phase 12c. */
function phase12cItem(v: SaveData): void {
  if (!isString(v.itemId)) return;
  const isInstance = isString(v.uid);
  const node = OLD_PACKS[v.itemId];
  if (node) {
    v.itemId = 'resourcePack';
    if (isInstance) v.node = node;
  } else if (v.itemId === 'resourcePack' && isInstance && !v.node && !v.everyNode) {
    // The old Resource Pack gave resources of any kind: every node.
    v.everyNode = true;
  }
  const def = ITEMS[String(v.itemId)];
  if (!def || !isInstance) return;
  if ((def.type === 'shelter' || def.type === 'trinket') && !isNumber(v.quality)) v.quality = 3;
  // A carried trinket that works while carried: its Quality 3 Mana (placed shelters have none).
  if (hasMana(def) && !('deploymentsLeft' in v)) v.durability = fullMana(def, 3);
}

/** A node pack sold after they were merged: the Resource Pack of its node, wherever it is. */
function mergedPacks(save: SaveData): SaveData {
  const walk = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.map(walk);
    if (!isRecord(v)) return v;
    const out = Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x)]));
    const node = isString(v.itemId) ? OLD_PACKS[v.itemId] : undefined;
    if (!node) return out;
    return { ...out, itemId: 'resourcePack', ...(isString(v.uid) ? { node } : {}) };
  };
  return walk(save) as SaveData;
}

/** Walks the whole save for items and blueprint lists (bags, shops, tiles, the next section). */
function phase12cWalk(v: unknown, key = ''): unknown {
  if (Array.isArray(v)) {
    if ((key === 'blueprints' || key === 'tempBlueprints') && v.every(isString)) {
      return [...new Set(v.map((id) => (OLD_PACKS[id] ? 'resourcePack' : id)))];
    }
    return v.map((x) => phase12cWalk(x));
  }
  if (!isRecord(v)) return v;
  phase12cItem(v);
  for (const [k, x] of Object.entries(v)) v[k] = phase12cWalk(x, k);
  return v;
}

function phase12cItems(save: SaveData): SaveData {
  // Everything but the RNG might hold an item (the log's ids get renamed too).
  const { rng, ...rest } = save;
  const out = phase12cWalk(structuredClone(rest)) as SaveData;
  return { ...out, ...(rng !== undefined ? { rng } : {}) };
}

/**
 * What every level past the first cost before save 72 (80, section 3: now its
 * step's tier). Refunds for steps that went before then give this back.
 */
const OLD_LEVEL_COST = 1;

/** The four crafting steps that had levels for crafting with no Energy (Nov 27 to 28). */
const FREE_CRAFT_STEPS = ['ellie-chef-t1', 'gdog-chef-t1', 'gdog-tailor-t1', 'wink-architect-t1'];

function refundFreeCraftLevels(save: SaveData): SaveData {
  const hikers = Array.isArray(save.hikers) ? (save.hikers as SaveData[]) : [];
  let refund = 0;
  const next = hikers.map((h) => {
    const trails = h.trails as { levels?: Record<string, number> } | undefined;
    const levels = trails?.levels;
    if (!levels) return h;
    const kept = { ...levels };
    for (const id of FREE_CRAFT_STEPS) {
      const level = kept[id];
      if (typeof level !== 'number') continue;
      refund += Math.max(0, level - 1) * OLD_LEVEL_COST;
      delete kept[id];
    }
    return { ...h, trails: { ...trails, levels: kept } };
  });
  const party = save.party as { points?: number } | undefined;
  if (!refund || !party) return { ...save, hikers: next };
  return { ...save, hikers: next, party: { ...party, points: (party.points ?? 0) + refund } };
}

function campRecapMark(save: SaveData): SaveData {
  const party = save.party as { xp?: number; level?: number } | undefined;
  if (!party || typeof party.xp !== 'number' || typeof party.level !== 'number') return save;
  const eventId = typeof save.nextEventId === 'number' ? save.nextEventId : 0;
  return { ...save, party: { ...party, recap: { xp: party.xp, level: party.level, eventId } } };
}

function skillTrails(save: SaveData): SaveData {
  const hikers = Array.isArray(save.hikers) ? (save.hikers as SaveData[]) : [];
  let xp = 0;
  const upgraded = hikers.map((h) => {
    const trees = typeof h.characterId === 'string' ? TREES_BY_HIKER.get(h.characterId) : undefined;
    xp += typeof h.xp === 'number' ? h.xp : 0;
    const rest = { ...h };
    delete rest.pendingLevels;
    if (!trees) return rest;
    const first = trees.trees[0]!.steps[0]!.id;
    return {
      ...rest,
      classes: trees.trees.map((t) => t.cls),
      trails: { learned: [first] },
      slots: [{ type: 'trail', traitId: first }],
      moraleType: trees.moraleType,
    };
  });
  const level = levelForXp(xp);
  const next: SaveData = {
    ...save,
    hikers: upgraded,
    // Then a level gave 1 point.
    party: { xp, level, points: level },
  };
  delete next.traitPick;
  return next;
}

/** Storm days become Rain (Phase 10.6). */
const noStorm = (w: unknown): unknown => (w === 'storm' ? 'rain' : w);

/**
 * Phase 10.6 (Simplify), for a version 19 save:
 * - Storm becomes Rain, today and in the forecast;
 * - nodes the weather changed go back to what they were;
 * - a Wonder still on this section's tiles becomes a quiet tile;
 * - a placed shelter becomes a set-up one: its nights left become its
 *   deployments left, and its owner is whoever placed it, or else the first
 *   hiker on its tile. Only one stays up on a tile (the one with the most).
 *   Shelters in packs keep their full deployments (nothing to change).
 */
function simplify(save: SaveData): SaveData {
  const out = structuredClone(save);
  if (isRecord(out.weather)) {
    out.weather.today = noStorm(out.weather.today);
    if (Array.isArray(out.weather.ahead)) out.weather.ahead = out.weather.ahead.map(noStorm);
  }
  const tiles = isRecord(out.section) && isRecord(out.section.tiles) ? out.section.tiles : {};
  for (const tile of Object.values(tiles)) {
    if (!isRecord(tile)) continue;
    for (const node of Array.isArray(tile.nodes) ? tile.nodes : []) {
      if (!isRecord(node) || !isRecord(node.weather)) continue;
      if (isString(node.weather.was)) node.type = node.weather.was;
      delete node.weather;
    }
    if (tile.wonder) {
      delete tile.wonder;
      tile.quiet = true;
    }
    if (Array.isArray(tile.shelters) && tile.shelters.length) {
      const firstHere = (Array.isArray(out.hikers) ? out.hikers : []).find(
        (h) => isRecord(h) && h.tileId === tile.id && h.status !== 'abandoned',
      );
      const converted = tile.shelters.filter(isRecord).map((s) => {
        const { nightsLeft, ...rest } = s;
        const by = isString(s.by) ? s.by : isRecord(firstHere) ? firstHere.id : undefined;
        return {
          ...rest,
          deploymentsLeft: isNumber(nightsLeft) ? Math.max(0, nightsLeft) : 0,
          ...(isString(by) ? { by } : {}),
        };
      });
      converted.sort((a, b) => b.deploymentsLeft - a.deploymentsLeft);
      tile.shelters = converted.slice(0, 1);
    }
  }
  return out;
}

/** Renamed roster ids (holiday-hikers-2), and the names that went with them. */
const RENAMED_HIKERS: Readonly<Record<string, { id: string; name: string; was: string }>> = {
  plannerWink: { id: 'preparedWink', name: 'Prepared Wink', was: 'Planner Wink' },
  showgirlGdog: { id: 'showqueenGdog', name: 'Showqueen Gdog', was: 'Showgirl Gdog' },
};

/**
 * A renamed hiker keeps everything: their id is swapped wherever it appears
 * whole (as a value or a key: the log, counters, trials…), and their name too.
 */
function renameHikers(save: SaveData): SaveData {
  const swap = (v: unknown): unknown => {
    if (isString(v)) return RENAMED_HIKERS[v]?.id ?? v;
    if (Array.isArray(v)) return v.map(swap);
    if (!isRecord(v)) return v;
    return Object.fromEntries(
      Object.entries(v).map(([k, x]) => [RENAMED_HIKERS[k]?.id ?? k, swap(x)]),
    );
  };
  const out = swap(save) as SaveData;
  if (!Array.isArray(out.hikers)) return out;
  const names = new Map(Object.values(RENAMED_HIKERS).map((r) => [r.was, r.name]));
  out.hikers = out.hikers.map((raw: unknown) =>
    isRecord(raw) && isString(raw.name) && names.has(raw.name)
      ? { ...raw, name: names.get(raw.name) }
      : raw,
  );
  return out;
}

/**
 * The first holiday zip's Presents had a `stuffed` flag: stuffed ones are
 * Tier 2+, the rest plain (holiday-hikers-2, "Changes"). Only a save made with
 * that build has any.
 */
function upgradePresents(save: SaveData): SaveData {
  const fix = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.map(fix);
    if (!isRecord(v)) return v;
    if (v.itemId === 'present' && v.grade === undefined) {
      const { stuffed, ...rest } = v;
      return { ...rest, grade: stuffed ? 'tier2plus' : 'plain' };
    }
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, fix(x)]));
  };
  return fix(save) as SaveData;
}

/** The color each older hiker already showed: their character's, else their spot's. */
function addPartyColors(save: SaveData): SaveData {
  if (!Array.isArray(save.hikers)) return save;
  const hikers = save.hikers.map((raw: unknown, i: number) => {
    if (!isRecord(raw) || isString(raw.color)) return raw;
    const id = isString(raw.id) ? raw.id : '';
    const known = [...STARTING_PARTY, ...TEST_HIKERS].find((c) => c.id === id)?.color;
    return { ...raw, color: known ?? PARTY_COLORS[i % PARTY_COLORS.length] };
  });
  return { ...save, hikers };
}

/** Levels start over at 0; XP reaching a level makes a level-up wait for camp. */
function upgradeLevels(save: SaveData): SaveData {
  if (!Array.isArray(save.hikers)) return save;
  const hikers = save.hikers.map((raw: unknown) => {
    if (!isRecord(raw)) return raw;
    const xp = isNumber(raw.xp) ? Math.max(0, raw.xp) : 0;
    const pending = levelForXp(xp);
    return { ...raw, xp, level: 0, ...(pending ? { pendingLevels: pending } : {}) };
  });
  return { ...save, hikers };
}

/** The Phase 4 node traits, now one trait each with the node as its setting. */
const NODE_TRAITS: Readonly<Record<string, { traitId: string; node: string }>> = {
  forestFinder: { traitId: 'finder', node: 'forest' },
  riverFinder: { traitId: 'finder', node: 'river' },
  creatureFinder: { traitId: 'finder', node: 'wildlife' },
  rockFinder: { traitId: 'finder', node: 'mountain' },
  forestHound: { traitId: 'hound', node: 'forest' },
  riverHound: { traitId: 'hound', node: 'river' },
  creatureHound: { traitId: 'hound', node: 'wildlife' },
  rockHound: { traitId: 'hound', node: 'mountain' },
};

/**
 * Phase 10a: each hiker gets their character's classes (none for anyone
 * unknown), and the old node traits keep working as Finder or Hound set to
 * their node.
 */
function upgradeTraits(save: SaveData): SaveData {
  if (!Array.isArray(save.hikers)) return save;
  const hikers = save.hikers.map((raw: unknown) => {
    if (!isRecord(raw)) return raw;
    const id = isString(raw.id) ? raw.id : '';
    const slots = Array.isArray(raw.slots)
      ? raw.slots.map((slot: unknown) => {
          if (!isRecord(slot) || !isString(slot.traitId)) return slot;
          const node = NODE_TRAITS[slot.traitId];
          return node ? { ...slot, traitId: node.traitId, setting: { x: node.node } } : slot;
        })
      : [];
    const classes = STARTING_PARTY.find((c) => c.id === id)?.classes ?? [];
    return { ...raw, slots, classes: Array.isArray(raw.classes) ? raw.classes : [...classes] };
  });
  return { ...save, hikers };
}

/** Phase 4's meters: one per node, each 0–10, starting at 8. */
const OLD_METER = { max: 10, start: 8 };
function oldMeters(): Record<string, number> {
  return Object.fromEntries(NODE_TYPES.map((n) => [n, OLD_METER.start]));
}

/**
 * The four node meters (0–10) become one bar: their average, scaled to the
 * bar's range. An Overfished Trial already running starts counting from here.
 */
function upgradeAbundance(save: SaveData): SaveData {
  const old = save.abundance;
  let level = freshAbundance();
  if (typeof old === 'number') level = old;
  else if (isRecord(old)) {
    const values = NODE_TYPES.map((n) => old[n]).filter(isNumber);
    if (values.length) {
      const average = values.reduce((a, b) => a + b, 0) / values.length;
      level = clampAbundance(Math.round((average / OLD_METER.max) * BALANCE.abundance.max));
    }
  }
  const trials = Array.isArray(save.trials)
    ? (save.trials as ActiveTrial[]).map((t) => {
        if (t.cardId !== 'overfished' || t.startAbundance !== undefined) return t;
        const x = { ...t.rolls.x, gain: t.rolls.x.gain ?? 3 };
        return { ...t, rolls: { ...t.rolls, x }, startAbundance: level };
      })
    : save.trials;
  return { ...save, abundance: level, ...(trials ? { trials } : {}) };
}

/** Side features on tiles already reached, from before they had wares. */
function upgradeTrailShops(save: SaveData): SaveData {
  const state = save as unknown as GameState;
  for (const tile of Object.values(state.section?.tiles ?? {})) {
    if (tile.feature && tile.visited && !tile.shop) rollTrailShop(state, tile);
  }
  return save;
}

/** A step 1 station (just `{ checkpoint }`) gets its theme, stock and next section. */
function upgradeStation(save: SaveData): SaveData {
  const station = save.station;
  if (!isRecord(station) || typeof station.themeId === 'string') return save;
  const state = save as unknown as GameState;
  state.station = openStation(state);
  return save;
}

/** The nights a shelter lasted before Phase 10.6 (its deployments − 1), for old saves. */
const shelterNights = (itemId: string) => Math.max(1, shelterDeployments(itemId) - 1);

/** Shelters stored as item ids become placed shelters with their full nights. */
function upgradeShelters(save: SaveData): SaveData {
  const section = save.section;
  if (!isRecord(section) || !isRecord(section.tiles)) return save;
  for (const [id, tile] of Object.entries(section.tiles)) {
    if (!isRecord(tile) || !Array.isArray(tile.shelters)) continue;
    tile.shelters = tile.shelters.map(
      (s, i) =>
        isString(s)
          ? { uid: `shelter-${id}-${i}-${s}`, itemId: s, nightsLeft: shelterNights(s) }
          : s,
      // (Version 19 turns nights left into deployments: see simplify().)
    );
  }
  return save;
}

/** An old item id's replacement (03-items.md, "Older items, merged or replaced"). */
const renamed = (id: unknown) => (isString(id) ? (RENAMED_ITEMS[id] ?? id) : id);

function upgradeItem(item: unknown): unknown {
  if (!isRecord(item) || !isString(item.itemId)) return item;
  // Wear and lost uses were recorded on items until they had durability and uses.
  const { wear, usesLost, ...rest } = item;
  const out = withDefaults({
    ...(rest as unknown as ItemInstance),
    itemId: String(renamed(item.itemId)),
  });
  if (isNumber(wear) && out.durability !== undefined)
    out.durability = Math.max(1, out.durability - wear);
  if (isNumber(usesLost) && out.usesLeft !== undefined)
    out.usesLeft = Math.max(1, out.usesLeft - usesLost);
  return out;
}

/** Ids shown in the trail log and on an open scavenge deal, renamed. */
function renameIds(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(renameIds);
  if (!isRecord(v)) return v;
  const out: SaveData = {};
  for (const [k, x] of Object.entries(v)) {
    if (k === 'itemId') out[k] = renamed(x);
    else if (k === 'items' && Array.isArray(x)) out[k] = x.map(renamed);
    else out[k] = renameIds(x);
  }
  return out;
}

/** Every item a save holds, renamed and filled in. */
function upgradeItems(save: SaveData): SaveData {
  const hikers = Array.isArray(save.hikers)
    ? save.hikers.map((h) => {
        if (!isRecord(h) || !isRecord(h.inventory)) return h;
        const inv = h.inventory;
        const equipped = isRecord(inv.equipped)
          ? Object.fromEntries(Object.entries(inv.equipped).map(([k, v]) => [k, upgradeItem(v)]))
          : {};
        const bag = Array.isArray(inv.bag) ? inv.bag.map(upgradeItem) : [];
        return { ...h, inventory: { ...inv, bag, equipped } };
      })
    : save.hikers;
  return {
    ...save,
    hikers,
    ...(Array.isArray(save.log) ? { log: renameIds(save.log) } : {}),
    ...(isRecord(save.scavenge) ? { scavenge: renameIds(save.scavenge) } : {}),
  };
}

/** A passed-out hiker gets a full countdown, and injuries past the line come down to it. */
function addCountdown(h: unknown): unknown {
  if (!isRecord(h)) return h;
  const out = { ...h };
  // A save this old has no level: Medium's limit.
  if (isNumber(out.injuries)) out.injuries = Math.min(out.injuries, injuryLimit({}));
  if (out.status === 'passedOut' && !isNumber(out.countdown)) {
    out.countdown = BALANCE.passOut.countdownNights;
  }
  return out;
}

/** The weather a version 5 save had ('stormy', 'sunny' or none), as today's, with a fresh forecast. */
function upgradeWeather(save: SaveData): WeatherState {
  const seed = isNumber(save.seed) ? save.seed : 0;
  const day = isNumber(save.day) ? save.day : 1;
  const w = freshWeather(seed, day);
  const old = save.weather;
  // Storm is gone (Phase 10.6): a stormy day is rain now.
  w.today = old === 'stormy' ? 'rain' : old === 'sunny' ? 'heatwave' : 'clear';
  return w;
}

/**
 * Puts a Wonder on a plain tile nobody has landed on, preferring one whose
 * nodes are all still hidden, so the map looks the same. Picked from the seed,
 * so loading the same save twice gives the same Wonder.
 */
function addWonder(save: SaveData): SaveData {
  const section = save.section;
  if (!isRecord(section) || !isRecord(section.tiles)) return save;
  const tiles = Object.values(section.tiles as Record<string, Tile>);
  if (tiles.some((t) => t.wonder)) return save;
  const plain = tiles
    .filter((t) => t.kind === 'normal' && !t.visited && !t.special && !t.feature && !t.revealedCard)
    .sort((a, b) => a.id.localeCompare(b.id));
  const hidden = plain.filter((t) => t.nodes.every((n) => !n.revealed));
  const spots = hidden.length ? hidden : plain;
  const seed = isNumber(save.seed) ? Math.abs(Math.floor(save.seed)) : 0;
  const tile = spots[seed % Math.max(1, spots.length)];
  const wonder = WONDERS[seed % WONDERS.length];
  if (!tile || !wonder) return save;
  tile.wonder = { id: wonder.id, decoys: Math.max(1, tile.nodes.length) };
  tile.nodes = [];
  return save;
}

/**
 * The challenge reset: retired cards leave the tiles and the open challenge
 * (a tile drops back to drawing on landing), then the current section's
 * unvisited challenge tiles get the new pool.
 */
function challengeReset(save: SaveData): SaveData {
  const state = dropGoneCards(save) as unknown as GameState;
  if (state.section && !state.section.pool) placePool(state);
  return save;
}

/**
 * Cards that no longer exist leave the tiles (a tile drops back to drawing
 * on landing), the open challenge, the sections' pools (this one's, the
 * next's and the last biome's) and the Infoboard's posters.
 */
export function dropGoneCards(save: SaveData): SaveData {
  const state = save as unknown as GameState;
  const known = (id: string | undefined) => !!id && !!CARDS[id];
  for (const tile of Object.values(state.section?.tiles ?? {})) {
    const card = tile.revealedCard;
    if (card && !known(card.cardId)) {
      delete tile.revealedCard;
      // What Binoculars and scouting said of it goes too: the tile draws anew.
      delete tile.guess;
      if (tile.scan) {
        delete tile.scan.kind;
        delete tile.scan.tier;
      }
    } else if (card?.alternative && !known(card.alternative)) delete card.alternative;
    if (Array.isArray(tile.guess) && !tile.guess.every(known))
      tile.guess = tile.guess.filter(known);
  }
  if (state.challenge && !known(state.challenge.cardId)) delete state.challenge;
  if (state.challenge?.alternative && !known(state.challenge.alternative.cardId))
    delete state.challenge.alternative;
  for (const section of [state.section, state.station?.next]) {
    if (!isRecord(section)) continue;
    if (Array.isArray(section.pool) && !section.pool.every(known))
      section.pool = section.pool.filter(known);
    const board = section.infoboard;
    if (board && Array.isArray(board.faceUp) && !board.faceUp.every(known))
      board.faceUp = board.faceUp.filter(known);
  }
  if (Array.isArray(state.lastPool) && !state.lastPool.every(known))
    state.lastPool = state.lastPool.filter(known);
  return save;
}

/**
 * Wyatt's new trees (Nov 26 evening): Smith Path became the Scout Trail, and
 * the Daredevil Loop's Rule Changer II and III became new steps. Steps that
 * no longer exist, and those two, are unlearned, and the points they cost
 * (from the log, or their tier's cost) go back to the party. A hiker left
 * with no step gets the new tree's first step in place of their starting
 * one, free. Classes follow the trees (Scout in place of Smith).
 */
function wyattTrees(save: SaveData): SaveData {
  const state = save as unknown as GameState;
  const CHANGED = new Set(['wyatt-daredevil-t2', 'wyatt-daredevil-t3']);
  const REPLACED: Readonly<Record<string, string>> = { 'wyatt-smith': 'wyatt-scout' };
  let refund = 0;
  for (const h of state.hikers ?? []) {
    const trees = h.characterId ? TREES_BY_HIKER.get(h.characterId) : undefined;
    if (!trees || !h.trails) continue;
    h.classes = trees.trees.map((t) => t.cls);
    const gone = h.trails.learned.filter((id) => !STEPS.has(id) || CHANGED.has(id));
    if (!gone.length) continue;
    for (const id of gone) {
      const learned = (state.log ?? []).find(
        (e) => e.kind === 'learned' && e.hikerId === h.id && e.stepId === id && !e.level,
      );
      const tier = Number(id.slice(-1));
      refund +=
        learned?.kind === 'learned'
          ? learned.cost
          : tier === 3
            ? BALANCE.trails.cost.tier3
            : tier === 2
              ? BALANCE.trails.cost.tier2
              : BALANCE.trails.cost.openTree;
    }
    h.trails.learned = h.trails.learned.filter((id) => !gone.includes(id));
    if (h.trails.off) h.trails.off = h.trails.off.filter((id) => !gone.includes(id));
    if (!h.trails.learned.length) {
      // Their starting step went: the tree that took its place starts them, free.
      const tree = REPLACED[gone[0]!.replace(/-t\d$/, '')];
      const first = trees.trees.find((t) => t.id === tree) ?? trees.trees[0]!;
      h.trails.learned = [first.steps[0]!.id];
    }
    syncTrailSlots(h);
  }
  if (refund && state.party) state.party.points += refund;
  return save;
}

/** Dec 9's reworked steps: their ids stay, but what was learned under them went (58, section 23). */
const REWORKED_DEC9: ReadonlySet<string> = new Set([
  'erin-support-t1',
  'erin-support-t2',
  'wyatt-scout-t3',
]);
/** A path that went, and the one that starts a hiker in its place (58, section 8). */
const REPLACED_DEC9: Readonly<Record<string, string>> = { 'wink-packer': 'wink-architect' };

/** What a step at this tier cost to learn, read from its id (`…-t2`). */
function tierCostOf(id: string): number {
  const tier = Number(/-t(\d)$/.exec(id)?.[1] ?? 1);
  const C = BALANCE.trails.cost;
  return tier === 4 ? C.tier4 : tier === 3 ? C.tier3 : tier === 2 ? C.tier2 : C.openTree;
}

/**
 * Dec 9's tree changes (58-hikers-unlocks-and-crafters.md, section 23), for a
 * hike in progress. Steps that went (not in the trees any more, or reworked
 * under the same id) are unlearned and their points come back to the party:
 * their tier's cost (nothing for the free start) and each level past the
 * first. A step kept with more levels than it has now drops to its last
 * one, and the levels past it come back too (Game Sight: 4 levels, now 2).
 * A hiker whose free start went starts on that tree's Tier I (Packer:
 * Architect), free. What the old steps did stays done: blueprints Tinkerer
 * taught, cards Prepper and Game Sight showed, tiers Prepper II lowered.
 */
function dec9Trees(save: SaveData): SaveData {
  const state = save as unknown as GameState;
  const levelCost = OLD_LEVEL_COST;
  let total = 0;
  for (const h of state.hikers ?? []) {
    const trees = h.characterId ? TREES_BY_HIKER.get(h.characterId) : undefined;
    if (!trees || !h.trails) continue;
    h.classes = trees.trees.map((t) => t.cls);
    const trails = h.trails;
    const levelOf = (id: string) => trails.levels?.[id] ?? 1;
    const first = trails.learned[0];
    let refund = 0;
    const learned: string[] = [];
    const levels = { ...(trails.levels ?? {}) };
    const gone: string[] = [];
    for (const [i, id] of trails.learned.entries()) {
      const found = STEPS.get(id);
      if (found && !REWORKED_DEC9.has(id)) {
        // Kept: only levels past its new last one come back.
        const most = levelCount(found.step);
        if (levelOf(id) > most) {
          refund += (levelOf(id) - most) * levelCost;
          levels[id] = most;
        }
        learned.push(id);
        continue;
      }
      refund += (i > 0 ? tierCostOf(id) : 0) + (levelOf(id) - 1) * levelCost;
      delete levels[id];
      gone.push(id);
    }
    if (!refund && !gone.length) continue;
    // Their free start went: its tree's Tier I (or the tree in its place) starts them, free.
    if (first && gone.includes(first)) {
      const treeId = first.replace(/-t\d$/, '');
      const tree =
        trees.trees.find((t) => t.id === (REPLACED_DEC9[treeId] ?? treeId)) ?? trees.trees[0]!;
      const start = tree.steps[0]!.id;
      if (!learned.includes(start)) learned.unshift(start);
    }
    trails.learned = learned;
    trails.levels = levels;
    if (trails.off) trails.off = trails.off.filter((id) => !gone.includes(id));
    if (trails.rolled) for (const id of gone) delete trails.rolled[id];
    syncTrailSlots(h);
    total += refund;
    state.log = [
      ...(state.log ?? []),
      {
        kind: 'trait',
        hikerId: h.id,
        trait: 'Skill Trails',
        text: `${h.name}’s changed steps were reset${refund ? `: ${refund} point${refund === 1 ? '' : 's'} back to the party` : ''}.`,
        id: state.nextEventId,
        day: state.day,
        phase: state.phase,
      },
    ];
    state.nextEventId += 1;
  }
  if (total) {
    const party = (state.party ??= { xp: 0, level: 0, points: 0 });
    party.points += total;
  }
  return save;
}

/** Steps that changed under the same id on Dec 21 (77, sections 5.1 and 5.2): unlearned, points back. */
const REWORKED_DEC21: ReadonlySet<string> = new Set([
  'hershal-support-t3',
  'mitchell-chef-t2',
  'mitchell-chef-t3',
]);

/**
 * Dec 21's tree changes (77, section 11), for a hike in progress. Wise
 * above its new last level drops to Level 3; the old Wise III and Mitchell's
 * Wine Tasting II and III are unlearned. Their points come back to the
 * party, as their `learned` log entries paid them (77, section 5.1): each
 * level past the last, and all of a step that went. A payment no longer in
 * the log comes back at today's price (the tier's cost, or a level's).
 * Anni's classes are read again from her trees (Wine Expert is Chef). The
 * log says what came back: "Hershal’s Skill Trail changed: 3 points back to
 * the party."
 */
function dec21Trees(save: SaveData): SaveData {
  const state = save as unknown as GameState;
  const levelCost = OLD_LEVEL_COST;
  let total = 0;
  for (const h of state.hikers ?? []) {
    const trees = h.characterId ? TREES_BY_HIKER.get(h.characterId) : undefined;
    if (!trees || !h.trails) continue;
    if (h.characterId === 'anni') h.classes = [...new Set(trees.trees.map((t) => t.cls))];
    const trails = h.trails;
    const levelOf = (id: string) => trails.levels?.[id] ?? 1;
    /** What learning this step at this level cost (level 1: learning it), from the log. */
    const paid = (stepId: string, level: number, otherwise: number): number => {
      const entry = (state.log ?? []).findLast(
        (e) =>
          e.kind === 'learned' &&
          e.hikerId === h.id &&
          e.stepId === stepId &&
          (e.level ?? 1) === level,
      );
      return entry?.kind === 'learned' && typeof entry.cost === 'number' ? entry.cost : otherwise;
    };
    const levels = { ...(trails.levels ?? {}) };
    const gone: string[] = [];
    let refund = 0;
    for (const id of trails.learned) {
      const found = STEPS.get(id);
      const most = REWORKED_DEC21.has(id) ? 0 : found ? levelCount(found.step) : 1;
      if (!found && !REWORKED_DEC21.has(id)) continue;
      if (levelOf(id) <= most) continue;
      for (let l = Math.max(1, most + 1); l <= levelOf(id); l++) {
        refund += paid(id, l, l === 1 ? tierCostOf(id) : levelCost);
      }
      if (most === 0) {
        delete levels[id];
        gone.push(id);
      } else {
        levels[id] = most;
      }
    }
    if (!refund && !gone.length) continue;
    trails.learned = trails.learned.filter((id) => !gone.includes(id));
    trails.levels = levels;
    if (trails.off) trails.off = trails.off.filter((id) => !gone.includes(id));
    syncTrailSlots(h);
    total += refund;
    state.log = [
      ...(state.log ?? []),
      {
        kind: 'trait',
        hikerId: h.id,
        trait: 'Skill Trails',
        text: `${h.name}’s Skill Trail changed: ${refund} point${refund === 1 ? '' : 's'} back to the party.`,
        bare: true,
        id: state.nextEventId,
        day: state.day,
        phase: state.phase,
      },
    ];
    state.nextEventId += 1;
  }
  if (total) {
    const party = (state.party ??= { xp: 0, level: 0, points: 0 });
    party.points += total;
  }
  return save;
}

export function serialize(state: GameState): string {
  return JSON.stringify(state);
}

export function deserialize(text: string | null | undefined): LoadResult {
  if (!text) return { ok: false, reason: 'empty' };

  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, reason: 'corrupt' };
  }
  if (!isRecord(data) || typeof data.saveVersion !== 'number')
    return { ok: false, reason: 'corrupt' };

  let save: SaveData = data;
  let version = data.saveVersion;
  if (version > SAVE_VERSION) return { ok: false, reason: 'tooNew' };
  while (version < SAVE_VERSION) {
    const migrate = MIGRATIONS[version];
    if (!migrate) return { ok: false, reason: 'unsupported' };
    try {
      save = migrate(save);
    } catch {
      return { ok: false, reason: 'corrupt' };
    }
    version += 1;
    save.saveVersion = version;
  }

  if (!looksLikeGameState(save)) return { ok: false, reason: 'corrupt' };
  return { ok: true, state: save };
}

function isRecord(v: unknown): v is SaveData {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isString = (v: unknown): v is string => typeof v === 'string';

function looksLikeHiker(v: unknown): boolean {
  if (!isRecord(v) || !isString(v.id) || !isString(v.tileId) || !isString(v.status)) return false;
  const stats = v.stats;
  return (
    isRecord(stats) &&
    isNumber(stats.energy) &&
    isNumber(stats.appetite) &&
    isNumber(stats.morale) &&
    isNumber(v.injuries) &&
    Array.isArray(v.slots) &&
    isRecord(v.abilityUses)
  );
}

/** Pass and play's state: two players, owners and a turn. */
function looksLikeCoop(v: unknown): boolean {
  return (
    isRecord(v) &&
    Array.isArray(v.players) &&
    // Two players, or up to four online (87, section 4.1).
    v.players.length >= 2 &&
    v.players.length <= (v.mode === 'online' ? BALANCE.online.players : 2) &&
    v.players.every((p) => isRecord(p) && isString(p.name)) &&
    isRecord(v.owner) &&
    isRecord(v.turn) &&
    isNumber(v.turn.player)
  );
}

/** A light shape check: enough to refuse a broken save instead of crashing later. */
function looksLikeGameState(v: SaveData): v is SaveData & GameState {
  const section = v.section;
  return (
    isNumber(v.seed) &&
    Array.isArray(v.rng) &&
    v.rng.length === 4 &&
    v.rng.every(isNumber) &&
    isNumber(v.day) &&
    PHASES.includes(v.phase as GameState['phase']) &&
    isRecord(section) &&
    isRecord(section.tiles) &&
    Array.isArray(section.lines) &&
    isString(section.trailheadId) &&
    Array.isArray(v.hikers) &&
    v.hikers.every(looksLikeHiker) &&
    isNumber(v.caps) &&
    isNumber(v.abundance) &&
    Array.isArray(v.scavengedToday) &&
    Array.isArray(v.usedCards) &&
    isRecord(v.counters) &&
    isRecord(v.weather) &&
    isString(v.weather.today) &&
    Array.isArray(v.weather.ahead) &&
    (v.scavenge === undefined || isRecord(v.scavenge)) &&
    (v.coop === undefined || looksLikeCoop(v.coop)) &&
    isNumber(v.nextEventId) &&
    Array.isArray(v.log)
  );
}
