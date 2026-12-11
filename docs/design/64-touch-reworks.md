# 64. Touch reworks and fairer bears (Dec 11)

Wyatt, after reading the list of games to rework for touch:

> "Actually, let's include some of the reworks in this package before shipping.
> 1. I like the idea of tap to walk in the ranger stations, maybe make it so there is one joystick for the flashlight though so you can move it around. If not being moved around, then point it towards where the hiker is moving. The hiker automatically hides in a hideable spots you clicked on as soon as they get near, and they automatically begin searching things the same way--but you can cancel out of the search by moving somewhere else. Also quick note for both computer and phone modes of abandoned ranger station--let's make sure the game is fair and balanced. I had one game where the first room only had one exit, and the bears sat right outside that door the whole time. Make sure to make the bears wander more around the map instead of camping certain spots--that can feel especially frustrating when you're hiding and they won't go away, or will stay right in your area.
> 2. Cocoa counter would work great with tapping the brewers and counters you want to go to, and then swiping to slide the cocoa down a counter, or swiping down to take one when at a brewer.
> 3. Let's add the swipe to move as an option for Berry Patch and Corral, I like that.
> 4. Let's also add the Leaf raker as an optional control mode.
> 5. For Floor is Lava, let's make it so you tap and hold a side to move that way, and the direction you swipe is also the direction you jump in. Double tapping throws rocks
> 6. Bigger pieces would definitely help. Also in Pack it Up, add the ability to swipe anywhere with your other finger while holding a piece to rotate it in that direction
> 7. And let's add Trails and Falling rocks buttons as well."

This ships in the same package as spec 63 and builds on it: the per-game switch and the leash (63 §9–12) come first.

- **Numbers** in [brackets] go in `balance.ts` with a `TODO(wyatt)`:
  - touch numbers in `BALANCE.phone.touch` (new);
  - the stations' numbers in `BALANCE.minigames.station` (shared) or the game's own block, where this spec says.
- **The words** are in `64-game-text.md`.
- **Mock-ups** go in `docs/mockups/dec11c/`. They're the real games at 852 × 393 with the strips changed in a scratch copy and notes drawn on top.
- **Causes:** where this spec names one, Claude found it in the code on Dec 11; check it's still so.

**Branches,** after 63's `phone-controls-2`:
1. `station-fair-bears` (§1–2, computer and phone).
2. `phone-touch-1` (§3–8).
3. `phone-touch-2` (§9–13).

63's `phone-fullscreen` stays last of all. Its search for `clientX` and the rest will then catch the new touch code here too.

---

## Part A: Fair bears (Abandoned Ranger Station, computer and phone)

Mock-up of today: `now-station-one-exit.png`. Tier II, the map lit up: the start room's only way out is the door at its top.

### 1. Two ways out of where you start

**Today:** `station/plan.ts`, `makePlan`, makes the doors as a random tree over the rooms plus one more (`let extra = 1`). The start room is a corner room, so it's often a leaf of that tree with a single door. A bear passing that one door shuts the hiker in.

- **The start room** must have doors to at least [2] other rooms:
  - "The start room" is each area's room where the hiker comes in: the entrance room, or in areas 2–3 the room by the way in.
  - The way back to the area before doesn't count.
  - When the random doors give it only one, open one more to another room beside it, at a random spot along that wall like any door. Do this before the furniture is placed, so furniture keeps clear of it.
  - A merged room (two grid cells) counts the rooms beside either half.
- **More loops:** `extraDoors` [2] (was the hard-coded 1) in `BALANCE.minigames.station`. More than one way round means one bear in a doorway never cuts the hiker off.
- Both stations share `makePlan`, so Bountiful Ranger Station gets this too.

### 2. Bears that wander, not camp

**Today:** `station/patrol.ts`, `makePatrol`, gives each bear a fixed loop of up to `bearStops` [4] rooms (never the start room), walked in order forever. Only the Tier V wanderer picks at random.

- With 5–7 rooms, two bears pass the same few rooms over and over.
- After losing the hiker, a bear goes straight back to the stop it was heading for (`search` → `return` → the same `route[stop]`). After sniffing at a hiding spot it does the same. That stop is often right outside where the hiker is.

The numbers below go in `BALANCE.minigames.creepyStation.wander`.

**2.1 Picking the next room.** Each time a bear reaches its stop, it picks its next room:
- **The candidates:** the rooms in its own area, except the start room (as today) and the room it's in.
- **The weights:**

  | The room | Weight |
  | --- | --- |
  | Base | The rooms between here and there, by the doors (at least 1), so it crosses the station instead of pacing between two rooms side by side |
  | One of its last [2] rooms | × [0.15] |
  | A room another bear is in or heading for | × [0.25] |
  | First [6] s of a hiker's turn: the start room's neighbors | × [0.1] |
  | While the hiker hides: the hiker's room | × [0.1] |
  | While the hiker hides: rooms beside the hiker's room | × [0.4] |

  The hiding weights don't apply to a bear that's chasing, looking or sniffing.
- **Where in the room:** a free cell at least [2] cells from its doors (the middle if the room's too small). So a stop is never a doorway.
- The Tier V wanderer picks the same way in whatever area it's in. Following the hiker through doors stays as it is.
- The `route` list becomes "its recent rooms" plus the next stop (Claude Code's call on the fields).

**2.2 No standing guard.**
- **After it loses the hiker** (its look-around ends): it picks a new room by 2.1, not its old stop. The room where it lost them counts as one of its last rooms, and the rooms beside it × [0.4], so it moves on.
- **After it sniffs** at a hiding spot: the same, from the hiding spot's room.
- **Turning around** (Tiers III–V) only happens [2]+ cells from any doorway. Near one, it waits until it's further in.
- **A safety net:** a bear that's been within [3] cells of one spot for [5] s, and isn't chasing, looking or sniffing, picks a new room at once.

**2.3 Leaving a hiding hiker alone.**
- Hiding stays always safe (55 §2.3), and the sniff stays [3] s.
- On top of the weights, if a bear that isn't chasing or sniffing has spent [4] s in all within [5] cells of the hiding spot since the hiker hid, it heads for the farthest room in its area.

**2.4 Starting away.**
- Each bear starts in a room at least [2] rooms (by the doors) from the start room, if there is one; else as far as there is.
- No two bears start in the same room, when there are enough rooms.
- Each new hiker's turn resets the bears to these starts, as today.

**2.5 Bountiful's rangers** use the same patrol, so they wander the same way. Bountiful has no hiding, so the hiding rules don't come up there. (Claude's call: say if the rangers should keep their loops.)

**2.6 Tests** (`station/fairness.test.ts`, the logic only, seeded). Run the same numbers on `main` first and put before and after in the PR. Over [200] seeds at each tier:
- **Hiding:** at the start of the turn the hiker hides in the nearest locker or barrel, in the start room or the room beside it, and stays [60] s. The share of that time any bear (not sniffing) is within [5] cells of the spot: median under [10%], and under [30%] in every seed.
- **Camping:** with the hiker hidden the whole time (so nothing chases), over [120] s no bear stays within [3] cells of one spot for more than [5.5] s.
- **Wandering:** over those [120] s, each bear visits at least [4] different rooms, where its area has 5 or more besides the start room.
- **The start:** for the first [6] s of every turn, no bear is within [6] cells of the hiker's start.
- **The plan:** every area's start room has doors to 2+ other rooms, every room can still be reached, and no furniture is in or right in front of a doorway. Check over [500] seeds × all tiers, for both stations.
- **The bots:** `creepyStation/bot.ts` (`bot.hideSec`) and Bountiful's bot may need a retune. Keep their pass rates at least where they were.

---

## Part B: The shared touch pieces

### 3. The switches

Each game below gets a switch on the phone pop-up's Controls tab (`phoneSwitch`, remembered per game in this browser as `hitwo.controls.<id>`, like 63 §11–12). The first pick is the default.

| Game | Switch | Picks (default first) |
| --- | --- | --- |
| Abandoned Ranger Station, Bountiful Ranger Station | `MOVE` | `TAP` · `STICKS` |
| Cocoa Counter | `MOVE` | `TAP` · `STICK` |
| Berry Patch, Corral | `MOVE` | `STICK` · `SWIPE` |
| Leaf Raker | `RAKE` | `DRAG` · `STICKS` |
| Floor Is Lava | `MOVE` | `TOUCH` · `STICK` |
| Trails | `STEER` | `BUTTONS` · `STICK` |
| Falling Rocks | `WALK` | `BUTTONS` · `STICK` |

The old pick in each is today's scheme, unchanged. Each pick's Controls rows and line are in the game text.

### 4. Touches beyond the game (`screen`)

- **The flag:** a scheme (or one pick of it) can say `screen: true`. Then a finger landing on a strip, anywhere but on one of its controls, counts as on the game: the game's gestures get it, at its scene position (x below 0 or above 320).
- **Who uses it:**
  - Berry Patch and Corral in SWIPE;
  - Floor Is Lava in TOUCH;
  - Cocoa Counter in TAP (for swipes and holds);
  - Pack It Up (the second finger, §12).
- **A tap that picks a spot** (a station's tap, Cocoa's tap, Floor Is Lava's double tap) ignores points outside the scene. Swipes, holds and second fingers use them.
- **The float area:** a scheme using `screen` keeps the float area of 63 §10 to its strip.
- **Sideways (63 §16):** these touches go through `fromScreen` like the rest.

---

## Part C: The reworks

### 5. The ranger stations: TAP

Mock-up: `phone-station-tap.png`. Both Abandoned Ranger Station (`creepyStation`) and Bountiful Ranger Station (`abandonedStation`).

**The strips:**
- **Left:** the hint only, no stick.
- **Right:** one stick, `LIGHT` (the `look` stick, with the small line `LET GO: POINTS AHEAD`). No SEARCH button.

**A tap on the game** turns into a cell as today's `onDown` does, then:
- **The thing nearest the tap** within [1.5] cells counts as tapped (cells are only about 12 px on a phone):
  - a piece of furniture;
  - a door or stairs to another area;
  - the open back door.
- **Nothing there: the floor.** Walk to that cell (a wall cell: the nearest free one).
- **A piece:** walk beside it, then, as soon as it's in reach:
  - **hide** in a locker or barrel (Abandoned);
  - **search** anything else not searched yet.
  - Already in reach: at once, as today.
- **A door or stairs:** walk there and through (as today). **The open back door:** walk out.
- **Tap twice** (a double tap, `BALANCE.phone.gesture`): run there, loud as running is today (Abandoned only; Bountiful has no running). A double tap on a piece runs to it, then hides or searches.
- **On the way:**
  - the piece it's headed for blinks its outline [2] times a second;
  - a floor target gets a small ring that fades as the hiker arrives.
- **Searching:** a tap anywhere else stops the search (the piece stays unsearched) and walks there.
- **Hiding:** a tap anywhere gets out. The hiker stays beside the locker, and the next tap walks (Claude's call: so a stray tap can't walk them into a bear). While hiding, the hint is `TAP TO GET OUT`.

**LIGHT:**
- Pushed, the headlamp points the stick's way (as LOOK does).
- **Let go:** the lamp goes back to pointing where the hiker walks (their heading). Standing still, it stays where it last pointed.
- Today the look stick's angle stays after letting go (`aimed` stays true). In TAP, letting go clears `aimed`.

**In the logic:**
- `walkTo` in both stations remembers what to do on arrival (`then: { act: 'search' | 'hide', id }`), and `tick` does it when the path ends with the piece in reach.
- A new `walkTo`, a held key, or getting caught clears it.
- **On a computer too** (Claude's call: clicks and taps work alike): a click on a piece out of reach walks there and then searches or hides. Keys are unchanged.

**STICKS** is today's scheme (WALK, LOOK, SEARCH), unchanged.

### 6. Cocoa Counter: TAP

Mock-up: `phone-cocoa-tap.png`.

**The strips:** the hint only. MUG stays in STICK.

**Taps and swipes:**

| Touch | Does |
| --- | --- |
| Tap a brewer (its box, or within [10] scene units) | Walk to its front (`walkToSpot`) |
| Tap a counter, anywhere along it (the patrons' side too, within [10] units above or below) | Walk to its end |
| Tap the kitchen floor | Walk there |
| Swipe down, at a brewer | Take a mug (E down and up). Several swipes, several mugs, up to the tray |
| Swipe left, at a counter's end | Slide the tray's first mug down that counter |
| Hold a finger anywhere (not moving), at a dry brewer | Brew faster while it's held (E held) |
| A swipe the wrong way, or with nothing to do | Nothing |

- **Swipes on the way:** swipes made while the hiker walks to a spot are kept (up to [3], in order) and done on arrival. A new tap clears them.
- **Where swipes and holds count:** anywhere (`screen`).
- **The chef:** walking still goes around him (`walkTo`'s detour).

### 7. Berry Patch and Corral: SWIPE

Mock-up: `phone-berry-swipe.png`.
- **A swipe** (four ways, anywhere: `screen`) sets the way, and the hiker keeps walking that way, as if its key were held:
  - Berry Patch: `steer(s, way)`;
  - Corral: `hold(s, way)`.
- **A tap stops:**
  - Berry Patch: at the next tile, as letting go of a key does, so you can stand still in tall grass;
  - Corral: at once.
- **Berry Patch, a swipe into a wall:** it's kept, and the hiker turns at the next opening (the game's `want`). Until then they carry on as they were.
- **Corral:** walking into a corner of the fence stops there with the way still held. A new swipe moves on.
- **HONEY** stays a button on the right strip (Berry Patch).
- **The left strip** has the hint only.

### 8. Leaf Raker: DRAG

Mock-up: `phone-leaf-drag.png`. The default (Claude's call: two sticks at once is why it was on the hard list).

**The strips:** the hint only, no sticks.

**A finger on the lawn:**
- The rake points from the hiker toward the finger (turning at the game's own turn speed).
- The hiker walks (at `walk` [70]) to stand the rake's `reach` [26] behind the finger, so the head ends up under it. Within that reach, they stand and only the rake turns.
- **As the finger moves,** they follow. Dragging the leaves toward the tarp pushes them there.
- **Let go:** the hiker stops where they are, and the rake stays as it was.
- **A second finger** does nothing.

### 9. Floor Is Lava: TOUCH

Mock-up: `phone-lava-touch.png`.

**Run:**
- A finger held anywhere on the left half of the screen runs left; on the right half, right. The halves are split at the screen's middle and include the strips (`screen`).
- It runs from the moment the finger lands.
- With two fingers down, the newest wins. Lifting all of them stops.

**Jump:**
- A swipe up (up, up-left or up-right, of eight ways) jumps.
- **The hiker leans the swipe's way through the jump:** up-left holds ← until they land, up-right holds →. Straight up uses whatever side a finger is holding, or none.
- After landing, a finger still down runs by its side again.
- The game's early-press and just-off-the-ledge help work as they do for Space.
- **Swipes down or sideways** do nothing; a hold carries on.

**Throw (from Tier II):** tap twice on the game to throw a rock at that spot, as a tap does today. Taps on the strips don't throw.

**The strips:** a tall faint pad on each side, `◀` and `▶`, to show the halves. They aren't buttons; the whole half works.

### 10. Trails and Falling Rocks: two buttons

Like Pile Dive's (63 §12): two tall buttons, exactly like Rafting's (`lanes/phoneLanes.ts`), holding ← and →. BUTTONS is the default.

| Game | Left strip | Right strip |
| --- | --- | --- |
| Trails | `◀ STEER` | `STEER ▶` |
| Falling Rocks | `◀ BACK UP` | `WALK ▶` |

### 11. Bigger pieces, lifted (phone only)

Mock-ups: today `now-phone-pieces.png` and `now-pack-tray.png`; after `phone-pack-turn.png`.

**For all four games** (Pack It Up, Snagged Pack, Picture Puzzle, Cracked Pots):
- **Lifted:** while a finger drags a piece, it draws [30 px] above the finger (screen px: the scene offset is 30 ÷ the phone layer's scale).
  - A faint shadow shows where it'll land.
  - It snaps or drops where it's drawn, not under the finger.
- **Easier to pick:** a finger picks the piece whose shape (its cells, or the shard's mask) it lands on. On no piece, it picks the nearest within [12 px].

**Sizes, game by game** (on an iPhone 15 the scene is 496 × 372, 1.55 px a scene unit):

| Game | Today | On a phone |
| --- | --- | --- |
| Pack It Up | The tray draws pieces at 7–10 units a cell (11–15 px), three to a row | [¾] of the pack's cell (about 13 units, 21 px). Packed by shape in rows (each piece in its turned shape, [6] units apart), the title on top |
| Cracked Pots | The shards overlap in a narrow box | The box takes all the room between the two pots, and the shards are laid out not overlapping (in rows, biggest first). They keep their size, since they have to match the pot; if they can't all fit, they overlap as little as possible |
| Snagged Pack | Cells about 36 px | The board as big as the scene allows (aim for [40 px] cells), the PAIRS box moving out of its way. A rope follows the finger, so it isn't lifted: instead the cell under the finger gets a ring [1.5×] a cell, showing round the fingertip |
| Picture Puzzle | Pieces about 50 px | Size unchanged; the lift and the easier pick |

Computers keep today's look.

### 12. Pack It Up: turn with a second finger

Mock-up: `phone-pack-turn.png`.
- **While a finger holds a piece** (dragging it, from the tray or in the pack), a second finger anywhere on the screen, the strips too (`screen`), swipes to turn it:
  - right or down: a quarter turn clockwise;
  - left or up: a quarter turn back.
- Each swipe is one quarter turn.
- **It turns about the cell under the first finger,** so the piece stays under it.
- It plays the turn sound, like TURN.
- `turn` today only goes clockwise (`rot + 1`). Add the way back (`rot + 3`).
- Tapping a placed piece and the TURN button still turn it.

---

## Part D: The rest

### 13. The pop-up's demo

The phone pop-up's demo shows the bot's input in the new picks:
- **TAP:** a tap ring where the bot clicks.
- **SWIPE:** a short swipe arrow when it turns.
- **DRAG:** a finger mark at the rake's head.
- **TOUCH:** the pad on the side it runs lights, and a jump shows a swipe arrow.
- **Two buttons:** the held one lights, as Rafting's do.

### 14. Settings and saves

New browser settings: the per-game picks only (§3). Nothing goes on a pass or in a save.

### 15. Tests

- **Fair bears:** §2.6.
- **`screen`:** a finger on a strip's empty part reaches the game at its scene position; on a control it doesn't.
- **Stations:**
  - a tap near a piece within [1.5] cells picks it;
  - a far locker or desk: walks there, then hides or searches;
  - a tap while searching cancels the search and walks;
  - a tap while hiding only gets out;
  - a double tap runs (Abandoned only);
  - LIGHT let go: the lamp follows the walk again;
  - the same click on a computer walks and then acts.
- **Cocoa:** a tap on a counter walks to its end; swipe down at a brewer takes, and left at a counter slides; a wrong swipe does nothing; swipes on the way are done on arrival (up to [3]); a hold at a dry brewer brews faster.
- **Swipe (Berry Patch, Corral):** a swipe keeps walking; a tap stops; a swipe into a wall turns at the next opening (Berry Patch).
- **DRAG:** the rake points at the finger and the hiker follows to [26] behind it; let go stops.
- **TOUCH:** the halves run (strips included); swipes jump with the lean (up-left holds ← until landing); a double tap throws (Tier II up); a tap on a strip doesn't throw.
- **Buttons:** Trails and Falling Rocks hold ← and →.
- **Pieces:** the lift offset; the nearest piece within [12 px]; Pack It Up's tray pieces at ¾ of the cell and inside the tray at every tier; a second-finger swipe turns both ways, about the held cell.

### 16. Claude's calls (for Wyatt to check)

- **Defaults:** TAP for the stations and Cocoa, DRAG for Leaf Raker, TOUCH for Floor Is Lava, BUTTONS for Trails and Falling Rocks. **STICK stays the default** for Berry Patch and Corral, since the smoother stick lands in the same patch and you can compare.
- **The old way stays a pick** in every game, in case a new one doesn't feel right.
- **A tap while hiding only gets you out;** the next tap walks.
- **Clicks on a computer** walk to a piece and then search or hide, like taps.
- **Bountiful's rangers** wander like the bears.
- **Two extra doors** in both stations, not one.
- **Floor Is Lava's halves** are the whole screen's, strips included, so thumbs can rest at the sides.
- **Pack It Up's turn ways:** right or down turns clockwise, left or up turns back.

### 17. For later (not this patch)

The new touch games (Kindling, Star Trace, Binoculars, Pack Sort and the rest) will be **phone-only**: out of the computer's pool. Wyatt: "While the new touch games would work great with a mouse on a computer, I worry that with a trackpad they wouldn't be very fun--so let's keep them out of the pool for now on computer." That comes with their own spec.

## Files in this package for this spec

All `mockups/dec11c/` → `docs/mockups/dec11c/`:
- `mockups/dec11c/phone-station-tap.png`
- `mockups/dec11c/now-station-one-exit.png`
- `mockups/dec11c/phone-cocoa-tap.png`
- `mockups/dec11c/phone-berry-swipe.png`
- `mockups/dec11c/phone-leaf-drag.png`
- `mockups/dec11c/phone-lava-touch.png`
- `mockups/dec11c/phone-pack-turn.png`
- `mockups/dec11c/now-pack-tray.png`
- `mockups/dec11c/now-phone-pieces.png`
