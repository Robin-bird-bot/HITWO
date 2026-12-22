# 77: Showqueen Gdog and Modern Art Erin, balance changes, Citro Tub, 15 posters and 11 sounds (Dec 21, part 2)

Wyatt's second Dec 21 list. The tutorial booklet is spec 78, in the same package.

| # | What | Section |
| --- | --- | --- |
| 1 | Showqueen Gdog gets her three paths | 1 |
| 2 | Modern Art Erin, a new Erin variant, with three paths and her art | 2 |
| 3 | Anni's Wine Expert becomes a Chef path | 3 |
| 4 | Loki is a boy | 4 |
| 5 | Hershal's Wise: no Level 4; a new Wise III | 5 |
| 6 | Mitchell's Wine Tasting II and III swap; the new II | 5 |
| 7 | Citro Tub: Gone Fishin's game, with bottles in the tub; the luck game goes | 6 |
| 8 | Rocco's Shell Game becomes Raccoon Shuffle (the opportunity) | 7 |
| 9 | 15 posters | 8 |
| 10 | 11 sounds that were silent | 9 |
| 11 | Spec 76 §5.4 (the trait icon fallback) is dropped | 10 |

Wyatt's answers:
- The path classes: Showqueen is Academic, Chef and Entertainer. Erin is Scout, Moneymaker and Crafter.
- Beautiful View applies to any Binoculars Erin uses.
- Citro Tub bottles hold resources, Energy, Morale or Appetite, or Energized, Inspired or Happy.
- The trait icons stay as they are.

Numbers in [brackets] are first guesses: put them in `BALANCE` with `// TODO(wyatt):`. Wyatt gave the other numbers here, so they're his, not guesses. Rules marked **(Claude's call)** go in the PR's list.

Mock-ups: `docs/mockups/dec21b/` (section 11).

---

## 1. Showqueen Gdog's paths

`showqueenGdog` is in the roster already, with the old slots and her portrait.

**Roster changes:**
- `slots: []`. Skill Trails replace Singer, Liberal, Show Girl and Caring. Those trait defs stay for anyone else who uses them.
- Her classes become `['academic', 'chef', 'entertainer']`.
- She stops being WIP on her own, since that is worked out from the trees.

**The trees** go in a new `src/content/trails/treesDec21.ts`. Their hooks go in `effectsDec21.ts`, the way Dec 9's are laid out. Each tree's words are in `77-game-text.md`.

Her words call her **Gdog**, as Wyatt's do and as Prepared Wink's call him Wink. "Her tile" means the tile she's on.

### 1.1 Academic: Showgirl

| Tier | Step | Kind | Levels |
| --- | --- | --- | --- |
| I | **Showgirl** (new) | passive | Her XP for passing a challenge is ×1.5 / ×1.75 / ×2 |
| II | **Victory Dance** (new) | passive | See the table below |
| III | **Showgirl II** (upgrade of Showgirl) | passive | Showgirl's bonus at Showgirl's level also goes to every hiker on her tile / to every hiker in the party |
| IV | **Showgirl III** (upgrade of Showgirl II) | passive | The bonus becomes ×2.5 / ×3, with Showgirl II's reach at its level |

**Victory Dance:** when Gdog passes a challenge, she and every hiker on her tile who also passed it become **Inspired**.

| Level | Challenge tier | How long |
| --- | --- | --- |
| 1 | III or higher | 1 phase |
| 2 | III or higher | 2 phases |
| 3 | II or higher | 2 phases |
| 4 | II or higher | the rest of the day |
| 5 | any | the rest of the day |

**Which XP counts:** "XP from completing challenges" is the XP for **passing** a challenge (the challenge's own XP). Opportunities, crafting and the rest don't count **(Claude's call)**. It multiplies before Inspired's doubling, and both apply.

### 1.2 Chef: We'll Split It

| Tier | Step | Kind | Levels |
| --- | --- | --- | --- |
| I | **We’ll Split It** (new) | passive | When Gdog eats food, 1 random other hiker on her tile with less than 10 Appetite gains 1 Appetite / 2 random ones / every one with less than 10 |
| II | **We’ll Split It II** (upgrade) | passive | All of the above. When she drinks, 1 random other hiker on her tile with less than 10 Energy gains 1 Energy / 2 random / every one with less than 10 |
| III | **We’ll Split It III** (upgrade) | passive | All of the above, and the share grows by what she got (below) |
| IV | **We’ll Split It IV** (upgrade) | passive | All of the above, and both shares come with food **and** with drinks |

**We'll Split It III's bonus:** the extra goes on top of the +1 each hiker gets.

| Level | If the food or drink gave Gdog… | Each hiker she shares with gets |
| --- | --- | --- |
| 1 | more than 1 | +1 more |
| 2 | more than 1 / more than 2 | +1 more / +2 more |
| 3 | more than 1 | +2 more |
| 4 | any | +2 more |

**How it works:**
- "Food" and "drinks" are food items. A drink is one with the drink flag, as Wine Expert uses it.
- What she got counts Appetite for food and Energy for drinks.
- With IV, food also shares Energy and drinks also share Appetite, using the same rules.
- Plush hikers have no Appetite, so they're never picked for an Appetite share.
- The hikers she shares with are others, not Gdog **(Claude's call)**.
- Each share goes through the usual stat gain, so it can't take anyone past their max.

### 1.3 Entertainer: Table Dancer

| Tier | Step | Kind | Levels |
| --- | --- | --- | --- |
| I | **Table Dancer** (new) | passive | When Gdog drinks, every hiker on her tile under 6 / 7 / 8 Morale gains 2 Morale |
| II | **Table Dancer II** (upgrade) | passive | Table Dancer at its level, but they gain 3 / 4 Morale |
| III | **Lady Yummy Luck** (new) | passive | At the start of each day, each hiker on Gdog's tile with 10 or more Morale has a 25% chance to gain 1 / 2 Appetite |
| IV | **Lady Yummy Luck II** (upgrade) | passive | The chance becomes 50% / 75% / 85%, with Lady Yummy Luck's Appetite at its level |

- Table Dancer includes Gdog herself if she's under the line.
- Lady Yummy Luck rolls once per hiker, from the seed.
- Plush hikers have no Appetite, so they get nothing.

---

## 2. Modern Art Erin

**A new variant**, `modernArtErin`:

```ts
hiker('modernArtErin', 'Modern Art Erin', 'human', ['scout', 'moneymaker', 'crafter'], {
  variantOf: 'erin',
  slots: [],
  difficulty: [5],
  portrait: 'modern-art-erin',
  startingBag: NO_KIT,
}),
```

- **Voice:** a variant uses its base's, so hers is a woman's.
- **Unlocking:** like every variant, by the variant key cost (`hikerLocks.ts`).
- **Erin keeps her title** "Modern Art" **(Claude's call;** Wyatt can rename it).

**The art:**
- `portraits/modern-art-erin.png`: Wyatt's picture on the 750 × 620 portrait canvas, bottom-aligned with the neck cut at the canvas edge.
- `portraits/list/modern-art-erin.webp`: 400 × 331.
- Wyatt's original goes in `assets/portraits/modern-art-erin.png`.

Her words call her **Erin**.

### 2.1 Scout: Beautiful View

| Tier | Step | Kind | Levels |
| --- | --- | --- | --- |
| I | **Beautiful View** (new) | passive | 1: Erin knows how to make Binoculars. 2: also, Binoculars she uses show 2 challenges it could be, 1 of them right. 3: they show only the right one. |
| II | **Beautiful View II** (upgrade) | passive | Binoculars Erin crafts have +1 / +2 / +3 / +4 uses |
| III | **Gorgeous View** (new) | passive | 1: Erin knows how to make a Linescan. 2–4: its recipe is 1 / 2 / 3 spaces shorter for her |
| IV | **Gorgeous View II** (upgrade) | passive | A Linescan Erin crafts has +1 / +2 / +3 uses |

**Hooks:**
- "Knows how to make" is `blueprintAnyTier`, as Mitchell's Wine uses it. She crafts it whatever her tier.
- "Spaces shorter" is `blueprintDrops`, which drops the last spaces (`dropLastSpaces`).
- Binoculars' choices are the item's `options` value. Her level sets it to [2] or [1] when she's the one using them, whatever their Quality. At Quality 5 they already show 2.
- The extra uses are the item's uses when made, as Quality's are, and they show on its card.

### 2.2 Moneymaker: Art Gallery

| Tier | Step | Kind | Levels |
| --- | --- | --- | --- |
| I | **Art Gallery** (new) | passive | When Erin crafts from a general recipe, each card in the deal has a 15% / 25% / 35% / 45% / 50% chance to start face up |
| II | **Art Auction** (new) | passive | Items Erin crafted sell for 1 more cap: clothes / also shelters / also food / also tools |
| III | **Art Auction II** (upgrade) | passive | Art Auction's types at its level, for 2 / 3 / 5 more caps |
| IV | **Art Gallery II** (upgrade) | passive | See the table below |

**Art Gallery II** keeps Art Gallery's chance at its level and adds:

| Level | Face-up cards' Quality | Chance |
| --- | --- | --- |
| 1 | +1 | as Art Gallery |
| 2 | +1 | +15% |
| 3 | +2 | +15% |
| 4 | +2 | +30% |
| 5 | +3 | +30% |
| 6 | +3 | +50% |

The chance is never above 100%. Quality is never above 5, or above the crafter's limit for that tier.

**A card that starts face up (Claude's call):**
- It's dealt face up, with its Quality lights showing.
- It doesn't use a flip, and Erin can keep it as if she'd flipped it.
- Her flips are still the usual 3 (plus any bonus), for the face-down cards.

**Art Auction** uses the `madeSells` hook, as Mitchell's Wine does, for items with `madeBy` Erin.

### 2.3 Crafter: Up to Interpretation

| Tier | Step | Kind | Levels |
| --- | --- | --- | --- |
| I | **Up to Interpretation** (new) | passive | When Erin crafts from a general recipe, 1 random card in the deal is another item type, at −2 / −1 / no less Quality |
| II | **Up to Interpretation II** (upgrade) | passive | 2 / 3 / 4 cards are another type, with I's Quality at its level |
| III | **Up to Interpretation III** (upgrade) | passive | Each card that wasn't changed has 25% / 50% / 75% more chance to be a tier higher |
| IV | **Up to Interpretation IV** (upgrade) | passive | Changed cards are a tier higher / and always Quality 5 |

**Changed cards:**
- **Their type:** one of the other types among tool, clothes, food and shelter, at the deal's tier. Never a trinket, and never the crafted type **(Claude's call)**.
- **Their back** shows their own type, so they show from the grid before they're flipped. Wyatt: *"Back is changed too so it's visible from the grid."*
- They use `DealtCard.changed`, as Software Engineer II's swap does.

**Tiers:**
- "A tier higher" is never above IV, as every other raise in the deal (`C.maxTier`).
- III's extra chance adds to the deal's own `higher`.
- **Quality** is never below 1.

**Erin's trees together:** with Art Gallery and Up to Interpretation, a changed card can start face up. Its Quality is III's, plus Art Gallery II's.

---

## 3. Anni: Wine Expert is a Chef path

- `anni-crafter` becomes Chef: `tree('anni-crafter', 'chef', …)`. The tree id stays, so saves keep their steps.
- Anni's roster classes become `['chef', 'trekker']`.
- **The save** sets her `classes` again from her trees (section 11), as `dec9Trees` does.

Two trees of one class is fine: Boss & Gracie, Melissa and Jackson already have one.

---

## 4. Loki is a boy

Every "she", "her" and "herself" about Loki becomes "he", "him", "his" and "himself":
- `treesDec5a.ts`: Boss Cat II's line "The hikers she brings gain it too." and its `changed`;
- Thunder God III's "on her tile" / "within 1 tile of her" and its `changed`;
- the test title in `hikersDec5a.test.ts`;
- `docs/design/48-game-text.md`'s two rows.

Grep `src` and `docs/design` for any others near "Loki". `voice` doesn't change: cats have the cat voice.

---

## 5. Hershal's Wise and Mitchell's Wine Tasting

### 5.1 Wise

Wyatt: *Wise is too powerful too early.*

| Step | Now | After |
| --- | --- | --- |
| Wise (I) | Levels 1–4: +1, +2, +3, then +3 and doubled | **Levels 1–3**: +1, +2, +3. No Level 4. |
| Wise II | Wise's bonus to hikers on his tile, then to any hiker, doubled from Wise 4 | The same with no doubling (Wise has no Level 4) |
| Wise III (new step) | Each level-up roll gives +1 / +2 skill points | **Replaced.** Level 1: Hershal's XP gains are doubled. Level 2: also each Dog's on his tile. Level 3: also every hiker's on his tile. |

**Wise III's doubling:**
- It comes after Wise's +N.
- It stacks with Inspired: ×2 and ×2.

**Balance:**
- `wise.xp` becomes `[1, 2, 3]`.
- `wiseIII` becomes `{ who: ['hershal', 'dogs', 'tile'] }`.
- Wise's `wiseText(4)` and Wise II's doubled line go.

**The save** (section 11):
- A Hershal with Wise at Level 4 goes back to 3, and that level's points are given back.
- An old Wise III is unlearned and all its points are given back.

Points come back from the `learned` log entries' `cost`, the way `dec9Trees` refunds.

### 5.2 Wine Tasting

| Tier | Now | After |
| --- | --- | --- |
| I | Wine Tasting (Wine recipe, Quality) | the same |
| II | Lucky, Morale and Energy when drunk (4 levels) | **His Wine sells for 2 / 3 / 4 / 5 more caps** (`madeSells`; Wyatt: +2, then +1 a level) |
| III | Sells for 3 / 5 / 7 more caps | **The old II:** Lucky, Morale and Energy when drunk, at its 4 levels |

**The words:**
- Each step's words still read the steps below at their learned levels.
- II is Wine Tasting's words plus the selling line.
- III adds the old II's line.

**Balance:**
- `mitchell.wineTastingII` becomes `{ caps: [2, 3, 4, 5] }`.
- `wineTastingIII` takes the old II's `lucky`, `morale` and `energy`.

**The save:** a Mitchell with `mitchell-chef-t2` or `-t3` learned has both unlearned and their points given back (section 11). Their effects swapped, so keeping them would give him a step he never picked.

---

## 6. Citro Tub: Gone Fishin's game, in the tub

The reel changed in spec 82, section 2.

Wyatt:
> Get rid of the Citro Tub Opportunity, and instead convert Gone Fishin' into Citro Tub. Instead of just resources floating around, it's bottles with an indicator for either resources or condition. Higher bottles should be faster to catch, while lower ones should take longer, but the lower ones should contain more resources or condition with an indicator that shows that. The chests at the bottom should take the longest and be the hardest to catch.

### 6.1 What goes

- **The luck game `citroTub`:**
  - `src/minigames/citroTub/` and `src/ui/minigames/citroTub/`;
  - `CITRO_TUB` in the catalog, its runner, still and pop-up content;
  - `BALANCE.minigames.citroTub` and its tests.
- **The `gone-fishin` card.**

### 6.2 What it becomes

**The game:**
- It keeps the id **`goneFishin`** (as Pile Dive kept `pile-jump`), so pass settings and the Daily's game lists still work.
- Its catalog `name` is **Citro Tub**, its `baseGame` stays Hook game, and its description changes (77-game-text).

**The card:**
- The opportunity card **Citro Tub** (id `citro-tub`, which already has its poster) uses `game: 'goneFishin'`.
- It has no `art: false`, and the Citro Tub text from 77-game-text.

**The scene** is Gone Fishin's, dressed as the tub on its poster:
- barrel staves with two hoops down both sides;
- ice cubes bobbing at the surface;
- the same greens.

**Bottles in place of floating resources:**
- Each is a Citro bottle on its side, drifting in its lane as resources do now.
- Each has a **tag** showing what's inside: the resource's icon and `×n`, the stat's icon and `+n`, or the condition's icon in a ring with its number.
- The tag shows before it's hooked. That's Wyatt's "indicator".
- The hooking, the line and the chests on the bottom work as now.

### 6.3 Depth

The three lanes are the three depths. Each has its own reel and its own prize size:

| Lane | Reel time (`fillSec`) | Green zone (`zone`) | What's inside |
| --- | --- | --- | --- |
| Top | [0.7]× the tier's | [1.2]× | a **small** prize |
| Middle | the tier's | the tier's | a **medium** prize |
| Deep | [1.35]× | [0.85]× | a **big** prize |
| Chest (bottom) | [1.7]× | [0.7]×, drifting [1.3]× as fast (`zoneSpeed`) | an item (as now) |

**What a bottle holds**, rolled when it's made, from the seed:
- a resource [50];
- a stat [35]: Energy, Morale or Appetite;
- a condition [15]: Energized, Inspired or Happy.

**The prize sizes** use the prize ladder (`BALANCE.minigames.prizes`):
- **Resources:** `small`, `medium` and `big` by tier.
- **Stats:**
  - Morale: `morale` for small, and [+1] and [+2] on it for medium and big;
  - Energy and Appetite: `stat.medium` for small and medium, and `stat.big` for big.
- **Conditions** by lane:
  - Energized [1] / [2] / [3] stacks;
  - Inspired and Happy [1] / [2] / [3] phases.

Plush hikers get Morale in place of Appetite, as Rocco's prizes already do. `ladder` and `prizes` stay as they are.

**The bot:** it aims at the deepest bottle it can reach before its line, and at a chest [25]% of the time, so the demo shows all three.

**The pop-up's How to play** says deeper bottles take longer and hold more (77-game-text).

### 6.4 Saves

- A tile holding `gone-fishin` holds `citro-tub` instead (`SAVE_VERSION`, section 11).
- `normalizePass`: `citroTub` in `metGames` becomes `goneFishin`, and the pass's Minigame Gallery settings for `citroTub` are dropped (`PASS_VERSION`, section 11).

**Tests:**
- The lanes' reel times and zones.
- A deep bottle's prize is bigger than a top one's at the same tier.
- Conditions come as Wyatt listed.
- Seeded the same twice.
- The old card id moves over.

The picture is `citro-tub.png`.

---

## 7. Rocco's Shell Game becomes Raccoon Shuffle

Wyatt: *"It's just an opportunity version."*

**The names:**
- The catalog's `name` becomes **Raccoon Shuffle**. The id `roccoShellGame` stays.
- The card's name becomes **Raccoon Shuffle**, with an explicit `id: 'roccos-shell-game'` so saves and its new poster keep the id.

**The look:**
- The game looks exactly like Raccoon Shuffle. Rocco's head in the corner goes from this game (`Rocco` stays for Raccoon Cards).
- Its words lose "Rocco's" (77-game-text).

**Telling the two apart:**
- The Minigame Gallery shows both, one under the challenges and one under the opportunities, with the same name. Their posters tell them apart: the opportunity's title is blue.
- Anywhere the two names sit side by side in one list (the Minigame testing tab, the Daily's games), the opportunity adds `(opportunity)`.

---

## 8. Posters

Wyatt's 15 posters, made 1200 × 1800 and 400 × 600 (`posters/thumb/`), WebP at quality [82]:

| File | Card |
| --- | --- |
| `leaf-search` | Leaf Search |
| `beach-glass` | Beach Glass |
| `trail-blazes` | Trail Blazes |
| `mosquito-swatter` | Mosquito Swatter |
| `wrong-turn` | Wrong Turn |
| `ember-watch` | Ember Watch |
| `roccos-shell-game` | Raccoon Shuffle, the opportunity (section 7) |
| `bountiful-ranger-station` | Bountiful Ranger Station (it used the Abandoned one's) |
| `cocoa-counter` | Cocoa Counter |
| `raccoon-cards` | Raccoon Cards |
| `trail-blocked--chop` | Trail Blocked!, the fallen tree |
| `trail-blocked--rockslide` | Trail Blocked!, the rockslide |
| `trail-blocked--river` | Trail Blocked!, the flood |
| `trail-blocked--animals` | Trail Blocked!, the animals |
| `sketchy-bridge` | Sketchy Bridge |

**What to change:**
- Add the 15 keys to `POSTER_KEYS`. The test that checks the list against the folder covers them.
- Drop `art: false` from Leaf Search, Beach Glass, Ember Watch, Raccoon Shuffle (the opportunity), Raccoon Cards and Cocoa Counter.
- Bountiful Ranger Station's `artFile` stays for anything that reads it, but its poster is its own now. `posterKeyOf` already prefers the card's own.

**Still with no poster:** Blisters, Upset Stomach, Splinter and The Woods Monster show "POSTER COMING SOON". These 26 still use their older card art:
- Thirsty Trail, Heavy Pack, Sunburn, Fox with a Specific Taste, Tummy Rumbling, Tourist Trap, Black Cat;
- Rolled Ankle, Cold Snap, Allergy Season, Bug Bites, Crow Collector, Frozen Fingers, Lost Map;
- Leeches, Stampede!, Fallen Branch, Predator's Den, Snake Salesman, Hikers Exchange;
- Old Trail Sign, Old Firewatch Tower, Ruins, Predator Bait, Hungry Animals, Raccoon Friend.


---

## 9. Sounds

Wyatt sent 17 recordings (Pixabay). Claude cut them into 11 of the 24 silent sounds. `tools/audio/dec21_sounds.py` makes them with `render.py`'s own levels from trimmed clips in `tools/audio/rec/`. Its comments say which part of which recording each uses.

| Id | Files | Level | From |
| --- | --- | --- | --- |
| `shop.whirr` | `shop-whirr` | soft | electric motor whir, its spin-up (0.9 s) |
| `station.rattle` | `station-rattle-1`, `-2` | normal | old wooden door's two rattles, each with the door creak behind it |
| `station.boo` | `station-boo` | loud | opening door, then the ghost sound |
| `leafRaker.rake` | `leafRaker-rake-1` to `-3` | soft | the two leaf rustles and a cut of the long leaves recording |
| `pileJump.leafLand` | `pileJump-leafLand-1`, `-2` | normal | two crunches from leaves crunching |
| `berryPatch.honeyDrop` | `berryPatch-honeyDrop` | normal | slime impact |
| `dodge.burn` | `dodge-burn` | normal | sizzle (0.7 s) |
| `night.raccoons` | `night-raccoons` | loud | metal pots rattling (2 s) |
| `night.raccoonGang` | `night-raccoonGang` | loud | the pots, longer and a little faster |
| `night.coyotes` | `night-coyotes` | loud | coyote howl and barks (6 s) |
| `night.hyenas` | `night-hyenas-1`, `-2` | loud | the two hyena laughs |

**What to change:**
- Copy the `.ogg` and `.mp3` files to `public/assets/audio/sfx/`.
- In `manifest.json`, set each id's `files` and `status: "made"`. The bus and the rest stay.
- `docs/design/33-sound-list.md`: those 11 rows say "Made (Wyatt's recording, Dec 21)".
- `tools/audio/rec/CREDITS.md`: add the 17 recordings, each with what it's used for.
- `tools/audio/README.md`: one line about `dec21_sounds.py`.

**Still silent (13):**
- `train.grab`, `berryPatch.nom`, `leafSearch.wave`, `mg.dodge.sunSpot`, `night.foxes`;
- `voice.man.cheer`, `voice.woman.cheer`;
- `voice.dog.cheer`, `voice.dog.oof`, `voice.dog.yawn`;
- `voice.cat.cheer`, `voice.cat.oof`, `voice.cat.yawn`.

The package's `sounds-alternates/` has the two other motors cut the same way, for Wyatt to compare. They're not for the repo.

---

## 10. Spec 76: the trait icon fallback is dropped

Wyatt: the trait icons are fine as they are.

- `dec21-gallery` leaves out §5.4's `stepIcon` name fallback and the two hand spellings, and the test for them.
- Every trait keeps the icon it shows today.
- The Art gallery's TRAITS section is otherwise as spec 76 says.

---

## 11. Saves and versions

These follow spec 76's (SAVE 70, PASS 7).

| What | From → to | Change |
| --- | --- | --- |
| `SAVE_VERSION` | 70 → 71 | Hershal's Wise Level 4 back to 3 and old Wise III unlearned, with points back; Mitchell's chef t2/t3 unlearned, with points back; Anni's `classes` from her trees; `gone-fishin` tiles → `citro-tub` |
| `PASS_VERSION` | 7 → 8 | `citroTub` in `metGames` → `goneFishin`; Minigame Gallery settings for `citroTub` dropped |

Points go back to the party (`party.points`), as `dec9Trees` gives them back, and the trail log says so (77-game-text).

**Tests:** each migration on a made-up older save, and a round trip.

---

## 12. Mock-ups and art in this package

| File | What |
| --- | --- |
| `docs/mockups/dec21b/citro-tub.png` | A real Gone Fishin' frame turned into the tub: staves, ice, bottles in three lanes with their tags, and the four reels by depth |
| `public/assets/portraits/modern-art-erin.png`, `portraits/list/modern-art-erin.webp` | Modern Art Erin |
| `public/assets/posters/*.webp`, `posters/thumb/*.webp` | The 15 posters |
| `public/assets/audio/sfx/*` | The 11 sounds (16 files, each as `.ogg` and `.mp3`) |
| `assets/portraits/modern-art-erin.png` | Wyatt's original |
| `assets/booklet/` | For the booklet (spec 78): Wyatt's art sheet (the title and cut-outs), and the two pamphlet pages he sent on Dec 21 |
| `tools/audio/dec21_sounds.py`, `tools/audio/rec/*.mp3` | The sound recipe and its trimmed clips |
| `tools/dec21b-citro-tub-board.py` | How the mock-up was drawn |

Spec 78, §10, lists every picture the booklet wants.

---

## 13. TODO(wyatt)

- Every [bracketed] number.
- Showgirl counts passed challenges' XP only.
- We'll Split It shares with others, not Gdog.
- Art Gallery's face-up cards are kept without a flip.
- Up to Interpretation's other types are never trinkets.
- Erin keeps the title "Modern Art".
- Citro Tub's bottle odds and condition amounts.
- Raccoon Shuffle's opportunity has no Rocco.
