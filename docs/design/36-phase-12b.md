# Phase 12b: fixes and polish after the first playthrough

Wyatt played the Phase 12 build (the `phase-12-*` branches) on November 28 and asked for these changes. Build them on top of `phase-12-music`, the last Phase 12 branch, or on `main` once Phase 12 is merged. Where this doc and `32` or `35` disagree, **this doc wins**.

- **Prototype:** https://claude.ai/artifact/7Qd1vr2PzS7YCtZaNLusvD (also in `mockups/phase-12b/prototype/`). New in it:
  - the night lanterns: `#night-map`;
  - the night recap: `#night`;
  - the next-step button: the bar's "Everyone acted" button on the main screen;
  - the station sign, the clock wipe, the radio and jukebox, and the rangers' typewriter voices: `#trans`, then "Check in: sign + clock wipe".
- **Pictures:** `mockups/phase-12b/*.png`, listed at the end.
- **Art:** `art/phase-12b/` holds the lantern, the station radio and jukebox, and an example station sign.
- **Sounds:** `audio/sfx/` and `audio/manifest.json` replace the old ones completely. The list is now **370 sounds** (454 files). `33-sound-list.md` is the updated list.
- **Music:** the Meadow (Day and Night) and Wyatt's Andante are in `audio/music/`, with their manifest.

Numbers in [brackets] are first guesses: put them in `balance.ts` with `TODO(wyatt)`. Ideas marked *(Claude's idea)* are mine.

---

## 1. Windows are always on top
Right now the party frames cover the challenge pop-up. Both are `z-index: 30` (`PartyFrames.module.css`, `ChallengeWindow.module.css`), so whichever comes later in the page wins.
- **One stacking scale.** Put it in one place (`src/ui/stage/layers.ts` or CSS variables in `tokens.css`) and move every `z-index` in `src/ui/**/*.module.css` onto it:

| Layer | What's on it |
| --- | --- |
| Map | The land, paths, tiles, tokens, night lighting (section 4) |
| Map UI | Party frames, the wheel, the side panel, pills, map controls, the next-step button (section 7) |
| Windows | Every window and pop-up: challenge, scavenge, craft, wonder, night event, station tabs, infoboard, confirm dialogs, the item card |
| Overlays | The night recap and the hiker picker, the loading screens |
| Transitions | The spotlight, the station sign, the clock wipe |
| Toasts | Toasts and hints |

- **A window opening over the map** also closes the wheel and any frame hints.
- **A test:** open the challenge pop-up with every frame open, and check the pop-up is on top.

## 2. Loading screens wait, and the sound waits for them
- **The first loading screen** (entering the trail) **waits until the trail is fully painted.** That means three things are done:
  - `preloadBiome`;
  - the section's land is `ready` in `landService`, with its first frame drawn by `LandCanvas`;
  - the tile art is decoded.

  Today it only waits for the preload and `minMs`.
- **Every loading screen then stays [2.5 s] longer** so the tip can be read. The bar shows full, and the line under it changes to READY. A click or a key skips the extra wait *(Claude's idea)*.
- **No ambience or trail music starts until the loading screen is gone.** They start as the spotlight opens on the map. While loading, the only sounds are the TrailMate hum (section 3) and the loading music, when it exists. In code: `loadingDuck` becomes "nothing plays", and the ambience scene stays `none` until the loading screen calls `onDone`.

## 3. The TrailMate hum
Wyatt's computer-hum recording, `ui.tmHum`, is an 18 s loop, very quiet. It plays under every TrailMate screen:
- the loading screens;
- the challenge pop-up's minigame preview;
- the TrailMate look for crafting *(Claude's idea)*;
- the TrailMate look for packing *(Claude's idea)*.

It fades in and out over [0.4 s], and only one plays at a time.

## 4. Night: darkness, lanterns and a campfire
Now the night is a light blue tint over everything. Wyatt asked for more darkness away from the campers, with headlamps or lanterns, whichever looks best. **Lanterns** *(Claude's pick)*: they make round pools of light that sit well on hex tiles, and headlamps would need a facing direction the tokens don't have. See `01-night-lanterns.png`.
- **A darkness layer** over the land, paths and tiles, under the tokens and all the UI. It's a deep navy at [80%], drawn from dusk to dawn. Keep the land's night grade underneath.
- **Light pools** cut through it, with soft edges, in world space so they pan and zoom with the map:
  - **each hiker's lantern:** [110 px] at 100% zoom, just beside their token, with a warm orange tint;
  - **the campfire:** [190 px] on the party's tile when they make camp, or wherever someone Sits by the fire.
  - Both flicker a little ([±4 px], slow).
  - Sleeping hikers' lanterns dim to [60%] *(Claude's idea)*.
- **Each token carries a small lantern** (`art/phase-12b/lantern.svg`) on its lower right, swinging gently, with a warm glow.
- **How to draw it:** one canvas over the map, redrawn about [12] times a second, or a CSS mask with radial gradients at the token positions (`worldToStage`, as `campGlow` does now).
- **Reduced motion:** no flicker and no swing.

## 5. The night recap: a blurred screen, not a window
Wyatt liked the XP bar. Now: no paper window. The screen is covered in a dark blur; the nights change in Edit Undo; the XP bar fills below, smoothly and with no ticks. See `02` to `05`. In `NightCamp.tsx`:
1. **The cover.** A full-screen layer: a dark navy at [45%] with `backdrop-filter: blur(10px) brightness(0.5)`. If the device is slow or the browser can't blur, use a plain dark navy at [85%] instead. The fireflies stay above it.
2. **The label:** DAY 3 · MEADOW · THE PARTY MAKES CAMP (small, Edit Undo).
3. **The nights change.** A strip of nights, each a little moon over NIGHT N in big Edit Undo. Last night starts in the middle; the strip slides over [1.1 s] so tonight lands in the middle, big and glowing, with the others small and faded on either side. Play `camp.nightRoll`. The moon grows a little fuller each night *(Claude's idea)*.
4. **What earned XP**, as small chips in one row (Scavenged 4 times +4, Crafted a Trowel +2, …), then **+15 XP TODAY** in gold. These replace the TONIGHT AT CAMP lines.
5. **The bar.** One smooth bar: a purple gradient with a soft sheen moving across it, **no tick marks** (drop `barTicks`), the PARTY LV medallion on its left and "48 / 60 XP" on its right.
   - It fills with an ease-in-out over [70 ms] per XP (at least [0.3 s]).
   - `xp.fill` plays as a loop while it fills, its rate rising from 1 to [1.6] as the bar fills. It replaces the `xp.gain` ticks here.
6. **Level up.** At the end of the bar, the medallion pops to the new level, PARTY LEVEL 3! stamps on over the bar, rays spin, confetti bursts, and `levelUp` plays. After [1.2 s] the stamp and rays fade and the bar fills again from 0 with what's left.
7. **Buttons** as now: SPEND POINTS (it opens the hiker picker) and LATER, or CONTINUE.
- **A click or a key** skips to the end, as now.
- **Reduced motion:** no slide; the bar jumps to its end.

## 6. The Ranger Station: a sign, a clock wipe, a radio and a jukebox
- **No doors.** Remove the door animation (`doors` in `transition.ts` and `Spotlight.tsx`), its art and `trans.door`.
- **Checking in** (see `06` and `07`):
  1. The spotlight closes on the party's tile.
  2. On black, **the station's sign drops in** on two ropes and swings to a stop ([1.25 s]), with `trans.sign` as it lands and a puff of dust. It shows the station's name big (Alfa Slab One) and RANGER STATION · CHECKPOINT I small (Edit Undo), on a wooden board. `art/phase-12b/station-sign-example.svg` is the look.
  3. It holds for [1.1 s].
  4. **A clock wipe** reveals the station: a hand sweeps clockwise from 12 o'clock over [0.85 s], with `trans.wipe`. Then `station.enter`. Reduced motion: a [0.4 s] fade.
- **The station's ambience goes** (`amb.station` is removed). Instead:
  - **A radio on the mantel** (`art/phase-12b/station-radio.svg`; see `08`).
    - It's on when you arrive and plays `station.radio` (Wyatt's "blablabla", made to sound like an old radio, a 30 s loop) quietly on the ambience bus.
    - Clicking it turns it off (`station.radioOff`) and on (`station.radioOn`).
    - When it's on, its dial glows and little sound waves rise from it.
  - **A jukebox** by the counter (`art/phase-12b/station-jukebox.svg`; see `08` and `09`).
    - It's on when you arrive and plays the station's music (section 9).
    - Clicking it turns the music off (`station.jukeboxOff`, the music fades over [1 s]) and on (`station.jukeboxOn`, then the music starts [0.9 s] later).
    - When it's on, its tubes glow in the party colors and little notes float up.
  - Both show a hint on hover or a long-press (RADIO, JUKEBOX) and are at least [44 px].
  - Both settings are remembered on the device *(Claude's idea)*.
- **Where they sit:** the prototype puts the radio on the mantel and the jukebox below the speech bubble, by the counter. The station's full restyle is still to come, so these places can move then.

## 7. When everyone has acted: a big button to move on
See `10-next-step-button.png`.
- **When every hiker who can act has acted** in the current phase, a big gold button pops up at the lower middle of the map, with `ui.allActed`:
  - a small line: EVERYONE HAS ACTED;
  - a big line for what comes next: ON TO THE AFTERNOON, MAKE CAMP FOR THE NIGHT, or START DAY 4;
  - an icon (sun, moon, sunrise) and an arrow.
- **Pressing it** ends the phase like End phase (`ui.endPhase`), with no "are you sure?". It pulses gently. It hides while a window is open, and the End phase button stays where it is.
- **A new setting:** "Move on when everyone has acted" (off by default, saved on the device). When it's on, the button appears with a ring filling around it, and the phase ends by itself after [1.5 s]. It waits until no window is open and the last action's animation is done. Opening anything stops the ring.

## 8. Smaller fixes
- **Scavenging: Take never names the item.** On a random item find, the button says what kind of item it is, like the card does: **TAKE CLOTHES**, TAKE TOOL, TAKE FOOD, TAKE SHELTER, TAKE TRINKET. Today `takeLabel` shows the item's name. After Take, the item's TrailMate card flips up for [1.2 s] with `item.new`, then flies to the pack, so the reveal is the reward *(Claude's idea)*.
- **Pack resources show how many.**
  - Today the count badge (`.badge` in `TurnPanel.module.css`) shows as a black dot: the number is dark on dark.
  - Make it a small cream tag with an ink border and an ink number (Edit Undo, [13 px]) on each resource's bottom-right corner, shown for every count, 1 included.
  - Do the same in the craft tray, the station's resources and anywhere else a resource shows a count.
  - `ref-current-pack-dots.png` is the bug; `10-next-step-button.png` shows the fix in the pack on the right.
- **The river sound** is now Wyatt's gentle stream, much quieter (`amb.river`, a 40 s loop).
- **No ambience during minigames.**
  - From Play to the end screen, the ambience fades to silence over [0.4 s] (`minigameDuck` becomes 0) and comes back after.
  - The challenge pop-up itself is unchanged, apart from the hum (section 3).

## 9. Music
- **The first song is in:** the Meadow, Day and Night.
  - Copy `audio/music/*` to `public/assets/audio/music/`. That's `meadow-day` and `meadow-night` as `.ogg` and `.mp3`, plus `manifest.json`.
  - The two versions are lined up beat for beat and have the same length.
- **Songs can have an intro.** A piece may now have `loopStart` and `loopEnd` (seconds). The Meadow plays its intro once (0:35), then loops from `loopStart` to `loopEnd` (1:08).
  - In `musicPlayer.ts`, set `source.loopStart` and `source.loopEnd` from these when they're there; the default is `0` to `bars × bar`.
  - `firstBeat` (s) is where the first beat falls; bar lines count from it.
  - Update `parseMusicManifest` and its tests.
- **A song for the wacky places:** hiker select, packing, the station's jukebox and the challenge pop-up fall back to one piece when they have no song of their own. Wyatt's Andante is that piece: see section 12.

## 10. Hiker voices
Wyatt sent recordings for the men's and women's hurt sounds and yawns: `voice.man.oof` and `voice.woman.oof` (4 versions each), `voice.man.yawn`, `voice.woman.yawn`. The plush voices were already made; dogs and cats still need recordings.
- **Wire the voices** (`32`, section 9, said to wait for recordings):
  - `oof` on an injury, a failed challenge or part, and passing out;
  - `yawn` when a hiker Sleeps;
  - `cheer` on a level up, a passed challenge and a Wonder. It plays nothing yet for people, dogs and cats.
  - At most one voice every [1.5 s], at [70%] volume.
- **Which voice:** a human hiker needs a voice, `man` or `woman`. Add a `voice` field to the hiker content, with `TODO(wyatt)` to check each one. Dogs, cats and plush use their family.

## 11. Dodge: more sounds
Wyatt wants more sounds in the minigames, especially Dodge. These are new, in the "Minigame signatures" table of `33`. In `useDodgeSounds` (`Dodge.tsx`), play each when its piece goes live (`activeAt`), at most once per frame per sound:

| Sound | Pieces (`kind`) |
| --- | --- |
| `dodge.whoosh` | dash, swoop, leap, pounce, slash, claws, talon, tail, jab, poke, hand, hug |
| `dodge.throw` | thrown, nut, pinecone, snowball, pellet |
| `dodge.splat` | oil, puddle, drop |
| `dodge.flame` | flame |
| `dodge.boom` | shrapnel (bombs) |
| `dodge.ice` | icicle, flakes |
| `dodge.spooky` | wisp, ritual, dark, glare |
| `dodge.gust` | gust, wave, shout |
| `dodge.crumbs` | crumbs |
| `dodge.herd` | herd: a loop while any is on screen, like the bees |
| `squirrel.scurry` | scurry (it's already made) |

- **`dodge.warn`:** a danger zone appears with a warning before it goes live. Play it at most once every [0.4 s].
- **`dodge.roundClear`:** an attack ends with the party still standing.
- **On a hit:** `dodge.hurt` as now, plus the playing hiker's `oof` voice (section 10).
- **Missiles** (`missile`) stay silent: there are too many.
- **Other minigames:** the same idea applies. Any game where something happens with no sound is worth a look. Flag the ones that feel quiet to Wyatt.

## 12. "Piano Concerto 21 – Andante": Wyatt's song for the wacky places
Wyatt bought this song (Sunny LA Casio, a Casio-keyboard take on Mozart) on Amazon Music: "the exact chiptune vibe I was going for". It's the song for the wacky places (section 9):
- **Where it plays:** hiker select, packing (both looks), the Ranger Station's jukebox, and the challenge pop-up (`briefing`). Add a fallback in `piecesFor`: each of these places plays `andante` until it has a song of its own.
- **The file:** `audio/music-local/andante.ogg` and `.mp3` (a separate folder on purpose), levelled to the Meadow's loudness. It plays its intro once (0:27), then loops 26 bars (1:19) from `loopStart` to `loopEnd`. The loop's join lands on a bar line.
- **Its manifest entry** (already in `audio/music/manifest.json`):

  ```
  "andante": { "bpm": 78.989, "beatsPerBar": 4, "bars": 26, "firstBeat": 0.4746,
               "loopStart": 27.0606, "loopEnd": 106.059, "versions": { "main": "andante" } }
  ```

- **Keep it out of git for now** (Wyatt decides; see the UPDATE note).
  - It's a commercial recording bought for personal use, and every push to `main` deploys the game to the public GitHub Pages site, where anyone could download it.
  - So add `public/assets/audio/music/andante.*` to `.gitignore` **first**, then copy the two files from `audio/music-local/` into `public/assets/audio/music/` by hand (`audio/music-local/README.md`). The game plays it wherever the file is there. Where it isn't (the live site), those places stay silent, as they do now.
  - Make sure a missing file can't break the music: it loads, fails quietly and plays nothing.
  - If Wyatt decides otherwise, drop the `.gitignore` line.

## 13. Bug: a level-up showed its skill trails on top of the Ranger Station
Wyatt checked in at a Ranger Station at night after a level-up, and the skill trails opened over the station. The cause:
- `NightCamp`, `HikerPicker` and both `SkillTrails` (the camp one and the `useSkillTrails` one) mount in `GameScreen` without checking `state.station`.
- `useSkillTrails` even waits for the station on purpose ("At a station it waits for the spotlight to open onto the station").

**The rule:** nothing full-screen opens over the station. Level-ups play **before** going in or **after** coming out.
- **Before:** if a recap, level-up, picker or trait pick is due when a check-in starts, it plays first on the map. The check-in transition (section 6) starts when it's closed (SPEND POINTS and its picks, or LATER).
- **After:** if one becomes due while the party is in the station (Rest & Go's night, or XP gained in there), it waits. It plays on the map once the spotlight has opened after leaving, before anything else happens.
- **One gate for all of them:** "can a big screen open now?". It's false while `state.station` is set, while a transition is running, and while another big screen is open. The recap, the picker, the trails (both), `LevelUpScreen` and the auto-open in `useSkillTrails` all use it.
- **A test:** a level-up during the night, then a check-in. No trails or recap show over the station, and they show on the map before or after.

## 14. The rangers, bigger
Wyatt: "Finn is the perfect height, but the bears need to be bigger, Sleepy Wink needs to be much bigger, they should all take a pretty considerable portion of the screen."
- **Why they're small:** every ranger is drawn in the same `.keeper` box (268 × 461 at the station's scale, `StationScreen.module.css`). The pictures are all 465 × 800, but the figures in them fill very different amounts: Finn fills 94% of his picture's height, the bears 62 to 75%, and Sleepy Wink, lying down, only 39%. See `11-rangers-today.png`.
- **The fix:** a `scale` on each shopkeeper (`stations.ts`, `TODO(wyatt)`) that grows the box from its bottom edge, so feet stay on the floor. Each scale brings the figure up to Finn's height; Wink is just much bigger (`12-rangers-sized.png`):

| Ranger | Picture | Scale |
| --- | --- | --- |
| Finn | `fancy-finn` | [1.0] |
| Chef Bear Ellie | `chef-bear-ellie` | [1.48] |
| Hoomhen Bean | `bear-e-i` | [1.26] |
| Bearry | `bearnes-and-nobles` | [1.52] |
| Rocco | `rocco-raccoon` | [1.25] |
| Dr. Sckhunk | `doctor-sckhunk` | [1.26] |
| The Serious Businessman (and his arm) | `serious-businessman` | [1.7] |
| Sleepy Wink | `sleepy-wink` | [2.0] |

- **Keep the right edge where it is and grow to the left.** The speech bubble's right edge follows the ranger's left edge, [24 px] apart, so they never overlap, and the bubble is never narrower than [420 px]. Sleepy Wink is the widest, at about 530 px.
- **Check each station by eye** after scaling: nothing should cover the sign, Rest & Go or the shelf.

## 15. Rangers talk like Undertale: a typewriter and a voice
Try it: the prototype's check-in (section 6). The bar at the bottom plays each ranger's voice. See `13-ranger-talking.png`.
- **The typewriter.**
  - The bubble's line types out one letter at a time: [32 ms] a letter, with a pause after punctuation ([+170 ms] after `.`, `!`, `?` and `…`, [+90 ms] after `,`).
  - The three options fade in once the line is done.
  - A click, Space or Enter finishes the line at once; the next one goes on.
  - Reduced motion shows the whole line at once (with one blip).
- **The voice.**
  - Every 2 letters (not spaces or punctuation) plays the ranger's blip, `talk.<voice>`, at a pitch jittered ±[4%].
  - They're quiet (`soft`, on the `ui` bus) and short enough not to pile up.
- **Each ranger's voice and speed** go on the shopkeeper in `stations.ts`, with `TODO(wyatt)` *(Claude's idea: each ranger sounds different, as in Undertale)*:

| Ranger | `voice` | Letter speed | What it sounds like |
| --- | --- | --- | --- |
| Finn | `finn` | [32 ms] | A bright, posh "pip" |
| Chef Bear Ellie | `ellie` | [34 ms] | A warm, wobbly "bup" |
| Hoomhen Bean | `bear` | [36 ms] | A deep, growly "hrm" |
| Bearry | `bear`, rate [0.9] | [36 ms] | The same, a little lower |
| Rocco | `rocco` | [24 ms] | A fast squeaky chirp |
| Dr. Sckhunk | `sckhunk` | [34 ms] | A nasal "nyeh" |
| The Serious Businessman | `business` | [30 ms] | A flat monotone beep |
| Sleepy Wink | `wink` | [62 ms] | A slow, breathy "mmh" |

## 16. Energy is too easy
Wyatt: sleeping without shelter shouldn't restore any Energy; it just shouldn't lose any.
- **`BALANCE.sleep.energy` goes from 2 to [0]** (`TODO(wyatt)`). Sheltered sleep stays [+4]. Not sleeping still costs 2, and the station's free night is unchanged.
- **Gains on top of sleep still add** (Pajamas, Snores, the Cabin and RV, and so on). The item and perk audit next time will look at those.
- **What it does:** with two working actions a day, a night without shelter now costs a hiker 2 Energy a day instead of nothing. From 10, a hiker is Fatigued (6) after two days of working without a shelter. Shelters and stations start to matter.
- **Scavenging stays at 1 Energy for now** *(Claude's call)*. Wyatt also floated 2. With this change, a day of two scavenges without shelter would cost 4, which may be too steep. If Energy is still too easy, `BALANCE.scavenge.energy: 2` is the next lever.
- The sleep wording in the game (`hikerInfo.ts`, the wheel's hints) reads these numbers, so it updates by itself; check the "+0" case reads well ("Sleep: no Energy lost").

## 17. Crafter perks: back to Wyatt's trees
Wyatt: get rid of the crafters' chance to craft for no Energy and use the original trees he made.
- **That change is one commit:** `5694ec6`, PR #43 ("Give the crafters a leveled chance to craft for no Energy"). Nothing after it touched those files, so `git revert 5694ec6` puts back:
  - Garbage Connoisseur I to III as they were;
  - Family Cookbook, Clothing Catalogue and Floor Plans as "Learn 3 random … recipes" grants, with no levels;
  - no `freeCraftChance` hook and no `trails.freeCraft`.
- **Saves:** a save that bought levels 2 to 4 of those steps gets those points back on load.
- **Docs:** in `29-core-loop.md`, mark section 4 (free crafting) as removed (Wyatt, November 28).
- **Next update:** an item and perk audit (Wyatt). Don't change other perks now.

## 18. Tests
- **Layers:** every window's layer is above the frames and the wheel.
- **Loading:** the screen waits for the land, then the extra time; a click skips the extra; no ambience is playing during the loading screen.
- **Night recap:** no ticks in the bar; one and two levels in a night; the strip lands on the right night.
- **Next-step button:** shows when everyone has acted, and not before; with the setting on, the phase ends by itself, but not while a window is open.
- **Take label:** an item find says TAKE plus its type, never the item's name.
- **Pack badge:** shows every count, readable.
- **Music:** a piece with `loopStart` and `loopEnd` loops there; versions stay in sync; the `andante` fallback works for each of the four places.
- **Dodge:** each piece kind in the table plays its sound once; missiles play nothing.
- **Station:** the radio and jukebox toggles play the right sounds and are remembered.
- **Andante:** each of the four places plays it; with the file missing, nothing breaks.
- **Station and level-ups:** none of the big screens opens while `state.station` is set (section 13).
- **Rangers:** every shopkeeper has a scale, a voice and a speed; the bubble never overlaps the ranger.
- **Typewriter:** the line finishes on a click; blips play every 2 letters, not on spaces.
- **Energy:** unsheltered sleep gives 0, sheltered 4; no sleep still −2.
- **Perks:** after the revert, no `freeCraft` remains, and the trees match `phase-10.8-wyatt-trees` for those steps.

## 19. Things to flag to Wyatt
- I picked lanterns, not headlamps.
- The extra loading wait can be skipped with a click.
- After Take, the item flips up for a moment so it's still a surprise.
- Sleeping hikers' lanterns dim.
- The TrailMate hum also plays under the TrailMate crafting and packing looks.
- The radio and jukebox remember whether they're on.
- The moon fills up a little each night.
- Each ranger has their own voice and typing speed; Sleepy Wink types slowly.
- Sleepy Wink at twice his size (the other scales bring everyone to Finn's height).
- Level-ups wait until after the station when they come up inside it.
- Scavenging stays at 1 Energy; only sleep changed.
- The Andante is kept out of git until Wyatt decides.

---

## The pictures (`mockups/phase-12b/`)

| File | What it shows |
| --- | --- |
| `01-night-lanterns.png` | Night on the map: darkness, a lantern on each token, the campfire pool. |
| `02-recap-night-strip.png` | The recap: the blur, Night 2 sliding to Night 3, the bar about to fill. |
| `03-recap-filling.png` | The chips, +15 XP TODAY, and the bar filling smoothly. |
| `04-recap-level-up.png` | PARTY LEVEL 3! over the bar, rays and the new level. |
| `05-recap-done.png` | Done: the points chips, LATER and SPEND POINTS. |
| `06-station-sign.png` | Checking in: the station's sign on black. |
| `07-station-clock-wipe.png` | The clock wipe partway round. |
| `08-station-radio-jukebox.png` | The station with the radio on the mantel and the jukebox by the counter, both on. |
| `09-station-jukebox-off.png` | The jukebox turned off. |
| `10-next-step-button.png` | Everyone has acted: the big button at the bottom, and the pack's count tags. |
| `11-rangers-today.png` | Every ranger as drawn today, all in the same box. |
| `12-rangers-sized.png` | The rangers at their new scales, against Finn's height. |
| `13-ranger-talking.png` | A ranger's line typing out, then the options appearing. |
| `ref-current-pack-dots.png` | Today's game: the black dots on the pack's resources. |
| `ref-current-night.png` | Today's game at night, for comparison. |
| `prototype/` | The prototype (serve the folder, open `index.html`). |
