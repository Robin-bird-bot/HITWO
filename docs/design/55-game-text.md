# 55. Game text: fixes after Medium, caps and the Shop

Every new or changed line in spec 55. It's also in the Game Text doc's **New: Dec 7, Shop** tab. `{braces}` are filled in by the game.

## Abandoned Ranger Station

- **How to play, new line:** "Hiding in a barrel or locker always keeps you safe."
- **How to play, removed:** the line about a bear that sees you hide.
- **The key count:** `KEYS {n}/{needed}`
- **Over a sniffing bear:** `?`

## Party frames, while dragging

- **The badge:** `{held}/{limit}` beside a bag icon

## How the Hike Went

- **The switch:** `📈 GRAPH` | `▦ TABLE` (on: light brown)
- **The hikers' boxes:** `ALL`, then each hiker's name; CAPS' line: `PARTY`
- **The table's columns:** `CHALLENGES PASSED` · `CAPS FOUND` · `RESOURCES GATHERED` · `ITEMS CRAFTED` · `FOOD EATEN` · `TILES WALKED` · `INJURIES`; after ▶: `ENERGY SPENT` · `SCAVENGES` · `NIGHTS ON WATCH` · `LOST`
- **Under the table:** "A crown marks the most in each column (the fewest for injuries). Click a number to see it turn by turn."
- **Turn by turn:**
  - `◀ All stats`
  - "{Stat}, turn by turn"
  - `TURN`
  - "What {name} did"

## The end board: caps earned

- **The strip:** `+{n} GOLDEN CAPS` · `+{n} PRISMATIC CAPS`
- **How it was worked out:**
  - `{LEVEL} {base} × {GRADE} {multiplier}`
  - `ABANDONED · {share}% OF THE TRAIL`
  - `BLACK DIAMOND · {rows} ROWS`
- **Black Diamond's extras:** `+3 FOR THE SUMMIT` · `+1 NEW BEST`
- **Past Hikes' row:** `+{n}` beside a golden cap

## The menu

- **Shop button line** (was COMING SOON): `PACKS, KEYS AND LOOKS`
- **A new pass's welcome:** "A welcome gift: 60 golden caps for the Trading Post."

## The Trading Post

- **Kicker:** `SHOP · {PASS NAME}`
- **Title:** Trading Post
- **Leaving:** `EXIT`
- **Tabs, with their lines:**
  - Packs & Keys · `PACKS, BOXES AND KEYS`
  - Card Art · `GOLDEN AND PRISMATIC CARDS`
  - Cosmetics · `HATS, FLAGS, TABLES AND MORE`
- **Your hikers:**
  - `YOUR HIKERS`
  - "{n} of {total}"
  - "Packs opened: {n}"
  - "Golden caps earned: {n}"
  - "Complete: {n}"
- **Confirm:**
  - "Buy {a thing} for {n} golden caps?" / "Buy {a thing} for {n} prismatic caps?"
  - Buttons: `BUY` / `CANCEL`
  - Two prices: `BUY WITH {n} GOLDEN CAPS` · `BUY WITH {n} PRISMATIC CAPS` · `CANCEL`
- **Not enough:** `NEED {n} MORE`

## The vending machine

- **Marquee:** `TRADING POST`
- **Sticker:** `HOW IT WORKS` · "Click a pack, check it on the screen, then BUY. It drops in the tray; click it to open it."
- **The tray:** `PUSH` · `CLICK TO OPEN`
- **The screen:**
  - `{SLOT} · PACK` / `{SLOT} · SET` / `{SLOT} · BOX` / `{SLOT} · KEY`
  - `DRAW 3 · CHOOSE 1` · `DRAW 5 · CHOOSE 1` · `DRAW 2 · CHOOSE 2` · `2 RANDOM PACKS` · `3 RANDOM PACKS`
  - The Set and Box: `EACH ONE IS A`, then the four Random packs
  - Odds chips: `COMMON {n}%` · `RARE {n}%` · `EPIC {n}%` · `LEGENDARY {n}%`
  - Price labels: `GOLDEN CAPS` · `PRISMATIC CAPS` · `OR`
  - Keys: "You have {n}."
  - Picking a type: `PICK A CLASS` · `PICK A FAMILY` · `PICK A DIFFICULTY`; each chip `{n} NEW OF {total}`, or `NONE YET`
- **The button:** `BUY`
- **Sold out:** the tag `SOLD OUT`; the screen: "You've collected every hiker this pack can hold."

### What's in it (the screen's descriptions)

| Item | Description |
|---|---|
| Random Hiker | "Draw 3 hikers and choose 1." |
| Random Class | "Draw 3 hikers who share a class and choose 1. The class is a surprise." |
| Random Family | "Draw 3 hikers from one family and choose 1. The family is a surprise." |
| Random Difficulty | "Draw 3 hikers from one difficulty and choose 1. The difficulty is a surprise." |
| Choice Class | "Pick a class, then draw 3 hikers who have it and choose 1." |
| Choice Family | "Pick a family, then draw 3 of its hikers and choose 1." |
| Choice Difficulty | "Pick Easy, Medium, Hard or Expert, then draw 3 hikers from it and choose 1." |
| Variant Pack | "Draw 3 variants (other versions of hikers you know) and choose 1." |
| Mega Pack | "Draw 5 hikers and choose 1. More choice, and more chances to use up a repeat." |
| Mini Pack | "Draw 2 hikers and keep both." |
| Lucky Pack | "Draw 3 hikers you don't have yet and choose 1. Never a repeat, and rarer hikers are likelier." |
| Booster Set | "2 random packs. Each one draws 3 hikers, and you choose 1 from each." |
| Booster Box | "3 random packs. Each one draws 3 hikers, and you choose 1 from each." |
| Golden Key | "Opens a Locked hiker in Hiker Select. Most take 1 or 2; rarer hikers take more." |
| Prismatic Key | "Opens any Locked hiker on its own, however rare." |

- **Under a pack's description, when a type is small:** "Only {n} hikers have this so far, so the pack draws {n}."
- **On Wyatt's pack art:** the band's pill `DRAW ③ · CHOOSE ①` (the numbers in circles), `DRAW ⑤ · CHOOSE ①` on the Mega Pack, `DRAW ② · CHOOSE ②` on the Mini Pack. Titles: RANDOM HIKER · RANDOM CLASS · RANDOM DIFFICULTY · RANDOM FAMILY · VARIANT PACK · MEGA PACK · MINI PACK · LUCKY PACK
- **On the stand-in pack art** (until Wyatt's own art):
  - `HIKE IN THE WOODS`
  - the name in two lines: `RANDOM / HIKER` · `RANDOM / CLASS` · `RANDOM / FAMILY` · `RANDOM / DIFFICULTY` · `CLASS / PACK` · `FAMILY / PACK` · `DIFFICULTY / PACK` · `VARIANT / PACK` · `BOOSTER / SET` · `BOOSTER / BOX`
  - `DRAW 3 · CHOOSE 1`
  - the starburst: `YOU / PICK`
  - the Booster Set's band: `2 RANDOM PACKS`; the Booster Box's lid: `3 RANDOM PACKS`
- **On the key cards:** `GOLDEN / KEY` · `OPENS A HIKER`; `PRISMATIC / KEY` · `OPENS ANYONE`

### The Lucky Pack's screen

- Under its odds: `▲ LUCKIER THAN OTHER PACKS`

## Opening a pack

- **The rip:**
  - The pack's name, then "SWIPE ACROSS THE TOP TO RIP IT OPEN"
  - `OR CLICK THE PACK`
- **A Booster Set or Box:**
  - Title: the bundle's name
  - `{n} RANDOM PACKS · {k} OF {n} OPENED · PICK THE NEXT ONE`
  - `OPEN` · `✓ OPENED` · `YOU KEPT {NAME}`
  - `LEAVE NOW AND THE REST WAIT IN THE TRAY`
- **The type banner:** `CLASS: {CLASS}` · `THE {FAMILY}S` (e.g. `THE LEICHTYS`) · `DIFFICULTY: {BAND}` · `VARIANTS`
- **The cards:**
  - Title: "Choose 1 Hiker"
  - `CLICK A CARD TO TURN IT OVER · THEN CHOOSE 1`; once all are turned: `ALL TURNED OVER · CLICK 1 TO KEEP IT`
  - The top right: `{PACK} · {TYPE}` (e.g. `RANDOM FAMILY · THE LEICHTYS`)
  - `REVEAL ALL`
  - Under them: `EACH HIKER CAN REPEAT 3 TIMES · THE REWARD GROWS EACH TIME`
- **Rarity tags:** `COMMON` · `RARE` · `EPIC` · `LEGENDARY`
- **New:** `NEW`
- **A repeat:** `YOU HAVE {NAME}` · `REPEAT {n} OF 3` · `+{n}` (caps), `+1` (a key or a prismatic cap)
- **A last repeat:** `LAST REPEAT` · `THEN {NAME} LEAVES THE PACKS`
- **Taking:** `TAKE {NAME} ▶`
- **The Mini Pack:** title "You Get Both", button `TAKE BOTH ▶`
- **The Lucky Pack, when no new hikers are left:** `SOLD OUT` · "You have every hiker this pack can give." 
- **Done:**
  - `UNLOCKED!`
  - After a last repeat: "{Name} is complete! They won't be in packs any more."
  - `BACK TO THE SHOP` (in a bundle: `BACK TO THE PACKS`)

## Card Art

- **Heading:** Card Art
- **Line:** "Golden and prismatic versions of a hiker's card, for hikers you have. Pick which one shows in Hiker Select, the Paths window and the Gallery."
- **Versions:** Standard · Golden · Prismatic
- **States:** `SHOWING` · `OWNED · SHOW THIS`
- **The dots' key:** `● GOLDEN OWNED · ◆ PRISMATIC OWNED`
- **Under the cards:** "The medallion shows the highest tier {name} has reached on this pass. The postmark shows the month you got the card."
- **On the cards:**
  - Golden: `★ HIKE IN THE WOODS ★` · `GOLDEN` · `TRAIL POST · NO. {nn} · GOLD`
  - Prismatic: `◆ HIKE IN THE WOODS ◆` · `PRISMATIC` · `TRAIL POST · NO. {nn} · PRISM`
  - The postmark: `{FAMILY}` / `{MON}` / `{YEAR}` (e.g. ELMERS / DEC / 2026)

## Cosmetics

- **Heading:** Cosmetics
- **Categories:** `HATS` · `FLAGS` · `TABLE SKINS` · `TOKEN RINGS` · `DEVICE COLORS` · `PASS COVERS`
- **States:** `OWNED` · `EQUIP` · `EQUIPPED`

### Hats

- **The hats:** Pirate Hat · Sunglasses · Crown, each with `HEAD` or `FACE`
- **Under them:** `A HIKER CAN WEAR ONE ON THEIR HEAD AND ONE ON THEIR FACE. VARIANTS DON'T WEAR HATS.`
- **Trying on:**
  - `TRY IT ON · {HAT}`
  - `PUT IT ON {NAME}` · `TAKE IT OFF`
  - `WEARING NOW: {names}` (none: `WEARING NOW: NOBODY`)
- **A variant's face, on hover:** "Variants don't wear hats."
- **The Hat Fitter (debug):** `◀` `▶` · `HEAD` · `FACE` · `SAVE` · `COPY JSON` · "Drag to move, a corner to size, the dot to tilt."

### Flags

- **The flags:** Party Color · Trail Pass · Pine · Jolly Roger · Checkered · Sunrise · Mountain · Bear Paw · Rainbow
- **Where it flies:**
  - `WHERE IT FLIES`
  - "The leader plants it on the summit. With the switch on, the group also plants one on every tile where they beat a challenge."
- **The switch:** "Plant a flag on every challenge we beat"
- **With Party Color on:** "Equip a flag to plant it on the map."
- **Settings (Map):** the same switch.

### Table skins

- **The skins:** Classic Workbench · Campsite Stump · Ranger Steel · Futuristic
- **Preview:** `PREVIEW · {SKIN}`
- **Under them:** `THE CRAFT TAB'S BENCH AND THE RANGER STATION'S WORKBENCH BOTH USE THE EQUIPPED SKIN.`
- **Ranger Steel's band:** `RANGER STATION · PROPERTY OF THE PARK`

### Token rings, device colors, pass covers

- **Token rings:** Trail Rope · Pine Wreath · Campfire · Aurora
- **Device colors:** Trail Green · Safety Orange · Glacier · Midnight · Prismatic
- **Pass covers:** Ranger Stripes · Topo Map · Night Sky · Sunset

## Hiker Select: keys

- **The KEYS button:** the golden and prismatic key counts
- **Unlocking:**
  - "Unlock {name} for {n} golden keys?" (1: "for 1 golden key?")
  - `UNLOCK` · `USE A PRISMATIC KEY` · `CANCEL`
- **Not enough:** "You need {n} more golden keys." with `GO TO THE SHOP`

---

# Part C: five new hikers

Step words as they show in Skill Trails and on the card. Numbers come from `BALANCE.trails` (spec 55, 33). Level lines show only what changes.

## Plush hikers (every plush)

- **Rules line (Hiker Select, the card's back):** "Stuffing instead of Appetite and Energy. Can't move alone or lead the group; others carry them for free (it uses their turn)."
- **Leading the group, refused:** "{Name} is a plush. Someone has to carry them."
- **Checking in alone, refused:** "{Name} can't check in alone. Someone has to bring them."

## Mindy's paths

Mindy. Leader, Smith and Support.

| Step | Text | ID |
| --- | --- | --- |
| Best Friend (Tier 1) | When Mindy moves the group with only 1 other hiker, it costs 1 less Appetite. · Level 2: and Mindy gains 1 Energy. · Level 3: it costs no Appetite. · Level 4: and the hiker she brings gains 1 Energy. | `step:mindy-leader-1` |
| Best Friend II (Tier 2) | A Best Friend move doesn't use the other hiker's turn. · Level 2: and it pays no extra costs for special lines. · Level 3: Mindy gets another turn after it, but can't move again this phase. | `step:mindy-leader-2` |
| Best Friend III (Tier 3) | Best Friend works with up to 2 other hikers. · Level 2: up to 3. | `step:mindy-leader-3` |
| First Aid (Tier 1) | Mindy knows the recipe for Bandaids. · Level 2: and Hello Kitty Bandaids. · Level 3: and Ointment. · Level 4: and Bandages. | `step:mindy-smith-1` |
| Seen Some Things (Tier 2) | Medical tools are likelier when Mindy crafts tools. · Level 2: medical tools she crafts get +1 Quality. · Level 3: even likelier. · Level 4: her tool crafts reveal 2 more cards. | `step:mindy-smith-2` |
| Field Medic (Tier 3) | Medical tools Mindy crafts get +1 use. · Level 2: she knows the recipe for Healing Spray. · Level 3: and the Medkit. | `step:mindy-smith-3` |
| Live Laugh Love (Tier 1) | At the start of each phase, a 10% chance a random hiker on Mindy's tile gains 1 Morale, Appetite or Energy. · Level 2: 20%. · Level 3: 30%. · Level 4: 40%. | `step:mindy-support-1` |
| Live Laugh Love II (Tier 2) | Each hiker on her tile rolls on their own. | `step:mindy-support-2` |
| Live Laugh Love III (Tier 3) | It gives 2. · Level 2: 3. | `step:mindy-support-3` |

- **Refused after Best Friend II's level 3:** "Mindy already moved with her best friend this phase."
- **Log:** "Live Laugh Love: {Name} +{n} {Stat}."

## Wywee's paths

Wywee. Trekker and Controller.

| Step | Text | ID |
| --- | --- | --- |
| Trooper (Tier 1) | Wywee pays no extra costs for special lines. · Level 2: +1 Morale each time he crosses a special line (paved too). | `step:wywee-trekker-1` |
| Trooper II (Tier 2) | At 10 or more Morale, a steep, muddy or rough line he crosses turns normal afterwards. · Level 2: at 8 or more. · Level 3: a normal line he crosses turns paved. · Level 4: every line he crosses turns paved. | `step:wywee-trekker-2` |
| Trooper III (Tier 3) | Trooper covers the whole group on a Move All he's in. · Level 2: Trooper II works at any Morale. | `step:wywee-trekker-3` |
| Super Trooper (Tier 4) | Crossing a paved line doesn't use Wywee's turn (up to 3 a phase). · Level 2: a Move All across a paved line uses no one's turn. · Level 3: every hiker has Super Trooper. | `step:wywee-trekker-4` |
| Dictator (Tier 1, once a phase) | For 3 Energy, another hiker on Wywee's tile draws 2 more cards when they scavenge, or reveals 2 more when they craft, this phase. · Level 2: 2 Energy. · Level 3: and they get +1 Luck this phase. · Level 4: 1 Energy. | `step:wywee-controller-1` |
| LAH! (Tier 2, once a phase) | For 3 Appetite, another hiker on Wywee's tile gets another turn. · Level 2: 2 Appetite. · Level 3: 1 Appetite. | `step:wywee-controller-2` |
| Dictator II (Tier 3) | Dictator and LAH! cost nothing. · Level 2: they reach any hiker, on any tile. | `step:wywee-controller-3` |
| Dictator III (Tier 4) | Dictator and LAH! can each be used twice a phase. | `step:wywee-controller-4` |

- **LAH! greyed:** "{Name} hasn't had their turn yet."
- **A line changing:** "Trooper: the line is {normal / paved} now."

## Graduate Mom's paths

Graduate Mom. Academic, Moneymaker and Packer.

| Step | Text | ID |
| --- | --- | --- |
| Academic Weapon (Tier 1, a switch) | On: 1 Energy each phase, and she's Inspired that phase. Off: nothing. · Level 2: 1 other random hiker on her tile is Inspired too. · Level 3: every hiker on her tile. · Level 4: every hiker. | `step:graduateMom-academic-1` |
| Academic Weapon II (Tier 2) | The Inspired lasts 2 phases. · Level 2: 1 day. | `step:graduateMom-academic-2` |
| Academic Weapon III (Tier 3) | Academic Weapon costs no Energy and is always on. | `step:graduateMom-academic-3` |
| Supply and Demand (Tier 1) | Resources in demand at a ranger station pay her 1 more cap each. · Level 2: 2 more. | `step:graduateMom-moneymaker-1` |
| Supply and Demand II (Tier 2) | Each ranger station has 1 more resource in demand. · Level 2: 2 more. | `step:graduateMom-moneymaker-2` |
| Insider Trading (Tier 3, a use) | For 5 Energy, see 1 resource that will be in demand at the next ranger station. · Level 2: 4 Energy. · Level 3: 3 Energy. | `step:graduateMom-moneymaker-3` |
| Surplus Seller (Tier 1) | When resources she gains don't fit, she gets 1 cap for each one over, up to 3 each time. · Level 2: up to 4. · Level 3: up to 5. · Level 4: up to 6. | `step:graduateMom-packer-1` |
| Surplus Seller II (Tier 2) | 2 caps for each one over. · Level 2: each has a 25% chance to be 3 caps. · Level 3: 50%. | `step:graduateMom-packer-2` |
| Long Distance Logistics (Tier 3) | When she drops an item, the party gets its sell price, less 1, in caps. · Level 2: its whole sell price. | `step:graduateMom-packer-3` |

- **The checkpoint's tooltip:** "The next station wants: {Resource}, {Resource}"
- **Insider Trading greyed:** "You know everything the next station wants."
- **Log:** "Surplus Seller: +{n} caps for what didn't fit." · "Long Distance Logistics: +{n} caps for the {item}."

## Pepper's paths

Pepper, "The Troublemaker". Trekker and Hardy.

| Step | Text | ID |
| --- | --- | --- |
| Shifty (Tier 1) | When no one else is on his tile, Pepper can move to a tile next to his. A challenge he triggers or beats alone stays on its tile. He can't check in by himself. · Level 2: his moves pay no extra costs for special lines. | `step:pepper-trekker-1` |
| Shifty II (Tier 2) | He can move to a tile up to 2 lines away. · Level 2: 3. · Level 3: 4. | `step:pepper-trekker-2` |
| Hidden (Tier 3, a switch) | On: Pepper doesn't trigger challenges, and sits out a challenge the group brings him into. Off: as usual. · Level 2: when it's off, a challenge Pepper beats is removed, even when he's alone. | `step:pepper-trekker-3` |
| Teleport (Tier 4, once a day) | For 3 Stuffing, Pepper moves to any tile in this biome. · Level 2: 2 Stuffing. · Level 3: once a phase. | `step:pepper-trekker-4` |
| Troublemaker (Tier 1) | Alone, Pepper is 50% less likely to have a night event, but hikers on tiles next to his are 10% more likely. · Level 2: alone, night events can't happen to him. | `step:pepper-hardy-1` |
| Troublemaker II (Tier 2) | Everyone on Pepper's tile is 25% less likely to have a night event. · Level 2: 50%. · Level 3: 75%. | `step:pepper-hardy-2` |
| Always Awake (Tier 3) | Pepper gets another turn at Night. · Level 2: and +2 Luck at Night. | `step:pepper-hardy-3` |
| Always Awake II (Tier 4) | Every hiker on Pepper's tile gets another turn at Night. | `step:pepper-hardy-4` |

- **Shifty refused:** "Pepper only sneaks off when no one's watching."
- **Hidden in a challenge:** "Pepper is hiding. He sits this one out."

## Goldie's paths

Goldie, "The Golden". Support and Crafter.

| Step | Text | ID |
| --- | --- | --- |
| Golden Child (Tier 1) | +1 Luck for every hiker on Goldie's tile. · Level 2: +2 while Goldie has 10 or more Morale. · Level 3: at 8 or more. | `step:goldie-support-1` |
| Golden Hand (Tier 2) | Goldie's crafts reveal 1 more card. · Level 2: and Goldie's scavenges draw 1 more card. · Level 3: Goldie's crafts reveal 2 more. | `step:goldie-support-2` |
| Golden Child II (Tier 3) | Items crafted on Goldie's tile get +1 Quality. · Level 2: +2. | `step:goldie-support-3` |
| Golden Hand II (Tier 4) | Every hiker on Goldie's tile has Golden Hand. · Level 2: and on the tiles next to Goldie's. · Level 3: every hiker, everywhere. | `step:goldie-support-4` |
| Golden Crafter (Tier 1) | Goldie crafts one random type at Tier II, at Quality 2 or less. · Levels 2 to 4: another type each. ({types}) | `step:goldie-crafter-1` |
| Golden Crafter II (Tier 2) | Goldie's Tier II items can be Quality 3. · Level 2: any Quality. | `step:goldie-crafter-2` |
| Super Golden Crafter (Tier 3) | Goldie crafts one random type at Tier III, at Quality 2 or less. · Levels 2 to 4: another type each. ({types}) | `step:goldie-crafter-3` |
| Super Golden Crafter II (Tier 4) | Goldie's Tier III items can be Quality 3. · Level 2: any Quality. | `step:goldie-crafter-4` |

- **{types}:** "Tier II: Food, Tools" (the ones Goldie has), or nothing before the first.
- **The pop-up on buying a level:** "Golden Crafter: Goldie crafts **{Type}** at Tier {II / III}!"
- **A level's cost on its button:** `LEVEL {n} · {cost} POINTS`
