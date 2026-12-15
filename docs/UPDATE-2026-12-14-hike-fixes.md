# Update notes: Dec 14, the hike's lag and crashes, and Hiker Select by tap

Wyatt, on his iPhone after specs 66 and 67:
- Hiker Select and packing work well now, but dragging a card lags.
- The hike lags a lot, scrolling far up crashes, and a hike reopened on the Whackoon reveal crashes every time, so he's stuck.

Claude measured all of it (each spec's §1). The bigger phone layouts he also asked for are the next package (spec 70, the hike screen first).

**`68-hike-lag-and-crashes.md`:**
- **Panning** stops re-rendering the whole game screen.
- **The Storm** drifts by transform.
- **With Lighter effects on:** looping decorations hold still, and the water and weather are lighter.
- **The camera** stays on the paper.
- **Zoom** goes to 3× on a phone.
- **A reopened hike** never replays the reveal.
- **A crash guard:** if the page closed during a heavy moment, the next time it opens in its lightest form.
- **The reveal's cards** use cheaper shadows.

**`69-hiker-select-tap-and-drag.md`:**
- **ADD TO PARTY and TAKE OUT** on the lifted card.
- **A drag** that moves the card by transform without re-rendering, and doesn't re-measure text or the spots.

The words for both are in `68-69-game-text.md`.

## Files

| In this package | Goes to |
| --- | --- |
| `68-hike-lag-and-crashes.md`, `69-hiker-select-tap-and-drag.md`, `68-69-game-text.md` | `docs/design/` |
| `UPDATE-2026-12-14-hike-fixes.md` | `docs/` |
| `tools/dec14-repaint-loops.txt` | `docs/design/tools/` |

No new packages and no new tools.

**CLAUDE.md:** add two rows to the design-doc table:

| `docs/design/68-hike-lag-and-crashes.md` | Dec 14: the hike on a phone. Measured at 852 × 393 with 4× CPU: 7–11 fps still and 2.8 fps panning. Panning re-rendered GameScreen (the camera was its state), so wheelActions, groupActionStates and the engine ran each frame. The fix: the camera moves by transform from a ref during gestures and React gets it at the end; actions are memoized per state and selection; big children use React.memo. The Storm drifts by transform. Lighter: html[data-lighter] pauses infinite repainting loops (checklist tools/dec14-repaint-loops.txt; the Trading Post's previews are excepted), weather LIGHT by default, water and weather at 15 fps and stopped under windows. The camera is clamped to the paper sheet (80 px). Phone max zoom 3. A reopened hike never replays the reveal (CONTINUE: name). A crash guard (hitwo.busy marker, lightest form, a line, the demo off after two). The reveal's drop-shadows become box-shadows. |
| `docs/design/69-hiker-select-tap-and-drag.md` | Dec 14: Hiker Select by tap. ADD TO PARTY / TAKE OUT / PARTY'S FULL under the lifted card (the open path tab for two-path hikers); on a phone the empty spot says TAP A HIKER, OR DRAG ONE HERE. A lighter drag (15 fps measured): the ghost moved by transform from a ref without re-rendering, list-size art, no speed brightness, bands or sparkles in Lighter; fitText only on text or size change; the screen re-renders only when the hovered spot changes; spot rects read once per drag; the near watcher waits during a drag. |

## Branches, in order (one PR each)

1. `hike-light`: spec 68. Do it first: Wyatt's hike is stuck until it's in.
2. `select-tap`: spec 69.
3. Then spec 65's `together-relay`, if it isn't done yet.

## Checking on the iPhone

1. **The stuck hike:** it opens on the map with CONTINUE: WHACKOON, then plays.
2. **Pan to every edge,** and pinch in to 3×.
3. **A Medium hike after the Storm starts:** scroll up to it.
4. **Hiker Select:** tap a card, then ADD TO PARTY. Drag a card in: it follows smoothly.

## Screenshots for Wyatt

At 852 × 393 with touch:
- the trail screen at 1× and at 3×;
- the map at its top edge, stopped at the paper;
- a reopened hike with its CONTINUE button and the line;
- the lifted card with ADD TO PARTY, TAKE OUT and PARTY’S FULL;
- an empty spot's new words.

In each PR, the frames-a-second numbers before and after (spec 68 §7, spec 69 §5).
