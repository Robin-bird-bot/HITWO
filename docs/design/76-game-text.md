# 76: game text (Dec 21)

Every player-facing word for spec 76. `{braces}` are filled in by the game. Short and plain, per CLAUDE.md's writing style.

## Daily Challenge: paths

| Where | Text |
| --- | --- |
| Badge's label (for screen readers) | `{Name}'s path` |
| Pop-up kicker, Set | `{NAME} · SET BY TODAY'S THEME` |
| Pop-up kicker, Pick | `{NAME} · PICK A PATH` |
| Pop-up kicker, Random | `{NAME} · PICKED AT RANDOM WHEN YOU START` |
| Pop-up title, Set and Pick | the tree's name (`Hardy Path`) |
| Pop-up title, Random | `One of these paths` |
| Choice rows | the class name (`Hardy`, `Support`), ✓ on the picked one |
| Button, Set and Pick | `VIEW WHOLE TREE` |
| Button, Random | `VIEW THE TREES` |
| Phone pop-up's close | ✕ (label `Close`) |

## Hats

| Where | Text |
| --- | --- |
| Trading Post, Cosmetics' line | `FLAGS, TABLES AND MORE` (was `HATS, FLAGS, TABLES AND MORE`) |
| Removed | the HATS chip and every word in `hatWords.ts` |

## The Geocache

| Where | Text |
| --- | --- |
| Encounter button | `OPEN THE GEOCACHE` |
| Title | `GEOCACHE FOUND!` |
| Line, capsules for hikers | `{n} capsules for {m} hikers here. Each one opens one. Fewer hikers, better finds.` |
| Line, one capsule | `1 capsule for {m} hikers here. The first in line opens it. Fewer hikers, better finds.` |
| Line, one hiker | `{n} capsules, and you're alone here: you open one. Fewer hikers, better finds.` |
| Line, one of each | `1 capsule, and you're alone here. Fewer hikers, better finds.` |
| Chip, picking | `{NAME}: PICK A CAPSULE` |
| Chip, giving | `{ITEM}: WHO GETS IT?` |
| Capsule sticker | the type (`TOOL`, `CLOTHES`, `FOOD`, `TRINKET`) and the tier numeral |
| Give panel's title | `GIVE IT TO A HIKER ON THIS TILE` |
| A hiker's button | `{NAME}` (first name in capitals) / `Bag {n}/{m}` |
| A full bag | `Bag full` |
| Every bag full | `No room in any bag here.` and the button `LEAVE IT` |
| Openers' row | `PICKING` / `NEXT` / `DONE` / `NONE LEFT` |
| Line, all open | `Every capsule is open.` |
| Button | `CONTINUE` |
| Trail log | `{Name} opened a capsule: {Item}.` / `{Item} went to {Name}.` / `No room for {Item}. It stayed in the geocache.` |
| Map tooltip on an opened Geocache | `Geocache (opened)` |

## The Art gallery

### Sections

| Where | Text |
| --- | --- |
| Section buttons | `POSTERS` `HIKERS` `ITEMS` `RANGERS` `TRAITS` `BIOMES` |
| Counts | `SEEN {n} / {N}` (Posters, as now) / `HIKERS {n} / {N}` / `ITEMS {n} / {N}` / `RANGERS MET {n} / {N}` / `TRAITS {n} / {N}` / `BIOMES REACHED {n} / {N}` |
| Unseen name | `???` |

### Hints on an unseen tile (its title, and when it shakes)

| Section | Text |
| --- | --- |
| Hikers | `Unlock this hiker to see them.` |
| Items | `Have this item in a bag on a hike to see it.` |
| Rangers | `Meet this ranger on a hike to see them.` |
| Traits | `Unlock a hiker with this trait to see it.` |
| Biomes | `Reach this biome on a hike to see it.` |

### HIKERS

| Where | Text |
| --- | --- |
| Big view, kicker | their households, `BROOKS · …` in capitals |
| Big view, title | `“{TITLE}”` under the name, when they have one |
| Big view | `PATHS` |
| Path row | `{Tree name}` and its traits, `Lead the Way, Just Around the Next Corner` |
| Big view, foot | `ON THIS PASS: {n} HIKES · {n} SUMMITS` (1: `1 HIKE`, `1 SUMMIT`) |

### ITEMS

| Where | Text |
| --- | --- |
| Group headings | `Tool` `Clothes` `Food` `Shelter` `Trinket` and the count |
| Big view | `TIER {II} {TOOL}` |
| Big view, recipe | as the Recipe Book's row |

### RANGERS

| Where | Text |
| --- | --- |
| Tile, met | `{Ranger}` / `{STATION NAME}` |
| Tile, not met | `???` / `NOT MET YET` |
| The Trader's tile | `Traveling Trader` / `THE TRAVELING TRADER` |
| Big view | the station's name, `{SPECIALTY}`, `POP-UP: {Pop-up name}`, and the greeting in quotes |

### TRAITS

| Where | Text |
| --- | --- |
| Group heading | `{Class}` and `{n} / {N}` |
| Tile, seen | `{Trait}` / `LEVEL 1` |
| Tile, unseen | `???` / `LOCKED` |
| Big view pill | `{CLASS} TRAIT` |
| Big view, kind | `ALWAYS ON` / `USABLE · {1 PER DAY}` / `ON / OFF` |
| Big view | `WHO HAS IT` |
| Owner | `{Name}` / `{PATH NAME}`; locked: `???` / `LOCKED` |
| Big view | `EVERY LEVEL` |
| Level row | `TIER {I}` / `LEVEL {1}`, then the words; an upgrade's first row starts `{Upgrade name}.` |

### BIOMES

| Where | Text |
| --- | --- |
| Tile | `{Biome}` / `BIOME {1}` |
| Tile, unseen | `???` / `NOT REACHED` |
| Big view | the name, its line (`Easy walking out there. Good place to stock up before the hills.`), `REACHED ON {n} HIKES` (1: `1 HIKE`) |

## Dodge

| Where | Text |
| --- | --- |
| Attack menu | `Ritual circle` is now `Rune circle` |
| Attack menu | no more ` · Claude’s idea` after names |
| Removed setting | `Include Claude’s ideas` |
| Woods Monster's rule line, fire | `Fire reaches the far wall. Find a column with no "!" at either end.` |
| Woods Monster's rule line, rune circles | `Rune circles: purple slows you, red hurts, yellow throws stars but speeds you up, blue means get inside.` (Yellow and blue only from Tier III; at Tier I: `Rune circles slow you inside.`; at Tier II: `Rune circles: purple slows you, red hurts.`) |

## Fly Block

| Where | Text |
| --- | --- |
| Hint line, computer | `A/D OR TAP A SIDE: MOVE ONE PANEL. SPACE: SWAT. BLOCK THE FLIES; LET THE BEES BY.` (no bees: drop `; LET THE BEES BY`) |
| Hint line, phone | `HOLD ◀︎ OR ▶︎ TO MOVE ROUND THE RING. TAP TO SWAT.` |
| Phone strip button | `SWAT` |
| How to play, new line | `Swat: your swatter shoots out along its row and knocks out the flies there. Then it needs 2 seconds.` |
| How to play, with bees | `Don't swat a bee.` |
| Controls, computer | `Space, W or ↑, or click the swatter: swat` |
| Controls, phone | `Tap the game, or SWAT: swat` |

## Settings: codes

| When | Line |
| --- | --- |
| SYLLABUS, first time on a pass | `Code accepted. +20 golden caps.` |
| SYLLABUS again | `That code was already used on this pass.` |
| DEV, and a wrong code | as now |
