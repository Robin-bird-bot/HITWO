# 54. Game text: difficulty, the Storm, Black Diamond, the hike graph and the food audit

This is every new or changed line in spec 54. It's also in the Game Text doc's **New: Dec 7, part 2** tab. `{braces}` are filled in by the game.

## How Do You Hike?

- **Standard's line** (was "Three biomes to the summit, with checkpoints."): "Two or three biomes to the summit, as hard as you pick."

## How Hard?

- **Kicker:** `STANDARD · SLOT {n}`
- **Title:** How Hard?
- **The four buttons** (the mark as a cream cutout, then the name): ● Easy · ■ Medium · ▲ Hard · ◆ Black Diamond
- **The foot:** ◀ Back · `START ▶`

**Each level's line:**

| Level | Line |
|---|---|
| Easy | Grandpa might even let Grandma do this one on her own. |
| Medium | The standard family hike. |
| Hard | For the more dedicated families. |
| Black Diamond | For only the most dedicated. How far can you get? |

**The length row:**
- `LENGTH`
- Easy and Medium: `NORMAL · 2 BIOMES` | `FULL · 3 BIOMES`
- Hard and Black Diamond: `3 BIOMES`
- At the right: `{n} TILES A BIOME`

**The three cards** (label, the big words, the line under them):

| Card | Easy | Medium | Hard | Black Diamond |
|---|---|---|---|---|
| `INJURIES ALLOWED` | 3 · The 4th passes them out | 2 · The 3rd passes them out | 1 · The 2nd passes them out | None · The 1st passes them out |
| `CHALLENGES` | 4 in 10 tiles | 5 in 10 tiles | 7 in 10 tiles | Every tile |
| `STARTING TIER` | Tier I · and gentle after that | Tier I · rising each biome | Tier II · a tier above Medium | Tier V · and Tier V all the way |

**The injuries card's hover:** "How many injuries a hiker can take. The next one makes them pass out."

**Added challenges** (Hard and Black Diamond only), headed `ADDED CHALLENGES`:

- **Hard:**
  - A storm in Biome 3, up a row each morning
  - More night events
  - The Woods Monster shows up more
  - Rare finds are a little rarer
- **Black Diamond:**
  - A storm in every biome (2 rows a day in Biome 3)
  - At most 3 items to start
  - −1 Luck for every hiker
  - A night event every night without a watch
  - No Merchant you can count on
  - Shop prices are higher
  - Rare finds are much rarer
  - Hikers lose 1 Appetite every phase

**The trail map:**
- **Area names:** `MEADOW · BIOME 1` · `FOREST · BIOME 2` · `ALPINE · BIOME 3`
- **At the lodge:** `TRAILHEAD`
- **At the peak:** `THE SUMMIT`
- **The trail tags:** `● EASY` · `■ MEDIUM` · `▲ HARD` (painted); `Easy` · `Medium` · `Hard` beside a square sign (the bold looks)
- **At the start:** `YOU START HERE`

**The setting** (main menu Settings, with the other looks): **Trail map look**: `Painted` · `Bold` · `Bold color`

**Black Diamond's tracker:**
- **The number's label:** `YOUR FURTHEST` · `ROWS CLIMBED`
- **The stats:** `BEST CHALLENGES BEATEN` · `BEST ITEMS CRAFTED` · `LONGEST HIKE` (`{n} DAYS`) · `TRIES`
- **No tries yet:** `—`, with "No tries yet. How far can you get?"
- **Locked:** "Opens after a summit on Hard."

**When Black Diamond opens** (a toast on the end screen, after a summit on Hard): `BLACK DIAMOND IS OPEN`, with "Pick it on How Hard? next hike."

## Pick a Trail Slot

- **The level tag on a slot:** `EASY` · `EASY · FULL` · `MEDIUM` · `MEDIUM · FULL` · `HARD` · `◆ BLACK DIAMOND`

## The packing machine

- **Easy:** `{base} + {perHiker} PER HIKER + 1 ON EASY = {n} ITEMS`
- **Black Diamond:** `{base} + {perHiker} PER HIKER, AT MOST 3 ON BLACK DIAMOND = {n} ITEMS`

## Injuries

These already read the limit; only the number changes per level.

- **Hiker info:** "{n} injuries (passes out at {limit})"
- **Submit to injury:** "{name} takes an injury ({n} of {limit})."

## The score (Easy, Medium and Hard)

- **Under the rows, at full length:** `FULL LENGTH +5`
- **The overall's line:** `ON {LEVEL}`, or `ON {LEVEL} · FULL LENGTH`
- **Past Hikes' line:** `MEDIUM · FULL · {n} DAYS · {biomes}`

## The Storm

- **The first-time notice** (once a hike, before the first morning of the first biome with the storm):
  - **Title:** The storm is coming
  - **Body:** "A storm is rolling in behind the trailhead. Each morning it moves up one row. Hikers caught in it get **Lost**: they lose Energy every phase they're in it, and more each time."
  - **Black Diamond's Biome 3 adds:** "Here it moves **two rows** a morning."
  - **Button:** `KEEP MOVING`
- **The day bar's chip:** `STORM`
  - **Hover:** "The storm moves up 1 row each morning. Hikers in it get Lost."
  - **Hover, Black Diamond's Biome 3:** "The storm moves up 2 rows each morning. Hikers in it get Lost."
- **Tomorrow's line:** `TOMORROW`
- **The tile tip on a covered tile:** "In the storm: Lost goes up and costs Energy each phase."
- **The log:**
  - "The storm moves up a row." / "The storm moves up two rows."
  - "{name} is caught in the storm: Lost {n}, −{n} Energy."
- **The Lost condition:**
  - **Name:** Lost
  - **Card text:** "Caught in the storm. Each phase in it: Lost goes up by 1, and the hiker loses 1 Energy for each Lost. Lost never goes away."
  - **The chip:** `LOST {n}`
  - **Hiker info, out of the storm:** "Lost {n} (shows again if the storm catches them)"
- **Custom mode, later** (the rule's name and line): **Storm**: "A storm follows the party up the trail, one row a morning."

## Black Diamond's board

- **Beside the big number:** `ROWS CLIMBED`
- **On the trail line:** `BEST {n}`
- **The rows:** `CHALLENGES BEATEN` · `ITEMS CRAFTED`
- **Where the overall was:** `◆ ON BLACK DIAMOND`
- **New best:** `NEW BEST`
- **A Black Diamond summit's stamp:** `BLACK DIAMOND SUMMIT`

## Past Hikes

- **A Black Diamond hike's badge:** `◆ {climbed}` over `ROWS`
- **The badge's hover:** "Rows climbed: {climbed}"
- **The graph button:** `📈 HOW THE HIKE WENT`

## How the Hike Went

- **Kicker:** `PAST HIKES · {date}`
- **Title:** How the Hike Went
- **The tabs:** `ENERGY` · `APPETITE` · `MORALE` · `INJURIES` · `RESOURCES HELD` · `CAPS` · `CHALLENGES PASSED` · `ITEMS CRAFTED`
- **The hint:** "Open up to 4 to compare them. Click a hiker to hide or show them."
- **The axis:** `DAY {n}`, with `M` · `A` · `N` under each day; a biome's start: `BIOME {n}`
- **The tooltip's title:** `DAY {n} · MORNING` / `AFTERNOON` / `NIGHT`
- **The tooltip's values:** `EN {n}` · `AP {n}` · `MO {n}` · `INJ {n}` · `RES {n}` · `CAPS {n}` · `PASSED {n}` · `CRAFTED {n}`
- **CAPS' one line:** `PARTY`
- **The style key** (after the hikers): each open tab's name beside its line style
- **More notes than fit:** "…and {n} more."
- **The table button:** `▦ Show as a table` / `📈 Show as a graph`
- **The notes** (examples of `noteOf`; one per event kind):
  - "Scavenged {resources}."
  - "Passed {challenge} (Tier {tier}){: rewards}."
  - "Failed {challenge}: {losses}."
  - "Crafted {item} (Quality {q})."
  - "Ate {food}." / "Drank {drink}."
  - "Moved to a new tile." / "Checked in at {station}."
  - "Took an injury." / "Passed out." / "Woke up." / "Left the hike."
  - "Caught in the storm: Lost {n}."
  - "Hit in the night by {creature}: {losses}."
  - "Gave {item} to {name}."

## Black Diamond's Appetite

- **The log, each phase:** "Black Diamond: −1 Appetite."

## The debug panel

- `Open every level`

## Food cards

As each card reads at Quality 3. The `[…]` parts drop where Quality 1 loses them, as now.

- **Kirkland Energy Drink:**
  - Q3: "+3 Energy, and 2 stacks of Energized for 1 day."
  - Q2: "+3 Energy, and 2 stacks of Energized for 1 day. Then Buzzed for 1 day."
  - Q1: "+2 Energy. Then Buzzed for 1 day."
- **Pumpkin Pie:** "+2 Appetite[, and Motivated for 1 day]." (each slice)
- **Old Spaghetti Factory:** "+3 Appetite.[ Each hiker's first bite: Happy for 1 day.]"
- **Smoked Salmon:** "+3 Appetite[ and 1 random positive condition]." (as now)
- **Meatball Soup:**
  - "+3 Appetite.[ First bite: every other food card carried by hikers on this tile gives +1 Appetite for good.]"
  - Q1: "+2 Appetite. First bite: every other food card this hiker carries gives +1 Appetite for good."
- **Butterfinger:**
  - "+2 Appetite.[ First bite: Lucky for 1 phase.]"
  - Q1–2 add: " Also Butterfingers for 1 phase."
- **Cheese Soufflé:** "+8 Appetite[, Full for 1 day]."
- **Thermos, Khachapuri, Popcorn, Caprisun:** the text is unchanged (only the bites change).
