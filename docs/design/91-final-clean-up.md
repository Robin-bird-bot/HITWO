# 91. The final clean-up (December 24)

Wyatt, December 24:

> I added the art, the trader, and some music. The Woods Welcome is for the Woods Monster opportunity. Molten Jelly is for the first section in black diamond, Burnt forest is second, and Lava Rumble is the finale. Let's also make it so that in Black Diamond these are the only tracks that play on the map--so no weather or night tracks, just these. Make sure they loop properly. Let's make this the final clean-up update before it's ready--looking over and fixing the final things and little details before being ready.

He then picked these extras: clear out the "later" leftovers, a screen-by-screen check, and a bot playthrough test. The Trader is called **Allen** and gets a voice. Magic Dust keeps its name. The Woods Monster's two posters get stand-ins made from his entrance's art until Wyatt draws real ones.

**When:** in the combined package of Dec 25 (`UPDATE-2026-12-25-co-op-camp-and-final-clean-up.md` has the order). Sections 2 to 6 (the content and the small fixes) are their own branch and can go any time after the co-op branches. Sections 7 and 8 (the bot playthrough and the screen-by-screen check) go **last**, after everything else in the package is merged, since they look over the whole game. They fix what they find, in their own PR (or two, if it's getting big).

## 1. What's in it

| | What | Section |
| --- | --- | --- |
| Music | Black Diamond's three songs, and only those on its map | 2.1 |
| Music | The Woods Welcome for the Woods Monster's gift | 2.2 |
| Music | The loops, and a check that they hold | 2.3 |
| Art | Allen's portrait in his stall and the Gallery | 3.1 |
| Sound | Allen's voice | 3.2 |
| Words | Allen's name where he speaks or is logged | 3.3 |
| Art | Six items get Wyatt's pictures; the packing sheets remade | 4.1 |
| Art | The Woods Monster's two stand-in posters | 4.2 |
| Clean-up | The "later" leftovers | 5 |
| Clean-up | Little details found while checking | 6 |
| Test | The game plays itself, start to finish | 7 |
| Check | Every screen, on a laptop and a phone | 8 |

## 2. Music

### 2.1 Black Diamond's three songs

| Area | Piece | File | Song |
| --- | --- | --- | --- |
| The Ashes (section 1) | `nightmareAshes` | `sv-volcano-mines` | Volcano Mines (Molten Jelly), a placeholder (2.4) |
| The Embers (section 2) | `nightmareEmbers` | `the-burnt-forest` | The Burnt Forest (Wyatt's, Suno) |
| The Blaze (the finale) | `nightmareBlaze` | `lava-rumble` | Lava Rumble (Wyatt's, Suno) |

- **The files** (`.ogg` and `.mp3`, in the zip) go to `public/assets/audio/music/`. Each piece has one version, `day`. The manifest entries are in the zip's `manifest.json` (the four new lines at the end, in the file's one-line style).
- **What plays on the map:** `areaPieces` already puts the area's piece first, and with files on disk it wins over the weather's songs and the Boreal Forest's. It has only a `day` version, so nothing changes at night, in rain or in snow. This is all Wyatt asked for, and it comes from the files alone.
- **The weather's touch:** `weatherEffects` would still sweep the music in wind and wobble it in a heatwave. It's off for Black Diamond's songs, as it is for a weather's own song: `AREA_PIECES` (every `AREAS[].music`) joins the `ownSong` check.
- **Only the map.** Windows keep their own songs: minigames, opportunities, Ranger Stations, the summit, the Woods Monster. A night event's window has no files of its own, so the area's song carries on under it, as now.
- **Custom's Nightmare Lands** plays the Embers' song, The Burnt Forest (spec 56, section 16; `areaDef(area ?? 1)`). **Past the Blaze** (`areaDef` clamps to the last area), Lava Rumble keeps playing.
- `notes/91-prototype.diff` has all of this working, with `npx tsc -b` and lint clean.

### 2.2 The Woods Welcome for his gift

Spec 84 (section 6) had The Woods Await play for both of his versions. Now:

- **His challenge** (the Dodge): The Woods Await, as now.
- **His gift** (the opportunity, three tomes): **The Woods Welcome**, the piece `woodsWelcome` (`the-woods-welcome`, one `main` version). It comes the same way his song does: from the top on the cue `song`, cutting what's playing (`immediate`, `cut`). It plays until he has left.
- **How:** a `gift` flag on the music scene. `HIS_GIFT_SONG` is `HIS_SONG` plus `gift: true`. `minigamePieces(game, boss, tier, gift)` gives `['woodsWelcome', 'woodsAwait']` for the gift, so without its file the gift falls back to The Woods Await. `WoodsMonsterEntrance` preloads the version's piece and sets the version's song (its effect's dependencies gain `version`; it's fixed at mount).
- The burst after his Dodge (`GameScreen.tsx`, `useMusic(burst ? HIS_SONG : null, …)`) only follows the challenge, so it stays as it is.

### 2.3 The loops

Each song was cut into an intro and a loop, the way The Woods Await was (spec 84):

| Piece | Length | Loop | Bars | Tempo | How sure |
| --- | --- | --- | --- | --- | --- |
| `woodsWelcome` | 129.4 s | 22.500 → 128.430 s | 66 | 149.5 | Good: a section change at the join, on the beat (it was the cleanest place in a song that wanders) |
| `nightmareAshes` | 143.2 s | 11.700 → 142.181 s | 56 | 103.0 | Very good: a steady grid, the join matches beat for beat |
| `nightmareEmbers` | 119.5 s | 25.211 → 118.538 s | 56 | 144.0 | Very good |
| `nightmareBlaze` | 174.2 s | 67.704 → 173.244 s | 64 | 145.5 | Good: the same groove either side |

- **How:** `tools/audio/song-loop.py` (new, in the zip): the general form of `woods-await-loop.py`. Suno's songs wander in tempo, so it loops on the tracked beats when they do, scores every pair of bar lines on how alike the music before and after them is, checks the best 20 beat for beat, and bakes a short equal-power crossfade into the file just before `loopEnd`. Each file ends 1 s after `loopEnd`. The manifest's `bpm` is the loop's own (bars × 4 beats ÷ its length), so bar lines land on the join.
- **Loudness:** Black Diamond's three are set to about −16 LUFS like the biome songs; The Woods Welcome to about −14 like The Woods Await.
- **For Wyatt:** `loop-seams-listen.mp3` in the zip plays each join in turn (The Woods Welcome, Molten Jelly, The Burnt Forest, Lava Rumble): 8 seconds before the jump back, then 8 after it, with a short gap between songs. If one sounds off, say which, and it gets moved.
- **Claude Code's check:** a test that each new piece's `loopStart` and `loopEnd` fall inside its file's length with at least 0.5 s after `loopEnd` (read the `.ogg` length from its header, or list the lengths in the test from `ffprobe`). Then in the dev server, play each to just before its `loopEnd` (the debug panel's sound section, or a temporary seek) and listen once that it carries on.

### 2.4 Molten Jelly is a placeholder

"Volcano Mines (Molten Jelly)" is from the Stardew Valley soundtrack by ConcernedApe. It's treated like the UNDERTALE placeholders (spec 40):

- Its file starts `sv-`, as theirs start `ut-`, so it's easy to find and remove.
- **The credit line** in Settings (`TopBar.tsx`) becomes: `Placeholder music: UNDERTALE Soundtrack by Toby Fox · Stardew Valley Soundtrack by ConcernedApe`. When the last `ut-` file goes the first half goes; when `sv-volcano-mines` goes, the second.
- If a takedown ever comes, delete the file and its manifest line. The Ashes then fall back to the Boreal Forest's song, as they did before today.
- Wyatt has been told it's a placeholder, and that a Suno song of his own can replace it any time.

## 3. Allen, the Traveling Trader

### 3.1 His portrait

`public/assets/shopkeepers/trader-allen.png` (465 × 800, like the rangers; a crow in a top hat and bow tie, feet at y 767). Mock-ups `91-trader-stall.png` and `91-gallery-allen.png`.

- **His stall** (`TrailShopWindow.tsx`): the dark arched "?" (`.silhouette`) becomes his picture, an `<img>` with the class `.trader`: left 872, top −22, 262 × 450, `object-fit: contain`, bottom, with the rangers' drop shadow. He stands on the grass right of the speech bubble, his feet just above the blanket. Alt text: `Allen, the Traveling Trader`.
- **The Gallery** (Art → RANGERS): his tile and big view show his portrait instead of the "?" shape. `ArtRanger` gains an optional `portrait` (a ranger with no station's own); `RangerArt` uses the first station's, then that. His tile's name is `Allen` and its small line stays `THE TRAVELING TRADER`.
- `.silhouette` and the Gallery's `.trader` "?" style go if nothing else uses them.

### 3.2 His voice

A raspy crow "kaw" that drops at the end, one blip every 2 letters like the rangers'. `allen-voice-preview.mp3` in the zip plays his greeting, then Finn's and the bears' for comparison, then his again.

- **The sound:** `talk.trader` (`talk-trader.ogg` and `.mp3`, in the zip, made with the toolkit). Its recipe joins the ranger voices in `tools/audio/sounds.py`:
  `('trader', 'Allen, the Traveling Trader', 'A short, raspy crow "kaw" that drops at the end.', lambda v: bp(_blip(640, 0.06, 'saw', glide_to=470, lowp=5000, breath=0.6), 700, 2600) * 2.4)`
- **The manifest** (`public/assets/audio/manifest.json`): a `talk.trader` entry after `talk.bear`, like the others (`files: ["talk-trader"]`, `bus: "ui"`, `status: "made"`). Then `sound.md` again (`make_sound_md.py`).
- **The code:** `TRADER_KEEPER` gets `voice: 'trader'` (letters at 34 ms, as now). `useTypewriter`'s comment about the Trader having no voice goes.

### 3.3 His name in words

He's **Allen** where he speaks, is spoken of or is met, and **the Traveling Trader** where his stall is pointed to. The full list is in `91-92-game-text.md`.

- **Allen:** his speech bubble's name, the Gallery tile, the log line for a trade, his "traded out" line, and the reasons a trade can't happen.
- **The Traveling Trader, unchanged:** the map's tile tip and name, the encounter button (`VISIT THE TRADER`), the turn panel's Trader button, his stall's chalkboard (`TRAVELING TRADER`) and its window label.

## 4. Art

### 4.1 The six items

Wyatt's pictures (750 × 1050 sheets) are cropped to their drawing and set on the items' 384 × 384 canvas with a 23 px margin, like most items (`91-item-art-and-allen.png`). Their trimmed copies (`items/trim/`) are in the zip too.

| Item | File | It borrowed |
| --- | --- | --- |
| Cook Book | `items/cook-book.png` | the Instruction Manual's book |
| Home Depot Catalogue | `items/home-depot-catalogue.png` | the Instruction Manual's book |
| Macy’s Catalogue | `items/macys-catalogue.png` | the Instruction Manual's book |
| Ikea Catalogue | `items/ikea-catalogue.png` | the Instruction Manual's book |
| Magic Dust | `items/magic-dust.png` (Wyatt's "Magic Powder") | the Star's |
| Magic Hammer | `items/magic-hammer.png` | the Pickaxe's |

- **The code** (`src/content/items/trinkets.ts`): `catalogue()` takes its art as a fifth argument, and the four calls pass theirs. Magic Dust's `art` becomes `'magic-dust'` and Magic Hammer's `'magic-hammer'`. The comments that say "placeholder art until Wyatt's" go, and so does their line in `docs/ASSETS.md`.
- **Don't re-run `trim_icons.py` over everything:** run on today's repo, it rewrote the seven app icons' trims slightly differently from the committed ones. Commit only the six new trims from the zip (or run it and keep only those six).
- **The packing machine's sheets** (`items-green.png`, `items-thumb.png` and their `.json` maps, in the zip) were remade with these six on `#debug-green-sheet`, with the same item ids and cells. They go to `public/assets/items/green/`. If the sheets' test says they're out of date (an item came in since), remake them the usual way.
- The tests that count item art (173 → 179) change with it.

### 4.2 The Woods Monster's two stand-in posters

`woods-monster.webp` and `woods-monster-gift.webp` (1200 × 1800, and 400 × 600 thumbs), from his entrance's own pixel art: his head on his body as the entrance draws them, scaled up with hard pixels, on the entrance's VHS screen. Dark red for his challenge; night blue with three tomes in front for his gift. Titles in the posters' heavy type (`91-woods-monster-posters.png`).

- They go to `public/assets/posters/` (and `thumb/`), and their keys `woods-monster` and `woods-monster-gift` to `POSTER_KEYS`. The poster tests' counts change with them (the ones that count posters on disk, and the Gallery's walls).
- They're made by `tools/art/woods-monster-posters.py` (in the zip). When Wyatt sends real posters, they replace these files and nothing else changes.
- With these, no card that can come up on a hike shows `POSTER COMING SOON` any more. The placeholder stays in the code as the fallback.

## 5. The "later" leftovers

Words that promise something "later" or "soon" that a player could still see, and code that only existed to show them. Each goes, or gets words that are true today:

| Where | Today | Change |
| --- | --- | --- |
| `TopBar.tsx`, `ObjectiveCard` | "Each section you’ll pick one party goal here. Objectives arrive in a later update." | Nothing uses it: delete it and its styles. |
| `SimpleTop.tsx`, `GoalPill` | The same line, in a pop-out | Nothing uses it: delete it and its styles. |
| `HikerCard.tsx`, the paths tab's empty line | "Their paths come in a later update." | Only a WIP hiker shows it, and there are none. Make it `No paths.` so it's true if one ever comes back. |
| `useTypewriter.ts` | "No voice (the Traveling Trader, until theirs is made)" | Done in 3.2. |
| `Poster.tsx` | `POSTER COMING SOON` | Stays as the fallback (4.2); no card shows it now. |
| `MinigameTesting.tsx`, the menu's and the Gallery's `soon` tags | "coming soon", `SOON` | None is marked `soon` today. The machinery can stay. |

Claude Code also searches for any other line a player could see with "later", "soon", "coming", "placeholder", "WIP", "TBD" or "not yet" in it (game text, not comments or tests), and treats each the same way. Debug and testing screens are left alone.

## 6. Little details

Found while looking for this update:

- **The map's CENTRE button:** `CENTRE` becomes `CENTER`, and its tip "Centre on the selected hiker" becomes "Center on the selected hiker". The game uses American spelling everywhere else ("color"). The code's `'centre'` id can stay.
- **"Grey" in game text** becomes "gray": "Fatigued: grayed out" (crafting), "Fatigued: that card is grayed out." (crafting and scavenging, 4 places), "Afterwards the Wonder turns gray", and the booklet's "cards grayed". Names in code (`greyOf`, `'grey'`) stay.
- **The placeholder credit** gains Stardew Valley (2.4).
- **Left as Wyatt wrote them:** Anni's step `Traveller` and the item names.

## 7. The bot playthrough test

The game plays itself, start to finish, many times, and fails on anything a player could get stuck on. It runs in the engine, with no screens, so it's fast enough for `npm test` in a small form and longer by hand.

**What it plays:**

- Every difficulty: Easy, Medium, Hard, Black Diamond, and Custom with a few rule sets (one with the Nightmare Lands, one with every biome).
- Both lengths, and Endless: KEEP GOING after the summit, for a few more sections.
- Party sizes from 1 to 6, with random hikers from the roster, the holiday hikers among them.
- Pass and play, and online with 2 and 4 players (section 7.2).
- Seeded: each run's seed is printed, so any failure can be replayed.

**How it picks a move (Claude Code's design):** each step, it gathers the moves that could happen for each hiker (move to each neighbor, Move All, scavenge, craft, eat, give, sleep, sit by the fire, tend, use an item or ability, the station and stall actions, END), keeps those `validateAction` accepts, and picks one at random. It leans towards moving on, so a hike finishes. Windows are answered the way auto-pass answers them, with random results: minigames pass or fail at random, choices and picks are random among the ones allowed, the Woods Monster's gift taps a random tome.

**It fails when:**

- anything throws;
- **it's stuck:** nobody has a legal move and the phase can't end, or a window waits for an answer nothing can give;
- **a rule breaks:** a bar outside its range, an item in two places or lost, caps below 0, a hiker on a tile that doesn't exist, the day or phase going backwards;
- **it never ends:** a hike that hasn't reached the summit (or given up) after a generous number of days;
- **a save doesn't come back the same:** at a few random points, `serialize` then `deserialize` gives the same hike, and playing on from either gives the same result.

### 7.1 Sizes

- In `npm test`: a quick form, about 40 hikes across the difficulties and party sizes, that stays under about 20 seconds.
- By hand, `npm run playthrough -- --hikes 2000` (or a `HIKES=2000` variable): the long form, printing a summary (hikes played, days, minigames met, how many reached the summit) and every failing seed.
- Run the long form once for this update, fix what it finds, and put the summary in the PR.

### 7.2 Online

For 2 and 4 players: the same random moves, sent through the online engine's rules (moves wait for everyone's DONE, extra rounds, votes; spec 87), on as many simulated devices. After every phase, every device's fingerprint is the same. A device that drops and rejoins partway (a few runs) catches up to the same fingerprint.

### 7.3 Screens too

The engine run can't see a window that never closes. So once, by hand, the same idea runs in the browser for a few hikes (with auto-pass minigames and skip packing on): a script presses whatever button moves the hike on (END MORNING, CONTINUE, START, the first choice), with a page-error listener. Any error, or a screen where no button moves things on for 30 seconds, is a finding. This one isn't part of `npm test`.

## 8. The screen-by-screen check

Claude Code opens every screen and window in the game, on a laptop and a phone, and fixes anything cut off, overlapping, off the screen, unreadable or wrong.

**The sizes:**

- **Laptop:** 1280 × 800 and 1440 × 900, in Chrome.
- **Phone:** 844 × 390 landscape (`?device=phone`), in WebKit (`tools/webkit-memory/`, which is the nearest to an iPhone's Safari), and 667 × 375 for the smallest phone.

**The screens** (each in the state that fills it most: the most hikers, the longest names, the most items):

1. **The menu:** the title, Who's Hiking? and passes, every main-menu window (Singleplayer: Standard's slots, How Hard?, Custom, Daily; Multiplayer: Pass and Play, Play Together, the Trailhead lobby with 4 players; Tutorial; Shop: packs, keys, looks and a pack opening; Gallery: Minigames, Stamps, every Art section, Past Hikes; Settings: every tab).
2. **Before the hike:** Hiker Select (with Team Builder and Keys), packing on both looks.
3. **The hike:** the map in Simple and Informative modes, the turn panel, a hiker card, the action wheel, scavenging, crafting and its reveal, eating and giving, the Infoboard, the Merchant, Allen's stall, Hot Springs, every Ranger Station theme, a Wonder, a card reveal, a challenge window, a minigame's pop-up and its end screen (one of each family), night and a night event, a level up and the Skill Trails, Presents, the Woods Monster (entrance, Dodge, gift), the summit, the end of a hike, the recap and the score, Endless's KEEP GOING, and each Black Diamond area.
4. **Online:** the Trailhead (the camp, the tent window, the settings board, the kitchen, the workbench and the pouch), Hiker Select and packing online, the waiting strips, a vote, the gift with everyone's taps, a dropped player, each co-op game (Sort Resource with a tool in hand), and the summit board BY PLAYER and BY HIKER.
5. **The booklet:** every page.

**What's kept:** a contact sheet per group (small screenshots, named) in `docs/screenshots/<date>/final-check/`, and a table in the PR of every finding: the screen, what was wrong, and the fix (or why it's left).

**Not in this check:** speed (spec 86 covered it), and anything that needs Wyatt's art or sounds (section 11).

## 9. Checking it (Claude Code)

1. The new tests: the loop points (2.3); Black Diamond's map plays only its area's song by day and night in every weather, and the weather's effects are off for it; the gift plays The Woods Welcome and falls back to The Woods Await without it; Allen's voice is `talk.trader` and its file exists; the six items' art files exist; the two posters are listed.
2. The tests whose counts or names change (posters, item art, music pieces 26 → 30, the Nightmare Lands' fallback test now that the files exist, the RANGERS list's last name).
3. The bot playthrough (7), quick form in `npm test`, long form once by hand.
4. The screen-by-screen check (8).
5. In the game: a Black Diamond hike through all three areas (debug "Everyone near the checkpoint" helps) with the weather changing; the Woods Monster's gift; Allen's stall with his voice.
6. The full `npm test`, `npx tsc -b` and `npm run lint`.

## 10. Claude's calls (for Wyatt to check)

- **The weather's sweep and wobble are off** on Black Diamond's songs too, since "just these" sounded like the songs as they are.
- **Windows keep their own songs** in Black Diamond: only the map plays the three.
- **Allen on the map** is still "the Traveling Trader" (the tile, the button); he's Allen once you meet him.
- **His voice** is a made "kaw", like the rangers' blips. A real crow recording from Pixabay can replace it later (cut it to about 0.06 s).
- **The stand-in posters** say WOODS MONSTER and THE WOODS MONSTER’S GIFT in the posters' type. Wyatt's own replace them.
- **Two loops** (The Woods Welcome, Lava Rumble) were the hardest to find, since those songs wander in tempo. The listening file is the check.
- **CENTER and gray**, for American spelling.

## 11. Left for later, or on Wyatt's side

- **Before the game is shared:** the 17 UNDERTALE placeholders and Molten Jelly (the repo is public). Suno songs replace them as Wyatt makes them.
- **No song of their own yet:** Lake Country (the Meadow's), the Autumn Hardwoods (the Boreal Forest's) and the Glacier Fields (the Alpine's, a placeholder).
- **Posters on old photos:** Stampede!, Fallen Branch and Predator's Den. Real posters for the Woods Monster and his gift.
- **13 silent sounds:** the raccoons, foxes, coyotes, hyenas and raccoon gang at night, and the hikers' voices (the men's and women's cheer; the dogs' and cats' cheer, oof and yawn). 11 placeholder sounds.
- **The phone's water:** Wyatt's check from spec 86 (the map weather Off on his phone).
- **Night events' outcome lines** are Claude's first drafts.
- **The minigame graphics' later round** from December 6.

## Files in this package for this spec

| In the zip | Goes to |
| --- | --- |
| `91-final-clean-up.md`, `91-92-game-text.md` | `docs/design/` |
| `UPDATE-2026-12-25-co-op-camp-and-final-clean-up.md` | `docs/` |
| `files/public/assets/audio/music/` (`the-woods-welcome`, `sv-volcano-mines`, `the-burnt-forest`, `lava-rumble`, each `.ogg` and `.mp3`; `manifest.json`) | `public/assets/audio/music/` (`manifest.json` replaces today's: four new lines at the end) |
| `files/public/assets/audio/sfx/talk-trader.ogg`, `.mp3` | `public/assets/audio/sfx/` |
| `files/public/assets/shopkeepers/trader-allen.png` | `public/assets/shopkeepers/` |
| `files/public/assets/items/` (6) and `items/trim/` (6) | `public/assets/items/` and `items/trim/` |
| `files/public/assets/items/green/` (4: the two sheets and their maps) | `public/assets/items/green/` (replace today's) |
| `files/public/assets/posters/` (2) and `posters/thumb/` (2) | `public/assets/posters/` and `posters/thumb/` |
| `files/tools/audio/song-loop.py` | `tools/audio/` |
| `files/tools/art/woods-monster-posters.py` | `tools/art/` |
| `mockups/91-*.png` (5), `notes/91-prototype.diff`, `loop-seams-listen.mp3`, `allen-voice-preview.mp3` | `docs/mockups/dec25/` |
