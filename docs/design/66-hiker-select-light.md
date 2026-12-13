# 66. Hiker Select without the lag and the crash (Dec 11)

Wyatt, playing on his iPhone after the phone patch:

> "It's still very laggy on the phone. It's not even possible to get out of the hiker select screen yet without crashing. Was the background fixed? Are the cards playing a part in it?"

- **Branch:** `select-light`, one PR.
- **Numbers** in [brackets] go in `BALANCE.ui.selectLight` with `TODO(wyatt)`.
- **No new words.**
- **New art in this package:** small copies of the card art (§4).

## 1. What Claude measured

Claude ran the game in Chrome at 852 × 393 with touch (Phone mode), on `main` at `def2b8fc`. Frame rates are with the CPU slowed 4×, about a mid phone. Chrome isn't Safari, but the gaps are big enough to trust the direction.

| Screen | Elements | Layers (drawn) | Frames a second (4× slower) |
| --- | --- | --- | --- |
| Who's Hiking? | 561 | 16 (12) | 60 |
| Main menu | 388 | 18 (15) | 55 |
| Packing | 530 | 34 (27) | 41 |
| **Hiker Select** | **13,867** | **758 (255)** | **8** |

**What Hiker Select builds:**
- **All of the cards, all the time,** about 200 of them, whether they're on screen or scrolled far away.
- **Each card is about 113 parts:** a 3D flipper, two art layers blended `luminosity`, `drop-shadow` filters on the portrait and the stamp, masked badges, and a moving shine.
- **One layer is 1552 × 8616:** the whole list.
- **Two experiments:**
  - With only about 10 cards built: 2,138 elements and 142 layers, but still about 10 frames a second.
  - With the cards' animations paused: **55 frames a second**.

**The lag: the cards' moving colors.**
- `drift` (on `.eng::before` and `.win::before`) and the morale pill's `holoShift` and `holoGlare` (`HikerCard.module.css`) all animate `background-position`.
- That makes the browser repaint the whole card every frame, with its blends, masks and shadows. A handful of cards on screen is enough to drop the frame rate that far.

**The crash: most likely memory.** Claude can't run an iPhone, but everything points that way:
- **Every card's art is decoded at full size for a stamp about 200 px wide:**
  - the scenes behind the portraits are 3200 × 2000 (25.6 MB each when decoded);
  - the watercolors are 1600 × 1000 (6.4 MB each);
  - the 44 portraits are 750 × 620 (1.9 MB each).
- **About 250 drawn layers,** each taking 9× the pixels on a 3× screen.
- **iPhone Safari closes a page** that uses too much memory.
- **The moment it tips over is leaving:** the screen change draws a full-screen mask over the heavy page every frame (the iris), and then the next screen is built.

**The swirl background** was fixed in 63 §2: drawn at its chunky size, 30 frames a second in Lighter effects, and still when covered. Here it costs about 2 frames a second, so it can stay as it is.

## 2. Moving colors that don't repaint (every device)

The same look, moved with `transform`, which the browser does without repainting:
- **`drift`:** each `::before` becomes a box three times the panel's width and height, with the same gradient. It's translated along the same path as `background-position` 0% → 100% (x only, y held at the middle). The panel clips it (`overflow: hidden`), and the box has `will-change: transform` while it runs.
- **`holoShift`:** the pill's gradient on an inner layer three times as wide, sliding by `transform`.
- **`holoGlare`:** the glare stripe its own small layer, sliding across by `transform`, with the same timing and the same `overlay` blend.
- **Out-of-view cards** keep pausing (`awayCards.ts`).
- **Check:** with Chrome's Rendering → Paint flashing, cards whose colors are moving show no green.

## 3. Build only the cards near the screen (every device)

- **Until a list card comes near the screen,** `ListCard` draws an empty box of the card's size, keeping the layout, the scroll and the row's snap. "Near" means within [1] screen in any direction: the rows scroll sideways and the page scrolls down.
- **A built card is kept** until it's [2] screens away, so scrolling back and forth doesn't rebuild it.
- **The empty box** shows the card's outline in a faint line, so a fast scroll shows shapes, not holes.
- **Always built:** a card being dragged, lifted, sweeping its shine, focused by the keyboard, or one of the four chosen.
- **When opening,** the first [6] cards of the first [2] groups are built at once, so nothing is blank before the observer answers. The same goes after sorting, grouping or SHOW LOCKED.
- **One shared observer** like `awayCards.ts` (or the same file, with a second margin), setting state only when a card crosses in or out.
- **Targets at 852 × 393:** about [24] cards built at most, under [3,000] elements, and under [150] layers.

## 4. Card art at the size it's drawn (every device)

**In this package** (all made by Claude from the originals):

| Copy | Where | Size | Total |
| --- | --- | --- | --- |
| The portraits (45) | `assets/portraits/list/*.webp` → `public/assets/portraits/list/` | 400 px wide, transparency kept, WebP | 0.6 MB (the PNGs are 10.4 MB) |
| The three scenes and four watercolors | `assets/cards/list/*.webp` → `public/assets/cards/list/` | 800 × 500, WebP | about 250 KB |

The scenes are `239-forest-misty`, `241-mountains-blue` and `266-pine-forest-dense`; the watercolors are `forest-mist`, `sunset-hills`, `mountain-range` and `mirror-pines`.

- **Where the copies are used:** cards in Hiker Select's list, its four chosen cards, and any other `HikerCard` drawn at that size or smaller.
- **Where the originals stay:** the lifted card, the card reveal and anything bigger.
- **How:**
  - `HikerCard` gets `art?: 'list' | 'full'` (default `'full'`).
  - `portraitArt`, `sceneFor` and `cardArtFor` take the size and give `portraits/list/<name>.webp` or `cards/list/<name>.webp`.
  - The face position and the hats are in percentages, so they don't change.
  - The portrait `<img>` gets `decoding="async"`.
- **A missing copy** (a new portrait added later) falls back to the full file, so nothing breaks.
- **`docs/ASSETS.md`:** add a line saying how the copies were made, so later art gets them too:
  - portraits 400 px wide, WebP quality 86;
  - scenes and watercolors 800 px wide, quality 84.

  New portraits' copies come with the package that adds them.

## 5. Lighter effects on Hiker Select (Phone mode's default)

- **List cards hold still:** no drift or shine, even on screen. The four chosen cards and the lifted card keep moving (Claude's call).
- **No 3D in the list:** a list card doesn't set up `preserve-3d` or `backface-visibility`, since it never turns there (the lifted card turns). The shine sweep after dropping a card back stays, done flat.
- **No `drop-shadow` filters on list cards:**
  - the portrait cutout gets a soft dark ellipse at its base instead (a plain radial gradient);
  - the stamp goes without its shadow.
- **The `luminosity` blends stay:** they're the look, and with about 20 cards built they're fine.

## 6. Leaving Hiker Select

- **With Lighter effects on,** the screen change (`spotlight`) is a plain fade of the black overlay's opacity instead of the iris. The iris redraws a full-screen mask every frame. The station's sign card stays as it is.
- **Check** that Hiker Select is fully gone before the packing screen is built: the change happens at black, and nothing keeps its cards alive (the lifted card, the ghost, a portal).

## 7. Measuring (before and after, in the PR)

**In Chrome** at 852 × 393 (phone emulation, touch, 3× pixels): Phone mode → Standard → a slot → Medium → Hiker Select.

| What | How | Target |
| --- | --- | --- |
| Elements | `document.querySelectorAll('*').length` | Under [3,000] |
| Layers | The Layers panel's count | Under [150] |
| Layer memory | The Layers panel's memory estimate | Under [150 MB] |
| Frames a second | The Performance panel at 4× CPU slowdown: still, scrolling a row, scrolling down, dragging a card | At least [45] still and [30] while moving |

**Wyatt's check on the iPhone,** from the Home Screen app:
1. Hiker Select scrolls smoothly, both down and along a row.
2. Drag four hikers in, then START HIKE → packing → the hike.
3. Back to the menu and do it again: three times in a row without the page reloading.

## 8. Tests

- **The near observer** (a fake `IntersectionObserver`, like `awayCards.test.ts`): a card is empty until near, built when near, and kept until far. Dragged, lifted, focused and chosen cards are always built. The first cards are built at once.
- **The art sizes:**
  - list cards and the chosen four use `list`, and the lifted card uses `full`;
  - a missing list copy falls back to the full file;
  - every portrait in `portraits/` has a list copy in `portraits/list/` with the same shape (within 1%), and the same for the seven backgrounds.
- **Lighter:** list cards have no running animations and no 3D; the screen change is a fade.
- **The CSS:** no `@keyframes` in `HikerCard.module.css` animates `background-position` (read the file as text).

## 9. Claude's calls (for Wyatt to check)

- Building only nearby cards and the smaller art apply on computers too: they help laptops, and nothing looks different.
- In Lighter, list cards hold still; the chosen and lifted cards still move.
- A fade in place of the iris with Lighter effects.
