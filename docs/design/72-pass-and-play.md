# 72. Pass and play Co-op (Dec 19)

Wyatt:

> "For the next update, let's make a pass and play Co-op mode, where both players can play on one device. There can be three different orders to this: Normal makes it so one player starts each round with their hiker's actions, and the other player then does their hiker's actions. Serpentine means the player who went second in the previous turn, now goes first in the next one. And chosen means at the start of each day a screen shows the order of hikers, and the players change the order for the whole day. In the character select menu, have the players select which hiker slot belongs to which player … Also, make it so the hikers for each player are the same color …
>
> We'll have to make the games turn based in pass and play. This is easy for turn based games, just have a big "PLAYER X TURN" screen before each player plays their hikers, with a continue button for when they're ready. Some games will have to be split up this way, like dodge for example, which now allots a certain amount of time to each player based on how many hikers are on that tile. That player plays for their amount of time, switching between their hikers, and then after that it switches to the next player and their hikers. Some games won't need to be split by players, as they can already be cooperative, like memory, safari, or find the object, for example.
>
> In the final score screen, we'll want to show the score each player contributed, as well as the final score."

**His answers:**
- **Players:** 2.
- **Trail passes:** both. Each player picks a pass; the hike saves in player 1's slot; both passes get its caps, unlocks and record.
- **Caps:** one shared purse, as today.
- **The score:** each player's own counts in each row. Party level and days stay team rows.

**Three branches, in this order** (one PR each):
1. **`coop-turns`:** sections 1 to 6. Setting up, Hiker Select, turns on the trail, the handoff screen, Chosen's order screen, and saves.
2. **`coop-games`:** section 7, the minigames.
3. **`coop-score`:** section 8, the score and both passes' rewards.

**Also in this package:**
- Numbers in [brackets] go in `balance.ts` under `BALANCE.coop`, with `TODO(wyatt)`. The words are in `72-game-text.md`.
- Mock-ups are in `docs/mockups/dec19b/` (`coop-*.png`; the `coop-solo-*.png` files are a phone's screen alone).
  - **`coop-pc-trail.png`, `coop-pc-handoff.png`, `coop-pc-dodge.png`:** the real game on a computer at 1600 × 1000 (Dodge at its own 4:3 stage), with the co-op parts added on top. Match these most closely.
  - **`coop-handoff.png`, `coop-dodge.png`:** the same on the real phone layout (852 × 393).
  - **`coop-trail.png`:** the phone trail, drawn by hand on spec 70's layout.
  - **The setup, Hiker Select, order and score mock-ups** are drawn by hand in the computer layout. Build them in the game's own window style, as the `coop-pc-*` ones show.
  - Every screen exists in both layouts.

**Online play** (Play Together, the Two-Screen and Controller plans in the design doc's Roadmap tab) is a separate, later mode. Build the ownership and turns here so it can reuse them: a hiker belongs to a player, and a player's turn is a state the engine checks.

## 1. Starting a pass and play hike

1. **The menu's Multiplayer button** stops saying COMING SOON. It opens a small chooser in the menu's window style:
   - **PASS AND PLAY:** "Two players take turns on this device."
   - **TWO SCREENS:** COMING LATER, dimmed.
2. **Player 2's pass:** Who's Hiking?'s passes in its usual look, titled `PLAYER 2, WHO’S HIKING?`.
   - **Player 1** is the pass that's open now. Their pass is left out of the list.
   - **NEW PASS** makes one, as today.
   - **BACK** returns to the menu.
3. **How do you take turns?** (mock-up `coop-turns.png`): three cards, NORMAL, SERPENTINE and CHOSEN, each with its line and a small picture of the order. The last pick is remembered on player 1's pass (NORMAL the first time).
4. **How Hard?** as today.
   - Custom, Endless and the tutorial aren't offered in pass and play for now.
5. **Pick a Trail Slot:** player 1's slots.
   - A pass and play hike's slot shows `CO-OP WITH {player 2}` under its name.
   - Continuing one needs player 2's pass on this device. If it's gone, the hike continues and player 2 plays under the same name, but only player 1's pass gets the rewards. A line says so: `Mom’s pass isn’t on this device, so only your pass gets this hike.`
6. **Hiker Select** (section 2), then packing (unchanged, played together), then the hike.

## 2. Hiker Select: who plays which hiker

Mock-up: `coop-select.png`.

**The players bar** sits above the spots: `PLAYERS`, then a chip per player with their color and name.
- A tap on a chip opens that player's color pick, from that player's own pass (the shop's player colors). It shows what spec 56's per-spot pick shows today.
- **In pass and play the color belongs to the player:** all their hikers wear it, everywhere a hiker's color shows: frames and the phone strip, map tokens, minigames (`useMinigameColor`, `hikerColor`), the end screens.
- **The two players can't pick the same color.** The second player's pick shows the first's as taken.

**Each spot belongs to a player:**
- Its tag says the player's name in their color, in place of `HIKER n`.
- A tap on the tag opens `WHO PLAYS {HIKER}?` (or `WHO PLAYS THIS SPOT?` when empty) with the two players. Any split works: 3 and 1, 2 and 2, 1 and 3.
- **Starting:** spots 1–2 are player 1's, spots 3–4 player 2's.
- **START HIKE** needs at least one hiker for each player. Otherwise it's dimmed with `Each player needs a hiker.`
- **The phone layout** (spec 71): the party tiles' tags show the player's name, and a tap opens the same pick.

**Which hikers can be picked:** a hiker unlocked on either pass. A card's art (golden, prismatic) is its player's pass's.

## 3. Turns on the trail

### 3.1 A player's turn

A phase (Morning, Afternoon, Night) is split into **turns**:
- **Normal and Serpentine:** one turn per player.
- **In a player's turn,** only their hikers act, in any order, as today.
- **The turn ends** when:
  - every one of their hikers who can act has acted; or *(since spec 97, §3.1, the turn waits here for the big DONE · {NEXT}'S TURN)*
  - they tap **DONE**, with today's END check if a hiker hasn't acted. Its words: `End your turn?` / `{names} haven’t acted yet. End your turn anyway?` / `KEEP PLAYING` / `END MY TURN`.
- **The END button:**
  - the first player's reads `DONE · {next player}’S TURN`;
  - the last player's reads `END MORNING` (or AFTERNOON, or Sleep All at night), which ends the phase as today.
- **A player with no hiker who can act this phase** (all passed out, checked in or left) has no turn, and there's no handoff.

### 3.2 The three orders

- **Normal:** player 1, then player 2, every phase.
- **Serpentine:** whoever went second goes first in the next phase, across days too: Morning 1→2, Afternoon 2→1, Night 1→2, next Morning 2→1…
- **Chosen:**
  - Each morning, before anyone acts, the **order screen** (section 5) puts the hikers in an order.
  - All day, hikers act one at a time in it: only the hiker whose turn it is can act.
  - **A hiker who can't act** is skipped.
  - **Handoffs:** the device passes (section 4) whenever the next hiker is the other player's. That can be up to three times a phase.
  - **The END button:** `DONE` moves on to the next hiker in the order (`DONE · CATIE’S TURN`), with the END check if they haven't acted. The last hiker's is `END MORNING`.

### 3.3 What a player can do in their turn

- **Their own hikers:** everything as today: actions, free actions, the bag, crafting, eating.
- **The other player's hikers:**
  - shown dimmed, marked `{PLAYER}’S HIKER` in that player's color (mock-ups `coop-pc-trail.png`, `coop-trail.png`);
  - their map tokens are dimmed too;
  - can't be picked: a tap says `That’s {player}’s hiker.` (Chosen: `It’s {hiker}’s turn.`);
  - **giving:** you can still drop an item on them to give it (spec 42's drag to give).
- **Party-wide things** open for whoever's turn it is:
  - the Infoboard, a Ranger Station or Merchant visit, the Trader, crates, Wonder goals;
  - the purse is one, as Wyatt chose.
  - Both players are at the device, so they decide together.
- **Things about one hiker** go to that hiker's player:
  - level-up picks on their Skill Trail;
  - a night event's choice for one hiker.
  - If it comes up in the other player's turn, the handoff shows first, then hands back.
- **GROUP and Move all:** only the current player's hikers.
- **The turn chip:** a chip under the day pill says `{player}’S TURN` in their color, on both layouts.

**Only Chosen names a hiker's turn.** In Normal and Serpentine a player plays all their hikers, in any order, so nothing says "Mitchell's turn":
- the hiker panel's header (computer) and the map's action tip name the picked hiker (`MITCHELL`), not `MITCHELL’S TURN`;
- the phone's turn card shows the picked hiker's name, with `{player}’S TURN` under it;
- the acted count counts the current player's hikers: `0 OF 3 ACTED`.

**In Chosen,** one hiker is up at a time, so:
- the chip says `{hiker}’S TURN`, in their player's color;
- the panel and the tip keep today's `{HIKER}’S TURN`;
- every hiker but the one who's up is dimmed, the other player's marked as above.

### 3.4 In the engine

The engine checks turns, so a save can't get out of step.

- **`state.coop`:**
  - `players`: two of `{ passId, name, colorId }`;
  - `order`: `'normal' | 'serpentine' | 'chosen'`;
  - `owner`: `Record<HikerId, 0 | 1>`;
  - `turn`: whose turn it is, and who went first this phase;
  - `dayOrder` and the place in it (Chosen).
- **`validateAction`** refuses a hiker's action, and a free action by a hiker, when the hiker isn't up: the other player's, or not the current hiker in Chosen.
  - **The refusal's reason** is the toast's words.
  - **Giving** checks the giver.
  - **Debug actions** are never refused.
- **New actions:**
  - `endTurn`: the current player's or hiker's turn ends; the next turn, or the phase's end when it was the last;
  - `setDayOrder`: Chosen, before the morning's first act.
- **Single player** has no `state.coop` and nothing changes.
- **Saves:** bump `saveVersion`. An old save loads as single player.

## 4. The handoff screen

Mock-ups: `coop-pc-handoff.png` (computer, Normal and Chosen), `coop-handoff.png` (phone), and the minigame's in `coop-pc-dodge.png` and `coop-dodge.png`.

**When:** whenever control moves to the other player (a new turn, Chosen's next hiker, a per-hiker pick, a minigame's part or hiker).

**How it looks:** it covers the screen, dims and blurs it, and nothing under it reacts. In the middle, a window in the game's window style (the parchment panel with a dark edge, as the hiker panel):
- a band across the top in the player's color: `PASS THE DEVICE`;
- `{PLAYER}’S TURN` big, in their color;
- **CONTINUE**, in the gold END button's style.

**Nothing else.** A player plays all their hikers, so no hiker is shown and there's no line of words.
- **Chosen only:** one hiker is up, so their portrait (in their color, framed like the hiker frames) and name sit between the title and CONTINUE.
- **On the phone:** the same window, about 0.6× the size (`coop-handoff.png`).
- **In a minigame:** the same window in the minigame's own look: its HUD boxes' dark fill, light edge and text, and a light CONTINUE (`coop-pc-dodge.png`).

**Keys:** on a computer, Enter or Space also continues, after [0.5] s, so a key held from the last turn doesn't skip it.

**Not shown:**
- when the next turn is the same player's;
- when the other player has nothing to do.

**Sound:** a short handoff sound. Find one in `33-sound-list.md` or use `ui.confirm` until Wyatt picks one.

## 5. Chosen: the order screen

Mock-up: `coop-order.png`.

**When:** each morning (and the hike's first morning) before anyone acts, as a full screen over the trail.

**The screen:**
- **Title:** `DAY {n} · WHO GOES WHEN?`, with `The order holds all day: morning, afternoon and night.`
- **The hikers:** a card each, in today's order, starting from yesterday's (the first day's: player 1's hikers, then player 2's).
  - Each card has its number, its player's name on a band in their color, the portrait, the name, and ◂ ▸ buttons (48 px).
  - Drag a card to move it, or use the arrows.
- **The line:** `Drag a hiker, or use the arrows. Either player can change it.`
- **START DAY** dispatches `setDayOrder`.
- **Out hikers** (passed out, checked in, left) are left off.

## 6. Colors and looks

**Same color, different hikers:**
- Where a player's two hikers could be mistaken for each other by color alone, add the hiker's initial or name, at the same size as the color mark. Check:
  - the minigame rosters (Dodge's bottom bar shows names already);
  - the map's walkers;
  - the night recap.
- The map's tokens already show portraits.

**The minigames' "your color" rules use the player's color.** Section 7.4 says how counts by color work.

## 7. Minigames in pass and play

**Who plays first:** the player whose turn it is (whose hiker set it off) plays their part first.

**Three ways a game runs.** Each game gets one, set in `catalog.ts` as `coop: 'together' | 'turns' | 'time'`.

### 7.1 Together: no split

**Thinking and looking games** both players can play side by side, as today: either taps. One shared result, judged as today.
- **Games:** Traildle, Fake Trail Signs, Trail Map, Picture Puzzle, Cracked Pots, Minefield, Pack It Up, Remember the Path, Memory Puzzle, Safari, Crossroads, Find the Object, Spooky Ghost!, Leaf Search (and Beach Glass).

### 7.2 Turns: one hiker at a time, grouped by player

**Games that already play one hiker at a time.**
- **The order:** the hikers go in an order where each player's are together, the current player's first, and today's order within each player.
- **The handoff:** the handoff window (section 4, in the minigame's look) shows before the first hiker of the other player. Nothing on it but `PASS THE DEVICE`, `{PLAYER}’S TURN` and CONTINUE.
- **A shared clock** (Fallen Branch, Berry Patch) stops during the handoff.
- **Games:**
  - Crossing, Trails, Rock Climb, Sketchy Bridge, Falling Rocks, Thin Ice, Find the Path, Snagged Pack, Logjam, Birdsong;
  - Sleeping Bear, Trail Blazes, Size-Match, Fly Swatter, Fly Block, Squirrel Theft, Incoming Bike!, Wrong Turn, Raccoon Shuffle;
  - Rock Skipping, Coastal Cliff, Rope Swing, Floor Is Lava, Pile Dive (and Cliff Dive), Honey Beekout, Ember Watch, Corral, Fallen Branch, Berry Patch;
  - **the opportunities:** Firefly Catch, Hiker Dice, Resource Memory, Snake Slots, Rocco's Shell Game, Pinecone Plinko, Gone Fishin', Citro Tub, Cairn Stacker, Raccoon Cards, Bountiful Ranger Station, Campfire Sing-Along.

### 7.3 Time: one control for the party, split by time

**Real-time games** where one control plays for everyone on the tile.
- **Each player's part:** the game's length × (their hikers on the tile ÷ all hikers on the tile).
  - **Rounding:** each part rounds to [0.5] s and is at least [5] s.
  - **Other measures:** a game measured in something else splits that instead: Rafting by distance, Trail Blocks by the chunks of work.
- **Within a part,** only that player's hikers are in play, and they switch among themselves as today. Dodge's switch timer runs inside the part. The other player's hikers stay in the roster, dimmed, after the current player's.
- **At the end of a part,** the game freezes (timers, spawns, attacks) and the handoff window shows: `PASS THE DEVICE`, `{PLAYER}’S TURN`, CONTINUE, and nothing else (no "part is done", no seconds or hikers). CONTINUE runs the 3-2-1 count-in (`countIn`) and the game goes on from the same moment.
- **The HUD:** the game's timer bar is cut into the parts, one segment per player in their color, with the player's name inside it. It fills as today. No seconds (mock-ups `coop-pc-dodge.png`, `coop-dodge.png`).
- **Lives, hits and results** stay each hiker's own, as today.
- **Games:** Dodge, Train!, Whaccoon!, Camp Cleanup, Line-Off, Rafting, Trail Blocks, Abandoned Ranger Station, Hailstorm.

### 7.4 Rules for every game

- **Counts by color:** where a game counts things by a hiker's color (Whaccoon!'s raccoons, Camp Cleanup's trash, Berry Patch's berries, Cocoa Counter's patrons, Memory Puzzle's sets), a player's hikers share one color, so they count together.
  - The player's goal is the sum of their hikers' goals, and all of them pass or fail on it.
  - In a `time` game's part, only the current player's colored things appear.
- **A party goal** (Rafting's dock, Line-Off's length) stays the party's.
- **The pop-up's Prepare** is used by whoever's turn it is, for any hiker, as today.
- **Retries** go to the hiker's player.
- **Gallery and testing:** the Gallery and the Minigame testing tab get a **Pass and play** switch (debug and the Gallery's MORE SETTINGS): two pretend players with the first two hikers each. That's for trying the handoffs without a hike.
- **Games not named here** (and new ones): Claude Code puts them in a group by the same rule and lists them in the PR.
  - **Not sure:** Leaf Raker, Cocoa Counter, Abandoned Ranger Station, Hailstorm, Train! and Whaccoon!. Check how each plays several hikers today: one at a time → `turns`; one control for everyone → `time`.
  - Put the final table in the PR for Wyatt.

## 8. The score and the rewards

Mock-up: `coop-score.png`.

**The engine counts per hiker.**
- `state.score` keeps today's tallies, and in pass and play also `byHiker`: `attempts`, `passes`, `capsGained`, `crafted` and `injuries` for each hiker.
- **Caps** count for the hiker whose action or game gained them. Caps from the party as a whole (a night event, a Wonder) go to `shared`.

**The score board** stays the team's: the rows, the letters and the overall grade as today, under `THE PARTY`. Then a column for each player, headed with their name and color and `{n} HIKERS`:

| Row | Each player's column |
| --- | --- |
| Challenges passed | their hikers' passes / attempts (`31 /36`) |
| Caps collected | their hikers' caps, and `+{n} shared` in player 1's column when there are shared ones |
| Items crafted | crafted by their hikers |
| Party level, Days | `team` |
| Injuries sustained | their hikers' injuries, `of {n} hikers` |
| Hikers abandoned | their hikers abandoned |

- The players' numbers add up to the party's.
- **Under the board:** `Each player’s column counts their own hikers.`
- **How the Hike Went** (the graph and turn by turn) colors each hiker's lines and rows by their player.

**Both trail passes** get what a pass gets at the end of a hike today:
- the hike's caps;
- unlocks (summits, flags, cards and covers earned, by each pass's own rules);
- the record, and a Past Hike entry marked `CO-OP WITH {other player}`.

Player 2 gets nothing if their pass wasn't on the device (section 1.5).

## 9. Tests

- **Turn orders:** for each order, play two days with hikers 3 + 1 and 2 + 2, and check who acts in every phase.
  - Serpentine flips across the night and into the next morning.
  - Chosen follows `dayOrder` and skips an out hiker.
  - A player with no hikers who can act is skipped.
- **`validateAction`:**
  - the other player's hiker is refused, with the reason;
  - giving to them is allowed;
  - in Chosen, any hiker but the current one is refused;
  - a debug action is never refused.
- **`endTurn`:** the first player's ends their turn; the last player's ends the phase.
- **Saves:** a pass and play hike round-trips; an old save loads as single player.
- **Time split:**
  - 30 s with 2 + 1 hikers gives 20 / 10;
  - 3 + 1 gives 22.5 / 7.5;
  - a part is never under 5 s;
  - one player's hikers only means no split.
- **The turns order:** the current player's hikers first, each player's together.
- **Counts by color:** a player's goal is the sum of their hikers'.
- **The score:**
  - the players' counts add up to the party's;
  - caps from a party source go to shared.
- **Rewards:** both passes get the record; a missing player 2 pass gets nothing and doesn't crash.
- **Hiker Select:**
  - START HIKE needs a hiker each;
  - the two players can't share a color;
  - a hiker unlocked on either pass can be picked.

## 10. Checking

**Play one pass and play hike in each order,** on the computer at 1600 × 1000 and the phone at 852 × 393. Screenshots beside each mock-up:
- the setup screens;
- Hiker Select with a 3 + 1 split;
- the trail in a turn (beside `coop-pc-trail.png` on the computer);
- the handoff, in Normal and in Chosen (beside `coop-pc-handoff.png`);
- Chosen's order screen;
- a `turns` game's handoff;
- Dodge's split HUD and its handoff;
- a `together` game;
- the score.

**Also:** a single player hike, to show nothing changed.

## 11. Claude's calls (for Wyatt to check)

1. **A round is a phase:** Morning, Afternoon and Night each have a turn per player.
2. **Chosen sets the order of hikers, not players,** so the device can pass up to three times a phase if the order alternates.
3. **The other player's hikers can't be picked in your turn,** but you can drop an item on them to give it.
4. **Party things are done in whoever's turn it is,** together: the Infoboard, stations, the Merchant, crates. Choices for one hiker (level-up picks) go to its player, with a handoff if needed.
5. **The two players can't pick the same color.**
6. **Hikers unlocked on either pass** can be picked in pass and play.
7. **Packing is played together,** as today.
8. **Custom, Endless and the tutorial** aren't in pass and play for now.
9. **The minigame groups** in section 7 are Claude's first sort; Wyatt can move any game. Games that count by color count per player when a player has two hikers of one color.
10. **A `time` game's part** is at least 5 s.
11. **The hiker panel names the picked hiker** in Normal and Serpentine (`MITCHELL`, not `MITCHELL’S TURN`), and the acted count is the current player's hikers.
12. **In a minigame, the handoff takes the minigame's look** (its dark HUD boxes) rather than the trail's parchment window.

## Files in this package for this spec

| File | Goes to |
| --- | --- |
| `72-pass-and-play.md`, `72-game-text.md` | `docs/design/` |
| `mockups/dec19b/*.png` | `docs/mockups/dec19b/` |
| `mockups/dec19b/tools/dec19b-coop-mock.tsx.txt` (the hand-drawn boards) and `dec19b-pc-*.txt` (the scripts that dressed the real game for the `coop-pc-*`, `coop-handoff` and `coop-dodge` boards) | `docs/mockups/dec19b/tools/` |
