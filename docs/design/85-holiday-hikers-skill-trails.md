# 85: The holiday hikers' Skill Trails, and Presents remade (Dec 22, part 4)

Wyatt (Dec 22, evening) sent the Skill Trails for the four holiday hikers: Grammy Clause, Lelf, Redolph and the Grinch. His text is section 11, as he wrote it. He also sent art for the Yellow and Black Presents and six Advent Chocolates.

**His answers (Dec 22):**
- **Classes:**
  - Grammy: Red Present and Yellow Present are Crafter paths, and Purple Present is a Jack path.
  - Lelf: Support (Present Peeker), Scavenger (Little Labourer) and Chef (Advent Calendar).
  - Redolph: Leader (Sleigh Puller), Scout (Red Nose) and Packer (Express Delivery).
  - The Grinch: all three are Hardy paths (Feaster, Slop Lover, Grouch).
- **Old traits:** the trees replace every old holiday trait and the old Present (wish lists and all). An old Present in a save becomes a Red Present.
- **Morale types:** Grammy, Lelf and Redolph take their base hiker's: Ambivert (Gdog), Ambivert (Leah) and Foody (Cody). The Grinch has his new Stinky.
- **Later the same evening:** Black Presents open for 1 Energy; Advent Calendar's Level 3 gives Quality 2 +1 and Quality 1 another +1; the Grinch can give resources, just not items.
- **Lelf's Little Labourer II** is a toggle. ON: more Choice cards. OFF: no more Choice cards, but the resource she picks from one comes doubled (and later sometimes tripled). Either way, it works only while she's carrying a Present.

| # | What | Section |
| --- | --- | --- |
| 1 | The four hikers: classes, paths, morale, starting packs | 1 |
| 2 | Presents remade: colors, tier, Quality, opening | 2 |
| 3 | Grammy Clause | 3 |
| 4 | Lelf, with Green Presents and Advent Chocolates | 4 |
| 5 | Redolph | 5 |
| 6 | The Grinch, with Stinky and Black Presents | 6 |
| 7 | The numbers | 7 |
| 8 | The save | 8 |
| 9 | Tests | 9 |
| 10 | Files and checks | 10 |
| 11 | Wyatt's text | 11 |

**One branch:** `dec22d-holiday-trails`, after `dec22c-woods-monster` (spec 84).

**Conventions:**
- Rules marked **(Claude's call)** go in the PR's list.
- Numbers in brackets are `TODO(wyatt)`.
- The words on each step are Claude Code's to write from the rules here, in the house style of `treesDec21.ts`. An upgrade is written out at the learned levels of what it builds on (58, section 11).

---

## 1. The four hikers

| Hiker (id) | Base | Paths (class) | Morale type | Starting pack |
| --- | --- | --- | --- | --- |
| Grammy Clause (`grammyClause`) | Gdog | Red Present (Crafter), Yellow Present (Crafter), Purple Present (Jack) | Ambivert | 2 Red Presents, Tier I, Quality 3 |
| Lelf (`lelf`) | Leah | Present Peeker (Support), Little Labourer (Scavenger), Advent Calendar (Chef) | Ambivert | none |
| Redolph (`redolf`) | Cody | Sleigh Puller (Leader), Red Nose (Scout), Express Delivery (Packer) | Foody | none |
| The Grinch (`grinch`) | Ellie | Feaster (Hardy), Slop Lover (Hardy), Grouch (Hardy) | Stinky (section 6.2) | 1 Red Present, Tier I, Quality 1 |

The starting packs are **(Claude's call)**: Lelf's old blueprint goes, and the Grinch's Present is Quality 1, so Slop Lover has something to work on.

**The roster** (`roster.ts`):
- **Slots:** none, with their old traits gone (section 1.1).
- **Playable:** they join `DESIGNED_HIKERS`, so they're no longer WIP.
- **Classes,** each once, in path order:

  | Hiker | Classes |
  | --- | --- |
  | Grammy Clause | Crafter, Jack |
  | Lelf | Support, Scavenger, Chef |
  | Redolph | Leader, Scout, Packer |
  | The Grinch | Hardy |

- **Name:** the id stays `redolf`. The name on his card is **Redolph**, as Wyatt writes it now **(Claude's call; TODO(wyatt) if Redolf was right)**.

**Two paths of one class:** a path is named for its class (`Crafter Trail`). Where a hiker has two or three of one class, each one is named for its first step instead:
- Grammy: `Red Present Trail` and `Yellow Present Trail`;
- the Grinch: `Feaster Trail`, `Slop Lover Trail` and `Grouch Trail`.

Their class badge still shows (`tree()` takes an optional name) **(Claude's call)**.

**Their trees** go in `src/content/trails/treesDec22.ts` (words) and `effectsDec22.ts` (effects), with their numbers in `BALANCE.trails.grammyClause`, `.lelf`, `.redolf` and `.grinch`.

### 1.1 What goes

Every old holiday trait goes, with its hooks, numbers, tests and the words in `holiday.ts`:

| Hiker | Old traits |
| --- | --- |
| Grammy Clause | Gift Wrapper (and its wish lists, `wishLists.ts`, `rollWishLists`), Down the Chimney, Checking It Twice, Season of Giving |
| Lelf | Toy Maker, Spare Parts, Holiday Spirit |
| The Grinch | Choosy, Wreck the Halls, Bah Humbug (Two Sizes Too Small becomes section 6.1, items only) |
| Redolph | Rednose, Treat Sniffer, Present Muncher |

These go with them:
- the hooks only those traits used (`wrapsPresents`, `presentWeights`, `presentChoices`);
- `state.lastPresentDay` and `Hiker.wishLists`;
- `BALANCE.presents.smallWishList` and `bigWishList`.

**`docs/design/07-characters.md`**, "Holiday hikers": the four trait tables are replaced by one line each: `Skill Trails: spec 85.` The class lines take the classes above.

---

## 2. Presents, remade

A Present is still one item (`present`) that only these hikers make, kept out of every random pool, shop and reward (as now). Each one now has:

| What | Values |
| --- | --- |
| **color** | Red, Yellow, Purple, Green or Black |
| **tier** | I, II or III (set when it's made) |
| **Quality** | 1 to 5 (set when it's made; a Yellow is always 5) |
| **type** | a Green Present's (Food, Clothes, Tool or Shelter) |
| **maker** | who made it, and the levels of the maker's steps that change what's inside |

The maker's levels go on the Present when it's made, so they work whoever opens it (Wyatt: "this upgrade applies to anyone who opens them"). Section 2.3 lists them.

**On its card:**
- its wrapping;
- its tier numeral and Quality pips, like any item;
- one line on what's inside (`A Tier II grid of one type: Food, Clothes, Tools or Shelter.`).

**The art** (`public/assets/items/presents/`):

| Color | Wrapping |
| --- | --- |
| Red | `present-1-candy-cane.png` |
| Green | `present-2-holly.png` |
| Purple | `present-3-lilac.png` |
| Yellow | `present-yellow.png` (new, Wyatt's) |
| Black | `present-black.png` (new, Wyatt's) |

Midnight and Berry stay in the folder, unused. `presentArt` reads the color.

### 2.1 Making Presents

Making a Present is a craft:
- the maker's action;
- the craft Energy for its tier;
- free at a station's Workbench, as crafting is;
- crafting XP for its tier;
- it counts for the crafting stamps and for `hiker.crafted`, under `present`.

Its Quality is rolled as a craft's: Luck-shifted, plus the step's bonus, then lowered to the step's limit for that tier.

- **The window:** the recipes a hiker knows sit in their crafting window under a **PRESENTS** tab, one row per color and tier they know, each with its recipe spaces (paid like a craft's: the maker's own resources first, then the others' on the tile).
- **Choosing a resource:** "5 of one type" and "3 of the same" take a pick, as the old plain recipes did.
- **Other crafting:** Grammy can craft other items too, as any hiker **(Claude's call: Gift Wrapper's "only Presents" went with it)**.

### 2.2 Opening Presents

- **What it costs:** the opener's action and Energy: [2] for Red, Yellow, Purple and Green **(Claude's call for Green: Wyatt gave 2 for the first three)**, and **1** for Black (Wyatt, Dec 22). Lelf's Present Peeker makes it less.
- **Who can open them:** anyone, the maker too, except the Grinch with a Black Present.
- **What's inside**, by color:

| Color | What's inside |
| --- | --- |
| **Red** | A 3 × 3 deal like crafting's, face down: 9 items of **one** type (Food, Clothes, Tool or Shelter, picked at random when it's opened), all at the Present's tier and Quality. The opener flips 3 and keeps 1. |
| **Yellow** | 1 random Tier-of-the-Present item of any type, at Quality 5, given at once. |
| **Purple** | A 3 × 3 deal: each card a random type (Food, Clothes, Tool, Shelter or Trinket), at the Present's tier. The first card flipped is at the Present's Quality, and each after it 1 less (never below 1). Flip 3, keep 1. |
| **Green** | A 3 × 3 deal of its own type, at its tier and Quality. Flip 3, keep 1. |
| **Black** | 1 random item of any type at its tier and Quality, given at once. |

**The deal** is crafting's own window, titled `OPEN THE PRESENT`:
- The same flips, kept card and CONTINUE.
- Art Gallery and the other crafting perks don't touch it, only the Present's own rules and the opener's steps (Lelf).
- The items it makes aren't "crafted" (no crafting stamps, no maker on them).

**Where the item goes:** to the opener's bag. With the bag full, it waits on the tile, as any item given to a full bag does today.

### 2.3 The maker's levels a Present keeps

| From | Kept on the Present |
| --- | --- |
| Red Present IV | the deal's bottom row (Level 1), then also its top row (Level 2), is a different type from the rest |
| Yellow Present (Levels 2–4), II and III | the chance of a tier higher, the extra items, and at which Morale |
| Yellow Present IV | the 3 × 3 deal of one type, then one type per row |
| Purple Present (Levels 3 and 5) | which flips don't lose Quality |
| Purple Present IV | the opener's random good condition |
| Wittle Workshop | (in its Quality) |

### 2.4 Old saves

A Present without a color is a **Red** one at Quality 3. Its tier comes from its old grade:
- plain: Tier I;
- Tier 2+: Tier II;
- Tier 3: Tier III.

The rest of its old shape is dropped: `grade` and `wishLists`. A waiting pick (`presentPick`) is dropped, its Present given back.

---

## 3. Grammy Clause

### 3.1 Red Present Trail (Crafter)

| Tier | Step | Kind | Levels |
| --- | --- | --- | --- |
| I | **Red Present** (new, passive) | Learns the Red Present: Tier I, **5 resources of one type** (one node: Forest, River, Mountain or Wildlife, any mix). | L2: 4 resources. L3: +1 Quality. L4: 3 resources. L5: +1 Quality (+2 in all). |
| II | **Red Present II** (upgrade) | Tier II Red Presents: **6** of one type, Quality limit **2**. | L2: limit 3, 5 resources. L3: limit 4, 4. L4: limit 5, 3. |
| III | **Red Present III** (upgrade) | Tier III Red Presents: **7** of one type, Quality limit **2**. | L2: limit 3, 6. L3: limit 4, 5. L4: limit 5, 4. |
| IV | **Red Present IV** (upgrade) | Her Red Presents' **bottom row** is another type (one of the other three, random). | L2: the **top row** is another type too (not the bottom row's, not the rest's). |

- Red Present's +Quality counts on every tier, before the limit.
- "Column" in Wyatt's text is read as row.

### 3.2 Yellow Present Trail (Crafter)

| Tier | Step | Kind | Levels |
| --- | --- | --- | --- |
| I | **Yellow Present** (new, passive) | Learns the Yellow Present: Tier I, **3 of the same resource**, always Quality 5. Holds 1 random item of its tier. | L2: opened by a hiker at **10 Morale**, a [25%] chance the item is a tier higher (never past IV). L3: at **8 Morale or more**. L4: a [50%] chance. |
| II | **Yellow Present II** (upgrade) | Tier II Yellow Presents: **2 pairs** (2 of one resource and 2 of another). Opened at 10 Morale: **1 more item**. | L2: at 8 Morale or more. |
| III | **Yellow Present III** (upgrade) | Tier III Yellow Presents: **3 pairs**. Opened at 10 Morale: **1 more item again** (2 more in all). | L2: at 8 Morale or more. |
| IV | **Yellow Present IV** (upgrade) | Her Yellow Presents open as a **3 × 3 deal** of one random type: flip 3, keep 1 (Quality 5). Its extra items are extra cards kept from the deal. | L2: **each row** is a different type. |

### 3.3 Purple Present Trail (Jack)

| Tier | Step | Kind | Levels |
| --- | --- | --- | --- |
| I | **Purple Present** (new, passive) | Learns the Purple Present: Tier I, **5 different resources**. The deal's cards are random types, Trinkets too. Each card after the first flipped is 1 Quality less. | L2: +1 Quality. L3: the **2nd** flip doesn't lose Quality. L4: **4** different resources. L5: the **3rd** doesn't either. |
| II | **Purple Present II** (upgrade) | Tier II Purple Presents: **6 different**, Quality limit **3**. | L2: limit 4. L3: 5 different. L4: limit 5. L5: 4 different. |
| III | **Purple Present III** (upgrade) | Tier III Purple Presents: **7 different**, Quality limit **3**. | L2: limit 4. L3: 6 different. L4: limit 5. L5: 5 different. |
| IV | **Purple Present IV** (upgrade) | Opening her Purple Present gives the opener a **random good condition** for **1 phase**. | L2: 2 phases. L3: 1 day. |

Purple Present's +1 Quality counts on every tier, before the limit. More flips (Lelf) lose 1 Quality each too, unless a level keeps them.

---

## 4. Lelf

### 4.1 Present Peeker Trail (Support)

| Tier | Step | Kind | Levels |
| --- | --- | --- | --- |
| I | **Present Peeker** (new, passive) | Lelf opens Presents for **1 Energy**. | L2: for **free** (no Energy, still her action). L3: she gains **+1 Morale** when she opens one. L4: +2. L5: every other hiker on her tile gains **1 Morale** too. |
| II | **Present Peeker II** (upgrade) | She earns **5 XP** for each Present she opens. | L2: 10. L3: 15. |
| III | **Present Peeker III** (upgrade) | Opening a Present with a deal (Red, Purple, Green, or Yellow from Grammy's IV), she flips **1 more** card. | L2: 2 more. L3: 3 more. |
| IV | **Present Peeker IV** (upgrade) | From a Red or Purple Present, she keeps **1 more** card. | |

### 4.2 Little Labourer Trail (Scavenger)

Everything on this path works only while she carries a Present.

| Tier | Step | Kind | Levels |
| --- | --- | --- | --- |
| I | **Little Labourer** (new, passive) | Her scavenge deals hold Choice cards **[×2]** as often. | L2: [×3]. L3: her Choice cards become **Pick of the Wild** (pick from all 16). |
| II | **Little Labourer II** (new, **toggle**, ON to start) | **ON:** Little Labourer works. **OFF:** no extra Choice cards, but the resource she picks from a Choice card (or a Pick of the Wild) comes **×2**. | OFF's levels: L2: a [25%] chance of ×3. L3: [50%]. L4: [75%]. |
| III | **Wittle Workshop** (new, passive) | She learns the **Green Present** (4.3). | L2: it loses **1** Quality, not 2. L3: its recipe takes **1 less** resource. L4: it loses **no** Quality. |
| IV | **Little Labourer III** (upgrade of Little Labourer) | Opening a Present gives her **1 random resource**. | L2: 2. |

**Little Labourer II's toggle:**
- it's a switch on her Skill Trails and her hiker panel, like other toggle steps (Catsumer, Graduate Mom's);
- either way needs a Present in her pack;
- "Choice cards" means Choice and Choice ×2 (×2 then doubles to 4).

### 4.3 Green Presents

**The recipe** (a craft; the window's PRESENTS tab): **a Present** (any color but Black) and resources by the type it's to be:

| Type | Resources | With Wittle Workshop L3 |
| --- | --- | --- |
| Food | 2 of Mushroom, Meat or Fish (any mix) | 1 |
| Clothes | 2 of Fur or Moss | 1 |
| Tool | 2 of Metal or Wood | 1 |
| Shelter | 3 of Stone or Wood | 2 |

- **What it becomes:** the Present's tier, its Quality less [2] (never below 1), and opens as a deal of its type (2.2).
- **Not from a Black Present (Claude's call):** a Black Present can't be opened by the Grinch, and it's his.

### 4.4 Advent Calendar Trail (Chef)

| Tier | Step | Kind | Levels |
| --- | --- | --- | --- |
| I | **Advent Calendar** (new, passive) | Each morning, Lelf gets **1 Advent Chocolate** (4.5). | L2: a Quality 1 chocolate gives **+1 Appetite**. L3: Quality 1 and 2 each give +1 more (Quality 1: 2, Quality 2: 2). L4: a Quality 5 one gives +1 more (2). |
| II | **Advent Calendar II** (upgrade) | Her chocolates have **1 more bite**. | L2: their conditions last **2 phases**. L3: **1 day**. |
| III | **Advent Calendar III** (upgrade) | Lelf gets **no bad conditions** from Advent Chocolates. | L2: nor do hikers on her tile. L3: nor does anyone. |
| IV | **Advent Calendar IV** (upgrade) | At the start of each day, every other hiker on Lelf's tile gets an Advent Chocolate too. | L2: every hiker, anywhere. |

### 4.5 The Advent Chocolate

A new food: `adventChocolate`, Tier I, 1 bite (more with Advent Calendar II), never found, crafted or sold.
- **Its Quality** is rolled evenly from 1 to 5 (Luck doesn't move it).
- **Its condition** is rolled when it's made and shown on its card. Bad and good conditions come from the game's lists (`NEGATIVE_CONDITIONS`, `POSITIVE_CONDITIONS`), never one that stacks.
- **Its wrapper** is one of Wyatt's six (`advent-chocolate-brown`, `-green`, `-red`, `-blue`, `-purple`, `-orange`), random, for looks only **(Claude's call)**.
- **When it's eaten:** each bite gives the Appetite and the condition, for [1 phase] (Advent Calendar II: 2 phases, then 1 day).
- **The steps:** Lelf's levels when it's made are kept on it, like a Present's.

| Quality | Appetite | Condition |
| --- | --- | --- |
| 1 | 0 (+1 at Advent Calendar L2, +1 more at L3) | a random bad one |
| 2 | 1 (+1 at L3) | a random bad one |
| 3 | 1 | none |
| 4 | 0 | a random good one |
| 5 | 1 (+1 at L4) | a random good one |

- **Advent Calendar III** blocks the bad condition for the eater only if the eater is covered when they eat it: Lelf, then her tile, then anyone.
- **Where they come from:** a day's chocolates come at the start of the day, after the night. A full bag leaves it on the tile, as any gift does.
- **Its card** says, for example, `+1 Appetite. Lucky for 1 phase.`

---

## 5. Redolph

Wyatt's text says "Cody" in two of Redolph's paths, written from Cody's. They're all Redolph's.

### 5.1 Sleigh Puller Trail (Leader)

| Tier | Step | Kind | Levels |
| --- | --- | --- | --- |
| I | **Sleigh Puller** (new, passive) | When Redolph moves all with **3 others**, it costs **1 less** Appetite. | L2: 2 less. |
| II | **Sleigh Puller II** (upgrade) | He can move all to a tile **beside** his, even with **no line** between them (`besideTileIds`), at the cost of a plain line. | |
| III | **Sleigh Puller III** (upgrade) | After he moves all, he can **move again alone** that phase, without an action. | L2: that move costs no Appetite. L3: it can go up to **2 tiles** along lines. |
| IV | **Sleigh Puller IV** (upgrade) | **Once per biome**, he can move all to a tile **2 tiles away** along lines, in one move, at a move all's cost for each line. | L2: once per **day**. |

- **Sleigh Puller III's move** shows on the wheel as `MOVE AGAIN` until the phase ends or he acts.
- **Sleigh Puller IV** is a Move All that picks from tiles 2 away. It shows on the wheel as `SLEIGH RIDE`.

### 5.2 Red Nose Trail (Scout)

"In front of him" is toward the checkpoint: the row above his (`row + 1`). "The row beyond" is `row + 2`.

| Tier | Step | Kind | Levels |
| --- | --- | --- | --- |
| I | **Red Nose** (new, passive) | At the start of each phase, each tile **joined to his by a line in the row in front** has a **[45%]** chance to show whether it holds a challenge (a red `!` if it does, a clear mark if not) and to show **1** of its hidden nodes. | L2: [55%], every tile in the row in front. L3: [65%], and the tiles beside him. L4: [75%], and the row beyond. L5: 100%. |
| II | **Red Nose II** (upgrade) | Each tile joined to his in the row in front that shows a red `!` has a **[25%]** chance each phase to show **which** challenge, and all its hidden nodes. | L2: [45%]. L3: [65%]. L4: [85%]. |
| III | **Red Nose III** (upgrade) | Red Nose II reaches **every tile in the row in front**. | L2: and the tiles beside him. L3: and the row beyond. |
| IV | **Red Nose IV** (upgrade; only once Red Nose III is at its top level) | When Red Nose shows a red `!`, it shows the challenge and all its nodes at once. | |

**How it looks on the map:**
- **The red `!`:** a small `!` on the tile's poster spot, in the challenge red, until the challenge is known.
- **The clear mark:** Nose for Trouble's safe mark, shared, so a tile shows one mark.
- **A challenge that's shown** this way is seen (`cardSeen`), so the Woods Monster can't take it (spec 84, section 1.3).
- **Red Nose IV's lock:** shown on the step as `Needs Red Nose III at Level 3`. It's a new `needsFull: stepId` on a step, checked by `canLearn`.

### 5.3 Express Delivery Trail (Packer)

| Tier | Step | Kind | Levels |
| --- | --- | --- | --- |
| I | **Express Delivery** (new, passive) | Hikers **1 tile** from Redolph (joined by a line) can give him **Presents** as if on his tile. | L2: and items. L3: and resources. |
| II | **Stuffed Stocking** (new, passive) | Redolph holds **1 more item**. | L2: and 2 more resources. L3: 1 more item (2 in all). L4: 3 more resources (5 in all). |
| III | **Express Delivery II** (upgrade) | Redolph can give **Presents** to hikers 1 tile away. | L2: and items. L3: and resources. |
| IV | **Express Delivery III** (upgrade) | Both ways reach **2 tiles**. | L2: 3 tiles. L3: anywhere. |

- **Stuffed Stocking** is Claude's name for Wyatt's unnamed Tier II **(TODO(wyatt))**.
- **Giving at a distance:** it's the `give` action, with a reach check in place of "same tile":
  - dragging onto a hiker's frame works when they're in reach;
  - their frame shows a small `EXPRESS` tag while something is being dragged.

---

## 6. The Grinch

The Grinch is a she, as Ellie (the words say she and her).

### 6.1 Two Sizes Too Small (built in)

The Grinch **can't give or trade items** to other hikers, only receive them:
- she can still use, drop and sell them;
- she **can** give **Black Presents** (Wyatt: "can be traded to others");
- **resources are free:** she can give them, and others' crafts on her tile can use hers (Wyatt, Dec 22: "the Grinch can trade resources, just not items").

It's built into her, not a step:
- it shows at the top of her Skill Trails as a fixed line;
- `HikerTrees` gains `fixed?: readonly string[]`, trait ids always on;
- **Unshriveled Heart** (6.4) switches it off.

### 6.2 Stinky (her morale type)

A new morale type, `stinky`, hers only (it's never rolled or offered for anyone else):
- **with other hikers:** at the end of each phase on a tile with other hikers, she gains **+1 Morale**, and **each of them loses 1**;
- **alone:** at the end of a phase alone, she loses **1**.

Its words in `MORALE_TYPES`: up `Other hikers on the tile (they lose 1)`, down `Alone`.

### 6.3 Feaster Trail (Hardy)

| Tier | Step | Kind | Levels |
| --- | --- | --- | --- |
| I | **Feaster** (new, ability) | As a free action, she **eats a Present** (any color, unopened) for **+2 Appetite**. | L2: and +1 Energy. |
| II | **Feaster II** (new, passive) | Eating **Quality 1** food gives her **+1 Appetite** more. | L2: and +1 Energy. L3: +2 Appetite. |
| III | **Feaster III** (upgrade) | Feaster II counts for **Quality 2** food too. | L2: and Quality 3. |
| IV | **Feaster IV** (upgrade) | After each bite of food Feaster II counts for, the food's **Quality rises 1** (never past 5). | L2: also a [15%] chance the bite isn't used up. L3: [25%]. L4: [35%]. |

### 6.4 Slop Lover Trail (Hardy)

| Tier | Step | Kind | Levels |
| --- | --- | --- | --- |
| I | **Slop Lover** (new, passive) | When she opens a **Quality 1** Present, what's inside is **Quality 3**. | L2: 4. L3: 5. |
| II | **Slop Lover II** (new, passive) | Opening a Quality 1 Present gives her **+1 Morale**. | L2: +2. L3: +3. |
| III | **Black Present** (new, passive) | When she opens a Present **above Quality 1**, she also gets a **Black Present** of its tier, **Quality 1**. | L2: Quality 2. L3: Quality 3. |
| IV | **Unshriveled Heart** (new, passive) | Two Sizes Too Small is off: she can give and trade items. | |

### 6.5 Grouch Trail (Hardy)

| Tier | Step | Kind | Levels |
| --- | --- | --- | --- |
| I | **Grouch** (new, passive) | At **10 Morale**, night events don't touch her: she's left out of their costs, conditions and injuries, but gets their gains. | L2: 9 or more. L3: 8 or more. |
| II | **Rotten** (new, passive) | Morale's pull on her Luck is **turned around**: Luck +2 at Morale 0, −2 at 10. | L2: +3 at Morale 0. L3: −1 at 10. L4: never below 0 at high Morale. |
| III | **Grouch II** (upgrade) | Grouch also works at **0 Morale**. | L2: 1 or less. L3: 2 or less. |
| IV | **Pheromones** (new, **toggle**, OFF to start) | **ON:** Stinky no longer takes Morale from hikers on her tile, and she no longer gains from them. | L2: ON also gives each hiker on her tile **+1 Morale** at the end of each phase. L3: +2. L4: and +1 Energy. |

**Notes:**
- **Grouch's** "don't touch her" is read as night events' bad parts only **(Claude's call)**.
- **Rotten's Level 3:** Wyatt wrote "+ additional luck at 10 morale", read as 1 less bad.
- **Rotten's Level 4:** Wyatt wrote "high morale doesn't reduce luck", read as the curve never going below 0 **(TODO(wyatt), both)**.
- **Pheromones** with Stinky alone: she still loses 1 alone.

---

## 7. The numbers

```ts
BALANCE.presents = {
  openEnergy: 2,
  blackOpenEnergy: 1,
  sellable: false,
  green: { qualityDrop: 2 },
  chocolate: { phases: 1 },
};
BALANCE.trails.grammyClause = {
  red: { cost: [5, 4, 4, 3, 3], quality: [0, 0, 1, 1, 2] },
  redII: { cost: [6, 5, 4, 3], limit: [2, 3, 4, 5] },
  redIII: { cost: [7, 6, 5, 4], limit: [2, 3, 4, 5] },
  yellow: { higherChance: [0, 0.25, 0.25, 0.5], atMorale: [10, 10, 8, 8] },
  yellowII: { atMorale: [10, 8] },
  yellowIII: { atMorale: [10, 8] },
  purple: { cost: [5, 5, 5, 4, 4], quality: [0, 1, 1, 1, 1], keep2nd: [false, false, true, true, true], keep3rd: [false, false, false, false, true] },
  purpleII: { cost: [6, 6, 5, 5, 4], limit: [3, 4, 4, 5, 5] },
  purpleIII: { cost: [7, 7, 6, 6, 5], limit: [3, 4, 4, 5, 5] },
  purpleIV: { last: [{ n: 1, unit: 'phases' }, { n: 2, unit: 'phases' }, { n: 1, unit: 'days' }] },
};
BALANCE.trails.lelf = {
  peeker: { energy: [1, 0, 0, 0, 0], morale: [0, 0, 1, 2, 2], tile: [0, 0, 0, 0, 1] },
  peekerII: { xp: [5, 10, 15] },
  peekerIII: { flips: [1, 2, 3] },
  labourer: { choiceWeight: [2, 3, 3], pickOfTheWild: [false, false, true] },
  labourerII: { tripleChance: [0, 0.25, 0.5, 0.75] },
  workshop: { qualityDrop: [2, 1, 1, 0], lessCost: [0, 0, 1, 1] },
  labourerIII: { resources: [1, 2] },
  advent: { q1: [0, 1, 2, 2], q2: [1, 1, 2, 2], q5: [1, 1, 1, 2] },
  adventII: { last: [{ n: 1, unit: 'phases' }, { n: 2, unit: 'phases' }, { n: 1, unit: 'days' }] },
};
BALANCE.trails.redolf = {
  sleigh: { less: [1, 2], with: 3 },
  noseChance: [0.45, 0.55, 0.65, 0.75, 1],
  noseIIChance: [0.25, 0.45, 0.65, 0.85],
  stocking: { items: [1, 1, 2, 2], resources: [0, 2, 2, 5] },
  expressReach: [2, 3, Infinity],
};
BALANCE.trails.grinch = {
  feaster: { appetite: 2, energy: [0, 1] },
  feasterII: { appetite: [1, 1, 2], energy: [0, 1, 1] },
  feasterIII: { upTo: [2, 3] },
  feasterIV: { keepBite: [0, 0.15, 0.25, 0.35] },
  slop: { quality: [3, 4, 5] },
  slopII: { morale: [1, 2, 3] },
  black: { quality: [1, 2, 3] },
  grouch: { atLeast: [10, 9, 8] },
  grouchII: { atMost: [0, 1, 2] },
  rotten: { atZero: [2, 3, 3, 3], atTen: [-2, -2, -1, -1], floorFromFive: [false, false, false, true] },
  pheromones: { morale: [0, 1, 2, 2], energy: [0, 0, 0, 1] },
};
```

Every number here is `TODO(wyatt)` except those Wyatt gave.

---

## 8. The save

`SAVE_VERSION` 74:
- `ItemInstance.present?: { color; tier; quality; type?; maker?; kept? }`, in place of `grade` and `wrappedBy`;
- `ItemInstance.chocolate?: { condition?; unit; n; appetite; kept? }`;
- `Hiker.toggles` for Little Labourer II and Pheromones (as other toggle steps);
- `Tile.challengeSensed?: true` (Red Nose);
- the uses of Sleigh Puller IV (per biome or day) and MOVE AGAIN (per phase).

Older saves load as section 2.4 says.

---

## 9. Tests

`src/content/trails/hikersDec22.test.ts` and `src/engine/items/presents.test.ts`. One test at least per step and level, with a fixed seed, and these:

- **Making Presents:**
  - each recipe's cost at each level;
  - the Quality limit applied last;
  - Yellow always 5;
  - a Present keeps its maker's levels.
- **Opening:**
  - Red's deal is one type at the Present's tier and Quality, with Red IV's rows;
  - Purple's falling Quality and its keeps;
  - Yellow's tier-higher chance and extra items by the opener's Morale;
  - Yellow IV's deal;
  - Green's type, tier and Quality;
  - Black's item;
  - 2 Energy (Black 1), then Lelf's 1 and 0.
- **Lelf:**
  - more flips and keeps;
  - XP;
  - Morale to her tile;
  - Choice cards' weight and Pick of the Wild only with a Present;
  - the toggle's ×2 and ×3;
  - Green recipes;
  - a resource on opening.
- **Advent Chocolates:**
  - even Quality;
  - each Quality's Appetite and condition, with the levels;
  - bites;
  - how long conditions last;
  - who Advent Calendar III shields;
  - Advent Calendar IV's handing out.
- **Redolph:**
  - Move All's discount only with 3 others;
  - moving all beside with no line;
  - MOVE AGAIN and its levels;
  - the 2-tile Move All per biome, then per day;
  - Red Nose's reach and chances by level;
  - Red Nose IV's lock;
  - Express Delivery's reach both ways;
  - Stuffed Stocking's room.
- **The Grinch:**
  - she can't give items, except Black Presents, until Unshriveled Heart;
  - she can give resources, and others' crafts on her tile can use hers;
  - Stinky;
  - Feaster's Present eating and food bonuses by Quality;
  - Feaster IV's Quality rise and kept bites;
  - Slop Lover;
  - Black Presents she can't open;
  - Grouch at its Morale lines;
  - Rotten's Luck curve;
  - Pheromones ON/OFF.
- **The roster:**
  - the four are playable, with no slots;
  - their classes and path names;
  - their morale types.
- **The save:** a save at 73 with an old Present loads it as a Red one.

---

## 10. Files and checks

| In the zip | Goes to |
| --- | --- |
| `85-holiday-hikers-skill-trails.md` | `docs/design/85-holiday-hikers-skill-trails.md` |
| `assets/items/presents/present-yellow.png`, `present-black.png` | `public/assets/items/presents/` |
| `assets/items/advent-chocolate/advent-chocolate-*.png` (6) | `public/assets/items/advent-chocolate/` |

All of them are 384 × 384, fitted like the other wrappings (from Wyatt's 750 × 1050 art).

- **`CLAUDE.md`:** add a design-doc row for spec 85, ending `SAVE_VERSION 74.`
- **`docs/design/03-items.md`**, "Presents": replace the section with a pointer: `Presents: spec 85, section 2.`
- **`docs/ASSETS.md`:** add the new art.
- `npm run lint`, `npx tsc -b` and `npm test` pass.
- **Check by eye:**
  - a hike with the four: Grammy wraps each color, Lelf opens a Red one (flips and keeps), the Grinch opens a Present above Quality 1 and gets a Black one (**Wyatt, Dec 23:** never from a Quality 1 Present);
  - Redolph's red `!`s at the start of a phase;
  - Lelf's morning chocolate.

---

## 11. Wyatt's text (Dec 22), as sent

```
Grammy Clause
Tree 1:
Tier 1: Red Present: Grammy Clause learns the recipe for a red present, which requires 5 of one resource type (forest, river, mountain, wilderness). Red Presents cost 2 energy to open, and contain either food, clothes, tools, or shelter. [Opening a present is just like crafting, where it shows the 3x3 grid of items, you reveal 3 and pick 1. Red presents pick one of the mentioned item types when opened, and all items in the grid are that item type. Presents also have tiers when they are built, and all items in that present are the same tier as the present]
Cost only 4 resources to craft
Quality of presents is +1
Cost only 3 resources to craft
Quality of presents is +1
Tier 2: Upgrade: Can craft tier 2 Red Presents for 6 of the same resource type at quality 2 or less  [this upgrade applies to anyone who opens them]
Quality 3-, costs 5 resources to make
Quality 4-, 4 resources
Quality 5-, 3 resources
Tier 3: Upgrade: Can craft tier 3 Red Presents for 7 of the same resource type at quality 2 or less
Quality 3-, costs 6 resources to make
Quality 4-, 5 resources
Quality 5-, 4 resources
Tier 4: Upgrade: When opening a red present, the bottom column is a different item type
The top column is also a different item type

Tree 2:
Tier 1: Yellow Present: Learn the recipe for a Yellow present, which requires 3 of the same resource. Yellow presents are always quality 5. Costs 2 energy to open, and contains 1 random tier I item at the present's quality
When opened at 10 morale, Yellow Presents have a chance of giving a tier higher item
At 8 morale
Even higher chance
Tier 2: Upgrade: Can craft Tier II Yellow presents for 2 pairs of the same resource
When opened at 10 morale, Yellow presents give 1 extra item
At 8 morale
Tier 3: Upgrade: Can craft Tier III Yellow presents for 3 pairs of the same resource
When opened at 10 morale, yellow presents give another extra item
At 8 morale
Tier 4: Upgrade: Instead of just giving you a random item, Yellow presents display the 3x3 grid for you to pick from, all of the same item type
Each row is a different item type

Tree 3:
Tier 1: Purple Present: Learn the recipe for a purple present, which can be crafted with 5 different resources. Costs 2 energy to open, and each card in the grid can contain either food, clothes, tools, shelter, or trinkets--each one is random. The first item revealed is the quality of the present, but each item revealed after that has -1 quality. [still only reveal 3 items like usual]
Quality of presents is +1
The second revealed item does not drop in quality
Crafted with 4 different resources
The third revealed item does not drop in quality
Tier II: Upgrade: Can craft tier 2 purple presents for 6 different resources at 3- quality
Quality 4-
For 5 different resources
Quality 5-
For 4 different resources
Tier III: Upgrade: Can craft tier 3 purple presents for 7 different resources at 3- quality
Quality 4-
For 6 different resources
Quality 5-
For 5 different resources
Tier IV: Upgrade: Opening a purple present gives the opener a random positive effect for 1 phase
2 phases
1 day

Lelf-
Tree 1:
Tier I: Present Peeker: Lelf can open presents for only 1 energy
For free
Lelf gains +1 morale when opening presents
+2 morale
Lelf gives all hikers on her tile 1 morale when she opens a present
Tier II: Upgrade: Lelf gains 5 xp from opening presents
10 xp
15 xp
Tier III: Upgrade: When opening presents [Red, Purple, or tier IV yellow], Lelf reveals 1 additional card
Reveals 2 additional
Reveals 3 additional
Tier 4: Upgrade: Lelf can take 1 additional item from Red or Purple presents

Tree 2:
Tier I: Little Labourer: When a present is in Lelf's inventory, she is more likely to find choice cards for that node while scavenging
Even more likely
Choice cards become picks of the wild
Tier II: Upgrade/Change: Toggleable: When off, Lelf is not more likely to find choice cards, but gets x2 of whatever resource she selects
25% to get x3
50%
75%
Tier III: Wittle Workshop: Learns the recipe for green presents, which costs a present and 2 mushrooms, meat, or fish for a food green present, 2 fur or moss to make a clothing green present, 2 metal or wood to make a tool green present, or 3 stone or wood to make a shelter green present. Green presents maintain the tier of the present used to craft them, but drop 2 in quality
Only drops 1 in quality
Costs 1 less resource to make
Doesn't drop in quality
Tier IV: Upgrade Little Labourer: opening a present gives lelf a random resource
2 random resources

Tree III
Tier I: Advent Calendar: Every morning Lelf receives a random chocolate [Chocolate has 1 bite, quality 1 gives a random negative effect which is shown on the card, and 0 appetite. Quality 2 gives 1 appetite with a negative effect, quality 3 gives 1 appetite with no effect, 4 gives a positive effect but no appetite. 5 gives 1 appetite and a positive effect. All effects last 1 phase] [The odds for each quality are completely even and not based on luck]
Quality 1 gives +1 appetite
Quality 1 and 2 give +1 appetite
Quality 5 gives +1 appetite
Tier II: Upgrade: Chocolates have 1 extra bite
Effects last 2 phases
Effects last 1 day
Tier III: Upgrade: Lelf does not receive negative effects from eating advent chocolates
hikers on Lelfs tile do not receive negative effects from advent chocolate
Hikers anywhere do not receive negative effects from advent chocolate
Tier IV: Each hiker on Leling's tile receives a random advent chocolate at the start of the day
Hikers anywhere receive one

Redolph
Tree I
Tier I: Sleigh Puller: Moving all with 3 other hikers costs 1 less appetite
2 less
Tier II: Upgrade: Cody can move all to adjacent spaces that aren't connected
Tier III: Upgrade: After moving all, Cody can move alone again
After moving all, Cody can move alone again for free
Cody's free movement can travel 2 spaces away
Tier IV: Upgrade: Once per section, Cody can move all to a tile 2 spaces away
Once per day

Tree 2:
Tier 1: Red Nose: Cody has a 45% chance to reveal if the connected tiles in front of him have a challenge, and 1 hidden node on that tile each phase
55%, the row in front of him
65%, +all adjacent spaces
75% +the row beyond the one in front of him
100%
Tier 2: Upgrade: spaces connected in front of Redolph that have been revealed to have a challenge on them have a 25% chance to reveal the challenge on them, and reveal all hidden nodes
45% chance
65% chance
85% chance
Tier 3: Upgrade: the range for revealing challenges from tier 2 is extended to the row in front of Redolph
+Adjacent spaces
+The row beyond
Tier IV: Upgrade: (only unlockable after all of tier III is unlocked) revealing that a tile has a challenge also immediately reveals the challenge and all nodes on that tile

Tree 3
Tier I: Express Delivery: Hikers on Cody's tile can trade presents to Cody a tile away
Hikers can trade items a tile away
Hikers can trade resources a tile away
Tier II: qRedolph can hold 1 more item
2 more resources
1 more item
3 more resources
Tier III: Upgrade: Cody can trade presents to hikers a tile away
Can trade items
Can trade resources
Tier IV: Upgrade: Express Delivery's range is increased by 1 tile
+1 more tile
Anywhere

Grinch (special trait: the grinch cannot trade items or resources, only receive them. Special morale trait: Stinky: Gains +1 morale when on a tile with other hikes, but each hiker on their tile loses 1 morale. Loses morale when alone)
Tree 1
Tier I: Feaster: the grinch can eat presents to get +2 appetite
+1 energy
Tier 2: Upgrade: Eating quality 1 food gives the grinch +1 appetite
+1 energy
+1 appetite
Tier III: Upgrade: Tier II applies to quality 2 food as well
Tier 3 food
Tier IV: Upgrade: Eating a bite of food affected by feaster increases its quality by 1
Eating a bite of food affected by feaster has a 15% chance to not consume a bite
25%
35%

Tree 2:
Tier I: Slop Lover: When the Grinch opens a Quality 1 present, the items become quality 3
Quality 4
Quality 5
Tier II: The grinch gets +1 morale from opening a quality 1 present
+2 morale
+3 morale
Tier III: Black Present: Opening a present above quality 1 also gives a black present of the same tier. Black presents are always quality 1, give a random item, and cannot be opened by the grinch, but can be traded to others
Black presents are quality 2
Quality 3
Tier IV: Unshriviled Heart: The grinch can now trade items and resources

Tree 3:
Tier 1: Grouch: When at 10 morale, night events do not affect the grinch
9+ morale
8+ morale
Tier II: Rotten: Morale's effect on luck is reversed
+1 additional luck at 0 morale
+ additional luck at 10 morale
High morale doesn't reduce luck
Tier III: Grouch upgrade: Grouch also applies at 0 morale
1 morale
2 morale
Tier IV: Pheromones: Toggleable: When on, the grinch no longer reduces morale of hikers on their tile, but also does not gain morale from being on their tile
When on, the grinch gives +1 morale to hikers on their tile each phase
+2 morale
+1 energy to hikers on their tile each phase
```
