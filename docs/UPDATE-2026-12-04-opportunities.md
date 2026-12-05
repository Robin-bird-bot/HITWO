# Update, December 4: opportunities, new challenges and the card reveal

Start after **the menu update** (`46-menu-and-trail-passes.md`, PRs #87 and #88) is merged. The spec is `47-opportunities-and-new-challenges.md`.

**The 13 new games are already written** (Wyatt asked for real game code): `patches/dec4-minigames.patch` is one commit on top of `main` at `4676e20` that adds them, playable in the testing tab, with their bots and tests, but not yet on any card. Apply it first (branch 0 below); the other branches wire them in and do the rest.

The changes:
- **Fixes:**
  - the minigame end screen shows what really happened to each hiker (not "−1 ENERGY" every time);
  - the **shortfall penalty** replaces the backup rule: a punishment takes what the hiker has, then adds the tier's penalty (I: −4 Energy … V: 2 injuries);
  - **Fly Swatter** has bigger, slower circles; each fly that lands eats a bite of a food item; when the fly limit (3–7 by tier) is reached the hiker fails and also loses the card's Energy.
- **Fall conditions:** a random Buzzed, Clumsy, Dejected, Sluggish or Brain Fog (1 phase at Tier I up to 3 days at Tier V) for Rope Swing, Coastal Cliff, Rock Climb, Falling Rocks and Sketchy Bridge.
- **The card reveal:**
  - a "!" and a drum sting stop the music;
  - a tier-colored card deals down from the top and flips to its poster;
  - the game's music starts;
  - a click lifts the card into the window.
  - Opportunities get a blue back and an arpeggio.
  - **Split Path** (the Choice space) deals two cards; click the one to play.
- **Opportunities return:**
  - everyone on the tile plays, and each keeps their own winnings, one use each;
  - the **prize ladder:** higher tiers give more, and some resource prizes become Morale (small) or Energy or Appetite (medium and big);
  - six new or reworked minigames (built): Rocco's Shell Game, Resource Memory, Snake Slots, Pinecone Plinko, Citro Tub and Abandoned Ranger Station;
  - six one-button ones in a new window;
  - **Hot Springs** for the cold and hot biomes: a soak takes the hiker's action for +2 Energy, +3 Morale and Refreshed; 3–8 soaks in all, then it's gone;
  - the rest are switched off.
- **New challenges (built):** Rope Swing, Beekout, Line-Off, Creepy Ranger Station, Rock Skipping (every biome), Coastal Cliff (Oregon Coast) and Floor Is Lava (Lava Lands).
- **Biome reskins:**
  - Rattlesnake (High Desert);
  - Mosquito Swatter (Marshland);
  - Fossil Dig (Painted Hills).
  - Dodge plays on ice in the Alpine and the Glacier Fields, and on a hot floor in the Lava Lands.
- **Two UNDERTALE placeholder songs:** It's Showtime! (opportunities) and Spookwave (the spooky games).
- **More (47, section 15):**
  - Chaotic Crafter's changed cards show their new type while still face down;
  - the skill tree's level boxes: learned greyed out, the next one highlighted, later ones locked-looking;
  - deleting a trail slot (with a confirm);
  - a big **encounter button** at the bottom of the map for the Merchant, Trader, Trail Infoboard and Hot Springs;
  - **Mystery spaces** always hold a challenge or an opportunity (50–50) of Tier I–III, in any biome.

## Files

| In this folder | Goes to | What |
| --- | --- | --- |
| `47-opportunities-and-new-challenges.md` | `docs/design/` | The spec |
| `UPDATE-2026-12-04-opportunities.md` | `docs/` | This file |
| `47-game-text.md` | `docs/design/` | The words for everything new: a copy of the Game Text doc's **New: Dec 4** tab (card text, buttons, how to play, the reveal and end-screen words, with IDs) |
| `patches/dec4-minigames.patch` | (apply it; don't copy it) | The 13 games, as one commit: `git am patches/dec4-minigames.patch` (75 files) |
| `mockups/minigames-dec4/gallery.png` | `docs/mockups/minigames-dec4/` | A still of each of the 13 games |
| `art/cards/backs/*.webp` | `public/assets/cards/backs/` | The 10 card backs (challenge and opportunity, Tiers I–V), 560 × 784 |
| `art/audio/sfx/reveal-*.ogg`, `.mp3` | `public/assets/audio/sfx/` | The 8 reveal stings (47, section 3.3) |
| `art/audio/music/ut-its-showtime.*`, `ut-spookwave.*` | `public/assets/audio/music/` | The two placeholder songs, looped and leveled (47, section 4.1) |
| `mockups/cards/` | `docs/mockups/cards/` | The card-back sheet and the page that draws them, with its fonts |

- **Manifests:**
  - add the 8 sound ids to `public/assets/audio/manifest.json` (47, section 3.3);
  - add the 2 pieces to `public/assets/audio/music/manifest.json`, copied exactly from 47, section 4.1.
- **Add this row to CLAUDE.md's table:**

  `| docs/design/47-opportunities-and-new-challenges.md | Opportunities, new challenges and the card reveal (Dec 4): the end screen's real changes, the shortfall penalty (replaces the backup rule), Fly Swatter's per-fly cost, Fall conditions, the "!" + deal + flip reveal with tier card backs and stings (Split Path deals two), It's Showtime! and Spookwave, opportunities rebuilt (everyone plays, own winnings, one use each, the prize ladder; six minigames, six one-button, Hot Springs with 3–8 soaks), seven new challenges, three biome reskins, ice and hot Dodge floors, biome-only cards; the station engine; section 15: Chaotic Crafter backs, skill-tree level looks, deleting slots, the encounter button, Mystery spaces. |`
- **Elsewhere in the docs:**
  - add the two songs to `40-music-placeholders.md`'s list;
  - strike the backup rule's first two bullets in `24-challenges-reset.md`, section 2, pointing to 47, section 1.2.

## Branches

0. **`dec4-minigames`:** the patch, as it is.
   - `git checkout -b dec4-minigames main` then `git am patches/dec4-minigames.patch`.
   - Run `npm test`, `npx tsc -b` and `npm run lint`: all should pass (on our copy: 261 files, 3640 tests).
   - Open the testing tab: the **Opportunities** category, and the new games under Move, Search and Reaction. Try a few by hand.
   - Its own PR, merged before the rest.
1. **`fixes-and-falls`:** sections 1 and 2.
   - `changesOf` and the end-screen rows;
   - the shortfall penalty (Morale counts; Appetite and Energy don't);
   - Fly Swatter's new rules (a bite per fly; the fly limit fails the hiker, with the card's Energy);
   - the `fall` effect on its five cards.
   - Their tests.
2. **`card-reveal`:** sections 3 and 4, with **Split Path** (15.5).
   - `CardReveal` and the `reveal` stage;
   - the backs and the stings;
   - Split Path's two cards (replaces `ChoicePicker`);
   - the songs and the music wiring (immediate starts, `OWN_PIECE` lists, the `opportunity` place).
3. **`ui-fixes`:** section 15.1–15.4 and 15.6.
   - Chaotic Crafter's backs;
   - the skill tree's level looks;
   - deleting slots;
   - the encounter button (Merchant, Trader, Infoboard now; Hot Springs joins in branch 4);
   - Mystery spaces.
4. **`opportunities`:** sections 5–7, and the `biomes` field (9.3), which Hot Springs needs.
   - The rules, `resolveMinigameOpportunity` and the end screen's words;
   - the six built games on their cards (8.8), with the `resources` setting and real packs;
   - `OpportunityWindow` with its six;
   - Hot Springs: soaks, the `soak` action, and its encounter button.
5. **`new-challenges`:** the seven built games on cards (8.8), Coastal Cliff's `fell`, the three reskins and the Dodge floors (sections 8, 9.1, 9.2).

Each branch is a PR of its own, in this order.

## Decisions
- **Wyatt:**
  - the end screen shows the real effects;
  - the shortfall penalty and its tier list (II with Bleeding, V with 2 injuries); Morale counts as a shortfall; Appetite doesn't (below 0 it's already an injury);
  - Fly Swatter: bigger and slower circles, 1 bite of food per fly, 3–7 flies allowed; enough flies to fail also costs Energy;
  - the five Fall conditions and their lengths, on those five challenges;
  - the reveal: the "!", the music stopping, the deal from the top, the flip to the poster, the game's music during the preview, the click to lift, about 1.5 s with a click to skip, and revealed cards dealing face up;
  - Split Path deals two challenge cards from the top, they flip, and the player clicks one;
  - the card backs: topo lines with no trail or compass, the centered medallion, the ribbon just below the middle, the upright tier numerals, and every color in the table;
  - the stings: a tom (I), a taiko (II), war drums with orchestra stabs 1–3 (III–V), no pitch-down; the arpeggio runs low, mid and high (III+) for opportunities;
  - the songs (Showtime for opportunities, Spookwave for the spooky games);
  - everyone plays opportunities and keeps their own winnings; one use each ("Fair");
  - higher tiers give more, and some resource prizes become Morale (weaker) or Energy or Appetite (better);
  - Hot Springs: a soak is the hiker's turn, +2 Energy, +3 Morale and Refreshed; 3–8 soaks in all, 4 most likely, 8 rare; gone when used up;
  - every opportunity and challenge on the lists, with his rules for each (Rocco's double or nothing, Memory's lives, the slot machine's free first spin, its shown cost, Cash Out, the snakes and 5 spins, Plinko's rare edges, Citro Tub as fishing, the dark station with a headlamp that walls block, Predator's Den's 1–4);
  - the games built as real game code, in this update;
  - section 15: Chaotic Crafter's backs, the skill tree's three looks, deleting slots, the encounter button at the bottom, Mystery spaces (50–50, Tier I–III, any biome, his description);
  - the reskins, the ice and hot floors;
  - dropping Gold Panning, Tide Pools and Trail Magic;
  - he'll paint the posters.
- **Claude's calls:**
  - the end screen reads a before-and-after diff of the dry run, not the log;
  - the shortfall's details: once per hiker per challenge, Energy keeps its floor;
  - Bleeding's 2 phases in the shortfall;
  - Mosquito Swatter's mosquitoes biting the hiker (1 Energy each) instead of the food, and its fail costing Appetite;
  - the reveal's timings and its handling of queues, reduced motion and Minigame Master;
  - the pop-up playing the game's music instead of the briefing piece;
  - the stings' levels;
  - Spookwave's loop with its tail;
  - which old opportunities are off;
  - the prize ladder's numbers (5.3);
  - the opportunity end screen's words;
  - the cards staying on the tile until the whole party has used them;
  - spins paid from the spinner's own pack;
  - every game's rules and numbers where the lists left them open: the controls, the tier tables, the station's floor plans, the bears and ants, the bots;
  - every bracketed number, punishment, node and "From" tier for the new cards;
  - the Citro Tub catches;
  - Hot Springs' soak weights and Refreshed's 1 day;
  - Mystery's cards from the whole lists, and kept out of the pool (so scouting shows "?");
  - the encounter button's look and words; the skill tree's grey, gold and dashed looks; the delete confirm;
  - Wine Expert's swapped cards showing their new type face down too;
  - biome cards joining their pool first;
  - the placeholder posters.

## Screenshots for Wyatt
- The reveal: the "!" over a hiker, the card mid-deal, mid-flip, and face up waiting, for a Tier I challenge, a Tier V challenge and a Tier II opportunity.
- An end screen with a punishment that has Bleeding, going back and a shortfall penalty, and one with a Fall.
- Fly Swatter at Tier I with its fly counter.
- The opportunity end screen (WINNINGS!) and the `OpportunityWindow` with two hikers, one used.
- One still from each new game (the patch's gallery has them; take fresh ones once they're on cards), and the three reskins.
- Split Path's two cards, face up.
- The encounter button on a Merchant tile and on Hot Springs; the skill tree's side panel with a level-2-of-3 step; Pick a Trail Slot with DELETE and its confirm; a Chaotic Crafter deal with a changed card face down.
- Dodge on ice in the Alpine, and on the hot floor in the Lava Lands.
