# 86. Phone lag: the knocked-out grey and the stations' dark (Dec 23)

Wyatt, Dec 23:

> "Can you go through with your safari tool to measure which parts of the games are currently the laggiest on the phone"

and then, of the fixes Claude found: "Let's package this into an update."

- **Branch:** `dec23-phone-lag`, one PR.
- **No version changes**, no new settings and no new words. Nothing looks different: both fixes draw the same picture a cheaper way.
- **A prototype, tried and measured:** `docs/mockups/dec23/86-prototype.diff` (applies to `main` at `b05bed68` with `git apply`; lint, `tsc -b`, the format check and the full `npm test` pass with it). Start from it, then check each section against this spec.
- **Mock-ups** in `docs/mockups/dec23/`:
  - `86-out-slots-before-after.png`, `86-out-slot-zoom.png`: Dodge's bottom bar, before and after;
  - `86-station-dark-before-after.png`: both stations, before and after.

## 1. What Claude measured

**How:** `tools/webkit-memory`, which runs the built game in WebKitGTK (Safari's engine) at iPhone size (852 × 393 at 3×) in Phone mode. Every minigame was played by its bot at Tier III, plus the main screens. Each run logged what a frame costs the web process (CPU ms per frame). A frame needs under about 16 ms for 60 fps.

**Caveat:** this machine draws in software with no graphics chip, so every number is higher than a phone's. Compare the numbers with each other, not with the phone.

The whole sweep is `docs/mockups/dec23/phone-lag-minigames.csv`. Its names are the game ids:
- `abandonedStation` is **Bountiful** Ranger Station;
- `creepyStation` is **Abandoned** Ranger Station.

**The worst, and what this spec does about each:**

| What | Cost per frame | Why | Here |
| --- | --- | --- | --- |
| Dodge once hikers are knocked out (worst in the Woods Monster at Tier V) | 16–114 ms; more with each hiker out | The grey on a knocked-out hiker's slot is a CSS `filter`, redone every frame while the fight moves | §2 |
| Rafting once hikers are out | up to 143 ms | The same, on the hiker tokens | §2 |
| Bountiful Ranger Station | 43–50 ms | The dark is an SVG `<mask>`, redrawn as a full-screen picture every frame | §3 |
| Abandoned Ranger Station | 23–29 ms | The same | §3 |
| The trail | about 270 ms in WebKitGTK | Each redraw of the water's canvas repaints the map under it, tile shadows and all | Wyatt checks on his phone first (§6) |
| Who's Hiking?, the main menu | 47–54 ms | WebGL and very big layers, slow only without a graphics chip | Left (§6) |
| Spooky Ghost!, Find the Object | 17–31 ms | Unclear: hiding the flashlight helped in one run of each and not in the other | Left (§6) |

**Not the cause:** the Woods Monster's candle flames. With them hidden, the fight was just as slow.

## 2. A knocked-out hiker's grey, without a filter

### 2.1 Why

A knocked-out hiker is greyed with a CSS filter in three places:

| Where | Rule | Used by |
| --- | --- | --- |
| `dodge/Dodge.module.css` | `.slot[data-out] { filter: grayscale(1) brightness(0.7) }` | Every Dodge fight's bottom bar |
| `lanes/Lanes.module.css` | the same | Crossing and Train! |
| `gpsUi.module.css` | `.token[data-state='out'] { filter: grayscale(1) brightness(0.75) }` | `HikerToken`: Rafting, Find the Object, the quick games' turn bar, and others |

While the game moves, WebKit redoes the filter on every frame. In the Woods Monster's fight at Tier V (6 hikers, 8 s, seeds 3–6):

| | Seed 3 | Seed 4 | Seed 5 | Seed 6 |
| --- | --- | --- | --- | --- |
| Before | 114.4 ms | 27.4 ms | 15.9 ms | 42.9 ms |
| Filter removed by a CSS override | 2.9 ms | 8.4 ms | 3.0 ms | 3.4 ms |
| With the prototype | 3.6 ms | 5.8 ms | 3.3 ms | 4.5 ms |

- **Rafting at Tier V:** seed 4 went from 142.6 ms (3 out) to 13.4 ms (2 out) with the filter removed, and 10.8 ms with the prototype.
- **Crossing and Train!** showed no difference in the runs; they change too, for one way everywhere.
- **The change:** work the grey out once, as colors, and use a grey copy of the sprite. It looks the same (`86-out-slot-zoom.png`).

### 2.2 `src/ui/minigames/grey.ts` (new)

- **`greyLevel(r, g, b, brightness)`:** the grey CSS's `grayscale(1) brightness(b)` gives one pixel. The weights are `0.2126 r + 0.7152 g + 0.0722 b`, from the Filter Effects spec. The result is times `brightness`, rounded, and kept in 0–255.
- **`greyOf(color, brightness)`:** a color as that grey (`#rrggbb`). It reads `#rgb`, `#rrggbb`, `rgb()` and `rgba()`, and returns anything else unchanged.

### 2.3 The sprites (`dodge/tint.ts`)

- **`tint(img, color, grey?)`:** after the recolor, if `grey` is given, every pixel that isn't transparent becomes `greyLevel(…, grey)`. That includes the outline, as the filter did.
- **`outKey(color)`** = `` `${color}~out` ``.
- **`useTinted`** makes both copies of each color: the tint, and `outKey(color)` at `OUT_BRIGHTNESS` [0.7]. Both are cached in `made`, as today.
- **Dodge, Train! and Crossing:** a knocked-out hiker's slot shows `tints[outKey(color)]`. Until it's ready, it falls back to the tint, then to `person.png`.

### 2.4 The colors

These are the values the filters gave, checked by `grey.test.ts`.

**Dodge's and the lanes' slots** (brightness 0.7):

| Part | Normal | Out |
| --- | --- | --- |
| Name (`color` on `.slot[data-out]`) | `#d3dfaf` | `#989898` |
| The border when it's also active (`.slot[data-out][data-active]`) | `#d3dfaf` | `#989898` |
| Hearts (all unlit when out) | `#52653f` | `#424242` |
| Dodge's red slash (`.slash`) | `#c8423a` | `#424242` |
| The lanes' `{grabs}/{goal}` (`.slotState`) | `#a0b37d` | `#787878` |

**`HikerToken`** (brightness 0.75):

| Part | Normal | Out |
| --- | --- | --- |
| The fill | the hiker's color | `greyOf(color, 0.75)` (inline, in `HikerToken.tsx`) |
| Border and initial | `#111a10` | `#121212` |
| The red slash (`.token[data-state='out'] .slash`) | `#c8423a` | `#464646` |

An animated party color (`useMinigameColor`) is always a `#rrggbb`, so its grey steps along with it.

### 2.5 Tests

- **`grey.test.ts`:**
  - every value in §2.4;
  - `#rgb` and `rgb()` read;
  - `var(--c)` comes back unchanged;
  - results stay in 0–255.
- **`outGrey.test.ts`,** a guard:
  - no rule under `src/ui/minigames/` whose selector has `[data-out]` or `data-state='out'` has a `filter`;
  - it finds at least 4 such rules, so a change in how it reads the sheets can't pass quietly;
  - with today's three rules it fails, naming them.

## 3. The stations' dark, without a mask

### 3.1 Why

`StationScene` (both stations) lays the dark over the station as a full-screen rect with an SVG `<mask>`. The mask is a white screen with black polygons: the headlamp's cone, the ring around the hiker, and the other lights inside the line of sight.

The polygons move whenever the hiker walks or turns. Each time, WebKit draws the mask into a full-screen picture at 3× and blends the dark through it. That was about 80% of a frame.

| Tier III | Before | With the prototype |
| --- | --- | --- |
| Bountiful (`abandonedStation`), seeds 3/4 | 43–50 ms | 17.2 / 17.4 ms (and 16.2 / 15.4 in a second run) |
| Abandoned (`creepyStation`), seeds 3/4 | 23–29 ms | 13.2 / 11.0 ms |

What's left is the game itself: with no dark at all, Bountiful costs 12.3 ms. The new dark costs about 3–4 ms.

### 3.2 The new way (`station/StationScene.tsx`)

**Split the station's drawing in two:**
- **`below`:** the floor, the furniture, the outlines and `lit` (what's drawn before the dark today);
- **the rest:** the light tints, the hiker and `over`.

**Then draw, in order:**
1. **`below`.**
2. **The dark:** `<rect {...screen} fill={DARK} opacity={darkness} />`, with no mask.
3. **`below` again,** inside `<g clipPath="url(#…l)">`. That clip path holds one `<path d={holes([lamp, ring])} />`: the lit area, back at full brightness.
4. **When there are other lights,** `below` a third time, inside the line-of-sight clip (`inSight`, as today), and inside it a `<g clipPath="url(#…o)">` holding one `<path d={holes(lights.map((l) => l.points))} />`.
5. **The light tints, the hiker and `over`,** as today.

**It's the same picture.** Under the light, the floor is opaque, so the second copy covers the dark completely. Everywhere else, the dark covers the first copy as the masked rect did, so `lit` still shows faintly in the dark at `1 − darkness`.

**One path per clip path.** WebKit clips straight to a clip path that holds a single path. A clip path with several children, like a mask, is drawn into a picture first, which would bring the cost back. So the polygons are joined into one path (§3.3), and the lights' line of sight stays a separate clip around theirs.

**No ids inside `below`:** it's drawn two or three times. (Today it has none.)

### 3.3 `station/holes.ts` (new)

**`holes(polys)`:** the polygons (cells) as one path, `M x y L x y … Z` each, in scene units through `sx` and `sy`.
- **Each polygon is turned the same way round:** reversed if its signed area is negative. With the path's nonzero rule, overlapping polygons then join. The cone and the ring always overlap at the hiker.
- **A polygon with fewer than 3 points** is skipped.
- **Its own file,** because a component file may only export components (the `react-refresh` lint rule).

### 3.4 What stays

- `DARK` and `DARKNESS` stay in `station/Flashlight.tsx`.
- **`Flashlight` itself** (Resource Memory's dark from Tier IV) is left as it is: it measured about 4 ms at Tiers IV and V, because its circle moves only when the bot flips a card.
- The camera's clip for big stations doesn't change.

### 3.5 Tests

- **`station/stationDark.test.tsx` (new):**
  - no `<mask` and no `mask=` in the scene;
  - the dark rect has `DARK` and the darkness;
  - `lit` appears twice with no other lights: before the dark, and after it in the clipped copy;
  - `lit` appears three times with one other light;
  - every `<clipPath>` holds exactly one shape;
  - `holes()` turns a clockwise and an anticlockwise square the same way round;
  - `holes()` skips a polygon with fewer than 3 points.
- **`creepyStation/sniffMarks.test.ts`:** it found the dark by `mask="url(`. It now finds the dark rect (`fill="#0b1209" opacity="0.96"`), checks there's no mask, and checks the `?` comes after the last `lit` copy.

## 4. The tools

`tools/webkit-memory/` gains frame cost (the package has the files):

- **`run.py`:** a page can post `cpu-start:NAME` and `cpu-end:NAME|frames`. `run.py` then logs `CPU {"name", "cpu_pct", "cpu_ms_per_frame"}`, from the web process's CPU time (`/proc/<pid>/stat`). Nothing else changes.
- **`lag.py` (new):** writes a scenario that opens minigames with their bot in Phone mode and measures them. It can take seeds, a settle time, a CSS rule for an A/B run (`--ab`) and screenshots.
- **`README.md`:** a "Frame cost (spec 86)" section, with this spec's numbers.

## 5. Checking it (Claude Code)

1. `npm run build && npx vite preview`, then in `tools/webkit-memory/`:
   ```
   python3 lag.py dodge 5 --q '&animal=monster&hikers=6' --seeds 3,4,5,6 --sec 8 > /tmp/m.json && T=400 ./go.sh /tmp/m.json | grep CPU
   python3 lag.py abandonedStation,creepyStation 3 > /tmp/s.json && T=300 ./go.sh /tmp/s.json | grep CPU
   python3 lag.py rafting 5 > /tmp/r.json && T=200 ./go.sh /tmp/r.json | grep CPU
   ```
   **Expect:** the Woods Monster under about 8 ms at every seed; Bountiful under about 20 ms, and Abandoned under about 15 ms; Rafting under about 15 ms.
2. **Screenshots for Wyatt,** with `--shots`:
   - Dodge with a hiker out: the bottom bar should match `86-out-slot-zoom.png`;
   - both stations mid-walk, the cone and ring joined, as in `86-station-dark-before-after.png`;
   - Bountiful with a ranger's beam in sight;
   - Rafting with a token out.
3. The full `npm test`, `npx tsc -b` and `npm run lint`.

## 6. Left as it is, for now

- **The trail's water.** In WebKitGTK, each redraw of the water's canvas repaints the map under it: about 270 ms a frame, and 1.2 ms with the water gone. An iPhone usually gives a canvas its own layer, so this may not happen there.
  - **Wyatt's check:** play the trail on his phone with the map weather Off in Settings (that turns the water off too). If it's clearly smoother, the water gets its own fix.
- **Who's Hiking? (54 ms) and the main menu (47–52 ms):** the swirl is WebGL, and the menu blends big layers. Both are slow here only because nothing draws them on a graphics chip.
- **Spooky Ghost! (31 ms) and Find the Object (17 ms):** hiding their flashlights helped in one run of each and not in the other. Find the Object's out tokens weren't the cause (§2 doesn't change it).
- **The games that redraw the whole screen as they scroll** (9–13 ms): Rope Swing, Rafting, Rock Climb, Trails, Pile Dive and Crossing.

## 7. Claude's calls (for Wyatt to check)

- **The same look,** made a cheaper way, rather than a new look for knocked-out hikers.
- **Crossing and Train!** change too, though they measured no difference, so every knocked-out grey is made one way. The guard test keeps it that way.
- **Resource Memory's flashlight stays** (4 ms), though Claude first counted it as an easy fix.

## Files in this package for this spec

| In the zip | Goes to |
| --- | --- |
| `86-phone-lag-fixes.md` | `docs/design/` |
| `mockups/86-*.png` (3), `notes/86-prototype.diff`, `notes/phone-lag-minigames.csv`, `notes/86-measurements.csv` | `docs/mockups/dec23/` |
| `tools/webkit-memory/run.py`, `lag.py`, `README.md` | `tools/webkit-memory/` (`run.py` and `README.md` replace today's) |
