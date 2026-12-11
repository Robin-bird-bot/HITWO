# 60. Phone controls (Dec 10)

> "let's start working on phone integration. At the very start of the game, before picking your hiker card--have two big buttons on each side of the screen, one for computer and one for phone. This dictates the control scheme and formatting for the game."

This is the first phone update. **It builds:** the Computer/Phone pick, Phone mode, touch controls for all 65 minigames, minigames full-screen on a phone, the pop-up's phone layout, and a touch way to do everything on the trail and in the menus. **It doesn't build:** phone layouts for the menus, the trail and the windows. They come next (Part D lists them). Until then those screens work by touch but are drawn at today's size.

Wyatt's answers:
- **Her phone:** an iPhone, in Safari.
- **This update:** controls and minigames.
- **The pick:** every launch, with the last pick lit.
- **Holding it:** sideways only.
- **Joysticks:** fixed in the corners, with a setting to float.
- **Flashlights:** both ways, player picks, with the switch on the pop-up by Controls.
- **Hops and turns:** swipes.
- **Incoming Bike!:** swipes, double taps and combos.
- **The headlamp:** stays where you left it.
- **Right-click games:** a toggle button.
- **Throwing:** tap where to throw.
- **Dodge:** stick or drag, player picks.
- **Firefly Catch:** a stick and a CATCH button.
- **Rock Skipping:** swipe the arrow's way.
- **Stacks:** "add a little symbol in the top right corner of resources. If dragged from there, drags the whole stack".

Numbers in [brackets] go in `balance.ts` (`BALANCE.phone`) with a `TODO(wyatt)`. The words are in `59-60-game-text.md`. Mock-ups: `docs/mockups/dec10/phone-*.png`. The prototype for the sticks and strips is `tools/zzPhone.tsx`: throwaway code, but the look and sizes are right.

Branches, after spec 59's five: `phone-mode` (§1–4, §12), `phone-controls-kit` (§5–7), `phone-games` (§8), `phone-trail` (§9–11).

---

## Part A: Phone mode

### 1. How are you playing?

Mock-ups: `pick-computer.png`, `phone-pick.png`.

- **When:** first, every time the game opens, before Who's Hiking? (and before its card deal).
- **The look:** the Who's Hiking backdrop (the swirl), a paper plate reading `BEFORE WE START` / **How are you playing?**, and two big paper buttons side by side.
  - Left: **Computer**, a laptop icon, `MOUSE AND KEYBOARD`.
  - Right: **Phone**, a phone held sideways, `TOUCH, HELD SIDEWAYS`.
- **The last pick** has a gold outline and a tipped `LAST TIME` tag. Enter or Space picks it. The very first time, neither is lit.
- **Under them:** `YOU CAN SWITCH ANY TIME IN SETTINGS · CONTROLS`.
- **Picking:** a tap sets Phone mode on or off and goes on to Who's Hiking?. On an iPhone this first tap also wakes the sound (Safari needs a tap before any sound).
- **Held upright:** the pick still shows (its two buttons stack). Phone mode then asks to turn the phone (§3).
- **New icons:** `laptop` and `phone` in `ui/icons/paths.ts`, lucide-style; the paths are in the prototype.

### 2. Phone mode

- **The setting:** `src/ui/app/device.ts` keeps `device: 'computer' | 'phone'` in `localStorage` (`hitwo.device`). It belongs to the browser, not to a pass. `useDevice()` and `isPhone()` read it. `?device=phone` in the URL wins, for testing.
- **It replaces every touch guess:** `coarsePointer()` (`ui/minigames/shell/coarse.ts`) and each game's own `matchMedia('(pointer: coarse)')` (Rock Skipping, Corral, Incoming Bike!, Card Reveal). The map's low-power check in `ui/map/illustrated/device.ts` keeps its screen-size test, plus Phone mode.
- **Settings → Controls** (new section):
  - `Playing on: Computer / Phone` (switches at once);
  - `Joysticks: Fixed / Float` (§6);
  - `Stick size: Normal / Big` (Claude's call; Big is [1.25]×).
- **Phone mode on a computer works:** the mouse acts as one finger. That's how Wyatt and Claude Code test.

### 3. Held sideways

Mock-up: `phone-turn.png`. In Phone mode, while the screen is taller than wide:
- a dark screen covers everything, with a phone outline that turns sideways (2.4 s loop);
- **Turn your phone sideways** and `HIKE IN THE WOODS PLAYS HELD SIDEWAYS`;
- a running minigame pauses (game speed 0, as in 59 §4) and goes on when the phone turns back. Nothing else needs pausing: the trail waits for the player anyway.

Safari can't lock the screen's turn, so this is the way.

### 4. iPhone and Safari

- **Full screen from the Home Screen.** Safari on an iPhone can't go full screen, but a page added to the Home Screen opens without the bars.
  - Add `public/manifest.webmanifest`: name `Hike in the Woods`, `display: standalone`, `orientation: landscape`, background `#1D2220`, and the icons in `art/icons/` (192, 512).
  - Add `<link rel="apple-touch-icon" href="…/apple-touch-icon.png">`, `<meta name="apple-mobile-web-app-capable" content="yes">` and `<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">`.
  - All the paths are under `/HITWO/`.
- **The tip:** the first time Phone mode starts in Safari (not from the Home Screen), a paper tip says how to add it to the Home Screen, with the share icon. It has `GOT IT` and `DON'T SHOW AGAIN`. Its second line: `A Home Screen game keeps its own saves: use your save code to bring your pass over.` (A Home Screen web app on an iPhone has its own storage, separate from Safari's.)
- **The notch and the home bar:** `viewport-fit=cover` is already on. The phone layer pads by `env(safe-area-inset-left/right/bottom)`, so nothing sits under the Dynamic Island or the home bar.
- **No accidental browser moves:** in Phone mode the page gets:
  - `touch-action: none` on the stage and the phone layer (no scrolling or zooming the page);
  - `overscroll-behavior: none` (no pull-to-refresh);
  - `-webkit-user-select: none` and `-webkit-touch-callout: none` (no text selection, no magnifier, no long-press menu);
  - `touch-action: manipulation` on every button (no double-tap zoom).
  - Scrolling lists inside windows still scroll (`touch-action: pan-y` there).
- **No vibration:** Safari on an iPhone has none, so there are no haptics.
- **Typing:** with the keyboard up (a pass name, the save code), the field scrolls into view above it.
- **Sound:** the iPhone's silent switch mutes the game, as it does other web pages. Leave it.

---

## Part B: Minigames on a phone

### 5. The screen

Mock-ups: `phone-station.png`, `phone-lava.png`, `phone-firefly.png`, `phone-raft.png`, `phone-mines.png`, `phone-ghost.png`.

- **The layer:** in Phone mode a minigame doesn't play inside the 1600 × 1000 stage. It plays on a phone layer at the screen's own size (`PhoneGameLayer`, a portal over the stage). That covers the hike, the Gallery and the testing tab.
- **The scene:** the 320 × 240 scene is as tall as the screen allows (above the home bar), centered. The GPS frame doesn't show.
- **The strips:** a strip each side holds the controls, so thumbs never cover the game. The notch's safe area is shaded with faint diagonal lines.
- **Sizes** (iPhone 15 from the Home Screen: 852 × 393, safe areas 59 left and right, 21 at the bottom):
  - the scene is 372 tall and 496 wide;
  - each strip is 178 wide, 119 of it usable.
- **Small phones:** each strip needs at least [112] px usable. On a smaller phone (an iPhone SE is 667 × 375) the scene shrinks until it does: 443 × 332 there.
- **Zoom:** pixel art scales by whole numbers today (`pixelFrame`). In Phone mode it fills the scene at any zoom (`k` without `Math.floor`). On a 3× screen each scene pixel is about 4.6 phone pixels, and crisp enough.
- **The scene's small words:** at this size a 5 px scene label is about 8 CSS px, and the hint line (3.4 px) is about 5, too small to read. In Phone mode the hint line's words show at the top of the left strip instead, in Edit Undo at [11] CSS px, light green, wrapped. The scene's hint strip hides. The HUD stays as it is.

### 6. The controls kit

Every piece lives in `src/ui/minigames/phone/`. A game says what it needs with a `PHONE: PhoneScheme` next to its component. Its inputs come in through `usePhoneInput()`.

**The stick** (`Stick.tsx`):
- **Size:** a ring [104] px across, a knob [46] px.
- **Look:**
  - the ring is a faint green circle (`rgba(211,223,175,.08)`) with a light edge, a soft inner shadow and a faint cross;
  - the knob is in the **active hiker's color** (an animated color steps through its keys, 58 §19), with a light ring and a dark drop;
  - the label sits above it (`WALK`, `LOOK`, `RUN`, `MOVE THE JAR`), and a second line where it helps (`ALL THE WAY: RUN`).
- **Fixed** (the default): bottom of its strip, [18] px up. **Float:** it appears where the thumb lands anywhere in that strip, and fades back to its home when let go.
- **Output:** a vector (−1 to 1 each way).
  - The middle [12]% does nothing.
  - Past [90]% counts as **all the way** (running in the stations).
  - Let go, the knob springs back over [0.08 s].
- **For games built on keys:**
  - `useVirtualKeys` turns the stick into held arrow keys in the game's own key set. That's eight ways: an axis counts past [0.4].
  - **Four-way games** (Berry Patch, Corral) take the bigger axis only. A turn waits for the next gap, as the keys do now.
  - **Left-right games** (Trails, Pile Jump, Falling Rocks) read only x.

**Buttons** (`PhoneButton.tsx`):
- **Round:** [66] px (JUMP [78], CATCH [82]).
- **Tall:** [96 × 150] for Rafting's paddles.
- **Look:** the minigame's green box style. Lit (light green, dark text) while pressed or while it's the thing to press now (SEARCH next to furniture).
- **Words, never key letters:** `JUMP`, `SEARCH`, `HONEY`, `MUG`, `CATCH`, `LAUNCH`, `HOLD`.
- **Hold and release:** a button can be held, or tapped. A button press becomes its key (JUMP is Space) through `useVirtualKeys`.

**The toggle** (`PhoneToggle.tsx`): two stacked halves (`MOW` / `BAG IT`) under the words `A TAP WILL`. The lit half is what a tap on the game does.

**On the game itself** (taps, swipes and drags in scene units through `toScene`):
- **A tap:** under [10] px of movement and [250 ms].
- **A swipe:** at least [24] px within [300 ms]. Its way is the nearest of four (or of eight where a game says so).
- **A double tap:** two taps within [320 ms] and [30] px.
- **A hold:** pressed past [150 ms].

**Fingers:**
- **Two thumbs:** each control takes its own finger (`setPointerCapture`), so a stick and a button work at once, and a finger on a control never reaches the game.
- **Lifting:** a finger that leaves the screen lets go of whatever it held (`pointercancel` too).

**The demo** (Claude's call): in the pop-up's demo on a phone, the bot's presses light the controls they'd use. The stick's knob moves and buttons light, so the demo teaches the controls too.

### 7. The pop-up on a phone

Mock-up: `phone-pop.png`. The challenge pop-up is the one window that gets its phone layout now, because every game starts with it.

- **The sheet:** full screen inside the safe areas, in the same paper and red.
- **The banner:** `CHALLENGE · TIER II`, the game's name in Alfa Slab, and ✕.
- **Left:** the GPS with the bot's demo (60% of the height, 4:3), with the chips under it.
- **Right:** tabs (`HOW TO PLAY`, `CONTROLS`, `PREPARE`) over a panel that scrolls. At the bottom: `PREPARE · 2` and a big green `PLAY ▶`.
- **Text:** body text at [15] CSS px, labels at [12]. Buttons are at least [44] px tall.
- **Prepare:** the cost cards in a row that scrolls sideways. Picking works as now: the thing, then what it does, then who gets it.
- **Controls by device:** the Controls rows show only Phone mode's inputs, or only Computer mode's, never both. `ControlRow` gets a `phone` version, with new input kinds `{ stick: 'LEFT' | 'RIGHT' }`, `{ button: 'JUMP' }`, `{ swipe: '↑' }` and `{ gesture: 'Double tap' }`.
- **The control switch:**
  - It sits on its Controls row: a pill (`FINGER` / `STICK`, `STICK` / `DRAG`), with a short line saying what the lit one does.
  - The pick is remembered per game on this browser (`hitwo.controls.<gameId>`). Games read it with `usePhoneChoice(gameId)`.
  - It only shows in Phone mode, and on the computer the pop-up is unchanged.
  - Games with one: the four flashlight games (§8.1) and Dodge (§8.3).
- **Line up and the end screen** are inside the scene, so they work as they are (drag or tap-to-swap; tap to go on).

### 8. Every game

Left strip, right strip, and what the game itself takes. A dash means nothing there. Each game's phone words (pop-up rows and the hint) are in the game text.

**Move**

| Game | Left strip | Right strip | On the game |
| --- | --- | --- | --- |
| Dodge (every creature) | `MOVE` stick (STICK) | — | DRAG: drag anywhere, the heart moves with your finger like a trackpad (§8.3) |
| Crossing (all four) | — | — | swipe: hop that way; tap: hop forward |
| Train! | `RUN` stick: left and right run; push up or down past [0.6] to hop a track, once per push | — | a swipe up or down hops too |
| Rafting | `◀ PADDLE` (tall) | `PADDLE ▶` (tall) | a tap on the left or right half is a stroke too |
| Trails | `STEER` stick (left-right) | — | — |
| Rock Climb | — | `HOLD` | hold anywhere to stop the arrow, let go to jump; during the jump, tap a hold in your color |
| Sketchy Bridge | — | `HOLD` | hold anywhere |
| Falling Rocks | `WALK` stick (left-right) | — | — |
| Camp Cleanup | — | — | swipe to turn |
| Line-Off | — | — | swipe to turn |
| Rope Swing | — | `HOLD` | hold anywhere, let go to jump |
| Floor Is Lava | `RUN` stick | `JUMP` | from Tier II, tap where to throw a rock |
| Berry Patch | `WALK` stick (4 ways) | `HONEY` | — |
| Hailstorm | — | — | tap where to throw: the hiker turns and throws at once |
| Corral | `WALK` stick (4 ways) | — | — |
| Pile Jump (and Cliff Dive) | `STEER` stick (left-right) | — | — |
| Leaf Raker | `WALK` stick | `RAKE` stick (points the rake, stays where left) | dragging on the game points the rake too |

**Reaction and rhythm**

| Game | Left strip | Right strip | On the game |
| --- | --- | --- | --- |
| Honey Beekout | — | `LAUNCH` | drag anywhere: the paddle follows your finger left and right (keep your finger low) |
| Coastal Cliff | `◀ RUN` | `RUN ▶`, and `JUMP` above it | tap ◀ and ▶ in turn to run |
| Ember Watch | — | — | tap where to throw water |
| Fly Block | `◀` (hold) | `▶` (hold) | a swipe moves it one step |
| Fly Swatter | — | — | tap to swat |
| Incoming Bike! | — | — | swipes, double taps and combos (§8.4) |
| Rock Skipping | — | — | swipe the arrow's way (§8.5) |
| Size-Match | — | — | its own `+`, `−` and `LOCK IN` buttons, as now |
| Sleeping Bear | — | `SNEAK` (hold) | hold anywhere |
| Squirrel Theft | — | — | tap to throw |
| Trail Blazes | — | `TAP` | tap anywhere |
| Trail Blocks (all four) | — | `TAP` | tap anywhere |
| Whaccoon! | — | — | tap to whack |
| Wrong Turn | `◀ TURN` | `TURN ▶` | a tap on the left or right half too |
| Fallen Branch | `◀ SAW` | `SAW ▶` | swipe back and forth anywhere: each change of direction is a stroke (§8.8) |

**Search**

| Game | Left strip | Right strip | On the game |
| --- | --- | --- | --- |
| Leaf Search | — | — | drag to clear |
| Spooky Ghost! | — | STICK: `LIGHT` stick | FINGER: the light sits above your finger. Either way, tap a mitten in the light (§8.1) |
| Abandoned Ranger Station | `WALK` stick (`ALL THE WAY: RUN`) | `SEARCH` above a `LOOK` stick | tap furniture or a door to use it too (§8.2) |
| Find the Object | — | dark modes, STICK: `LIGHT` stick | tap a snack; dark modes: FINGER or STICK (§8.1) |

**Puzzle**

| Game | Left strip | Right strip | On the game |
| --- | --- | --- | --- |
| Traildle | — | — | tap ▲ ▼ and GO, as now |
| Find the Path | — | — | tap a tile |
| Trail Map | — | toggle `TURN` / `TURN BACK` | tap a tile to turn it |
| Picture Puzzle | — | — | drag a piece |
| Cracked Pots | — | — | drag a shard |
| Minefield | — | toggle `MOW` / `BAG IT` (the in-game BAG IT button moves here) | tap a tile |
| Thin Ice | — | toggle `STEP` / `FLAG` | tap a tile |
| Pack It Up | — | `TURN` | drag a piece; a tap on a placed piece turns it |
| Fake Trail Signs | `REAL` | `FAKE` | its own buttons too |
| Snagged Pack | — | — | drag a rope; tap a rope to clear it |
| Logjam | — | — | drag a log |

**Memory and luck**

| Game | Left strip | Right strip | On the game |
| --- | --- | --- | --- |
| Memory Puzzle | — | — | tap a card |
| Birdsong | — | — | tap a color |
| Crossroads | — | — | tap a way |
| Remember the Path | — | — | tap a tile |
| Safari | — | night, STICK: `LIGHT` stick (left-right) | night, FINGER: the light follows your finger; tap a sign to answer (§8.1) |
| Hiker Dice | — | — | its own ROLL and STOP |
| Raccoon Shuffle | — | — | tap a bin |

**Opportunities**

| Game | Left strip | Right strip | On the game |
| --- | --- | --- | --- |
| Bountiful Ranger Station | `WALK` stick | `SEARCH` above a `LOOK` stick | as Abandoned (§8.2) |
| Cairn Stacker | — | `DROP` | tap anywhere to drop; its TAKE IT button |
| Campfire Sing-Along | — | — | tap the lane (its column) as the note reaches the fire |
| Citro Tub | — | — | tap a bottle; its buttons |
| Cocoa Counter | `WALK` stick | `MUG` | — |
| Firefly Catch | `MOVE THE JAR` stick | `CATCH` | — |
| Gone Fishin' | — | — | one finger: the hook follows it left and right; holding drops and reels; letting go eases off (as now) |
| Pinecone Plinko | — | — | tap where to drop the pinecone |
| Raccoon Cards | — | — | its HIGHER, LOWER and TAKE THE POT |
| Resource Memory | — | flashlight, STICK: `LIGHT` stick | tap a card; flashlight FINGER or STICK (§8.1) |
| Rocco's Shell Game | — | — | tap a bin |
| Snake Slots | — | — | its SPIN and CASH OUT |

A test checks that every minigame id in the catalog has a `PHONE` scheme.

#### 8.1 The flashlight games

Spooky Ghost!, Find the Object (Dark and Dark + windy), Resource Memory's flashlight, and Safari at night. The pop-up's switch is `LIGHT: FINGER / STICK`; Claude's call is FINGER first.
- **FINGER** (mock-up `phone-ghost.png`): while a finger is down, the light's middle sits [28] scene px above it. The light glides there ([0.06 s]), so the beam is never under the finger. Lifting leaves the light where it was. A quick tap on something inside the light picks it (the light then moves above that finger). A tap on the dark only moves the light.
- **STICK:** the right stick moves the light. Its speed is the push times [140] scene px a second, so all the way crosses the field in about 2 seconds. A tap on something in the light picks it.
- **Safari's light** only moves left and right, so its stick reads x, and FINGER follows the finger's x.

#### 8.2 The stations

Abandoned and Bountiful Ranger Station. Mock-up: `phone-station.png`.
- **Walking:** the left stick, analog in eight ways at the walking speed. Pushed all the way it's running, with its noise, as Shift or a double-click is now.
- **Looking:** the right stick points the headlamp. Let go, the lamp **stays where it was left** (Wyatt). With the look stick untouched since the game began, the lamp points where the hiker walks (Claude's call), so it works one-handed too.
- **Search:** next to furniture, a locker, a barrel or a door, the `SEARCH` button lights, and its word changes to `HIDE`, `GET OUT` or `OPEN`, matching what E does there. A tap on the thing on the game works too.

#### 8.3 Dodge

The pop-up's switch is `MOVE: STICK / DRAG`. Wyatt said stick for movement games, so STICK comes first.
- **STICK:** the left stick moves the heart at its speed times the push (analog). Ice floors keep their slide.
- **DRAG:** anywhere on the game, a finger moves the heart by as much as the finger moves, times [1.2] (like a trackpad). It's today's touch control. Lifting stops nothing: the heart stays put.

#### 8.4 Incoming Bike!

Mock-up: `biker-phone-bubbles.png`. The drawn shapes (V, Λ, Z, loop) go. Each bike's bubble shows:

| Tier | What can show |
| --- | --- |
| I | a swipe: ↑ ↓ ← → |
| II | swipes, and a double tap (a target with `2x`) |
| III | those, and two swipes in a row (`↑ →`, numbered 1 2 under them) |
| IV–V | those, and three swipes in a row |
| V | also a crossed-out bubble: do nothing |

- **Combos:** each swipe of a combo must come within [0.6 s] of the last. A wrong swipe stumbles, as a wrong key does.
- **The odds by tier:** `two` and `twoKeys` become the share of combos, and `dontPress` stays. A new `doubleTap` share: [0, 0.3, 0.25, 0.2, 0.2].
- **Code:** `minigames/incomingBike/shapes.ts` becomes `gestures.ts`: swipes, double taps and combos. The bot learns them.

#### 8.5 Rock Skipping

Each ring shows its arrow, the way the keys do. A swipe that way (anywhere) skips. A wrong way misses, as a wrong key does. The one-button SKIP goes.

#### 8.6 Minefield, Thin Ice and Trail Map

Mock-up: `phone-mines.png`. The toggle in the right strip sets what a tap does: `MOW` / `BAG IT`, `STEP` / `FLAG`, `TURN` / `TURN BACK`. It springs back to the first half after [one] tap (Claude's call), so a slip doesn't bag a whole row. Long-press does the second one too, for anyone who tries.

#### 8.7 Throwing

Hailstorm, Ember Watch, Floor Is Lava's rocks and Pinecone Plinko: a tap aims and throws at once. Hailstorm's hiker turns to the tap (and the aim line flashes there), then throws.

#### 8.8 Fallen Branch

Each change of direction in a back-and-forth swipe is a stroke (the swipe needn't lift). Tapping `◀ SAW` and `SAW ▶` in turn works too. The same button twice is a slip, as the same key twice is.

#### 8.9 The hold games

Rock Climb, Sketchy Bridge, Rope Swing, Sleeping Bear and Gone Fishin'. Holding anywhere on the game, or holding the strip's button, is the same hold. Lifting the finger is letting go.

---

## Part C: The trail and menus on a touch screen

These screens keep today's layout in this update. Every action must still be possible by touch.

### 9. The rules

1. **A tap is a click.**
2. **A long-press ([0.45 s] without moving) opens the info.** Where a tap does nothing else, a tap opens it too. A tap anywhere else closes it. This is today's card preview rule (`preview/preview.ts`); it now covers every tooltip (`layout/Tooltip.tsx`).
3. **Nothing needs hover.** What hover shows, a long-press shows.
4. **Nothing needs a key.** Every key and modifier has a button or a touch way (§10).
5. **Drags work by touch:** a drag starts past [8] px. In Phone mode, drop targets reach [12] px further than they're drawn.

### 10. Every place that needs a touch way

| Now | On a phone |
| --- | --- |
| Hover a card or item for its preview | long-press (already works); tap where a tap does nothing else |
| Hover a trait, condition or badge for its tooltip | tap opens it, or long-press where a tap acts |
| Hover a map tile for its tips | long-press the tile (already works) |
| Hover a hiker card to lift it | tap lifts, tap again turns (already works) |
| Hover a Gallery tile for its demo | no hover demos; the game's page has its demo |
| Hover along the hike graph for values | drag along it (`touch-action: none` on the graph) |
| Wheel to scroll the map; Shift + wheel sideways | one finger drags (already works) |
| Ctrl + wheel or a trackpad pinch to zoom | a two-finger pinch on the map, around the fingers' middle (new); the zoom buttons stay |
| Hold Tab for the route view | the map tools' `ROUTES` button (already there) |
| Esc to cancel (moving, using a tool, the move popover, windows) | a `✕ CANCEL` button wherever a mode is on. The note's `Esc cancels` becomes `Tap ✕ to cancel` |
| Number keys 1–7 on the action wheel | tap the action; the note drops `or press 1 to 7` |
| Space to spin the packing machine | the SCAN button (already there) |
| Enter or Space in windows | their buttons (already there) |
| Shift-click or Ctrl-click to group hikers | the group button (`GroupBits`, already there); its words drop `(or Shift-click them)` |
| Shift-drag a stack of resources | the stack handle (§11) |
| Right-click a card for its preview | long-press |
| Double-click a window's title to put it back | windows don't move in Phone mode (no title-bar dragging) |
| Double-click in Hiker Select | a double tap, by pointer timing (not `dblclick`) |
| Backtick for the debug panel (dev only) | Settings → Testing → `Open the debug panel` (dev builds only) |

Scrolling lists (the station's shelf, the Gallery grid, windows) scroll with a finger. Check there's no wheel-only scroller.

### 11. The stack handle

Mock-up: `phone-stack-handle.png`. In Phone mode, every stack of 2 or more resources (in a bag, at the workbench, at the station) gets a small dark tab at its top-right corner with a two-squares icon. It's [20] px drawn and [36] px to touch.
- **Dragging from the handle** drags the whole stack, as Shift-drag does on a computer. The badge shows `×4` while dragging.
- **Dragging from anywhere else** on the chip drags one.

On a computer, Shift-drag stays and there's no handle.

### 12. The words: Click and Tap

In Phone mode every line that says click, hover, right-click, a key or the mouse says the phone's way instead. A `press()` helper in `ui/app/device.ts` gives `Click` or `Tap`, `click` or `tap`.
- **The lines:** about 115 of them, in `ui/game`, `ui/panels`, `ui/hikers`, `ui/select`, `ui/craft`, `ui/hikeGraph`, `ui/traits/badges.ts` and the tutorial.
- **Gone on a phone:** "Esc cancels", "or press 1 to 7" and "(or Shift-click them)".
- **A test** renders the main screens' words in Phone mode and fails on "click", "hover", "right-click", "Esc", "Shift" or a key cap.

---

## Part D: Next update: the phone layouts

So Wyatt can say if the approach is right before it's built:
- **A phone stage:** in Phone mode, the game is laid out on a [960 × 440] logical stage (it fills a 2.17:1 phone; an iPhone 15 shows it at about 0.85×), not 1600 × 1000.
  - Text there starts at [13] logical px, so about 11 CSS px.
  - Touch targets are at least [52] logical px.
  - Each screen gets a phone layout; the stage's scale stays one number.
- **The trail:** the map fills the screen. The party frames become a strip of portraits down the left (a tap opens a hiker's frame as a drawer). The turn panel and bag are a drawer on the right, and the map tools a row along the bottom. The day strip and party level go across the top.
- **Windows** become full-screen sheets: scavenging, crafting, the night camp, level up, the station, the challenge reveal, Settings, the Custom Hike.
- **The menus:** Who's Hiking? (passes in a row that scrolls), the menu, How Hard?, Hiker Select (one category row at a time, the party spots along the bottom), the Team Builder and Paths, packing (the machine smaller, the party row below), the Trading Post, the Gallery.
- **The end screens:** the summit, Hike Abandoned and the hike graph.

---

## 13. Saving and settings

- **Browser settings** (`localStorage`, not on a pass): `hitwo.device`, `hitwo.joysticks` (fixed or float), `hitwo.stickSize`, `hitwo.controls.<gameId>` (the pop-up's switches), and `hitwo.homeTip` (the Safari tip's DON'T SHOW AGAIN).
- **Saves:** nothing in a game save or pass changes.

## 14. Tests

- **The pick:** remembers its last pick; `?device=phone` wins; no `matchMedia('(pointer: coarse)')` is left outside `device.ts`.
- **The layout:** strip sizes for 852 × 393 with safe areas, and for 667 × 375; the scene shrinks when a strip would be under 112.
- **Stick math:** the dead zone, all the way, the eight-way and four-way keys, left-right only.
- **Gestures:** tap, swipe, double tap, hold; two fingers at once (a stick and a button).
- **Incoming Bike!:** its gestures and combos, the wrong-way stumble, the tier odds.
- **Rock Skipping:** swipe ways; a wrong way misses.
- **Toggles:** a toggle springs back after one tap.
- **Schemes:** every minigame id has a `PHONE` scheme; every Controls row has a phone version.
- **The switch:** it's remembered per game.
- **The words:** no computer words in Phone mode (§12).
- **Portrait:** pauses a running minigame and resumes it.
- **No Playwright in the project.** Everything above is Vitest on pure functions: keep the stick math, gestures, strip sizes and schemes as plain functions so they can be tested without a browser.
- **The touch check by hand:** before each phone PR, run the game in a touch-emulating browser at 852 × 393, the way the PR screenshots are taken, with a throwaway script outside the repo. Do the pick, one game from each table above for a few seconds, and a drag with the stack handle. Note what you tried in the PR.
- **The real check:** Wyatt on his iPhone after the branches deploy.

## 15. Claude's calls (for Wyatt to check)

1. `Stick size: Normal / Big` in Settings (§2).
2. Only the minigame pop-up gets a phone layout now (§7).
3. The scene's hint moves to the left strip in Phone mode (§5).
4. The demo lights the phone controls it would use (§6).
5. Crossing: a tap hops forward as well as swipes (§8).
6. FINGER is the flashlights' first choice, and the light sits 28 scene px above the finger (§8.1).
7. The station lamp follows walking until the look stick is first used (§8.2).
8. Dodge's DRAG moves 1.2× the finger (§8.3).
9. Incoming Bike!'s double-tap odds and combo timing (§8.4).
10. A toggle springs back after one tap (§8.6).
11. Fake Trail Signs' REAL and FAKE in the strips; the sing-along's lanes tapped on the game (§8).
12. Windows don't move in Phone mode (§10).
13. The phone stage's size for the next update (Part D).

## Files in this package for this spec

- `art/icons/apple-touch-icon.png` (180), `icon-192.png`, `icon-512.png`: the Home Screen icons (a cream pine in a hexagon, the game's tile style). Put them in `public/`.
- Mock-ups: `pick-computer.png`, `phone-pick.png`, `phone-turn.png`, `phone-pop.png`, `phone-station.png`, `phone-lava.png`, `phone-firefly.png`, `phone-raft.png`, `phone-mines.png`, `phone-ghost.png`, `biker-phone-bubbles.png`, `phone-stack-handle.png`.
- `tools/zzPhone.tsx`: the prototype (the pick, the turn screen, the strips with sticks and buttons, the phone pop-up). Throwaway: a reference for looks and sizes.
