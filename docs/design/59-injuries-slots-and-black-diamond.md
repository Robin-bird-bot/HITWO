# 59. Injuries, the slots, Fallen Branch and Black Diamond (Dec 10)

Wyatt's list from Dec 10 (22:09), and his answers to the questions after it. The phone part of the same message is in `60-phone-controls.md`.

Numbers in [brackets] go in `src/config/balance.ts` with a `TODO(wyatt)`. "Claude's call" marks a choice Wyatt didn't make; it's listed again in §22. The words players see are in `59-60-game-text.md`.

Branches (one PR each, in this order): `injuries` (§1–3), `minigame-fixes` (§4–6), `packing-slots` (§7–9), `shop-and-unlocks` (§10–14), `balance-and-items` (§15–20). The phone branches come after them (`60`).

---

## Part A: Injuries

### 1. The injury flash

> "Add a red Screen flash/text when a hiker is injured or passes out— also a graphic/animation showing from what"
>
> Dec 10, later: "let's make the injured animation a bit smaller--maybe just text and an icon."

**When:** every `injury` and `passedOut` event, and Black Diamond's party injuries (§3). It plays on the trail screen once nothing else is open. An injury that happens behind a window (a night event, a minigame's end screen, a challenge) waits until that window closes. Several injuries from one moment (a night event that hits two hikers) show together under one flash, one strip each, stacked.

**What it looks like** (mock-ups `injury-flash.png`, `pass-out-flash.png`, `injury-flash-several.png`):
- **The flash:** a red glow around the screen's edges (an inset shadow, `rgba(214,48,36,.45)`, and a 5 px red edge) that comes in over [0.15 s] and fades over [0.8 s].
- **The strip:** a small paper pill at the top middle, just under the top bar, with a red border and a dark drop. It holds:
  - **the icon:** a red circle [54] px across, with the cause's icon in cream (below);
  - **the text:** `{Name} is hurt` in Alfa Slab ([27] px), and under it in small red pixel letters the cause and the count, e.g. `FALLING ROCKS · 2 OF 3`.
- **The animation:** the strip drops in from the top over [0.2 s]. The icon thumps (it grows to [1.15]×, tips [8]° and settles) and the strip shakes [3] px once.
- **Passing out:** a deeper red flash, the screen dims a little for [1 s], and a dark red icon circle. It reads `{Name} passed out`, with `APPETITE HIT 0 · LEFT BEHIND IN 2 NIGHTS` under it (the hiker's countdown).
- **Several at once:** one strip each, stacked [10] px apart, dropping in [0.15 s] after each other.
- **How long:** the strip stays [1.8 s] (passing out: [2.6 s]), then slides back up. A click or tap anywhere ends it sooner.

**The cause's icon.** Pass the cause to the UI as data, not words. `addInjury(state, hiker, cause, { source })` takes a `source`, and the `injury` and `passedOut` events carry it:

| Source | Icon | Words under the name |
| --- | --- | --- |
| A minigame challenge | its `MinigameIcon` | the card's name: `FALLING ROCKS` |
| A cost card (no minigame) | `alert` | the card's name |
| A night event | `paw` (people and weather events: `moon`) | the event: `THE BEARS` |
| A stat hitting 0 | `utensils` (Appetite) or `battery` (Energy) | `APPETITE HIT 0` |
| A condition (or one running out) | its condition badge's icon | the condition: `FROSTBITE` |
| Their choice (Submit to injury) | `x` | `THEIR CHOICE` |
| Anything else | `medical` (the cross) | the cause's words |

Every `addInjury` caller passes its source. The cause words stay as they are for the log.

**Sounds** (Wyatt's two files, cut and leveled in this package; see the files table):
- Injury: `hurt.crack` (the bone crack), then a voice [0.05 s] later. People get `hurt.grunt` (29 grunts, one at random). Dogs, cats and plush keep their `voice.*.oof`.
- Passing out: `hurt.crack`, then `hurt.groan` for people (4 groans) or their oof, then the old `passedOut` sting [0.3 s] after.
- The old `injury` cue from `useGameSounds` doesn't play when the flash plays its own (no doubling).

**Setting:** Settings → Look → `Injury flash` On / Off (default On). Under reduced motion there's no flash, no thump and no shake, and the strip fades in.

**Code:** `ui/injury/InjuryFlash.tsx` reads new events (like the toasts do), queues them, and shows them when the screen is free. Tests: a night event that hurts three hikers shows one flash with three strips, and a source picks the right icon.

### 2. The injury sounds in the manifest

Add `hurt.crack`, `hurt.grunt` (files `hurt-grunt-1` to `-29`) and `hurt.groan` (`hurt-groan-1` to `-4`) to `public/assets/audio/manifest.json`, bus `sfx`, status `made`. Add them to `33-sound-list.md` too. They're mono, 44.1 kHz, mp3 and ogg. Voices are leveled near −24 LUFS like the oofs, and the crack near −21. Wyatt's originals are in `art/audio/sfx/source/`.

### 3. Black Diamond's party injuries

> "At the start, the party gets 3 injuries total, shown at the top of the screen. When a hiker is injured, an animation shows at the top of one of the injury slots being filled. That hiker then doesn't receive an injury and resets. When the injury meter is filled, any hiker who receives an injury from that point on is knocked out. When a new section is reached, give the party back one injury spot if there's one taken already."

Wyatt's answers: "resets" means the hiker's low stats come back up to 5, as any injury does now. A cure still wakes a knocked-out hiker, and it doesn't empty a slot.

**The rule** (a level knob, `partyInjuries: { slots: [3], backEachArea: [1] }`, set only for Black Diamond):
1. `addInjury` runs as now up to the blocks: a Star, the Hardhat and Shrug Off still stop an injury first.
2. If the party has an empty slot, the injury fills it instead. The hiker's injuries don't change, but every stat below 5 comes back up to 5 (`BALANCE.injuries.raiseStatsBelowTo`), as with any injury. Log `{ kind: 'partyInjury', hikerId, filled, slots, cause, source }`.
3. With every slot full, the injury goes to the hiker as now. Black Diamond's limit is 1, so they pass out ("knocked out"). Cures work as now: curing it wakes them.
4. When the first hiker reaches a new area (the `areaReached` event), one filled slot empties. Log `{ kind: 'partyInjuryHealed', filled }`. In Endless, each new loop counts as a new area (Claude's call).
5. Submit to injury fills a slot too.

**State:** `state.partyInjuries?: { filled: number }`, made at the start of a Black Diamond hike. Bump `saveVersion`. A Black Diamond save from before this starts at 0 filled.

**The look** (mock-up `party-injuries.png`): a dark plate at the top, right of the day strip, reading `PARTY INJURIES` with three slots.
- An empty slot is a dark recess. A filled slot is red with a white cross.
- **Filling:** the injured hiker's portrait chip flies from their party frame to the slot along a dashed red line ([0.7 s]). The slot then stamps red with the crack sound, and a gold tag says `{NAME} HURT · 1 SLOT LEFT`. The injury strip (§1) plays too, with the party's count in place of the hiker's: `FALLING ROCKS · PARTY 2 OF 3`.
- **Full:** the plate's border pulses red slowly. The next injury's strip is the passing-out one: `{Name} is knocked out` over `THE PARTY'S INJURIES ARE FULL`.
- **Healing:** with the area banner, a filled slot drains, sparkles and says `+1`.
- **Hover or long-press:** "The party can take 3 injuries. After that, an injured hiker is knocked out. Each new area heals one."

Tests: three injuries fill three slots and nobody passes out, and the fourth passes its hiker out; a new area empties one; a Star still blocks before a slot; a cure wakes a knocked-out hiker but doesn't empty a slot; the save round-trips.

---

## Part B: Minigames

### 4. A 3, 2, 1 before the timed games

> "Add a countdown from 3 in Edit Undo font before certain mini games, especially movement or reaction type games with timers that require the player to position their hands or prepare."

Wyatt: at the start only (not before each hiker's turn).

**Which games:** a new `countIn: true` on `MinigameInfo` for: every **move** game (17), every **reaction** game but Size-Match (13), Fallen Branch, the four **search** games (Leaf Search, Spooky Ghost!, Abandoned Ranger Station, Find the Object), and the real-time opportunities (Bountiful Ranger Station, Cocoa Counter, Campfire Sing-Along, Firefly Catch, Gone Fishin', Cairn Stacker). Puzzle, memory and luck games and the other opportunities start as now.

**How it runs** (mock-up `countdown.png`):
- The game comes up after Line up and sits still. `PlayStage` gives it a game speed of 0 (`GameSpeed` context), so nothing moves and no clock runs. An invisible layer over the scene takes pointer input, and the key hooks ignore keys while counting (a `CountingIn` context that `useKeys` checks).
- `3`, `2`, `1`, then `GO!` in the middle of the scene, in Edit Undo at [75] scene px, light green with a thick dark outline. Each number pops in (scale 1.4 to 1 over [0.15 s]) and holds [0.6 s]. GO! holds [0.4 s], then the game runs.
- Under the number: `{NAME} GOES FIRST` for games played one at a time, `EVERYONE AT ONCE` for the others.
- The count sounds (`mg.count` three times, `mg.go`) move from `PlayStage`'s timer to the numbers, so they match. Games without the count-in play only `mg.go` as they start.
- The Gallery counts in too. The pop-up's demo doesn't.

### 5. The gallery's night sounds

> "Bug fix: Random night event sounds are playing randomly in the mini games gallery"

**What I checked:** I opened the Minigame Gallery with sound logging on, hovered every tile's demo, opened a game's page and waited a minute. No night sound played. Ambience is set to `none` in the Gallery's own mode (`App.tsx`), demos mute their sounds (`muteSounds`), and every minigame sound goes through `mgSfx`.

**One real bug I found:** `DemoRunner` mutes in its own `useEffect`, and React runs a child's effects before its parent's. So a game's `useMgLoop` that's `on` from the first frame starts before the mute and keeps playing. The loops that could do it: Dodge's bees, ants and herd, Sleeping Bear's snore, Spooky Ghost's heartbeat, Fly Swatter's buzz, Trails' off-trail. Fix: mute with `useLayoutEffect` in `DemoRunner` (it runs first, at mount), or provide `DemoContext` and have `useMgLoop` and `mgSfx` check it.

**Then find the rest:**
1. Turn on the debug Sound tab's call log (`audio.logCalls`).
2. Play every Gallery path: the grid, a game's page, a game, its end screen, back, and Past Hikes.
3. Write down any `night.*`, `amb.*` or `weather.*` id that plays. Ask Wyatt which sound he heard if none shows.

**Safety net:** while the Minigame Gallery is up, the audio engine refuses `night.*`, `amb.*` and `weather.*` sounds and logs the refusal (`audio.setGate('gallery', [...])`). A test opens the Gallery's mode and checks that no ambience timer is left.

### 6. Fallen Branch as a team

> "The fallen branch game is not great at the moment--it's not satisfying and nearly impossible with multiple hikers. First: get rid of binds unless you go WAY too fast, like off the bar. Second, make the notch move much more smoothly back and forth, and move slower down vs up instead of jumping around, so you can more smoothly find the right tempo. Finally, it should not pause when switching between hikers--in fact there's not much of a reason to switch between hikers in this game since they don't add more time or have limited energy. So just keep it as a team. Maybe make it shorter, and each hiker has to cut their own log to pass."

Wyatt's answers: the needle glides to your tempo, and each hiker has a log, one after another, on one clock. Mock-up: `fallen-branch-team.png`.

**The rules now** (`minigames/fallenBranch/logic.ts`):
- **A log each, in line order:** each hiker has their own log, ringed in their color, with a tag `{NAME}'S LOG`. The next one waits on the right (`NEXT: MOM`), and a cut log rolls off to the left.
- **One clock, no turns:** there are no shifts and no hand-off box. When a log is cut through it falls, and the next rolls in over [0.5 s]. The clock keeps running, and strokes during the roll don't cut.
- **Who passes:** each hiker whose log is cut before the clock runs out passes. The rest fail, however far their log got.
- **The clock:** [3] s plus a per-log time for each hiker, by tier [7.5, 7, 6.5, 6.5, 6] s. With 3 hikers at Tier I that's 25.5 s.
- **Shorter logs:** a good stroke cuts this share of a log, by tier: [0.11, 0.10, 0.09, 0.083, 0.077]. That's about 9 to 13 strokes a log, where it was about 33 to 55.
- **The tempo needle glides:** it shows your tempo, the time between your last strokes, smoothed over [3]. It moves toward it smoothly every frame, faster toward fast ([10]/s) than toward slow ([4]/s), so it never jumps. If you stop, the gap since your last stroke counts as your tempo, so the needle eases down toward TOO SLOW.
- **The zone and binding:**
  - In the green zone, a stroke cuts.
  - Slower than the zone, it cuts nothing (`TOO SLOW`).
  - Faster than the zone but still on the bar, it cuts nothing (`TOO FAST`), with no bind.
  - **Only past the bar's fast end** (faster than `tempoBar.fastest`, [0.15 s] between strokes) does the saw bind for [0.6 s]. A hatched red cap past the end says `BINDS`.
- **Kept as they are:** the same key twice is a slip; knots (from Tier II) and drift (from Tier III); Prepare (FOOD adds [4] s to the clock, SHARPEN THE SAW cuts [25]% more a stroke, WAX THE BLADE halves the bind, and the SWISS ARMY KNIFE starts the first log [20]% through).
- **The hiker bar:** `CUT`, `SAWING 54%` or `NEXT`.
- **Bot:** strokes at the zone's middle with a little wobble.
- **Pop-up:** new How to play and rule lines (game text).
- Count-in: yes (§4).

Tests: three hikers, each log cut in turn, and the third fails when the clock runs out; the needle never moves more than its glide rate a frame; a stroke faster than the zone but on the bar doesn't bind, and one off the bar does; the knife only helps the first log.

---

## Part C: The packing slots

### 7. The first spin's lag

> "The first spin on the slot machine is super laggy, is there a way to fix that?"

**Why (very likely):** the TrailMate look draws every item in LCD greens by building it on the spot (`ui/packing/greenify.ts`). For each item it:
1. loads its full 384 px painting (about 100 KB each, 18 MB for all 175);
2. shrinks it on a canvas and reads every pixel back;
3. sorts the brightness values;
4. writes a data URL.

Each one also sets React state when it's done. The first spin's strips show dozens of items nobody has seen yet, so all of that lands in the middle of the spin's animation. After that they're cached, so later spins are smooth. The cabinet look loads the full paintings too. The item cards' small screens (`ItemCard`) use the same greens.

**Fix:**
1. **A pre-made sheet, made by the game's own code:** a dev-only page, `#debug-green-sheet` (`src/ui/debug/GreenSheet.tsx`), runs today's `greenify.ts` in the browser on every findable item's art. It uses the pixel source from §15 where there is one.
   - It packs the results into one sprite sheet (42 px cells, 16 a row) and shows it.
   - `DOWNLOAD SHEET` and `DOWNLOAD MAP` buttons save `items-green.png` and `items-green.json` (item id to cell). Both go in `public/assets/items/green/`.
   - The look can't change, because the same code makes it. No Python, Pillow or numpy, and nothing to install.
   - `useGreenArt` then reads from the sheet: one download of under 100 KB, and nothing worked out at run time.
2. **Cabinet thumbnails:** the same page makes 96 px color thumbnails (the same halving shrink) as a second sheet, `items-thumb.png` with its own map, for the cabinet's reels.
3. **Fallback:** an item missing from the sheet (one added later) falls back to today's code. A test checks that every findable item has a cell, so it fails until someone opens the page and saves the sheets again.
4. **Warm up:** the packing screen preloads the sheets while hiker select is up.

Measure the first spin before and after: Chrome's Performance panel, CPU 4× slower. The longest frame during the spin should drop under [50 ms].

### 8. Claiming by clicking

> "Since the resource slots already have their hiker selected, add the ability to just click on a slot to claim it instead of dragging it to the hiker."
> "For the item slots, add the ability to click a hikers frame to select them; and the click an item in the slots to give it to them, or vice versa"

- **Resources:** in the resource step, a click or tap on a lit reel takes it for the hiker whose turn it is, at once. It flies to their card as a drag would. A long-press still shows its card.
- **Items, hiker first:** clicking a hiker's card at the bottom picks them, with a gold ring and `PICK AN ITEM FOR MOM` on the plate. Clicking a lit reel then gives its item to them. Clicking the hiker again, or a different one, changes the pick. Item first (click a reel, then a hiker) works as now. Either way, a hiker with no room can't be picked (their card shakes).
- After a give, nothing stays picked.

### 9. At least as many reels as items owed

> "Make it so the slots at a minimum have as many columns as items left to claim, instead of resetting at 0. So if a column is claimed but the number of items left to claim exceeds the remaining columns, have it come back in the next spin"

**The rule** (items step):
- At each spin, before the reels roll, dark reels light up again, left to right, until there are at least `min(5, items still owed)` lit reels. Their shutters lift.
- Taking still darkens the reel until the next spin.
- **Second Wind stays for the case where nothing lit is left:** every reel dark with items still owed. Then the next spin is free and lights `min(5, owed)` reels, not always all five.

Example: 6 items owed and 5 reels. Take one, and 5 are owed with 4 lit. On the next spin, the taken reel comes back.

Tests: owed 6 with one taken, so the next spin has 5 lit; owed 2 with 3 lit, so nothing relights; all dark with 3 owed gives a free spin with 3 lit; a respin still costs a respin.

---

## Part D: The shop and unlocks

### 10. Prices without "NEED MORE"

> "Change the shop to only show the costs of items and their currency, not how much more you need"

Every buy button (`ShopButtons`, `BuyConfirm`) shows only its price and the currency's icon. When the pass hasn't enough, the button is dimmed and can't be pressed (as now), but it says the price, not `NEED 12 MORE`. Remove `needMore` from the words.

### 11. Repeats: collect or cash in

> "Since duplicates automatically give their reward now, the amount they give should be lowered. Maybe allow them to still be selected to give the higher reward"

Wyatt: "Collect or cash it in, where choosing that card to cash in instead of taking a new one gives the bigger payout--but taking it or not both count towards the prismatic, and increase the reward level by 1"

**The rule:**
- **As it turns:** a repeat counts (1 to 3 of 3, toward the Prismatic card) and pays a small amount at once: `BALANCE.packs.turnPay`, by rarity and step.
  - Common: [3, 5, 8] golden caps.
  - Rare: [5, 7, 10].
  - Epic: [7, 10, 12].
  - Legendary: [8, 12, 15].
- **Choosing:** in the choose step, repeats can now be chosen as well as new hikers. Choosing a repeat (`CASH IN`) instead of a new hiker pays its full reward, `BALANCE.packs.rewards`, today's table with its keys and prismatic caps. Its turn pay counts toward that, so the total is the full reward (Claude's call).
- **Either way:** the repeat counted when it turned, so cashing in doesn't count it again. Its next repeat pays at the next step.
- **A pack of only repeats:** pick one to cash in. The button says `CASH IN`.
- **The Mini Pack** keeps both its cards, so it cashes in both (Wyatt): each repeat in it pays its full reward, with no choosing. Its button reads `TAKE BOTH ▶` as now, and a repeat card in it shows `CASHED IN` with its full pay.

**The look:**
- A turned repeat shows `REPEAT 2 OF 3 · +5`. Under it: `CASH IN: 20`, with icons.
- Picking a repeat turns the pack's button into `CASH IN`, and the new cards dim like any unchosen card.
- Tests: turn pay, cash-in totals, the count only once, a repeats-only pack.

### 12. The Nightmare card: by area

> "Make it so beating black diamond with a hiker in the party provides the nightmare card for free—getting a hiker into section 2 unlocks at it full price (expensive), and getting into section 3 provides a discount"

Wyatt picked: 20, then 10, then free (in prismatic caps).

| With the hiker in the party, a Black Diamond hike (not Custom)… | Their Nightmare card |
| --- | --- |
| reaches The Embers (area 2) | unlocked, [20] prismatic caps |
| reaches The Blaze (area 3) | [10] prismatic caps |
| reaches the summit | given free: it's owned, marked NEW in Card Art |

- **The best one counts:** the lowest price any hike earned.
- **Old records:** the rows fallback (`unlocks.nightmareCard.rows`) goes. An older record without areas works its area out from rows climbed: The Embers from row [8], The Blaze from row [15].
- **What a past hike keeps:** `PastHike.area` (the highest area reached, 0 to 2) and, for each hiker, `PastHiker.area`. For a hiker who left the hike, that's the area when they left. The engine keeps `hiker.leftAtStage` when someone abandons.
- **Card Art's lock line** shows the next step: `REACH THE BLAZE WITH DUKE: 10` or `SUMMIT WITH DUKE: FREE`.

### 13. Three Black Diamond flags

> "Make the black diamond flag available after getting a hiker past section 1, make a double black diamond card that shows two black diamonds, available after getting past section 2, and an animated Nightmare Conqueror flag available after fully beating black diamond"

Claude's reading: the Double Black Diamond is a flag. They wave on the preview page (`tools/player-colors-preview/index.html`, at the bottom), and `flags-black-diamond.png` shows them. The code to paste is in `tools/dec10-colors-and-flags.ts.txt` (sections 5–7).

| Flag | Earned by | Price |
| --- | --- | --- |
| Black Diamond (as now) | a hiker reaches The Embers | [8] prismatic caps (as now) |
| Double Black Diamond (new) | a hiker reaches The Blaze | [10] prismatic caps |
| Nightmare Conqueror (new, animated) | a Black Diamond summit | [12] prismatic caps |

Pixels (the flags' palette):

```ts
// Double Black Diamond
['WWWWWWWWWWWW','WWWWWWWWWWWW','WWKWWWWWWKWW','WKKKWWWWKKKW','KKKKKWWKKKKK','WKKKWWWWKKKW','WWKWWWWWWKWW','WWWWWWWWWWWW']
// Nightmare Conqueror (still look; anim 'nightmareFlag')
['KKKKKKKKKKKK','KKKKKWKKKKKK','KKKKWaWKKKKK','KKKWaaaWKKKK','KKWaaaaaWKKK','KWaaaaaaaWKK','auttauttautt','ccaacccaacca']
```

**`nightmareFlag`** (in `flagMotion.ts`; the code is in `tools/dec10-colors-and-flags.ts.txt`, section 6):
- **The fire:** fiery's flicker, held low along the bottom two rows, in `#fff0a8`, `#ffb23a`, `#ff6a1f`, `#d8283c` and `#8e1626`.
- **Embers:** single orange pixels rising through the black.
- **The peak:** its white edge glows white, then pale red, then red, slowly.
- **Its red inside** flickers between two reds.

New unlock ids `doubleBlackDiamondFlag` and `nightmareConquerorFlag`. `blackDiamondFlag` is now earned from area 2, not the summit.

### 14. Brighter colors and weather colors

> "Let's add some more vibrant colors to the base unlockable player colors-like better reds, blues, greens, etc. Also, let's add animated weather player frames--Rain, Heat Wave, Snow, Wind"

Claude's reading: the weather ones are animated player colors, like Fiery and Frost. They move wherever a player's color shows big: the party frame, the Hiker Select tag, the token ring, the Party Color flag. See them moving on the preview page, `tools/player-colors-preview/index.html` (open it in a browser; click a color to try it on Player 1's tag, frame and flag). Stills: `player-colors.png`, `weather-color-on-frame.png`.

**Eight brighter solids**, after Charcoal, at the solids' price ([40] golden caps):

| id | Name | Shade |
| --- | --- | --- |
| `cherry` | Cherry | `#E3192E` |
| `cobalt` | Cobalt | `#1E5BFF` |
| `kelly` | Kelly Green | `#14A83A` |
| `hotPink` | Hot Pink | `#FF2E93` |
| `tangerine` | Tangerine | `#FF7A00` |
| `sunflower` | Sunflower (light) | `#FFC400` |
| `violet` | Violet | `#8A3CFF` |
| `aqua` | Aqua | `#00C2DC` |

**Four weather colors**, animated, after Aurora, at the animated colors' price ([4] prismatic caps):

| id | Name | Shade | How it moves | Minigame keys (58 §19) |
| --- | --- | --- | --- | --- |
| `rain` | Rain | `#4E6E91` | slate blue, darker at the top, with pale streaks falling on a slant | `#2f4a6a`, `#4E6E91`, `#cfe4ff`, `#5b7fa6` |
| `heatWave` | Heat Wave | `#F0642A` | red at the bottom to orange-gold at the top, with pale bands of shimmer rising and a slow haze pulse | `#b8301a`, `#f0642a`, `#ffb347`, `#ffd27a`, `#f0642a` |
| `snow` | Snow (light) | `#BBD9EF` | pale blue with white flakes drifting down at two speeds | `#8fbadc`, `#d9ecf8`, `#ffffff`, `#bbd9ef` |
| `wind` | Wind | `#5FA6A0` | teal with thin white gusts streaking across, left to right | `#3f8580`, `#69b3aa`, `#eefaf6`, `#5fa6a0` |

The code to paste is in `tools/dec10-colors-and-flags.ts.txt`, in the game's own shapes: the `PLAYER_COLORS` entries with their keys (section 1), the prices (2), the CSS for `PlayerColor.module.css` (3), and the Party Color flag's pixels for `flagMotion.ts`'s `stillPixel` and `partyPixel` (4). Under reduced motion each holds its still look.

---

## Part E: Balance and items

### 15. The Fire Flower's pixel look

> "Remove the background effect from the pixel art version of the fireflower item, since it doesn't translate well. Keep only the flower in pixel form."

The TrailMate greens light every pixel more than about 43% opaque, so the painting's soft flame wash turns into a blob. This package has the flower alone: `art/items/pixel/fire-flower.png`. It's the same 384 px canvas and place, so it's drawn the same size as everything else. It was made by `tools/clean_fire_flower.py`. Mock-up: `fire-flower-pixel.png`.

Put it in `public/assets/items/pixel/`. `ASSETS.itemPixelSource(art)` returns it when it exists, else the painting. The greens (the §7 sheet, the packing reels, the item card screens) use it. The full-color card art keeps the wash.

### 16. Item cards show changed numbers

> "Have item cards change their text when affected by something—like food by meatball soup. Can even color the # in the text to show whether it was a positive effect or negative effect"

Mock-up: `item-numbers.png` (Khachapuri: `+3 Appetite` as usual, `+4` in green after Meatball Soup, `+2` in red after a challenge's −1).

- **One function for both:** a card in a hiker's bag shows the numbers that hiker would really get. `engine/items/effective.ts` exports `effectiveNumbers(state, hiker, item)`. The engine uses it when the item is used, and the card uses it for its words, so they can't disagree.
- **It covers:**
  - the card's own change (`appetiteMod`: Meatball Soup's +1, a challenge's −1);
  - the holder's eat bonuses (`eatBonus`, `lastBiteBonus`);
  - Food Poisoning's −2;
  - Jerky's rule (it never loses Appetite value);
  - any trait or step that changes an item's numbers for that hiker (Claude's call: everything, not just other items).
- **`itemText` gets the changes:** `itemText(def, quality, node, changes?)` marks each changed number with `{ value, base }`. The card draws a raised number in green (`#0b7a2a`) and a lowered one in red (`#b3261e`), each with a faint light glow so it reads on the LCD. Long-press or hover on the number says why: `+1 from Meatball Soup`.
- **Cards with no holder** (the shop, packing, the Gallery) show the plain numbers.

### 17. Empty bag slots

> "Change the background of item slots in inventory with no item to a brown or tan that matches the UI rather than black, maybe with an X to signify it's empty. Do make it slightly shaded though, so that it looks like a slot where a card could fit in."

Mock-up: `empty-bag-slots.png`. `.bagRow .empty` in `TurnPanel.module.css`:
- a tan gradient (`#c9ae84`, `#d8c29d`, `#dcc8a5`);
- an inner shadow at the top (`inset 0 5px 9px rgba(70,45,20,.42)`), a light lip at the bottom and a `#a8895a` inner edge;
- a faint ✕ in the middle (two crossed lines, `rgba(110,78,40,.38)`, 26 px).

Slots an item adds keep their gold dashed edge.

### 18. Black Diamond: Appetite once a day

> "Change hunger drain on black diamond to -1 every day not every phase"

- **The knob:** `appetitePerDay: [1]` with `appetitePerPhase: 0` for Black Diamond. Every active hiker loses it once a day, at dawn after the night (Claude's call), in `dayLoop.ts`.
- **Custom:** the Custom Hike's dial keeps its per-phase values, and gets `1 a day` as a choice between 0 and 1. The hardness score counts a day's drain as [⅓] of a phase's.
- **Its text:** Black Diamond's line on How Hard? (game text).

### 19. Perfect at a lower party level

> "Maybe consider lowering the level requirement for perfect"

Wyatt: a little now. `BALANCE.score.level.perfect` goes from 2/3 to [3/5] of the rows. A normal Medium (15 rows) needs Level 9 for a P (was 10), and P+ two past it, at 11. The score's words don't change. Wyatt will send what level his XP-hiker runs reach.

### 20. Full XP when a challenge is removed or skipped

> "Have fireflower and abilities that get rid of challenges still give full xp for them--and give the equivalent of a full party beating the challenge so they're rewarding."

What counts (Claude's reading; "remove or skip" means the challenge doesn't get played):
- **Fire Flower** (`map: remove`): the card on that tile is gone.
- **SKIP IT** and **Minigame Master:** everyone passes without playing.

For each of these, every active hiker in the party gains the challenge's pass XP: `passXpPerTier` × its tier, through `gainXp` so their XP bonuses apply. Today only the hikers on the tile gain it, and the Fire Flower gives none.
- **The tier:** for the Fire Flower, the card's tier, or the space's tier (`spaceTier`) if no card was picked yet.
- **The log line:** `Burned away the challenge: everyone gains 4 XP.`
- **Not included:** stepping around a challenge without removing it (Trespasser, Pepper's Hidden).

---

## 21. Saving

- **`saveVersion` + 1:** `state.partyInjuries`, `hiker.leftAtStage`, and the events' `source`.
- **Passes** (`store/passes.ts`): the unlock ids `doubleBlackDiamondFlag` and `nightmareConquerorFlag`; `nightmareCard` earned with a step (`embers`, `blaze` or `summit`); `PastHike.area` and `PastHiker.area`.
- **An older record:** works its area out from rows climbed (§12).
- **Round-trip tests** for each.

## 22. Claude's calls (for Wyatt to check)

1. Several injuries at once show together under one flash, one strip each; the icons for each cause (§1).
2. People grunt and pets keep their oofs; a groan when passing out (§1).
3. In Endless, each new loop heals a party slot (§3).
4. The count-in game list (§4).
5. Fallen Branch's numbers: shorter logs, per-log clock, the glide rates, and that "too fast but on the bar" cuts nothing (§6).
6. The pre-made greens sheet, made in the browser by the game's own code, as the lag fix (§7).
7. Cashing in pays the full reward in total, counting the turn pay (§11).
8. The Double Black Diamond is a flag, and the flags' prices (§13).
9. Rain, Heat Wave, Snow and Wind are animated player colors; the eight new solids' names and shades (§14).
10. Item numbers include every effect on the holder (§16).
11. Black Diamond's Appetite drains at dawn (§18).
12. Fire Flower, SKIP IT and Minigame Master give every active hiker the pass XP; Trespasser doesn't (§20).

## 23. Tests

- **Party injuries:** fill, knock out, heal at an area, blocks first, cures wake, save round-trip (§3).
- **Injury events:** each `addInjury` caller passes a source (§1).
- **Count-in:** frozen during it, no input, the sounds in step; only games with `countIn` (§4).
- **Demo mute:** loops started in a demo's first frame are silent (§5).
- **Fallen Branch:** logs in turn, per-hiker results, the glide, binding only off the bar (§6).
- **Packing:** the greens sheet covers every findable item (§7); click-to-claim, hiker-first (§8); the reel minimum (§9).
- **Shop:** prices show without `NEED` (§10); turn pay and cash in, and the Mini Pack cashing in both (§11); the Nightmare card's price by area, free at the summit (§12); the three flags' unlocks (§13); the twelve new colors have shades, prices and keys (§14).
- **Items:** `effectiveNumbers` matches what eating really gives (§16).
- **Balance:** Black Diamond's Appetite once a day (§18); P at 3/5 (§19); Fire Flower XP for the whole party (§20).
