# 46. The menu, trail passes and hike slots (December 3)

The game gets a new front door:
- **Each player gets a trail pass,** with their own record, unlocks, caps and 3 hike slots.
- **The game opens on Who's Hiking?**: the passes over the swirling hiker-select paint. Picking one stamps it, it flies off, and a slow white flash opens onto the menu as the menu song starts.
- **The menu is the trail map:**
  - it scrolls slowly up a real trail;
  - three hikers hop from tile to tile to keep up;
  - every so often it fades into another biome with other hikers.
- **Six colored buttons with icons:** Continue, Singleplayer, Multiplayer, Shop, Gallery and Settings.
- **Two parchment windows:**
  - How Do You Hike?, which lists the modes with no difficulties;
  - Pick a Trail Slot, which shows each slot as full trail art.
- **A save code or save file** moves a pass, with all its hikes, to another computer.

Wyatt picked every look here from the concept rounds (Dec 2–3; canvas rounds 6–10). The prototypes in `docs/mockups/menu/prototype/` are the reference for sizes, colors, fonts and timing. **`docs/mockups/menu/whos-hiking-flow.mp4` shows the whole opening with sound.**

**Replaces:** the pixel-art title screen (`39-phase-12c.md`, section 24) and the title's wildlife-only sound (`41-phase-12d.md`, section 7). It also replaces the single autosave (`src/store/autosave.ts`).

**Needs:** Phase 12g and the biome songs (`45-biome-songs.md`) merged first. The menu song is `45`'s `title` piece.

## Contents
1. The flow and the words
2. Who's Hiking?
3. Passes and slots: the data, storage, migration and the save code
4. The menu: the trail map
5. The parchment windows
6. Wiring the screens
7. Sounds and music
8. Settings
9. Numbers for `balance.ts`
10. Tests
11. Ask Wyatt (and the `TODO(wyatt)`s)
12. Not in this update

---

## 1. The flow and the words

### 1.1 The flow

```
Launch → Who's Hiking? ──pick a pass──▶ stamp → fly off → white flash → MENU (trail map)

MENU
 ├─ Continue ──────▶ Pick a Trail Slot (continue) ─▶ the hike's loading screen ─▶ the hike
 ├─ Singleplayer ──▶ How Do You Hike? ─Standard─▶ Pick a Trail Slot (new) ─▶ hiker select ─▶ packing ─▶ the hike
 │                                    └ Endless, Tutorial, Custom, Challenges: SOON
 ├─ Multiplayer, Shop, Gallery: SOON (as on today's title)
 ├─ Settings ──────▶ the Settings window
 └─ the pass chip (SWITCH PASS) ─▶ Who's Hiking? again
```

- **Quitting a hike** (the game menu's Quit, the end screens' title button) goes to the menu, not to Who's Hiking.
- **New hike and Try again on the end screens** go to hiker select for the same slot, without picking a slot again.

### 1.2 The words (CLAUDE.md, writing rules)

- **"Hiker" stays the word for the characters.** A player's profile is a **trail pass**, or **pass** for short, everywhere in the UI. In code it's `TrailPass`.
  - So the menu chip reads **SWITCH PASS**, and the blank card reads **New Pass**. The prototype's earlier mocks said "Switch hiker" and "New Hiker"; this is the only wording change from what Wyatt saw.
- **A hike slot** is one of a pass's 3 places for a hike. In the UI it's a **slot** ("Slot 2"); in code, `slot` (0, 1 or 2; shown as 1–3).
- **Mode:** Standard, Endless, Tutorial, Custom or Challenges. Only Standard exists today.

---

## 2. Who's Hiking?

Prototype: `prototype/whohiking.html`.
- `whohiking.html` is the still.
- `whohiking.html?flow=1&play=1` plays the whole sequence in real time, with the song.
- `?flow=1&t=4.3` is a frame at any time.
- `?punch=1` is the hole-punch alternate.

Stills: `stills/whos-hiking.png`, `whos-hiking-stamped.png` and `whos-hiking-punch.png`.

### 2.1 When it shows
- **Every launch, first thing,** before anything else. No title, no music.
- **From the menu's pass chip** (SWITCH PASS). See section 2.9 for how that version differs.
- **Even with only one pass:** Wyatt wants it first every time. Picking is one click.

### 2.2 The layout (1600 × 1000 stage)

| Piece | Where and how it looks |
| --- | --- |
| Background | `SelectBackground` with a new preset `who`: deep `#0A110E`, moss `#1A2C25`, mist `#3E5449`, glow `#E9B44C`, dim `0.82`. The pull still drifts in a slow circle when the pointer is away (40 s a turn, radius 0.25), as in the prototype. |
| Banner | A parchment box, centered, top 46. It holds the kicker **ON THIS COMPUTER** (Pixelify 13, `#C1502E`, letter-spacing .14em) over **Who's Hiking?** (Alfa Slab One 54). Padding 14/44/12. |
| Pass row | Top 200, centered, gap 46. Each card is 400 × 600, tilted −1.5°, 2° and −1° in turn. |
| Bottom buttons | Centered, bottom 40, gap 16: **⌨ Enter a save code** and **✎ Manage passes**. They are the parchment `.btn` (54 high, Alfa 22, 3 px `#2B2520` border, 5 px drop). |

Parchment everywhere in this update:
- **Paper and ink:** paper `#F6EEDB` (cards `#FBF5E6`), ink `#2B2520`, muted text `#6B5B49`, rules `#B9A98A`.
- **Box:** 3 px ink border, `box-shadow: 0 8px 0 #2B2520, 0 22px 40px rgba(0,0,0,.4)`, plus the faint brown blotches of `.parch::before`.
- **Fonts:**
  - Alfa Slab One for titles, names and big numbers;
  - Pixelify Sans 700, uppercase and letter-spaced, for small labels;
  - DM Sans for sentences.

`passes.css` has every rule.

### 2.3 A trail pass

Every field and where it comes from (layout in `passes.css`):

| Part | Shows | From |
| --- | --- | --- |
| Header (86 high, the pass color) | **TRAIL PASS**, the name (Alfa 34) and **NO. 001** | `name`, `no` |
| Photo (150 circle, ring in the pass color) | The favorite hiker's portrait | `favorite` |
| SUMMITS seal (on the photo's corner) | The summit count | `record.summits` |
| HIKERS + bar | How many hikers this pass can pick, out of every hiker in the game ("21 /44") | Section 3.6 |
| BEST SCORE | The letter of the pass's best finished hike (best = highest `average`), or **—** | `record.best` |
| CAPS, PRISM | Golden and prismatic caps, with the cap drawings from `ui.js` | `caps` (0 until the Shop) |
| BIOMES VISITED · 7 OF 11 | 11 small hexes in slot order; colored once visited, `#E6DAC0` until then | `record.biomes` |
| PATCHES | Up to 4 round sewn patches | `patches` (placeholders, section 3.7) |
| Footer | **LAST HIKED · BOREAL FOREST** and **TODAY** / **YESTERDAY** / **3 DAYS AGO** / **NOV 30**; **NO HIKES YET** before the first | `record.lastBiome`, `lastPlayed` |

- **The hex colors** are each biome's color, in slot order:
  - slot 1: Meadow `#7FA66A`, Oregon Coast `#4E9A9D`, High Desert `#D9A066`, Lake Country `#5E8FB8`;
  - slot 2: Boreal Forest `#2F5B4D`, Marshland `#6E9C7E`, Painted Hills `#B86A8A`, Autumn Hardwoods `#D98A3A`;
  - slot 3: Alpine `#BFD3E6`, Lava Lands `#C1502E`, Glacier Fields `#8FC4D9`.

  Put them on `BiomeDef` as `passColor`.
- **Pass colors (6):**

  | Name | Color |
  | --- | --- |
  | blue | `#2F6FA8` |
  | orange | `#D9642E` |
  | green | `#2E7D6B` |
  | purple | `#7A5AA6` |
  | gold | `#D99A2B` |
  | red | `#C1502E` |

  The menu's buttons use similar colors. That's on purpose.

### 2.4 The New Pass card and the form
- **The last card in the row is always New Pass** (`.pass.new`): dashed, with a striped header and a dashed "+" circle. It reads "Fill out a new pass to start with your own unlocks, caps and 3 hike slots." and **CLICK TO FILL IT OUT**.
- **Clicking it makes the same card a form,** in place:
  - **NAME:** a text box, 1–12 characters, trimmed, with the cursor already in it.
  - **FAVORITE HIKER:** a button showing the pick. It opens a small parchment grid of every hiker this pass can pick (portrait circles, 6 a row), and a click picks one. It starts on a random one. **Only hikers this pass has unlocked are there** (Wyatt, Dec 25), so a new pass shows the ten from the start and gives nobody away. Manage Passes → Edit has the ones unlocked since. While some are still Locked, a line under the grid says "Hikers you unlock show up here."
  - **PASS COLOR:** the 6 dots. It starts on the first color no other pass uses.
  - **Make my pass** (the `.btn.go` in the pass color) is greyed until there's a name.
  - **✕ Cancel** turns it back into the blank card.
- **Make my pass saves the pass and picks it at once.** The new pass goes straight into the stamp (2.5), so it takes no second click.
- **The pass number** is the next one on this computer (one more than the highest; numbers are never reused while a pass with it exists).
- **Up to 6 passes.**
  - With 6 passes, the New Pass card is gone.
  - With up to 2 passes plus New Pass, the cards are full size.
  - With 3 or more, the row scales to 0.85 and shows 4 cards. Past that, **◀ ▶** arrows page the row.

### 2.5 Picking a pass
- **Hover or focus:** the card lifts 18 px, grows to 1.02, and gets a cream and colored ring (`.pass.on`). Sound: `card.hover`.
- **Click, Enter or Space on a pass:** the stamp sequence (2.6). Nothing else can be clicked once it starts.
- **Keyboard:** ← and → move between cards (New Pass included); Enter or Space picks; Tab reaches the bottom buttons.
- **The first click on the page starts audio** (browsers need one). That's this click, which is why the song can start under the flash.

### 2.6 The timeline after the click

Times are seconds from the click. The prototype's flow clicks at 3.7 s, so its times are these + 3.7.

| Time | What happens |
| --- | --- |
| 0.00–0.08 | The pass presses down 5 px. Sound: `ui.click`. |
| 0.08–0.35 | The rubber stamp falls from 760 px above the pass onto its middle (ease-in cubic). The stamp is the SVG in the prototype: wooden knob and handle, a tan block and a dark red rubber. It's 230 × 330 with a drop shadow. |
| 0.35 | **The stamp lands.** Sound: `score.stamp`. The ink mark appears: a double ring 210 across, turned −16°, color `#B4472F` at 0.9 opacity, `mix-blend-mode: multiply`. It reads **CHECKED IN / ✓ HIKE! / DEC 3 · 2026**, with today's date. Over 0.12 s the mark settles from 1.25× to 1× and the pass squashes from 0.97 back to 1. Over 0.25 s the pass shakes ±4 px, dying away. |
| 0.42–0.72 | The stamp lifts away (ease-out) and is gone by 0.80. |
| 0.80–1.55 | **The pass flies off** up and to the right: +1100 x, −1300 y, turning +38°, growing to 1.35× (ease-in cubic). Sound: `dodge.whoosh`. |
| 0.80–1.30 | The other passes drop 1100 px (each 0.05 s after the last, ease-in). The banner rises 300 px; the bottom buttons drop 200 px. |
| 1.05–2.05 | **The white comes up** (smoothstep): a full-screen radial gradient, `#FFFFFF` in the middle, `#FFF8EC` at 60%, `#F4EAD6` at the edge. |
| 1.90 | **The song starts** (`{ place: 'title' }`). The menu mounts under the white; Who's Hiking unmounts. |
| 2.40–5.60 | The white fades away (ease-out cubic, 3.2 s). |
| 1.90–6.90 | **The eyes adjust:** a CSS filter on the menu eases out over 5 s, cubic. It goes from `brightness(2.4) saturate(0.35) contrast(0.7) blur(7px)` to none. |
| from 1.90 | The menu's own intro runs on the song's clock (section 4.7). |

- **Getting the menu ready:** start loading the first map still (section 4.2) as Who's Hiking opens, and start decoding the menu song on the click. The menu should be ready at 1.90.
  - If the still isn't decoded by then, hold at full white (up to 3 s more), then go on.
  - If audio is off or blocked, everything runs on the clock from the same moment.
- **The hole punch** (`?punch=1`) is the alternate Wyatt didn't pick. Don't build it. The prototype keeps it in case.

### 2.7 Enter a Save Code (window)
A parchment window, 760 wide, centered, over the dimmed background:
- **Kicker and title:** **MOVE A PASS** / **Enter a Save Code**.
- **Text:** "Paste the code from another computer, or open a save file."
- **A big text box** (monospace, wraps) and **Open a save file** (a file picker for `.hikepass` and `.txt`).
- **As soon as the code reads,** it shows a small preview of the pass: the header strip, the name, "21 hikers · 2 hikes · best A". The button **Add this pass** lights up.
- **If a pass with the same id is already here,** it asks instead:
  - title: "Wyatt’s pass is already on this computer"
  - message: "Replace it with the one in the code? Its hikes and record will be swapped for the code’s."
  - buttons: **Replace it** · **Add as a new pass** · **Cancel**
- **Errors,** in the window, in plain words:
  - a bad or cut-off code: "That code isn’t complete. Copy the whole thing and try again."
  - a newer save format: "That code is from a newer version of the game. Reload the page to get it."
  - a slot whose hike can't be read: it comes in empty, with a line under the preview: "Slot 2’s hike couldn’t be read, so it was left out."
- **When the pass is added,** the window closes. The new pass deals into the row (the deal animation, 0.7 s) and is focused, not picked.

### 2.8 Manage Passes (window)
A parchment window, 900 wide. Each pass is one row:
- the pass's color strip, its name and number, "21 hikers · 2 hikes";
- the buttons **Edit**, **Copy save code**, **Download save file** and **Delete**.

What the buttons do:
- **Edit** opens the same three fields as the New Pass form, filled in. It saves on **Save**.
- **Copy save code** copies the code to the clipboard. Toast: "Save code copied."
- **Download save file** saves `Wyatt.hikepass` (a text file holding the code).
- **Delete** asks first:
  - title: "Delete Mom’s pass?"
  - message: "Its 3 hike slots and record will be gone from this computer. Copy its save code first if you want a backup. This can’t be undone."
  - confirm: **Delete pass**; cancel: **Keep it**
  - Deleting removes the pass and its slot saves.

### 2.9 Coming back from the menu (SWITCH PASS)
- The menu fades (spotlight) into Who's Hiking, without the fade up from black.
- **The song keeps playing**, ducked by 8 dB while Who's Hiking is up.
- Picking a pass runs the same stamp, flight and white flash. Under the white, the song comes back up to full over 1 s.
  - The menu comes back with its intro already finished (title and buttons in place).
  - The eyes-adjust filter still runs.
- **Picking the pass that's already active** does the same (no shortcut), so it always feels the same.

### 2.10 The first launch, and today's hike in progress
- **No passes yet:** the row shows only the New Pass card, already open as the form, centered.
- **An old autosave** (`hike-in-the-woods/autosave`) becomes Slot 1 of the first pass made (section 3.5). The form says so under its fields: "Your hike in progress will go in this pass’s Slot 1."

---

## 3. Passes and slots: the data, storage, migration and the save code

Put the logic in `src/store/passes.ts` (pure functions that take a `StorageLike`, like `autosave.ts`) and `src/store/saveCode.ts`, with tests. The UI reads it through a small external store, like `gameStore`.

### 3.1 The data

```ts
type PassColor = 'blue' | 'orange' | 'green' | 'purple' | 'gold' | 'red';
type PatchId = 'firstHike' | 'firstSummit' | 'fiveBiomes' | 'allBiomes'; // placeholders, 3.7

interface TrailPass {
  id: string;               // 'p_' + 10 random base-36 characters; kept when moved by save code
  no: number;               // NO. 001 on the card
  name: string;             // 1–12 characters
  color: PassColor;
  favorite: HikerId;        // the photo on the pass and the menu chip
  created: string;          // ISO date
  lastPlayed: string | null;
  lastSlot: 0 | 1 | 2 | null;
  slots: [SlotInfo | null, SlotInfo | null, SlotInfo | null];
  record: {
    hikes: number;          // hikes started
    finished: number;       // hikes that ended (summit or abandoned)
    summits: number;
    best: { average: number; letter: string } | null;
    biomes: BiomeId[];      // every biome a hike of this pass has entered
    lastBiome: BiomeId | null;
  };
  caps: { gold: number; prism: number };   // 0 until the Shop update
  unlocked: 'all';          // no unlocking yet (07-characters.md: "for now every character is unlocked")
  patches: PatchId[];
}

interface SlotInfo {
  mode: 'standard';         // more modes later
  difficulty: DifficultyId; // 'medium' until the difficulty window
  started: string;          // ISO date
  seed: number;
  over: boolean;            // the hike has ended
  recorded: boolean;        // its end is already in `record`
}
```

`passVersion: 1` sits on the stored list (3.2). Bump it when the shape changes, and migrate or discard gracefully, as with `saveVersion` (CLAUDE.md rule 7).

### 3.2 Storage (localStorage, every call in try/catch as now)

| Key | Holds |
| --- | --- |
| `hike-in-the-woods/passes` | `{ passVersion: 1, passes: TrailPass[], last: string \| null }` |
| `hike-in-the-woods/slot/<passId>/<1–3>` | One slot's `GameState`, `serialize`d exactly as the autosave is now |

- **`gameStore` opens one slot at a time:**
  - `open(passId, slot)` loads that slot's save (with the same `LoadFailure` handling as today);
  - `newGame(state)` writes to the open slot and fills its `SlotInfo`;
  - every action autosaves to that key;
  - `close()` lets it go.

  `useGame()` keeps working for the hike.
- **Starting a new hike in a full slot** replaces the old save **only when the new hike starts** (after packing), never when the slot is picked. So backing out of hiker select or packing loses nothing.
- **`lastSlot` and `lastPlayed`** update whenever a slot is opened.
- **Settings stay per computer,** under their own keys (Sound, looks, testing). They're not in passes.

### 3.3 Recording a hike
- **When a hike starts:** `record.hikes` + 1.
- **When the open slot's game first becomes `isHikeOver`** and its `SlotInfo.recorded` is false:
  - `finished` + 1;
  - `summits` + 1 if `state.summit`;
  - `best` becomes the higher of the two by `hikeScore(state).average`;
  - every biome in `runBiomes` that the hike reached joins `biomes`;
  - `lastBiome` is the biome it ended in;
  - `over` and `recorded` become true.

  Saving the flag makes a reload never count it twice.
- **`lastBiome` also updates** whenever a slot is opened (its current biome), so the pass's footer is right mid-hike.
- **Patches** are checked after each record (3.7).

### 3.4 How many hikers a pass has
**HIKERS n / N:**
- `n` is the hikers this pass can pick. With `unlocked: 'all'`, that's every designed hiker (`DESIGNED_HIKERS`).
- `N` is every hiker in the roster, locked ones included.

It matches hiker select's **Show locked** (12g). The bar is n / N wide.

### 3.5 Migration from the single autosave
On start-up, the first time `passes` doesn't exist:
1. **If `hike-in-the-woods/autosave` holds a game that loads,** keep it in memory as "waiting".
2. **When the first pass is made** (2.4):
   1. write the waiting game to its Slot 1;
   2. fill the slot's `SlotInfo` (`started` = today, `seed` from the state, `over` from `isHikeOver`);
   3. **only after that write succeeds,** remove `hike-in-the-woods/autosave`.
3. **If the old autosave can't be read,** leave it alone and say nothing. The old notices for unreadable saves move to the slot that holds the game.

### 3.6 Failure handling
- **The passes list can't be parsed:**
  - keep the raw text under `hike-in-the-woods/passes-broken-<date>`;
  - start with no passes;
  - Who's Hiking says, small, under the banner: "Your passes couldn’t be read. Their hikes are still on this computer."
  - The slot keys stay. A debug-panel button can re-make passes from them later; not needed now.
- **A slot's save can't be read:** the slot shows as **Can’t be read** in Pick a Trail Slot, with the old notice text, and can only be replaced.
- **A save from a newer version:** the slot shows the existing "newer version" notice.

### 3.7 Patches (placeholders)
Four patches, `placeholder: true`, each a round sewn patch (`.pass .patch`) with a simple icon:

| Patch | Earned by | Color | Icon |
| --- | --- | --- | --- |
| `firstHike` | Finishing a hike | `#2E7D6B` | Boot |
| `firstSummit` | Reaching a summit | `#C1502E` | Flag on a peak (the Standard icon) |
| `fiveBiomes` | Visiting 5 biomes | `#2F6FA8` | Compass |
| `allBiomes` | Visiting all 11 | `#D99A2B` | Folded map |

`TODO(wyatt)`: what patches should be, and what earns them.

### 3.8 The save code and the save file

**Contents:**
```ts
{ kind: 'hitw-pass', v: 1, pass: TrailPass, slots: [string | null, string | null, string | null] }
```
Each slot is its stored save text, as is.

**Encoding:**
1. Stringify the JSON to UTF-8.
2. Deflate it with `fflate`'s `deflateSync`, level 9. Add `fflate` as a dependency: it's small, and its sync API makes the tests easy.
3. Encode as base64url.
4. Write it as `HITW1.<LABEL>.<data>.<crc>`:
   - `LABEL` is the name's letters and digits in capitals, up to 8, or `PASS`. It's only a label.
   - `crc` is CRC-32 of `data`, as 8 hex digits.

**Size:** about 2–3 thousand characters for a pass with one new hike, and up to roughly 20 thousand with three long hikes. It's for copying and pasting (or a text message), not for typing.

**Reading a code:**
1. Strip all whitespace.
2. Check `HITW1`, the CRC and `v`.
3. Inflate and parse it.
4. Check each slot with `deserialize`. A slot that fails comes in empty (2.7).

**The save file** is the same text in a file named `<name>.hikepass`.

**Moving a pass:**
- The pass keeps its `id`, so it can replace itself on the other computer.
- It takes the next free `no` there.
- **Add as a new pass** gives it a new `id` and number.

---

## 4. The menu: the trail map

Prototype: `prototype/mapmenu2.html`.
- With no parameters it waits for a click, then plays in real time with the song (music time 0 = the song starts).
- `?t=14` is a still at music time 14 s.
- Inside `whohiking.html?flow=1` it's driven by the flow.

Stills: `stills/menu.png` and `stills/menu-marshland.png`.

### 4.1 The layers, back to front
1. **Two map scenes:** the one showing, and the next one during a fade. Each is a map still (4.2) with its 3 hiker tokens on it.
2. **The shade:**

   ```css
   linear-gradient(90deg, rgba(20,16,12,.55), rgba(20,16,12,0) 45%)
   ```

   It sits across the left, so the panel reads.
3. **The panel:** the title card and the six buttons.
4. **The top-right chips:** caps, and the pass.
5. **The biome tag,** bottom right.
6. **The corners:**
   - the build line and the dev links (Minigame testing; the debug test-hiker picker), small, bottom left;
   - the notice line, as today.
7. **A window** (section 5), when one is open, over a dim layer.

### 4.2 The map stills
- **Seven stills ship in `public/assets/menu/maps/`:** `meadow`, `borealForest`, `alpine`, `highDesert`, `marshland`, `autumnHardwoods` and `glacierFields`.
  - Each is a `.webp`, about 2,100–2,450 × 2,713, 350–800 KB.
  - Each has a `.json`: `{ biome, width, height, tileWidth, tiles: [[x, y], …] }`, with tile centers in image pixels.
- **They're real maps.** They're screenshots of the game's own illustrated map at whole-map zoom (main 4ee1c53), with the paper, labels and tile hexes but no water animation, tokens or UI.
  - That keeps the menu cheap: no land generation on the title.
  - It also looks exactly like what Wyatt approved.
- **The order:** `BALANCE.ui.menu.maps`, starting with the Meadow, then looping. Their names and slots come from `BIOMES`.
- All twelve biomes have a still since Dec 21 (spec 79). The Nightmare Lands aren't in the menu's loop.
- **Loading:**
  - load the first still while Who's Hiking is up;
  - load each next one when its scene before starts;
  - `decode()` before showing it;
  - keep at most two decoded.

### 4.3 The camera (from the prototype's `prep()`)
Each scene draws its still at `s = 2100 / width` (the map is 2,100 stage px wide), with:

```
tx  = min(0, max(1600 − 2100, 1090 − s · mean(tile x)))   // the trail sits near x 1090; the map always covers the stage, so no table shows
y0  = clamp(700 − s · trailhead.y)                         // the trailhead (lowest tile) near y 700
y1  = clamp(420 − s · topTile.y)                           // ends with the top tile near y 420
clamp(y) = min(0, max(1000 − s · height, y))
```

- **The camera climbs from `y0` to `y1`** at a constant **70 stage px/s**, holds **2.5 s** at the top, and the next scene fades in over **1.6 s**. The next scene starts at its own trailhead.
- **A scene lasts** `(y1 − y0) / 70 + 2.5` s, about 20–30 s.
- **Under reduced motion:** no climb (4.10).

### 4.4 The hikers
- **3 per scene,** standing on the trailhead tile at the start, at offsets (0, −18), (−26, 12) and (26, 12) stage px.
- **Who:**
  - 3 at random from the pass's hikers, with no repeats until all have shown;
  - the first scene always includes the pass's favorite;
  - each in their `hikerColor`.
- **The token** is 66 stage px: the portrait (`public/assets/portraits/`, object-position 50% 18%) in a circle on `#E9DFC7`. Around it go a 4 px ring in the hiker's color and a 3 px `#2B2520` outline, with a soft shadow ellipse under it, 12 high.
- **Neighbors:** each tile's neighbors are the tiles whose centers are within 1.9 × the median nearest-tile distance.
- **When each hiker decides:** each has its own clock. The first decisions come at 0.9, 1.35 and 1.8 s; after that, every 1.0–1.9 s at random.
- **Picking the next tile:** at each decision, score every neighbor tile (lowest wins). The score adds up:
  - the distance from the tile's screen y, 0.55 s from now, to the hiker's **target y**. The targets are 510, 560 and 610, one per hiker, so they spread out;
  - a random 0–170;
  - **+90** if it's the tile the hiker just left;
  - **+45** if another hiker is on it;
  - **+400** if the tile's screen x is under the panel (x < 660). This is new: the prototype let them wander behind the buttons.
- **Staying put:** if the hiker is already within 140 px of its target, it stays with a 30% chance.

  This is what makes them go sideways and around, not just up.
- **The hop:**
  - 0.55 s along a straight line, eased (smoothstep), arcing up 80 px (`sin`);
  - in the air the token stretches (scale 0.95, 1.056);
  - on landing it squashes for 0.4 s: `scale(1 + 0.12q, 1 − 0.14q)` with `q = sin(π · landing)`;
  - the shadow stays on the ground and shrinks to 60% at the top of the arc.
- **Plan each scene's hops when it starts,** from a seeded RNG (UI code; a seed per menu visit). Then the hops are just looked up by time, as in the prototype's `pos()`. That keeps it testable.

### 4.5 The fade between biomes
- **The next scene fades in on top** over 1.6 s (smoothstep). Then the old one is hidden (`display: none`) and let go.
- **The biome tag** switches at the fade's midpoint:
  - **THE MEADOW** (`BIOMES[id].caps`, with "THE" where the name takes it);
  - under it: **BIOME 1 · FINN, GDOG, WYATT** (the slot number and the 3 hikers' names).
  - The tag is Pixelify 14 on `rgba(43,37,32,.78)` with a 2 px `#F6EEDB` border, right 40, bottom 40.
- **The ambience** follows the biome (section 7).

### 4.6 The panel, buttons and chips

**The title card:**
- **Position:** left 60, top 56, 560 wide.
- **Look:** parchment, 18/24/16 padding, centered.
- **Text:**
  - the kicker **A FAMILY TRAIL GAME** (Pixelify 13, letter-spacing .3em, `#8A5A2B`);
  - **Hike in the Woods** (Alfa Slab One 64, line-height 1, `#2B2520`).

**The buttons:**
- **Layout:** 26 below the title, gap 11.
- **Each button:**
  - 68 high, parchment, a 3 px border and a 6 px drop;
  - a 70 px icon block on the left in the button's color, holding a 32 px icon in `#F6EEDB`;
  - the label in Alfa 30;
  - a small line under it in Pixelify 11, uppercase, `#6B5B49`.
- **States:**
  - **Hover or focus:** the whole button fills with its color, the text turns `#FFF6E4`, and the icon block turns `#FFF6E4` with the icon in the color. Sound: `ui.hover`.
  - **Pressed:** it moves down 3 px and the drop shrinks to 3 px.
  - **SOON:** 0.6 opacity, a small **SOON** tag at the right, and a click shakes it and says **COMING SOON**, as today's title does.

| Button | Color | Line under it | Does |
| --- | --- | --- | --- |
| **Continue** | `#C1502E` | The last-played unfinished slot: "SLOT 2 · BOREAL FOREST · DAY 4" | Pick a Trail Slot (continue). **Hidden** when no slot holds an unfinished hike; the rest move up. |
| **Singleplayer** | `#2E7D6B` | "STANDARD · ENDLESS · TUTORIAL · CUSTOM · CHALLENGES" | How Do You Hike? |
| **Multiplayer** | `#7A5AA6` | "CO-OP AND VERSUS ON ONE SCREEN · COMING LATER" | SOON |
| **Shop** | `#D99A2B` | "PACKS, HIKERS AND COSMETICS" | SOON |
| **Gallery** | `#2F6FA8` | "CARDS, CHALLENGES AND RANGERS YOU’VE MET" | SOON |
| **Settings** | `#53636F` | "SOUND, CONTROLS AND SAVES" | The Settings window (section 8) |

- **The icons:** copy the six icons from `prototype/ui2.js` (`ICON`: continue, single, multi, shop, gallery, settings) into `src/ui/menu/menuIcons.tsx` as small components (24 × 24 viewBox, `currentColor`). The shop and settings icons cut their inner shapes with `var(--ib)` (the icon block's color), so they read on both states.
- **The top-right chips** (top 26, right 34, gap 18):
  - **Caps:** a parchment chip holding the gold cap and its count, then the prismatic cap and its count (Alfa 24, the cap drawings from `ui.js`).
  - **The pass:**
    - the favorite hiker's portrait (44 circle);
    - the name (Alfa 24);
    - **SWITCH PASS ▾** (Pixelify 10);
    - clicking it goes to Who's Hiking (2.9).
- **The keyboard:**
  - Up and Down (or W and S) move through the buttons, starting on Continue (or Singleplayer).
  - Enter or Space picks.
  - Escape closes an open window.
  - P opens SWITCH PASS.

### 4.7 The intro, on the song's clock
The menu's entrance is timed to the song's beats.
- **The beat:** `B = 60 / bpm` and `beat(k) = firstBeat + k · B`, read from the manifest's `title` piece (97.509 BPM, first beat 0.2047 s). A new menu song then keeps the timing.
- **The music clock:** `m` is seconds since the song started. Add `music.position(): number | null` to `MusicPlayer` (the context's `currentTime − playing.startedAt`, for the current piece). When it's null (audio off or blocked), use wall time from the moment the song was asked for.

| When (`m`) | What |
| --- | --- |
| 0 | The map is already climbing (it starts at `m = 0`, under the white). |
| beat 4 → +2 s (2.67–4.67) | The left shade fades in. |
| beat 6 (3.90) | **The title card drops in** from −260 px (back-out, 0.5 s). Sound: `title.logo`. |
| beat 6.5 (4.21) | The kicker writes on, its width growing from 0 to 100% over 0.6 s. |
| beat 6.6 (4.27) | "Woods" flashes `#C1502E` for 0.6 s, and the title card pulses from 1.06× back to 1× over 0.3 s. |
| beat 7 (4.51) | **The buttons slide in** from −700 px, one every 0.06 s, each over 0.28 s (ease-out cubic). The last is in at about 5.09. |
| beat 8 (5.13) | The top-right chips drop in from −140 px (back-out, 0.45 s). |

- **Wyatt asked for the buttons to come in "much faster":** this is that. They all arrive within about half a second, right after the title.
- **Skip:** a click or key during the intro (from the white peak to the chips) jumps everything to its end. The white is gone, the filter is off, and the title, buttons and chips are in place. The song keeps going.
- **The buttons can be clicked as soon as they're on screen.**
- **Coming back to the menu** from anywhere but Who's Hiking (a hike, hiker select, minigame testing): the spotlight as usual, the menu already settled (no intro). The song starts from the top on its next bar line, as music does.

### 4.8 What the menu does not do
- **No folded-map opening.** The prototype still has it under `?mode=old`; it's retired.
- **No clicking on the map:** tiles, tokens and the map itself ignore the pointer.
- **No pan or zoom.**

### 4.9 Performance
- One `transform` per scene layer (`will-change: transform`), and 3 small token elements per scene.
- At most two stills decoded.
- Pause the animation while the tab is hidden, and resume where it was.
- On phones it's the same stage, scaled (CLAUDE.md rule 8).

### 4.10 Reduced motion
- **Who's Hiking:**
  - the background is one still frame;
  - the cards are simply there;
  - picking a pass shows the ink mark (no stamp tool, no shake, no flight);
  - then a 0.6 s fade through white, with no slow flash and no eyes-adjust filter.
- **The menu:**
  - each map sits still on its trailhead view;
  - the hikers stand on the trailhead without hopping;
  - the biome changes every 20 s with a plain 1.6 s crossfade;
  - the title, buttons and chips are there at once.

---

## 5. The parchment windows

Both open over the menu.
- **What stays behind:** the map keeps moving underneath, under a dim layer `rgba(10,8,6,.55)` and `backdrop-filter: blur(2px)`.
- **Opening:** the window drops in 30 px and fades in over 0.2 s. Sound: `ui.windowOpen`.
- **Closing:** ✕, **◀ Back** and Escape close it. Sound: `ui.windowClose`.
- **The style:** the parchment box of 2.2, with a kicker (Pixelify 14, colored), a title (Alfa 50) and a 50 px square ✕ at the top right.

### 5.1 How Do You Hike? (Singleplayer)
Prototype: `prototype/modes.html`. Still: `stills/modes.png`. This one is new: Wyatt hasn't seen it drawn. It's the agreed content in the agreed parchment style.

**The window:**
- **Position:** 940 × 840, at left 330, top 80.
- **Kicker:** **SINGLEPLAYER · WYATT** (the pass name), in `#2E7D6B`.
- **Title:** **How Do You Hike?**

**The rows:**
- **Five rows,** each 104 high, gap 14. Each row has:
  - a 104 px icon block in the mode's color (52 px icon);
  - the name in Alfa 34;
  - a line in DM Sans 17;
  - something at the right.

| Mode | Color | Line | At the right |
| --- | --- | --- | --- |
| **Standard** | `#2E7D6B` | Three biomes to the summit, with checkpoints. | **PICK A SLOT ▶** |
| **Endless** | `#2F6FA8` | No checkpoints. Keep hiking for the highest score. | SOON |
| **Tutorial** | `#D99A2B` | Short hikes that teach one thing at a time. | SOON |
| **Custom** | `#53636F` | Change the rules: party size, biomes, weather and more. | SOON |
| **Challenges** | `#7A5AA6` | Set hikes to beat, like achievements. | SOON |

- **No difficulties here** (Wyatt, Dec 3). Standard's difficulty and settings get their own window later, once the art style has settled.
  - Until then Standard plays on **Medium**, as now.
  - The footer says so: **DIFFICULTY AND SETTINGS FOR STANDARD COME IN THEIR OWN WINDOW, LATER**.
- **Hover or focus** fills a row with its color (like the menu buttons) and nudges it 10 px right.
- **SOON rows** are at 0.62 opacity. A click shakes the row and says COMING SOON.
- **The icons:** copy them from `modes.html` (`MI`: standard, endless, tutorial, custom, challenges) into `menuIcons.tsx`.
- **Clicking Standard** closes this window and opens Pick a Trail Slot in new-hike mode.

### 5.2 Pick a Trail Slot
Prototype: `prototype/slots.html` (Continue) and `slots.html?mode=new` (New Hike). Stills: `stills/slots-continue.png` and `slots-new.png`.

**The window:**
- **Position:** 1360 × 860, at left 120, top 70.
- **Kicker and title:** **CONTINUE · WYATT’S HIKES**, or **NEW HIKE · STANDARD · WYATT’S SLOTS**, over **Pick a Trail Slot**.

**The slots:**
- **Three slots** in a grid, gap 28, each 610 high, with a 3 px border and 7 px drop.
- **A slot with a hike:**
  - **The art:** the still of the hike's current biome (or its slot's base biome when that biome has no still). It's set at `background-size: 1050px auto` and centered on the still's mean tile position, under a soft dark band.
  - **SLOT 2** tag, top left.
  - **LAST PLAYED** ribbon (`#D99A2B`) on the last-played slot.
  - **The card at the bottom:**
    - the party's tokens (46 px, in their colors) overlapping its top edge;
    - the biome name (Alfa 34);
    - a line: **DAY 4 · AFTERNOON** and, if there's a score so far, **· SCORE B**;
    - chips for the mode (**STANDARD**, in the slot's color) and the difficulty (**MEDIUM**, ink);
    - the progress hexes: **BIOME 2 OF 3** (done ones filled, the current one ink).
- **An empty slot:**
  - dashed, on `#EFE4C9`, with a faded sepia map behind;
  - a dashed "+" circle;
  - **Start Here** (Alfa 34) and **AN EMPTY SLOT**.
- **A finished hike's slot:** the art faded. The card reads **SUMMIT REACHED** or **HIKE OVER**, with **· SCORE A**.
- **Selected:** lifted 8 px with a cream and ink ring. An empty slot gets the ring in green.

**The footer:**
- **◀ Back**;
- a middle line, **SLOT 2 · STARTED NOV 30 · LAST PLAYED TODAY**;
- the main button.

**Continue mode:**
- Only slots with an unfinished hike can be picked. Empty and finished slots are shown but dimmed.
- The last-played slot starts selected.
- **Continue Hike ▶** (`#C1502E`) opens it on its loading screen, as Continue does today.
- Double-click a slot to go straight in.

**New Hike mode:**
- Every slot can be picked.
- The first empty slot starts selected. With none empty, the first finished one; with none of those either, the slot played longest ago.
- **The main button:**
  - on an empty or finished slot: **Start Here ▶** (`#2E7D6B`) goes to hiker select for that slot;
  - on a slot with an unfinished hike: **Replace ▶**. A **REPLACE?** ribbon shows on that slot, and the button asks first:
    - title: "Replace this hike?"
    - message: "Your hike in Slot 2 (Boreal Forest, Day 4) will be gone when the new one starts. This can’t be undone."
    - confirm: **Replace it**; cancel: **Keep my hike**
  - Then it goes to hiker select. The old save goes only when the new hike starts (3.2).
- A finished hike is replaced without asking. Its result is already in the pass's record.

### 5.3 A slot that can't be read
- **The look:** the card reads **CAN’T BE READ**, with the old notice in DM Sans 13.
- **Continue mode:** it can't be picked.
- **New Hike mode:** it's replaced without asking.

---

## 6. Wiring the screens (`src/App.tsx`)

### 6.1 The screens and the hike
- **Screens** become `'who' | 'menu' | 'select' | 'pack' | 'game' | 'minigames'`.
  - The menu's open window is its own state: `null | 'modes' | 'slotsContinue' | 'slotsNew' | 'settings' | 'manage'`.
  - Add the active pass id and the slot chosen for a new hike.
- **The active pass** is remembered as `passes.last`. Who's Hiking still shows on every launch (2.1).
- **The hike:**
  - opening a slot (Continue, or a new hike starting) calls `gameStore.open(passId, slot)` first;
  - `startNew` writes into that slot.
  - **Debug hikes** (the test-hiker picker, the debug panel's new game) use the open slot, or Slot 1 when none is open.
- **The replace dialog** of today ("Start a new hike?") is replaced by 5.2's.

### 6.2 Transitions
- **Every full-screen change still goes through the spotlight** (35, section 10).
- **The one exception is Who's Hiking → the menu,** which is the white flash.
  - Put the white and the eyes-adjust filter in a small `WhiteFlash` component over the stage, driven by the timeline in 2.6.
  - It sits over the spotlight layer.

### 6.3 Retiring the pixel title
- **Delete:**
  - `src/ui/title/TitleScreen.tsx` and its CSS;
  - `pixelScene.ts`, `tinyFont.ts`, `TinyText.tsx` and `titleAmbience.ts`;
  - their tests;
  - their `BALANCE.ui.overhaul.title` and `pixelTitle` entries once nothing reads them.
- **Move** `describeSave.ts` and its test to `src/ui/menu/`.
- **Leave** the art in `public/assets/title/` for now.

### 6.4 New components (suggested)
- `src/ui/who/WhosHiking.tsx` with `TrailPassCard.tsx`, `NewPassForm.tsx`, `SaveCodeWindow.tsx` and `ManagePasses.tsx`;
- `src/ui/menu/MenuScreen.tsx`, `MenuMap.tsx` (scenes, camera, hops), `menuPlan.ts` (the pure planning math, tested), `MenuButtons.tsx`, `ModesWindow.tsx`, `SlotsWindow.tsx`, `menuIcons.tsx` and `WhiteFlash.tsx`;
- `src/ui/parchment/` for the shared window, button and chip styles.

### 6.5 Docs
- In `39-phase-12c.md`, section 24, and `41-phase-12d.md`, section 7: a line saying the title is replaced by `46`.
- CLAUDE.md, the fonts section:
  - Alfa Slab One also sets the menu's title, its buttons and the parchment windows (`46`);
  - Pixelify Sans also sets their small labels and the trail passes (`46`).
- CLAUDE.md's table: a row for this file.

---

## 7. Sounds and music

No new sound files: these reuse sounds from the manifest.

| Moment | Sound |
| --- | --- |
| A pass deals in (each) | `card.deal` |
| Hover a pass | `card.hover` |
| Click a pass | `ui.click` |
| The stamp lands | `score.stamp` |
| The pass flies off | `dodge.whoosh` |
| The title card lands | `title.logo` |
| Hover a menu button or mode row | `ui.hover` |
| Pick a button | `ui.click`; a SOON button plays `ui.error` |
| Open and close a window | `ui.windowOpen`, `ui.windowClose` |
| Replace or delete confirms | `ui.confirm`, `ui.cancel` |
| Save code copied | `ui.toast` |

`TODO(wyatt)`: a stamp sound of its own, later.

**Music:**
- **Who's Hiking at launch:** none.
- **Who's Hiking from the menu:** the title song, 8 dB down (2.9).
- **The menu and its windows:** `{ place: 'title' }`, from the white flash on.
- **Leaving for hiker select:** its own music takes over, as now.

**Ambience:**
- **Who's Hiking:** none.
- **The menu:** the showing biome's day bed, quieter as the title's was: `{ place: 'trail', biome, title: true }`.
  - It switches at each fade's midpoint, to the biome's own bed, or its slot's base when it has none.
  - It replaces the pixel title's day-and-night wildlife.

---

## 8. Settings
- **The menu's Settings** opens the same Settings window as the game (`SettingsWindow`), with a new section at the top, **YOUR PASS · WYATT**. It holds:
  - **Copy save code**
  - **Download save file**
  - **Manage passes**, which closes Settings and opens Manage Passes over the menu (the window of 2.8).
- **The rest of the settings** stay per computer, as now.

---

## 9. Numbers for `balance.ts`

Put these under `BALANCE.ui.menu` and `BALANCE.ui.who`, with `TODO(wyatt)` on the guesses:

```ts
menu: {
  maps: ['meadow', 'borealForest', 'alpine', 'highDesert', 'marshland', 'autumnHardwoods', 'glacierFields'],
  mapWidth: 2100,          // stage px
  trailX: 1090,            // where the trail sits across
  startY: 700, topY: 420,  // trailhead and top tile on screen
  scrollSpeed: 70,         // stage px/s; TODO(wyatt): Wyatt approved 70 in the video
  holdAtTop: 2.5,          // s
  crossfade: 1.6,          // s
  hikersPerScene: 3,
  firstHops: [0.9, 1.35, 1.8],
  hopEvery: [1.0, 1.9],    // s, random between
  hopTime: 0.55, hopHeight: 80, landSquash: 0.4,
  targetY: [510, 560, 610],
  neighborReach: 1.9,      // × the median nearest-tile distance
  scoreJitter: 170, backtrackCost: 90, sharedTileCost: 45, panelCost: 400, panelX: 660,
  stayNear: 140, stayChance: 0.3,
  reducedMotionScene: 20,  // s per biome with reduced motion
  intro: { shade: [4, 2], title: 6, kicker: 6.5, woods: 6.6, buttons: 7, buttonStagger: 0.06, buttonTime: 0.28, chips: 8 }, // beats; shade = [beat, seconds]
},
who: {
  maxPasses: 6, nameMax: 12, slots: 3,
  stampFall: [0.08, 0.35], stampLift: [0.42, 0.72], flyOff: [0.8, 1.55],
  whiteUp: [1.05, 2.05], songAt: 1.9, whiteDown: [2.4, 5.6], adjust: 5.0,
  holdWhiteMax: 3,         // s, waiting for the menu
  duckWhenSwitching: -8,   // dB
  background: { deep: '#0A110E', moss: '#1A2C25', mist: '#3E5449', glow: '#E9B44C', dim: 0.82 },
},
```

---

## 10. Tests

**Passes and slots (`src/store/passes.test.ts`, in-memory storage):**
1. Making, editing and deleting a pass.
   - Numbers go up and aren't reused while taken.
   - Names are trimmed, 1–12 characters.
   - The seventh pass is refused.
2. Each pass sees only its own slots; deleting a pass removes its slot keys.
3. Starting a new hike in a full slot keeps the old save until `newGame` writes. Backing out leaves it.
4. A hike's end is recorded once.
   - It still counts once after reloading.
   - Best keeps the higher average.
   - Summits count only with `state.summit`.
   - Biomes merge without repeats.
5. Patches are earned when their rule is met (placeholders).
6. Migration:
   - the old autosave goes to the first pass's Slot 1;
   - the old key is removed only after the write succeeds (make the fake storage refuse it once);
   - nothing happens with no old save;
   - an unreadable old save is left alone.
7. A broken passes list is kept under its `passes-broken-<date>` key, and the game starts with none.

**Save codes (`src/store/saveCode.test.ts`):**
8. A round trip of a pass with 3 slots: byte-for-byte the same pass and slot texts.
9. Whitespace and line breaks in a pasted code are ignored. The label doesn't matter.
10. A changed character fails the CRC. A cut-off code says it isn't complete. `v` 2 says it's newer.
11. An unreadable slot comes in empty, with its note.
12. The same id: **Replace it** swaps the pass; **Add as a new pass** gives a new id and number.

**The menu's math (`src/ui/menu/menuPlan.test.ts`):**
13. For each of the 7 stills, `tx` and the camera's y keep the map over the whole 1600 × 1000 stage at every moment (no table).
14. The hop plan for a seed is always the same. Every hop goes to a neighbor. No hop lands under the panel unless no other neighbor exists. Each hiker is on screen at least 95% of a scene.
15. The scene timing: duration = climb + hold; the fade starts `crossfade` before the end; the biome tag switches at the midpoint.
16. The intro: at a few music times, the title, button and chip offsets match the table in 4.7. A skip gives the end state.

**The flow (component tests):**
17. Continue is hidden with no unfinished hike, and shows the last-played slot's line when there is one.
18. Singleplayer → Standard → Pick a Trail Slot (new) → hiker select, with the slot carried through.
19. Continue → Pick a Trail Slot (continue), with the last-played slot selected; empty slots can't be picked.
20. Under reduced motion there's no stamp, flight or climb, and the fade is 0.6 s.

**The music:**
21. `music.position()` is null with nothing playing, and counts from the start of the current piece.

---

## 11. Ask Wyatt (and the `TODO(wyatt)`s)

Ask these at the start if they block, otherwise build with the guesses and list them in your summary:
1. **Patches:** what they are and what earns them. Four placeholders for now (3.7).
2. **The caps chip** shows 0 and 0 until the Shop gives caps. Keep it showing, or hide it until then?
3. **The scroll speed:** 70 px/s, as in the video, or slower (around 45) for a calmer menu?
4. **The 6 pass colors** (2.3).
5. **The wording:** "pass" for a player's profile (SWITCH PASS, New Pass, Manage passes), so "hiker" only means the characters.

---

## 12. Not in this update
- **The Standard settings window:** difficulty, Nightmare locked until Hard is beaten, and the run's settings. It comes after the art style settles (Wyatt, Dec 3). Until then Standard plays on Medium.
- **Endless, Tutorial, Custom and Challenges.**
- **Multiplayer** (co-op and versus on one screen).
- **The Shop:** golden and prismatic caps, packs, and the golden and prismatic card variants with their Tier IV perk (the card concepts are on the canvas).
- **The Gallery.**
- **Unlocking hikers** per pass. The pass already has `unlocked`, `caps` and `record` for it.
- ~~**Stills for the Oregon Coast, Lake Country, Painted Hills and Lava Lands.** They need a capture that keeps their water and lava. When they exist, they're just files plus a line in `BALANCE.ui.menu.maps`.~~ Done on Dec 21 (spec 79).
