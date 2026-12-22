# 81: The booklet, second edition (Dec 21, part 6)

Wyatt (Dec 21, late evening), after reading the booklet in the game:
- "Make the contents page the same size as the other pages, or use a different animation to and from it." (He picked **the same size**.)
- "Much more visuals." Then a list for every page, in section 7 below.
- "Art around the pages: bigger, sometimes coming onto the page, some moving slowly or rotating."
- "Morale isn't explained anywhere." (He picked **its own page**.)
- "Looking through the booklet, I'm assuming a lot of your plans for the book didn't actually get put in the build yet … some even vary from your mock-up, like the Black Diamond page."
- Art sheet 4, "to fill blank pages like crafting".
- And his own rewrite of the booklet's words, in the booklet text Doc.

**What's in it:**

| # | What | Section |
| --- | --- | --- |
| 1 | The rule this time: every page done, checked against its mock-up | 1 |
| 2 | The words: `81-booklet-text.md` (Wyatt's edits, the Morale page, 35 pages) | 2 |
| 3 | The contents page, the same size as every page | 3 |
| 4 | The art: bigger, on the page, out from behind it, some moving; sheet 4's 14 pieces | 4 |
| 5 | The page layouts, the heading icons and the new numbers | 5 |
| 6 | The booklet's map: the game's own map view, simplified | 6 |
| 7 | Every page's demo | 7 |
| 8 | The backdrop, as in the mock-ups | 8 |
| 9 | The phone | 9 |
| 10 | The contact sheet (a dev page of all 35 pages) | 10 |
| 11 | Tests | 11 |
| 12 | Branches | 12 |

**It needs specs 79 and 80 first:**
- spec 79's five new biome pictures, for the Biomes demo;
- spec 80's side land (80, section 1.5), for section 6;
- spec 80's level costs, which the Skill Trails page states.

No save or pass changes. Everything in a demo is thrown away when its page closes, as before (spec 78, section 6).

**Mock-ups** are in `mockups/` (they go to `docs/mockups/dec21e/`):
- `booklet2-contents.png`
- `booklet2-bars.png`
- `booklet2-morale.png`
- `booklet2-movement.png`
- `booklet2-crafting.png`
- `booklet2-meet-hikers.png`
- `booklet2-classes.png`

Black Diamond's target is the **first** mock-up, `docs/mockups/dec21b/booklet-black-diamond.png`, which is already in the repo.

Rules marked **(Claude's call)** go in the PR's list.

---

## 1. The rule this time

Spec 78 let 14 of its 25 demos come "in a follow-up". None came, so 14 pages showed only words. Some pages also drifted from their mock-ups:
- **Black Diamond:**
  - the moon is missing;
  - the sign is above the page instead of over its corner;
  - the cat is off the page;
  - the list is split into two columns.
- **Movement and the Action Wheel:** they show plain hexes on a dark board instead of the map.
- **Meet the Hikers:** the card is small.
- **The backdrop:** its pines are faint.

So:
1. **Every demo in section 7 is built in this update's three PRs** (section 12). None is left for later.
2. **A test lists them:** every page whose `demo` is set has a built demo in `BOOK_DEMOS` (section 11). It goes in with the last PR.
3. **Each PR's description has a screenshot of every page it touched,** from the contact sheet (section 10). Where a page has a mock-up, the screenshot sits beside it.
4. **If something in this spec can't be done as written,** say so in the PR and show what was done instead. Don't quietly do less.

---

## 2. The words

**`81-booklet-text.md`** replaces `78-booklet-text.md` as the source of `src/content/booklet/pages.ts`. Copy its words over exactly. The file's header lists what changed:
- **Wyatt's own rewrites** on pages 2, 3, 5, 7, 10, 11, 13, 14, 17, 18 and 21.
- **A new page 4, Morale** (`morale`), in the **How to Play & Movement** part. Every page after it moves up one: 35 pages. The contents and the page counter follow by themselves (they're made from `BOOK_PAGES`).
- **Presents are gone** from Item Types, and from its demo.
- **Skill Trails says what a level costs**, from spec 80's `levelByTier`.
- **Every page's Demo line** names its demo from section 7.
- **New tokens** (`luck.*`, `hungry.luck`, `night.*Morale`, `trails.levelUp*`), at the end of the file. Section 5.2 says where each comes from.
- **Heading icons** on pages 11 and 32: section 5.3.

**Docs:** copy `81-booklet-text.md` to `docs/design/`. In `78-booklet-text.md`, add one line at the top: `Replaced by 81-booklet-text.md (Dec 21).`

---

## 3. The contents page, the same size

Wyatt picked: **the contents is the same size as every page.** Mock-up: `booklet2-contents.png`.
- **Its panel is `PANEL`** (1180 × 720 at the same place). `CONTENTS_PANEL` goes, and so does the contents' own branch in `panelBox`. Every flip to and from it is now a normal flip.
- **Its tab row** (58 tall) is the dark green header: `CONTENTS` on the left, `YOUR WILDERNESS GUIDE` small on the right, in `#2F3B35`.
- **The cover is now on the page**, in its left 40%:
  - the wordmark, 470 tall;
  - the signpost below it, its post running off the page's bottom edge, with `A game made for Mom` on its board;
  - the sunburst behind them, inside the panel only (clipped to it).
- **The right 60%:** the two short paragraphs, then the four section boxes, two by two. Same look and links as now.
- **On a phone:** the same, at the phone page's size. The cover is in the left 34% of the page, and the four boxes scroll in the rest. The wordmark is the only cover art there, with no signpost.

---

## 4. The art

### 4.1 What changes

Wyatt: "bigger, sometimes coming onto the page, some moving slowly or rotating."

`ArtPlace` (`src/content/booklet/sections.ts`) gets three new kinds of place and a motion:

```ts
export interface ArtPlace {
  art: BookArtId;
  /** Where (section 4.2). */
  at: ArtCorner | 'on' | 'edge';
  size: number;       // height in stage px
  shift?: number;     // corners and sides, as now
  label?: string;
  /** 'on': where its feet stand, in the panel's px (0,0 = the panel's top left). */
  x?: number;
  y?: number;
  /** 'edge': which edge it comes out from behind, and how far down or along it. */
  side?: 'left' | 'right' | 'top' | 'bottom';
  along?: number;
  /** Turned, in degrees. */
  rotate?: number;
  /** Mirrored left to right (before it's turned). */
  flip?: boolean;
  /** A slow loop (section 4.3). */
  motion?: 'bob' | 'sway' | 'spin' | 'drift' | 'breathe';
}
```

### 4.2 The places

- **Corners and sides** (`topLeft` … `right`): as now, around the page.
- **`on`:** on the page itself, in a free part of it: the bottom of a short words column, or beside a list. Its feet stand at (`x`, `y`) in the panel. It draws above the cream and below the words and the demo.
  - It must not cover a word or the demo. The contact sheet (section 10) is the check. If a page's words grow into it, move the art, and say so in the PR.
  - `reserveFor` keeps working for bottom corners. It ignores `on` art: the numbers in section 4.4 already leave room.
- **`edge`:** the cut-out comes out from **behind** the page's edge, as if the page were holding it. About a third of it is tucked under the panel: its cut end (a wrist, a post) is hidden.
  - It draws **below** the panel. `along` is how far down the edge, in panel px.
  - The hand with the water bottle on Bars is the first. It comes out of the right edge, tilted.

### 4.3 The motions

Slow and small, so they read as alive, not busy. CSS keyframes in `Booklet.module.css`:

| Motion | What it does | One loop |
| --- | --- | --- |
| `bob` | up 8 px and back | 4.5 s, ease in-out |
| `sway` | turns −2.5° to +2.5° about its feet | 6 s |
| `spin` | a full turn | 60 s, linear |
| `drift` | sideways ±12 px | 9 s |
| `breathe` | grows 3% and back | 4 s |

- Each piece starts its loop at its own point (a delay from a hash of its name), so pieces never move in step.
- **Reduced motion** (`prefers-reduced-motion`, or the game's own setting): no motion.
- Not on a phone, where the art is hidden anyway (section 9).

### 4.4 Every page's art

Sizes are the **height** in stage px. `on` positions are the art's feet in panel px (the panel is 1180 × 720; its tab row is the top 58).

**A rule the mock-ups found:** on a wordy page, a big piece in a bottom corner covers the last lines of words. There, use the side **below the arrows** instead (`left` or `right`, shift 330 to 345). That's why Bars, Morale, Movement and Crafting do.

The **(new)** pieces are from Wyatt's sheet 4 (section 4.5). The table sets the art for every page, **in place of** what `pages.ts` has now.

| # | Page | Art |
| --- | --- | --- |
| 1 | Contents | `wordmark` on 470 · `signpost` on 330 (with its label) (section 3) |
| 2 | How to Play | `bear` bottomRight 240 |
| 3 | Bars and Injuries | `water-bottle` **edge** right, along 190, 260, flip, rotate −20, `bob` (the hand reaches out from behind the page's right edge, above the › arrow) · `injured-kid` **(new)** left 190, shift 340 |
| 4 | Morale | `smug-dog` **(new)** topRight 180, `sway` · `grumpy-dog` **(new)** left 190, shift 340 |
| 5 | Movement | `boots` left 170, shift 345 · `map-bright` topLeft 175, rotate −7, `sway` |
| 6 | Special Tiles | `fire-tower` left 340 · `map-compass` topRight 165, `bob` |
| 7 | Nodes and Abundance | `pines` bottomLeft 250 · `rock` bottomLeft 125, shift 200 |
| 8 | The Action Wheel | `hiker-woman` bottomRight 340 (as in its first mock-up) |
| 9 | Scavenge and Tend | `forager` **(new)** on x 470, y 690, 250 · `produce-bag` **(new)** bottomLeft 165, `bob` |
| 10 | Crafting | `woodworker` **(new)** left 230, shift 330 · `seamstress` **(new)** topRight 190 · `camp-stove-green` bottomRight 150 |
| 11 | Rest and the Fire | `sleeping-woman` **(new)** on x 960, y 330, 230, `breathe` · `campfire-friends` **(new)** on x 930, y 690, 290 · `campfire` bottomRight 190, `breathe` · `cat-lying` topLeft 125 |
| 12 | Your Pack | `backpack` bottomLeft 220 (moved from Scavenge) · `walkie-hand` right 270 |
| 13 | Item Types | `thermos` left 270 · `tent` bottomLeft 190 · `chef` **(new)** topRight 200 |
| 14 | Day and Night | `moon` topRight 175, `bob` · `raccoon` bottomLeft 175 |
| 15 | The Summit | `summit-climber` topLeft 195 · `trophy` bottomRight 240, `sway` |
| 16 | Ranger Stations and Caps | `ranger-hat` right 330 · `acorn-cap` topLeft 125, `spin` |
| 17 | Challenges | `osprey` topRight 195, `bob` · `cat-thumbs-down` left 260 |
| 18 | Opportunities | `cat-thumbs-up` **(new)** left 260 · `dice` bottomLeft 150, `sway` · `cards` bottomLeft 165, shift 180 |
| 19 | Weather | `rain-cloud` topLeft 160, `drift` · `wind-cloud` topRight 150, `drift` · `snowflake` left 170, `spin` · `sun` right 190, `spin` |
| 20 | Biomes | `moose` bottomLeft 230 · `peak-flag` topRight 185 |
| 21 | Meet the Hikers | `samoyed-standing` bottomRight 280 · `cat-tabby` bottomLeft 230 · `teddy-bear` bottomLeft 175, shift 230 |
| 22 | Traits and Abilities | `coyote` left 300 |
| 23 | Classes | none: the demo fills the page's right side |
| 24 | Leveling Up | `climber` right 350 · `ribbon` topLeft 165, `sway` |
| 25 | Skill Trails | `peak-small-flag` topRight 185 |
| 26 | Unlocking Hikers | `key-unlock` topLeft 145, `sway` · `padlock` left 215 · `cat-in-box` **(new)** bottomLeft 210 |
| 27 | Starting a Hike | `map-topo` topLeft 170, rotate −6 · `compass` bottomRight 200, `sway` |
| 28 | Difficulties | `cat-man` bottomRight 210 · `doge-shades` **(new)** bottomLeft 210 |
| 29 | Hiker Select | `hiker-poles` left 270 · `samoyed-sitting` bottomLeft 175 |
| 30 | The Resource Slots | `slot-777` bottomRight 250 |
| 31 | Black Diamond | **As its mock-up** (`dec21b/booklet-black-diamond.png`): `moon` topLeft 115 (over the top left, above the tabs) · `black-diamond-sign` **edge** left, along 600, 190 (its post behind the page's bottom-left corner) · `cat-shocked` on x 900, y 330, 175, rotate −6 · `wolf` bottomRight 215 |
| 32 | Special Modes | `walkie-orange` right 300, `sway` · `walkie-hand` bottomLeft 215 |
| 33 | The Team Builder | `ranger-1`, `ranger-2`, `ranger-3` bottomLeft 300, shifts 0, 80, 160 |
| 34 | Settings | `lantern` bottomRight 220, `sway` |
| 35 | Happy Trails! | `signpost` bottomLeft 270 (label `Made by Wyatt`) · `campfire` bottomLeft 150, shift 300 · `bear` bottomRight 165, shift 260 · `moose` bottomRight 200 · `cat-shades` **(new)** topRight 190 |

**Black Diamond's list:** one column, beside the cat, as in its mock-up. The two-column rule for long lists (spec 78, section 4.3) goes.

### 4.5 Sheet 4's art

Wyatt's fourth sheet (`assets/booklet/art-sheet-4.png`) is cut into 14 pieces:
- **Originals:** `assets/booklet/cutouts/*.png` → `assets/booklet/cutouts/` in the repo.
- **For the game:** `booklet-art/webp/*.webp` (at most 640 px on the long side) → `public/assets/booklet/`.

| Name | What | Page |
| --- | --- | --- |
| `injured-kid` | A kid with a leg in a cast | Bars and Injuries |
| `smug-dog` | A pleased dog with a red collar | Morale (high) |
| `grumpy-dog` | A scowling white dog | Morale (low) |
| `forager` | A woman picking plants | Scavenge and Tend |
| `produce-bag` | A string bag of vegetables | Scavenge and Tend |
| `woodworker` | A man carving at a bench | Crafting |
| `seamstress` | A woman sewing, with a machine | Crafting |
| `chef` | A cook at a stove | Item Types (by Food) |
| `sleeping-woman` | A woman asleep on a pillow | Rest and the Fire (by Sleep) |
| `campfire-friends` | Two friends at a campfire | Rest and the Fire (by Sit by the Fire) |
| `cat-thumbs-up` | A cat giving a thumbs up | Opportunities (it answers Challenges' thumbs-down cat) |
| `cat-in-box` | A cat in a cardboard box | Unlocking Hikers (by Hiker packs) |
| `doge-shades` | A dog in sunglasses | Difficulties |
| `cat-shades` | A cat in sunglasses | The back cover |

**`art.ts`:** add the 14 to `BOOK_ART_SIZES`. Their sizes are the webp files'; the test that matches the list to the folder catches a slip.

**Still wanted:** add this list to `docs/design/81-booklet-second-edition.md` too. Wyatt sends any he likes, and a later update places them:
- a hiker with binoculars (Special Tiles, by the Overlook);
- a calendar page (Special Modes, by the Daily);
- two people sharing one phone (Pass and Play);
- a ranger behind a counter (Ranger Stations);
- an owl (Day and Night);
- someone with an umbrella (Weather);
- a cheering hiker (Leveling Up).

---

## 5. Layouts, heading icons, numbers

### 5.1 Pages needn't look the same

Wyatt: "pages needn't look the same." A page picks one of these layouts (`layout` in `BookPage`, default `split`):

| Layout | What | Pages |
| --- | --- | --- |
| `split` | words 52% on the left, the TRY IT box on the right (as now) | most |
| `wide` | words 42%, a wider TRY IT box | Movement, The Action Wheel, Crafting, Your Pack, Skill Trails, Hiker Select |
| `words` | no TRY IT box: the words take the left 60%, with icons by their headings; the right 40% is free for `on` art | Rest and the Fire, Special Modes, Black Diamond |
| `cover` | the contents (section 3) | Contents |

### 5.2 New numbers (`numbers.ts`)

| Token | Today | From |
| --- | --- | --- |
| `luck.atZero` | −2 | `BALANCE.luck.fromMorale.atZero`, shown with a real minus sign (−) |
| `luck.atTen` | 2 | `BALANCE.luck.fromMorale.atTen` |
| `luck.evenAt` | 5 | the Morale where `moraleLuck` gives 0 |
| `hungry.luck` | 1 | `BALANCE.thresholdEffects.hungry.luck` |
| `night.lowMorale` | 5 | the larger `atMost` in `BALANCE.nightEvents.chance.lowMorale` |
| `night.veryLowMorale` | 2 | the smaller `atMost` there |
| `trails.levelUpOne` … `Four` | 1, 2, 3, 4 | `BALANCE.trails.cost.levelByTier` (spec 80) |

### 5.3 Heading icons

A `####` heading may start with an icon token:
- `{wheel:<WheelId>}`: the action wheel's own button for that action (the wheel's look, at 40 px, with its cost badge), from `src/ui/game/wheel.ts`.
- `{mode:<MenuIconName>}`: the menu's own icon (`MenuIcon`, 30 px).

A tap on a `{wheel:…}` icon shows its `DOES` line under the heading, as the Action Wheel demo does. A tap on a `{mode:…}` icon lights its section. `bookText.ts` parses them. An unknown id is a test failure, not a blank.

---

## 6. The booklet's map: the game's own map view, simplified

Wyatt: Movement should be "an exact simplified replica of the in-game view". The same goes for every demo that shows a bit of trail: Movement, The Action Wheel and Day and Night.

**New: `demos/BookBoard.tsx`.** It draws a demo's little section the way the hike does, in a fixed frame:
- **The land:** the real Illustrated land for the demo's own section: `mapGeometry` → `landInput`, then **`useSideLand`** (spec 80, section 1.5), then `LandCanvas`. Never `useLand`: that would throw away the land of a hike that's open behind the booklet.
- **Its scale:** `landScale() × [0.6]` (`TODO(wyatt)`).
- **On top:** the map's own illustrated `MapTile`s (the dark glass), `TrailLines` with `illustrated`, `HikerTokens`, the reach ring and gold reach lines (`reachRing`, `reachLine`), and the night pools at night.
- **Classic:** while the land is drawing, if it fails, or when the device's Map style is Classic, it draws the Classic map, as the hike does (`shownMapStyle`).
- **One land for all three demos** **(Claude's call):** Movement, the Action Wheel and Day and Night use the same 7-tile section from `demoState.ts`, so one land is drawn once a session and kept in the side land's cache.
  - The section: a trailhead, a fork, one line of each kind (normal, paved, steep, muddy, rough), a Challenge tile, a Campsite and the Cap node.
  - The land is drawn when the booklet opens, so it's ready by the time anyone turns to page 5.
- **The camera** is fixed per demo: a `zoom` and `centre`, set in the demo. Nothing pans. `MapView`'s camera store is never touched.

---

## 7. Every page's demo

The prompt (the line above a demo) is in quotes. **(new)** marks a demo built in this update. **(redo)** marks one that changes.

Every demo follows spec 78's rules (section 6): its own `GameState` from `demoState.ts`, changed only through `applyAction`, real components, and nothing kept.

### Gameplay

**2 · How to Play: `day` (new).** "End the phase with the button, or let everyone act."
- The top bar's real `DayBar` (day and phase).
- Three hikers' real frames (Mom, Wyatt, Finn), each with an **ACT** chip under it. ACT marks that hiker acted: the frame dims, as in a hike.
- **END MORNING**: the turn panel's real `EndButton`, at the box's bottom right, as in a hike.
- When all three have acted, the real `NextStepButton` (the big gold button) shows.
- Either button moves to the next phase (`endPhase`). After Night, it's the next morning.
- The demo's state has night events off (Custom's `noNightEvents` rule) and earns no XP, so ending the night does nothing else.
- **RESET**.

**3 · Bars and Injuries: `bars` (new).** "Raise and lower Wyatt's bars. Watch what happens." Mock-up: `booklet2-bars.png`.
- Wyatt's real party frame, opened (`▾`), so his conditions and injury diamonds show.
- **Beside each bar:** − and +, one point a tap.
  - Each tap goes through a demo-only debug op that calls the engine's own `changeStat`, so its rules run: thresholds, and an injury at 0.
  - Not the debug panel's `setStats`, which only clamps.
- **Under the frame, a line for where he is now**, from the engine's own checks:
  - `Fatigued: scavenging deals 2 cards greyed.`
  - `Exhausted: he can only sleep.`
  - `Hungry: −1 Luck.`
  - `Famished: he can't move or scavenge.`
  - `Fine.` when none apply.
- **At 0 Energy or Appetite:** the real injury flash (if Settings' Injury flash is on) and a new diamond. The bars lift to 5, as the engine does, and the line says `Injury! Bars below 5 go back up to 5.`
- **The pass-out count:** `1 of 2 injuries (Medium)`, from the level's own limit (spec 82 makes it 2 on Medium). At the limit, he's passed out, and the frame shows it.
- **RESET**.

**4 · Morale: `morale` (new).** "Raise and lower Wyatt's Morale." Mock-up: `booklet2-morale.png`.
- Wyatt's real Morale `StatBar`, with − and +.
- **Under it, live from the engine:**
  - **Luck:** `moraleLuck(m)`, shown `+1.2` or `−0.8`, with the frame's real High or Low Morale chip.
  - **Empty cards:** `about 1 in 20` at full Abundance: the engine's empty chance with this Luck (`BALANCE.abundance.emptyChance`).
  - **Craft Quality:** the five Quality odds as five little bars (`BALANCE.items.quality` and its `luckStep`).
  - **Night events:** `+10 points to be found` at 5 or less, and `+20` at 2 or less. `—` above that.
- **His morale type** (Wyatt's, as `MoraleTypeMark`) with its `+1` and `−1` rule (`moraleRule`).
- **RESET**.

**5 · Movement: `move` (redo).** "Drag Wyatt to a tile, or tap him." Mock-up: `booklet2-movement.png`. Layout `wide`.
- **Changed in spec 83, section 1:** Wyatt's "arrows" were the game's drag arrow, not hint arrows. The gold arrows are gone; the demo moves as a hike does.
- **The board is `BookBoard`** (section 6): Wyatt at the trailhead, and his frame in the board's free corner, as now.
- **Arrows:** each tile he can reach shows the game's reach ring and gold reach line, and a small gold **arrow** on the line, pointing the way.
  - The game has no arrows; they're the booklet's hint, as Wyatt asked.
  - The arrow sits at the line's middle (`pathMiddle`), with a slow `bob`.
- **Tap an arrow (or its tile):** the real `ActionWheel` opens around Wyatt with **only Move** in it, its badge showing the step's cost (`moveCost`). Every other button is hidden.
  - Press **Move**: Wyatt walks the line (the map's own walk), the frame's bars drop, and the line takes his color.
  - Dragging the token onto a tile still works, with the game's move pop-up, as now.
- **Buttons:** **NIGHT** (as now), **MOVE ALL** and **RESET**.
  - **MOVE ALL** puts Mom, Finn and Ellie on Wyatt's tile. The wheel then has **Move** and **Move All**. Move All brings them along, and the frame shows the extra Appetite.
  - The button turns into **ALONE**, which takes them off again.
- A line's kind shows on the line, as in the game (`LineBadges`).

**6 · Special Tiles: `tiles`.** As now. The Extreme tile shows spec 80's three swords.

**7 · Nodes and Abundance: `abundance` (new).** "Tap a node. Drag the Abundance bar."
- **The five node icons in a row:** Forest, River, Wildlife, Mountain and Cap, the map's own node badges, big.
  - A tap shows what it gives: the resource faces it can deal (`Face` from `CraftWindow.tsx`, or the scavenge cards' faces), with their names.
  - For the Cap node: `Acorn caps are likelier here.`
- **The top bar's real `AbundanceBar`,** big. Drag it, or press − and +, from 0 to 20.
- **Under it, one line:** the level's name, and how many cards come up Empty there.
  - Example: `Good: about 1 card in 7 comes up Empty.`
  - **The figure is live** from the engine's empty chance at that exact Abundance, with Luck 0 (`BALANCE.abundance.emptyChance`). Round it to the nearest `1 in N`; at 0, it's `2 in 5`. Today that's 1 in 20 at 20, 1 in 7 at 15, about 1 in 4 at 10, and about 1 in 3 at 5.
  - **The names** are Claude's **(Claude's call)**:

    | Abundance | Name |
    | --- | --- |
    | 16 to 20 | Plenty |
    | 11 to 15 | Good |
    | 6 to 10 | Thinning |
    | 1 to 5 | Scarce |
    | 0 | Picked clean |

- **SCAVENGE (−1), TEND (+2), NIGHT (+1)** move the bar as they do in a hike, as spec 78 had it.
- **RESET**.

**8 · The Action Wheel: `wheel` (redo).** As now, but the board is `BookBoard` (section 6), and the wheel opens over the real map, as in its first mock-up. Layout `wide`.

**9 · Scavenge and Tend: `scavenge` (redo).** "Pick what's on Wyatt's tile, then open the window."
- **Node chips:** Forest, River, Wildlife, Mountain and Cap, with the node icons. Tap to put one on Wyatt's tile or take it off. At least one stays on.
- **OPEN THE SCAVENGE WINDOW:** big. It fills the box's width, 64 px tall, in the section's color. It opens the real `ScavengeWindow` with those nodes.
- **Afterwards:** `Wyatt kept the Pine Cone.` (the real resource), with **AGAIN**.
- The forager cut-out stands on the page beside the words (section 4.4).

**10 · Crafting: `craft` (new).** "Tap a recipe." Mock-up: `booklet2-crafting.png`. Layout `wide`.
- **Five recipe cards,** one for each type you craft: Tool, Clothes, Food, Shelter and Trinket, at Tier I. Each is the Recipe Book's own entry for that type's basic recipe (`generalRecipe(type, 1)`): its type, and its parts as resource icons (`PartIcons`).
  - Today a Tier I Tool is 2 Metal or Wood and 3 from Mountain or Forest nodes. Clothes is 2 Fur or Moss and 3 from Wildlife or Forest. Food is 2 Fish, Meat or Mushroom and 2 from Forest or River. A Shelter is 3 Wood or Stone and 2 of anything. A Trinket is 5 different resources, drawn at random.
- **Tap one:** a small craft window opens over the booklet. It's the real `CraftWindow`, cut down:
  - only that recipe, with no book to browse, no Teach tab and no blueprints;
  - its bench already filled from Wyatt's resources (the demo gives him what the recipe needs).
  - Press **CRAFT**: the 9 cards are dealt face down. Flip 3, keep one: the real deal, flips and keep.
  - The item shows as its real `ItemCard`. **DONE** closes the window.
- **Under the Blueprints heading** (in the words column), three example blueprints, as the Recipe Book shows a known one: Binoculars (tool), a Rain Jacket (clothes) and Trail Mix (food) **(Claude's call: any three real items)**. A tap shows its recipe.
- **RESET** gives Wyatt his resources back.

**11 · Rest and the Fire: `rest` (new).** Layout `words`. Each heading starts with its real wheel button (section 5.3): Sleep, Keep Watch, Sit by the Fire, Abilities. A tap shows its `DOES` line. The art fills the page's right side.

**12 · Your Pack: `bag` (new).** "Use, give and drop." Layout `wide`.
- **Wyatt's real bag and worn slots** (the turn panel's), his four bag slots holding a Rain Jacket, Trail Mix, a Water Bottle and a Tent. His worn slots start empty.
- **Finn's frame** beside him (on the same tile), and **one map tile** below (`MapTile`).
- **Use:** tap the jacket to wear it (it moves to Body), tap Trail Mix to eat a bite (Appetite up, a bite gone), tap the Tent to set it up on the tile. All through the real actions.
- **Give:** drag an item onto Finn's frame. It's his now; his frame shows it.
- **Drop:** drag an item onto the tile, then press **DROP**. It lies on the tile.
- A line under the frames says what just happened, in the game's own words (the log line).
- **RESET**.

**13 · Item Types: `items` (redo).** No Present: six cards (tool, clothes, food, drink, shelter, trinket).
- A tap turns a card over (as now).
- **Pointing at a card** (or pressing and holding it on a phone) shows the game's big preview: the booklet sits inside the game's `PreviewLayer`, and each card is `Previewable`, as in a hike.

**14 · Day and Night: `phases` (new).** "Change the time of day, then open a trailcam."
- **`BookBoard`** with the party on it.
  - **MORNING**, **AFTERNOON** and **NIGHT** change the phase, with the map's real light, night pools and fires.
  - At night, the wheel ring shows Sleep and Keep Watch (a tap on a hiker).
- **TRAILCAM:** a row of three night-event pictures under the board: Raccoons, Foxes and Bears (`public/assets/night-events/`).
  - A tap opens the real `NightEventWindow` with a made-up event for the demo's party: who was hit and who was safe.
  - **OK** closes it.

**15 · The Summit: `score` (new).** "Two example hikes."
- **The real score board** (`SummitScreen`'s rows and grades, without its fly-ins), from a made-up finished hike.
- **A GOOD HIKE** and **A ROUGH HIKE** switch between two examples **(Claude's call: their numbers)**:
  - the good one: Easy, a high Challenges and Caps row, A overall;
  - the rough one: Hard, injuries and a hiker left behind, C−.
- Each row's grade letter is real (`hikeScore` on the made-up numbers).

**16 · Ranger Stations and Caps: `station` (new).** "Buy something, or sell something."
- **An example station's counter:** the real `Counter`, with two items, a resource bundle and a blueprint from a real station stock roll on the demo's seed.
- The **sell box**, and the party's caps (`30`).
- Buying and selling go through the real station actions on the demo's own state. Prices are real.
- **RESET**.

**17 · Challenges: `challenge`.** As now.

**18 · Opportunities: `opportunity` (new).** "Tap the card, then play a round."
- The same as Challenges, with an opportunity card: a real face-down Opportunity card on a tile.
- A tap turns it over with the real reveal.
- **PLAY A ROUND** opens Hiker Dice in its demo mode: no stakes, then back to the page.

**19 · Weather: `weather` (new).** "Tap a weather."
- **The five weathers in a row,** each with the game's real `WeatherIcon` (about 90 px), its name under it, and its one line under that: Clear `Nothing changes.`, Rain `More River resources.`, and so on.
- A tap opens the forecast pop-up's look for that weather (the top bar's).

**20 · Biomes: `biomes` (new).** "Tap a box to see another biome."
- **Three boxes side by side:** BIOME 1, BIOME 2 and BIOME 3.
- Each shows its biome's map picture (the menu's stills in `public/assets/menu/maps/`), cropped to the box, with the biome's name under it.
- **A tap moves that box to the next biome of its row:**
  - Biome 1: Meadow → Oregon Coast → High Desert → Lake Country, then round again;
  - Biome 2: Boreal Forest → Marshland → Painted Hills → Autumn Hardwoods;
  - Biome 3: Alpine → Lava Lands → Glacier Fields.
  - The rows come from the game's biome rows, not a list in the demo.
- A small **BLACK DIAMOND** chip under the boxes shows the Nightmare Lands' picture in all three boxes while it's held **(Claude's call)**.

### Hikers

**21 · Meet the Hikers: `card` (redo).** "Tap the card to lift it, then tap a side." Mock-up: `booklet2-meet-hikers.png`.
- **Big:** the card fills its box's height (Hiker Select's own card, scaled up, never down from 1). Today it's a quarter of that.
- **It opens on the hiker's side,** with **two callout lines**:
  - from the page's **FAMILIES** heading to the card's family icon (top left of the portrait);
  - from **MORALE TYPES** to the card's morale ribbon (`MoralePill`).
  - The lines are thin and dark, with a dot at each end, drawn over the page in one SVG layer. Their ends are measured from the real heading and card parts, so they hold as the page lays out.
  - They fade while the card is lifted or turned, and come back when it's put down.
- Then it lifts and turns as now. **MOM**, **FINN** and **PEARL** switch hikers, as now.

**22 · Traits and Abilities: `traits` (new).** "Tap a trait to read it."
- Four real trait badges, as the Art gallery shows them (`TraitBadge`, with its hover words, `TraitHover`):
  - two that **just work**: Wyatt's starting trait and Mom's;
  - one **switch**: Finn's Leash Puller, whose switch works;
  - one **ability**: Ellie's Singer.
- A tap shows its real words under the row, with a tag: `JUST WORKS`, `SWITCH` or `ABILITY`.
- If there's room, add a fifth and sixth of the kinds above **(Claude's call)**.

**23 · Classes: `classes` (redo).** Mock-up: `booklet2-classes.png`.
- **Each chip has its class icon** (`CLASS_GLYPHS`, as Hiker Select's class rows show them), filled in the class color, with the name in cream.
- **A Locked hiker** is a black silhouette (`silhouetteFor`, as the Locked card) named `?`, not dimmed.
- The rest as now: tap a class for its line and who has it.
- **It opens with Scout picked** **(Claude's call)**, so the box is never empty.

**24 · Leveling Up: `levelup` (new).** "Pick a level, then watch it."
- **LEVEL 1** to **LEVEL 5**: chips for the level the party is reaching. A tap plays the real level-up (`LevelUpScreen`'s look, in the box) and its points reel (`LevelReel`), with that level's real odds, then the reel's landing.
- Nothing is kept. **AGAIN** plays the same level again.

**25 · Skill Trails: `trails` (new).** "Spend Finn's points. Tap LABELS to hide the lines." Layout `wide`.
- **Finn's real Skill Trails** (`TrailsBody`), with 6 points and party level 6, in the demo only. Learning and leveling work, at the real costs (spec 80).
- **Callouts:** labels around it, each with a thin line to the part it names:
  - `PATH` → a path's column;
  - `TIER` → a tier's row;
  - `STEP` → a step's badge;
  - `LEVEL` → its level dots;
  - `POINTS` → the points left;
  - `NEXT` → a step that's ready.
- **LABELS** turns the lines on and off. **RESET**.

**26 · Unlocking Hikers: `unlock` (new).** "Open the pack, or unlock Duke."
- **Left:** a hiker pack: the shop's pack art (`public/assets/shop/packs/`). **OPEN** plays the real pack opening (`PackRip`) and shows a made-up result: a hiker's card.
- **Right:** Duke's real Locked card. **UNLOCK** plays the real unlock, and the card opens.
- Nothing is kept. The pass doesn't change. **RESET**.

### Getting Started

**27 · Starting a Hike: `pass` (new).** "Tap a step."
- The menu's real trail pass, the active pass's look, with its **3 slots** under it (two empty, one with a made-up hike).
- **Then the five steps of setting out, as a row of small pictures:**
  1. the Modes window's Standard row icon;
  2. a slot;
  3. a level card (Medium);
  4. a hiker card;
  5. the slot machine.
- A tap lights a step and its line in the words.

**28 · Difficulties: `levels` (redo).**
- **It opens with Easy picked,** so the box is never empty.
- **NORMAL** and **FULL** switch the hike's length for Easy and Medium. The facts follow (`levelFacts`).
- Black Diamond's lock line as now.

**29 · Hiker Select: `select` (new).** "Drag a hiker into a spot, or tap one." Layout `wide`.
- Four real hiker cards and two party spots, with drag, tap and × working as in Hiker Select. That's spec 78's plan.

**30 · The Resource Slots: `slots` (new).** "Spin a reel."
- One item reel and one resource reel from the real packing machine (`ReelStrip`), with **SPIN**. Nothing is kept.
- That's spec 78's plan. If the reels can't run apart from the packing screen, say so in the PR.

**31 · Black Diamond:** no demo. **Make it match its first mock-up** (`dec21b/booklet-black-diamond.png`):
- the moon top left;
- the sign over the bottom-left corner;
- the shocked cat on the page beside the list;
- the wolf bottom right;
- the list in one column.

**32 · Special Modes: `modes` (new).** Layout `words`. Each heading starts with the menu's own icon for its mode (section 5.3): `daily`, `custom`, `multi`, `endless`. A tap lights that section.

### Advanced

**33 · The Team Builder: `builder`.** As now.

**34 · Settings: `settings`.** As now.

**35 · Happy Trails!** The back cover, with its new art.

---

## 8. The backdrop, as in the mock-ups

The pines are faint and low because each half draws the whole picture at `cover`, top-aligned. The picture's top 40% is empty sky, so only its very bottom shows.

As the mock-ups did it:
- **One layer** across the whole width: `background: url(…/239-forest-misty.webp) center bottom / cover`, 62% tall, `opacity: .85`, with the same top fade.
- **A second, mirrored layer** from 45% to the right edge, `opacity: .7`, fading out to the right.

Check it against `docs/mockups/dec21b/booklet-movement.png`'s backdrop.

---

## 9. The phone

- **The art** stays hidden on a phone (spec 78, section 4.4), except on the contents and the back cover.
- **The layouts:**
  - `wide` is `split` on a phone (words 55%, demo 45%).
  - `words` pages show their heading icons; the `on` art is hidden.
- **A demo that doesn't fit its phone box** shows its first frame, still, with a **TRY IT ⤢** button. That opens it full-screen over the booklet, with **✕** back to the page **(Claude's call)**.
  - The demos too big for the box: Movement, The Action Wheel, Crafting, Your Pack, Skill Trails, Hiker Select, Meet the Hikers and The Summit.
  - On a phone, Meet the Hikers' callouts are inside the demo (labels by the card), not lines across the page.

---

## 10. The contact sheet

A dev-only page, **`#debug-booklet`**: all 35 pages at 1/4 size in a grid, each labeled with its number and id, on computer. A toggle shows them on phone. It renders the real pages (demos in their opening state, no motion).

It's how Wyatt, Claude Code and Claude check the booklet at a glance, and where each PR's screenshots come from (section 1).

---

## 11. Tests

- **Every page with a `demo` has a built demo in `BOOK_DEMOS`.** In the last PR (section 1).
- **Every art name** in `pages.ts` is in `BOOK_ART_SIZES`, and every webp in `public/assets/booklet/` is in the list (as now).
- **`on` and `edge` art** have their numbers (`x` and `y`; `side` and `along`).
- **Heading icon tokens** parse, and an unknown id fails.
- **The new number tokens** have their values (section 5.2).
- **35 pages,** with `morale` fourth, and the contents built from them.
- **The contents' panel is `PANEL`.**
- **`BookBoard`** asks `useSideLand`, never `useLand`. A test with a fake hike land open checks that it's untouched.
- **Each new demo:** it renders, its main tap does its thing, RESET restores the start, and nothing outside its state changes (the stores, the pass, the save).

---

## 12. Branches

Three, in order, after spec 80's two and spec 82's three:

1. **`dec21e-booklet-pages`:**
   - the words (section 2);
   - the contents (section 3);
   - the art (section 4), with sheet 4;
   - the layouts and heading icons (section 5), including Rest and Special Modes;
   - Black Diamond;
   - the backdrop (section 8);
   - the contact sheet (section 10).
2. **`dec21e-booklet-gameplay`:** `BookBoard` (section 6), and the Gameplay demos: `day`, `bars`, `morale`, `move`, `abundance`, `wheel`, `scavenge`, `craft`, `bag`, `items`, `phases`, `score`, `station`, `opportunity`, `weather` and `biomes`.
3. **`dec21e-booklet-hikers-start`:**
   - the rest: `card`, `traits`, `classes`, `levelup`, `trails`, `unlock`, `pass`, `levels`, `select` and `slots`;
   - the phone rules (section 9);
   - the test that every demo is built (section 11).

**Each:** `npm run lint`, `npx tsc -b` and `npm test` pass, and the PR has the contact sheet's screenshots of its pages (section 1).

**Docs:**
- add a row for this spec to `CLAUDE.md`'s table of design docs, like the rows for 76 and 77, ending `SAVE_VERSION 72, PASS_VERSION 8. Mock-ups in docs/mockups/dec21e/.`;
- copy this spec to `docs/design/81-booklet-second-edition.md`;
- copy `81-booklet-text.md` to `docs/design/`;
- copy the mock-ups to `docs/mockups/dec21e/`.
