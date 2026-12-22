# Update notes: Dec 21 (part 2): Showqueen Gdog, Modern Art Erin, balance changes, Citro Tub, posters and sounds, and the Booklet

Two specs:
- **77** (`77-new-hikers-citro-tub-and-sounds.md`), with its words in `77-game-text.md`.
- **78** (`78-the-booklet.md`): the tutorial booklet, with every word in `78-booklet-text.md`.

Both follow spec 76, which is still being built.

## What's in it

| Section | What |
| --- | --- |
| 1 | **Showqueen Gdog's paths:** Showgirl (Academic), We'll Split It (Chef), Table Dancer (Entertainer). |
| 2 | **Modern Art Erin**, a new Erin variant with Wyatt's art: Beautiful View (Scout), Art Gallery (Moneymaker), Up to Interpretation (Crafter). |
| 3 | **Anni's Wine Expert** path is Chef. |
| 4 | **Loki is a boy** in every line. |
| 5 | **Hershal's Wise:** no Level 4, and a new Wise III that doubles XP. **Mitchell's Wine Tasting:** II and III swap, and the new II sells his Wine for 2–5 more caps. |
| 6 | **Citro Tub:** Gone Fishin's game in the tub. It has bottles with tags, deeper ones slower and fuller, and chests the hardest. The luck Citro Tub goes. |
| 7 | **Rocco's Shell Game is Raccoon Shuffle**, the opportunity version. |
| 8 | **15 posters.** |
| 9 | **11 sounds** that were silent. |
| 10 | **Spec 76's trait icon fallback is dropped.** Trait icons stay as they are. |

**Spec 78, the Booklet:**

| Section | What |
| --- | --- |
| 2–3 | **The booklet window:** 34 pages, one at a time, with a tab on top of each, a contents page with clickable tabs, colored links between sections, and arrows that flip the page. CONTENTS and ✕ are always there. |
| 4 | **The look:** Wyatt's pamphlet, with cream panels, colored tabs, the sunburst, halftone dots, misty pines and his cut-outs. Poppins and Archivo Black. |
| 5 | **The pages as data**, with the game's own numbers filled in. |
| 6 | **Live demos from real game pieces:** the move rules on a little trail, the real wheel, the Scavenge window, item cards, a challenge to play, the Team Builder and more. |
| 7 | **The secret line** about SYLLABUS on the Settings page, under a tiny acorn. |
| 8 | **It opens** from the menu's Tutorial row and from Settings, in a hike too. |
| 9 | **Finn's guided tutorial goes away.** |
| 10 | **The art:** 62 cut-outs from Wyatt's three sheets, each on its page. |

## Files

| In this package | Goes to |
| --- | --- |
| `77-new-hikers-citro-tub-and-sounds.md`, `77-game-text.md` | `docs/design/` |
| `UPDATE-2026-12-21b-hikers-citro-tub-sounds.md` | `docs/` |
| `mockups/citro-tub.png` | `docs/mockups/dec21b/` |
| `portraits/modern-art-erin.png`, `portraits/list/modern-art-erin.webp` | `public/assets/portraits/` (and `list/`) |
| `posters/*.webp` (15), `posters/thumb/*.webp` (15) | `public/assets/posters/` (and `thumb/`) |
| `sounds/sfx/*` (32: 16 sounds as `.ogg` and `.mp3`) | `public/assets/audio/sfx/` |
| `assets/portraits/modern-art-erin.png` | `assets/portraits/` (Wyatt's original) |
| `assets/booklet/` (5 files and `cutouts/`) | `assets/booklet/` (for the booklet: the three art sheets, the two pamphlet pages and the cut-outs) |
| `tools/audio/dec21_sounds.py`, `tools/audio/rec/*.mp3` (17 trimmed clips, about 1 MB) | `tools/audio/` |
| `tools/dec21b-citro-tub-board.py` | `tools/` |
| `sounds-alternates/` | **Not for the repo:** two other whirrs for Wyatt to compare |
| `78-the-booklet.md`, `78-booklet-text.md` | `docs/design/` |
| `mockups/booklet-*.png` (9) | `docs/mockups/dec21b/` |
| `booklet-art/webp/*.webp` (62 cut-outs) | `public/assets/booklet/` |
| `booklet-art/fonts/*` (5 `.woff2` and 2 license files) | `public/assets/fonts/` |
| `assets/booklet/cutouts/*.png` (62) | `assets/booklet/cutouts/` (the full-size cut-outs) |
| `assets/booklet/art-sheet-2.png`, `art-sheet-3.png` | `assets/booklet/` (Wyatt's second batch, the originals) |

**Reference only:**
- `tools/dec21b-citro-tub-board.py` shows how the mock-up was drawn. Nothing in the build or the tests needs it.
- `dec21_sounds.py` needs what `render.py` needs: numpy, scipy and ffmpeg.

**CLAUDE.md:** add two rows to the design-doc table:

| `docs/design/77-new-hikers-citro-tub-and-sounds.md` | Dec 21, part 2: Showqueen Gdog's Skill Trails (Showgirl/Academic, We'll Split It/Chef, Table Dancer/Entertainer); Modern Art Erin, an Erin variant (Beautiful View/Scout, Art Gallery/Moneymaker, Up to Interpretation/Crafter; treesDec21.ts, effectsDec21.ts); Anni's Wine Expert path as Chef; Loki is he; Wise without Level 4 and a new Wise III (XP doubled: Hershal, Dogs, hikers on his tile); Wine Tasting II sells for more, III is the old II; Citro Tub is Gone Fishin's game (id `goneFishin`) with bottles by depth (small/medium/big prizes, slower deeper; chests hardest) and the luck Citro Tub removed; Rocco's Shell Game named Raccoon Shuffle (opportunity); 15 posters; 11 sounds from Wyatt's recordings (tools/audio/dec21_sounds.py); spec 76's trait icon fallback dropped. SAVE_VERSION 71, PASS_VERSION 8. Mock-up in docs/mockups/dec21b/. |
| `docs/design/78-the-booklet.md` | Dec 21, part 3: the tutorial is a booklet like Wyatt's pamphlet (BookletWindow in src/ui/booklet/, pages in src/content/booklet/pages.ts, words in 78-booklet-text.md): 34 pages in four sections (Gameplay, Hikers, Getting Started, Advanced), contents with clickable tabs, colored links, a 3D page flip, live demos from real game pieces (src/ui/booklet/demos/), the SYLLABUS secret line on the Settings page; opens from the menu's Tutorial row and from Settings; Finn's guided tutorial (src/tutorial, src/ui/tutorial, src/content/tutorial) removed; numbers via src/ui/booklet/numbers.ts; 62 cut-outs of Wyatt's art in public/assets/booklet/ (placements in §10.1); Poppins and Archivo Black. Mock-ups in docs/mockups/dec21b/booklet-*.png. |

## Branches

**Spec 76 first:**
- Spec 76's remaining PRs go first.
- `dec21-gallery` leaves out §5.4's icon fallback (spec 77, §10).

**Then spec 77, in this order, one PR each:**
1. **`dec21b-art-and-sounds`:**
   - §8: the posters and `POSTER_KEYS`, and drop `art: false`;
   - §9: the sounds, the manifest, `33-sound-list.md`, CREDITS and the README line;
   - Erin's portrait files and `assets/`.
2. **`dec21b-hikers`:** §1–5, with **both version bumps** (SAVE 71, PASS 8) and all of §11's migrations, the Citro Tub ones included.
3. **`dec21b-citro-tub`:** §6 and §7.

**Then spec 78, one PR each:**

4. **`dec21b-booklet`:**
   - the window, the look, every page's words and cut-outs, the contents, the flip, links, the secret, and where it opens;
   - Finn's guided tutorial removed;
   - the fonts, the art, and `78-*.md`.
   - Pages show their words full width until their demo comes.
5. **`dec21b-booklet-demos`:** §6. The 11 must-haves first; the PR lists anything left.

Each PR lists its Claude's calls and the [bracketed] numbers it added.

## Sounds: what's still silent

Wyatt's recordings filled 11 of the 24. **13 are still silent:**

| Id | When it plays | What it should sound like |
| --- | --- | --- |
| `train.grab` | Train!, grabbing dropped gear | A bright little pickup chime with a soft thump |
| `berryPatch.nom` | Berry Patch, a bear starts eating | Two greedy chomps and a snuffle |
| `leafSearch.wave` | Beach Glass, a wave shifts the stones (Tiers IV–V) | A small wave washing up and back, pebbles clinking |
| `mg.dodge.sunSpot` | Dodge, touching a sun spot | A bright chime |
| `night.foxes` | The Foxes night event | A fox scream |
| `voice.man.cheer`, `voice.woman.cheer` | Any man or woman hiker: level up, passed challenge, Wonder | A happy "Yes!", "Yay!" or "Woo!" |
| `voice.dog.cheer`, `voice.dog.oof`, `voice.dog.yawn` | Any dog hiker: the same; injury or failure; Sleep | A happy bark or two; a whimper; a yawn or a sigh |
| `voice.cat.cheer`, `voice.cat.oof`, `voice.cat.yawn` | Any cat hiker: the same | A happy meow; a hiss or yowl; a purr |

**Which recording went where:**

| Sound | Recording |
| --- | --- |
| Vending machine whirr | The electric motor's spin-up. The other two motors are in `sounds-alternates/` to compare. |
| Haunted box rattle | The old wooden door's two rattles, each with the door creak behind it. |
| BOO | The opening door, then the ghost. |
| Rake | The two leaf rustles and a cut of the long leaves recording. |
| Pile Dive landing | Two crunches from leaves crunching. |
| Honey pot | The slime impact. |
| Dodge burn | The sizzle. |
| Raccoons | The metal pots. The Raccoon Gang gets a longer, faster cut of the same. |
| Coyotes | Six seconds of the coyote howl and barks. |
| Hyenas | Both laughs, one picked each time. |

## Posters: what's still missing

**After these 15:**
- Blisters, Upset Stomach, Splinter and The Woods Monster still show "POSTER COMING SOON".
- 26 still use their older card art:
  - Thirsty Trail, Heavy Pack, Sunburn, Fox with a Specific Taste, Tummy Rumbling, Tourist Trap, Black Cat;
  - Rolled Ankle, Cold Snap, Allergy Season, Bug Bites, Crow Collector, Frozen Fingers, Lost Map;
  - Leeches, Stampede!, Fallen Branch, Predator's Den, Snake Salesman, Hikers Exchange;
  - Old Trail Sign, Old Firewatch Tower, Ruins, Predator Bait, Hungry Animals, Raccoon Friend.

## Checking it

1. **Gallery → Minigames:**
   - Citro Tub shows the tub and bottles with tags. Deep ones are slower; chests are hardest.
   - Raccoon Shuffle shows twice, once under challenges and once under opportunities, with no Rocco head.
2. **Posters:** a new hike or the Art gallery shows the 15. Trail Blocked! has its four versions.
3. **Hiker Select:**
   - Showqueen Gdog is pickable with three paths.
   - Modern Art Erin is there (unlock with a key or DEV).
   - Anni's Wine Expert tab is Chef.
4. **A hike with Erin:** craft to see face-up cards and changed cards with their backs; use Binoculars at Beautiful View 2 and 3.
5. **Hershal:** Wise stops at Level 3; Wise III doubles. **Mitchell:** II sells, III is Lucky.
6. **Sounds:**
   - Debug → Sound tab: the 11 ids play.
   - In the game: the Bountiful Ranger Station's boxes, Leaf Raker, Pile Dive, Berry Patch's honey, Dodge's fire walls, the vending machine, and the four night events.
7. **An old save** with Hershal's Wise at 4 or Mitchell's Wine Tasting II: the points come back, with a log line.
8. **The booklet:**
   - Menu → SINGLEPLAYER → Tutorial opens it on the contents.
   - Flip with the arrows and the keys. A section tab jumps, and so does a link (BACK returns).
   - Tap the acorn on Settings (p. 33) to see the secret line.
   - Open it from Settings in a hike; ✕ returns to the hike.
   - Try a phone held sideways.
   - The old Tutorials window and Finn's hike are gone.
9. **The demos:**
   - Move Wyatt on each kind of line (p. 4), and open the wheel (p. 7) and the Scavenge window (p. 8).
   - Play a round of a challenge (p. 16), and PICK MY TEAM (p. 32).
   - Afterwards, the pass's caps, unlocks and slots are unchanged.

## The words

- Spec 77's words: `77-game-text.md`.
- The booklet's words: `78-booklet-text.md`. Wyatt edits these in the Doc **HITWO Booklet: the tutorial's words**.

## The booklet's art

Wyatt sent everything the booklet asked for: three sheets in all, cut into 62 pieces. Spec 78 §10.1 says which page each goes on.
- **Spares:** `golden-key`, `slot-hearts`, `trophy-watercolor`, `stump` and `camp-stove-red` are on no page yet. Wyatt can swap any of them in by name.
- **Still wanted, optional:** a misty pine forest of his own for the backdrop. Until then, it uses the game's.
- Claude Code adds anything else it wants to this list in its PR.
