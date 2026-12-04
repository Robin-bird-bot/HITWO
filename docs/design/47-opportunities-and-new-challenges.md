# 47. Opportunities, new challenges and the card reveal (December 4)

Wyatt's Dec 4 update, with everything he picked in the rounds after it, and his answers that evening:
- **Fixes:**
  - the minigame end screen shows what really happened to each hiker;
  - a new **shortfall penalty** replaces the backup rule;
  - **Fly Swatter** is easier, and each fly that lands costs something.
- **Fall conditions:** falling off something gives a random Buzzed, Clumsy, Dejected, Sluggish or Brain Fog, for longer at higher tiers.
- **The card reveal:** a "!" and a drum sting stop the music, a card deals down from the top and flips to its poster, the game's music starts, and a click lifts the card into the window. Opportunities get the same with a blue back and an arpeggio.
- **Opportunities come back,** rebuilt:
  - everyone on the tile plays, and each hiker keeps their own winnings;
  - six minigame opportunities: Rocco's Shell Game, Resource Memory, Snake Slots, Pinecone Plinko, Citro Tub and Abandoned Ranger Station;
  - six one-button opportunities in a new window: Secret Tunnel, Airlift, Nap Time, Mysterious Berries, Predator's Den and Mysterious Pill;
  - Hot Springs for the biomes.
- **New challenges:** Rope Swing, Beekout, Line-Off, Creepy Ranger Station, Rock Skipping, Coastal Cliff and Floor Is Lava.
- **Reskins for the biomes:** Rattlesnake, Mosquito Swatter and Fossil Dig. Dodge challenges get ice physics on the ice and hot feet in the Lava Lands.
- **Two UNDERTALE placeholder songs:** It's Showtime! for opportunities, and Spookwave for the spooky games.
- **Six more changes** (section 15): Chaotic Crafter's changed cards show their new type face down; the skill tree's level boxes show learned, next and not yet; trail slots can be deleted; a big button for the tile's merchant, trader, infoboard or hot springs; Split Path deals two cards to pick from; and Mystery spaces hold a challenge or an opportunity of a random tier.

**The 13 games are built.** Wyatt asked for the real code (Dec 4): `patches/dec4-minigames.patch` has all six minigame opportunities and all seven new challenges, each with its pure seeded logic, a bot, tests, its GPS screen, pop-up content and a testing-tab entry, plus the station engine and the opportunity prize ladder. They play in the testing tab. What's left for them is wiring them to the cards and the engine (sections 5, 8.8 and 9). Sections 6 and 8 describe what the code does; where they differ, the code and its doc comments are right.

**Needs:** the menu update (`46-menu-and-trail-passes.md`) merged first. Nothing here depends on it, but it touches the same `balance.ts`.

**Replaces:**
- the backup rule (`24-challenges-reset.md`, section 2), except its Energy floor;
- Fly Swatter's "If failed" (`18-minigames-quick.md`, section 5);
- the old opportunity list (`src/content/challenges.ts`, `OPPORTUNITIES`): most are switched off; the rest are reworked here;
- the `card.challenge` sound when a challenge opens.

## Contents
1. Fixes: the end screen, the shortfall penalty, Fly Swatter
2. Fall conditions
3. The card reveal
4. Music
5. Opportunities: the rules
6. The minigame opportunities
7. The one-button opportunities and Hot Springs
8. The new challenges
9. Reskins and biome variants
10. Posters, art and the Game Text doc
11. Numbers for `balance.ts`
12. Tests
13. Ask Wyatt (and the `TODO(wyatt)`s)
14. Not in this update
15. More changes: Chaotic Crafter, the skill tree, deleting slots, the encounter button, Split Path, Mystery spaces

---

## 1. Fixes

### 1.1 The end screen shows what happened (Wyatt)

> "Make sure the screen at the end of minigames accurately describes the effects that happened, instead of just being −1 energy every time."

**Why it's wrong today:**
- The end screen asks `lossesOf` (`src/ui/challenge/minigameOnTile.ts`) for a dry run of `resolveMinigameChallenge`.
- `lossesOf` only reads the `lost` log events, so it sees resources, items and a game's own stat costs (`payGameCosts`).
- A punishment's Energy or Appetite (`changeStat`), Bleeding, injuries, going back and every other condition leave no `lost` event.
- So the row falls back to `costText(r.pays)`: the game's default, which for the quick games is `quickResult`'s `{ energy: 1 }` (`Q.failEnergy`). That's the "−1 ENERGY" on every screen.

**The fix:** the dry run already applies the real action to a copy of the state, with the same seeded RNG, so it already knows exactly what will happen. Read all of it.
- Replace `lossesOf` with **`changesOf(state, action)`**, which returns, for each hiker on the tile, the difference between before and after:
  - **stats:** Energy, Appetite and Morale, as signed changes (a rise shows too, for opportunities and Minigame Master);
  - **resources and items:** lost and gained, as today's chips;
  - **item uses** lost (an item that broke reads as lost);
  - **conditions gained,** with their length ("BLEEDING 2 PHASES", "CLUMSY 1 DAY"), and Burning or Shivering stacks gained;
  - **injuries gained** ("INJURY", "2 INJURIES");
  - **moves:** "BACK ONE TILE" (or "BACK 2 TILES"), "STAYS ON THE TILE" for Coastal Cliff's over-the-edge hiker (section 8.6);
  - **XP gained,** for hikers who passed;
  - **the shortfall penalty,** marked as such (section 1.2), so the hiker sees why they lost 4 Energy: "NOT ENOUGH WOOD: −4 ENERGY".
- Compare the hiker objects before and after (stats, `inventory`, `conditions`, `injuries`, `tileId`, `xp`), not the log. The log is still fine for the "why" (the shortfall's cause line).
- **The row:**
  - the name and PASSED or FAILED as today;
  - then the changes as chips: losses in the end screen's red, gains in `g(9)`;
  - resource chips keep their green icons; stats use the stat icons; conditions and injuries are words.
  - Order: moves, then injuries, conditions, stats, resources, items, XP.
- **Too many chips for one line:** the row wraps to a second line (the rows below move down; `E.rowGap` becomes the minimum gap). Past two lines, the last chip reads "+N MORE", and tapping the row opens a small list. A hiker who lost nothing shows nothing after PASSED.
- **The testing tab** (no state to dry-run) keeps today's `costText(r.pays)`.
- `costText` stays for the testing tab only. Its doc comment says so.

**The same for every way a minigame ends:** passing challenges (who goes back), Fluff Armor's waived hikers ("FLUFF ARMOR: NOTHING LOST"), SKIP IT and Minigame Master (everyone PASSED, with their XP). The minigame opportunities' end screen uses the same diff (section 5.5).

### 1.2 The shortfall penalty (replaces the backup rule)

> Wyatt: "If players don't have enough to meet a failure punishment in a challenge, such as losing 3 resources when they only have 2, add an additional penalty based on tier: Tier 1 should lose 4 energy, by Tier 3 you get an injury."

**The rule:** a punishment takes what the hiker has, and if it couldn't take all of it, the hiker also gets the **tier penalty**, once per hiker per challenge:

| Tier | The penalty |
| --- | --- |
| I | lose 4 Energy |
| II | lose 4 Energy, and Bleeding for [2] phases |
| III | 1 injury |
| IV | 1 injury, and lose 4 Energy |
| V | 2 injuries |

- **The tier** is the challenge's shown tier (`open.shownTier ?? open.tier`), I to V.
- **What counts as short:**
  - a pack punishment that takes less than it asked: "lose 3 random resources" with 2, "lose 2 Food" with 1, an item to lose with an empty bag;
  - a punishment that takes nothing at all: no singles, no big stacks, an empty pack for "your most";
  - **Morale** that can't drop by the whole amount (it would go below 0) (Wyatt).
  - **Not Appetite** (Wyatt: "if appetite drops below 0, the hiker gains an injury anyways. So there's no reason to give the tier penalty in addition"), and **not Energy** (it keeps the Energy floor below).
- **Once per hiker per challenge,** however many parts of the punishment were short, and across a cost card's sections (like the floor's `injured` set today).
- **The Energy floor stays** (`loseEnergy` in `applyEffects.ts`): a hiker who'd go below 0 Energy gains 1 injury instead, once per challenge. It applies to the penalty's 4 Energy too. So at Tier I, a hiker with 3 Energy who's short loses their 3 and gains the floor's injury.
- **Gone:** "each missing one costs 1 Energy" (`backupMissing`) and "a punishment that took nothing costs X Energy" (`backupNothing`), with the `backup` roll. Cards keep `backup: true`; it now means "uses the shortfall penalty".
- **The log** gets one line for it: "Gdog didn't have enough Wood: −4 Energy (Tier I)." The end screen shows it (section 1.1), and so does the cost card window's result.
- **Cost cards** (all switched off for now) use it too when they come back.
- **Rename** `EffectRun.backup` to `shortfall` (`{ tier, hit: Set<HikerId>, injured: Set<HikerId> }`).
- **Update `24-challenges-reset.md`**, section 2: strike the backup rule's first two bullets, and point to this section.

### 1.3 Fly Swatter (and Mosquito Swatter)

> Wyatt: "Make it a bit easier with bigger hitboxes, and more time to hit the spots. Instead of it being 'If failed' have each fly that gets through be a consequence. On higher tiers, allow more to get through before failure to make it even worse."

- **Bigger circles:** each tier's `circle` ×[1.25]. Tier I: 44 → 55.
- **More time:** each tier's `shrinkSec` ×[1.4]. Tier I: 1.6 s → 2.24 s. A fly still lands just as its circle disappears.
- **Each fly that lands costs one unit of the card's loss.** Wyatt's line in the Game Text doc: **"Lose 1 bite on 1 food item for every fly that got through."**
  - A new effect `{ op: 'loseBite' }`: 1 bite (use) off a random food item in the hiker's bag (`loseUses`); a food with no bites left is gone, as when it's eaten.
  - The game reports the landed flies in `pays` (`flies: n`), and the card gets `keepsPays: true`, a `perFly: [{ op: 'loseBite' }]` and no punishment.
  - **No food left** is a shortfall (section 1.2): the hiker gets the tier penalty, once.
- **Failing also costs Energy** (Wyatt, Dec 4 evening: "they do cost 1 bite for each that gets through, but if enough get through for that hiker to fail, they also lose energy"). His line ends "If failed: lose 1–3 Energy": that's the card's punishment, for a hiker who fails.
- **The fly limit:** when a hiker's landed flies reach the tier's limit, their turn ends there and they **fail**: the bites already taken, plus the Energy.

  | Tier | I | II | III | IV | V |
  | --- | --- | --- | --- | --- | --- |
  | Flies allowed | 3 | 4 | 5 | 6 | 7 |

- **Bees and empty taps** (from Tier III) count as **strikes**, with no cost of their own. At [3] strikes the turn ends and the hiker fails (the Energy), as today. A landed fly is no longer a strike: it counts toward the fly limit instead.
- **Passing:** a hiker passes (and gets XP) when their round ends before the fly limit and the strikes run out. Every fly that landed still costs its bite, pass or fail.
- **The HUD:** the fly count reads "FLIES 2/3" beside the strikes. A landed fly flashes the counter and plays `mg.punish` quietly ([0.5]).
- **The card text:** "Lose 1 bite on 1 food item for every fly that gets through. If {flies} get through, you fail: lose {x} Energy." (`{flies}` is the tier's limit.)
- **Prepare** (BIGGER, SLOWER) still adds on top of the new sizes.
- **Mosquito Swatter** (section 9.1) is the same game with mosquitoes, except that they bite the hiker, not the food: 1 Energy each, and failing costs {x} Appetite.

---

## 2. Fall conditions

Wyatt: falling off something gives a random one of five conditions, lasting longer by tier.

- **The list:** Buzzed, Clumsy, Dejected, Sluggish, Brain Fog (all exist in `conditions.ts`).
- **How long:**

  | Tier | I | II | III | IV | V |
  | --- | --- | --- | --- | --- | --- |
  | Lasts | 1 phase | 2 phases | 1 day | 2 days | 3 days |

- **A new effect** `{ op: 'fall' }`: picks one of the five at random (`state.rng`) and adds it for the tier's length. A hiker who already has the one picked gets its length refreshed, not doubled.
- **Who falls:**

  | Challenge | Who gets the Fall | With what else |
  | --- | --- | --- |
  | Rope Swing (8.1) | each hiker who fails | go back |
  | Coastal Cliff (8.6) | a hiker who goes over the edge | stays on the tile; nothing else |
  | Rock Climb | each hiker who fails | go back (each slip already cost 1 Energy) |
  | Falling Rocks | each hiker who fails | go back, and Bleeding (1 injury from Tier III), as now |
  | Sketchy Bridge | whoever breaks it | their `hurt` (Bleeding, or 1 injury from Tier III), as now |

- **The card text** says it: "…and a Fall (a random Buzzed, Clumsy, Dejected, Sluggish or Brain Fog for {fall})". `{fall}` reads "1 phase", "2 days" and so on.
- **The end screen** names the condition it rolled (section 1.1): "CLUMSY 1 DAY".
- Numbers in `BALANCE.challenges.fall` (section 11).

---

## 3. The card reveal

Wyatt's idea: a "!" like a Pokémon trainer spotting you, then the card deals down from the top, flips to show the poster, and a click lifts it into the window.

### 3.1 The sequence

About 1.5 s from landing to a face-up card. **Any click, tap or key skips** to the face-up card (the sting keeps playing).

| When | What happens |
| --- | --- |
| 0 s | The hiker lands (`map.challengeLand`, as now). |
| [0.15 s] | **"!"** pops above the landing hiker's token: a big white "!" with a dark outline, scale 0 → [1.25] → 1 over [0.2 s], a small shake. **The tier's sting plays** (3.3), and **the music stops at once** (fade [0.08 s]). |
| [0.5 s] | **The card deals** down from above the top of the screen to the middle: back up, tilted [−8°] and settling to 0°, with a slight overshoot, over [0.35 s]. `card.deal` plays. The map dims behind it to [55%]. |
| [0.95 s] | **The card flips** to its poster over [0.3 s] (a scaleX flip; `card.flip`). |
| [1.25 s] | **The game's music starts** (section 4.2), from its start. The card waits face up with a slow bob and a soft glow in the tier color; "CLICK TO OPEN" fades in under it after [1 s]. |
| click | **The card lifts** into the window: it grows and moves into the pop-up's poster spot over [0.35 s] while the window fades in around it (a shared-element move). |

- **The "!"** is in the tier color for challenges (the card back's line color from Tier IV, its background below) and a white star for opportunities. It fades as the card arrives.
- **The face-up card** is the poster card: the poster (2:3) in a cream frame with the name in a ribbon and the tier numeral. It's the same art the pop-up shows; for cards with no poster yet, the placeholder (section 10).
- **Already revealed:** a card someone has seen before (scouted, Game Sight, binoculars, a passing challenge left face up, a peek) skips the "!" and the sting. It deals **face up** and the music still changes. The tile's face-up card already on the map lifts off the tile instead of coming from the top.
- **A Split Path (the Choice space):** two cards deal side by side and both flip; **the player clicks the one to do** (Wyatt). The picked card lifts into its window and the other slides back up and away. This replaces the Choice window (`ChoicePicker`). Section 15.5.
- **Opportunities:** the same with the blue back, a white star "!" and the arpeggio sting (3.3).
- **Reduced motion:** no "!", deal or flip: the face-up card fades in where it would settle, with the sting and the music change. The lift is a crossfade.
- **Queued challenges** (`openNext`): each gets its own reveal, one after another.
- **Passed without playing** (Minigame Master, SKIP IT): the reveal plays as usual, and the click shows the result as today.
- **Night events, Trials and Wonders** don't use it.

**Where it lives:** a `CardReveal` component over the map, before `MinigameFlow`'s `popup` stage (a new first stage, `reveal`), before `ChallengeWindow`, and before the new `OpportunityWindow` (section 7.1). `revealedBefore(state, tileId)` decides the face-up case.

### 3.2 The card backs

Wyatt's design (Dec 4 rounds), final:
- **A topographic map:** contour lines, no trail line and no compass.
- **A centered medallion:** "!" for a challenge, a star for an opportunity.
- **A banner ribbon** just below the middle: CHALLENGE or OPPORTUNITY.
- **The tier numeral** top right and bottom left, both upright.
- **Colors by tier:**

  | Tier | Challenge: background | lines | Opportunity: background | lines |
  | --- | --- | --- | --- | --- |
  | I | true red `#D9533F` | `#6E140C` | `#8DBBE0` | `#1E4F7C` |
  | II | crimson `#A3202F` | `#45060E` | `#2F6FA8` | `#0E2E50` |
  | III | deep crimson `#64091A` | `#250207` | `#173A5C` | `#06172A` |
  | IV | black `#151213` | red `#C7313A` | `#11151A` | `#4E8FCC` |
  | V | darker black `#0E0B0C` | deep crimson `#7E1222` (accent `#B0323F`) | `#0B0D12` | navy `#24467A` (accent `#5C84C0`) |

- **The files:** `public/assets/cards/backs/challenge-1.webp` … `challenge-5.webp` and `opportunity-1.webp` … `opportunity-5.webp`, 560 × 784 (2× a 280 × 392 card), with transparent rounded corners. They're drawn by `docs/mockups/cards/backs2.html` (`?one=c3` draws one card; the page without it draws the sheet).
- Use them as images; don't redraw them in CSS.
- **Also for:** the face-down card on a scouted-but-unopened tile, when it's shown big (the Trail Infoboard, binoculars) — TODO(wyatt): only if he wants it there.

### 3.3 The stings

Wyatt picked them (Dec 4): drums alone for Tiers I and II, a drum with an orchestra stab from Tier III, and an arpeggio run for opportunities. No pitch-down.

| Sound id | File | What |
| --- | --- | --- |
| `reveal.challenge.1` | `reveal-challenge-1` | a cinematic tom |
| `reveal.challenge.2` | `reveal-challenge-2` | a taiko hit |
| `reveal.challenge.3` | `reveal-challenge-3` | a war drum with orchestra stab 1 |
| `reveal.challenge.4` | `reveal-challenge-4` | two war-drum hits with orchestra stab 2 |
| `reveal.challenge.5` | `reveal-challenge-5` | a tribal pickup with orchestra stab 3 |
| `reveal.opportunity.1` | `reveal-opportunity-1` | a low arpeggio run |
| `reveal.opportunity.2` | `reveal-opportunity-2` | a mid run |
| `reveal.opportunity.3` | `reveal-opportunity-3` | a high run (Tier III and up) |

- In `public/assets/audio/sfx/` (`.ogg` and `.mp3`, 1.7–2 s each, leveled to the other sounds). Manifest entries: `{ "files": [...], "bus": "sfx", "status": "made" }`.
- **Replaces** `card.challenge` at `challengeOpened` in `gameSounds.ts`. The reveal plays the sting itself, so the cue moves from the event to the "!" moment. Keep `map.challengeLand`.
- A skipped reveal doesn't cut the sting short.
- **Sources** (for the credits file): Freesound/Pixabay drum hits, orchestra hits (freesound_community "orchestra hit A7–A8") and an arpeggio loop, cropped and layered. Wyatt found them; add them to the sound credits as "reveal stings".

### 3.4 Timing numbers

In `BALANCE.ui.cardReveal` (section 11).

---

## 4. Music

### 4.1 Two placeholder songs (UNDERTALE, like `40-music-placeholders.md`)

| Piece | File | Song | Loop |
| --- | --- | --- | --- |
| `opportunity` | `ut-its-showtime` | It's Showtime! | 127.5 bpm, 8 bars, loop 9.690–24.749 s |
| `spooky` | `ut-spookwave` | Spookwave | 121.906 bpm, 12 bars, loop 23.725–47.350 s |

Manifest entries for `public/assets/audio/music/manifest.json` (copy exactly):

```json
"opportunity": { "bpm": 127.5, "beatsPerBar": 4, "bars": 8, "firstBeat": 0.2782, "loopStart": 9.69, "loopEnd": 24.7488, "versions": { "main": "ut-its-showtime" } },
"spooky": { "bpm": 121.906, "beatsPerBar": 4, "bars": 12, "firstBeat": 0.1, "loopStart": 23.7248, "loopEnd": 47.3495, "versions": { "main": "ut-spookwave" } }
```

- Both are leveled to −16 LUFS like the other songs.
- **Spookwave** is one pass of the song with its reverb tail laid over the start of a second pass. The loop is that second pass, so it joins with its tail.
- Like every `ut-*` file, deleting them and their entries falls back to what played before. 40's placeholder list gets these two rows.

### 4.2 What plays where

- **The reveal:** the game's piece starts as the card finishes flipping (3.1). It keeps playing through the pop-up and the game. So the pop-up plays the game's music, not `briefing` (Wyatt: "the minigame music plays during the preview").
  - In `MinigameFlow`, the `reveal` and `popup` stages use `{ place: 'minigame', game, tier, boss }`, as `turning` and `playing` do now.
  - The music change is immediate here (start the new piece now, not on the next bar line): the "!" already silenced the old one. Add `immediate?: true` to `MusicScene`.
- **Opportunities:** `opportunity` (It's Showtime!) for every opportunity: the minigame ones through their pop-up, game and end screen, and the one-button window. Except:
- **Spooky:** `spooky` (Spookwave) for Abandoned Ranger Station, Creepy Ranger Station and Spooky Ghost!.
- **The wiring:**
  - `OWN_PIECE` becomes `Record<string, readonly string[]>`, so a game can list a placeholder before its own future song: `spookyGhost: ['spooky', 'lightsOut']`, `abandonedStation: ['spooky']`, `creepyStation: ['spooky']`.
  - The opportunity games get `['opportunity']` (and `roccoShellGame: ['opportunity', 'shellGame']`).
  - A new place `'opportunity'` plays `['opportunity', 'andante']`, for the one-button window.
- **After:** the trail's music comes back as now when the window closes.

---

## 5. Opportunities: the rules

### 5.1 Which are on

- **On:**
  - the six minigame opportunities in section 6;
  - the six one-button ones in section 7: Secret Tunnel, Airlift, Nap Time, Mysterious Berries, Predator's Den and Mysterious Pill;
  - and Hot Springs (7.8).
- **Off** (`enabled: false`, like the cost cards; they stay in the file): Snake Salesman, Hikers Exchange, Old Trail Sign, Old Firewatch Tower, Ruins, Predator Bait, Hungry Animals and Raccoon Friend.
- **Reworked in place:** Citro Tub, Snake Slots and Abandoned Ranger Station become minigames (section 6); their old `spendAny`/`buttons` rules go.
- **Gone from the plan** (Wyatt): the biome minigame opportunities Gold Panning, Tide Pools and Trail Magic.
- `notPlayableYet` checks `enabled === false` for opportunities too.

**Where they appear:** as now, on **Opportunity spaces** (`SPECIAL_WEIGHTS.opportunity`). Plain tiles keep `opportunitiesPerSection: 0`; Standard's difficulties will set it (Milestone 1, after this). TODO(wyatt).

### 5.2 Everyone plays, and keeps their own winnings (Wyatt)

- **Every hiker on the tile takes part.** Minigame opportunities give each hiker their own turn, in line order (the Line up screen as for challenges). One-button ones have each hiker press for themselves.
  - The old `scope: 'select'` ("pick who goes") stays only where moving is the point: Secret Tunnel and Airlift. There, the hikers who don't go simply don't, and keep their use.
- **Each hiker keeps their own winnings:** what a hiker wins goes into their own pack (resources, items) or onto them (stats, conditions). Caps go to the party purse, as all caps do.
- **One use each:**
  - each hiker can use a tile's opportunity once;
  - the card stays face up on the tile (`tile.revealedCard` with `usedBy: HikerId[]`) until every hiker in the party has used it;
  - a hiker who lands there later and hasn't used it gets it (with the face-up reveal);
  - one who has, passes through.
  - The tile shows it as used up once everyone has.
  - **Hot Springs is different:** it has a number of soaks for anyone, and goes when they're used (7.8).
- **Full packs:** winnings past a pack's limit are lost, as with every other gain (`gainResources` only fills the room there is). The end screen says so: "NO ROOM: 2 LOST". The games show the hiker's room left beside their pot or tray.

### 5.3 Higher tiers give more

> Wyatt (Dec 4 evening): "For higher tiers, some of the potential resource rewards should be replaced with the chance to earn appetite, morale, or energy—morale is a weaker reward, while energy and appetite are better. In higher tiers, they also give higher quantities of resources and energy, appetite, and morale."

**The prize ladder** (built: `src/minigames/prizes/prizes.ts`, numbers in `BALANCE.minigames.prizes`). Every prize in the opportunity games is **small, medium or big**:

| | Tier I | II | III | IV | V |
| --- | --- | --- | --- | --- | --- |
| Small: resources | 1 | 1 | 2 | 2 | 3 |
| Medium: resources | 2 | 2 | 3 | 4 | 5 |
| Big: resources | 3 | 4 | 5 | 6 | 7 |
| Chance a resource prize is a stat instead | 0 | 20% | 30% | 40% | 50% |
| Small as a stat: Morale | (1) | 2 | 2 | 3 | 3 |
| Medium as a stat: Energy or Appetite | (1) | 1 | 2 | 2 | 3 |
| Big as a stat: Energy or Appetite | (2) | 2 | 3 | 3 | 4 |

- Morale, the weaker reward, only replaces small prizes; Energy and Appetite (half and half), the better ones, replace medium and big prizes.
- The games use it: Rocco's pot is a medium prize; Snake Slots' logs and berries are big and small; Plinko's slots are small, medium and big; Abandoned Ranger Station's finds are 1–2 resources (TODO(wyatt): put them on the ladder too?).
- **No separate tier bonus** (the earlier draft's): the ladder is it.
- The one-button opportunities scale their numbers by `opportunityScale`, as now. TODO(wyatt): numbers.

### 5.4 The engine

- **A minigame opportunity** reports `wins` in its `MinigameResult` (built, in `src/minigames/types.ts`):

  ```ts
  wins?: Record<string, Win>;
  interface Win {
    resources?: string[];   // by id, one each
    energy?: number; appetite?: number; morale?: number;
    caps?: number;          // to the party purse
    items?: ItemPrize[];    // 'any' | 'tier3' | 'shelter' | 'gear' (a tool, clothing or blueprint) | 'trailMix'
    conditions?: { id: string; length: number; unit: 'phases' | 'days' }[];
    paid?: string[];        // what Snake Slots took for spins, by id
  }
  ```

- **Items are rolled by the engine:** the game only says what kind. `gainItem` already does `any`, `tier3` and `itemType: 'shelter'`; `gear` is the old Abandoned Ranger Station's `itemTypes: ['tool', 'clothes'], orBlueprint: true`; `trailMix` is `gainItem` with `itemId: 'trailMix'`.

- **A new action** `resolveMinigameOpportunity` (like `resolveMinigameChallenge`):
  1. checks every winner is on the tile;
  2. takes each hiker's `paid` resources (they must still have them);
  3. gives the wins;
  4. logs a `gained` event per hiker (cause: the opportunity's name);
  5. marks the hikers `usedBy`;
  6. closes it (and `openNext`).
- **No pass or fail:** opportunities don't count as challenges (`countChallenge`), give no challenge XP, and trigger no `fireChallengeResult`.
- **Prizes are rolled in the game** (seeded), not by the engine. A resource prize is a random resource from the **`resources` setting**: pass the biome's resource ids, comma-separated, in the game's settings (the testing tab leaves it out and gets all 16).
- **Packs:** Snake Slots reads `MinigameHiker.pack` (the spinner's own resources). Fill it from the real packs, as Raccoon Shuffle does.

### 5.5 The opportunity end screen

The same end screen (`EndScreen.tsx`), with its own words:
- **The title:** "WINNINGS!" in `g(9)` when anyone won anything, "NO LUCK" in `g(7)` when nobody did. The clock wipe for both (no drips: nobody failed).
- **A row per hiker:** their name, then their gains as green chips (from `changesOf`, section 1.1). "NOTHING" when they won nothing. Snake Slots' paid resources show as red chips.
- No tile line.
- **Built already** (for the testing tab): `endTitle` and `endRows` read `wins` (`isOpportunity`, the row's `gain` text from `winText`). In a run, `changesOf` replaces the text with chips.

---

## 6. The minigame opportunities

**Built** (the patch): each is a minigame in `src/minigames/<id>/` (pure, seeded logic, a bot and tests) with its screen in `src/ui/minigames/<id>/`, its pop-up content in `src/minigames/popups/dec4.ts`, and an entry in `catalog.ts` under a new testing-tab category, **Opportunities**. Each plays **one hiker at a time in line order**. Tier I numbers are Wyatt's where he gave them; the rest are first guesses in `balance.ts`, marked TODO(wyatt). What's left: the cards and the engine (8.8).

### 6.1 Rocco's Shell Game (`roccoShellGame`)

Raccoon Shuffle in reverse, with double or nothing.
- **The show:** Rocco Raccoon puts a prize under one of the bins and lids the rest empty. The prize card is on show: "2 WOOD", "1 ENERGY".
- **The shuffle:** two bins swap at a time (one over the top, one underneath), faster as it goes: [4 / 5 / 6 / 7 / 8] swaps by tier, each [0.62 → 0.48 s] at Tier I. (Its own shuffle, simpler than Raccoon Shuffle's: no fake-outs or take-aways, since the hiker risks nothing of their own.)
- **The pick:**
  - Right: the prize goes into the hiker's **pot**, and they choose **TAKE IT** or **DOUBLE OR NOTHING**.
  - Wrong: the pot is lost (never anything of their own).
- **Double or nothing:** a new shuffle with [2] more swaps, [12%] faster, for twice the pot. At most [3] doubles (×8); after the last, the pot is taken.
- **The prize:** a medium prize on the ladder (5.3).
- **Keys:** 1–5 pick a bin.
- **Bins:** [3 / 3 / 4 / 4 / 5].
- **Rocco** is the raccoon from Rocco's "Borrowed" Boutique (the Trial). Reuse Raccoon Shuffle's art for now.

### 6.2 Resource Memory (`resourceMemory`)

Memory Puzzle with resources, and lives.
- **The board:** face-down cards, pairs of resource pictures (the biome's resources). A preview shows them all face up for [3 s] (Tier I), then they turn over.
- **Each match** gives the hiker 1 of that resource. **A wrong guess** loses a life. At no lives, the turn ends and they keep their matches.
- **By tier:**

  | Tier | I | II | III | IV | V |
  | --- | --- | --- | --- | --- | --- |
  | Pairs | 6 | [8] | [10] | [12] | [12] |
  | Lives | 4 | [4] | [5] | [5] | [6] |
  | Preview | [3 s] | [3 s] | [2.5 s] | [2 s] | [2 s] |

- **From Tier III,** [2] of the pairs are **golden**: they give 2.
- Each hiker gets a new deal. Reuse the Memory Puzzle's card flip and grid.

### 6.3 Snake Slots (`snakeSlots`)

An animated pixel slot machine run by a snake.
- **Spins:** the first spin is **free**. Each later spin costs **1 random resource from the hiker's own pack**, picked before the spin and shown on the machine: **"NEXT SPIN: 1 WOOD FROM GDOG"**. At most **5 spins**.
- **The tray:** prizes won go into a tray under the machine, not straight into the pack. **CASH OUT** banks the tray and ends the turn; the fifth spin cashes out on its own.
- **Three snakes** (a result with its own weight) **steal back** one prize from the tray (the last one won), with a hiss and the snake slithering off with it. With an empty tray, nothing happens.
- **No resources left to bet:** the SPIN button reads "NOTHING TO BET", and only CASH OUT works.
- **The table** (the old weights, plus the snakes):

  | Result | Weight | Prize |
  | --- | --- | --- |
  | 7 · 7 · 7 | 2 | a Tier III item |
  | tents | 3 | a shelter |
  | packs | 7 | a random item |
  | acorn caps | 3 | [15] caps |
  | logs | 10 | a big prize (5.3) |
  | berries | 15 | a small prize (5.3) |
  | acorns | 30 | [2] caps |
  | snakes | [8] | steals one prize back |
  | a mix | 30 | nothing |

- **By tier:** the "nothing" weight drops [30 / 25 / 20 / 16 / 12]; the ladder makes the logs and berries bigger.
- **The look:** a snake coiled on a cabinet, three reels that stop left to right ([0.8, 1.2, 1.6 s]), a lever, blinking lights (they flash for a big prize), the cost line and the tray. The result is rolled first, and the reels stop on it. Space spins; C cashes out.
- Numbers in `BALANCE.minigames.snakeSlots`; the old `BALANCE.opportunities.slots` can go once the old Snake Slots card does.

### 6.4 Pinecone Plinko (`pineconePlinko`)

- **The board:** knots on a tree trunk, [8] rows above a row of [9] slots.
- **A drop:** the hiker slides a pinecone along the chute at the top (the middle five columns: pointer, or ← →) and drops it (click, tap or Space). At each row it bounces half a column left or right (seeded), and stops at the walls. So from the chute, the edges are rare.
- **The slots:** the middle ones are common and small; **the rare edge slots** are the good ones.

  | Slots (from the middle) | Prize |
  | --- | --- |
  | middle 3 | a small prize [50%], [1] cap [25%], or nothing [25%] |
  | next 2 on each side | a medium prize |
  | the 2 edge slots | a random item [50%], or a big prize |

- **Drops:** 3 at Tier I, then [3 / 4 / 4 / 5].
- **From Tier III:** an edge slot's item is a Tier III item [25%] of the time. **From Tier IV:** a bumper slides along the middle row and knocks a cone it meets a column outward.

### 6.5 Citro Tub (`citroTub`)

Fishing in an ice tub of drinks.
- **Cast:** hold to swing the power meter and let go; the bobber lands in the tub (how far is only for show).
- **The bite:** after [1–4 s] the bobber **dips** ("!"). Press within [0.6 s] to hook it; too late and it gets away. From Tier II, some **nibbles** wiggle the bobber first; a click on a nibble scares the fish off and wastes the cast.
- **The reel:** a tension bar with a moving green zone. Hold to reel (the marker rises), let go to ease off (it falls), and keep the marker in the zone while the catch bar fills ([2.5 s] in the zone at Tier I).
  - Too high for [0.6 s]: the line snaps.
  - Too low for [0.8 s]: it slips off.
- **Casts:** [3 / 3 / 4 / 4 / 5].
- **The catches** (drinks, as stats while Citro Drink is off):

  | Catch | Weight | What it gives |
  | --- | --- | --- |
  | Citro | 50 | +2 Energy |
  | Diet Citro | 25 | +1 Energy, +1 Morale |
  | Big Citro | 10 | Energized for [1 day] |
  | Trail Mix | 10 | a Trail Mix (food card) |
  | an old boot | 5 | nothing |

- **By tier:** the zone narrows and moves faster, and Big Citro's weight grows [10 / 12 / 15 / 18 / 20].

### 6.6 Abandoned Ranger Station (`abandonedStation`) and the station engine

A dark, empty station to search with a headlamp before time runs out.
- **The station:** a top-down floor plan (38 × 21 cells) of [5] rooms at Tier I ([5 / 6 / 7 / 8 / 9]): two rows of rooms, some pairs merged into long rooms, doors on a random spanning tree plus one more, and the entrance at the bottom left. Made fresh for each hiker (seeded).
  - Furniture along the room walls ([2–4] per room): desks, shelves, crates and cots; never in or beside a doorway.
  - **Resources are hidden** in some of it.
- **The dark:** everything is black except:
  - **the headlamp:** a cone of light ([70°], [14] cells long) pointing from the hiker toward the pointer;
  - **a small ring of light** around the hiker ([2.2] cells).
  - **Walls block the light** (rays cast through the grid, drawn as an SVG mask). Furniture doesn't.
  - The dark is [94%], so the walls show very faintly.
- **Moving:**
  - Click to walk there (on a grid path), or WASD/arrows.
  - On a phone, tap to walk; the headlamp points the way they're walking.
- **Searching:** next to a piece of furniture (within [1.6] cells), click it or press E to search it ([0.5 s], a rummage sound). Clicking one further off walks there and then it can be searched. What's found pops up over it ("+2 WOOD", "EMPTY"); the bottom bar counts each hiker's finds.
- **Finds:**
  - [8] hiding spots hold 1–2 resources each;
  - from Tier II, [1] **footlocker** holds a random tool, clothing item or blueprint (the old opportunity's prize);
  - the rest are empty.
- **The timer:** [45 s] per hiker ([45 / 50 / 55 / 60 / 60]). Time up: they keep what they found.
- **The music:** Spookwave (section 4.2). Creaks and drips as ambience.

**The station engine** (`src/minigames/station/`: `plan.ts`, `sight.ts`, `walk.ts`, and `src/ui/minigames/station/StationScene.tsx`) is shared with Creepy Ranger Station (8.4): the floor-plan maker, the light and walls, walking and paths.

---

## 7. The one-button opportunities and Hot Springs

### 7.1 The window (new)

A new **`OpportunityWindow`** replaces `ChallengeWindow` for these, in the new art style:
- **The poster card** on the left (the one the reveal lifted in); the name ribbon, the tier and the opportunity's text on the right.
- **One big button** per hiker on the tile, in their color, with their token and name: "TAKE A NAP", "EAT THE BERRIES". A hiker who's used it shows USED.
- **Effects** when a button is pressed, in the window over the poster:
  - the stat chips fly from the poster to the hiker's token (+2 ENERGY);
  - the condition chip stamps on with a thump;
  - each opportunity has its own little effect (below).
- **DONE** closes it. Anything unpressed keeps its use (5.2).
- **The music:** It's Showtime! (4.2).
- The window's parchment, ribbon and button style come from the menu's parchment windows (`46`, section 5).

### 7.2 Secret Tunnel
- As now: the hikers who go move together to a random tile in the next row up, at no Appetite cost, and that tile's challenge triggers.
- **The button:** GO THROUGH, per hiker. Those who press it go together when DONE is pressed.
- **The effect:** the poster darkens to a tunnel mouth, and the tokens drop into it.

### 7.3 Airlift
- As now: hikers on any tile fly back to the start of this biome, cure 1 injury and all conditions, and their Appetite refills.
- **The button:** CALL THE HELICOPTER, per hiker (on any tile, as now).
- **The effect:** a rope ladder drops and the token is pulled up.

### 7.4 Nap Time
- As now: +2 Energy, and Napping for 1 phase.
- **The button:** TAKE A NAP.
- **The effect:** "Z z z" floats up from the token.

### 7.5 Mysterious Berries
- As now: +1–6 Appetite, with a 50% chance of a random negative condition for 1 day.
- **The button:** EAT THE BERRIES.
- **The effect:** berry juice splats; a bad roll shows the condition stamping on with a green "ugh".

### 7.6 Predator's Den (Wyatt: 1–4 Appetite a press)
- **Each press** gives **+1–4 Appetite** (random, was +1), up to 3 presses per hiker.
- **Each press** still makes a random unrevealed tile in this biome's challenge 1 tier higher.
- **The button:** +APPETITE.
- **The effect:** a growl, the screen shakes a little, and a red "▲" flies off toward the map.

### 7.7 Mysterious Pill
- As now: a random condition for 1 day, good or bad.
- **The button:** TAKE THE PILL.
- **The effect:** the pill spins, then the condition stamps on in green (good) or red (bad).

### 7.8 Hot Springs (new; a biome opportunity)

Wyatt: "some can stay as simple cost ones, like Hot Springs." Then (Dec 4 evening): "Make hot springs let players skip their turn, but it gives +2 energy, +3 morale, and refreshed. Instead of it being each hike gets to use it, it will have a certain amount of total uses, ranging from (3-8), with 4 being most likely, and 8 being rare. When it's used, it disappears."
- **Where:** Opportunity spaces in the Alpine, the Glacier Fields and the Lava Lands (`biomes`, section 9.3). It's the only biome opportunity.
- **Soaking takes the hiker's action for the phase** (no other cost): **+2 Energy, +3 Morale, and Refreshed** for [1 day].
- **Soaks:** the spring has **3–8 soaks in all**, for anyone, rolled when it's revealed. Weights [3: 15, 4: 35, 5: 20, 6: 15, 7: 10, 8: 5]: 4 the most likely, 8 rare. **When the last one's used, the spring is gone** (the tile is plain after).
- **Not one use each:** it stays on the tile until its soaks are gone, so a hiker can soak again on a later phase.
- **Using it:** the reveal on landing shows the card (with "4 SOAKS"); after that, the **encounter button** (15.4) on the tile: "SOAK IN THE HOT SPRINGS · 3 LEFT". In the window: SOAK per hiker on the tile who still has their action this phase; greyed out "ALREADY ACTED" otherwise.
- **The effect:** steam rises over the poster, and the token bobs.
- **The engine:** `tile.revealedCard` keeps `uses` left; a new action `soak` (the hiker's action: like Tend or Scavenge, it ends their phase), checked like other actions (on the tile, active, not acted). The log: "Gdog soaked in the hot springs: +2 Energy, +3 Morale, Refreshed."
- Numbers in `BALANCE.opportunities.hotSprings` (section 11). TODO(wyatt): Refreshed's length.

---

## 8. The new challenges

Every one is a minigame challenge card in `minigameChallenges.ts` (`mg`, with `listed`'s shortfall penalty) and a game in `src/minigames/`, with a bot and the testing tab. The punishments, nodes and "From" tiers are first guesses for Wyatt to pick after playing (TODO(wyatt)).

### 8.1 Rope Swing (`ropeSwing`)

- **The scene:** side view over a river gorge. The hiker stands on the left ledge; ropes hang from branches over the gap, each swinging on its own timing (period and phase); the landing ledge is on the right.
- **One button** (space, click or tap) does everything: jump from the ledge to the first rope, let go of a rope to fly to the next, and let go of the last to reach the landing ledge.
  - A jump follows the rope's swing: let go on the forward swing to fly far.
  - It grabs a rope if the hiker's hands pass within [13] of its end.
  - Landing back on the start ledge does no harm: try again.
- **Miss:** the hiker falls into the river. **Fail: go back, and a Fall** (section 2). Next hiker.
- **Reach the landing ledge:** pass.
- **The ropes** hang [62] apart at most (closer with more ropes); the landing ledge starts just past the last one. Each swings on its own time ([2.2–2.7 s] at Tier I) and angle ([38–44°]).
- **By tier:**

  | Tier | Ropes | Extra |
  | --- | --- | --- |
  | I | 3 | **the landing arc**: dots show where a jump now would fly |
  | II | [4] | the arc for the first rope only |
  | III | [5] | **wind gusts** (leaves show it) push jumps |
  | IV | [5] | **frayed ropes** ([1] of them) snap [1.2 s] after being grabbed |
  | V | [6] | wind and [2] frayed ropes |

- **The card:** a passing challenge. Nodes Forest and River, from Tier I. "If failed: go back, and a Fall ({fall})."
- **Prepare:** none yet. TODO(wyatt): ideas: a rope item for a longer reach; gloves so frayed ropes hold longer.
- **The bot** gets across at Tier I 20 times in 20 (the tests check 18), and at Tier V about 16 in 20.

### 8.2 Beekout (`beekout`)

Breakout with a bee for the ball.
- **The board:** comb blocks in rows at the top (10 across), a honey dipper (the paddle, in the playing hiker's color) at the bottom, steered with the pointer, arrows or A/D (drag on a phone). A new bee waits on the dipper and launches with a click, tap or Space, or on its own after [1.2 s]. It bounces off the walls and the blocks; where it hits the dipper sets its angle, and each hit speeds it up [2%] (to [1.35×]).
- **The whole party shares one board,** and **each hiker is a life:**
  - the hiker at the paddle plays until their bee drops past the paddle;
  - then they're **stung** (they fail) and the next hiker in line takes the paddle, with the board as it is.
- **Blocks:**
  - **comb** breaks in one hit;
  - **honey blocks** break and drop a **honey jar** to catch with the paddle. A missed jar falls away, and its block regrows in [2 s].
  - **bee blocks** release an **extra bee** (another ball). When the hiker's last bee drops, they're stung; extra bees that drop on their own don't count.
  - **hard comb** (from Tier IV) takes two hits.
- **Win:** every honey jar caught. Everyone who wasn't stung passes. **Lose:** everyone is stung.
- **By tier:** rows [4 / 4 / 5 / 5 / 6]; honey blocks [4 / 5 / 6 / 7 / 8]; bee blocks [0 / 1 / 2 / 3 / 4]; hard comb [0 / 0 / 0 / 4 / 6]; the bee's speed [105–145]; the dipper [60 / 56 / 52 / 48 / 44].
- **The bot** clears the honey at Tier I most of the time (the test checks 7 in 10).
- **The card:** nodes Forest and Wildlife, from Tier I. **Stings:** "If stung: lose {x} Energy, and Allergies for [1 day]."

### 8.3 Line-Off (`lineOff`)

Camp Cleanup against an ant snake.
- **The arena:** a bigger board than Camp Cleanup's ([38 × 21] cells), with the party's line (each hiker's cell in their color, then a bag for each thing eaten) and **an ant line** (red head) starting on the other side, both [hikers + 2] long.
- **Steering:** arrows or WASD (up to two turns queued, never straight back); a tap turns toward where you tapped.
- **Food:** [5] berries are always out on the board. Eating one **adds a segment** and **speeds that line up** ([3%], to [1.6×]).
- **Crashing:** hitting a wall, yourself or the other line stops you [0.45 s], **slows you** ([×0.7] for [2 s]) and **loses [3] segments** (never the hikers, never below the ants' start). If nobody steers, it then turns toward the most room. The ants crash the same way.
- **The clock:** **60 s**, with **size meters** for both lines at the top.
- **Win:** the party's line is **longer than the ants'** when time runs out. Everyone passes or everyone fails (it's one line).
- **The ants' brains:**

  | Tier | The ant line |
  | --- | --- |
  | I | heads for the nearest food; turns wrong [15%] of the time; a step every [0.22 s] |
  | II | the same, wrong [6%]; [0.2 s] |
  | III | **plans a path** to the nearest food; [0.19 s] |
  | IV | plans, and **cuts across the party's head** when it's within [7] cells; [0.18 s] |
  | V | the same, [0.165 s] |

  The party's line steps every [0.17 s]. With the bot steering the party, it beats the Tier I and II ants about 9 times in 10 and the Tier III to V ants about 3 in 10.

- **The card:** nodes Wildlife and Forest, from Tier I. "If failed: the ants carry off {x} Food." (`P.category('food')`.)
- Its own grid code (`src/minigames/lineOff/logic.ts`), not Camp Cleanup's, so neither changes the other.

### 8.4 Creepy Ranger Station (`creepyStation`)

The station engine (6.6) as a challenge: find 3 keys while bears patrol.
- **The station:** as Abandoned's, but [6] rooms at Tier I, with **lockers and barrels** to hide in.
- **The goal:** **3 keys** are hidden in the furniture. The third key unlocks the back door and the party gets out.
- **Bears** walk routes through [up to 4] rooms (never the start room) with a **vision cone** ([9] cells, [80°]). A bear shows only where the headlamp falls on it, with its cone drawn faintly (red while chasing, with a "!"). A heartbeat plays while one is within [6] cells, and a roar when one spots you.
  - Right beside a bear, it always sees you.
  - A bear that sees the hiker **chases** them.
  - **A chase ends** only by hiding in a locker or barrel (click it or press E when next to it) while the bear can't see them. The bear sniffs around for [3 s], then goes back to its route.
  - A bear that touches the hiker **catches** them.
- **Running** (hold Shift, or double-click or double-tap a spot) is faster ([6] cells a second against walking's [3.6]; bears walk [2.2] and chase at [4.4]) but **noisy**: bears within [12] cells hear it and come to look. Walking is quiet.
- **Hiding:** next to a locker or barrel, click it or press E. A bear that watched you get in comes and opens it; one that didn't gives up. E or a click gets you out.
- **One hiker at a time:**
  - a caught hiker **fails**;
  - **keys found stay found**;
  - the next hiker starts at the entrance, and the bears go back to where they started.
- **Win:** the third key. Everyone not caught passes. **Lose:** every hiker caught.
- **By tier:** bears [1 / 2 / 2 / 3 / 4]; rooms [6 / 7 / 8 / 9 / 10]; from Tier III bears turn around every [3–9 s] (and stand a second); at Tier V one bear wanders its rooms at random instead of in order.
- **How hard:** the bot (which doesn't watch for bears) gets out at Tier I about 7 times in 10, at Tier III about 1 in 10, and not at Tier V. TODO(wyatt): tune after playing; slower bears at the low tiers if it's too hard.
- **The card:** nodes any, from Tier II. "If caught: Bleeding for {y} phases (1 injury from Tier III)."
- **The music:** Spookwave.

### 8.5 Rock Skipping (`rockSkipping`), in every biome

Wyatt: "similar to Bike! where you have to press the right key at the right time to properly skip it… a slightly easier version of bike key and timing wise… you have to get a certain amount of skips over all the hikers to win."
- **The scene:** side view of a lake. Each hiker **throws one stone**.
- **Each skip** shows a key in a ring that closes in, as Incoming Bike! does. Press it in time: the stone skips on. Wrong or late: it sinks.
- **Easier than Bike:**
  - the keys: the arrows only at Tiers I–II, plus A, S, D and F from Tier III;
  - the rings close [1.5×] slower than Bike's at the same tier;
  - one key at a time, never two;
  - each skip's ring is a little quicker than the last.
- **On a phone** (a coarse pointer): no keys; any tap skips (a SKIP! sign shows).
- **Win:** the party's **total skips** reach the target: [4 / 5 / 6 / 7 / 8] × the hikers on the tile. Everyone passes or everyone fails. A counter shows "SKIPS 9 / 12".
- **The card:** nodes River, from Tier I, in every biome. "If failed: lose {x} Energy (wading in after the stones)."
- **The bot** makes the Tier I target about 3 times in 4.

### 8.6 Coastal Cliff (`coastalCliff`), Oregon Coast only

Sneaker Wave becomes Coastal Cliff (Wyatt).
- **The scene:**
  1. It opens on the cliff edge and the **goal zone** (a grassy shelf beside a sea stack) for [1.5 s].
  2. Then it pans back across the gap to the hikers.
- **The launch:** a power meter sweeps up and down (on the right of the screen); click, tap or Space launches the hiker in a running jump with that power; the camera follows them. They land where the power takes them.
- **Two ways to fail** (Wyatt):
  - **Short of the goal zone:** they fail and **go back**, and lose {x} Energy.
  - **Past it, over the edge:** they fail, **stay on the tile**, and get a **Fall** (section 2), and nothing else. (They scramble back up.)
- **In the zone:** pass.
- **By tier:** the zone narrows [90 / 75 / 62 / 52 / 42]; the meter speeds up ([1.7 to 1.1 s] a sweep); from Tier III a crosswind for each jump (a red flag shows which way and how hard); at Tier V the tide pulls the zone back from the edge and lets it go again ([24] over [5 s]).
- **The card:** a passing challenge. Nodes any, from Tier I, Oregon Coast only (9.3).
- **The engine:** the game reports `fell: string[]` (the over-the-edge hikers) beside `passing`. A card with `fall: Effect[]` gives those hikers `fall` instead of the punishment, **and no move**.
  - Unlike `hurt`, which keeps the card's move effects, `fall` keeps nothing else.
  - The end screen shows "STAYS ON THE TILE".

### 8.7 Floor Is Lava (`floorIsLava`), Lava Lands only

- **The scene:** a vertical platformer up the inside of a cinder cone. Ledges up to the rim, each within a jump of the last (the last step to the rim too). Lava rises from the bottom at a steady pace; the camera follows the hiker up. Each hiker climbs the same ledges, the lava starting again below them.
- **Moving:** run and jump with a little give: a jump pressed [0.12 s] early, or [0.08 s] after stepping off, still counts. Ledges are one-way: jump up through them, land on top.
- **Controls:** left/right (arrows or A/D) and jump (space, W or up). On a phone, on-screen left, right and jump buttons.
- **Pass:** reach the rim. **Fail:** the lava catches them: **go back, and gain [2] Burning** ([2 / 2 / 3 / 3 / 4]).
- **By tier:** the climb gets taller and the lava faster; from Tier II crumbling ledges ([0.6 s] after landing); from Tier IV moving ledges and lava bursts; at Tier V the hot floor (9.2) makes the hiker faster and slippier.
- **The card:** a passing challenge. Nodes Mountain, from Tier I, Lava Lands only.
- **The bot** reaches the rim every time at Tiers I, III and V (people will find it harder). TODO(wyatt): the lava's speed after playing.

### 8.8 Wiring the built games to cards

The patch builds the games; this branch connects them:
- **Challenge cards** in `minigameChallenges.ts` (`mg`, with `listed`): Rope Swing, Beekout, Line-Off, Creepy Ranger Station, Rock Skipping, Coastal Cliff and Floor Is Lava, with the nodes, tiers and punishments in each section above and the words in `47-game-text.md`. Coastal Cliff and Rope Swing are `passing`; Coastal Cliff gets `fall` (and the result's `fell`); Rope Swing's punishment includes the Fall.
- **Opportunity cards:** the six minigame opportunities as opportunity cards with a `minigame` (Citro Tub, Snake Slots and Abandoned Ranger Station replace their old definitions). `MinigameFlow` plays them like challenge games; `onFinish` sends `resolveMinigameOpportunity` with the result's `wins` (5.4).
- **Settings to pass:** `tier` (as now) and `resources` (the biome's resource ids, comma-separated). Hikers' `pack` filled from the real packs (Snake Slots).
- **Line up:** the one-at-a-time games set `lineUp: true` in the catalog already.
- **The testing tab** works now: the Opportunities category, and each challenge game under its category.
- `#debug-minigame?game=ropeSwing&tier=2&hikers=3&seed=4` (dev only, with `?debug`) opens one game full screen, for quick looks and screenshots.

---

## 9. Reskins and biome variants

Wyatt: "Biome challenges should mostly be reskins or slight variations."

### 9.1 The reskins

Each is a new card that plays an existing game with new art and words. Same rules and settings as its base unless noted. Each takes a `skin` setting the game reads for its sprites.

| Card | Biome | Plays | Skin | Its punishment |
| --- | --- | --- | --- | --- |
| **Rattlesnake** | High Desert | Sleeping Bear | a coiled rattlesnake on a sunny rock; its tail rattles as the "waking" warning; desert scrub | "If caught: go back, and Bleeding for {y} phases." |
| **Mosquito Swatter** | Marshland | Fly Swatter (1.3) | mosquitoes over a boggy picnic; circles look like ripples | "Lose 1 Energy for every mosquito that gets through. If {flies} get through, you fail: lose {x} Appetite." (They bite you, not the food: `perFly: [lose 1 Energy]`.) |
| **Fossil Dig** | Painted Hills | Find the Object | find the fossils among rocks in the painted clay (ammonites, a tooth, a leaf, a fish) | "If failed: lose {x} Appetite." |

- The base cards stay in their biomes too.
- Fossil Dig needs a new object set (`FOSSILS`) beside `SNACKS` in `findObject/logic.ts`, and placeholder sprites until Wyatt draws them.

### 9.2 Ice and hot floors for Dodge

- **Ice** (Wyatt: "each dodge challenge could have ice physics in the ice biomes"):
  - **every** Dodge challenge (the "___ Attack!" cards) in the **Alpine** and the **Glacier Fields** plays on ice;
  - the existing ice model (`D.ice`, section 9.4 of `23-minigames-final.md`), today only for the snow animals.
  - Set `ice: SNOW_ANIMALS.includes(animal) || floor === 'ice'`.
- **Hot floor** (Wyatt: "in the Lava biome the floor is lava, so the player moves way faster, more quickly"):
  - every Dodge challenge in the **Lava Lands**;
  - the hiker **accelerates faster and moves faster**: the momentum model with `accel` [520] (ice: 240), `friction` [5] (stops quickly), and top speed ×[1.35];
  - the floor glows, with small heat shimmers.
- **The setting:** `floor: 'normal' | 'ice' | 'hot'`, from the biome, passed in the game's settings (`minigameSettings` adds `biome`; the Dodge cards map it). The testing tab gets a Floor setting (Auto, Normal, Ice, Hot).
- **The card text** adds a line: "On ice: you slide." / "Hot ground: you're fast and hard to stop."

### 9.3 Cards for one biome

- **A new field** `biomes?: readonly BiomeId[]` on cards (challenges and opportunities). A card with it only fits a tile in those biomes (`fitsTile`, `cardFits`).
- **Biome cards first:** when a section's pool is picked (`placePool`), its biome's own cards that fit a tile join the pool **before** the shuffled fill, so each biome reliably shows its own. They still count toward the pool size.

| Card | Biomes |
| --- | --- |
| Rattlesnake | High Desert |
| Mosquito Swatter | Marshland |
| Fossil Dig | Painted Hills |
| Coastal Cliff | Oregon Coast |
| Floor Is Lava | Lava Lands |
| Hot Springs (opportunity) | Alpine, Glacier Fields, Lava Lands |

- Rock Skipping has no `biomes`: it's in every biome with a River tile.

---

## 10. Posters, art and the Game Text doc

- **Wyatt is painting the posters** for the new cards. Until then:
  - **with old art:** Mosquito Swatter (`mosquito-swarm`) and the reworked opportunities (`public/assets/opportunities/*.jpg`);
  - **with none yet:** Rocco's Shell Game, Resource Memory, Pinecone Plinko, Hot Springs, Rope Swing, Beekout, Line-Off, Creepy Ranger Station, Rock Skipping, Coastal Cliff, Floor Is Lava, Rattlesnake and Fossil Dig. These get a **placeholder poster** made in code:
    - the card's back color, its topo lines faint;
    - the name big in the poster font;
    - "POSTER COMING SOON" small.
  - A `poster` path per card (`public/assets/posters/<id>.webp`) that falls back to the placeholder, so Wyatt's files drop in with no code change.
- **The game sprites** for the new games are placeholders in the house pixel style. TODO(wyatt) on each.
- **The Game Text doc** (Wyatt: "new content gets added here first"): its **New: Dec 4** tab has every new card's name, card text, button words, how-to-play lines, the reveal and end-screen words, and the four changed challenge lines (Fly Swatter, Rock Climb, Falling Rocks, Sketchy Bridge), each with its ID (`card:…`, `game:…`, `end:…`).
  - **Build with those words.** `47-game-text.md` (beside this spec) is a copy of the tab as of Dec 4. Where this spec and it disagree, the text file wins. Wyatt's later edits to the tab come with the text audit.
  - Its Description columns are empty for Wyatt to write; leave the game's placeholder until he does.
  - The text audit checks these lines with the rest.

---

## 11. Numbers for `balance.ts`

```ts
challenges: {
  // replaces punish.backup use (section 1.2)
  shortfall: {
    1: { energy: 4 },
    2: { energy: 4, bleedingPhases: 2 },
    3: { injuries: 1 },
    4: { injuries: 1, energy: 4 },
    5: { injuries: 2 },
  },
  // section 2
  fall: {
    conditions: ['buzzed', 'clumsy', 'dejected', 'sluggish', 'brainFog'],
    length: { 1: [1, 'phases'], 2: [2, 'phases'], 3: [1, 'days'], 4: [2, 'days'], 5: [3, 'days'] },
  },
},
minigames: {
  flySwatter: {
    // each tier's circle ×1.25 and shrinkSec ×1.4 (written out), plus:
    fliesAllowed: { 1: 3, 2: 4, 3: 5, 4: 6, 5: 7 },
    landedVolume: 0.5,
  },
  // In the patch already: prizes, roccoShellGame, resourceMemory, snakeSlots,
  // pineconePlinko, citroTub, abandonedStation, station, creepyStation,
  // ropeSwing, beekout, lineOff, rockSkipping, coastalCliff, floorIsLava.
  dodge: { hot: { accel: 520, friction: 5, speed: 1.35 } },
},
opportunities: {
  slots: { lotOfCaps: 15, fewCaps: 2, severalResources: 3 },
  conditionDays: 1,
  predatorsDen: { appetite: [1, 4], presses: 3 },
  // Wyatt (Dec 4 evening): a soak is the hiker's action; 3–8 soaks in all, 4 most likely, 8 rare.
  hotSprings: { energy: 2, morale: 3, refreshedDays: 1, soaks: { 3: 15, 4: 35, 5: 20, 6: 15, 7: 10, 8: 5 } },
},
ui: {
  cardReveal: {
    bangAtSec: 0.15, bangPopSec: 0.2, bangScale: 1.25,
    musicStopSec: 0.08,
    dealAtSec: 0.5, dealSec: 0.35, dealTiltDeg: -8,
    flipAtSec: 0.95, flipSec: 0.3,
    dim: 0.55,
    hintAfterSec: 1,
    liftSec: 0.35,
  },
},
// section 15
mystery: { tiers: [1, 3], opportunity: 0.5 },
```

---

## 12. Tests

- **The end screen:** for each kind of punishment (Energy, Appetite, Bleeding, an injury, going back, random resources, singles, a Fall, Burning stacks, the shortfall penalty), `changesOf` reports exactly what `applyResolveMinigame` does. Nothing a hiker loses is missing from their row, and nothing shows that didn't happen. A quick game's failed hiker with a punishment of "lose 3 Energy" shows −3 ENERGY, not −1.
- **The shortfall penalty:**
  - each tier's penalty when short;
  - once per hiker per challenge, across sections;
  - not when the punishment took everything it asked;
  - Morale counts; Appetite and Energy don't;
  - the floor still turns the penalty's Energy into one injury at 0.
- **Fly Swatter:**
  - the fly limit ends a turn and fails the hiker (the bites, plus the Energy);
  - each landed fly takes 1 bite of food (and with no food, the shortfall penalty once);
  - bees and empty taps cost nothing themselves; three strikes fail;
  - the new sizes and times;
  - Mosquito Swatter plays the same.
- **Fall:** the five conditions, the lengths by tier, and who gets it on each card.
- **The reveal:**
  - the sting by tier and kind;
  - the music stops at the "!" and the game's piece starts at the flip;
  - a click skips;
  - revealed-before cards deal face up with no sting;
  - reduced motion;
  - a Split Path deals two, and clicking one picks it.
- **Music:** `minigamePieces` for the spooky games and the opportunity games; the `opportunity` place; immediate starts; falling back with the `ut-*` files deleted (the test at `music.test.ts:350` covers the new pieces).
- **Opportunities:**
  - only the ones in 5.1 can be drawn;
  - everyone on the tile plays;
  - wins go to the right hiker;
  - one use each, and a later hiker gets it;
  - Hot Springs: 3–8 soaks with the weights; a soak takes the hiker's action; gone at none;
  - Snake Slots' spin cost comes from the hiker's own pack and is shown before the spin;
  - three snakes take back the last prize;
  - Cash Out banks the tray;
  - Predator's Den's 1–4.
- **Each new game:** in the patch already (63 tests: the tier tables, winning and losing, the prizes, and each bot at Tier I). This branch adds the wiring's tests: a played game's `wins` reach the right packs, `fell` keeps the hiker on the tile, and each card's punishment.
- **Section 15:** each change's own tests (listed there).
- **Biome cards:** a card with `biomes` never fits another biome. Each biome card is in its biome's pool when a tile fits it.
- **Dodge floors:** ice in the Alpine and Glacier Fields for every animal; hot in the Lava Lands.

---

## 13. Ask Wyatt (and the `TODO(wyatt)`s)

- Every number in [brackets], above all:
  - the prize ladder (5.3) and the games' prize tables;
  - how hard Creepy Ranger Station and Line-Off are from Tier III;
  - Refreshed's length on Hot Springs.
- **The new challenges:** each one's punishment, nodes and "From" tier.
- **Rock Skipping's punishment:** Energy feels mild for a lake. Morale isn't on the punishment list (`24`, section 2), so it's Energy for now.
- **Mosquito Swatter's fail cost:** Appetite, so it isn't the same as Fly Swatter's.
- **Prepare** for the new games: none yet.
- **The card back on scouted tiles** (3.2): show it big there too?
- **Snake Slots' spin cost** comes from the spinning hiker's own pack (they keep their own winnings, so they pay their own way).
- **Split Path or Choice:** Wyatt calls the space Split Path; the game calls it Choice. Rename it?

## 14. Not in this update

- The text audit of the Game Text doc (next, once Wyatt's done editing).
- The balance helper (run simulator), after the audit.
- Opportunities on plain tiles by difficulty (Standard's difficulties).
- Real posters and game sprites (Wyatt).
- The off opportunities, Trials and cost cards stay off.

---

## 15. More changes (Wyatt, Dec 4 evening)

### 15.1 Chaotic Crafter: the new type shows face down

> "Brutus's Chaos Crafter should show what new item type changed items have become before they are flipped over, not after they're flipped over."

- **Today:** a card that changed type (`changed: true` from `otherTypeCard` in `src/engine/items/craft.ts`) shows the deal's type on its back (`<ItemBack type={open.type}>` in `CraftWindow.tsx`), so the change only shows once it's flipped.
- **The fix:** its back shows **its own type**: `ItemBack type={ITEMS[c.itemId].type}` for a changed card, with a small ribbon across the back: **"CHAOS: NOW A TOOL"** (the type's name), in the type's color.
- The same for Wine Expert's swapped cards (also `changed`): their back shows food or drink as they are now.
- **Test:** a deal with a changed card renders that card's back as its new type.

### 15.2 The skill tree's level boxes

> "When selected a spot in the skill tree that has upgrades, have the box with the next upgrade highlighted, and the ones that are already learned grayed out (but different from the ones that haven't been unlocked yet)."

- **Today** (`levelCards` in `src/ui/trails/trailsView.ts`, drawn in `SkillTrails.tsx`'s side panel): only the current level is marked (a green border); higher ones are dimmed; lower ones look plain.
- **The new three looks** for a step's level boxes:
  - **Learned** (every level up to the hiker's): **greyed out**: a flat grey fill (`rgba(241, 234, 219, 0.06)`), text at [55%], and a ✓ LEARNED chip in grey.
  - **Next** (the first level not learned, or level 1 for a step not learned): **highlighted**: a gold border (`#E9B44C`, 2 px) with a soft glow, full-strength text, and the NEXT · N POINTS chip in gold.
  - **Not yet** (past the next): a **dashed** border, no fill, text at [70%], a small lock and the cost chip.
- `LevelCard` gets `state: 'learned' | 'next' | 'later'` in place of `learned` and `later`.
- The Paths window (look only) uses the same three looks, with no chips.
- **Test:** `levelCards` marks a level-2-of-3 step as learned, learned, next… (levels 1 and 2 learned, 3 next); a step not learned has level 1 next.

### 15.3 Deleting a trail slot

> "Add the ability to delete save slots."

- **Where:** Pick a Trail Slot (`src/ui/menu/SlotsWindow.tsx`), in both modes. A filled slot (unfinished or finished) gets a small **DELETE** button in its corner (a bin icon with the word, the parchment style).
- **Confirm first** (CLAUDE.md: nothing lost to a misclick): `ParchConfirm` "**Delete Slot 2?** Boreal Forest, Day 4. It's gone for good." with DELETE (red) and KEEP IT.
- **The store:** `clearSlot(storage, list, passId, slot)` in `src/store/passes.ts`: removes the slot's save text (`writeSlotText(…, null)`) and sets `pass.slots[slot]` to null; the pass's record (hikes, summits) stays.
- If the deleted slot was the pass's last played, Continue picks the next unfinished one, or shows as SOON-grey with none.
- **Test:** `clearSlot` empties the slot and its save, keeps the other slots and the record.

### 15.4 The encounter button

> "Add a more obvious button for tiles with special encounters on them—like the merchant or info board. Maybe make it at the bottom, like the button that shows up when all hikers have taken their action for the phase."

- **What:** a big button at the **bottom middle of the map**, in `NextStepButton`'s style (36, section 7) but parchment-cream with dark text, so it isn't mistaken for "everyone has acted". It shows while the **selected hiker** stands on a tile with:
  - a **Merchant** or **Trader** ("VISIT THE MERCHANT");
  - the **Trail Infoboard** (the trailhead, while the biome has a pool: "READ THE INFOBOARD");
  - **Hot Springs** with soaks left ("SOAK IN THE HOT SPRINGS · 3 LEFT").
- **Two at once** (a Trader on the trailhead): two buttons side by side.
- **With the next-step button:** the encounter button sits just above it.
- Hidden while anything is open over the map (the same `covered` rule), and for a hiker who can't use it now (passed out; for Hot Springs, already acted). It slides up when the hiker arrives, with `ui.click`'s softer sound.
- The small Merchant, Trader and Infoboard buttons in the turn panel stay.
- **Test:** which buttons show for a hiker on each kind of tile.

### 15.5 Split Path: pick from two cards

> "The Split Path encounter which lets you pick a challenge should show by having two challenge cards come down from the top and reveal, and the player clicks which one to do."

- The Choice space's reveal (3.1): **two cards deal** side by side from the top, **both flip** to their posters, and **clicking one picks it** (`chooseChallenge`). The picked card lifts into its window; the other slides back up and away.
- Each card shows its name, tier and the game under the poster, so the pick is informed.
- **Replaces** `ChoicePicker` in `ChallengeWindow.tsx`.
- Keyboard: ← → to choose, Enter to pick.

### 15.6 Mystery spaces

> "Mystery spaces are guaranteed to have either a challenge or opportunity (50-50 chance) and they can be from any tier 1-3, no matter the biome. Make the description just be 'Contains either a challenge or opportunity of a random tier'."

- **What it holds:** on landing, a **challenge or an opportunity, 50–50**, at a **random tier from I to III** (even, whatever the biome), from the whole lists (any card that fits the tile's nodes at that tier; biome-only cards still only in their biome). Rolled with the tile's seed, like the pool.
- **Not in the pool:** `challengeTiles` leaves Mystery spaces out, so the Trail Infoboard, Game Sight and scouting show them as "?" until someone lands there.
- **The reveal:** the card deals with its own back (red or blue) as any other.
- **The words:** the space's tip (`SPACE_LOOK.mystery.tip` in `src/ui/map/looks.ts`) becomes **"Mystery: contains either a challenge or opportunity of a random tier."** Wyatt's words: "Contains either a challenge or opportunity of a random tier".
- `BALANCE.mystery: { tiers: [1, 3], opportunity: 0.5 }`.
- **Test:** over many seeds, about half challenges and half opportunities, tiers I–III only, in every biome; never placed by the pool.
