# 71. Hiker Select on a phone, the lag and crash audit, the held-card preview, and NONE by default (Dec 19)

Wyatt, after specs 68 to 70:

> "When starting a new account, make the default sorting option none, since sorting by class is kind of complicated at first."
>
> "When holding to preview a card, make that preview much bigger, and put it on the left instead of the right, so a righty's thumb doesn't cover it."
>
> "The hiker select screen is still very laggy … It's especially laggy when dragging a hiker or scrolling a ways."
>
> "The info board is pretty laggy."
>
> "The game will still randomly crash sometimes, have Claude Code (or yourself) look through all of the windows and scenarios emulating the phone, and find what sections are causing the most lag/potential to crash."

His picks:
- **The default sort:** per trail pass. Each pass keeps its own ORDER and GROUP BY, and a new pass starts at NONE.
- **The preview:** on the left, with a setting to flip it for lefties.
- **Scope:** Hiker Select's phone layout in this package too, with the lag fixes.

**Two branches, in this order** (one PR each):
1. **`phone-memory`:** sections 2 to 9. These are the crash and lag fixes, the preview and the sort default, and they work on every device.
2. **`select-phone`:** section 10, Hiker Select laid out on the phone stage.

**Also in this package:**
- Numbers in [brackets] go in `balance.ts` with `TODO(wyatt)`. The words are in `71-game-text.md`.
- Mock-ups are in `docs/mockups/dec19/`. Each board shows an iPhone 15 at its real size; the `*-solo-*.png` files are the phone's screen alone, at 3×.
- New art is in `public/assets/` (section 2). Claude made it from the game's own files with Pillow.
- `docs/mockups/dec19/tools/dec19-measure.js.txt` is how Claude measured: a Puppeteer helper, reference only. It isn't game code.

## 1. What Claude measured

**How:**
- Chrome at 852 × 393 with touch and 3× pixels, in Phone mode with Lighter on, on `main` at `f420b8c2` (specs 68–70 merged).
- The CPU was slowed 4×, and there was no GPU.
- For each screen, Claude recorded:
  - the frames and the worst gap between two frames;
  - the main thread's work, split into JavaScript, style and layout;
  - the JS heap;
  - **the decoded size of every picture on the page** (width × height × 4 bytes);
  - the canvases' memory;
  - the element count.

**The decoded size is the number that matters most for the crashes.**
- The JS heap stayed between 41 and 53 MB on every screen.
- An iPhone keeps each picture it draws as raw pixels (often twice, once more on the GPU), and Safari closes a page that holds too much.
- A 1200 × 1800 poster costs 8.6 MB that way, however small it's drawn.

| Screen | Decoded pictures | Worst frame (4× slower) | What costs |
| --- | --- | --- | --- |
| **Gallery → Art** | **631 MB, 724 after scrolling** | 0.9 s opening; 3.8 s scrolling | All 80 posters at 1200 × 1800 at once, for tiles about 80 px wide on the phone |
| **Trading Post (Shop)** | **252 MB** | **3.2 s opening** | Each pack's art and its foil overlay at 1120 × 1800 (two each, 12 packs), for packs about 100 px tall |
| **Infoboard** | **52–72 MB** on top of the trail's 18 | **1.7 s opening** | 6 to 8 posters at 1200 × 1800 for pins about 75 px wide |
| Minigame Gallery | 69 MB | 0.8 s opening | Poster tiles at full size |
| Hiker Select, scrolling a ways | 9.5 → 30 MB as cards are built | 0.6 s; 23 fps | Layout read every frame (below) and cards built as they come near |
| Hiker Select, tapping a card | +25.6 MB | **0.9 s** | The lifted card decodes a 3200 × 2000 scene |
| Hiker Select, dragging | — | 0.4 s at the start; 37 fps | `fitText` and the near-card check running during the drag |
| Trail, moving onto a new tile | — | about 1 s of work at 4× | The reveal mask painted every frame of its growth, and the water's shorelines rebuilt |
| Challenge reveal | +8.6 MB (its poster) | 2.6 s at its start (one of two runs) | The poster decoded as the deal starts |
| Menu | 31 MB (its map still) | 0.1 s | The map's loop: 0.3 s of JavaScript a second at 4× |
| Trail, standing still | 18 MB, plus 30–32 MB of canvases | fine | The water at 15 fps (spec 68) |

**Hiker Select's lag, from the profile:**
- **Reading the layout during scrolls.** About 800 ms of a scroll's 7 s went to `clientWidth`, and 330 ms to `getBoundingClientRect`. Each read forces the browser to lay out the page again while cards are being added. The reads come from three places:
  - the background shader's `size()`, which reads `canvas.clientWidth` and `clientHeight` on every frame it draws;
  - `followScroll`, which on every scroll event reads the list's, the strip's and every row's rect, then sets state, re-rendering `SelectScreen`;
  - `checkNearCards`, which measures every watched card (`boxOf`) on each check.
- **`fitText`.** About 440 ms of the scroll and 170 ms of a drag went to it. It sets each new card's font size, then reads `scrollWidth` to see if it fits: a layout per pass.
- **The lift.** Decoding the full scene took the 0.9 s.

**The likeliest crashes,** in order:
1. Gallery → Art.
2. The Trading Post.
3. The Infoboard: about 100 MB with the trail's canvases behind it.
4. Hiker Select's lifted card, after a long scroll.

Safari also keeps recently drawn pictures in memory. A visit to the Art wall or the Shop, then a hike, can add up to a crash later, which would look random.

## 2. Pictures drawn small use small files (every device)

New files in this package, made from the originals:

| Folder | What | Size | Decoded each |
| --- | --- | --- | --- |
| `public/assets/posters/thumb/` | the 80 posters | 400 × 600 WebP | 0.96 MB (was 8.6) |
| `public/assets/shop/packs/half/art/` | the 10 pack arts | 560 × 900 (the Booster Box 640 × 576) | about 2 MB (was 8.1) |
| `public/assets/shop/packs/half/` | `pack-overlay.png`, `pack-mask.png` | 560 × 900 | about 2 MB (was 8.1) |
| `public/assets/cards/lift/` | the 3 hiker-card scenes (`239-forest-misty`, `241-mountains-blue`, `266-pine-forest-dense`) | 1600 × 1000 WebP | 6.4 MB (was 25.6) |

**Posters:**
- `posterFile(key, size)` and `ownPoster(id, size)` take a size, `'thumb'` or `'full'`.
- **Thumbs:**
  - the Infoboard's pinned posters;
  - Gallery → Art's tiles;
  - the Minigame Gallery's tiles;
  - any other poster drawn under [300] stage px wide.
- **Full:**
  - the reveal's dealt cards;
  - the challenge and opportunity pop-ups;
  - the Binoculars;
  - a poster being read (the Infoboard's press-and-hold, the Art wall's big view).
- **Fallback:** a missing thumb falls back to the full file, the way a missing poster already falls back.
- **Test:** like the existing poster-list test, every key in `POSTER_KEYS` has a thumb.

**Pack art:**
- `PackFront` and the machine's shelves use the `half/` files.
- The pack being opened uses the full ones (the opening scales it up).
- `pack-mask` comes in both sizes, so each pack art is masked by the mask of the same size.

**The lifted hiker card:**
- `backgroundFile(path, size)` gets a third size, `'lift'`: `cards/lift/<name>.webp` when it's there, else the full file.
- The lifted card uses `'lift'`. Chosen and list cards keep `'list'`.
- `portraits/` stays as is: 750 × 620 is about 1.9 MB.

**Decode before showing:**
- A lifted card, a poster opened to read, and the reveal's first dealt card each `await img.decode()` before their animation starts, so the decode doesn't land on an animation frame.
- If it takes longer than [150] ms, the animation starts with what's ready: the list art for a card, the thumb for a poster. The full one swaps in when decoded.

## 3. Only what's near the screen is built (every device)

**Gallery → Art and the Minigame Gallery:**
- Their tiles use spec 66's near-card watcher (see section 4 for how it now measures).
- A tile more than [2] screens away holds no `<img>`, only its frame at its size.
- Measure the Art wall after a full scroll down and back: its decoded pictures stay under [60] MB.

**The Trading Post:** the machine's 12 packs are always on screen, so the half-size art (section 2) is the fix. Its decoded pictures should drop from 252 MB to about 60.

## 4. Hiker Select without layout reads (every device)

1. **The background's size** comes from the `ResizeObserver` that `useShaderCanvas` already has. `startShader` keeps `w` and `h` and updates them in `refresh()`. `size()` reads no layout on a frame.
2. **`followScroll`** runs at most once a frame (requestAnimationFrame) and reads no rects:
   - **The sidebar's "on":** an `IntersectionObserver` on the category strip, with the list as root.
   - **The row in view:** an `IntersectionObserver` on each row with the list as root, its `rootMargin` set so a row counts when it crosses the line at `inViewShare` of the list's height.
   - `setRail` only when the result changes, as today.
3. **`checkNearCards`** is driven by two `IntersectionObserver`s instead of measuring every card:
   - **Near:** `rootMargin` = `nearScreens` × the viewport, on each side.
   - **Keep:** `keepScreens` × the viewport.
   - A card is built on entering "near" and dropped on leaving "keep", as today.
   - On the turned app (PLAY SIDEWAYS ANYWAY) the observers' rects are in screen space, so the margins are applied along the app's own rows. If that can't be done cleanly, keep today's measuring there only.
4. **`fitText`'s width mode** measures with a canvas 2D context's `measureText`, not by setting the size and reading `scrollWidth`:
   - **Font:** the element's computed `font` is read once per job, and then only after `document.fonts` reports loading is done.
   - **Room:** the parent's width, read once per box size from the shared `ResizeObserver`.
   - **The size:** room ÷ the text's width at the base size, never below `min`, cached by font + text + room.
   - List and chosen cards then never read layout to fit their names.
   - Height mode (the back's rows) stays as it is: only the lifted card uses it.
5. **List cards and group rows** get `content-visibility: auto` with `contain-intrinsic-size` at their size, so the browser skips styling and painting the ones off screen.
6. **While a card is dragged:**
   - no `fitText` job runs (they wait until the drop);
   - the near watcher holds, as spec 69 says;
   - on the phone layout the ghost is the small party-tile look (section 10.3), not a whole card.

**Measure before and after** (the same Chrome, 4× CPU): four swipes down the list, a drag of a card to a spot, and a tap to lift.
- Report the main thread's JavaScript, style and layout ms, and the worst frame.
- **Target:** no forced layouts during the scroll (the Performance panel's "Forced reflow" warnings: none from our code), and the worst frame on a lift under [300] ms.

## 5. The Infoboard (every device)

- Pinned posters use thumbs (section 2). Pressing and holding one opens the full poster, decoded first.
- The board's other pieces (the corkboard, the roof, the map card) are drawn once. Check none of them animates or uses a moving filter under Lighter.
- **Measure** the Infoboard's opening before and after: decoded pictures and the worst frame. **Target:** under [20] MB of posters, and no frame over [500] ms at 4×.

## 6. Smaller things the audit found

1. **The trail's reveal** (moving onto a new tile). `LandCanvas`'s growth step repaints the mask (`paintMask`, `disc`) and uploads it on every animation frame of the growth. The water's shorelines (`buildWater`, `shorelines`) are rebuilt as it grows.
   - Under Lighter, the growth steps at [15] fps.
   - The shorelines are rebuilt once, when the growth ends.
2. **The challenge reveal's start:** the first dealt card's poster is decoded before the deal (section 2). Profile the reveal's first second once more after that; if a frame is still over [500] ms, list what runs in it in the PR.
3. **The menu's map loop** (`MenuMap`'s `tick`):
   - It finds the hiker tokens with `querySelectorAll` every frame; keep them in a ref per layer instead.
   - Under Lighter, it draws at [30] fps.
   - It stops while a screen covers the menu (Settings, the Gallery chooser).

## 7. The audit, as a checklist for every screen

Claude covered the screens in section 1. Claude Code goes through the rest the same way, after sections 2 to 6, on its own machine, at 852 × 393 with touch, 3× pixels and Phone mode. Use the debug ops (`openChallenge`, `openStation`, `offerCrates`, `forceNight` / `runNight`, `levelUpNow`, `popupHere`, `revealWonder`, `skipToPhase`, `setWeather`) to reach the hike's windows.

**The screens:**
- Who's Hiking?, the menu, How Hard?, Pick a Trail Slot, Hiker Select (scrolled to the end), the lifted card, Team Builder, packing (a spin), the Trading Post, a pack opening, Gallery → Art, → Minigames, → Patches, → Past Hikes.
- **The hike:**
  - the trail standing still, panning, and at max zoom;
  - the Infoboard;
  - scavenging, crafting, the recipe book;
  - a challenge's reveal, pop-up and minigame, and the end screen;
  - an opportunity;
  - the Merchant, the Trader, the Ranger Station;
  - crates, the night camp, level up, the weather screen;
  - the Paths window;
  - the summit and Hike Abandoned, and How the Hike Went.

**For each, record:**
- **decoded pictures (MB):** the sum of `naturalWidth × naturalHeight × 4` over `document.images` that are complete. This number doesn't depend on the machine;
- canvas memory (MB) and the element count;
- the worst frame and the main thread's work at 4× CPU, while it opens and for 3 s after.

**The bar:**
- No screen over [150] MB of decoded pictures.
- No picture decoded at more than [3]× the pixels it's drawn at, unless it's the menu's map or a hike map's still.
- No frame over [500] ms at 4× after it opens.
- **Layers (Dec 20, spec 74 section 5.4):** on the phone stage, nothing may have `will-change` or an endless animation on a layer bigger than [2] × the screen's pixels (`BALANCE.ui.audit.layerMaxScreens`). `docs/mockups/dec20/tools/dec20-layerish.js.txt` lists the big layers on a page: run it on the station, the trail (zoomed in), Hiker Select and the Trading Post before each phone PR.
- **Filters (Dec 21, spec 75 section 7.2):** no CSS `filter` inside a scaled-down box on the phone stage (ComputerBox screens: the station, the Trading Post, windows). Use drawn shadows or `box-shadow`.
- **Audio (Dec 21, spec 75 section 7.2):** nothing keeps decoded audio it isn't playing. The Sound tab's music line says what's `kept`, and its Sounds line the decoded sounds against their budget.
- **The map (Dec 21, spec 75 section 7.2):** a screen that covers the map stops the map (`mapCover` in GameScreen).
- **WebKit (Dec 21, spec 75 section 7.2):** where `apt` can be installed, run `tools/webkit-memory/` (`biomes.json`, then `station-make.json` and `station-continue.json`) before and after, and put the numbers in the PR against `BALANCE.ui.phoneMemory.webkitBudgetMb`.

**Anything over the bar:** fix it with the same tools (a small file, built only when near, decode before showing), or list it in the PR with what it would take.

**Put the whole table in the PR.**

**The debug panel** gets a **Memory** line on its Testing tab, debug only: decoded pictures, canvas memory and elements, updated every [2] s while the panel is open. It's for spotting a screen that grows.

## 8. NONE by default, kept per trail pass

**Today:** ORDER, GROUP BY, ONE CARD PER PATH, SHOW LOCKED and the hidden rows are device settings (`hike-in-the-woods/hiker-order` and the others in `sorting.ts`), with GROUP BY defaulting to CLASS.

**Now they belong to the trail pass:**
- `TrailPass.select?`: `{ order, group, perPath, showLocked, hidden }`.
- **A new pass** starts with ORDER unlock, GROUP BY **none**, ONE CARD PER PATH off, SHOW LOCKED on, nothing hidden.
- **A pass without `select`** (every pass today) takes this device's current values the first time Hiker Select opens for it, and saves them to the pass. Nobody's list changes.
- **Changing one** saves it to the active pass.
- **Play Together:** each computer uses its own active pass's choices.
- **Saves:**
  - `normalizePass` keeps `select` when it's readable and drops it when it isn't, so the pass falls back to the device values.
  - A field that can be missing needs no `PASS_VERSION` bump. If you find one is needed, migrate as above.
- **Tests:**
  - a new pass starts at NONE;
  - an old pass picks up the device's CLASS once and keeps it;
  - two passes on one device keep their own;
  - an unreadable `select` falls back.

## 9. The held-card preview on a phone (every screen in Phone mode)

Mock-up: `preview-held-card.png`.

**In Phone mode,** a held card's preview (`PreviewLayer`: item, scavenge and trait previews, and the hike's hiker card) no longer sits beside the card.
- **Where it draws:** in a layer at the phone's own size (like `PhoneSheet`), so it's the same size whichever stage the screen uses.
- **Its box:** the left half of the safe area, from its top to its bottom, with [10] px in from each edge.
- **The card:** as big as fits that box. An item card is about 228 CSS px wide on an iPhone 15. That's about 1.2× today's on the hike (spec 70 already doubled it there), and 2.3× on screens still on the old layout: packing, the Ranger Station, the Merchant and the Trading Post.
- **The notes:** "+1 from Meatball Soup" and the Quality line go under the card if they fit, else beside it in the same half.
- **The trait window** is scaled up to the half's width, up to [1.8]×.
- **The rest of the screen** dims to [0.45]. The held card gets a 3 px gold ring.
- **Closing:** as today, on a tap anywhere or Esc. `Tap anywhere to close` sits under it at 12 CSS px.

**Settings → Controls → Preview side:** LEFT / RIGHT.
- RIGHT puts it in the right half.
- Only in Phone mode.
- Stored as `hitwo.previewSide` (`left` | `right`), default `left`.

**Exceptions:**
- **Hover previews on a computer** are unchanged.
- **A hiker card on Hiker Select's phone layout** lifts to its own layout (section 10.4), not this preview.

**Tests:**
- the box is the left half, or the right with RIGHT;
- an item card fills the height on 852 × 393 and on 667 × 375;
- the setting shows only in Phone mode.

## 10. Hiker Select laid out on the phone stage (branch `select-phone`)

Mock-ups: `select-list.png`, `select-sort.png`, `select-lift.png`; `select-solo-list.png` and `select-solo-lift.png` for the phone.

- **When:** in Phone mode with Phone layout NEW (spec 70 §13), Hiker Select uses `<Stage layout="phone">`, like the hike.
- **What it is:** the same screen, state and rules, with a phone layout.
- **Background:** the swirl bleeds to the whole screen.
- **Everything else:** follows spec 70's rules for text (13 px and up), tap targets (48 px and up), and the edge gap.

### 10.1 Where things go

W is the stage's width; positions are in stage px.

| Piece | Where | Size |
| --- | --- | --- |
| BACK | left 8, top 8 | 96 × 48 |
| `CHOOSE YOUR HIKERS` (17 px) | left 116, top 8 | 48 tall; hidden when W is under [820] |
| RANDOM, TEAM BUILDER, KEYS, START HIKE | right-aligned at W − 8, top 8, [6] apart | 104, 150, 96, 150 wide × 48. START HIKE gold, dimmed until a hiker is picked, as today |
| The party | left 8, from top 64, [6] apart | 4 tiles, 108 × 86 (10.2) |
| The list bar | left 124, top 64 | W − 132 × 44: `HIKERS` (16 px), the count line in DM Sans (14 px), and the SORT button on its right (44 tall) |
| The list | left 124, from top 114 to the screen's bottom | W − 132 wide; scrolls down |

**On the phone layout these don't show:**
- the instructions line;
- the category strip and the sidebar (their jobs move to the SORT drawer);
- the Order/Group selects in the bar.

### 10.2 The party tiles

- **A picked hiker:**
  - the spot's tag (`HIKER 1 ▾`, 12 px, in the player color) at its top-left;
  - the portrait at [42] px with the picked path's class glyph on a 24 px badge;
  - the name (13 px, fitted);
  - a 3 px border in the player color.
  - **A tap** lifts that hiker's card (10.4), with TAKE OUT.
- **An empty spot:** a dashed inner line in the player color, a + in a 26 px circle, and `TAP A HIKER` (12 px). It takes a drop.
- **Tags:** `HIKER n ▾` opens the player pick as today.

### 10.3 The list

- **Cards:** `HikerCard` at scale [0.52] (156 × 218), in as many columns as fit (4 on an iPhone 15, at least 3), [12] apart across and [14] down, centred.
- **Picked cards:** today's chosen look, with the spot's tag and outline in its color.
- **Grouped:**
  - each group is a ribbon (32 tall: the group's color, its name at 15 px and its count), then a row of cards that scrolls sideways, as today;
  - the rows scroll down.
- **Gestures:**
  - a tap lifts a card (10.4);
  - a long-press on a trait opens its preview (section 9);
  - a drag to a party tile picks it.
- **The drag ghost:** on the phone layout it's a party tile's look (the portrait and name, 108 × 86), moved by transform.
- **The near watcher** (section 4) uses the phone list's own size.

### 10.4 A lifted card

Mock-up: `select-lift.png`.

- **The screen** dims to [0.72].
- **The card:** left 12, top 10, `HikerCard` at scale 1 (300 × 420), so it's as tall as the screen and on the left.
  - A tap on its left or right side turns it, as today.
  - The holo and the Lighter rules are as today.
- **The panel:** left 330, top 10, W − 338 × 420, on paper. Top to bottom:
  1. **The name** (Alfa Slab One, 28 px) and ✕ (48 px).
  2. **The quote** (Bitter italic, 17 px).
  3. **`PICK A PATH`** (13 px), then a 58 px row per path:
     - the class's diamond (30 px), the class (12 px) and the path's name (Bitter, 18 px);
     - ✓ on the picked one, with its outline in the class color;
     - an ⓘ button (44 px).
     - **A tap on the row** picks the path, as tapping its tile on the card does today.
     - **ⓘ** opens the path's trait text under the row, the same text the press-and-hold shows today.
     - One- and two-path hikers have one or two rows.
  4. **The morale type** chip, and **PATHS** (the Paths window, as today).
  5. **Along the bottom:** ◂ TURN, **ADD TO PARTY** (or TAKE OUT / PARTY'S FULL with its line, spec 69), TURN ▸. All 58 tall; ADD TO PARTY green and the widest.
- **Locked and WIP hikers:** the panel's bottom row shows today's unlock ask or WIP line in place of ADD TO PARTY.
- **Closing:** ✕ or a tap on the dim puts the card back.
- **The art:** the card's scene uses `'lift'` (section 2) and is decoded before it rises.

### 10.5 The SORT drawer

Mock-up: `select-sort.png`.

- **Where:** from the right, [420] wide plus the bleed, full height; slides by transform in [200] ms.
- **Header:** `SORT` and ✕.
- **The body scrolls:**
  - `ORDER`: its four choices as 48 px buttons, two across; the current one gold.
  - `GROUP BY`: its six choices, three across.
  - `ONE CARD PER PATH` and `SHOW LOCKED` as 52 px rows with 30 px boxes.
  - **Grouped only:** `ROWS`, a 52 px row per group with its glyph, name and count, and a HIDE / SHOW button.
    - A tap on the name scrolls the list to that row and closes the drawer.
    - The hidden rows are kept per GROUP BY, as today, on the pass (section 8).
- **The SORT button's words:** `SORT · {the group}` when grouped, else `SORT · {the order}`.

### 10.6 Windows from Hiker Select

- TEAM BUILDER, KEYS, the unlock ask, Hiker Dice, the Paths window and the player pick open as today. Any that's bigger than the phone stage goes in a `ComputerBox` (spec 70 §9.3).
- **The tutorial:** if a lesson points at the category strip or the Order/Group selects, the step points at the SORT button instead. List any other step that points at something hidden.

### 10.7 Tests

- The columns: 4 at W 868, 3 at W 783.
- The party tiles: a tap on a picked one lifts it with TAKE OUT; an empty one takes a drop.
- The lifted panel: a row's tap picks its path; ADD TO PARTY adds; ✕ puts it back.
- The SORT drawer:
  - changing GROUP BY regroups the list and saves to the pass;
  - a row's name scrolls to it;
  - HIDE hides it.
- Phone layout OLD shows today's Hiker Select.

## 11. Checking

Run the dev build at 852 × 393 with touch and `?safe=59,21`.

**Screenshots,** each beside its mock-up:
- the held-card preview, on the hike and on packing;
- Hiker Select's list, grouped list, SORT drawer and lifted card.

**The audit table** (section 7), before and after, for at least:
- Gallery → Art;
- the Trading Post;
- the Infoboard;
- Hiker Select (scrolling, the lift, a drag);
- the trail's reveal;
- the challenge reveal.

**Settings:**
- Preview side RIGHT.
- Phone layout OLD.

**On the iPhone:** the UPDATE notes have the list.

## 12. Claude's calls (for Wyatt to check)

1. **Thumbnail sizes:** posters at 400 × 600 and pack art at half size. Both are sharp at the sizes they're drawn, and a quarter of the memory. The full files stay for big views.
2. **The Memory line** in the debug panel, to catch a screen that grows.
3. **Hiker Select's cards** on the phone are 156 px wide, four across: about 1.4× today's on an iPhone, with about a row and a half showing.
4. **The lifted card** goes on the left, and its paths, buttons and words repeat on the right in sizes you can read. The card itself is too small to read on a phone, even as tall as the screen.
5. **On the phone,** the category strip and the sidebar move into the SORT drawer.
6. **Existing passes** keep the grouping they have now; only new passes start at NONE.
7. **The preview** dims the rest of the screen and rings the card you're holding.

## Files in this package for this spec

| File | Goes to |
| --- | --- |
| `71-phone-select-and-audit.md`, `71-game-text.md` | `docs/design/` |
| `mockups/dec19/*.png` | `docs/mockups/dec19/` |
| `mockups/dec19/tools/*.txt` | `docs/mockups/dec19/tools/` |
| `assets/posters/thumb/*.webp` (80) | `public/assets/posters/thumb/` |
| `assets/shop/packs/half/` (12 PNGs) | `public/assets/shop/packs/half/` |
| `assets/cards/lift/*.webp` (3) | `public/assets/cards/lift/` |
