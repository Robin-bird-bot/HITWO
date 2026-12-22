# 78: The Booklet, the new tutorial (Dec 21, part 3)

Wyatt's item 2 from his Dec 21 list. The game's tutorial becomes a booklet like the pamphlet that came with the card game: one page at a time, a tab on top of every page, a contents page with clickable tabs, links between sections in each section's color, and arrows that flip the page.

Every word is in `78-booklet-text.md`. Wyatt edits the words in a Claude Doc. When he sends changes back, only that file and `src/content/booklet/pages.ts` change.

| # | What | Section |
| --- | --- | --- |
| 1 | The booklet window: pages, tabs, contents, arrows, the page flip, links, CONTENTS and ✕ | 2, 3 |
| 2 | The look: Wyatt's pamphlet (cream panels, colored tabs, sunburst, halftone, misty pines, cut-outs) | 4 |
| 3 | The pages as data, with the game's own numbers filled in | 5 |
| 4 | Live demos made from real game pieces | 6 |
| 5 | The secret line about SYLLABUS on the Settings page | 7 |
| 6 | Where it opens: the menu's Tutorial row, and Settings anywhere | 8 |
| 7 | Finn's guided tutorial goes away | 9 |
| 8 | The art: 62 cut-outs from Wyatt's three sheets, and where each goes | 10 |

Wyatt's answers (Dec 21):
- **Demos:** "Real game pieces": the game's own engine, tiles, wheel and windows on tiny boards.
- **Voice:** "Wilderness guide", like his pamphlet: warm, second person, short sentences.
- **The old tutorial:** "Booklet replaces it". Tutorial opens the booklet, and Finn's guided hike goes away.
- **Order:** Gameplay, Hikers, Getting Started, Advanced, with his parts in his order.
- **Settings:** a secret line about the code SYLLABUS (spec 76, §10 added the code).
- **Art:** "have it list out any art or images it wants to include, and I'll provide that." He sent everything on the list (section 10). When you build it, add anything else you'd want to the list in your PR.

Numbers in [brackets] are first guesses: put them in `BALANCE.booklet` with `// TODO(wyatt):`. Rules marked **(Claude's call)** go in the PR's list.

Mock-ups are in `docs/mockups/dec21b/booklet-*.png` (section 11). The map and wheel in them are screenshots of a real hike. In the booklet they're live.

No save or pass changes. Package 40's version bumps are all in spec 77.

---

## 1. Files

**New:**
- `src/content/booklet/`:
  - `sections.ts`: the four sections.
  - `pages.ts`: the 34 pages.
  - `art.ts`: the cut-outs by name.
  - `booklet.test.ts`.
- `src/ui/booklet/`:
  - `BookletWindow.tsx` and `Booklet.module.css`: the window.
  - `BookPage.tsx`: one page.
  - `ContentsPage.tsx`: the contents and the cover.
  - `bookText.ts`: the words to blocks (section 5.3).
  - `numbers.ts`: moved from `src/tutorial/numbers.ts`, with new tokens (section 5.2). It lives under `ui/` because it reads How Hard?'s `levelFacts`.
  - `flip.ts`: the page flip's timing and state.
  - `bookletStore.ts`: open or closed, and the page.
  - `demos/`: one file per demo (section 6), plus `demoState.ts`.
  - Tests.
- `public/assets/booklet/*.webp`: the 62 cut-outs (section 10).
- `public/assets/fonts/`: `poppins-400.woff2`, `poppins-500.woff2`, `poppins-700.woff2`, `poppins-400i.woff2` and `archivo-black.woff2`, with `poppins-OFL.txt` and `archivo-black-OFL.txt`. Both are SIL Open Font License fonts.
- `docs/design/78-the-booklet.md` and `78-booklet-text.md`. Add the mock-ups to `docs/mockups/dec21b/`.

**Removed:** section 9.

**Changed:** `App.tsx`, `MenuScreen.tsx`, `ModesWindow.tsx`, `menuFlow.ts`, the Settings window in `TopBar.tsx`, `docs/ASSETS.md` (the two fonts, beside Silkscreen's lines, and the booklet's cut-outs as Wyatt's art), and `CLAUDE.md` (a row).

---

## 2. The window

`BookletWindow` is a full-screen layer over whatever is behind it: the menu or a hike. It covers the whole stage on computer and on phone.

### 2.1 Pages and order

- There are 34 pages, in `BOOK_PAGES` order: the contents (page 1), the four sections, and the back cover (page 34).
- **Opening:** the first time a session opens it, the booklet starts on the contents. After that it opens on the page it was closed on (kept in `bookletStore`, not saved). **(Claude's call)**
- `openBooklet(pageId?)` opens it on a given page. Section 8 uses this.

### 2.2 Controls

| Control | Computer | Phone (held sideways) |
| --- | --- | --- |
| Next / back | Big round **›** and **‹** to the right and left of the page; → and ← keys; PageDown / PageUp | **‹** and **›** in the bottom corners. A swipe left or right flips too, unless it starts in a demo. |
| Contents | **☰ CONTENTS**, top right | The same, smaller |
| Close | **✕**, top right; Esc | **✕** |
| Jump | Home goes to the contents; End goes to the back cover | |

- There's no **‹** on the contents and no **›** on the back cover.
- **The page dots:** a row of dots under the page on computer, one per page in its section's color. The current one is a wider pill. Clicking a dot jumps to that page. Phone shows `7 / 34 · GAMEPLAY` between its arrows instead.
- **Focus:** the booklet traps Tab focus while it's open. ✕ is focusable first. Every control has an `aria-label`.

### 2.3 Links

- `[[page-id|words]]` in the text is a link. It shows `words` in bold, in the **color of the section it goes to**, with a dotted underline and a small `›`.
- Following a link flips to that page, and a chip appears at the page's top left: `‹ BACK TO MOVEMENT` (the page you came from).
  - The chip takes you back, and then goes away.
  - It also goes away after any other move.
- Links back to the contents use the dark green of the contents' header.

### 2.4 The contents page

The mock-up is `booklet-contents.png`.
- **The cover, on the left:**
  - Wyatt's 3D wordmark, on the sunburst.
  - Below it, the signpost cut-out with `A game made for Mom` lettered on its board in Archivo Black, dark brown, tilted −2°.
- **The contents, on the right:** a cream panel.
  - A dark green header bar reads `CONTENTS`, with `YOUR WILDERNESS GUIDE` small on its right.
  - Then the page's two short paragraphs (`78-booklet-text.md`, page 1).
  - Then the four section boxes, two by two. Each has its colored title bar with `p. N`, and a list of its parts, each with its first page number.
- **Clicking:**
  - A section's title bar goes to its first page.
  - A part goes to that part's first page.
- The list is made from `BOOK_PAGES`, so it never goes out of date.
- **On phone:** the cover shrinks to a strip on the left (the wordmark only), and the four boxes stack in one scrolling column on the right.

### 2.5 The back cover (page 34)

- The page's two lines, centered.
- The bear, the moose, the campfire, and the signpost with `Made by Wyatt` on its board.
- Two buttons: **BACK TO CONTENTS** and **CLOSE THE BOOKLET**.

### 2.6 Sounds

- Opening and closing: `ui.windowOpen` and `ui.windowClose`.
- Every flip: `book.page` (made, 2 versions).
- Demos play the game's own sounds, through the normal buses and volumes.

### 2.7 While it's open

- **In a hike:** the booklet counts as a window. If the Settings window pauses anything in a hike (the run clock, for one), the booklet pauses it too. Nothing in the hike changes behind it.
- **On the menu:** the menu's music keeps playing.

---

## 3. The page flip

Mock-up: `booklet-flip.png`, one flip halfway through.

**Forward (›, a link, a jump):**
- The current page is a sheet that turns over around its **left edge** (the spine), from `rotateY(0)` to `rotateY(-180deg)`, with `perspective: [4200px]`.
- The page it's going to is already laid out underneath.
- The turning sheet gets a shadow: a gradient darker toward its free edge, strongest at 90°.
- The page underneath gets a soft shadow sweeping across it.
- Past 90°, the sheet shows its back: plain cream, with the halftone.
- It takes [520 ms] on computer and [380 ms] on phone, eased with `cubic-bezier(.3,.1,.2,1)`.

**Back:** the same in reverse. The page before comes back over from the left.

**A jump** (the contents, a link, a dot, Home or End) flips once. It doesn't flip through every page in between.

**Reduced motion:** with `prefers-reduced-motion` (the way `src/ui/transition/transition.ts` checks it), the flip is a [150 ms] crossfade instead.

**Quick presses:**
- A press during a flip finishes the flip at once, then starts the next one.
- Holding → doesn't queue more than one flip.

**How:**
- Use CSS transforms on two stacked layers, the current sheet and the next.
- Keep the next page's demo unmounted until the flip ends, so a heavy demo can't make the flip stutter.
- `flip.ts` holds the state (`idle`, `turning-forward`, `turning-back`) and the timings, so it can be tested.

---

## 4. The look

From Wyatt's pamphlet. The mock-ups are the guide; these are the numbers behind them.

### 4.1 The backdrop

From the back to the front:
1. The base: `#E4E7E1`.
2. **The sunburst:** a `repeating-conic-gradient` of white rays (`rgba(255,255,255,.55)` 6°, then a 8° gap), centered behind the cover on the contents and behind the page's left third elsewhere. It's masked to fade out from the middle.
3. **The halftone:** dots of `rgba(40,50,45,.13)`, 1.3 px, every 9 px. They're masked to show in the corners and fade toward the middle.
4. **The misty pines:** the game's `backgrounds/239-forest-misty.webp`, along the bottom 62%. There's a second copy, mirrored, from the middle to the right. Both fade in from the top (mask: transparent to black over the top 22%).
5. The page, then the cut-outs, which overlap the page's edges like the pamphlet's bear and moose.

### 4.2 Sections and colors

| Section | Tab | Part tab and lighter bits |
| --- | --- | --- |
| Gameplay | `#4F7A4E` | `#86A88C` |
| Hikers | `#6B4C8A` | `#A08BBC` |
| Getting Started | `#B5302E` | `#E3A03A` |
| Advanced | `#3E4668` | `#8A6E5A` |
| Contents header | `#2F3B35` | |

These are taken from the pamphlet's tabs. They go in `sections.ts` with `// TODO(wyatt):`.

### 4.3 A page (computer)

- **The panel:** 1180 × 720 in the 1600 × 1000 stage, centered a little below the middle. Color `#FBEAD3`, corner radius 30. The shadows are `0 10px 0 rgba(0,0,0,.08)` and `0 18px 40px rgba(20,30,25,.18)`.
- **The tabs:** a row 58 tall across the panel's top.
  - The **section tab** comes first: the section's color, its name in Archivo Black, 25 px, upper case, cream (`#FFF7EA`).
  - The **part tab** fills the rest of the row, in the lighter color, at 18 px.
  - `4 / 34` sits at the right end, in Poppins Bold 15 px.
- **The body:** two columns.
  - **The words, on the left (about 52%):**
    - The page title: Archivo Black 34 px, upper case.
    - `####` headings: Archivo Black 17 px, upper case.
    - Text: Poppins 16.5 px, line height 1.45, ink `#2B2420`.
    - Lists are indented 22 px.
  - **The demo, on the right:** a `TRY IT` box with a 2.5 px dashed border (`rgba(43,36,32,.35)`) and corner radius 22, filled `#F4DCBE`.
    - A pill label: `TRY IT`, in the section's color.
    - Then the demo's one-line prompt, then the demo.
  - A page without a demo uses the full width for its words. Black Diamond, Special Modes and the others without one set their lists in two columns when they'd run long. **(Claude's call)**
- **The cut-outs:** placed per page by `art` in `pages.ts` (section 5.1). They have a drop shadow `0 6px 6px rgba(0,0,0,.18)` and overlap the panel's edge. They never sit on top of words or a demo.
- **Too many words:** if a page's words don't fit at this size, its words column scrolls, with a fade at the bottom. A test flags any page that scrolls on computer, so it can be cut down (section 12).

### 4.4 A page (phone, held sideways)

Mock-up: `booklet-phone.png`, 844 × 390.
- The panel fills the screen with an 8 px margin and corner radius 16.
- The tabs are 38 tall (section 15 px, part 12 px). **☰ CONTENTS** and **✕** sit at the tab row's right end.
- The two columns stay: words 55%, demo 45%.
  - Text 12.5 px, the title 20 px, headings 12.5 px.
  - The words column scrolls.
- The bottom bar is a cream fade with **‹**, `7 / 34 · GAMEPLAY` and **›**.
- **Cut-outs:** hidden on phone, except on the contents and the back cover.
- A demo that opens a game window (Scavenge, Craft, a minigame) opens it the way the phone hike does, over the booklet.

### 4.5 Fonts

- **Poppins** (400, 500, 700, 400 italic) for the words, and **Archivo Black** for headings, tabs and buttons, like the pamphlet.
- They're used only in the booklet. Load them with `@font-face` and `font-display: swap` in `Booklet.module.css`.
- Preload them when the Modes window or Settings opens, so the first page doesn't flash in the fallback font.

---

## 5. The pages as data

### 5.1 `src/content/booklet/`

```ts
export type BookSectionId = 'gameplay' | 'hikers' | 'start' | 'advanced';

export interface BookSection {
  id: BookSectionId;
  name: string; // 'Gameplay'
  color: string; // the tab
  light: string; // the part tab
}

export interface ArtPlace {
  /** A name from BOOK_ART: 'bear', 'boots'. */
  art: BookArtId;
  /** Where on the computer page: a corner or edge, and a size. */
  at: 'bottomLeft' | 'bottomRight' | 'topRight' | 'left' | 'right';
  /** Height in stage px. */
  size: number;
}

export interface BookPage {
  id: string; // 'movement'
  section: BookSectionId | null; // null: the contents and the back cover
  part: string | null; // 'How to Play & Movement'
  title: string;
  /** The words, exactly as in 78-booklet-text.md. */
  text: string;
  art: readonly ArtPlace[];
  demo?: BookDemoId;
  /** The words a demo shows (the class lines). */
  demoLines?: string;
}
```

- `pages.ts` copies `78-booklet-text.md` page for page:
  - `title` is the page's heading.
  - `part` is the page's **Part**.
  - `art` comes from **Art**: place the cut-outs as the mock-ups do, or where they fit. **(Claude's call)**
  - `demo` comes from **Demo**.
  - `text` is everything under the bullets, as a template string.
- **Black Diamond's live list:** where the text says "(Live list. Today it says:)", page 30 has `{list:blackDiamond}` on its own line instead. It renders `addedChallenges('blackDiamond')` as bullets, so it's never out of date. The list in `78-booklet-text.md` is only for Wyatt to read.

### 5.2 `numbers.ts`

- Move `src/tutorial/numbers.ts` to `src/ui/booklet/numbers.ts` and rename `TUT_NUMBERS` to `BOOK_NUMBERS`. Every old token stays.
- **New tokens:**

| Token | From |
| --- | --- |
| `passOut.easy`, `passOut.medium`, `passOut.hard` | `DIFFICULTY[id].injuryLimit` |
| `challenges.easy`, `challenges.medium`, `challenges.hard` | `levelFacts(id).challengesOf10` |
| `pick.base`, `pick.perHiker` | `BALANCE.packing.picks` |
| `caps.bonus` | `BALANCE.packing.caps.allThreeBonus` |
| `bd.startLevel`, `bd.startPoints` | Black Diamond's `startLevel` and `startPoints` |
| `keys.common` | the lowest number in `BALANCE.keys.cost` |
| `keys.rare` | `BALANCE.keys.fallback` |

- **The formatter:** `{token|nth}` writes an ordinal: 1st, 2nd, 3rd, 4th, 11th, 12th, 13th, 21st.
- `fillNumbers(text)` throws on an unknown token in dev and tests. In a build, it leaves the braces.

### 5.3 `bookText.ts`: the words to blocks

The text is a small, fixed markup, and nothing else is allowed in it:

| Line or mark | Becomes |
| --- | --- |
| `#### Words` | A small heading |
| `- ` at the start | A bullet. Lines in a row make one list. |
| `1. ` at the start | A numbered step |
| `> SECRET: words` | The secret line (section 7) |
| `{list:blackDiamond}` | The live list (5.1) |
| A blank line | Ends a paragraph or list |
| `**words**` | Bold |
| `*words*` | Italic (the level lines' quotes) |
| `[[page-id|words]]` | A link (2.3) |
| `{token}`, `{token|nth}` | A number (5.2) |
| A line in `(...)` | A small note in italics |

- `parseBook(text): Block[]` is pure, and it's tested.
- It renders as React elements, never as HTML strings.

---

## 6. The demos: real game pieces

**Rules for every demo:**
- **Its own game:** a demo builds its own small `GameState` (`demos/demoState.ts`) and changes it only with the engine's own `applyAction`.
  - It never reads or writes the app's `gameStore`, the pass store or any save.
  - It doesn't touch caps, keys, unlocks, stamps or golden caps.
  - Leaving the page throws its state away. **RESET** starts it over.
- **Real pieces:** it renders the game's own components (`MapTile`, `TrailLines`, `HikerTokens`, `ActionWheel`, `ScavengeWindow`, `ItemCard`, the party frame, the hiker card and so on) with its state passed in as props.
  - **The map's camera and pan state:** if they're a global store, don't use `MapView` in a demo, since an open hike sits behind the booklet. Draw the few tiles with `MapTile`, `TrailLines` and `HikerTokens` in a fixed frame instead.
- **demoState:**
  - Start from `newGame` with a fixed seed and the four starters Mom, Wyatt, Finn and Ellie.
  - Replace the section with a small hand-made one where the demo needs it.
  - The old tutorial's `baseGame()`, `quietTrail()` and `workTile()` in `src/tutorial/setups.ts` already do most of this. Move what's useful into `demoState.ts` before section 9 deletes that folder.
- **Size:** a demo fits its `TRY IT` box, about 520 × 600 on computer and 340 × 290 on phone. It scales its board to fit.
- **Prompt:** each demo has its one-line prompt (below) above it, and its buttons in a row below it.
- **Windows:** a demo that opens a real window (Scavenge, Craft, a minigame, Settings) opens it over the booklet. Closing it comes back to the same page.

### 6.1 The list

**Must have** in the first demos PR: `move`, `wheel`, `tiles`, `scavenge`, `items`, `challenge`, `card`, `classes`, `levels`, `builder`, `settings`.

**Then**, in the same PR or a follow-up: the rest.

Until a page's demo exists, the page shows its words full width. The PR says which demos are still to come.

| Demo | Page | Prompt | What it is |
| --- | --- | --- | --- |
| `bars` | Bars and Injuries | `Work and walk Wyatt down, and watch his frame.` | Wyatt's real party frame, with **WORK** (−1 Energy), **WALK** (−1 Appetite), **REST** (+3 Energy, +3 Appetite) and **RESET**. Thresholds show their conditions. At 0, an injury lands with the real injury flash and lifts the bars, as the engine does. |
| `move` | Movement | `Drag Wyatt to a tile next to him. Each line costs something different.` | A little trail of 6 tiles from a trailhead: one normal, one paved, one steep, one muddy and one rough line, and a fork. Wyatt's token with his frame beside it. Moves go through the real move rules, so the costs, line looks and the move pop-up are the real ones. **NIGHT** switches the phase (every step +1 Appetite). **RESET**. |
| `tiles` | Special Tiles | `Tap a tile to read it.` | A grid of the real special spaces on real tiles: Challenge, Extreme, Choice, Mystery, Opportunity, Trail Sign, Overlook, Campsite, Narrow Path and Geocache, plus the Merchant's and the Trader's markers. A tap shows the game's own tooltip line (`looks.ts`). |
| `abundance` | Nodes and Abundance | `Scavenge, tend, and let the night pass.` | The top bar's real Abundance bar, with the four node icons and the Cap node. **SCAVENGE** (−1), **TEND** (+2), **NIGHT** (+1), **RESET**. The card odds line (`Empty: x in 10`) comes from the engine's own odds. |
| `wheel` | The Action Wheel | `Tap a button to see what it does.` | Wyatt on one tile with the real `ActionWheel` open, badges and all. **DAY** / **NIGHT** switch its ring. A tap shows the button's line (`DOES` in `wheel.ts`), its cost, and a link to its page. It doesn't do the action. |
| `scavenge` | Scavenge and Tend | `Open the window, flip the cards, and keep one.` | **OPEN THE SCAVENGE WINDOW** opens the real `ScavengeWindow` for Wyatt on a tile with Forest and River nodes. Flip, then take. Afterwards, `Wyatt kept the Pine Cone.` (the real resource) and **AGAIN**. It follows Settings' Scavenge reveal (Deal and flip, or Brush). |
| `craft` | Crafting | `Wyatt has what he needs. Craft something.` | **OPEN THE CRAFT WINDOW** opens the real craft window. Wyatt holds the resources for a basic Tool, and the deal, flips and keep are real. Afterwards it shows the item's real `ItemCard`. |
| `bag` | Your Pack | `Put on the jacket, eat a bite, set up the tent.` | The turn panel's real bag and worn slots for Wyatt: a jacket, Trail Mix, a tent and a tool. Taps go through the real actions. |
| `items` | Item Types | `Tap a card to turn it over.` | One real `ItemCard` of each type: a tool, clothes, food, a drink, a shelter, a trinket and a present. A tap turns it to its back (`ItemBack`) and back again. |
| `phases` | Day and Night | `Change the time of day.` | A 3-tile board with the party. **MORNING**, **AFTERNOON** and **NIGHT** change the phase, with the map's real light, night pools and fires. At night the wheel ring shows Sleep and Keep Watch. |
| `challenge` | Challenges | `Tap the card, then play a round.` | A real face-down Tier I challenge card on a tile. A tap turns it over with the real reveal. **PLAY A ROUND** opens that minigame in its demo mode, as `#debug-minigame?…&demo=1` does: no stakes, then back to the page. Use a quick one, like Trail Blazes. **(Claude's call)** |
| `opportunity` | Opportunities | `Tap the card, then play a round.` | The same, with Hiker Dice. |
| `weather` | Weather | `Tap a weather.` | The five real weather chips from the top bar. A tap shows `WEATHERS[id].line` and the forecast pop-up's look for that weather. |
| `biomes` | Biomes | `Tap a biome.` | A card for each of the 12 biomes, in three rows plus the Nightmare Lands. Each shows its name and its real look: the menu map's art for it, or its palette and illustrated ground. A tap enlarges it. |
| `card` | Meet the Hikers | `Tap the card to lift it, then tap a side.` | Mom's real hiker card from Hiker Select, which lifts and turns as it does there. Below it, **MOM**, **FINN** and **PEARL** chips switch hikers (a human, a dog, a cat or plush if one's open). |
| `traits` | Traits and Abilities | `Tap a trait to read it.` | Finn's traits and his first steps, with the real badges (`TrailBadgeIcon`) and names. A tap shows the trait's real words. Leash Puller's switch works. |
| `classes` | Classes | `Tap a class to see who has it.` | A chip for each of the 20 classes in `CLASS_COLORS`, in `CLASS_NAMES` order. A tap shows its line (`demoLines`) and the portraits of the roster hikers with a path of that class, at most 8, then `+N more`. Locked ones are dimmed. |
| `levelup` | Leveling Up | `Press STOP.` | The real level-up reel, with its odds and sounds. Nothing is kept. **AGAIN**. |
| `trails` | Skill Trails | `Spend 6 points on Finn's paths.` | Finn's real Skill Trails view with 6 points and party level 6, in the demo only. Learning works. **RESET**. |
| `unlock` | Unlocking Hikers | `Unlock Duke. It's free in the booklet.` | Duke's real Locked card. **UNLOCK** plays the real unlock, and the card opens. It locks again after a moment, or on **RESET**. The pass doesn't change. |
| `levels` | Difficulties | `Tap a level.` | The four real level cards from How Hard?. A tap shows its facts from `levelFacts` and `addedChallenges`, live. Black Diamond shows its lock line when the pass hasn't opened it. |
| `select` | Hiker Select | `Drag a hiker into a spot, or tap one.` | Four real hiker cards and two party spots, with drag, tap and × working as in Hiker Select. |
| `slots` | The Resource Slots | `Spin a reel.` | One item reel and one resource reel from the real packing machine, with **SPIN**. Nothing is kept. If the machine's parts can't run apart from the packing screen, use a still of the real machine and say so in the PR. |
| `builder` | The Team Builder | `Drag a class onto a spot, then PICK MY TEAM.` | The real lineup row and class chips from the Team Builder. **PICK MY TEAM** runs the real `pickTeam` against this pass's open hikers and shows the four portraits. Nothing changes in Hiker Select. |
| `settings` | Settings | `The same Settings as the menu button.` | **OPEN SETTINGS** opens the real Settings window over the booklet. Its changes are real, because it is the real one. |

---

## 7. The secret line

- Page 33 (Settings) holds `> SECRET: Psst, hiker: every good class starts with the **syllabus**.`
- **Hidden:** the line is hidden at first. A tiny acorn (`title/title-cursor-acorn.png`, [22 px], [35%] opacity) sits in the words column's bottom right corner.
  - On computer it brightens on hover.
  - Clicking or tapping it unfolds the line in a dashed, light box, as the mock-up `booklet-settings.png` shows: the acorn, then the line in italics.
  - It plays `card.flip`.
  - Tapping the acorn again folds it away.
- **Not kept:** whether it was found isn't saved, and it gives nothing. The reward is the code itself: SYLLABUS in **ENTER A CODE** gives 20 golden caps, once per pass (spec 76, §10).
- **Never anywhere else:** the line isn't in the contents, a link or a demo.

---

## 8. Where it opens

1. **The menu:** the Modes window's **Tutorial** row opens the booklet on the contents (or its last page this session).
   - The row keeps its name, color and icon.
   - Its line in `MODES` becomes `Your wilderness guide: the whole game, one page at a time.`
   - The window's `PICK A LESSON` kicker goes.
   - **START HERE:** while the active pass has never finished a hike, the row has a small `START HERE` tag, like the Daily row's side label. **(Claude's call)**
2. **Settings, anywhere:** a button at the top of the Settings window: **THE BOOKLET**, with the Tutorial row's signpost icon (`menuIcons.tsx`, `tutorial`). It works from the menu and from a hike, on computer and phone, and opens the booklet over everything. **(Claude's call)**
3. **The page for where you are (Claude's call):** opened from a hike's Settings, the booklet opens on the contents, not on its last page.

---

## 9. Finn's guided tutorial goes away

**Delete:**
- `src/tutorial/` (after moving `numbers.ts` and the helpers that `demoState.ts` needs);
- `src/ui/tutorial/`;
- `src/content/tutorial/`;
- their tests;
- `public/assets/tutorial/ranger-finn.png`, if nothing else uses it.

**Change:**
- `App.tsx`: remove `TutorialApp`, `startTutorial`, `openTutorial`, `leaveTutorial` and the tutorial state. `MenuScreen`'s `onTutorial` now opens the booklet.
- `MenuScreen.tsx`: remove `TutorialsWindow` and its menu window.
- `ModesWindow.tsx` and `menuFlow.ts`: section 8.
- **`data-tut` attributes:** remove those that only the old tutorial's `stepTargets` read (`grep -rn "data-tut" src`). Update any tests that use them.
- `gameStore.ts`: remove `play()` (the sandbox) and `listen()` if nothing else calls them. The demos don't use the app's store.
- `goldenCaps.ts`: remove the `'tutorial'` earn source if nothing else uses it.

**Keep:**
- `PassRecord.tutorials`: old passes still have it, and it does no harm. Leave its read and its default. Remove only the function that adds to it. No pass version change.
- Every mention of `49-tutorial-gallery-and-rewards.md` in comments. That doc stays as history.

**Docs:** in `docs/design/49-tutorial-gallery-and-rewards.md`, section 9, add one line at the top: `Replaced by the booklet (78-the-booklet.md), Dec 21.`

When it's done, `npm run lint`, `npx tsc -b` and `npm test` pass, with no imports of the removed folders.

---

## 10. Art

All of it is Wyatt's. He sent three sheets (`assets/booklet/art-sheet-1.png`, `-2.png` and `-3.png`, each 3200 × 2000 with a transparent background). They're cut into 62 pieces:
- **Originals:** `assets/booklet/cutouts/*.png`, full size and trimmed.
- **For the game:** `booklet-art/webp/*.webp`, at most 640 px on the long side. These go to `public/assets/booklet/`.

`art.ts` maps each name to `asset('booklet/<name>.webp')` (`src/config/assets.ts`).

### 10.1 Where each one goes

`78-booklet-text.md` names the art on every page. This is the same list by picture.

**Sheet 1 (the first batch):**

| Name | What | Pages |
| --- | --- | --- |
| `wordmark` | The 3D "Hike in the Woods" title | Contents |
| `signpost` | The wooden arrow sign | Contents (`A game made for Mom` on its board), back cover (`Made by Wyatt`) |
| `bear` | Grizzly | How to Play, back cover |
| `moose` | Moose | Biomes, back cover |
| `osprey` | Osprey, wings up | Challenges |
| `coyote` | Coyote, sitting | Traits |
| `wolf` | Wolf, howling | Black Diamond |
| `pines` | Three pines | Nodes |
| `rock` | Rock | Nodes |
| `moon` | Full moon | Day and Night |
| `backpack` | Backpack with cap, binoculars and boots | Scavenge and Tend |
| `boots` | Hiking boots | Movement |
| `hiker-poles` | Hiker with poles and helmet | Hiker Select |
| `hiker-woman` | Hiker with pack and poles | The Action Wheel |
| `climber` | Climber on a rock | Leveling Up |
| `tent` | Tent | Item Types (by Shelters) |
| `lantern` | Lantern | Settings |
| `camp-stove-green` | Green camp stove | Crafting |
| `thermos` | Thermos | Item Types |
| `water-bottle` | Hand with a water bottle | Bars and Injuries |
| `walkie-orange` | Orange walkie-talkie | Special Modes |
| `walkie-hand` | Hand with a walkie-talkie | Your Pack, Special Modes |

**Sheets 2 and 3 (sent for the booklet's list):**

| Name | What | Pages |
| --- | --- | --- |
| `campfire` | Campfire in a stone ring | Rest and the Fire, back cover |
| `cat-lying` | A cat lying down | Rest and the Fire (by Sleep) |
| `fire-tower` | Fire lookout tower | Special Tiles (by Overlook) |
| `map-compass` | Trail map with a compass on it | Special Tiles |
| `map-bright` | Bright folded trail map | Movement |
| `map-topo` | Folded topo map | Starting a Hike |
| `compass` | Open compass on a cord | Starting a Hike |
| `raccoon` | Raccoon | Day and Night (by Night events) |
| `summit-climber` | A hiker planting a flag on a peak | The Summit |
| `trophy` | Gold trophy | The Summit (by The score) |
| `ribbon` | Gold ribbon | Leveling Up |
| `ranger-hat` | Ranger's hat on a post | Ranger Stations and Caps |
| `acorn-cap` | Acorn cap | Ranger Stations and Caps (by Caps) |
| `cat-thumbs-down` | A cat giving a thumbs down | Challenges (by IF YOU FAIL) |
| `dice`, `cards` | Two dice; a hand of cards | Opportunities |
| `rain-cloud`, `wind-cloud`, `snowflake`, `sun` | The four weathers | Weather, small, around the page |
| `peak-flag` | A grey peak with a flag | Biomes |
| `peak-small-flag` | A small icy peak with a flag | Skill Trails |
| `samoyed-standing`, `cat-tabby`, `teddy-bear` | A dog, a cat and a plush | Meet the Hikers, one by each family |
| `samoyed-sitting` | The same dog, sitting | Hiker Select |
| `key-unlock`, `padlock` | A key opening a padlock; a closed padlock | Unlocking Hikers |
| `cat-man` | A stern man with cat ears | Difficulties |
| `slot-777` | A 777 slot machine | The Resource Slots |
| `black-diamond-sign` | A black diamond trail sign | Black Diamond |
| `cat-shocked` | A shocked cat | Black Diamond (by "Then it gets hard") |
| `ranger-1`, `ranger-2`, `ranger-3` | Three rangers | The Team Builder, side by side |

**Spares,** in the folder but on no page yet:
- `golden-key`, `slot-hearts`, `trophy-watercolor`: other versions Wyatt sent.
- `stump` and `camp-stove-red`: from the first sheet.

Wyatt can swap any of them in by name.

**(Claude's call)** Every placement is Claude's pick, including:
- `slot-777` over `slot-hearts`, `trophy` over `trophy-watercolor`, and `key-unlock` with `padlock` over `golden-key`, where Wyatt sent two versions;
- the funny cats: `cat-thumbs-down` by IF YOU FAIL, `cat-shocked` on Black Diamond, and `cat-man` on Difficulties.

**Also used:**
- The game's `backgrounds/239-forest-misty.webp` (the backdrop's pines);
- `title/title-cursor-acorn.png` (the secret's acorn; `acorn-cap` could replace it if it reads better small, **(Claude's call)**);
- `book.page` (the flip).

### 10.2 Still wanted

Only one thing, and it's optional: a misty pine forest of Wyatt's own for the backdrop, if he'd like one instead of the game's.

When you build it, add any more pictures you'd want to this list in `docs/design/78-the-booklet.md`, with the page, and say so in the PR.

Added while building it (Claude, Dec 21):
- **A solid cut of the wordmark** (the contents' cover, page 1). In the cut-out, most of the letters' faces are 60–90% see-through, as in the original PNG, so the sunburst shows through them. For now the booklet draws it twice, one over the other, to make it read solid. A cut with solid faces would let it draw once.

---

## 11. Mock-ups

In `docs/mockups/dec21b/`:

| File | What |
| --- | --- |
| `booklet-contents.png` | The contents with the cover |
| `booklet-movement.png` | A Gameplay page with the `move` demo (the board here is a screenshot of a real hike) |
| `booklet-action-wheel.png` | The Action Wheel page with the real wheel |
| `booklet-classes.png` | A Hikers page with the `classes` demo, Scout picked |
| `booklet-settings.png` | The Settings page with the secret line unfolded |
| `booklet-flip.png` | A forward flip halfway |
| `booklet-phone.png` | The Action Wheel page on a phone held sideways (844 × 390) |
| `booklet-meet-hikers.png` | Meet the Hikers, words full width (its demo not built yet), with the hiker, the teddy bear, the cat and the dog along the bottom |
| `booklet-black-diamond.png` | Black Diamond, with the trail sign, the moon, the shocked cat and the wolf |

The mock-ups' words are the real ones from `78-booklet-text.md`.

---

## 12. Tests

**Content** (`booklet.test.ts`):
- Page ids are unique, and there are 34 pages.
- The sections and parts come in Wyatt's order. The Gameplay parts are How to Play & Movement, Special Tiles & Nodes, Actions, Items & Types, Day & Night, Objective & How to Win, Challenges & Opportunities, and Weather & Biomes. Hikers, Getting Started and Advanced follow.
- Every `[[link]]` names a page.
- Every `{token}` is known.
- `|nth` gives 1st, 2nd, 3rd, 4th, 11th, 12th, 13th, 21st, 22nd and 101st.
- Every `art` name has a file in `public/assets/booklet/`.
- Every `demo` is in the demo list.
- The class lines cover all 20 classes in `CLASS_NAMES`.
- There's exactly one `> SECRET:` line, on page `settings`, and it mentions "syllabus".
- `parseBook` handles each row of 5.3, and nothing in any page parses to an unknown block.

**The window:**
- The Tutorial row and the Settings button open it.
- › and ← and → move one page; Home and End jump.
- A contents tab and a part row jump.
- A link jumps, and its BACK chip returns.
- Esc closes it, and reopening it in the same session returns to the same page.
- A flip during a flip finishes the first one.
- With reduced motion, a flip is a crossfade.
- The secret is hidden until its acorn is tapped.

**Demos:**
- Opening every demo and pressing its buttons leaves `localStorage` exactly as it was, and the app's `gameStore` state the same object.
- `move`: Wyatt's Appetite drops by the line's cost on each kind of line, and by 1 more at night.

**Fit:** a jsdom test can't measure. Instead, a dev-only check logs a warning when a page's words scroll on the 1600 × 1000 stage. Run it once over every page and list any that scroll in the PR.

**The old tutorial:** nothing imports `src/tutorial`, `src/ui/tutorial` or `src/content/tutorial`.

---

## 13. Branches

After spec 77's three branches:
1. **`dec21b-booklet`:** sections 1–5 and 7–11: the window, the look, every page's words and art, the contents, the flip, links, the secret, the entry points, and the old tutorial removed. Pages show their words full width until their demo comes.
2. **`dec21b-booklet-demos`:** section 6. The must-haves first. The PR lists what's left, if anything.

Each PR lists its Claude's calls and the [bracketed] numbers it added.

---

## 14. TODO(wyatt)

- The words: read them in the Doc and change anything. The class lines (page 22) and "Made by Wyatt" on the back cover are Claude's.
- The section colors (4.2).
- The flip's speed: [520 ms] on computer, [380 ms] on phone.
- `START HERE` on the Tutorial row until a pass finishes a hike.
- The booklet button at the top of Settings.
- Where each picture goes (10.1), and the spares.
