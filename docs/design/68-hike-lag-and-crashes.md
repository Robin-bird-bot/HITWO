# 68. The hike on a phone: the lag and the crashes (Dec 14)

Wyatt, after specs 66 and 67:

> "Also, in the hike there's a lot of lag. Scrolling too far up will crash the game, and I got stuck on the reveal of the whackoon game since the game would crash as soon as I opened it back to that. … you should be able to zoom in further"

- **Branch:** `hike-light`, one PR.
- **Numbers** in [brackets] go in `balance.ts` (or `mapStyle.ts` for the map's) with `TODO(wyatt)`.
- **The words** are in `68-69-game-text.md`.
- **The checklist** for §3 is `tools/dec14-repaint-loops.txt`.

## 1. What Claude measured

Claude ran the game in Chrome at 852 × 393 with touch (Phone mode), on `main` at `3eef7f90`, with the CPU slowed 4× (about a mid phone). This Chrome draws without a GPU, so a phone's numbers differ, but the causes are clear.

| The trail screen | Frames a second (4× slower) |
| --- | --- |
| Standing still | 7–11 |
| Standing still, with its looping animations paused | 43 |
| **Panning the map** | **2.8** |

**What costs the most:**

1. **Every frame of a pan re-renders the whole game screen.**
   - The camera is state in `GameScreen` (`rawCamera`, `setCamera`, line ~725), so each pointer move re-renders all ~3,000 lines of it.
   - Each render also re-checks every action for the selected hiker through the engine: `wheelActions` → `groupActionStates` → `actionStates` → `validateAction`, `computeCost`, `effectSourcesFor`. `SimpleTurn` does the same.
   - In the profile, that was about 0.8 s of 3 pans. The trail lines, every tile and the party frames re-render too.
   - Memory climbs about 20 MB every few pans before it's freed, which is hard on a phone.
2. **Looping animations that repaint big areas every frame:**
   - the dashed "you can go here" lines (`march`, `stroke-dashoffset` on the map's trail-line SVG);
   - the Storm's cloud field (`stormDrift`, `background-position` on a box as wide and tall as the map);
   - and, in other hikes, animated player colors on the frames and tokens (`PlayerColor`), portrait gleams, and the Next-step button's pulse.
3. **The water and weather:** two canvases, each 1600 × 1000, redrawn 30 times a second.

**The crashes: most likely memory** (Claude can't run an iPhone). The likely moments:
- **Scrolling far up:** it brings the Storm's huge repainting cloud field into view. On a 3× screen that's a very large surface redrawn every frame, on top of the pan's re-renders.
- **The reveal on reopening:** a lot starts at once. The map's land is made, the water and weather start, the reveal plays (its cards have big moving `drop-shadow` filters), and the challenge's pop-up opens with its demo. Since the save opens straight back into that moment, it crashes every time: Wyatt is stuck.

## 2. Panning without re-rendering the game screen (every device)

**Move the camera out of `GameScreen`'s render path:**
- **During a pan or pinch,** `MapView` moves the world with `transform` on its element directly (by a ref), at most once per frame (`requestAnimationFrame`), and keeps the live camera in a ref.
- **React state** gets the camera only when the gesture ends, and then once per [150] ms for zoom-button steps. Anything that needs the live camera reads the ref or subscribes to a small camera store: the water, the weather, the off-screen arrows, the tips.
- **The heavy lists are computed once per game state and selection,** not per render: `wheelActions`, `simpleActions` (`SimpleTurn`), the party frames' numbers, and the reachable tiles (`useMemo` on `state`, the selected hiker and the group).
- **The big children don't re-render when only the camera moves:** `TrailLines`, the tiles, `PartyFrames`, the turn panel, `SimpleTurn`, `SideRail`. Wrap them in `React.memo` with steady props.

**Targets at 852 × 393 with 4× CPU:** panning at least [30] frames a second, and memory flat while panning back and forth for 30 s (the Performance Monitor's JS heap).

**A test:** panning the camera (a fake gesture) doesn't call `groupActionStates` again. Use a spy, with the same state before and after.

## 3. Loops that repaint

**The Storm drifts by `transform`** (every device):
- The cloud field becomes a box [512] px wider than it is now, moved by `translateX` from 0 to −512 px, `linear infinite`, inside a clipping box. The same tile, the same speed.
- `will-change: transform` on the moving box.

**With Lighter effects on** (a phone's default):
- **The rule:** every looping decoration holds still on its first frame. Add `data-lighter` on `<html>` while Lighter is on, and a pause rule beside each loop: `:global(html[data-lighter]) .x { animation-play-state: paused }`.
- **Which loops:** `tools/dec14-repaint-loops.txt` lists every keyframe that repaints (99, by file). Go through it:
  - **pause** the ones that loop forever (`infinite`);
  - **keep** one-shot effects that run once and stop (a flash, a ping, a win glow).
- **Exceptions** (they keep moving):
  - the Trading Post, where a player looks at an animated color or cover before buying;
  - the four chosen cards and the lifted card in Hiker Select (spec 66).
- **On the map** this means:
  - the reach lines stay dashed but still;
  - the Storm's drift slows to a crawl ([8] px a second) or stops;
  - the Next-step button glows without pulsing;
  - player colors and portrait gleams hold still on the trail screen and in its windows.

**The water and weather with Lighter effects on:**
- Weather effects' default becomes `LIGHT` (half of everything, as the setting's LIGHT does now).
- The canvases redraw at [15] frames a second instead of [30].
- A player can still pick FULL in Settings.
- While a window, the reveal or a pop-up covers the map, both canvases stop. The water already pauses for windows (`paused: windowOpen`); add the weather, the reveal and the pop-up.

## 4. The camera stays on the paper

- **Panning stops** where the paper sheet's edge reaches [80] stage px inside the screen's edge, on every side. Today it can go far past the top into the desk. `mapLayout.ts`'s `clampCamera` gets the sheet's rect as the bounds when the illustrated map is on.
- **Max zoom on a phone: 3×** (Wyatt). `ZOOM.max` stays 1.5 on a computer; in Phone mode it's [3]. The zoom buttons step by the same 1.25×, and pinch reaches it too.
- **The land canvas stays at 1 pixel per world pixel on phones** (`landScale`), so it's a little soft at 3×. That's fine for the painted look, and it keeps memory down.

## 5. The reveal and reopening a hike

**A reopened hike never replays an animation** (every device). When a hike opens from the menu (Continue) and it's waiting on a challenge or opportunity:
- it opens on the map, with the card already face up where the reveal leaves it;
- the challenge's pop-up waits behind a big button, `CONTINUE: {challenge name}`.

Nothing heavy starts until that tap. By then the map's land is drawn, so the heavy work happens one thing at a time.

**A crash guard** (every device):
- **The marker:** while one of these heavy moments is on screen, the game keeps `hitwo.busy = {kind, slot, t}` in this browser:
  - the reveal;
  - a minigame's pop-up or the minigame itself;
  - a pack opening;
  - the level-up reel;
  - the summit screen.

  It clears it when the moment ends, and on `pagehide`.
- **On the next load,** if the marker is still there and less than [10] minutes old, the page closed while that moment was on screen (a crash, most likely). The game then:
  - opens that slot as in the rule above (map first, CONTINUE);
  - plays the moment in its lightest form (the reveal skips to its end, and a pop-up's demo doesn't start until PLAY);
  - shows a small line: `The game closed unexpectedly last time, so it picked up here.` (DM Sans, under the CONTINUE button).
- **Two crashes in a row** on the same moment: offer SKIP for a challenge, which counts as a fail.

  *Claude's call, for Wyatt to say no to:* that could cost the player, so it isn't offered at first. Instead the pop-up's demo and the map's water and weather stay off until it's played.
- **Testing → Clear the busy marker** clears it by hand.

**The reveal's cards get lighter** (every device):
- The reveal card's `drop-shadow` filters (`.card`, `[data-settled]`, `[data-chosen]`, `[data-other]` in `CardReveal.module.css`) become `box-shadow` with the card's corner radius: the card is a rectangle, so it looks the same and costs far less.
- The "!" (`.bangGlyph`) keeps its outline, but drawn once: it doesn't move its filter.

## 6. Tests

- The panning spy (§2).
- **Lighter:** `html[data-lighter]` is set and cleared with the setting; each listed infinite loop has its pause rule. Check this by reading the CSS files as text against the checklist.
- **The Storm's `@keyframes`** animate `transform`, not `background-position`.
- **The camera clamp:** with the sheet's rect, the camera can't put the sheet's edge more than 80 px inside the screen. Phone mode's max zoom is 3.
- **Reopening:** a saved hike waiting on a challenge opens with no reveal and a CONTINUE button.
- **The crash guard:**
  - the marker is set and cleared around each moment;
  - a stale marker older than 10 minutes is ignored;
  - a fresh one opens the lightest form with the line;
  - the second time in a row, the demo stays off.

## 7. Checking

**In Chrome** at 852 × 393 with 4× CPU, before and after in the PR:
- the trail screen standing still, and panning;
- the JS heap while panning for 30 s;
- a Medium hike with the Storm on screen.

**On the iPhone** (Home Screen app):
1. **Wyatt's stuck hike:** open it. It should open on the map with CONTINUE: WHACKOON, then play.
2. **Pan to every edge:** the map stops at the paper, and nothing crashes. Pinch in to 3×.
3. **A Medium hike** after the Storm has started: scroll up to the Storm and back.
4. **A few turns with a challenge,** to make sure the reveal plays and the pop-up opens.
