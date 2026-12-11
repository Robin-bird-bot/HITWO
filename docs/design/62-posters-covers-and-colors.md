# 62. Posters, pass covers and colors (Dec 11)

> "In this package let's also include the poster art I provided, and these changes as well:
> - Add some new Pass cover art--some animated ones based on some of the other designs already done, as well as animated ones for Golden, Prismatic, and Nightmare that are also locked behind the achievements.
> - Improve the Rain and Heatwave player colors. The rain should look a bit more like rain on the hiker's ribbon, and a bit less uniform. Come up with some concepts for them each."
>
> (Dec 11, on How are you playing?) "I like the split look the best."

Wyatt's answers:
- **Rain:** "Downpour, but also add Thunderstorm as its own." Rain becomes Downpour, and Thunderstorm is a new color.
- **Heat Wave:** Mirage.
- **What unlocks the Golden, Prismatic and Nightmare covers:** new pass goals: Golden for 10 summits, Prismatic for every biome visited, Nightmare for 3 Black Diamond summits.
- **Pile Jump:** renamed **Pile Dive** to match its poster.
- **How are you playing?:** the split look.

Numbers in [brackets] go in `balance.ts` with a `TODO(wyatt)`. The words are in `61-62-game-text.md`. Mock-ups: `docs/mockups/dec11/`. The concept page with everything moving is the artifact "Rain, Heat Wave and new pass covers" (its CSS is in `tools/`, ready to paste).

Branches, after spec 61's two: `posters-and-pick` (§1–3), `covers-and-colors` (§4–6).

---

## 1. Ten new posters

Wyatt's art, 1200 × 1800, made into WebP like the others (`art/posters/`):

| File | Card |
| --- | --- |
| `rattlesnake.webp` | Rattlesnake (Sleeping Bear's rattlesnake look) |
| `berry-patch.webp` | Berry Patch |
| `hailstorm.webp` | Hailstorm |
| `corral.webp` | Corral |
| `pile-jump.webp` | Pile Dive (was Pile Jump; its id stays `pile-jump`, §2) |
| `cliff-dive.webp` | Cliff Dive |
| `leaf-raker.webp` | Leaf Raker |
| `snagged-pack.webp` | Snagged Pack |
| `logjam.webp` | Logjam |
| `fossil-dig.webp` | Fossil Dig |

- Copy them to `public/assets/posters/` and add the ten keys to `POSTER_KEYS` (`content/posters.ts`), in order. The test that checks the list against the folder then passes; the Art wall's count goes from 70 to 80 (`ui/gallery/art.test.ts`).
- They then show everywhere a poster shows: the card reveal, the tiles, the Infoboard, the Gallery's tiles and its Art wall. Nothing else to wire.
- They're titled `RATTLE SNAKE` and `LOG JAM` on the art; the cards stay Rattlesnake and Logjam.

## 2. Pile Jump is now Pile Dive

- The card and the game: `name: 'Pile Dive'` everywhere Wyatt reads it (the card, the pop-up, the Gallery tile, the tile subtitle, the testing tab, the end screen).
- **The ids stay** (`pile-jump` for the card, `pileJump` for the game), as with the other cards renamed to their posters (49, section 8.2): add it to the renamed-cards list in `content/challenges.test.ts`, and give its `mg({...})` an `id: 'pile-jump'`.
- Cliff Dive (its coast look) keeps its name.
- The words change in `52-game-text.md`'s Pile Jump lines too; the game text file lists them.

## 3. How are you playing?: the split look

Mock-ups: `pick-split.png`, `pick-split-hover.png`, `pick-split-phone.png`. Prototype: `tools/zzPick.tsx` (`look=split&icons=pixel`).

It replaces the paper plate and paper buttons (60, section 1). Everything else about the pick stays: every launch, the last pick remembered, Enter or Space picks it, the first tap wakes the sound.

- **No heading.** The plate (`BEFORE WE START` / How are you playing?) goes.
- **Two halves** over the Who's Hiking swirl, with a soft dark tint (darker at the sides). Clicking or tapping anywhere in a half picks it.
  - Left: **COMPUTER**, a pixel laptop with a mouse, `MOUSE AND KEYBOARD`.
  - Right: **PHONE**, a pixel phone held sideways with sticks and a button, `TOUCH, HELD SIDEWAYS`.
  - Each: the icon, the name big in white Edit Undo, the small line under it, and for the last pick a gold `LAST TIME` pill under that. The other half keeps an invisible pill in the same place, so the names line up.
- **Between them:** a dashed line down the middle (from [16%] to [84%] of the height) and a round `OR` in the center.
- **Hover** (or the arrow keys moving between the halves): that half gets a soft light behind it and its icon grows a little and lifts; the other dims to [50%].
- **The bottom line:** `CLICK OR TAP A SIDE · YOU CAN SWITCH ANY TIME IN SETTINGS`.
- **Held upright:** the halves stack, top and bottom, with the line across.
- **Each half is a button** for screen readers (`Computer: mouse and keyboard`).
- **The pixel icons** are painted from shapes on a grid (`paintLaptop()`, `paintPhone()` in the prototype) and drawn by a small `PixelIcon` (one `<rect>` per pixel, crisp edges). Put `PixelIcon` in `src/ui/device/PixelIcon.tsx`: Play Together uses it too (61, section 6.2).

## 4. New pass covers

Mock-ups: `covers-animated.png`, `covers-earned.png`. CSS: `tools/dec11-covers.css.txt`. Layers: `tools/dec11-cover-layers.json`.

### 4.1 The nine

| Cover | Look | How you get it |
| --- | --- | --- |
| **Aurora** | Green and violet lights ripple over dark pines while the stars twinkle. | Buy, [4] prismatic caps |
| **Galaxy** | A slow purple nebula, stars drifting past, a shooting star now and then. | Buy, [4] prismatic |
| **Ocean** | Three rows of waves rolling at their own speeds, the sun glinting on the water. | Buy, [4] prismatic |
| **Campfire** | Flames flicker along the bottom, sparks float up, the glow breathes. | Buy, [4] prismatic |
| **Snowfall** | Snow drifting down at two speeds over a snowy pine ridge at dusk. | Buy, [4] prismatic |
| **Lava Lamp** | Big soft blobs of pink and orange rising and sinking. | Buy, [4] prismatic |
| **Golden** | Gold foil with a mountain pressed into it, a gleam sweeping across, sparkles. | Earn (10 summits), then buy, [150] golden caps |
| **Prismatic** | Holographic foil: the rainbow slides across, a sheen sweeps over, it sparkles. | Earn (every biome), then buy, [10] prismatic |
| **Nightmare** | Black rock with red cracks glowing like coals, red sparks rising, eyes that blink in the dark. | Earn (3 Black Diamond summits), then buy, [12] prismatic |

They're in the Trading Post's PASS COVERS after Sunset, in this order. Prices in `BALANCE.cosmetics.covers.price`.

### 4.2 How they're drawn

- **Today's covers** are a CSS background on the pass's top (`coverBackground`). The new ones move, so each is a **box of layers** instead: `CoverArt` renders `<span class="cvArt" data-cv={id}>`, then one `<span>` per layer (class `cvL` plus the layer's own classes, from `dec11-cover-layers.json`, bottom to top), then the strip (`cvL cvStrip`, the pass's own color along the bottom, as the other covers have).
- **The CSS** is `dec11-covers.css.txt` as it is: the box's base, each layer's picture (seeded SVG tiles, made once), and their keyframes (renamed `cv…` so they don't clash). A plain global stylesheet suits it best, since everything is keyed by `data-cv`; a CSS module works too if the class names are kept with `:global`.
- **Where:** first inside the trail pass's top (`TrailPassCard`'s `.hd`) and inside the menu's pass chip, behind the words. Both get `isolation: isolate` (so the box's `z-index: -1` stays inside them) and the chip `position: relative; overflow: hidden`. The shop's previews use `TrailPassCard`, so they move too.
- **The data:** `PassCover` gets a kind for these, `{ id, name, animated: true, unlock? }`. `coverBackground` gives them a plain dark fill (the box covers it). `.hd[data-cover]`'s ring stays hidden and its words keep their shadow.
- **Reduced motion:** every layer holds still (the CSS has the rule).
- **Many passes at once** (Who's Hiking? shows several): fine, they're transforms and background positions. If it's ever slow on the phone, pause the covers of passes that aren't the picked one.

### 4.3 Earning Golden, Prismatic and Nightmare

Three new unlocks in `content/unlocks.ts` (58, sections 13 and 17), kept on `pass.unlocks` like the rest. Like every unlock, Custom hikes and the Gallery don't count.

| Unlock | Earned when | Progress in the shop |
| --- | --- | --- |
| `goldenCover` | [10] summits | `SUMMITS 7 OF 10` |
| `prismaticCover` | every biome on the pass's BIOMES VISITED list | `BIOMES 9 OF 12` |
| `nightmareCover` | [3] Black Diamond summits | `BLACK DIAMOND SUMMITS 1 OF 3` |

- They're read from the pass's Past Hikes (`UnlockRecord.hikes`): summits that aren't Custom; Black Diamond summits that aren't Custom; and for biomes, add `biomes` to `UnlockHike` (from `PastHike.biomes`) and take every non-Custom hike's.
- An older pass earns them from the Past Hikes it has when it loads (up to its [50]).
- The covers show locked in the shop until earned, with the goal and the progress, exactly as the flags you unlock do (`FlagsCategory`); then they can be bought. The earned notice and the words come from `SHOP_UNLOCK_HOW` and the progress words (game text).

## 5. The weather colors

Mock-ups: `colors-rain-downpour.png`, `colors-thunderstorm.png`, `colors-heatwave-mirage.png` (and `colors-today.png`, today's rain, to compare). CSS: `tools/dec11-colors.css.txt`.

### 5.1 Rain: Downpour

- **The look:** three depths of rain, far, middle and near, each a different tile size and speed, with streaks of different lengths and brightness, under a dark cloud drifting slowly across. It never looks like it repeats.
- Replace `.fill[data-look='rain']` and its `@keyframes rain` in `PlayerColor.module.css` with the file's. Its shade stays `#4E6E91`. Its minigame keys: `#24384f`, `#3c5a7c`, `#e4f0ff`, `#587da3`.

### 5.2 Thunderstorm (new)

- **The look:** heavy slanted rain at two depths under dark clouds, and every [5.5 s] a double flash of lightning.
- `{ id: 'thunderstorm', name: 'Thunderstorm', shade: '#31506F', look: 'thunderstorm', keys: ['#1b2a3c', '#31506f', '#e4f0ff', '#4c7096', '#ffffff'] }`, right after Rain. `ColorLook` gets `'thunderstorm'`. Price [4] prismatic caps.

### 5.3 Heat Wave: Mirage

- **The look:** broken, wavy lines of hot air rising and sliding sideways at two depths, a soft glare drifting slowly across, and a gentle pulse.
- Replace `.fill[data-look='heatwave']`, `@keyframes heat` and `@keyframes haze` with the file's. Shade and keys stay.

### 5.4 Timings

`BALANCE.cosmetics.colors.loopSec`: `rain: 0.62`, `rainClouds: 9`, `thunderstorm: 0.5`, `thunderClouds: 12`, `thunderBolt: 5.5`, `heatwave: 1.6`, `heatwaveHaze: 1.3`, `heatwaveGlare: 7`. `colorVars` sets `--loop`, `--loop2` (clouds, or haze) and `--loop3` (the bolt, or the glare) for these three, as it does for Heat Wave's haze today.

### 5.5 The Party Color flag and minigames

- **The flag's pixels** (`flagMotion.ts`), still and moving: Rain gets streaks of two or three lengths at two speeds over a darker top; Thunderstorm is darker still and, at the bolt's moment, every pixel brightens for two frames; Heat Wave's bands wobble and break into dashes. Keep each recognizable at the flag's size.
- **In minigames** a hiker in these colors steps through their `keys` as today.
- Under reduced motion they hold still, like the others.

## 6. Saving

- **Covers:** new cover ids on `pass.style` (the equipped cover) and in owned looks. An unknown cover id (an older game reading a newer save) is already ignored (`isPassCoverId`).
- **Colors:** `thunderstorm` joins the player color ids; an unknown one already falls back.
- **Unlocks:** the three new ids on `pass.unlocks`; an older pass earns them on load (§4.3).
- No `saveVersion` bump needed if these readers already drop unknown ids; check, and bump if not.

## 7. Tests

- **Posters:** the list matches the folder (80); the ten keys; Pile Dive's poster is `pile-jump`.
- **Pile Dive:** the card's id stays `pile-jump` and its name is Pile Dive; the minigame's id stays `pileJump`.
- **The pick:** renders two halves with their names and lines; the last pick's half has LAST TIME; a click on either half calls `setDevice`; Enter picks the last.
- **Covers:** the nine are listed in order with their prices; the animated ones render a `cvArt` box with their layers and a strip; the three earned ones are locked until their unlock; each unlock's rule (10 summits, every biome, 3 Black Diamond summits), with Custom hikes not counting, and its progress words.
- **Colors:** Thunderstorm after Rain at [4] prismatic; the three looks' loops from balance; their keyframes in the CSS; the flag's look moves and holds still.

## 8. Claude's calls (for Wyatt to check)

- **The animated covers** are six of the animated player colors made into scenes (Aurora, Galaxy, Ocean, Fiery as Campfire, Snow as Snowfall, Lava Lamp), at [4] prismatic caps like the animated colors.
- **The earned covers' prices** match the flags you unlock: Golden [150] golden, Prismatic [10] and Nightmare [12] prismatic.
- **The goals count from Past Hikes** that aren't Custom, so they follow the same rule as every other unlock.
- **Thunderstorm's minigame keys** include a white step, its lightning.

## Files in this package for this spec

- `art/posters/*.webp` (10) → `public/assets/posters/`.
- `mockups/pick-split*.png` (3), `covers-*.png` (2), `colors-*.png` (4) → `docs/mockups/dec11/`.
- `tools/zzPick.tsx`, `tools/dec11-covers.css.txt`, `tools/dec11-cover-layers.json`, `tools/dec11-colors.css.txt` → `docs/mockups/dec11/tools/`.
