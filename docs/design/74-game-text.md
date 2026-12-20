# 74: game text (Dec 20)

Every player-facing word for spec 74. `{braces}` are filled in by the game. Short and plain, per CLAUDE.md's writing style.

## Pass and play

### How do you take turns? (two cards now)

The NORMAL and SERPENTINE cards keep their words (72-game-text.md).

Removed: the CHOSEN card and its line, `Put the hikers in order first.`, `It's {Hiker}'s turn.`, the order screen's words, `{HIKER}'S TURN` on the hiker panel and the turn chip, and the handoff's hiker line.

### Move all: the other player's yes or no

| Where | Text |
| --- | --- |
| Title, 2+ hikers | `{Player}, can {Hiker} and {Hiker} come?` (3+: `{A}, {B} and {C}`) |
| Title, 1 hiker | `{Player}, can {Hiker} come?` |
| Chip | `{PLAYER}'S HIKERS` / `{PLAYER}'S HIKER` |
| Message, 2+ | `{Mover's player} is moving the group to the {tile}. They'd go too, and use their action this {Morning}.` |
| Message, 1 | `{Mover's player} is moving the group to the {tile}. {Hiker} would go too, and use their action this {Morning}.` |
| Line | `No: the group goes without them.` (1 hiker: `No: the group goes without {Hiker}.`) |
| Cancel button | `No, they stay` (1 hiker: `No, {Hiker} stays`) |
| Confirm button | `Yes, bring them` (1 hiker: `Yes, bring {Hiker}`) |
| Small button | `Don't move` |
| Move all list chip | `{PLAYER}` beside the other player's hikers |

`{tile}` is the tile's name as the map labels it (`Opportunity`, `Narrow Path`), and `{Morning}` is the phase's name.

### Hiker Select

| Where | Text |
| --- | --- |
| Card chips | `{PLAYER}` (one chip per player who has the hiker) |
| ADD TO PARTY when only the other player has the hiker and their spots are full | `{PLAYER}'S SPOTS ARE FULL` |
| Toast, dropped on the wrong player's spot | `{Hiker} isn't unlocked on {Player}'s pass.` |
| Toast, a handed-over spot empties | `{Hiker} isn't unlocked on {Player}'s pass.` |
| GROUP BY option | `PLAYER` |
| GROUP BY rows | `BOTH` / `{PLAYER} ONLY` / `{PLAYER} ONLY` / `NEITHER` |

## Menu

| Where | Text |
| --- | --- |
| Singleplayer's line | `STANDARD · TUTORIAL · CUSTOM · DAILY` |
| How Do You Hike? row | `Daily Challenge` / `A new themed hike every day. Today: {Theme}.` |
| Its right label | `PLAY TODAY` / `CONTINUE` / `DONE TODAY ✓` |
| Removed | `Endless` / `No checkpoints. Keep hiking for the highest score.`; `Challenges` / `Set hikes to beat, like achievements.` |

## Gallery

| Where | Text |
| --- | --- |
| Chooser button | `Stamps` / `Achievements in five tiers. Earn them, collect their caps, show them on your pass.` |
| Tab | `STAMPS` (PATCHES removed) |
| Kicker | `GALLERY · {PASS}` |
| Pass strip | `ON YOUR PASS` · `{n} OF 6` |
| Filters | `ALL` / `EARNED` / `IN PROGRESS` / `REWARDS` |
| Count | `{n} OF 26 EARNED` |
| Collect all | `COLLECT ALL · {n}` (phone: `COLLECT {n}`) |
| Tile | `TO {III}` · `{have} / {of}`; at V: `ALL TIERS` |
| Tile tags | `PASS`; `+{n}` |
| Detail kicker | `{BRONZE} · TIER {II}` / `NOT EARNED YET` |
| Detail button | `PUT ON YOUR PASS` / `ON YOUR PASS ✓` (phone: `PUT ON PASS` / `ON PASS ✓`) |
| Detail, 6 already shown | `Your pass shows 6. Tap one to take off.` |
| Tier row states | `EARNED ✓` / `+{n}` (collect) / `DONE · EARN {III} FIRST` / `DONE` |
| Note | `Tiers come in order. Everything counts toward every tier, but a tier waits for the one below it.` |
| Tier names | `BASIC` / `BRONZE` / `SILVER` / `GOLD` / `PRISMATIC` |

## The pass

| Where | Text |
| --- | --- |
| Label | `STAMPS` (was PATCHES) |
| None | `NONE YET` |

## The hike's end

| Where | Text |
| --- | --- |
| Kicker | `SUMMIT REACHED · STAMPS` / `HIKE OVER · STAMPS` |
| Title | `New stamps!` (one: `New stamp!`) |
| Pass and play title | `{PLAYER}'S STAMPS` (kicker), `New stamps!` |
| Under each stamp | `{BRONZE} · TIER {II}` · `{Name}` · `{n} waiting in the Gallery` |
| More | `AND {n} MORE` |
| Progress | `ALSO GOT CLOSER` · `TO {IV} · {have} / {of}` |
| Buttons | `See stamps` / `Continue ▸` |

## The stamps

The detail's line under the name, then each tier's need.

| Stamp | Line | I | II | III | IV | V |
| --- | --- | --- | --- | --- | --- | --- |
| Quick Feet | `Reach the summit in few days a biome.` | `9 days a biome or fewer` | `8 or fewer, Medium or harder` | `7 or fewer, Medium or harder` | `7 or fewer, Hard or harder` | `6 or fewer, Hard or harder` |
| Not a Scratch | `Reach the summit with no injuries.` | `Once, on any level` | `Once, on Medium or harder` | `3 times, on Medium or harder` | `Once on Hard or harder, and 5 on Medium or harder` | `5 times, on Hard or harder` |
| Happy Campers | `Keep every hiker's Morale up for a whole hike.` | `Never 0, Medium or harder` | `Never 2 or lower, Medium or harder` | `Never 3 or lower, Medium or harder` | `Never 5 or lower, Hard or harder` | `Never 7 or lower, Hard or harder` |
| Challenger | `Beat challenges, across every hike.` | `10 challenges` | `25 challenges` | `50 challenges` | `75 challenges` | `100 challenges` |
| Overcome | `Beat hard challenges.` | `10 of Tier II or higher` | `10 of Tier III or higher` | `10 of Tier IV or higher` | `10 of Tier V` | `25 of Tier V` |
| Minigame Master | `Beat different minigames.` | `10 minigames` | `25 minigames` | `40 minigames` | `55 minigames` | `Every minigame` |
| Opportunist | `Play opportunities.` | `5 opportunities` | `10 opportunities` | `15 opportunities` | `25 opportunities` | `35 opportunities` |
| Untouchable | `Win Dodge without losing a life.` | `1 win` | `3 wins` | `5 wins` | `10 wins` | `25 wins` |
| Crafter | `Craft items, across every hike.` | `5 items` | `10 items` | `25 items` | `50 items` | `100 items` |
| Camp Cook | `Craft food.` | `3 foods` | `5 foods` | `10 foods` | `25 foods` | `50 foods` |
| Toolmaker | `Craft tools.` | `3 tools` | `5 tools` | `10 tools` | `25 tools` | `50 tools` |
| Tailor | `Craft clothes.` | `3 clothes` | `5 clothes` | `10 clothes` | `25 clothes` | `50 clothes` |
| Builder | `Craft shelters.` | `3 shelters` | `5 shelters` | `10 shelters` | `25 shelters` | `50 shelters` |
| Master Crafter | `Craft high-tier items.` | `A Tier III item` | `5 Tier III items` | `5 Tier IV items` | `10 Tier IV items` | `A Tier V item` |
| Recipe Book | `Craft different items.` | `5 different items` | `10 different items` | `20 different items` | `30 different items` | `50 different items` |
| Cap Collector | `Gain caps, across every hike.` | `25 caps` | `50 caps` | `75 caps` | `125 caps` | `250 caps` |
| Golden Touch | `Earn golden caps on this pass.` | `10 golden caps` | `50 golden caps` | `150 golden caps` | `300 golden caps` | `600 golden caps` |
| Biome Passport | `Reach different biomes.` | `3 biomes` | `5 biomes` | `8 biomes` | `11 biomes` | `Every biome` |
| Many Friends | `Reach the summit with different hikers.` | `4 hikers` | `10 hikers` | `20 hikers` | `30 hikers` | `Every hiker` |
| Trail Master | `Take hikers to the top of a Skill Trail.` | `1 hiker` | `5 hikers` | `10 hikers` | `20 hikers` | `Every hiker with paths` |
| Old Favorite | `Reach the summit with the same hiker.` | `3 summits` | `5 summits` | `10 summits` | `15 summits` | `20 summits` |
| Party Animal | `Raise the party's level in one hike.` | `Level 5` | `Level 10` | `Level 12` | `Level 15` | `Level 20` |
| Dog Pack | `Reach the summit with only dogs.` | `On Easy or harder` | `On Medium or harder` | `On Hard or harder` | `On Hard or harder, full length` | `On Black Diamond` |
| Mixed Bag | `Reach the summit with a human, a dog, a cat and a plush.` | `On Easy or harder` | `On Medium or harder` | `On Hard or harder` | `On Hard or harder, full length` | `On Black Diamond` |
| Into the Fire | `Go far on Black Diamond.` | `Reach The Embers` | `Reach The Blaze` | `Reach the summit` | `The summit, nobody abandoned` | `The summit, no injuries` |
| No End in Sight | `Climb past the summit on Black Diamond's Endless.` | `5 rows` | `10 rows` | `25 rows` | `35 rows` | `50 rows` |

## The Daily Challenge

### The window

| Where | Text |
| --- | --- |
| Kicker | `DAILY CHALLENGE · {SUN} · {DEC 20}` |
| Level chip | `EASY` / `MEDIUM` / `HARD` / `VERY HARD` |
| Sections | `THE BIOMES` / `THE HIKERS` / `THE RULES` / `TODAY'S GAMES` |
| Biome card | `BIOME 1` / `BIOME 2` |
| Trial tag | `TRIAL` |
| New Faces hikers | `?` · `NEW EACH TRY` |
| Games | `AND MORE` / `ANY GAME` |
| No rules | `No extra rules today.` |
| Reward box | `FIRST SUMMIT TODAY` · `+{30} {golden} +{2} {prism}` · `On top of the hike's usual caps. Once a day.` |
| Reward paid | `PAID TODAY ✓` · `Come back tomorrow for a new one.` |
| Bests | `BEST TODAY ON THIS DEVICE` · `{grade}, DAY {13}` / `NOT YET` / `TRIED` |
| Countdown | `NEW IN {6} H {12} M` (under an hour: `NEW IN {12} M`) |
| Footer | `◂ Back` · `YOUR TRY IS SAVED IN THE DAILY SLOT · TRIES TODAY: {1}` · `Start ▸` / `Continue ▸` / `Start over` |
| Start over? | Title `Start over?` · `Today's try so far will be lost.` · `Keep it` / `Start over` |
| An older try | `FROM {SAT} · {DEC 19} · NO REWARD` |
| Continue on the menu | `CONTINUE: DAILY · {THEME}` |

### The summit window

| Where | Text |
| --- | --- |
| Row | `DAILY BONUS · +{30} {golden} +{2} {prism}` |
| Paid already | `DAILY BONUS · ALREADY PAID TODAY` |
| An older day | `DAILY BONUS · NOT TODAY'S` |

### The themes' lines

| Theme | Line |
| --- | --- |
| LOL (Lots of Leaders) | `Four Leaders, and every game keeps you moving. Hurry: Speed Hike is on.` |
| ScAvengers Assemble | `Four Scavengers, finding games, and burned woods with less to find.` |
| Dodge Day | `Every challenge is a Dodge, any creature. The Challengers take it on.` |
| Who Let the Dogs Out | `Four dogs, animal games, and heavy packs.` |
| Plush Party | `Just Pepper and Goldie, and puzzles. An extra heart helps.` |
| CATastrophe | `Every cat, plus one. No night events, but the days are draining.` |
| Wild Card | `Random hikers every try, any game, any tier anywhere.` |
| Brain Games | `The Academics and the puzzle games, with the map shown.` |
| Master Chef | `Four Chefs and the food games. Watch the Quality.` |
| Commando | `Four Hardy hikers, and no shelters to sleep in.` |
| Green Horns | `Four easy hikers who never level up, with better crafting luck.` |
| Sneak Peek | `Try four hikers you haven't unlocked yet.` |
| Garbage Day | `Ellie and three Crafters, and everything is Garbage.` |
| Paper Thin | `Four Crafters, and gear that breaks fast.` |
| Last Hike | `Four Support hikers. One injury and you're out.` |
| Speed Run | `Four Trekkers and the moving games, against the clock.` |
| Mixed Bag | `A human, a dog, a cat and a plush, with better crafting luck.` |
| Top Tier | `The hardest hikers, starting at Tier III.` |
| Money Talks | `Four Moneymakers and opportunities everywhere. Each biome has a toll.` |
| Family Reunion | `Four from one family: {the Elmers}.` |
| Storm Chasers | `Four Naturalists, and bad weather every day.` |

`{the Elmers}`: `the Elmers`, `the Brookses`, `the Shermans`, `the Leichtys`.

### The daily's own rules (the rules box)

| Rule | Line |
| --- | --- |
| No Shelters | `Shelters can't be crafted.` |
| Stuck at Level 1 | `The party never levels up.` |
| One Game: {Dodge} | `Every challenge is a {Dodge}.` |
| New Faces | `New hikers every try.` |
| Small Party | `Only {2} hikers.` |
| Steep Start | `Challenges start at Tier III.` |
| Cap Toll | `Hold {20} caps to leave biome 1, and {40} to leave biome 2.` |
| Stormy | `Bad weather every day.` |

Twists and helpers use their Custom lines (56-game-text.md).

### In the hike

| Where | Text |
| --- | --- |
| Crafting a shelter (No Shelters) | `Not today: No Shelters.` |
| The level reel (Stuck at Level 1) | none: it doesn't play |
| Checkpoint, short of the toll | `The toll is {40} caps. You have {31}.` |
| Checkpoint button, short | `NEED {9} MORE CAPS` |

## Settings → Testing (crash breadcrumbs)

| Where | Text |
| --- | --- |
| Line | `The last session ended suddenly: {TRAIL} · zoom {2.4} · {panning} · {12:41}` |
| Button | `COPY` |
| None | `No sudden endings recorded.` |
