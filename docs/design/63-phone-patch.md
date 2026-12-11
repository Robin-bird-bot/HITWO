# 63. The phone patch (Dec 11)

Wyatt played the game on his iPhone (the Home Screen app) and sent these:

> "I'm playing right now and looking at things to change when phone mode is activated, mainly for lag. 1. Don't use emojis for anything in the text 2. The card pack openings are very laggy right now 3. The animated background in character select is laggy, that might be partially contributing to the pack opening lag. Maybe we make less laggy versions of each of these things that automatically trigger for phone mode?"
>
> "1. The prepare screen is a bit messed up, the resource boxes go off the panels 2. Float Joysticks mode does not let you use the joystick if you try to use it where it normally is. Also, allow the joystick to float onto the screen a bit too 3. The cropping on the main menu at the sides looks a bit weird, is there any way to expand the map here […] 4. There's a moment the screen goes blank in between pressing play for minigames and the hiker line up screen showing up. Could we add smooth transitions between things that might take a second to show up? 5. For shooting games like Hailstorm and Ember Watch, let's add the optional control scheme of joystick to aim and tap to shoot."
>
> "1. Let's make the joystick a bit smoother if possible, it's currently pretty hard to fluidly change directions in 4 directional games like corral and berry patch. 2. For pile Jump and Cliff dive, add the control scheme of a button on each side, like in rafting 3. Let's make the number buttons a bit bigger on Broken Trail Sign, and a lot bigger on Campfire sing a long"
>
> "On spooky ghost on touch mode, make it so that tapping doesn't snap the light to that spot, and it only does so while holding."
>
> On an iPhone with rotation lock on: "Is there anyway to make it so in that mode […] it stays landscape?" Wyatt's answer when asked about PLAY SIDEWAYS ANYWAY: "Include it."

Also in this patch: the more epic Nightmare pass cover (§17), which replaces the first one from spec 62. Spec 64 (touch reworks and fairer bears) ships in the same package and builds on §9–12.

Numbers in [brackets] go in `balance.ts` (`BALANCE.phone` unless it says otherwise) with a `TODO(wyatt)`. The words are in `63-game-text.md`. Mock-ups: `docs/mockups/dec11b/`. Where this spec names a cause, Claude found it in the code on Dec 11 (file and line are given); check it's still so.

Branches, in order: `phone-lighter` (§1–4), `phone-no-emoji` (§5), `phone-screens` (§6–8), `phone-controls-2` (§9–14), then spec 64's three (`station-fair-bears`, `phone-touch-1`, `phone-touch-2`), `nightmare-cover` (§17; spec 62's `covers-and-colors` is merged, so swap in the Nightmare's parts), `phone-fullscreen` (§15–16, last of all, so it can be dropped if it misbehaves).

---

## Part A: Lighter effects

### 1. The switch

- **Settings → Controls**, a new row: **Lighter effects**, `AUTO` · `ON` · `OFF`, with the small line `· Smoother on phones. AUTO turns it on in Phone mode.`
- **AUTO** (the default) means on in Phone mode, off on a computer.
- A browser setting like the others in Controls (`hitwo.lighter`), read with `useLighter()` / `lighter()` in `ui/app/device.ts`.
- Everything below marked **Lighter** happens only when it's on. Everything else is for every device.

### 2. The swirl backgrounds

The swirl (Who's Hiking, Hiker Select, How are you playing?, Play Together, the packing screen's dark look) is `shaders/hiker-select-bg.frag`, drawn by `ui/select/background/backgroundGl.ts`. Today it works out **every screen pixel** at up to 1.5× the device's pixels (`BALANCE.ui.selectBackground.maxPixelRatio`), five noise layers deep, and only then rounds the picture into chunky pixels (`uPixels` rows). On a 3× iPhone that's hundreds of thousands of pixels a frame for a picture that's a few hundred chunks tall.

- **For every device:** draw the canvas at the chunky size itself (`uPixels` rows tall, and as wide as the window's shape needs), and let CSS scale it up with `image-rendering: pixelated`. The shader's rounding then lands one chunk per canvas pixel, so the look is the same, at a small fraction of the work. Check the seams and the gold lines still look right next to a screenshot from before.
- **The Trading Post's rays** (`shaders/shop-bg.frag`, the same loop) round to chunks the same way (`uPixels`), so they get the same fix.
- **Lighter:** both run at [30] frames a second (draw every other frame).
- **For every device:** a background that's covered pauses on one still frame: behind a pack opening (it's dimmed there anyway), and behind any window that hides it.

### 3. Opening packs

`ui/shop/opening/`: two full-stage canvases (`dust` and `fx`, 1600 × 1000 each, `PackRip.tsx` lines ~377 and ~510) are cleared and redrawn every frame (`scene.ts`, `rays.ts`: radial and linear gradients with `lighter`, ribbons of 70 steps each), and the floating packs and cards carry big `drop-shadow` filters (`PackOpening.module.css` ~63–69, ~86, ~573–579), which a phone repaints every frame as they move.

**Lighter:**
- **The two canvases at half size** (800 × 500, scaled up by CSS; `ctx.scale(0.5, 0.5)` once, so the drawing code doesn't change). The glows are soft, so it looks the same.
- **Fewer bits:** motes [½], sparks [½], ribbons [2 fewer].
- **No moving filters:** the packs' and cards' shadows become a soft dark ellipse drawn once under each (an element, not a filter), and their colored glow a radial gradient behind them that only changes opacity. The turned cards' darkening (`filter: brightness`) becomes a dark overlay that fades.
- The sounds, the steps and the timing stay exactly as they are.

### 4. Measuring it

In each PR of this part, measure before and after in Chrome's Performance panel, at a phone-sized window (852 × 393, touch) with the CPU slowed [4×]: frames a second on Hiker Select, and during a pack's rip and reveal. Put the numbers in the PR.

---

## Part B: No emojis

### 5. Every emoji out

An iPhone draws some symbols as color emoji when the font doesn't have them. Claude's search of `src` on Dec 11 (outside tests and comments):

| Symbol | Uses | Where, for example | What it becomes |
| --- | --- | --- | --- |
| 📈 | 2 | `hikeGraph/graphWords.ts` `📈 HOW THE HIKE WENT` | gone (the words alone) |
| ⌨ | 1 | `who/WhosHiking.tsx` `⌨ Enter a save code` | the game's own icon, or gone |
| ✎ | 1 | `who/WhosHiking.tsx` `✎ Manage passes` | the game's own pencil icon, or gone |
| ▶ ◀ | ~74 in ~50 files | `PLAY ▶`, `START ▶`, `◀ Back` | the game's own triangle (§5.1) |
| ♥ | 10 in 5 files | Dodge's hearts | Dodge's pixel heart, or ♥ with the plain-text mark |

- **5.1 The triangle:** a small inline SVG `Tri` (`dir: 'left' | 'right'`), sized to the text (`1em`), colored by the text (`currentColor`), in `ui/icons/`. Buttons and labels use it in place of ▶ ◀. Where a symbol lives in a plain string that can't hold an element (an `aria-label`, a log line), add `︎` (the mark that says "plain text, not emoji") after ▶ ◀ ♥.
- **The rest** (→ ← ↑ ↓ ▲ ▼ ▸ ◂ ▾ ▴ ✓ ✕ ★ ◆ ● ♪) aren't emoji; leave them.
- **5.2 A test** (`src/ui/noEmoji.test.ts`): read every `.ts` and `.tsx` under `src` (not tests), skip comments, and fail on any character matching `/\p{Extended_Pictographic}/u` that isn't followed by `︎`, except the allowed list above. It names the file and line. (JavaScript's `\p{…}` needs no package.)

---

## Part C: Screens on a phone

### 6. Prepare on a phone

Mock-up of today: `now-phone-prepare.png` (Sleeping Bear's Prepare at 852 × 393). The cards sit in one row that runs off the panel (the third is cut off), and their words wrap into narrow columns.

- **On a phone, one card per row**, across the whole panel: on the left the card's name, its cost line and what it does (each on one line, shortened with … only if it must); on the right its slots, at today's size.
- **The list scrolls** up and down, with a soft fade at the bottom while there's more below.
- The card colors, borders, tapping a slot and the pick-then-who-gets-it steps all stay.
- Computers keep today's layout.

### 7. The main menu, edge to edge

Mock-up of today: `now-phone-menu.png`. On a wide phone the stage sits in the middle with dark bars at the sides.

- **The map stills are wider than the menu shows** (`public/assets/menu/maps/*.webp`, for example `alpine.webp` is 2275 × 2713), so the menu's map can **fill the whole window**, edge to edge, at the same scale and center as now, showing more of the map at each side. Only where a still runs out does it scale up just enough to cover.
- The title, buttons, chips and the hikers hopping on the map stay where they are on the stage. The map's hikers and its tag move with the map, so they stay on their tiles.
- On every device whose window is wider than the stage's shape (phones, and wide computer windows).

### 8. No blank moments

**The blank after PLAY:** `ui/minigames/MinigameFlow.tsx`, `start()` (~line 178) sets the stage to `turning` and waits `G.turnMs` ([0.7 s], the computer's TrailMate turning) before `playing`. On a phone there's no TrailMate: `PhoneGameLayer` opens while `turning`, but `playStage` is only made when `playing` (~line 219), so the layer is empty for 0.7 s. The same happens for 0.5 s at the end (`returning`).

- **On a phone:** go straight to `playing` (no turn wait), and back to the pop-up without the `returning` wait. The phone layer fades in over [0.18 s].
- **Everywhere, no empty screen:** anything that can take a moment to show (the minigame's layer, the card reveal, the packing screen, the Trading Post, a pack opening, the Gallery) fades in over [0.2 s] instead of popping. If one still isn't ready after [0.4 s], a small loading mark shows in the middle (three pixel dots blinking in turn, in the TrailMate's light green), never a blank.
- **Look for others:** on a phone-sized window with the CPU slowed, step through a hike (menu, Hiker Select, packing, the trail, a challenge, a station, a night, the summit) and list any other blank moment in the PR, fixed the same way.

---

## Part D: Controls

### 9. A smoother stick

Today (`ui/minigames/phone/stickMath.ts`; `BALANCE.phone.stick`: `deadZone` 0.12, `keyAxis` 0.4): in four-way games (Berry Patch, Corral: `mode: 'four'`), the bigger axis wins and then must pass 0.4 of the push. A turn needs a big push, flickers between two ways near a diagonal, and after pushing past the ring the thumb must come all the way back.

- **9.1 A leash, every stick:** when the finger goes past the stick's reach, the stick's middle follows it (staying one reach behind the finger). So turning around needs only a short slide back, not a trip across the ring. The knob draws as today; when the finger lifts, the middle goes home.
- **9.2 Four ways:** `keyAxis` [0.25] for four-way sticks, and `deadZone` [0.08] for every stick.
- **9.3 No flicker:** in four-way, the held way changes only when the thumb is more than [10°] past the diagonal into the new way.
- **9.4 Early turns count:** Berry Patch and Corral remember a way pushed within [0.2 s] before the hiker can turn into it, and turn there (Berry Patch keeps only a held way today).

### 10. Floating sticks

`ui/minigames/phone/Stick.tsx`: in Float mode the stick's resting ring (`stickBox`) sits above the area that catches the thumb (`.floatArea`, `z-index: 0`) and has no touch handler of its own, so a thumb on the stick's usual spot does nothing.

- **The fix:** in Float mode the resting ring lets touches through (`pointer-events: none`), so a thumb anywhere in the strip, the usual spot included, starts the stick there.
- **Floating into the game:** the float area reaches [20%] of the game's width into the game, on its side. Not in games that take taps or drags in the game there: a scheme with `onGame` gestures keeps the float area to its strip.

### 11. Aim with a stick, throw with a button

For **Hailstorm**, **Ember Watch** and **Squirrel Theft**:

- **A switch on the pop-up's Controls tab:** `AIM: TAP · STICK`, like the flashlight's FINGER / STICK, remembered per game in this browser. TAP (today's, tap where to throw) is the default.
- **STICK:** the left strip's stick moves an aim mark at up to [180] scene units a second (the leash and the new numbers apply). The right strip has a big `THROW` button (tall, like Rafting's paddles). Holding it keeps throwing as fast as the game lets you (its own wait between throws). In STICK the aim mark always shows.
- The game's rules don't change; a throw lands where the mark is.

### 12. Pile Dive and Cliff Dive: two buttons

Today `pileJump/phonePileJump.ts` has one STEER stick (left and right only).

- **A switch on the Controls tab:** `STEER: BUTTONS · STICK`, remembered in this browser. **BUTTONS is the default on a phone** (Claude's call).
- **BUTTONS:** the left strip has `◀ STEER` (holds ←) and the right strip `STEER ▶` (holds →), both tall, exactly like Rafting's (`lanes/phoneLanes.ts`, `RAFTING_PHONE`).

### 13. Bigger buttons

- **Broken Trail Signs (Traildle):** on a phone, each sign's ▲ and ▼ and its digit [1.5×] bigger, and a tap on a sign's top half counts as ▲, its bottom half as ▼.
- **Campfire Sing-Along:** today a tap's lane is picked by where it lands (`CampfireSingAlong.tsx`, splits at scene x 142 and 178), so the middle lane is only 36 scene units wide. On a phone the game area splits into **three equal thirds**, one per lane, each with a big pad along the bottom ([30%] of the height) showing its lane's mark and lighting on a tap. The notes still fall where they do.

### 14. Flashlights: a tap doesn't move the light

`ui/minigames/phone/useFlashlight.ts`: in FINGER, a finger coming down sets the light's target at once (`onDown`), so a tap pulls the light there.

- **Now:** the light moves only once the finger has been held [0.15 s] or moved [8 px]. A quick tap only picks (if it's in the light) and the light stays where it was.
- All four flashlight games share the hook (Spooky Ghost!, Find the Object, Resource Memory, Safari), so all four get it (Claude's call).

---

## Part E: Full screen and sideways

### 15. Android: full screen and sideways on the Phone tap

- On How are you playing?'s **PHONE** tap (and Settings → Controls switching to Phone), where the browser allows it: `document.documentElement.requestFullscreen()`, then `screen.orientation.lock('landscape')`. Both in `try`/`catch`, failing silently.
- On an iPhone neither exists for a page (only videos go full screen), so nothing happens there; §16 covers rotation lock.

### 16. PLAY SIDEWAYS ANYWAY

For an iPhone with **rotation lock on**: the phone stays upright, so the game sits on the turn screen forever. A web page can't override rotation lock, but the game can turn itself.

- **On the turn screen** (`ui/device/TurnSideways.tsx`), under its words: a button `PLAY SIDEWAYS ANYWAY` and the small line `· For when the screen won't turn (rotation lock).`
- **Tapping it:**
  - On an iPhone, from that tap: `DeviceOrientationEvent.requestPermission()`. If allowed, the game reads which way the phone is held (`deviceorientation`'s `gamma`) and turns to match, and turns over if the phone does.
  - If not allowed, or there's no sensor: the game turns as if the phone's top is to the left (the usual way to hold it), and Settings → Controls has `Turn it the other way`.
- **Remembered** in this browser (`hitwo.sideways`): next time the phone is upright in Phone mode, it plays sideways at once. Settings → Controls: `Play sideways when the screen won't turn: ON · OFF`.
- **How:** the whole app (the stage, the phone layer, windows and overlays) is drawn in a box the window's height wide and its width tall, turned 90° (or −90°) and centered. The safe-area insets turn with it.
  - **Every touch goes through one helper:** `fromScreen(x, y)` (a point) and `fromScreenDelta(dx, dy)` (a movement) undo the turn. Every place that turns a touch's `clientX`/`clientY` into stage or scene units, and every place that reads movement (sticks, drags, swipes, pinch, the map's pan), must use them. `getBoundingClientRect()` of a turned element is the box around it, not the element, so take sizes from layout (offsets) or the helper. Search for every `clientX`, `clientY`, `getBoundingClientRect`, `movementX` and `touches[` in `src/ui`.
  - **What stays upright:** the iPhone's own bars, notifications and the keyboard (typing a pass name or a save code). That's fine.
- **Tests:** the helper both ways (round trips, corners, deltas); the setting; the turn screen's button.
- **Wyatt's check** (UPDATE notes): the Home Screen app, rotation lock on, upright, PLAY SIDEWAYS ANYWAY, allow motion, turn the phone; then Dodge with the stick, Spooky Ghost! with the finger light, the trail (tap, pinch, drag a stack), a scrolling window, and typing a save code.

---

## Part F: The Nightmare cover, more epic

### 17. Replacing the Nightmare cover

Mock-up: `cover-nightmare-epic.png`. On the concept page "Rain, Heat Wave and new pass covers" (the artifact), "Nightmare (more epic)".

- **The look:** a volcano erupting under a blood-red sky. Lava runs down its sides and pulses; sparks burst from the crater; red lightning flashes now and then through drifting smoke; a pair of giant glowing eyes opens above it all and blinks; flames lick along the bottom over black rocks; a red vignette breathes.
- **The files:** `tools/dec11-covers-v2.css.txt` and `tools/dec11-cover-layers-v2.json` replace spec 62's `dec11-covers.css.txt` and `dec11-cover-layers.json`. Only the Nightmare differs (twelve layers: `cl`, `cl2`, `ey`, `fl`, `cg`, `er`, `vo`, `lv`, `em`, `rk`, `fg`, `vg`, then the strip). If 62 §4 is already merged, swap in the Nightmare's rules, keyframes (`cvDrift3`, `cvDrift4`, `cvFlash`, `cvErupt`, `cvEyes`) and layers; if not, build it with the v2 files.
- Its name, price and unlock stay (62 §4).

---

## 18. Settings and saves

New browser settings (not on a pass, not in a save), like Controls' others: `hitwo.lighter`, the AIM choice per game, the STEER choice, `hitwo.sideways` and its turn. Nothing else is saved.

## 19. Tests

- **Lighter:** AUTO follows Phone mode; the swirl's canvas is its chunky size; [30] fps in Lighter; paused behind a pack opening; the pack canvases at half size and the filters gone in Lighter.
- **No emoji:** the test of §5.2, and it passes.
- **Prepare:** on a phone, one card per row, no card wider than the panel.
- **Flow:** on a phone, PLAY goes straight to playing (no empty layer); the loading mark after [0.4 s].
- **Sticks:** the leash; four-way at the new numbers; no flicker within [10°] of a diagonal; Berry Patch and Corral take a turn pushed [0.2 s] early; float mode starts on the usual spot.
- **Controls:** AIM STICK moves the mark and THROW throws (and repeats at the game's wait) in all three; STEER BUTTONS hold ← and →; Sing-Along's thirds; Traildle's halves.
- **Flashlight:** a quick tap leaves the light where it is and still picks; a hold moves it.
- **Sideways:** the helper's math; the setting.
- **Cover:** the Nightmare renders its twelve layers and the strip.

## 20. Claude's calls (for Wyatt to check)

- **Lighter effects** is a setting with AUTO, so a strong phone can turn it off and a slow computer on.
- **The swirl drawn at its chunky size everywhere,** not just on phones: same look, less work for every device.
- **BUTTONS the default** for Pile Dive and Cliff Dive on a phone; **TAP the default** for aiming (today's).
- **Squirrel Theft** gets the aim stick too: it throws like the other two.
- **All four flashlight games** get the hold-to-move light, not only Spooky Ghost!.
- **The phone skips the TrailMate's turn wait,** since there's no TrailMate to turn.

## Files in this package for this spec

- `mockups/dec11b/now-phone-prepare.png`, `now-phone-menu.png` (how they look today), `cover-nightmare-epic.png` → `docs/mockups/dec11b/`.
- `tools/dec11-covers-v2.css.txt`, `tools/dec11-cover-layers-v2.json` → `docs/mockups/dec11/tools/`.
- `tools/zzFlow.tsx` → `docs/mockups/dec11b/tools/`: how the Prepare screenshot was made (a minigame's pop-up on the stage, as a real challenge: `#zz-flow?game=sleepingBear`). Throwaway.
