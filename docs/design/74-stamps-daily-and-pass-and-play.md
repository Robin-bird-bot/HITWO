# 74: Stamps, the Daily Challenge, pass and play changes and the phone crashes (Dec 20)

Wyatt's Dec 20 list, after playing spec 72 and 73:

| # | What | Section |
| --- | --- | --- |
| 1 | Pass and play without Chosen | 1.1 |
| 2 | Move all can bring the other player's hikers, if they say yes | 1.2 |
| 3 | Pass and play Hiker Select: each player picks from their own pass, chips that say who has a hiker, GROUP BY PLAYER | 1.3 |
| 4 | Endless leaves How Do You Hike? (Black Diamond keeps its own Endless) | 2 |
| 5 | Stamps: 26 achievements in five tiers, in the Gallery and on the pass, in place of the patches | 3 |
| 6 | The Daily Challenge in place of the Challenges button | 4 |
| 7 | The phone crashes: entering the Ranger Station, and flicking up fast on the trail | 5 |
| 8 | Found while measuring: three lifted-card backgrounds lost their see-through parts | 6 |

Wyatt's lists, as he edited them, are the design doc's **Stamps** and **Daily Challenge** tabs. This spec is what to build from them. Mock-ups are in `docs/mockups/dec20/` (section 9).

Numbers in [brackets] are first guesses: put them in `BALANCE` with `// TODO(wyatt):`.

---

## 1. Pass and play

### 1.1 Chosen is gone

Wyatt: "Let's get rid of the Chosen pass and play; there are too many complications with it."

- `CoopOrder` is `'normal' | 'serpentine'`.
- **How do you take turns?** (`CoopTurnsWindow`) shows two cards, NORMAL and SERPENTINE, side by side (mock-up `turns-no-chosen.png`).
- **Removed:**
  - `OrderScreen.tsx` and its place in GameScreen (`orderUp`);
  - `chosenOrder`, `awaitingOrder`, `hikerUp`;
  - the `setDayOrder` action, with its validation and its text ("Put the hikers in order first.", "It's Catie's turn.");
  - `CoopState.dayOrder`, `orderDay` and `place`;
  - Chosen's extra line on the handoff (the hiker), and HIKER'S TURN on the hiker panel and the turn chip.
- **The handoff** is always PASS THE DEVICE / {PLAYER}'S TURN / CONTINUE (spec 72, section 4).
- **Old saves** (`SAVE_VERSION` 68 → 69):
  - a hike with `coop.order === 'chosen'` loads as `'normal'`;
  - its `dayOrder`, `orderDay` and `place` are dropped;
  - the turn goes to whoever owns the hiker who was up (else player 1).
- **The pass:** `record.lastCoopOrder === 'chosen'` reads as `'normal'` (`normalizePass`).
- **Tests:**
  - the Chosen tests go;
  - add one that a Chosen save loads as Normal and plays a full phase;
  - add one that the turns window has exactly two cards.

### 1.2 Move all with the other player's hikers

Wyatt: "Allow a hiker to Move all with hikers from the other player too, but add a confirmation window for the player that's being moved."

**The engine (`src/engine/coop.ts`):**
- `ACTORS.moveAll` becomes `[a.hikerId]`. Only the mover has to be up; brought hikers can be anyone's.
- `validateMoveAll` is unchanged:
  - brought hikers are active and in reach (Sherpa's too);
  - they haven't acted, unless Tank Butt allows it;
  - each comes along once.
- **A brought hiker spends their action, as today.** Claude's call: it's the rule for every brought hiker (Lifted Boots still waives it). So on Mom's turn, a hiker Wyatt brought shows as acted.
- `turnReason` for `moveAll` checks only the mover.
- A plain Move still can't move the other player's hiker ("That's Mom's hiker.").
- Giving stays allowed both ways (spec 72).

**Who can come (`src/ui/game/movePlan.ts`):**
- `bringOptions` and `bringChoices` no longer filter by `isUp`: every active hiker in reach can be checked.
- In the move pop-up's Move all list, the other player's hikers wear a small chip in their player color with the player's name (MOM).

**The question:**
- When the move is confirmed and the bring list holds any of the other player's hikers, GameScreen opens the real `ConfirmDialog` before dispatching anything (mock-ups `move-all-ask-pc.png`, `move-all-ask-phone.png`).
- **Title:** `{Player 2}, can Gdog and Catie come?` (one hiker: `can Gdog come?`).
- **`head`:**
  - a chip `{PLAYER 2}'S HIKERS` (or `HIKER`), white on their player color, 2 px ink border;
  - each of their hikers' portraits (list art, 64 px; 52 on the phone stage), with a 3 px ring in their color and the name under it.
- **Message:** `{Player 1} is moving the group to the {tile name}. They'd go too, and use their action this {Morning}.` For one hiker: `They'd go too, and use their action this {Morning}.` becomes `{Name} would go too, and use their action this {Morning}.`
- **`lines`:** `No: the group goes without them.`
- **Buttons:** `No, they stay` (cancel, focused, so Enter is No) and `Yes, bring them`.
- **`extra`:** a small text button, `Don't move`, that calls the whole move off. Nothing is spent.
- **Yes:** dispatch the `moveAll` as picked.
- **No (or Esc):**
  - dispatch it with the other player's hikers taken out of `bring`;
  - if nobody is left in `bring`, dispatch a plain `move` for the mover alone. It costs what Move costs, and the pop-up's cost line already showed Move all's.
- **Both players' hikers in one move** (it can only be the other player's): one question for all of them.
- No PASS THE DEVICE screen first. The players are side by side, and the window wears the other player's color.
- **The phone stage:** `ConfirmDialog`'s phone card as it is (spec 70, section 9.1).

**Tests:**
- `validateAction` accepts the mover's own `moveAll` bringing the other player's hiker;
- a plain `move` of the other player's hiker is still refused;
- the brought hiker has acted afterwards;
- No with nobody left becomes a `move`;
- the dialog's words for one and two hikers.

### 1.3 Hiker Select: your own pass's hikers

Wyatt: "Players should only be allowed to pick hikers they have unlocked on their pass. Maybe add an indicator on each card which shows which players have that card, and a sort mode for cards a certain player has unlocked."

**Who can go where:**
- `unlockedOnEither` (App.tsx) is replaced by `coopUnlocks(p1, p2)`, giving each player's set.
- A card counts as unlocked (not greyed) when either pass has it.
- A hiker can go into a spot only if **that spot's player** has them unlocked.
- **ADD TO PARTY:** puts the hiker in the first empty spot whose player has them.
  - Owned by only the other player, with no empty spot of theirs: the button reads `{PLAYER}'S SPOTS ARE FULL`.
  - Owned by neither: the hiker is locked, as today.
- **Dropping on a spot whose player doesn't have them:** the spot gives a short shake, the card goes back, and a toast says `{Name} isn't unlocked on {Player}'s pass.`
- **Handing a spot over** (its tag) to a player who doesn't have its hiker: the hiker comes out of the spot, with the same toast.
- **The Team Builder and Hiker Dice** fill each spot only from its player's hikers.

**The chips** (mock-up `select-who-has-it.png`):
- On every card (list cards and the lifted card), at the top left over the art, one chip per player who has the hiker.
- Each chip shows the player's name in capitals, white on their player color, 2 px ink border, font `--font-lcd`, 12 px (10 on the phone stage).
- If both players have the hiker, the two chips sit side by side.
- `z-index` under the GROUP BY dropdown (Claude's measure: 3).
- Only in pass and play.
- Lighter: still chips, no shadow.

**GROUP BY PLAYER:**
- A new group `'player'` in `GROUPS`, shown only in pass and play.
- Its rows:
  - `BOTH`;
  - `{P1} ONLY`;
  - `{P2} ONLY`;
  - with SHOW LOCKED on, also `NEITHER`.
- Each row's glyph is the player color (both colors split for BOTH).
- The phone's SORT drawer gets it too.
- **Saving:** it's saved on player 1's pass's `select` like any group. Outside pass and play, a saved `'player'` reads as NONE (the sorter's unknown-id rule).

**Tests:**
- a spot refuses a hiker its player lacks;
- ADD TO PARTY picks the right spot;
- handing over empties the spot;
- the groups for a known pair of passes;
- `'player'` outside co-op is NONE.

---

## 2. Endless leaves the menu

Wyatt: "Let's drop endless mode, as it's now sort of added in Nightmare."

- `MODES` in `menuFlow.ts` loses `endless`. Black Diamond's Endless past the summit (spec 56, section 15) stays as it is.
- The Singleplayer button's line becomes `STANDARD · TUTORIAL · CUSTOM · DAILY` (section 4.10).
- Any `endless` mode id stored anywhere (a remembered menu choice) reads as `standard`.

---

## 3. Stamps

Stamps are achievements a trail pass earns by playing. Each has five tiers:

| Tier | Border | Edge / fill (mock-ups) |
| --- | --- | --- |
| I | Basic: paper with an ink border | `#2b2520` / `#efe6d0` |
| II | Bronze | `#9a5a2c` / `#e8c29e` |
| III | Silver | `#7d8894` / `#dfe5ea` |
| IV | Gold | `#b9892a` / `#f6dc8e` |
| V | Prismatic: moving, like the prismatic cards | the prismatic card's sweep / `#f4ecff` |

**The look:**
- A stamp is a perforated postage stamp:
  - a paper edge with round bites (a radial-gradient mask);
  - inside it, a frame in the tier's edge color, the tier's fill, and the stamp's icon in the tier's dark color;
  - a round badge with the tier numeral at the bottom right.
- A stamp not earned yet is the paper with a dashed grey frame and a grey icon.
- Tier V's frame moves like the prismatic card shine (still under Lighter and reduced motion).

### 3.1 The list (26 stamps)

From the Stamps tab, with Wyatt's Keep? column.

**Counts from:**
- *Pass*: the pass already keeps it, so it counts when the update lands.
- *Past Hikes*: worked out once from the hikes in Past Hikes.
- *New*: from this update on.

**The feat ladder:** some stamps use it.

| Tier | What it takes |
| --- | --- |
| I | Once, on any level |
| II | Once, on Medium or harder |
| III | 3 times, on Medium or harder |
| IV | Once on Hard or harder, and 5 times on Medium or harder |
| V | 5 times on Hard or harder |

"A hike" here means reaching the summit. Black Diamond counts as harder than Hard.

**Summits and challenges:**

| id | Stamp | Icon | What | I | II | III | IV | V | Counts from |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `quickFeet` | Quick Feet | footprints | Days a biome on a summit (days ÷ biomes) | [9] or fewer, any level | [8], Medium+ | [7], Medium+ | [7], Hard+ | [6], Hard+ | Past Hikes |
| `notAScratch` | Not a Scratch | medical | A summit with no injuries | the feat ladder | | | | | Past Hikes |
| `happyCampers` | Happy Campers | heart | A summit where no hiker's Morale went this low | 0 never, Medium+ | [2] never, Medium+ | [3] never, Medium+ | [5] never, Hard+ | [7] never, Hard+ | New (old hikes: phase ends) |
| `challenger` | Challenger | swords | Challenges beaten, all hikes | [10] | [25] | [50] | [75] | [100] | New |
| `overcome` | Overcome | chevronsUp | Challenges beaten at a tier or higher | [10] Tier II+ | [10] Tier III+ | [10] Tier IV+ | [10] Tier V | [25] Tier V | New (Tier V from `record.tierVWins`) |
| `minigameMaster` | Minigame Master | dice | Different minigames beaten at least once | [10] | [25] | [40] | [55] | all [66] | New |
| `opportunist` | Opportunist | sparkles | Opportunities played | [5] | [10] | [15] | [25] | [35] | New |
| `untouchable` | Untouchable | shield | Dodge challenges won without losing a life | 1 | [3] | [5] | [10] | [25] | New |

**Crafting:**

| id | Stamp | Icon | What | I | II | III | IV | V | Counts from |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `crafter` | Crafter | hammer | Items crafted, all hikes | [5] | [10] | [25] | [50] | [100] | Past Hikes |
| `campCook` | Camp Cook | utensils | Food crafted | [3] | [5] | [10] | [25] | [50] | New |
| `toolmaker` | Toolmaker | package | Tools crafted | [3] | [5] | [10] | [25] | [50] | New |
| `tailor` | Tailor | shirt | Clothes crafted | [3] | [5] | [10] | [25] | [50] | New |
| `builder` | Builder | tent | Shelters crafted | [3] | [5] | [10] | [25] | [50] | New |
| `masterCrafter` | Master Crafter | star | Crafting by item tier | a Tier III item | [5] Tier III | [5] Tier IV | [10] Tier IV | [25] Tier IV (a Tier V item until spec 80, section 4) | New |
| `recipeBook` | Recipe Book | book | Different items crafted | [5] | [10] | [20] | [30] | [50] | New |

**Caps:**

| id | Stamp | Icon | What | I | II | III | IV | V | Counts from |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `capCollector` | Cap Collector | cap | Caps gained, all hikes | [25] | [50] | [75] | [125] | [250] | Past Hikes |
| `goldenTouch` | Golden Touch | golden cap | Golden caps earned on the pass | [10] | [50] | [150] | [300] | [600] | Pass |

**Places and hikers:**

| id | Stamp | Icon | What | I | II | III | IV | V | Counts from |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `biomePassport` | Biome Passport | road | Biomes reached | [3] | [5] | [8] | [11] | all 12 | Pass |
| `manyFriends` | Many Friends | users | Different hikers who reached a summit | [4] | [10] | [20] | [30] | all [44] | Past Hikes |
| `trailMaster` | Trail Master | sign | Hikers who reached the top tier of a Skill Trail | 1 | [5] | [10] | [20] | every hiker with paths | Pass |
| `oldFavorite` | Old Favorite | user | Summits with the same hiker (the most) | [3] | [5] | [10] | [15] | [20] | Past Hikes |
| `partyAnimal` | Party Animal | campfire | Party level reached in one hike | [5] | [10] | [12] | [15] | [20] | Past Hikes |
| `dogPack` | Dog Pack | paw | A summit with only dogs | Easy+ | Medium+ | Hard+ | Hard+, full length | Black Diamond | Past Hikes |
| `mixedBag` | Mixed Bag | split | A summit with a human, a dog, a cat and a plush | Easy+ | Medium+ | Hard+ | Hard+, full length | Black Diamond | Past Hikes |

**Black Diamond:**

| id | Stamp | Icon | What | I | II | III | IV | V | Counts from |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `intoTheFire` | Into the Fire | flame | How far a Black Diamond hike got | The Embers | The Blaze | the summit | the summit, nobody abandoned | the summit, no injuries | Past Hikes |
| `noEndInSight` | No End in Sight | zap | Rows climbed past the summit in one Black Diamond Endless run | [5] | [10] | [25] | [35] | [50] | Past Hikes (`blackDiamond`) |

**Readings Claude made** (all `TODO(wyatt)`):

- **Quick Feet** (Wyatt: "a certain amount of days rather than grade"). Days ÷ biomes on a summit. The numbers follow the Days row:
  - P is 1.2 days a trail row and P+ is 1;
  - Medium has 7 rows a biome, so P is 8.4 days a biome and P+ is 7;
  - Hard has 6 rows a biome, so P is 7.2 and P+ is 6;
  - so II is better than Medium's P, III is Medium's P+, IV sits between Hard's P and P+, and V is Hard's P+.
- **Overcome:** "10 Tier II or higher": a Tier V win counts toward every lower tier's count too.
- **Happy Campers:** the lowest Morale any hiker reached at any moment of the hike (Morale starts at 10).
- **Trail Master's "top tier":** a hiker's highest Skill Trail tier (their own top, 3 or 4) in `record.bestTier`. Tier V is every hiker with paths: the count is today's designed hikers (not WIP), read from the roster.
- **Old Favorite:** the hiker with the most summits on the pass.
- **All [66] / all [44] / all 12:** read from the content (`MINIGAME_IDS.length`, the roster without WIP hikers, `BIOME_IDS.length`), not written in.

### 3.2 Tiers come in order

Wyatt: "Unlocking a higher tier than you're currently at does not automatically beat the current level, you have to complete that one first, but progress can be made towards higher levels while still on the current tier. Also, allow the player to see the higher tiers and their progress towards them."

- **Every tier's progress counts at once,** from the same counts.
- **The stamp's tier** is the number of tiers in a row from I whose need is met. A met tier above an unmet one **waits**: it shows DONE · EARN III FIRST.
- **When the tier below is earned,** every waiting tier above it whose need is met is earned at once. Claude's reading: Wyatt's "you have to complete that one first" is about order, not about doing the higher thing again.
- **Most stamps can't skip,** because their tiers grow on one count. The ones that can:
  - Master Crafter: a Tier V item before 5 Tier IV items;
  - Into the Fire: a summit with no injuries but someone abandoned;
  - Quick Feet and Happy Campers: a good Hard hike with no Medium one before.
- **Earned once, kept** (counts never go down).

### 3.3 What counts

Wyatt agreed with Claude's suggestion:

- **Don't count:** Custom hikes, the Gallery's minigames, the tutorial and Minigame testing.
- **Short hikes count** (2-biome summits), except where a stamp says full length.
- **Daily Challenge summits count as Medium** (section 4.9), whatever their theme's level.
- **A pass and play hike counts for both passes:**
  - The hike's own feats count for both: the summit, its level, no injuries, Morale, the party (Dog Pack, Mixed Bag), Into the Fire, Party Animal and Quick Feet.
  - **Counts that belong to a hiker go to that hiker's player:**
    - challenges beaten: each player whose hiker passed it;
    - tiers;
    - minigames beaten;
    - Untouchable;
    - crafting (by the crafter);
    - caps (`byHiker.capsGained`; shared caps count for both);
    - Many Friends and Old Favorite (their own hikers who reached the summit).
  - Opportunities: each player whose hiker played.

### 3.4 Counting during a hike (engine)

The engine counts what the stamps need into `state.counters` (`RunCounters`), so the hike's end has it all. They are added fields, optional, so older saves count from when they load.

```ts
interface StampCounts {
  /** Challenges beaten by their shown tier: one a challenge, when any hiker passes (like `score.beaten`). */
  beatenByTier: [number, number, number, number, number]; // I..V
  /** Minigame ids beaten (any hiker passed; SKIP IT and Minigame Master don't count). */
  gamesBeaten: string[];
  /** Opportunities played, one each time a hiker plays one. */
  opportunities: number;
  /** Dodge challenges passed with no life lost (MinigameOutcome.clean). */
  dodgeClean: number;
  /** Items crafted: by type, by tier, and the item ids (Recipe Book). */
  craftedByType: Partial<Record<ItemTypeName, number>>;
  craftedByTier: [number, number, number, number, number];
  craftedIds: string[];
  /** The lowest Morale any hiker reached (starts at the party's lowest). */
  lowMorale: number;
  /** Pass and play: the same counts for each hiker, for each player's share. */
  byHiker?: Record<HikerId, Omit<StampCounts, 'byHiker' | 'lowMorale'>>;
}
```

- **Where it counts:**
  - the challenge resolution;
  - `applyResolveMinigame` and the opportunity resolution;
  - `onCraft` (one place for crafting);
  - the one place Morale changes (`stats.ts`): `lowMorale = min(lowMorale, morale)` for active hikers.
- **Untouchable needs a new field.** `MinigameOutcome` gets `clean?: true`: Dodge sets it when it was won and no life was lost. Bob's bot counts too.
- **Custom, tutorial and gallery hikes count nothing.** The counts still run, and `stampsFor` (section 3.5) ignores them.

### 3.5 The pass

`PASS_VERSION` 5 → 6. `TrailPass` gets:

```ts
interface StampState {
  /** Running totals for counted stamps (challenger, crafter, …), by stamp id. */
  counts: Record<StampId, number>;
  /** For "different" stamps: the ids seen (gamesBeaten, craftedIds, hikers who summited). */
  seen: { games: string[]; items: string[]; hikers: string[] };
  /** Summits by hiker (Old Favorite). */
  summitsBy: Record<string, number>;
  /** Overcome: challenges beaten at each tier I..V. */
  byTier: [number, number, number, number, number];
  /** Feat stamps: each tier's need met (true once met). */
  met: Record<StampId, boolean[]>;
  /** The tier each stamp is at (0 to 5). */
  tier: Record<StampId, number>;
  /** Tiers earned whose caps aren't collected yet: "stampId:tier". */
  uncollected: string[];
  /** Up to 6 stamp ids shown on the pass, in order. */
  shown: StampId[];
  /** Earned on the last hike: the end-of-hike window shows these once. */
  fresh?: { id: StampId; tier: number }[];
  /** Progress the last hike made (the window's "Also got closer"). */
  closer?: { id: StampId; from: number; to: number }[];
}
```

**Pure functions** in `src/store/stamps.ts`, with the definitions in `src/content/stamps.ts`:
- `STAMPS: StampDef[]`, each with `{ id, name, icon, what, needs: string[5], kind: 'count' | 'feat' }` and a `progress(stampState, passRecord) => { have, of }[5]`.
- `stampsFor(state, passId)`: what a finished hike adds to this pass (section 3.3's rules).
- `earnStamps(pass, adds)`: applies them, then the order rule (section 3.2), then fills `fresh`, `closer` and `uncollected`.
- `collectStamp(pass, key)` and `collectAll(pass)`.

**Where the hike's end calls it:**
- `earnPatches(...)` in `recordEnd` and `recordCoopEnd` becomes `earnStamps(...)`, once, guarded by the slot's `recorded` flag as today.
- The Daily Challenge's slot does the same (section 4.6).

### 3.6 Backfill (once, when a pass loads at version 5)

From the pass:
- `biomes` (Biome Passport);
- `capsEarned.gold` (Golden Touch);
- `bestTier` (Trail Master);
- `tierVWins` (Overcome's Tier V count).

From each Past Hike that isn't Custom, Gallery or tutorial, using the rules of section 3.3:

| Stamp | From |
| --- | --- |
| Quick Feet | `day` ÷ `biomes.length` on a summit, with `level` |
| Not a Scratch | the injuries row (its leading number) on a summit, with `level` |
| Happy Campers | `history`: the lowest Morale in any phase's snapshot (phase ends only; good enough for old hikes) |
| Crafter | the crafted row (its leading number) |
| Cap Collector | the caps row (its leading number) |
| Many Friends, Old Favorite | `party` without `left`, on a summit |
| Party Animal | the level row (its leading number) |
| Dog Pack, Mixed Bag | `party` families, `level`, `length`, on a summit |
| Into the Fire | `blackDiamond` / `area`, `summit`, the abandoned and injuries rows |
| No End in Sight | `blackDiamond` rows past the summit (if kept; else New) |

- **Everything else starts at 0.** A pass that played a lot before today will earn several tiers at once on load.
- **Those load-time tiers go straight into `uncollected`,** with no `fresh` window. The Gallery's COLLECT ALL picks them up.
- **The rows' numbers:** `PastHikeRow.shown` starts with the count (score.ts: `${capsGained} / ${capsP}`, `−${injuries}`). Read it with `parseInt` on the digits; a row that doesn't parse counts 0.
- **New Past Hikes** also keep the hike's own `StampCounts` (`PastHike.stamps`), so nothing has to be parsed from now on.

### 3.7 Rewards

Wyatt: "Golden caps for each tier unlocked, and 3 prismatic caps at Tier V, which can be collected by going into the stamp gallery."

| Tier | Reward |
| --- | --- |
| I | [1] golden cap |
| II | [2] |
| III | [3] |
| IV | [5] |
| V | [10] golden and [3] prismatic |

- A tier's reward waits in `uncollected` until it's collected in the Gallery:
  - with the tier row's +N button;
  - or COLLECT ALL · N at the top.
- **Collecting adds to `caps` and `capsEarned`.** Claude's call: they're earned by playing, so they count toward Golden Touch.
- **The sound:** the shop's cap sound for each tier, and the prismatic one at V.
- **Where it's flagged:**
  - Uncollected stamps show a +N badge on their tile.
  - The Gallery chooser's STAMPS button shows a dot.
  - The menu's Gallery button shows a dot too, like the shop's NEW.

### 3.8 The Gallery's STAMPS page

- **The Gallery chooser:** the **Patches** button becomes **Stamps**.
  - Line: `Achievements in five tiers. Earn them, collect their caps, show them on your pass.`
  - Color: the chooser's purple, `#7A5AA6`.
  - Gallery window tabs: STAMPS / ART (PATCHES goes).
- **Computer** (mock-ups `stamps-gallery-pc.png` and `stamps-gallery-pc-order-rule.png`): the Gallery window as today, left 122, top 42, 1356 × 916.
  - **The top bar:**
    - the tabs, STAMPS in blue;
    - on the right, `ON YOUR PASS` with the 6 pass slots (40 px stamps; an empty slot is a dashed square with +) and `5 OF 6`.
  - **The filter row:**
    - ALL / EARNED / IN PROGRESS / REWARDS;
    - `23 OF 26 EARNED` (earned means tier I or more);
    - at the right, `COLLECT ALL · N`: the go button in `#c1502e` with a golden cap, shown only when N > 0.
  - **The grid** (left, scrolls; the detail column is 560 px) holds one tile per stamp:
    - the stamp, 104 px;
    - its name (slab, 22);
    - a bar to the next tier, with `TO III` and `7 / 10` under it in `--font-lcd`. At tier V the bar is full and reads `ALL TIERS`. A V bar has the prismatic sweep.
    - a `PASS` tag (blue) when it's on the pass;
    - a `+N` cap badge when it has a reward waiting.
    - Unearned stamps are in the grid too.
    - Order: the list order of section 3.1.
  - **The detail** (right, the picked stamp):
    - the stamp, 104 px;
    - `BRONZE · TIER II` (or `NOT EARNED YET`), the name (slab 34) and its line;
    - at the right, `PUT ON YOUR PASS` / `ON YOUR PASS ✓`. With 6 already shown, it asks which to take off (the 6 slots, tap one).
    - **Five tier rows,** each with:
      - a numeral circle in the tier's colors;
      - the need, in DM Sans 16;
      - a bar and `have / of` (or DONE);
      - and on the right:
        - `EARNED ✓`;
        - the collect button `+N` (a golden cap);
        - `DONE · EARN III FIRST`, in `#b0562f`;
        - or the reward (caps, plus 3 prismatic at V).
    - The current tier's row has a 2 px ink border and the light paper.
    - The note under the rows: `Tiers come in order. Everything counts toward every tier, but a tier waits for the one below it.`
- **Phone stage** (mock-up `stamps-gallery-phone.png`):
  - one parchment, edge to edge with the stage's margins;
  - top: BACK, `GALLERY · WYATT` / `Stamps`, the count, and `COLLECT N` at the right;
  - the grid on the left (3 columns, 92 px stamps), the detail on the right (430 px);
  - the detail is compact: a 70 px stamp, `PUT ON PASS` / `ON PASS ✓`, and tier rows 7 px bars with no note.
- **Memory:** the stamps are CSS and SVG icons, so no pictures are decoded. Tier V's moving sweep runs only on visible tiles (IntersectionObserver), and is still under Lighter.

### 3.9 On the pass

Wyatt: "Allow the player to pick up to 6 unlocked stamps to be displayed on their pass."

- **`TrailPassCard`:** the `PATCHES` label and its four patch spots become `STAMPS` and a row of up to 6 stamps, 48 × 56 px with 6 px gaps (mock-up `stamps-on-the-pass.png`).
- **None shown:** `NONE YET` as today.
- **The order:** `pass.stamps.shown`, set in the Gallery.
- **The default:** a pass that has never picked shows its 6 highest tiers (ties: list order). Picking any stamp switches to `shown`.
- **On the phone's Who's Hiking? cards,** the same row at the card's scale.

### 3.10 The end of a hike

- **The window:** after the summit (or the hike's end) and its score window, when `fresh` has stamps, a **New stamps!** window (mock-ups `stamps-earned-pc.png`, `stamps-earned-phone.png`).
  - Kicker `SUMMIT REACHED · STAMPS` (or `HIKE OVER · STAMPS`), title `New stamps!`.
  - Each new tier gets:
    - its stamp at 168 px, tilted −4°;
    - `BRONZE · TIER II`, the name;
    - and `{cap} 2 waiting in the Gallery`.
  - **More than 3 new:** the 3 highest, then `AND 2 MORE`.
  - **ALSO GOT CLOSER:** up to 4 stamps from `closer`, each with a small stamp, its name, `TO IV · 68 / 75` and a bar.
  - **Buttons:** `See stamps` opens the Gallery on STAMPS, and `Continue ▸` goes on as today.
- **Pass and play:** one window per pass, player 1's first, each headed with the player's name and color (`WYATT'S STAMPS`).
- **The stamp's arrival:** it drops in with a small stamp-press (scale 1.15 → 1, 160 ms, the pass stamp sound from Who's Hiking?), one after another, [250] ms apart. Under reduced motion they just appear.

### 3.11 Patches retire

- `src/content/patches.ts`, `PatchesTab.tsx`, `earnPatches`, `PATCH_ICON` and `pass.patches` go.
- `normalizePass` drops `patches`.
- Their words leave the game text.
- The balance keys for patches go.

### 3.12 Tests

- Each stamp's progress for a made-up pass.
- **The order rule:** Master Crafter with a Tier V item and 5 Tier III items is at II, and V waits. Earning III and IV then earns V at once.
- A feat stamp needs the right level.
- **Section 3.3's rules:**
  - Custom counts nothing;
  - pass and play splits counts by owner;
  - a daily counts as Medium.
- Backfill from a pass with Past Hikes (rows parsed, a row that won't parse counts 0).
- Collecting adds caps once.
- `shown`'s default.
- A version-5 pass loads.
- The end-of-hike window lists `fresh` once.

---

## 4. The Daily Challenge

Wyatt: "Replace Challenges with a daily challenge. Every day it picks a 2-biome trial with certain selections." The Daily Challenge tab holds his themes and rules.

### 4.1 The day

- **The day key** is the device's date at local midnight, `YYYY-MM-DD`. Every pass on the device gets the same daily.
- **The day's seed** is `hash('hitwo-daily:' + dayKey)`, an unsigned 32-bit FNV-1a hash.
- **The theme:**
  - From the themes with `keep: true`, picked by the seed, by weight [1 each].
  - Never one used in the last [7] days: the pick walks back over the 7 days before and leaves out their themes. Those are worked out the same way, so it needs no storage.
  - With fewer than 8 themes kept, the rule shrinks to `kept − 1` days.
- **The biomes:** 2 different biomes from the 11 that aren't the Nightmare Lands, by the seed.
- **The trail:** one seed for the day, so the same map, cards and games for every try (Wyatt: yes). A theme with **New Faces** rolls its hikers again each try, from the try's own seed.
- **Changing the device's clock** changes the day. That's fine, but a daily already paid today stays paid (section 4.7).

### 4.2 The themes

`src/content/dailies.ts`: `DAILY_THEMES: DailyTheme[]`.

```ts
interface DailyTheme {
  id: string;
  name: string;           // "Dodge Day"
  line: string;           // the card's line (game text)
  hikers: HikerRule;      // section 4.3
  games: GameRule;        // section 4.4
  rules: DailyRuleRef[];  // 0 to 2: twists, helpers or the daily's own (section 4.5)
  level: 'easy' | 'medium' | 'hard' | 'veryHard';
  keep: boolean;          // Wyatt's Keep? column
  newEachTry?: true;      // Wild Card
}
```

The 21 Wyatt kept (Night Shift is out):

| Theme | Hikers | Games | Rules | Level |
| --- | --- | --- | --- | --- |
| LOL (Lots of Leaders) | 4 Leaders | Crossing, Trails, Train!, Rafting, Incoming Bike!, Wrong Turn | Speed Hike | Medium |
| ScAvengers Assemble | 4 Scavengers | Find the Object, Leaf Search, Safari, Berry Patch, Beach Glass | Burned Woods | Medium |
| Dodge Day | Wyatt, Mitchell, Ben, Agility Finn | One Game: Dodge, any creature | none | Hard |
| Who Let the Dogs Out | 4 dogs | Corral, Squirrel Theft, Sleeping Bear, Fly Swatter, Whaccoon! | Heavy Packs | Medium |
| Plush Party | Pepper and Goldie, no one else | Puzzle games | Small Party, Extra Heart | Hard |
| CATastrophe | the 3 cats and 1 more | the day's mix | No Night Events, Energy Drain | Medium |
| Wild Card | random, new each try | any | Random Mode, New Faces | Very Hard |
| Brain Games | Hershal, Catie, Madeline, Graduate Mom | Traildle, Memory Puzzle, Picture Puzzle, Trail Map, Fake Trail Signs, Remember the Path, Cracked Pots | Map Revealed | Easy |
| Master Chef | 4 Chefs | Cocoa Counter, Berry Patch, Campfire Sing-Along, Gone Fishin' | Quality Control | Medium |
| Commando | 4 Hardy hikers | the day's mix | No Shelters | Hard |
| Green Horns | 4 hikers at Easy difficulty | the day's mix | Stuck at Level 1, Better Crafting Luck | Hard |
| Sneak Peek | 4 hikers the pass hasn't unlocked | the day's mix | Map Revealed, Extra Heart | Easy |
| Garbage Day | Ellie and 3 Crafters | the day's mix | Quality Control: Garbage Mode | Hard |
| Paper Thin | 4 Crafters | the day's mix | Fragile Gear: Paper Thin | Medium |
| Last Hike | 4 Support hikers | the day's mix | One Life | Hard |
| Speed Run | 4 Trekkers | moving games | Speed Hike, Map Revealed | Medium |
| Mixed Bag | a human, a dog, a cat and a plush | the day's mix | Better Crafting Luck | Easy |
| Top Tier | hikers rated Hard or Expert | any | Steep Start | Very Hard |
| Money Talks | 4 Moneymakers | opportunities in every biome | Cap Toll (section 4.5) | Medium |
| Family Reunion | 4 of one family | the day's mix | none | Easy |
| Storm Chasers | 4 Naturalists | the day's mix | Stormy (bad weather every day) | Medium |

### 4.3 The hikers

**`HikerRule`, one of:**
- `{ ids: [...] }`: fixed;
- `{ class: ClassId, n: 4 }`;
- `{ family: 'dog', n: 4 }`;
- `{ difficulty: ['easy'] | ['hard', 'expert'], n: 4 }`, using Hiker Select's DIFFICULTY bands;
- `{ household: true, n: 4 }`: one of the `households` with at least 4 designed hikers (today: `elmers`, `brooks`, `sherman`, `leichty`), picked by the seed;
- `{ notUnlocked: true, n: 4 }`, per pass (below);
- `{ mixed: ['human','dog','cat','plush'] }`;
- `{ family: 'cat', all: true, plus: 1 }` for CATastrophe: every cat (Loki, Coco, Muffin), plus one more by the seed;
- `{ random: true, n: 4 }`.

**How they're picked:**
- From the roster without WIP hikers, by the day's seed (or the try's, for New Faces).
- A class rule uses every class a hiker has (Mitchell is a Challenger and a Chef).
- **Too few to pick from:** every one that fits, then any hiker by the seed, in Claude's order: the same family, then anyone. A test checks every kept theme gives 4 (or its Small Party count) today.
- **Ellie and 3 Crafters:** Ellie first, then 3 by the class rule.
- **Sneak Peek** depends on the pass. Each pass gets 4 hikers it hasn't unlocked, by the day's seed. A pass that has them all gets 4 random hikers. The card shows the current pass's.

**Trials:**
- A hiker the pass hasn't unlocked plays as a **trial** for the hike. Their card shows a purple `TRIAL` tag.
- They stay locked afterward.
- Their stars, repeats and unlock records don't change. Their summit still counts for stamps (Many Friends, Old Favorite).

**Small Party:** 2 or 3 hikers. The seed picks the size. Plush Party is Pepper and Goldie (2).

**The level:** each hiker starts as in a Medium hike, with their pass's best tier and repeats as usual. A trial hiker starts at Tier I.

### 4.4 The games

**`GameRule`, one of:**
- `{ only: [gameIds] }`: the theme's set;
- `{ category: 'moving' | 'puzzle' }`: the Minigame Gallery's categories;
- `{ one: 'dodge' }`: One Game;
- `{ mix: true }`: the day's mix;
- `{ any: true }`.

**How the games are set:**
- The day's games are made as Custom's `gamesOff`: every Gallery tile not in the set is switched off.
- **The day's mix:** the seed picks [12] games from the whole pool.
- **A theme's set larger than the trail needs** stays whole. The trail's own placing picks from it by the day's seed, so the games are the same for every try.
- **One Game:** every challenge tile holds that game. For Dodge, a creature picked by the tile's seed: Bees, Bear, Ants, and the others, the Woods Monster too. This uses Custom's game switches plus one rule:
  - challenge cards whose game is off are replaced by the One Game's card at their tier;
  - cost cards stay as they are.
- **Opportunities in every biome** (Money Talks): Custom's `opportunitiesPerSection` [2].

### 4.5 The rules

The theme's rules are **Custom's twists and helpers** (`CustomRules.twists`, `.helpers`), plus the daily's own:

| Rule | id | How |
| --- | --- | --- |
| No Shelters | `noShelters` | Shelter recipes can't be crafted: crafting refuses them (`Not today: No Shelters.`), the recipe book shows them greyed, the shops don't sell them and scavenging doesn't deal them |
| Stuck at Level 1 | `stuckLevel1` | The party starts at Level 1 and XP still shows, but the level never rises (no level reel) |
| One Game | `oneGame` | section 4.4 |
| New Faces | `newFaces` | The hikers roll again each try (the try's seed) |
| Small Party | `smallParty` | 2 or 3 hikers (section 4.3) |
| Steep Start | `steepStart` | Challenge tiers start at III: Custom's `fixedTiers` `[3, 4, 5]` over the trail |
| Cap Toll | `capToll` | Money Talks. Wyatt: "Must get to a certain amount of caps to pass the biome." At each biome's checkpoint the party must **hold** at least [20 × biome number] caps (20, then 40) to check in. Short of it, the checkpoint says `The toll is 40 caps. You have 31.` and nobody can check in; the caps aren't taken. The Ranger Station is past the checkpoint, so it can't be used to get them. `TODO(wyatt)`: hold or pay? |
| Stormy | `stormy` | Storm Chasers. Custom's weather `daily`, but never clear: each day picks one of rain, snow, wind or heat wave that fits the biome |

These live in `state.daily` (section 4.6) and are read where they act, by hook, not by theme id (CLAUDE.md, rule 4).

### 4.6 The hike

**It's a Custom hike underneath.** `createGame` gets `custom: CustomRules` built from the theme:
- the 2 biomes;
- Medium's tiles a biome;
- the level's dials;
- the twists and helpers;
- `gamesOff` from section 4.4.

It also gets `daily: { dayKey, themeId, rules: DailyRuleId[], hikers, trial: HikerId[], tryNo }`.

**The level's dials:**
- **Easy, Medium, Hard:** that level's own.
- **Very Hard:** Hard's, with `challengeTierOffset` +1 and `injuryLimit` −1 (`TODO(wyatt)`).

**What it isn't:**
- It isn't shown as Custom anywhere.
- It pays the usual hike caps (Medium's), not Custom's half golden caps (Wyatt: "the usual hike caps plus the daily's bonus").

**The slot:** each pass has a **daily slot** apart from its 3 hike slots (`slotKey(passId, 'daily')`).
- **Start:** a try in progress is replaced. `START` asks first: `Start over? Today's try so far will be lost.`
- **An earlier day's try** in the slot can be finished. Its card says `FROM SAT · DEC 19 · NO REWARD`, and it pays only its usual caps, not the bonus.
- **Continue on the menu** can open it (`CONTINUE: DAILY · DODGE DAY`) when it was the pass's last hike. (Since spec 82, section 5, Continue always opens the slot picker, where the unfinished Daily is a fourth card.)

**Not in pass and play** (Wyatt: no pass and play dailies). Multiplayer has no Daily.

### 4.7 The reward

- **The first summit of the day** pays the usual caps plus the bonus. Later summits that day pay only the usual caps.
- **Kept on the pass:** `pass.daily = { paidDay, bestToday }`.

| Level | Bonus |
| --- | --- |
| Easy | [10] golden caps |
| Medium | [20] golden caps |
| Hard | [30] golden and [2] prismatic |
| Very Hard | [40] golden and [5] prismatic |

**The level band:**
- The doc's table says "from Custom's hardness score". `customHardness` ignores twists and helpers, so Claude made each theme's dials put its hardness in its band:
  - Easy below [0.5];
  - Medium [0.5]–[1.5];
  - Hard [1.5]–[2.5];
  - Very Hard [2.5] or more.
- The bonus is read from that band, and a test checks every theme lands in its label's band.
- The bonus goes straight to `caps` and `capsEarned`: it isn't collected like a stamp's.
- **The summit's window** adds a row: `DAILY BONUS · +30 {golden} +2 {prism}`, or `ALREADY PAID TODAY`.

### 4.8 Best today

- **Each pass's best summit today** is kept in `pass.daily.bestToday`: the grade letter and the day, like `A, DAY 13`.
- **The card shows every pass on the device:**
  - its color dot, name, and best (or `NOT YET`, or `TRIED`);
  - sorted by grade, then fewest days.
- It resets with the day.

### 4.9 Stamps

- **A daily summit counts for stamps as a Medium hike** (Wyatt: yes), whatever its theme's level.
- **Trial hikers:** their summits count for Many Friends and Old Favorite on the pass. Claude's call: they hiked it.

### 4.10 The screens

**How Do You Hike?** (mock-up `how-do-you-hike-daily.png`): Standard, Tutorial, Custom, **Daily Challenge**.
- Its icon: the trophy, on `#7A5AA6`.
- Its line: `A new themed hike every day. Today: {Theme}.`
- Its right label: `PLAY TODAY`; `DONE TODAY ✓` once paid; `CONTINUE` with a try in the daily slot.

**The Daily Challenge window, computer** (mock-up `daily-pc.png`): a parchment window at left 230, top 110, 1140 × 780.
- **Kicker:** `DAILY CHALLENGE · SUN · DEC 20`, in the purple.
- **Title** (slab 50), then the level chip (HARD on `#c1502e`; EASY green, MEDIUM gold, VERY HARD ink), then the theme's line.
- **THE BIOMES:** two cards from `menu/maps/<biome>.webp`, the name in slab and `BIOME 1` / `BIOME 2`.
- **THE HIKERS:**
  - 112 px portraits (list art), with each one's name and the theme's reason under it (`CHALLENGER`);
  - a `TRIAL` tag on any the pass hasn't unlocked;
  - New Faces: 4 cards with `?` and `NEW EACH TRY`.
- **THE RULES:** a box for each, with its name (slab) and a line (game text).
- **TODAY'S GAMES:**
  - up to 3 thumb posters with short names, then `AND MORE` (it opens the list);
  - One Game shows 3 of its creatures;
  - Any shows `ANY GAME`.
- **The right column:**
  - `FIRST SUMMIT TODAY`: the bonus with its caps (or `PAID TODAY ✓`), and `On top of the hike's usual caps. Once a day.`;
  - `BEST TODAY ON THIS DEVICE`;
  - `NEW IN 6 H 12 M`, counting down each minute.
- **The footer:** `◂ Back`, `YOUR TRY IS SAVED IN THE DAILY SLOT · TRIES TODAY: 1`, and `Start ▸` in the purple. It becomes `Continue ▸` with a try today, and then `Start over` sits beside it.

**Phone stage** (mock-up `daily-phone.png`):
- one parchment in two columns: everything but the reward on the left, and the reward, bests, countdown and BACK / START on the right;
- 64 px portraits.

**Then:** START goes straight to the hike's loading. There's no Hiker Select or How Hard?. The packing screen plays as usual.

### 4.11 Tests

- The same day gives the same theme, biomes, hikers and games.
- The next 30 days never repeat a theme within 7.
- No Nightmare Lands.
- Every kept theme fills its party with today's roster.
- Sneak Peek is per pass.
- A trial hiker stays locked.
- The bonus is paid once a day, and a try from an earlier day pays no bonus.
- Each daily rule acts (No Shelters refuses a shelter; Stuck at Level 1 never levels; Cap Toll blocks check-in when short; One Game replaces the cards).
- The theme's band matches its level.

---

## 5. The phone crashes

### 5.1 Entering the Ranger Station: found

- **What happens now:** `StationRoom`'s window has 4 drifting layers. Each one is:
  - 6400 × 1000 stage px (4 images of 1600 × 1000, image and mirror twice);
  - `will-change: transform` and an endless `translateX(-3200px)`;
  - a CSS `filter` on every image.
- **What the window shows:** only a 1600 × 400 band (`.forest` sits at top −400).
- **The cost on a phone:**
  - At 852 × 393 (DPR 3, stage scale ≈ 0.39), each layer is about 58 megapixels if it's allocated at its own size. Claude's layer estimate for the four is about 2 GB, and that matches a crash on entering.
  - Measured there: 75 pictures, 65 filters, 112 MB decoded.

**The fix:**
- **On the phone stage, or under Lighter:**
  - The window shows **one** layer: `assets/station/forest-band.webp`, 3200 × 400, opaque.
  - It's the four layers, their filters and the window's gradient baked into one picture: the image, then its mirror (`tools/make-station-band.py`).
  - It's shown twice (6400 × 400) and drifts by 3200 at the middle layer's speed.
  - No CSS filter. `will-change` only on this one layer.
  - About 14 MB of layer at DPR 3.
- **On the computer:**
  - The four layers stay, but each is cropped to the band: `assets/station/forest-0.webp` to `forest-3.webp`, 1600 × 400, with the filter baked in and alpha kept.
  - So `.drift` is 6400 × 400, `.forest` sits at top 0, and the images have no `filter`.
- **`FOREST` in `stationArt.ts`** becomes `{ src, phoneBand }`, and the preload list loads whichever is used.
- **Reduced motion** still holds it still.
- **The before and after:** `station-forest-band.png`.

The pictures come from the 3200 × 2000 originals in `assets/backgrounds/`, not `cards/lift/` (section 6).

### 5.2 Flicking up fast on the trail: not reproduced yet

**What Claude measured** at 852 × 393, DPR 3:
- Memory stayed flat: 2 MB of pictures, 26 MB of canvases.
- The map's table layer (`.table`, `will-change: transform`) grows with the zoom: 15–19 megapixels (60–77 MB) normally, and **42–53 megapixels (170–210 MB) zoomed in**.
- Fast flicks cost 616–675 ms of main thread a second, with frames up to 2.5–3.5 s. Almost all of it was native (raster and compositing); the water's tick was 434 ms.

**The fixes** (whichever caused it, they cut the risk):
1. **The table no longer grows with the zoom.**
   - It becomes a layer the size of the map's box plus one pattern tile each way.
   - Panning moves it by `translate(-(x mod tile), -(y mod tile))`; zooming changes its `background-size`.
   - Its layer is about (stage + 2 tiles) × DPR, whatever the zoom.
2. **The water pauses while panning** on the phone stage. It's already at 15 fps under Lighter; it starts again [300] ms after the pan ends.
3. **Flings are capped** at [3000] stage px a second, and stop at the sheet's edge (the camera is already clamped there).
4. **`will-change` on `.world`** only while a gesture runs: set on the first move, removed [500] ms after.

### 5.3 Crash breadcrumbs

- **The marker:** spec 68's busy marker (`hitwo.busy`) gets a breadcrumb, `hitwo.crumbs`. It's written every [1] s while a hike or the station is open, and on every screen change:
  - the screen (`trail`, `station`, `select`, …);
  - the zoom and camera;
  - whether a pan is running;
  - the last action's type;
  - the decoded estimate (spec 71's Memory line);
  - the time.
- **After an unexpected reload** (the busy marker found):
  - Settings → Testing shows `The last session ended suddenly: TRAIL · zoom 2.4 · panning · 12:41`, with `COPY` to paste to Claude.
  - The debug panel shows it too.
  - Nothing leaves the device.
- **Questions for Wyatt** (in the UPDATE notes): when the trail crashed, were you zoomed in, and where in the hike? Did the page reload, or freeze first?

### 5.4 The audit rule (added to spec 71's checklist)

- On the phone stage, nothing may have `will-change` or an endless animation on a layer bigger than [2] × the screen's pixels.
- `tools/dec20-layerish.js.txt` lists the big layers on a page. Run it on the station, the trail (zoomed in), Hiker Select and the Trading Post before each phone PR.

---

## 6. Three lifted backgrounds lost their see-through parts

- Found while baking the station band: in `public/assets/cards/lift/`, three files were saved without alpha (RGB). Their transparent parts are now black:
  - `239-forest-misty.webp`;
  - `241-mountains-blue.webp`;
  - `266-pine-forest-dense.webp`.
- The originals in `assets/backgrounds/` are RGBA. This shows on the lifted hiker cards whose scene uses them (the dogs' `239`) and in the station's window today.
- **The fix:** remade from the originals at 1600 × 1000 with alpha, in the package's `assets/cards/lift/`.
- **A test:** every `cards/lift` and `cards/list` copy of a background with transparency keeps an alpha channel. Read the webp header's `ALPH` chunk or VP8X alpha flag with Node.

---

## 7. Saves and versions

| What | From → to | Change |
| --- | --- | --- |
| `SAVE_VERSION` | 68 → 69 | Chosen → Normal; `counters` gets the stamp counts (optional); `state.daily` (optional) |
| `PASS_VERSION` | 5 → 6 | `stamps` (backfilled once), `daily`; `patches` dropped; `lastCoopOrder` chosen → normal |
| `PastHike` | added | `stamps?: StampCounts`, `daily?: { dayKey, themeId }` |

---

## 8. TODO(wyatt)

- Every [bracketed] number in sections 3 and 4.
- **Quick Feet's days a biome:** 9 / 8 / 7 / 7 / 6.
- **Overcome:** read as "or higher".
- **Very Hard's dials:** Hard's, +1 tier and −1 injury limit.
- **Cap Toll:** hold or pay, and how much.
- **Trial hikers counting for stamps.**
- **Stamp rewards counting toward Golden Touch.**
- **Move all:** the brought hiker uses their action (as for every brought hiker).
- **The trail crash details** (section 5.3).

## 9. Mock-ups (`docs/mockups/dec20/`)

| File | What |
| --- | --- |
| `stamps-gallery-pc.png` | Gallery → STAMPS, computer, Camp Cook picked |
| `stamps-gallery-pc-order-rule.png` | Master Crafter: tier V done, waiting for III |
| `stamps-gallery-phone.png` | The phone stage |
| `stamps-earned-pc.png`, `stamps-earned-phone.png` | New stamps! at a hike's end |
| `stamps-on-the-pass.png` | Who's Hiking?, STAMPS on Wyatt's pass (the real screen, its patches row swapped) |
| `daily-pc.png`, `daily-phone.png` | The Daily Challenge window, Dodge Day |
| `how-do-you-hike-daily.png` | How Do You Hike? without Endless, with Daily Challenge (the real screen, edited) |
| `move-all-ask-pc.png`, `move-all-ask-phone.png` | The other player's yes or no, over a real pass and play trail (the real `ConfirmDialog`) |
| `turns-no-chosen.png` | How do you take turns? with two cards |
| `select-who-has-it.png` | Hiker Select in pass and play: WYATT / MOM chips and GROUP BY PLAYER |
| `station-forest-band.png` | The station's window, before and after |

**Tools** (`tools/`):
- `dec20-stamps-daily-mock.tsx.txt`: the mock page, a `#zz-dec20` route;
- `dec20-*.js.txt`: the staging scripts;
- `make-station-band.py`;
- `dec20-crash-probe.js.txt`, `dec20-layerish.js.txt`.
