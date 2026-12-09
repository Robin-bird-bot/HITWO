# 56. Custom mode, the new Black Diamond, and Shop changes

This builds on spec 55 (the Shop and the five new hikers), which is merged (PRs #157 to #171, Dec 8). The menu's **Custom** button (How Do You Hike?, now `SOON`) opens Part A.

It comes from Wyatt's plan (Dec 8): Custom mode next, then a cleanup phase (the art, bug fixes and text still needed), then the phone version, then multiplayer. On Dec 8 (11:54) he added the Black Diamond rework and the Shop changes to this update, and took one rule out of Custom; at 13:01 he added Black Diamond's areas, fire, smog, music and Endless, fiery Dodge walls, and a plush rule; at 13:40, smog only in the afternoon and night, more animated colors, and Custom's twists and helpers.

The words are in `56-game-text.md` (the Game Text doc's **New: Dec 8, Custom** tab); Black Diamond's music sketches are in `56-black-diamond-music.md`. Numbers in [brackets] are first guesses, marked `TODO(wyatt)`. The mock-ups are in `docs/mockups/dec8/`.

What's in it:
- **Part A: Custom mode** (1 to 9). What Custom is, its rules, its twists and helpers (with a golden caps multiplier), minigames and items, hardness, golden caps, presets, the window, during and after, under the hood.
- **Part B: the new Black Diamond** (10 to 18). The Nightmare Lands and its fiery Dodge, one long biome in three areas (The Ashes, The Embers, The Blaze) growing more fiery, the party starting at level 3, the storm catching up at each area, smog, Endless past the summit, its music, and what else changes.
- **Part C: Shop changes** (19 to 23). Player colors (in place of token rings), new flags, a cooler Prismatic card with portraits to match, no more choice packs, and repeats that pay when they're revealed.
- **Part D: plush hikers** (24). Very low Stuffing turns their traits off.
- **The rest** (25 to 29). Saving, numbers, tests, not in this update, decisions.

**Branches, in order, one PR each:**
1. `nightmare-lands` (Part B except Endless: 10 to 14, 16 to 18). It goes first: Custom reuses its tier rule, its starting level and its biome.
2. `nightmare-endless` (15).
3. `custom-rules` (9: the rules in the hike's state, and everything that reads them).
4. `custom-window` (1, 6, 7, 8: the menu, the window, presets, the end board and Past Hikes).
5. `player-colors-and-flags` (19, 20, 21).
6. `packs-and-repeats` (22, 23).
7. `plush-low-stuffing` (24).

The pass migration (25) goes with whichever branch first needs each field.

---

# Part A: Custom mode

Wyatt's answers on what Custom holds:
- **The rules a player can change:**
  - the biomes and length;
  - the difficulty dials;
  - the Storm, the weather and the nights;
  - and (his addition) **which minigames** can come up and **which items**.
- **Party size stays four.**
- **Golden caps:** "Scaled by hardness, but half caps. No caps with custom minigames or items selected."
- **Setups:** saved as **presets**.
- **Hikers:** only the ones the pass has unlocked.
- **Dec 8, 11:54:** "For custom game, get rid of the Woods Monster option. Everything else looks good."

## 1. What Custom is

A Standard hike with its rules set by hand.
- **The way in:** How Do You Hike? → **Custom** → Pick a Trail Slot → **the Custom Hike window** (7) → Hiker Select → packing → the hike.
  - The window takes How Hard?'s place: it's where the level would be picked.
- **Hiker Select** is as usual: four hikers, only the ones the pass has unlocked (Locked hikers still need keys).
- **Everything else** plays as on any hike: the same map, challenges, stations, nights and end board, with the rules below.
- **The Tutorial and Black Diamond's tracker** are untouched. A Custom hike isn't a Black Diamond try, even with every dial at Black Diamond's.

## 2. The rules

Every rule starts at **Medium's** value (the first time, and after `RESET`). Each is a row of buttons (a segmented control, like How Hard?'s length), with one line under it saying what it does.

### 2.1 Trail

Mock-up: `custom-trail.png`.

| Rule | Choices | Medium | What it sets |
|---|---|---|---|
| **Biomes** | 1 · 2 · 3, then a biome for each: any of the 12, or **Random** | 2, both Random | `runBiomes` |
| **Tiles a biome** | 4 · 5 · 6 · 7 · 8 · 9 | 7 | the middle rows per section |

- **Random** picks, when the hike is made, from the slot that place would use at that length (`slotsFor`). So a hike of all Randoms still ends on a peak, as Standard does.
  - With 1 biome, Random picks from the peaks' slot.
  - Random never picks the Nightmare Lands: it's in no slot (10.1).
- **Picked biomes** go in the order shown. Any biome can be in any place, and one biome can be picked twice (Claude's call).
  - **The Nightmare Lands** (Part B) can be picked, in any place. Its tile says `BURNED · ABUNDANCE DROPS ×2`.
- **The biome picker:** a small panel under the tile, with a chip for each biome (its pass color and name) and Random first.
- **Tiles a biome** sets the section's middle rows directly, in place of the level's multiplier (Easy 5, Medium 7, Hard 6).

### 2.2 Challenges

Mock-up: `custom-challenges.png`.

| Rule | Choices | Medium | What it sets |
|---|---|---|---|
| **Challenges** | 2 · 3 · 4 · 5 · 6 · 7 · 8 · 9 in 10 tiles · Every tile | 5 in 10 | `challengeShare` (0.2 to 1) |
| **Challenge tier** | 2 easier · 1 easier · As the biome · 1 harder · 2 harder · **III → IV → V** · Always V | As the biome | `challengeTierOffset` (−2 to +2), or `fixedTiers`: `[3, 4, 5]` · `[5]` (18.1) |
| **Opportunities** | 0 · 1 · 2 · 3 extra a biome | 0 | `opportunitiesPerSection` |

- **III → IV → V** is Black Diamond's rule (11.2): the whole trail is cut into thirds by row, Tier III, then IV, then V.
- **The Woods Monster has no rule** (Wyatt, Dec 8). In Custom he comes as on Medium (`woodsMonsterMultiplier` 1), and he has no tile in Minigames (3.1).

### 2.3 Survival

Mock-up: `custom-survival.png`.

| Rule | Choices | Medium | What it sets |
|---|---|---|---|
| **Injuries** | The 1st · 2nd · 3rd · 4th passes them out | The 3rd | `injuryLimit` (1 to 4) |
| **Appetite each phase** | 0 · 1 · 2 | 0 | `appetitePerPhase` |
| **Luck** | −2 · −1 · 0 · +1 · +2 | 0 | `luckBonus` |
| **Rare finds** | Much rarer · Rarer · Usual · More · Many more | Usual | `rarityMultiplier`: 0.8 · 0.9 · 1 · 1.2 · 1.5 |
| **Packing** | +2 items · +1 · Usual · At most 3 · At most 2 | Usual | `kitPicks`: `{ add: 2 }` · `{ add: 1 }` · `{ add: 0 }` · `{ max: 3 }` · `{ max: 2 }` |
| **The party starts at** | Level 0 · 1 · 2 · 3 · 4 · 5 | Level 0 | `startLevel`, with [2] points a level to spend (12) |

- The starting level comes from Black Diamond's (12), so Custom can copy it. Its line: "With 2 points a level to spend before the first step. Black Diamond starts at Level 3."
- Six rules don't fit the pane's height at every size: the pane scrolls when they don't.

### 2.4 Shops

| Rule | Choices | Medium | What it sets |
|---|---|---|---|
| **Prices** | ×0.75 · ×0.9 · Usual · ×1.15 · ×1.3 | Usual | `shopPriceMultiplier` |
| **The Merchant** | Every biome · Now and then | Every biome | `merchantEachBiome` |

### 2.5 Storm, weather and nights

| Rule | Choices | Medium | What it sets |
|---|---|---|---|
| **The Storm** | Off · Last biome · Every biome · Every biome, faster in the last third | Off | `rules.storm`, `rules.stormFastLastThird` (13.1) |
| **Weather** | As the biome · Always clear · Always rain · Always snow · Always wind · Always heatwave · Changes every day | As the biome | `custom.weather` (9.4) |
| **Night events** | Fewer · A few less · Usual · More · Many more · Every night | Usual | `nightEventChanceMultiplier`: 0.5 · 0.7 · 1 · 1.2 · 1.5; Every night: `nightEventsCertain` |

- The Storm is the rule spec 54 kept for Custom (its game text: "A storm follows the party up the trail, one row a morning.").
- "Faster in the last third" is Black Diamond's new rule (13.1). With 3 biomes of the same length, the last third is the last biome, as before.
- "Every night" is Black Diamond's: every exposed hiker is hit every night; a watch still keeps them safe.
- **No night events at all** is a helper now (2.6, Wyatt's list), so it's off this rule.

### 2.6 Twists and helpers (the eighth tab)

Mock-ups: `custom-twists.png`, `custom-helpers.png`.

**Wyatt (Dec 8, 13:40):** "Let's add random mode as a challenge to custom. … Let's also add smog and perma smog (which takes place in morning too), energy drain (which subtracts 1 energy every phase like hunger drain), Quality Control (makes every item have -2 quality), Garbage mode (makes every item only capable of quality 1), and any other challenges you can think to add. Each challenge that's added to the game adds a small multiplier to the final cap count, some of the challenges are the same, just a tier higher that adds a slightly higher cap multiplier (Smog - Perma Smog, Quality Control - Garbage Mode). Also add some quality of life additions which significantly lowers the cap multiplier: Perfection Tracker …, No night events, All crafting tiles revealed …, Better crafting luck …, etc."

**The name:** in the game a "challenge" is already a tile's minigame, and Custom already has a Challenges tab. So Wyatt's challenges are **twists**, and his quality-of-life additions **helpers**, in a tab of their own: **Twists**, the eighth (Claude's call on the names).

- **Each twist is a row** with `OFF`, its step, and (for a pair) its higher step, and its multiplier at the end. **Each helper** is `OFF` · `ON`, with its multiplier.
- **The multiplier** multiplies the golden caps the hike pays (5): every twist's and helper's together. Twists raise it a little; helpers lower it a lot.
- **They don't change the hardness** (4). The hardness is the dials; twists and helpers are only in the multiplier.
- **A twist or helper that overrides a dial** greys that dial with a line saying so: Random Mode greys Challenge tier ("RANDOM MODE DECIDES"); No Night Events greys Night events.

**Twists: harder, more golden caps**

| Twist | Steps | What it does | × caps |
|---|---|---|---|
| **Random Mode** (Wyatt) | Off · On | Every challenge (and opportunity) is any tier, I to V, evenly, and comes from any biome's cards. Challenge and extreme spaces still add on top (at most V). "You could experience tier V in biome 1 and tier I in biome 3." | [1.15] |
| **Smog** (Wyatt) | Off · Smog · **Perma Smog** | Smog (14) in every biome: Smog each afternoon and night; Perma Smog in the morning too. | [1.1] · [1.2] |
| **Energy Drain** (Wyatt) | Off · −1 a phase · −2 a phase | Every active hiker loses Energy at the end of every phase, as Appetite each phase does (a plush loses Stuffing). | [1.1] · [1.2] |
| **Quality Control** (Wyatt) | Off · Quality Control · **Garbage Mode** | Every item a hiker gets (packed, found, crafted, bought, a reward, a present) is 2 Quality lower, at least 1; Garbage Mode: every item is Quality 1. | [1.1] · [1.2] |
| **Burned Woods** | Off · Burned · Scorched | Abundance drains twice as fast in every biome, as in the Nightmare Lands (10.2); Scorched: three times. | [1.1] · [1.2] |
| **Heavy Packs** | Off · −1 slot · −2 slots | Each hiker's bag holds fewer items. | [1.05] · [1.1] |
| **Fragile Gear** | Off · Fragile · Paper Thin | Clothes lose durability twice as fast (Paper Thin: three times). | [1.05] · [1.1] |
| **Closed Shops** | Off · On | Ranger stations sell nothing (their rest, Workbench and services still work). The Merchant still comes. | [1.1] |
| **One Life** | Off · On | A hiker who passes out is out of the hike at once (left behind, as at a checkpoint). | [1.15] |
| **No Tending** | Off · On | Tend can't be used. | [1.05] |
| **Speed Hike** | Off · On | Reach the summit by day [1.5] × the trail's middle rows (rounded up; Medium's 14 rows: day 21), or the hike ends that night. The day bar shows `DAY 9 OF 21`. | [1.1] |

Random Mode, Smog and Perma Smog, Energy Drain, Quality Control and Garbage Mode are Wyatt's; the rest are Claude's (cut any).

**Helpers: easier, fewer golden caps**

| Helper | What it does | × caps |
|---|---|---|
| **Perfection Tracker** (Wyatt) | A window (2.7) showing what each score row needs for a perfect grade, and where the party and each hiker are. | [0.85] |
| **No Night Events** (Wyatt) | Nothing happens to hikers in the night. | [0.7] |
| **All Crafting Revealed** (Wyatt) | A crafting deal's 9 cards are all face up, so the crafter picks any one, not one of the 3 they flip. | [0.85] |
| **Better Crafting Luck** (Wyatt) | Higher tiers come up more when crafting: a card is a tier higher [35] % of the time (usually [10] %), and trinkets roll [30/35/25/10] % for Tiers I–IV (usually 55/30/12/3). | [0.85] |
| **Map Revealed** | Every tile's nodes and challenge show from the start of each section (smog still covers them). | [0.75] |
| **Extra Heart** | Every minigame that counts hearts, lives or strikes gives one more. | [0.8] |
| **Slower Minigames** | Minigames run at [80] % speed. Kind for anyone who finds them fast. | [0.7] |
| **Bigger Packs** | Each hiker's bag holds 2 more items. | [0.85] |

Perfection Tracker, No Night Events, All Crafting Revealed and Better Crafting Luck are Wyatt's; the rest are Claude's.

- **The multiplier** is kept between [0.25] and [3], and shown to two decimals.
- **The tab's head:** `TWISTS ×1.39 · HELPERS ×0.85 · GOLDEN CAPS ×1.18`.
- **Twists and helpers can be mixed;** a pair's steps can't both be on (it's one row).

### 2.7 The Perfection Tracker

With the helper on, a `PERFECT?` button joins the top bar (beside the party level). It opens a window:
- **One row for each score row** (Challenges, Caps, Items crafted, Party level, Days, Injuries, Hikers lost), each with:
  - where the party is now ("12 passed of 14 faced · ×1.5");
  - what a P needs, and a P+ ("P at ×1.6 · P+ at ×1.9"), from the score's own targets for this hike's length;
  - a bar to the P mark, green when it's there and amber when it's behind;
  - for Days, the day a P needs the summit by.
- **Where each hiker is at:** a strip of the four hikers with their own share: challenges passed and faced, items crafted, injuries.
- It updates live, and uses the same numbers the end board will (`scoreCard` and its targets), so a P on the tracker is a P on the board.

## 3. Minigames and items

### 3.1 Minigames

Mock-up: `custom-minigames.png`.

**Wyatt:** "the option to select which minigames to choose from."

- **The grid:** the Minigame Gallery's tiles (`GALLERY_TILES`), by its categories (Movement and dodging, Puzzle and logic, Memory, Search, Reaction and timing, Rhythm, Guess and luck, Opportunities), each tile with its poster and an on/off switch.
  - Only tiles a card uses: a `game:` tile (a game no card plays) can't come up on the trail, so it isn't listed.
  - Every tile is a card (or a card's version: `tile.cardId`, `tile.version`), so switching one off stops that card (or version) from being dealt on the trail.
  - **Opportunities** are listed too: off, that opportunity never comes up.
  - The Woods Monster's Gallery tile (`game:dodge--monster`) is a `game:` tile, so it isn't listed either, and Custom has no rule for him (2.2).
- **Tiles the pass hasn't met** show as the Gallery's closed tiles (a silhouette and `???`), and can still be switched off (Claude's call: the player knows the names from the Gallery's counts, and turning off the unknown is fair).
- **Buttons:** `ALL ON`, `ALL OFF`, and on each category's header, `ALL` / `NONE`.
- **The counter:** `{n} OF {total} ON`.
- **At least [8] challenge tiles must stay on** (Opportunities don't count toward it), so every section can still find challenges. Below that, START greys and the counter turns red: "Turn on at least 8 minigames."
- **On the trail:** a card that's off is skipped when a tile's challenge is picked (`cardFits`). If no card fits a tile, the section may use a card it has already used (in place of the "not used this section" rule), and only after that does the tile get no challenge.

### 3.2 Items

**Wyatt:** "and which items."

- **The grid:** every offered item (`OFFERED_ITEMS`), in tabs by type (Tools, Clothes, Food, Shelters, Trinkets), each with its picture, name, tier and an on/off switch. Each tab has `ALL ON` and `ALL OFF`, and a counter.
- **Off means it never appears on this hike:**
  - in scavenging's item cards;
  - in a crafting deal;
  - at a ranger station or the Merchant;
  - in the packing machine;
  - from a Wonder, a reward, a phone app or a present.
  - A known blueprint for it can't be used either.
- **At least [3] of each type must stay on** (food most of all: without it, hikers can only eat what they scavenge). Below that, that tab's counter turns red and START greys: "Keep at least 3 {type} on."
- **Items switched off for the whole game** (the Switched Off list) aren't shown, and stay off.

## 4. Hardness

A Custom hike's **hardness** is one number on the levels' own scale: **Easy 0, Medium 1, Hard 2, Black Diamond 3**. The window shows it all the time (7.3), and golden caps scale with it (5).

**How it's worked out** (`customHardness(rules)`, pure; `mockups/tools/hardness.py` does the same and prints the levels' scores):
1. **Each dial's value becomes points** on that scale, by where it falls between the levels' own values, with straight lines between the marks and beyond the ends:

   | Dial | Weight | Points |
   |---|---|---|
   | Challenges | [3] | 40 % → 0, 50 % → 1, 70 % → 2, 100 % → 3 |
   | Challenge tier | [3] | 1 easier → 0, as the biome → 1, 1 harder → 2, 2 harder → 2.6, III → IV → V → 3, Always V → 3.5 |
   | Injuries | [2] | the 4th → 0, 3rd → 1, 2nd → 2, 1st → 3 |
   | Night events | [2] | ×0.7 → 0, ×1 → 1, ×1.2 → 2, ×1.5 → 2.6, every night → 3 (×0.5 → −0.5) |
   | The Storm | [1.5] | off → 0.5, last biome → 2, every biome → 2.6, every biome, faster → 3 |
   | Luck | [1] | +1 → 0, 0 → 1.5, −1 → 3 |
   | Rare finds | [1] | ×1.2 → 0, ×1 → 1, ×0.9 → 2, ×0.8 → 3 |
   | Prices | [0.5] | ×0.9 → 0, ×1 → 1.5, ×1.15 → 3 |
   | Packing | [1] | +2 → −1, +1 → 0, usual → 1.5, at most 3 → 3, at most 2 → 3.5 |

   The Woods Monster's dial is gone (Wyatt), and with it its weight of [1].
2. **The hardness** is the weighted average of those points.
3. **Then small changes:**
   - +[0.4] for each Appetite lost each phase;
   - +[0.15] when the Merchant only comes now and then;
   - −[0.1] for each extra opportunity a biome;
   - −[0.1] for each level the party starts at (Level 3: −0.3);
   - +[0.15] for each Nightmare Lands biome.
4. **Kept between −1 and 3.5,** rounded to one decimal for the window.

- **The four levels score** about Easy 0.05, Medium 1.03, Hard 1.92 and Black Diamond 3.4 (the new Black Diamond: III → IV → V, Level 3, one Nightmare Lands biome), checked by a test (27).
- **What doesn't count:**
  - the biomes, apart from the Nightmare Lands, and tiles a biome (they change the caps instead, 5);
  - the weather (it only changes what's found);
  - the minigames and items (they turn caps off instead);
  - the twists and helpers (their multiplier changes the caps instead, 2.6).
- **The words beside the number:** `EASIER THAN EASY` (below −0.25), `ABOUT EASY`, `BETWEEN EASY AND MEDIUM`, `ABOUT MEDIUM`, `BETWEEN MEDIUM AND HARD`, `ABOUT HARD`, `BETWEEN HARD AND BLACK DIAMOND`, `ABOUT BLACK DIAMOND` (from 2.75), `HARDER THAN BLACK DIAMOND` (from 3.25). "About" is within [0.25] of a level.

## 5. Golden caps

**Wyatt:** "Scaled by hardness, but half caps. No caps with custom minigames or items selected."

- **A Custom summit pays:** (golden caps a biome at its hardness) × (its biomes) × (its tiles a biome ÷ 7) × the grade's multiplier (55 §9.1) × **½** × **the twists and helpers' multiplier** (2.6), rounded.
  - **Golden caps a biome** run through Standard's own rates, with straight lines between them:

    | Hardness | −1 | 0 (Easy) | 1 (Medium) | 2 (Hard) | 3 (Black Diamond) | 3.5 |
    |---|---|---|---|---|---|---|
    | A biome | [5] | [12.5] | [20] | [26.7] | [32] | [34.5] |

    The 12.5, 20 and 26.7 come from Standard's bases (Easy 25 for 2 biomes, Medium 40 for 2, Hard 80 for 3).
  - **Tiles a biome ÷ 7** (between [0.6] and [1.3]), so a short trail can't be farmed.
  - **Example:** Medium's own numbers with 2 biomes, 7 tiles and a B pays 20 × 2 × 1 × 1 × ½ = **20**; an A pays 25; a P pays 35. With Random Mode, Smog, Quality Control and the Perfection Tracker (×1.18): 24, 30 and 41.
- **Abandoned:** as Standard (55 §9.1): the summit's B value × [0.5] × the share climbed, then × ½, at least [1].
- **No golden caps at all** when any minigame or any item is switched off (3). The window says so before START (7.3), and the end board says why (8).
- **No prismatic caps** from Custom (Claude's call: they're for Black Diamond and the challenge runs).
- **Repeats, keys and the Shop** are untouched: Custom only changes what the end board pays.

## 6. Presets

**Wyatt** picked presets as the way to keep setups.

- **On the pass:** `record.customPresets: { name: string; rules: CustomRules }[]`, up to [6].
- **The presets row** (7.2):
  - the presets as chips;
  - clicking one loads its rules;
  - `SAVE AS PRESET` asks for a name (1–16 characters; it starts as "Custom {n}");
  - on a loaded preset, `SAVE` writes over it, `RENAME` and `DELETE` (with a confirm) are in its small ▾ menu.
- **When the rules differ from a loaded preset,** its chip shows a dot (unsaved changes).
- **At [6] presets,** `SAVE AS PRESET` says "Delete one to save another."
- **The window opens on the last setup started** (`record.lastCustom`), or Medium's numbers the first time. `RESET` goes back to Medium's numbers, all minigames and items on, 2 Random biomes.

## 7. The Custom Hike window

Mock-ups: `custom-trail.png`, `custom-challenges.png`, `custom-survival.png`, `custom-minigames.png`, `custom-twists.png`, `custom-helpers.png` (`docs/mockups/dec8/`).

The same parchment window as How Hard? (`ParchWindow`, the same size and place), kicker `CUSTOM · SLOT {n}` in Custom's grey (`#53636F`), title **Custom Hike**.

### 7.1 The tabs and the pane

- **On the left:** eight tab buttons, styled like How Hard?'s level buttons but shorter, each with an icon and its own color:

  | Tab | Color |
  |---|---|
  | Trail | `#2E7D6B` |
  | Challenges | `#C1502E` |
  | Survival | `#B23A48` |
  | Shops | `#D99A2B` |
  | Weather & Nights | `#2F6FA8` |
  | Minigames | `#7A5AA6` |
  | Items | `#8A6A3E` |
  | Twists | `#A23B72` |

  - The picked one has How Hard?'s gold ring and arrow.
  - A tab whose rules differ from Medium shows a small gold dot.
  - Minigames and Items show a red dot when something is switched off (the caps warning).
- **On the right, the pane:** the tab's title in its color, a one-line description, then its rules (2), each as a label, a segmented control and a small line under it. The pane scrolls when its rules don't fit.
  - **A rule that differs from Medium** shows `MEDIUM: {value}` faintly at its end, so it's easy to put back.
- **Trail:** the biome count, then a picture tile for each biome place. A tile shows the biome's menu map still (`menu/maps/{biome}.webp`, or its color and name where there's no still yet: the Nightmare Lands has none until the cleanup phase), with `BIOME 1`… under it. Clicking one opens the biome picker (2.1).
- **Minigames and Items:** the grids of 3, filling the pane and scrolling inside it.

### 7.2 The presets row

At the top of the pane area, above the tabs and pane: `PRESETS`, the chips, `SAVE AS PRESET`, and at its right end `RESET`.

### 7.3 The foot

Under the pane, across the window:
- **The hardness meter:** a bar from Easy to Black Diamond with the four level marks (● ■ ▲ ◆ in their colors), a pointer at the hike's hardness, `HARDNESS 1.4` and the words (4).
- **The caps line:**
  - `HALF GOLDEN CAPS · ABOUT {b} FOR A B, {a} FOR AN A`, with the multiplier when it isn't 1 (`HALF GOLDEN CAPS · ×1.18 · ABOUT 24 FOR A B, 30 FOR AN A`);
  - or, in red, `NO GOLDEN CAPS · {n} MINIGAMES AND {m} ITEMS ARE OFF`.
- `◀ Back` and `START ▶` (START in Custom's grey), as on How Hard?. START is greyed while a minimum isn't met (3).

### 7.4 Keyboard

Up and down move between tabs; Tab moves through the rules; left and right change a segmented control; Enter on START starts.

## 8. During and after the hike

- **The trail slot and the trail sign:** the level's mark is Custom's: a small gear (`LevelMark` gets `custom`), grey `#53636F`, and the words `CUSTOM · HARDNESS 1.4`.
- **The game menu** (Esc) gets a `RULES` line under the hike's name, listing each rule that differs from Medium ("Challenges: 8 in 10 tiles", "The Storm: every biome", "Minigames: 41 of 49", …), then each twist and helper that's on ("Twist: Perma Smog", "Helper: Perfection Tracker").
- **The end board's golden caps strip** (55 §9):
  - `CUSTOM · HARDNESS 1.4 · HALF CAPS · ×1.18` and the amount;
  - or `CUSTOM · NO GOLDEN CAPS (MINIGAMES OR ITEMS WERE OFF)`.
- **Past Hikes:**
  - `level` stays the base (`'medium'`), and the entry gets `custom: { hardness: number; preset?: string }`;
  - its row shows a grey `CUSTOM 1.4` chip in place of the level's mark, and the preset's name if one was loaded.
- **Records:** a Custom hike counts in `hikes`, `finished` and `summits`, and in biomes and met games. It doesn't change `best`, `bestBy` or `summitsBy` (they're Standard's), or Black Diamond's tracker.
- **Opening levels** (Black Diamond after a Hard summit) only counts Standard hikes.

## 9. Under the hood

### 9.1 The hike carries its rules

- **The type:**
  ```ts
  interface CustomRules {
    biomes: (BiomeId | 'random')[];   // 1 to 3, in order ('nightmareLands' allowed)
    tilesPerBiome: number;            // 4 to 9
    dials: CustomDials;               // the DifficultySettings numbers of 2.2 to 2.5, with fixedTiers and startLevel
    storm: StormRule;
    stormFastLastThird: boolean;
    weather: 'usual' | 'clear' | 'daily' | Exclude<WeatherId, 'clear'>;
    gamesOff: string[];               // gallery tile keys (`bee-attack`, `crossing--road`)
    itemsOff: ItemId[];
    twists: Partial<Record<TwistId, 1 | 2>>;  // a twist's step (2: Perma Smog, Garbage Mode, …)
    helpers: HelperId[];
  }
  ```
  `CustomDials` has no `woodsMonsterMultiplier`: the merge over Medium (below) gives him Medium's 1.
- **The state:** `createGame` takes `custom?: CustomRules` and saves it as `state.custom`, with the picked biomes (Randoms rolled on the seed's stream, as now) in `runBiomes`, and `rules` from its Storm.
  - `state.difficulty` stays `'medium'`, so anything not covered falls back to Medium.
- **`difficultyOf(state)` returns the custom dials** when `state.custom` is there (merged over Medium's, with `name: 'Custom'`, `color: '#53636F'`, `mark: 'custom'`, `lengths: ['normal']`). That one change reaches every reader:
  - the tier offset, `fixedTiers` and challenge share (pick.ts);
  - night events;
  - prices;
  - scavenging's Luck and rarity;
  - the injury limit;
  - the party's starting level (12);
  - the score's challenge share.
- **The rest read `state.custom`:**
  - the section rows (`newGame`);
  - the packing machine's picks (`kitPicksFor` takes the state, or the custom dials);
  - the weather (9.4);
  - the card filter (9.5);
  - the offered items (9.6);
  - the twists and helpers (9.7).

### 9.2 Length and the full-length bonus

- A Custom hike has no "length": `length` is `'normal'` for 1–2 biomes and `'full'` for 3, for anything that still asks.
- **The end board's FULL LENGTH +5 (Easy and Medium at 3 biomes) doesn't apply to Custom.**

### 9.3 The Storm

As spec 54, with Part B's last-third rule and catch-up at each third (13): it reads `state.rules`, which Custom sets.

### 9.4 Weather

The schedule (`weather.ts`) checks `state.custom?.weather`:
- `usual`: as now.
- `clear`: always Clear.
- One weather: always that one. The forecast shows it every day, and no weather change screen plays after the first.
- `daily`: a new weather every day, from the biome's odds (`days: 1`).

### 9.5 Minigames

- `cardFits` (pick.ts) skips a card whose gallery tile is in `gamesOff` (`GALLERY_TILES` maps each key to its `cardId` and `version`). For a card with versions, only the versions that are off are skipped: the tile decides the version, so a tile whose version is off draws another card.
- **Running out:** when nothing fits a tile, try again allowing cards already used this section; only then is the tile quiet.

### 9.6 Items

- `OFFERED_ITEMS` stays the game-wide list.
- A new `offeredItems(state)` (and `isOfferedOn(state, def)`) also drops `state.custom.itemsOff`. Every pool that draws items takes the state and uses it (about 15 places today):
  - `findableItems`, `craftableItems` and `TIER_3_ITEMS`;
  - station stock and the Merchant;
  - the packing machine;
  - phone apps, presents and Wonders;
  - level-up trinkets and rewards.
- `canUseBlueprint` refuses an item that's off.

### 9.7 Twists and helpers

`customTwist(state, id)` (the step, or 0) and `customHelper(state, id)`; `capsMultiplier(rules)` is pure. Where each acts:
- **Random Mode:** `tileTier` rolls I–V evenly (seeded per tile, like `rolledTier`), and the challenge pool ignores the biome (`pool.ts`).
- **Smog / Perma Smog:** `smogNow(state)` (14) is true in every biome in the afternoon and at night (Perma Smog: every phase).
- **Energy Drain:** the end-of-phase drain, beside `appetitePerPhase`.
- **Quality Control / Garbage Mode:** one place where an item's Quality is set when it's made for a hiker (`makeItem`), so every source follows.
- **Burned Woods / Scorched:** the scavenge drain's multiplier (10.2), for every biome.
- **Heavy Packs / Bigger Packs:** `bagSlots` for the hike (at least [1]).
- **Fragile Gear / Paper Thin:** clothes' daily durability loss × 2 or × 3.
- **Closed Shops:** stations open with no stock (`rollStock` returns none).
- **One Life:** `passOut` leaves the hiker behind at once.
- **No Tending:** the Tend action is refused ("Tending is off on this hike.").
- **Speed Hike:** a night past the limit ends the hike (Hike Abandoned, its reason "Out of time").
- **No Night Events:** night events never roll.
- **All Crafting Revealed / Better Crafting Luck:** the crafting deal starts with all cards face up / uses the helper's `higher` and trinket odds.
- **Map Revealed:** a new section starts with every tile's nodes revealed and its challenge's card picked and shown (`revealedCard`).
- **Extra Heart:** the minigame runner adds 1 to `startLives` (or a game's strikes or hearts).
- **Slower Minigames:** the minigame runner's clock runs at [0.8]; every game takes its time from it (check each one does; a game that reads the real clock needs changing).
- **Perfection Tracker:** the top bar's button and the window (2.7).

### 9.8 Saves

- `state.custom` saves with the hike.
- A save from before has none, and plays as before.
- The pass gets `record.customPresets: []` and `record.lastCustom: null` in its migration.
- Past Hikes entries without `custom` are Standard.

### 9.9 Challenge runs, later

Wyatt's challenge runs can be presets the game ships (`CustomRules` in config, with a name and a rule like "no Food"). Nothing more is needed for them in this update.

---

# Part B: the new Black Diamond

**Wyatt (Dec 8, 11:54):** "For Black Diamond--let's make it a single biome: The Nightmare Lands. These are burned woods whose effect is that abundance deteriorates more rapidly. Another Change, let's actually have Black Diamond start at difficulty 3 on every tile for biome 1, then IV in biome 2, and V in biome 3. Also, have the party start at level 3, with 6 skill points to spend."

**His answers to Claude's questions:**
- **One long biome**, not three biomes of the Nightmare Lands: the tier rises by thirds, III, then IV, then V, with no checkpoint until the summit.
- **Scavenging drains Abundance double.** It still recovers as usual.
- **Level 3 and 6 points is Black Diamond only.**

**Wyatt (Dec 8, 13:01), more:**
- "Let's make the sections in Black Diamond clear, have a dashed line show the start of the new area. When a new area is reached, the storm catches up and waits a day like it does at the start of biomes."
- "Let's make each section of black diamond get progressively more fiery—starting with the 1st where everything is dark and burnt, but ending in biome 3 with things actively on fire. Let's also add smog to biome 3 as a permanent weather—smog covers everything except for the connected tiles of each hiker. It also makes it so revealed spaces are only revealed for a phase."
- "Let's work on what the soundtracks for Black Diamond might be. I want three different tracks, 1 for each biome. It starts slow and ominous, and gradually grows more epic by each section."
- "Instead of the endless mode being its own thing, let's add it to the end of Black Diamond." (15)
- "Add a nightmare lands effect to dodge—this makes the walls in dodge fiery, and if the player hits them they lose a heart."

The thirds are called **areas** in the game: Area 1, **The Ashes**; Area 2, **The Embers**; Area 3, **The Blaze** (the names are Claude's).

## 10. The Nightmare Lands

Mock-ups: `nightmare-areas.png` (the three areas' looks, on the same trail), `nightmare-smog.png` (Area 3 in smog). They're the game's own map generator with the palettes and stamps below, at seed 11.

### 10.1 The biome

A 12th biome, `nightmareLands`, in `BIOMES` (`src/content/biomes.ts`):

| Field | Value |
|---|---|
| `name` / `the` / `caps` / `tag` | Nightmare Lands / the Nightmare Lands / NIGHTMARE LANDS / NIGHTMARE LANDS |
| `slot` | 2 (it ends on a summit), but it's **in no run slot** (`BALANCE.run.slots` doesn't list it), so Random never picks it |
| `palette` | `nightmare-ember` (the middle one); on Black Diamond the map takes all three by area (11.4) |
| `base` | `borealForest`: its backdrop layers until it has its own |
| `beds` | `lava`: the Lava Lands' ambience (crackling, low wind) until its own |
| `summitName` | Three Fingered Jack (Claude's call: a jagged peak near the Santiam Pass burn) |
| `passColor` | `#5A4A44` (charcoal brown) |
| `tip` | "It all burned up there. What's left goes fast, so only take what you need." |

**Its tables** in `balance.ts` (first guesses):
- **Nodes:** forest [3], river [0.5], wildlife [0.5], mountain [2].
- **Weather:** clear [35], rain [10], wind [30], heatwave [25], snow [0]. The Blaze adds smog each afternoon and night (14).
- **Resources:** wood [2] (charred timber), flint [1.5], bones [1.5], mushroom [0.3], fish [0.3].
- **Trail lines:** rough [2], muddy [0.5].
- **Place names** (`art/map/nightmare-names.json` → `oregon-names.json`'s `biomes.nightmareLands`): burned-sounding names (Charred Pines, Ember Flats, Smoke Hollow) and real peaks and lakes near the Santiam Pass (Hayrick Butte, Suttle Lake). No real fires' names.

### 10.2 Burned: Abundance drops twice as fast

- **Every scavenge drains double:** the drain before the usual changes (the card's drain, a Bounty's extra and bonus resources kept) × [2], then Eco-conscious, Delicate and the rest as now.
- **It starts full:** the bar starts at [20] (the most) in the Nightmare Lands, not [15]. On Black Diamond it has to last the whole trail, with no new biome to refill it (Claude's call; flag it).
- **Recovering is as usual:** +[1] a night, Tend, Return to Nature, Wonders.
- **Where it shows:**
  - the top bar's Abundance card: an ember edge, and on hover "BURNED · Scavenging here drains twice as much.";
  - the biome card's line: `BURNED · ABUNDANCE DROPS ×2`;
  - How Hard?'s Black Diamond pane (17.1), and Custom's biome tile (2.1).
- **Config, not code:** `BALANCE.biomes.effects: { nightmareLands: { abundanceDrain: 2, abundanceStart: 20, dodgeWalls: 'fire' } }`. `freshAbundance(biome)`, the scavenge drain and Dodge (10.3) read it, so another biome could get an effect later.

### 10.3 In Dodge: the walls are on fire

**Wyatt:** "this makes the walls in dodge fiery, and if the player hits them they lose a heart."

- **Where:** Dodge played in the Nightmare Lands (any area, Custom hikes too, and the Woods Monster's Dodge). Beside `floorFor(biome)` (`minigameOnTile.ts`), `wallsFor(biome)` gives `'fire'` there; Dodge takes a new option, `walls?: 'normal' | 'fire'`. The floor stays normal.
- **The look** (mock-ups `dodge-fire-walls.png` and `dodge-fire-walls.gif`, drawn over the real Dodge at Tier III by `mockups/tools/dodge-fire-walls.js`): the box's four walls burn: a band of pixel flames up to [7] art pixels deep along the inside of each edge (dark red at the wall, through orange, to pale yellow tips), redrawn every [0.11] s, with a spark now and then; a soft orange glow [9] art pixels into the box; and the box's outline orange with a glow. Reduced motion: still flames.
- **Touching one:** when the sprite touches a wall (Dodge keeps it in the box, so: its edge reaches the box's edge) while it isn't safe, it's a hit: the active hiker loses [1] heart (`hit(s, 1)`, with the usual safe time), and the sprite is pushed [12] px back in. A sizzle plays with the usual hit sound (`dodge.burn`, a new sound; the hit sound alone until it's made).
- **Ice and the hot floor:** they never meet fire walls today (no icy or hot Nightmare Lands floor). If a later biome has both, a slide into a wall still burns.
- **The bot** (`bot.ts`) keeps [16] px clear of fire walls.
- **The Gallery:** Dodge's MORE SETTINGS gets **Walls: Normal · Fire**, so it can be tried there.
- **Smog** changes nothing inside Dodge or any minigame (Claude's call).

## 11. Black Diamond's trail: one long biome, three areas

### 11.1 The shape

- **Always the Nightmare Lands, once:** `runBiomes` is `['nightmareLands']` for every Black Diamond hike.
- **[21] middle rows** (three areas of [7], as Black Diamond had per biome), then the summit.
- **No checkpoint and no ranger station on the way:** the trailhead, 21 rows, the summit. So no station nights, shops or Workbench until the end; the Merchant's pop-up still comes now and then (`merchantEachBiome: false`, as before).
- **The trail is [22] rows** for the score (21 + the summit), down from 24.
- **Every tile is a challenge** (as now).

### 11.2 The three areas

| Area | Rows | Name | Every challenge | Look | Weather |
|---|---|---|---|---|---|
| 1 | 1–7 | **The Ashes** | Tier III | dark and burnt: grey ash, black snags, cold stumps | the biome's odds |
| 2 | 8–14 | **The Embers** | Tier IV | smoldering: ember specks, glowing stumps, smoke, a few burning crowns | the biome's odds |
| 3 | 15–21 | **The Blaze** | Tier V | on fire: burning trees and stumps, glowing ground, rising embers | the biome's odds, and **smog every afternoon and night** (14) |

- **The tiers:** challenge and extreme spaces don't change them (as Black Diamond's Tier V didn't).
- **What else grows with the area** (the area reached stands in for the biome's place in the hike, 18.2):
  - what's found and crafted (`section.tier` 1, 2, 3);
  - the challenge pool and the tier tables' row (`biomeIndex`);
  - the music (16), the backdrop and the ambience (11.4).

### 11.3 Making the areas clear

**Wyatt:** "have a dashed line show the start of the new area."

- **The line:** across the whole map at the first row of each new area, a bold dashed line in ember orange (`#E8743B`, [4] px dashes on a dark edge), above the land and under the tiles, like the storm's `TOMORROW` line but heavier.
- **Its sign** at the line's left end: `AREA 2 · THE EMBERS · TIER IV` (then `AREA 3 · THE BLAZE · TIER V`). The trailhead's row has `AREA 1 · THE ASHES · TIER III`.
- **The map's corner box:** `NIGHTMARE LANDS`, and under it the area the party has reached: `AREA 2 · THE EMBERS · TIER IV`.
- **Going deeper:** when the first hiker reaches a new area, a banner: `AREA 2 · THE EMBERS`, with "Every challenge from here is Tier IV. The storm catches up to this line at dawn." Then:
  - the trail log: "The party reached the Embers. Every challenge from here is Tier IV.";
  - the music crossfades to the area's track (16);
  - in The Blaze, at its first afternoon, the smog's screen (14.1).
- **The Hike graph:** its dashed `BIOME {n}` marks (where each new biome began) become `AREA 2` and `AREA 3` where each area began.

### 11.4 Progressively more fiery

**Wyatt:** "starting with the 1st where everything is dark and burnt, but ending in biome 3 with things actively on fire."

- **The map, by area:** three palettes and three stamp sets.
  - **Palettes** (`art/map/nightmare-palettes.json`, each into `palettes.json` and `PALETTE_NAMES`): `nightmare-ash` (cold greys, black crowns, no embers), `nightmare-ember` (charred browns, smoldering crowns, ember specks), `nightmare-blaze` (crowns on fire, a glowing red-brown floor, bright embers). They share their land rules, so they can paint one map.
  - **Stamps** (`art/map/stamps/nightmare-ash/`, `-ember/`, `-blaze/`, made by `mockups/tools/nightmare_stamps.py`): bare snags and dead trees and a cold stump; then an ember on the snags, smoldering leaves and a smoking stump; then snags, trees and a stump on fire. Rock and peak are the same in all three (the Lava Lands' dark rock, and their peak gone ashy).
  - **One map, three bands:** the land painter takes `paletteBands: { fromRow: number; palette: PaletteName }[]` in `LandInput`. Each cell takes its band's colors, and each stamp its band's picture; at each area's line the bands blend over about half a row, broken up by the land's noise so there's no straight seam. A one-band list is today's painting.
- **On fire, moving** (a layer over the painted land, like the weather's):
  - **The Blaze:** the burning stamps' flames flicker (redrawn every [0.15] s, a little taller or shorter), embers drift up from them and fade, and the ground near them pulses a soft orange glow ([2] s).
  - **The Embers:** a few embers drift up; the stumps glow.
  - **The Ashes:** nothing moves but a little ash in the wind.
  - Reduced motion: all still.
- **The backdrop** (camp, nights, the loading screen): the Boreal Forest's layers under a grade that warms by area:
  - The Ashes: `grayscale(.75) brightness(.55)`, a cold grey sky;
  - The Embers: `grayscale(.5) sepia(.35) brightness(.6)`, and an ember glow along the bottom ([0.25], `#FF6A2A`);
  - The Blaze: `sepia(.6) saturate(1.6) hue-rotate(-12deg) brightness(.7)`, an orange glow in the sky, flickering firelight and falling ash, and the smog's haze over it.
- **The ambience:** The Ashes, low wind and creaking (the Boreal Forest's night beds, quieter); The Embers, crackling (the Lava Lands' beds); The Blaze, the Lava Lands' beds louder. A roaring fire bed is on the cleanup phase's list.
- **Custom:** a Nightmare Lands biome picked in Custom has The Embers' look all through, and its music (Claude's call).

### 11.5 Other things that assumed three biomes

- **BIOMES VISITED** on the pass: one hex, the Nightmare Lands.
- **The map's size:** a 21-row section takes longer to paint. In Claude's test (a slow, software-drawn browser), 21 rows took 2.6 times as long as 7 (19 s against 7.6 s). The 6 s give-up (`MAP_STYLE.budget.giveUpSeconds`) is scaled by `max(1, rows ÷ 7)` so the long trail isn't dropped to the classic map, and the loading screen waits for it. Time it on Wyatt's laptop; if it's too slow, painting it in three bands, one area at a time, is the fix (later).

## 12. The party starts at level 3

- **Black Diamond's party bar starts at Level 3:** `party = { xp: 90 (xpForLevel(3)), level: 3, points: 6, rolls: [] }`. No level-up rolls are owed for levels 1–3; the [6] points stand in for them. The next level is at 140 XP, as on any hike.
- **Tier 2 steps are open** (they need Level 2). Tier 3 still needs Level 4, Tier 4 Level 6.
- **Spending before the first step:** the hike opens the Skill Trails window on its own, after the loading screen and the storm's notice, with the line `BLACK DIAMOND STARTS AT PARTY LEVEL 3 · 6 POINTS TO SPEND`.
  - Until the first hiker acts, points can be spent (the night-or-station rule waits).
  - Points not spent wait for a night, as usual.
- **Config:** `DifficultySettings.startLevel` ([3] on Black Diamond, 0 elsewhere) and `startPoints` ([6]). Custom's rule (2.3) sets `startLevel` and gives [2] points a level.

## 13. The storm

### 13.1 Faster in The Blaze

- **Black Diamond keeps its storm in every biome, faster at the end:** it now speeds up over **the last third of the trail** (The Blaze), not the last biome: [2] rows a morning once its front reaches the last third's first row, [1] before.
- **A bug this fixes:** as the code is today, a one-biome Black Diamond hike is all "last biome", so the storm would move 2 rows a morning from Day 1. Claude's mock-up hit it ("Here it moves two rows a morning." on the first notice).
- **The rule's name:** `stormFastLastBiome` → `stormFastLastThird` (in `HikeRules` and `DifficultySettings`). A save from before reads the old name as the new one; with 3 biomes of the same length, the last third is the last biome, so older hikes play the same.
- **The notice:** the first one says one row a morning. When it speeds up, the notice shows again with "The storm is speeding up: two rows a morning from here."

### 13.2 It catches up at each area, then waits a day

**Wyatt:** "When a new area is reached, the storm catches up and waits a day like it does at the start of biomes."

- **When the first hiker reaches a new area,** the storm is set to catch up (`state.stormCatchUp = { row }`, the last row before the new area).
- **At the next dawn,** instead of its usual move, the storm's front jumps up to that row: the dashed line. If it's already there or past it, it stays where it is.
- **The dawn after,** it doesn't move: it waits a day, as on a biome's first morning (`fresh`). Then it moves as usual (2 rows a morning in The Blaze).
- **Hikers still behind the line** at that dawn are in the storm (Lost, as usual). The banner warns them (11.3), and the map's `TOMORROW` line shows where the storm will be.
- **Claude's call:** the jump waits for dawn, so whoever is behind has the rest of the day to cross. It could be at once instead.
- **On Custom hikes** with the storm and III → IV → V, the same happens at each third's line, when there's a storm in that section.

## 14. Smog

**Wyatt:** "add smog to biome 3 as a permanent weather—smog covers everything except for the connected tiles of each hiker. It also makes it so revealed spaces are only revealed for a phase." Then (13:40): "Let's make it so smog only occurs in the afternoon and night. That way the party has one phase to plan and scout, and then the smog takes away everything they revealed."

Mock-up: `nightmare-smog.png`.

### 14.1 When

- **In The Blaze, and every endless loop:** smog **every afternoon and night**. Mornings are clear.
- **Custom's Smog twist** (2.6) brings the same to every biome; **Perma Smog** has it in the morning too.
- **It isn't a weather:** the day's weather goes on under it (rain, wind, heat), with its usual effects. `smogNow(state)` says whether it's smog this phase. The forecast puts a small `SMOG` badge on the afternoon and night of each day it comes.
- **The first time,** at the first afternoon in The Blaze, a screen like the weather's: `SMOG`, "Smoke rolls in every afternoon and stays through the night. Mornings are clear: scout while you can."
- **At dawn** the haze lifts away over [2] s; **at the afternoon** it rolls in from the map's edges over [2] s.

### 14.2 What it covers

- **Every tile except the clear tiles:** each hiker's own tile and the tiles one trail line from it.
  - A covered tile shows only its dim hex outline, and the lines between tiles stay faintly drawn, so a route can still be planned.
  - Its nodes, special space, challenge or opportunity, revealed card, side feature, Wonder and the Merchant's pop-up are hidden. Its tooltip says "Covered by smog."
  - Hikers' tokens always show, and so does the summit's (or a loop's end) outline and flag.
- **On the map:** a drifting warm grey-brown haze over the land, thinning to clear around the clear tiles (feathered over about a third of a tile). It moves slowly ([30] s across) and thins and thickens a little. In a biome that isn't burned (Custom's twist), the haze is a cooler grey. The storm's line still shows over it.

### 14.3 It takes away what was revealed

- **When the smog rolls in** (the start of the afternoon), every tile that isn't clear **forgets** what was revealed about it: nodes go back to `?`, a revealed card is face down, a scouted challenge is unknown again. So the morning is for planning and scouting, and the afternoon takes it away.
- **While it's smog,** anything that reveals a covered tile (a scouting item, an Overlook, a trait's reveal, the Old Firewatch Tower, a trail sign) shows it until the end of that phase, then it's forgotten too.
- **When it lifts in the morning,** forgotten tiles stay forgotten: they look unscouted until something reveals them again (a hiker standing on or next to one, or a scout that morning).
- **What's on a tile doesn't change:** a forgotten tile's card and nodes are the same when they're revealed again.
- **Under the hood:** a forgotten tile gets `fogged: true`; while it's set, its `revealed` nodes and `revealedCard` don't show. Revealing it again clears it. Reveals during smog go into `state.smogSeen: { tileId: string; until: number }[]` (the phase they end with). `visibleTile(state, tile)` says whether a tile shows now (no smog and not fogged; clear; or seen this phase). The map, the tooltips, the trail sign and scouting's lists all ask it.

### 14.4 And nothing else

- **No Energy or Appetite cost,** and nothing inside minigames (10.3).
- **Custom:** a Nightmare Lands biome picked in Custom has no smog unless the Smog twist is on (Claude's call).

## 15. Endless: past the summit

**Wyatt:** "Instead of the endless mode being its own thing, let's add it to the end of Black Diamond. Once the player reaches the end, they have the option to keep going. This saves all their current status and items from when they finished, and puts them at the start of a new nightmare lands trail. This is only one biome long, but reaching the ends sets them back to the start of a new layout. In endless mode, all tiles are challenges, and all are tier V. All the usual settings for section 3 of black diamond. The player sees how far they can get, and this updates their top nightmare score."

### 15.1 The choice at the summit

- **On a Black Diamond summit** (when the last hiker checks in at Three Fingered Jack), before the end board, a window: `THE TRAIL GOES ON`, "The Nightmare Lands don't end here. Keep going as far as you can? Everyone keeps everything they have."
  - `KEEP GOING ▶`: into Endless (15.2).
  - `END THE HIKE`: the end board, as now.
- The summit is reached either way: it counts on the pass (`summits`) and for Black Diamond's try.

### 15.2 A new trail, and another

- **Each loop is one area of The Blaze:** a new layout of the Nightmare Lands, [7] middle rows and an end tile, generated fresh (`generateSection`, the next seed). Every tile is a Tier V challenge, with smog each afternoon and night, The Blaze's look and music, and the storm moving [2] rows a morning: "all the usual settings for section 3" (Wyatt).
- **How a loop starts:** the night is spent where they are (the summit, or the last loop's end tile: no station, shop or free night). The next morning everyone still hiking is on the new trailhead, and the storm waits behind it for a day, as at a biome's start.
- **Everything carries over** (Wyatt: "saves all their current status and items"): stats, injuries, Lost, conditions, items, resources, caps, the party's level, points and rolls, and the day count.
  - **Abundance carries over too:** it isn't refilled (Claude's call: the same burned woods; it still recovers [1] a night).
  - Hikers passed out on the trail when the others reach the end are left behind, as at any checkpoint.
- **Reaching the end** (everyone still hiking checked in at the end tile): a banner, `LOOP {n}` "The Blaze goes on.", and the next loop starts the next morning.

### 15.3 The score

- **Rows keep counting:** 22 for the summit, then [8] a loop (its 7 rows and the end tile), and in the loop it ends in, the highest row reached.
- **"Top nightmare score":** the pass's Black Diamond best (`bestBlackDiamond`) already compares rows climbed, then challenges beaten, then items crafted. An endless run counts its rows, so it beats a summit-only try.
- **The end:** the try ends when nobody is left hiking, or with `END THE HIKE` in the game menu (it replaces ABANDON while in Endless, and it pays). Then the end board: `BLACK DIAMOND · ENDLESS · LOOP {n} · {rows} ROWS`, the summit's stamp, and the caps.
- **Caps:** as Black Diamond: [3] golden a row, a prismatic cap every [5] rows, [3] prismatic for the summit (once), [1] for a new best.

### 15.4 On screen

- **The map's corner box:** `NIGHTMARE LANDS`, and under it `ENDLESS · LOOP {n}`.
- **The trail sign:** `BLACK DIAMOND · ENDLESS`.
- **By the day bar:** `{rows} ROWS · BEST {best}`.
- **Past Hikes:** an `ENDLESS · LOOP {n}` chip, and the rows.

### 15.5 Under the hood

- **`state.endless?: { loop: number; rowsBefore: number }`** (`rowsBefore`: the rows climbed before this loop: 22, then 30, 38…).
- **`finishSection`** on a Black Diamond summit sets `state.summitChoice = true` and waits; the new action `{ type: 'keepGoing' }` sets `state.endless` and starts the first loop; `{ type: 'endHike' }` sets `summit` as now.
- **A loop's end:** `finishSection` in Endless starts the next loop (the next morning) in place of a station or the summit.
- **A loop's rules:** `fixedTiers` `[5]`, `stage` 2 (The Blaze), smog each afternoon and night, `stormFastLastThird` with the whole loop as the last third.
- **`blackDiamondScore`** adds `rowsBefore`; `trailLength` stays 22 for a summit's stamp.
- **Endless is Black Diamond's only,** not Custom's.

## 16. Its music

**Wyatt:** "I want three different tracks, 1 for each biome. It starts slow and ominous, and gradually grows more epic by each section. Some inspiration is Volcano Mines from Stardew Valley, Volcano Overworld from New Super Mario Wii, Brinstar and Lower Norfair from super Metroid."

- **Three pieces:** `nightmareAshes`, `nightmareEmbers`, `nightmareBlaze`, each with a `day` version (`music.ts`). With no `night` version, the `day` one plays at night (the player's usual fallback).
- **Which plays:** on a Black Diamond hike, the area the party has reached; on a Custom hike's Nightmare Lands biome, The Embers; in Endless, The Blaze. A new area's piece starts on the next bar line and crossfades over the usual [2] s.
- **Until Wyatt's tracks exist:** a piece with no files falls back, as any biome's does (the Boreal Forest's songs, its base).
- **The sketches:** `56-black-diamond-music.md` (and the Design doc's Music tab): tempo, key, instruments and shape for each, the motif they share, what each takes from his inspirations, and Suno prompts with no artist or game names.

## 17. What else changes

### 17.1 How Hard?

Black Diamond's pane (the words are in the game text):
- **Tiles:** `21 TILES · 3 AREAS`, and no length row: in its place `THE ASHES · THE EMBERS · THE BLAZE`.
- **Tier:** `III`, with the line "then IV, then V, an area each".
- **Under the facts, in green:** `THE PARTY STARTS AT LEVEL 3 · 6 POINTS TO SPEND`.
- **Added challenges** (`addedChallenges`), adding:
  - "Scavenging drains Abundance twice as fast";
  - "No ranger station until the summit";
  - "Smog every afternoon and night in the last area: you only see the tiles next to you";
  - the storm's line becomes "A storm the whole way, catching up at each area (2 rows a day in the last)".
- **Under the list:** "At the summit, you can keep going: Endless."

### 17.2 Black Diamond's tracker

- **A fresh start:** the new trail is shorter (22 rows) and harder in other ways, so its rows can't be compared with the old ones.
  - Past Hikes' Black Diamond entries on the new trail get `trail: 2` (25). `blackDiamondOf` builds the pass's `bestBlackDiamond`, tries and ends only from `trail: 2` entries.
  - Older entries stay in Past Hikes with a small `OLD TRAIL` chip.
  - The pass migration rebuilds the record, so every pass starts the new trail with no best (Claude's call; flag it).
- **Opening it** still needs a summit on Hard.

### 17.3 Golden and prismatic caps

Unchanged per row ([3] golden caps a row, a prismatic cap every [5] rows, [3] for the summit, [1] for a new best). A summit is now 66 golden and 4 + 3 prismatic caps (was 72 and 4 + 3). Endless keeps paying by the row (15.3).

## 18. Under the hood (Part B)

### 18.1 `DifficultySettings`

| Field | Was | Now |
|---|---|---|
| `alwaysTier: number \| null` | Black Diamond 5 | **`fixedTiers: readonly number[] \| null`**: the whole trail's rows cut into this many equal parts, each part's tier. Black Diamond `[3, 4, 5]`; Custom's Always V `[5]`. `tileTier`, `extremeTier`, `spaceTier` and `levelFacts` read it by the tile's row on the whole trail. |
| `stormFastLastBiome` | Black Diamond true | **`stormFastLastThird`** (13.1) |
| — | — | **`trail?: { biomes: BiomeId[]; middleRows: number }`**: a fixed trail. Black Diamond `{ biomes: ['nightmareLands'], middleRows: 21 }`; `pickRunBiomes` and `sectionRowsFor` use it when it's there. |
| — | — | **`startLevel: number`** and **`startPoints: number`** (12): 0 and 0, Black Diamond 3 and 6. |
| — | — | **`stormCatchUp: boolean`** (13.2): Black Diamond true. |
| — | — | **`areaLooks: boolean`**: Black Diamond true (11.4: the three palettes, the backdrop grades, the music by area, smog in the last). |

- `lengths` stays `['full']` on Black Diamond, for anything that still asks; How Hard? shows no length row for it (17.1).

### 18.2 The area reached

- **`state.stage?: 0 | 1 | 2`**: on a one-biome hike, the furthest area (third) any hiker has reached. It's set when the banner plays (11.3); in Endless it's 2.
- **`biomeStage(state)`** returns it, or `sectionIndex` on any other hike. The two `biomeIndex` helpers (pick.ts, pool.ts) use it, and `section.tier` is raised to `stage + 1` when it changes.
- A one-biome Custom hike gets the same (Claude's call: a long Custom biome rises too).

### 18.3 New in the state and content

- `BiomeId` gains `'nightmareLands'`, with its `BIOMES` entry, `PASS_COLOR`, the four `BALANCE.biomes` tables, `BALANCE.biomes.effects` (10.2), the three palettes and stamp sets, and its names.
- `freshAbundance(biome)` reads `effects[biome].abundanceStart`; the scavenge drain reads `abundanceDrain`.
- `smogNow(state)`, `Tile.fogged`, `state.smogSeen` and `visibleTile` (14); smog isn't a `WeatherId`.
- `state.stormCatchUp` (13.2), `state.endless` and `state.summitChoice` (15.5).
- `LandInput.paletteBands` (11.4).
- Dodge's `walls` option and `wallsFor` (10.3).

---
# Part C: Shop changes

## 19. Player colors

**Wyatt:** "In the shop, let's add player colors as a purchasable customization--that can be changed in the hiker select menu. Add many colors, like light blue, pink, etc, but also add animated colors like fiery, gold, and prismatic. These could replace the icon flair and make things a bit more simple."

Mock-ups: `player-colors.png` (the colors), `player-colors-try.png` (Gold, Holographic, Prismatic and Trippy on Hiker Select, a party frame, a map tile and the Party Color flag). The **Player colors and new flags** preview artifact has them moving: build the animated looks from its CSS and its `partyPixel` (the flag); its page is `mockups/tools/player-colors-preview/index.html`.

### 19.1 The colors

| Color | Still shade | Price |
|---|---|---|
| Orange, Blue, Yellow, Purple | today's `#E2683C`, `#4A8FD4`, `#EBC04A`, `#A06CC9` | owned |
| Light Blue | `#8CCBF2` | [40] golden |
| Pink | `#F08DB8` | [40] golden |
| Red | `#D64545` | [40] golden |
| Green | `#4FA35A` | [40] golden |
| Mint | `#7DDDB4` | [40] golden |
| Teal | `#2A9D9A` | [40] golden |
| Lime | `#A8D84E` | [40] golden |
| Coral | `#F48A6E` | [40] golden |
| Lavender | `#C3A8EE` | [40] golden |
| Navy | `#2E4A8C` | [40] golden |
| Brown | `#8A5A3A` | [40] golden |
| White | `#F4F1EA` | [40] golden |
| Charcoal | `#3A3A42` | [40] golden |
| **Fiery** (animated) | `#F0602A` | [4] prismatic |
| **Frost** (animated) | `#7CC6EA` | [4] prismatic |
| **Galaxy** (animated) | `#4B3C8C` | [4] prismatic |
| **Toxic** (animated) | `#6EE01A` | [4] prismatic |
| **Lava Lamp** (animated) | `#E0457A` | [4] prismatic |
| **Electric** (animated) | `#2F6FE0` | [4] prismatic |
| **Neon** (animated) | `#C43BFF` | [4] prismatic |
| **Ocean** (animated) | `#1A6FB8` | [4] prismatic |
| **Aurora** (animated) | `#2BC4A0` | [4] prismatic |
| **Trippy** (animated) | `#FF2BD6` | [5] prismatic |
| **Gold** (animated, shine) | `#E2B33C` | [6] prismatic |
| **Holographic** (animated, shine) | `#C9C3E8` | [7] prismatic |
| **Prismatic** (animated, shine) | `#B48CFF` | [8] prismatic |

- **In this order** in the shop and pickers: the owned four, the solids, the animated ones, then **Gold, Holographic and Prismatic last** (Wyatt, 13:55).
- **Every animated color costs prismatic caps** (Wyatt, 13:55: "make the animated frames all cost prismatic caps"); the solids stay golden.
- **Who thought of which:** Fiery, Gold and Prismatic are Wyatt's (11:54); Trippy too (13:40: "maybe some acid patterns and colors called trippy"). Frost, Galaxy, Toxic, Lava Lamp, Electric, Neon, Ocean, Aurora and Holographic are Claude's (cut any).
- **How the animated ones move** (the preview's numbers):
  - **Fiery:** a flame gradient (deep red, orange, yellow) rising, [0.7] s a loop, with a quick flicker;
  - **Frost:** icy blues and white, shimmering diagonally, [2.8] s a loop;
  - **Galaxy:** deep purple-blue drifting slowly, with twinkling stars;
  - **Toxic:** bubbling acid green, bubbles rising ([1.8] s), pulsing brighter;
  - **Lava Lamp:** slow pink and orange blobs drifting through purple ([5] s);
  - **Electric:** dark blue crossed by flashing white-cyan zigzags, flickering;
  - **Neon:** a hot pink to cyan glow sliding round ([2.2] s), pulsing like a sign;
  - **Ocean:** blue waves rolling past ([1.6] s);
  - **Aurora:** green, teal and violet bands drifting ([5] s);
  - **Trippy:** an acid pinwheel of hot pink, yellow, cyan, lime and violet, spinning ([1.6] s) while its hues cycle ([2.4] s); on the flag, rings and spirals of shifting color;
  - **Gold:** gold with a bright gleam sweeping across every [2.6] s;
  - **Holographic:** pale silver with a rainbow sheen sliding across ([3] s);
  - **Prismatic:** the rainbow turning once every [3] s.
- **The shine** (Wyatt: "add additional animation effects to those: like a shine"), on Gold, Holographic and Prismatic only:
  - **on a ring** (tokens, Hiker Select): a white glint running round it ([2.4] s a lap), and [4] four-point sparkles twinkling around it in turn ([2.2] s, staggered; not on tokens under [40] px);
  - **on a bar or tag** (party frames' headers, Hiker Select's tags): a gleam sweeping across every [2.6] s;
  - **on the Party Color flag:** a white diagonal glint passing over the cloth, and a pixel twinkling now and then;
  - **in the shop:** a `SHINE` tag on their cards.
- **Reduced motion:** each has a still look (fiery's gradient, gold with one gleam, a rainbow, a starry night, an icy gradient, a still pinwheel, and so on), and no shine.
- **Words on a light color** (White, Holographic, Frost, Light Blue, Mint, Lime, Yellow) are dark ink, so a tag stays readable.

### 19.2 They replace token rings

- **Token rings go:** the `TOKEN RINGS` category, `TokenRing.tsx`, `RingedToken.tsx` and the ring drawing in `ringLook.ts` (keep its flicker and shift timing helpers if they help the animated colors), `content/tokenRings.ts`, `BALANCE.cosmetics.rings`, and `pass.style.ring`.
- **Caps back:** a pass that bought rings gets what it paid: Trail Rope [40], Pine Wreath [60], Campfire [60] golden, Aurora [5] prismatic. The Trading Post's next visit says "Token rings are gone, so their caps are back in your wallet: +{n} golden caps." (and the prismatic ones).
- **The category** `PLAYER COLORS` takes its place among the Cosmetics chips.

### 19.3 Where you pick them: Hiker Select

- **The colors belong to the four spots** (Player 1 to 4), saved on the pass: `pass.style.colors: PlayerColorId[]` (4 long; orange, blue, yellow, purple to start). So a pass can keep pink for Player 2 whoever hikes there (Claude's call: spots, not hikers, as today's colors are).
- **Each spot's color tag** (`styles.tag` in `HikerSelect.tsx`) gets a small ▾. Clicking it opens a picker under the tag:
  - the colors the pass owns, as round swatches (the animated ones moving), the spot's own ringed;
  - `MORE IN THE SHOP ▸` at the end, which goes to the Trading Post's `PLAYER COLORS`.
- **Picking a color another spot has swaps the two,** so no two players ever share a color.
- **Keyboard:** Enter on a tag opens its picker; arrows move; Enter picks; Esc closes.
- The spot's ring, tag and frame show the color at once.

### 19.4 In the shop: `PLAYER COLORS`

- **Left:** a grid of color cards, each with a token (the pass's first hiker, in that color's ring), the name, and its price or `OWNED`. The animated ones have an `ANIMATED` tag.
- **Right, TRY IT · {COLOR}:**
  - the four spots' tokens on a map tile, with the picked color on the chosen spot;
  - a party frame with its header in the color;
  - the Party Color flag, waving in it;
  - `TRY ON PLAYER 1`…`4` chips (which spot the preview puts it on);
  - for an owned color, `USE FOR PLAYER {n}` (sets that spot, swapping as in 19.3).
- Trying on is free and never saves; using needs the color owned.

### 19.5 Where the colors show

- **Moving** (the animated looks): the map tokens' color ring; the party frames' header bars; Hiker Select's tags, rings and spot cards; the summit's party circles; the **Party Color flag** at the summit and on beaten tiles (each pixel moves, as in the preview).
- **The still shade** (everything drawn small or as a line): the Hike graph's lines, the hikers' paths on the map, the results table and turn by turn, the trail log's names, Past Hikes, the menu map's tokens, the Gallery's Who's Playing and the minigames' players.
- **The hike keeps its colors:** `HikerSetup.color` stays the still shade (as now), and a new `colorId?: PlayerColorId` goes with it, saved on the hiker (`Hiker.colorId`). So a hike looks the same if the pass changes colors later. An old save has no `colorId` and shows plain colors.
- **`PARTY_COLORS`** stays as the four defaults; the readers that use it for a spot (`startingParty`, Hiker Select, the Gallery, the menu map, the flag previews) read the pass's colors instead.

## 20. New flags

**Wyatt:** "For the flags--add Cherries (which is a white flag with pixel cherries on it), pride flag, etc." He picked the Nature and sky and Fun groups for the rest. Then (13:55): "let's add the Fiery, Tie Die, Icy, flags, as well as: American, Canadian, Swiss, German, and Mexican flags."

Mock-up: `new-flags.png` (18 flags), and the preview artifact has them waving. The patterns are in `mockups/tools/new-flags.ts.txt`, ready for `src/content/flags.ts` (made by `mockups/tools/new_flags.py`).

| Flag | Look | Price |
|---|---|---|
| Cherries | two red cherries on brown stems with a leaf, on white | [60] golden |
| Pride | the six-stripe rainbow (red, orange, yellow, green, blue, violet) | [60] golden |
| Sunflower | a sunflower on sky blue over grass | [60] golden |
| Moon and Stars | a crescent moon and stars on navy | [60] golden |
| Clover | a four-leaf clover on white | [60] golden |
| Snowflake | a white snowflake on blue | [60] golden |
| Heart | a red heart with a shine on pink | [60] golden |
| Smiley | a yellow smiley on sky blue | [60] golden |
| Campfire | a fire on logs at night | [60] golden |
| Fish | an orange fish over water | [60] golden |
| American | white stars on navy, red and white stripes | [60] golden |
| Canadian | a red maple leaf on white, between red bars | [60] golden |
| Swiss | a white cross on red | [60] golden |
| German | black, red and gold | [60] golden |
| Mexican | green, white and red, the eagle at the center | [60] golden |
| **Fiery** (animated) | flames rising and flickering against a night sky | [4] prismatic |
| **Tie Dye** (animated) | a rainbow spiral with a white heart, turning | [4] prismatic |
| **Icy** (animated) | pale blue with frost crystals, shimmering | [4] prismatic |

- **New palette letters** for `FLAG_PALETTE` (the old ones are unchanged): listed at the top of `new-flags.ts.txt`.
- **Pride's stripes:** 8 rows for 6 stripes, so yellow and green take two rows each.
- **The animated flags** (Fiery, Tie Dye, Icy): `FlagDef.anim?: 'fiery' | 'tieDye' | 'icy'`. Their `px` is the still look; the flag's renderer colors each pixel by time (the preview's `FLAG_ANIM`), at the summit and on beaten tiles. Still under reduced motion. Like the animated colors, they cost prismatic caps.
- **The national flags** are drawn at 12 × 8, so they're simplified (the Stars and Stripes has 6 stars and 8 stripes; the Mexican eagle is a brown mark).
- **The Party Color flag** takes the leader's player color, so with an animated color it moves (19.5), with the shine for Gold, Holographic and Prismatic.
- In the FLAGS category, after Rainbow.

## 21. Card art: a cooler Prismatic, and portraits that match

**Wyatt (13:55):** "Also updated the Prismatic hiker card to look a bit cooler, and make it so the hiker's portraits in game are also made gold and prismatic from the card."

Mock-ups: `cards-and-portraits.png` (Golden and Prismatic as now, the new Prismatic, and the portraits in the game) and `prismatic-card-new.gif` (it moving). The CSS is in `mockups/tools/zzCards.tsx`: its `.v2` rules go into `HikerCard.module.css`'s `[data-foil='prism']` rules, and its `.pg` and `.pp` rules into `HikerPortrait.module.css`.

### 21.1 The Prismatic card, cooler

Spec 55 §15.2 stays, with these changes:
- **The paper:** a holographic foil: the pastel rainbow brighter, drifting ([6] s), with fine diagonal holo lines and specks of glitter over it.
- **The engraved panel:** deep violet to teal, shifting slowly ([7] s), with faint stars; its inner lines white, lilac and sky.
- **The header and footer:** rainbow letters.
- **The window:** a rainbow wash behind, drifting ([5] s); the watercolor's mountains take the rainbow's colors (blended by luminosity); a white edge and a lilac glow.
- **The portrait is prismatic, the way Golden's is gold** (Wyatt, 14:22: "make it so the hiker portrait is also prismatic, like with Golden"): the portrait in grays, with a rainbow (pink, gold, mint, sky, violet) laid over it in `color` blend, masked to the portrait's own shape, drifting ([4] s); a soft white gleam passes over it ([3.6] s); a rainbow rim (pink on one side, cyan on the other) and the lavender glow round it.
  - **How:** `HikerCard` draws a `span` over the cutout when the foil is prismatic, sized and placed like the cutout, with `mask-image: url(<the portrait>)` (and `-webkit-mask-image`), `mask-size: 100% 100%`, `mix-blend-mode: color` and the rainbow as its background; and a second for the gleam (`soft-light`). The cutout itself gets `grayscale(1) brightness(1.12) contrast(1.08)`. The route's `tintOver` in `mockups/tools/zzCards.tsx` does it.
- **The name band:** the rainbow sliding ([4] s), white lines above and below, the name in deep purple with a white shadow.
- **The glare:** rainbow-edged (pink, white, cyan), every [4] s.
- **Sparkles:** [5] four-point stars twinkling at set spots ([2.4] s, staggered).
- **The medallion:** its rainbow ring turns slowly ([8] s).
- **Reduced motion:** all of it still; no sparkles.
- **Golden** is unchanged.

### 21.2 Portraits in the game take the card's look

- **When the pass shows a hiker's Golden or Prismatic card** (Card Art's `SHOW THIS`, `shownFoil`), that hiker's portrait takes the card's look wherever it's drawn: `HikerPortrait` reads the shown foil from `useHikerLooks()` (as it already does for hats), so every one of its places follows (party frames, map tokens, Hiker Select, the Paths and Skill Trails windows, night windows, the Hike graph and results table, the Trading Post, minigame pop-ups and more).
- **Golden:** the portrait in the card's gold tones (its same filter), a pale gold window behind, a gold edge on frames, and a gleam sweeping across every [3.2] s.
- **Prismatic:** the card's look: the portrait in grays under the drifting rainbow (`color` blend, masked to the image, `mask-size: cover` like the portrait's `object-fit`), the gleam, a soft rainbow sheen over the frame ([4] s, at [0.35]), and a white and lilac edge on frames.
- **Small views** (under [40] px, like map tokens) keep the tones, rim and edge, but no gleam or sheen.
- **The player color ring** on a token stays the player's color around the gold or prismatic portrait.
- **Not on:** the pack reveal (it shows the card as drawn), and the Card Art tab's Standard version.
- **Reduced motion:** no gleam or sheen.

## 22. No more choice packs

**Wyatt:** "Let's also get rid of the choice Difficulty, Family, and Class packs, since they're too easy to get the hiker you want with them."

Mock-up: `shop-packs-v3.png` (`mockups/tools/vending-v3.html`).

### 22.1 The machine: 12 items, 4 × 3

| Slot | Item | Price |
|---|---|---|
| A1 | Random Hiker | [30] golden |
| A2 | Random Class | [30] golden |
| A3 | Random Family | [30] golden |
| A4 | Random Difficulty | [30] golden |
| B1 | Variant Pack | [75] golden or [6] prismatic |
| B2 | Mega Pack | [40] golden |
| B3 | Mini Pack | [45] golden |
| B4 | Lucky Pack | [45] golden |
| C1 | Booster Set | [55] golden |
| C2 | Booster Box | [80] golden or [6] prismatic |
| C3 | Golden Key | [50] golden |
| C4 | Prismatic Key | [8] prismatic |

- **Four columns:** slots are wider ([190] px, was 154), with the same 162 px rows. The keypad is `A B C ◀` over `1 2 3 4`.
- **Gone:** `choiceClass`, `choiceFamily`, `choiceDifficulty` from `PackId` and `PACKS`, the screen's `PICK A CLASS` picker, and the three choice pack pictures (`shop/packs/art/class.png`, `family.png`, `difficulty.png` leave `public/`; git keeps them).
- The Random Class, Family and Difficulty packs are unchanged: their type is still picked at random.

### 22.2 Choice packs a pass already has

- **Unopened** (in the tray): each goes, and its [45] golden caps come back, with "Choice packs are gone, so your unopened ones were paid back: +{n} golden caps."
- **Ripped, with a hiker not chosen yet** (`draw` saved): it stays until it's finished (its cards are already drawn).

## 23. Repeats pay when they're revealed

**Wyatt:** "Also, duplicates don't have to be selected to give their reward; they automatically do that just by revealing--and their count goes up."

### 23.1 In the reveal

- **Turning a repeat** (a click, or `REVEAL ALL`) **counts it and pays it at once:** its pip fills, its reward flies to the wallet with `res.caps` (keys to the key chip), and the card shows `COLLECTED · REPEAT {n} OF 3` and what it paid.
  - **A last repeat:** gold edge and `LAST REPEAT` as now, and "{Name} is complete! They won't be in packs any more." shows as it turns.
- **Choosing is only among the new hikers.** Repeat cards stay dimmed and can't be chosen.
  - The title: `Choose 1 New Hiker`, with `TURN THEM OVER · REPEATS PAY AS THEY TURN · THEN CHOOSE 1 NEW HIKER`.
  - **One new card:** it's still chosen with a click (`TAKE {NAME} ▶`).
  - **No new card:** the title is `All Repeats` and the button `COLLECT ▶`.
  - **The Mini Pack:** keeps both, as now; a repeat has already paid when it turned. With two repeats, the button is `DONE ▶`.
  - **The Mega Pack** draws 5: every repeat among them pays, which makes it the pack for finishing hikers.
- **Under the cards:** `REPEATS PAY WHEN THEY TURN OVER · EACH HIKER CAN REPEAT 3 TIMES`.

### 23.2 Under the hood

- **`collectRepeat(pass, index, id)`** (packOpening.ts): counts and pays one repeat of the ripped pack at `index`, and adds it to the draw's `counted`. The reveal calls it as each repeat turns.
- **`SavedDraw.counted?: string[]`**: the repeats already paid, saved as each turns. Closing mid-opening and coming back shows them turned and paid, and never pays twice (the draw is already kept, so it never draws again either).
- **`keepHikers`** only unlocks the chosen new hikers (the Mini Pack: every new one); it no longer pays repeats.
- **The words** on the machine's screen for the Mega Pack: "Draw 5. Every repeat pays. Choose 1 new hiker." (the game text).

# Part D: plush hikers

## 24. Very low Stuffing turns a plush's traits off

**Wyatt:** "For the plush traits, add that when their stuffing is below the lower threshold (say about 5) their character traits all turn off until brought back above."

- **Very Low Stuffing moves from [3] to [5]** (Wyatt's "about 5"; it's the lower of the two thresholds, `BALANCE.plush.veryLow`). Low stays at [7].
- **At Very Low (5 or less), all its traits are off:** every trait the plush holds from its Skill Trails, its starting trait included. Passives stop counting, abilities can't be used, and toggles keep their setting but do nothing.
  - What was already done stays done (a trait's earlier effect isn't undone).
  - **They come back on** the moment its Stuffing is above 5 again (eating, a rest, an item).
- **Still true at Very Low:** it can only sleep, as now (so that now starts at 5, not 3).
- **Where it shows:**
  - the frame's condition chip `Very low Stuffing`, its tooltip: "Very low Stuffing (5 or less): can only sleep, and its traits are off.";
  - its trait chips dim, with a small slash;
  - the Skill Trails window: `TRAITS OFF · STUFFING 5 OR LESS` under its name;
  - the trail log: "{Name} went floppy: their traits are off until their Stuffing is above 5." and "{Name} perked back up: their traits are on again."
- **Under the hood:** `traitsOff(h)` (thresholds.ts) is a plush at Very Low. `effectSourcesFor` leaves out that hiker's trait sources, and actions that come from its traits (the wheel's ability buttons, Pepper's Hidden switch, Goldie's Golden Crafter) are refused with "{Name}'s Stuffing is too low to use their traits."
- **Every plush,** Pepper and Goldie now and any later.

## 25. Saving

The pass migration adds or changes:
- `style.colors: PlayerColorId[]` (`['orange', 'blue', 'yellow', 'purple']`);
- `style.ring` removed, ring ids removed from `cosmetics`, and their caps paid back (19.2);
- unopened choice packs removed and paid back (22.2);
- `SavedDraw.counted` (none to start);
- `record.customPresets: []`, `record.lastCustom: null` (6);
- the Black Diamond record rebuilt from `trail: 2` entries only (17.2).

The config changes `BALANCE.plush.veryLow` from 3 to [5] (24); no save holds it.

A hike save gains `stage` (18.2), `stormCatchUp`, `smogSeen`, `Tile.fogged`, `endless` and `summitChoice` (18.3), `Hiker.colorId` (19.5) and `state.custom` (9.8), and reads `stormFastLastBiome` as `stormFastLastThird` (13.1).

**A Black Diamond hike saved mid-way before this update** keeps its three biomes and 7 rows each (they're saved with the hike) and its storm, and plays on the new tier rule by thirds (its Biome 3 is still Tier V). It isn't a new-trail try: Past Hikes stamps `trail: 2` only on hikes whose `runBiomes` is `['nightmareLands']`.

---

## 26. Numbers (`balance.ts`, `TODO(wyatt)`)

| What | Value |
|---|---|
| **Custom** | |
| Presets on a pass | [6] |
| Minigames that must stay on | [8] |
| Items of each type that must stay on | [3] |
| Hardness weights | challenges [3], tier [3], injuries [2], nights [2], Storm [1.5], Luck [1], rare finds [1], packing [1], prices [0.5] |
| Hardness changes | +[0.4] an Appetite a phase; +[0.15] Merchant now and then; −[0.1] an opportunity; −[0.1] a starting level; +[0.15] a Nightmare Lands biome |
| Tier points | III → IV → V [3]; Always V [3.5] |
| "About" a level | within [0.25] |
| Golden caps a biome | −1: [5], 0: [12.5], 1: [20], 2: [26.7], 3: [32], 3.5: [34.5] |
| Tiles-a-biome factor | tiles ÷ 7, between [0.6] and [1.3] |
| Custom's share | × [0.5] |
| Points a starting level | [2] |
| **Black Diamond** | |
| Middle rows | [21], tiers `[3, 4, 5]` by thirds |
| Starting level and points | [3] and [6] |
| The storm | [1] row a morning, [2] in the last third; catches up to each area's line at the next dawn, then waits [1] day |
| Area lines | ember orange `#E8743B`, [4] px dashes |
| Endless | loops of [7] rows and an end tile, all Tier V; [8] rows a loop for the score; Abundance carries over |
| **The Nightmare Lands** | |
| Abundance drain | × [2] |
| Abundance at the start | [20] |
| Nodes, weather, resources, lines | 10.1 |
| Backdrop grades | The Ashes `grayscale(.75) brightness(.55)`; The Embers `grayscale(.5) sepia(.35) brightness(.6)` + ember glow [0.25]; The Blaze `sepia(.6) saturate(1.6) hue-rotate(-12deg) brightness(.7)` |
| Fire on the map | flames redrawn every [0.15] s; ground glow [2] s |
| Smog | afternoons and nights in The Blaze and Endless (the twist: every biome; Perma Smog: every phase); rolls in and lifts over [2] s; drifts [30] s across; clears over a third of a tile around the clear tiles |
| Twists | Random Mode ×[1.15]; Smog ×[1.1], Perma Smog ×[1.2]; Energy Drain ×[1.1] / ×[1.2]; Quality Control ×[1.1], Garbage Mode ×[1.2]; Burned Woods ×[1.1] / ×[1.2]; Heavy Packs ×[1.05] / ×[1.1]; Fragile Gear ×[1.05] / ×[1.1]; Closed Shops ×[1.1]; One Life ×[1.15]; No Tending ×[1.05]; Speed Hike ×[1.1], [1.5] days a row |
| Helpers | Perfection Tracker ×[0.85]; No Night Events ×[0.7]; All Crafting Revealed ×[0.85]; Better Crafting Luck ×[0.85] (tier up [35] %, trinkets [30/35/25/10]); Map Revealed ×[0.75]; Extra Heart ×[0.8]; Slower Minigames ×[0.7] at [80] %; Bigger Packs ×[0.85] |
| The multiplier | between [0.25] and [3] |
| Dodge's fire walls | flames up to [7] art px deep, redrawn every [0.11] s, glow [9] art px; [1] heart a touch; pushed [12] px back; the bot keeps [16] px clear |
| Map give-up | `giveUpSeconds` × max(1, rows ÷ 7) |
| **Shop** | |
| Player colors | solids [40] golden; animated [4] prismatic, Trippy [5], Gold [6], Holographic [7], Prismatic [8] |
| The shine | glint [2.4] s a lap; [4] sparkles at [2.2] s; gleam every [2.6] s; none under [40] px |
| Animated loops | Fiery [0.7] s, Gold [2.6] s, Frost [2.8] s, Prismatic [3] s, Trippy [1.6] s spin and [2.4] s hues, Toxic [1.8] s, Lava Lamp [5] s, Neon [2.2] s, Ocean [1.6] s, Aurora [5] s, Holographic [3] s |
| New flags | [60] golden each; Fiery, Tie Dye, Icy [4] prismatic |
| Prismatic card | paper [6] s, panel [7] s, window [5] s, band [4] s, glare [4] s, [5] sparkles at [2.4] s, medallion [8] s |
| Portraits in the game | Golden gleam every [3.2] s; Prismatic rainbow drifts [4] s, gleam [3.6] s, sheen [0.35]; no gleam or sheen under [40] px |
| Ring refunds | as paid: [40], [60], [60] golden, [5] prismatic |
| Choice pack refund | [45] golden |
| Machine slot width | [190] px |
| **Plush** | |
| Very Low Stuffing | [5] (was 3); traits off at it |

## 27. Tests

**Custom (Part A):**
- **Hardness:**
  - Easy's, Medium's, Hard's and Black Diamond's own numbers score 0 ± 0.15, 1 ± 0.15, 2 ± 0.15 and at least 3.
  - Raising any dial toward harder never lowers it; a higher starting level never raises it.
  - It stays between −1 and 3.5.
- **Caps:**
  - Medium's numbers, 2 biomes, 7 tiles: a B pays 20, an A 25, a P 35.
  - One minigame off, or one item off: 0, and the end board says why.
  - Abandoned halfway: as Standard's rule, halved.
- **The hike:**
  - `difficultyOf` returns the custom dials, with Medium's Woods Monster (1).
  - A hike with 1 biome, Random, is a peak; Random never gives the Nightmare Lands (1000 seeds).
  - Picked biomes come in order, a repeat allowed, the Nightmare Lands allowed.
  - Tiles a biome 9 gives 9 middle rows.
- **Rules reach the game:**
  - Always V makes every challenge Tier V; III → IV → V on 3 biomes of 7 gives III, IV and V by biome.
  - Starting at Level 2 gives a party at Level 2 with 4 points.
  - Night events Off: no night event in 20 seeded nights; Every night: every exposed hiker is hit.
  - The Storm, every biome: it moves in Biome 1.
  - Always snow: snow every day, with no change screen after day 1.
- **Minigames:**
  - With only 8 on, every challenge dealt over a seeded 3-biome hike is one of them.
  - Fewer than 8 on greys START.
- **Items:**
  - Off, an item is never in a scavenge, a crafting deal, a station's stock, the Merchant, the packing machine, a Wonder or a present (seeded runs of each).
  - A known blueprint for it is refused.
  - Fewer than 3 of a type greys START.
- **Presets:** save, load, rename, delete, the [6] cap, the unsaved dot, and the window opening on the last setup.
- **Records:** a Custom summit counts in `summits` but not `bestBy` or `summitsBy`, and doesn't open Black Diamond.
- **Twists and helpers:**
  - The multiplier is the product of what's on, kept within [0.25]–[3]; Random Mode + Smog + Quality Control + Perfection Tracker is ×1.18, and Medium's numbers then pay 24, 30 and 41.
  - They never change the hardness.
  - Random Mode: over a seeded 3-biome hike, every tier I–V turns up in Biome 1, and Biome 1's tiles draw cards from other biomes.
  - Perma Smog has smog in the morning; Smog doesn't.
  - Energy Drain −1: every active hiker has 1 less Energy after each phase than without it.
  - Quality Control: a found Quality 4 item is 2, a Quality 1 stays 1; Garbage Mode: everything is 1, crafted and bought too.
  - One Life: a hiker who passes out is left behind at once.
  - Speed Hike: on Medium's 14 rows, the night of day 21 ends the hike if the summit isn't reached.
  - No Night Events: none in 20 seeded nights. All Crafting Revealed: the deal opens with 9 face up. Better Crafting Luck: over 1000 seeded deals, more tier-ups than without.
  - Perfection Tracker: its rows match the end board's for the same state.
- **Old saves** load with no `custom` and play as before.

**Black Diamond (Part B):**
- A new Black Diamond hike is one section of the Nightmare Lands with 21 middle rows; the trail is 22 rows.
- Every challenge in rows 1–7 is Tier III, 8–14 Tier IV, 15–21 Tier V, extreme and challenge spaces included.
- Reaching row 8 sets `stage` 1, raises `section.tier` to 2 and logs the banner's line; row 15 does the same for 2 and 3.
- The party starts at Level 3 with 6 points and no rolls owed; a Tier 2 step can be learned before anyone acts, and not after the first action until night.
- The storm moves 1 row a morning, and 2 once its front reaches row 15. A save from before with `stormFastLastBiome` loads and plays as it did.
- Scavenging in the Nightmare Lands drains twice what the same scavenge drains in the Meadow (seeded); Abundance starts at 20 there and 15 elsewhere.
- `blackDiamondOf` ignores entries without `trail: 2`.
- **Areas:** the map's lines and signs sit at rows 8 and 15; the corner box names the area reached.
- **The storm catching up:** with the first hiker on row 8 and the storm at row 3, the next dawn puts it at row 7 and the dawn after leaves it there; with the storm already at row 9, it stays at 9 and still waits a day.
- **Smog:** in The Blaze, `smogNow` is false in the morning and true in the afternoon and at night. In the afternoon a tile two lines from every hiker isn't visible; one scouted that morning is forgotten (`fogged`) and still isn't visible the next morning until it's revealed again; one revealed by an item during smog is visible until the phase ends. A hiker's tile and its neighbors always are. Outside The Blaze (and without the twist), every tile follows today's rules.
- **Endless:** keeping going at the summit starts a new 7-row section, all Tier V, with smog, and every hiker's stats, items, injuries and the party level unchanged; reaching its end starts another; the score after 2 loops and 3 rows is 22 + 16 + 3 = 41; `END THE HIKE` ends it and pays 41 rows. Ending at the summit is as before.
- **The music** chooses `nightmareAshes`, then `nightmareEmbers` at row 8 and `nightmareBlaze` at row 15, and `nightmareBlaze` in Endless; with no files, the Boreal Forest's.
- **Dodge, fire walls:** a sprite held against a wall loses 1 heart, then none while it's safe, then another; on normal walls, none.

**Plush (Part D):**
- A plush at Stuffing 5 has no trait sources in `effectSourcesFor`, and its trait actions are refused; at 6 they're back. A plush at 5 can only sleep.
**Shop (Part C):**
- **Player colors:**
  - Buying a color adds it to `cosmetics`; picking it in Hiker Select sets the spot; picking one another spot has swaps them.
  - A new hike's hikers carry the spot's `color` (still shade) and `colorId`; an old save without `colorId` loads.
  - A pass with Trail Rope and Aurora gets 40 golden and 5 prismatic caps back, once, and has no `style.ring`.
- **Colors:** every animated color is priced in prismatic caps; Gold, Holographic and Prismatic are the last three and the only ones with `shine`.
- **Flags:** every new flag is 8 rows of 12 known letters; each has a price; Fiery, Tie Dye and Icy have `anim` and cost prismatic caps.
- **Card art:** with a hiker's Golden card shown, `HikerPortrait` for that hiker renders with the gold look (and Prismatic with the prismatic look); with Standard, as now; a 30 px token has no gleam.
- **Packs:**
  - The machine lists 12 items in 4 columns; the choice packs are gone from `PACKS`.
  - A pass with an unopened Choice Class gets 45 golden caps back, once; a ripped one can still be finished.
- **Repeats:**
  - Turning a repeat pays it and counts it at once; turning it again (closing and reopening the pack) doesn't pay again.
  - A pack of 3 repeats ends with `COLLECT` and pays all three.
  - Choosing a repeat isn't possible; `keepHikers` doesn't pay repeats.
  - A repeat at 2 of 3 turns to 3 of 3, pays the last reward and leaves the pool.

## 28. Not in this update

- **Party size:** four hikers (Wyatt).
- **Locked hikers:** still need keys (Wyatt).
- **Sharing a Custom setup as a code.**
- **Challenge runs:** later, as shipped presets (9.9).
- **Endless anywhere but Black Diamond** (it's Black Diamond's, 15).
- **The Nightmare Lands' own art and music:** its backdrop, menu still and night sounds come in the cleanup phase, with a roaring fire bed for The Blaze; the songs are Wyatt's (16).
- **Painting the long trail in bands,** unless Wyatt's laptop needs it (11.5).

## 29. Decisions

**Wyatt (Dec 8):**
- Custom's rules: biomes and length, the difficulty dials, the Storm, weather and nights, and which minigames and items can come up. No Woods Monster rule (11:54).
- Party size stays four; only unlocked hikers.
- Golden caps scale with hardness and are halved, and none are paid when minigames or items are switched off.
- Presets.
- Black Diamond is the Nightmare Lands: burned woods where Abundance drops faster (scavenging drains double), one long biome, Tier III, IV and V by thirds, and the party starts at Level 3 with 6 points (Black Diamond only).
- (13:01) Each area clear, with a dashed line; the storm catches up at each new area and waits a day; the areas grow more fiery, from dark and burnt to on fire; smog in the last area, covering all but each hiker's connected tiles (13:40: only in the afternoon and at night, taking away what was revealed); three tracks, slow and ominous to epic; Endless at the end of Black Diamond (Tier V loops with section 3's settings, everything kept, updating the best); Dodge's walls burn in the Nightmare Lands (a heart a touch); a plush's traits turn off at very low Stuffing, about 5.
- (13:55) Every animated color costs prismatic caps, with Gold, Holographic and Prismatic last and a shine on them; a cooler Prismatic card; portraits in the game take the Golden or Prismatic card's look; Fiery, Tie Dye and Icy flags, and American, Canadian, Swiss, German and Mexican flags.
- (13:40) Smog only in the afternoon and at night; more animated colors (Trippy); Custom gets Random Mode, Smog and Perma Smog, Energy Drain, Quality Control and Garbage Mode, and more of Claude's, each raising the caps a little (a higher step a little more), and quality-of-life helpers that lower them a lot (Perfection Tracker, No night events, All crafting revealed, Better crafting luck, and more).
- Player colors in the shop, picked in Hiker Select, with animated ones (fiery, gold, prismatic), in place of token rings.
- New flags: Cherries, Pride, and the Nature and sky and Fun groups.
- No more choice packs.
- Repeats pay when they're revealed, and their count goes up.
- The order after this: cleanup, then the phone version, then multiplayer (the Design doc's Roadmap and multiplayer tab).

**Claude's calls (flag these to Wyatt):**
- Every number in [brackets], above all the hardness weights and points, the caps a biome, and the new modifiers (starting level, Nightmare Lands).
- **Custom:** the rules' choices and steps (2); the Nightmare Lands pickable in Custom; III → IV → V and Always V as tier choices; the starting level rule with 2 points a level; biomes in any order with repeats; the minimums (8 minigames, 3 items of each type).
- **Caps:** the tiles-a-biome factor; no prismatic caps from Custom; no full-length bonus.
- **Records:** Custom hikes don't change the Standard bests or Black Diamond's tracker; the tracker starts fresh on the new trail.
- **Black Diamond:** 21 rows in areas of 7; the areas' names (The Ashes, The Embers, The Blaze); Abundance starting full (20) in the Nightmare Lands; the storm's speed-up moved to the last area; its catch-up waiting for dawn; the Skill Trails window opening at the start; the area reached standing in for the biome's place (finds, pools).
- **Smog:** what a covered tile still shows (its outline, the lines, the summit), and that it does nothing in minigames or Custom.
- **Endless:** loops of 7 rows; Abundance carried over, not refilled; the night spent where the last loop ended; `END THE HIKE` in place of ABANDON; the same caps by the row.
- **The Nightmare Lands:** its tables, its look (three palettes and stamp sets, the moving fire, names, the backdrop's grades, ambience), Three Fingered Jack as its summit, and its look in Custom (The Embers).
- **Dodge:** the push-back and safe time after a burn; the Gallery's Walls setting.
- **The music:** the sketches (keys, tempos, the shared motif, instruments) are only a start for Wyatt.
- **Plush:** Very Low moved to 5 (so "can only sleep" starts at 5 too), rather than a third threshold.
- **Player colors:** the colors and prices (animated 4 to 8 prismatic), Claude's nine animated ones, colors kept per spot rather than per hiker, which places animate, and what the shine is.
- **Card art:** the new Prismatic's look, and that small portraits skip the gleam and sheen.
- **Flags:** the eight designs beyond Wyatt's, the simplified national flags, how the three animated ones move, and Pride's stripe rows.
- **Packs:** paying back unopened choice packs; one new card still needs a click.
- **The window:** eight tabs, the presets row, the hardness meter, the dots, and "MEDIUM: …" beside changed rules.
- **Twists and helpers:** the names (twists, helpers), the seven twists and four helpers beyond Wyatt's, every multiplier, the [0.25]–[3] limits, that they don't change the hardness, Random Mode covering opportunities too, and Speed Hike's limit.
