# 69. Hiker Select: add with a tap, and a lighter drag (Dec 14)

Wyatt:

> "The hiker select and packing screen now work pretty well. The hiker select does lag when dragging a card. Let's both add a way to select without dragging, and make dragging less laggy."

His answer: a tap lifts the card as it does now, and the lifted card gets a big ADD TO PARTY button.

- **Branch:** `select-tap`, one PR, after `hike-light`.
- **Numbers** in [brackets] go in `BALANCE.ui.cardLift` or `BALANCE.ui.selectLight` with `TODO(wyatt)`.
- **The words** are in `68-69-game-text.md`.

## 1. What Claude measured

In Chrome at 852 × 393 with touch (Phone mode), the CPU slowed 4×, on `main` at `3eef7f90`. **Dragging a list card runs at 15 frames a second.**

**What it costs:**
- **The ghost** (the card under the finger, `Ghost` in `HikerSelect.tsx`) is a full `HikerCard`, and it re-renders on every pointer move (`useDragPointer`). Its brightness filter follows the speed and its shine bands slide with it, so the whole card, blends included, repaints every frame.
- **`fitText`** measures the card's text again on those renders: about 0.2 s of the drag, reading layout every time.
- **`SelectScreen` and the list cards re-render during the drag,** and the near-card watcher (`checkNearCards`) runs.
- **Finding the spot under the finger** (`spotAt`, `spotUnder` in `DragLayer.tsx`) calls `getBoundingClientRect` on every move.

## 2. ADD TO PARTY on the lifted card (every device)

The lifted card (`LiftedCard`) gets one big button under it, in the menu's button style:

| When | Button | What it does |
| --- | --- | --- |
| The hiker isn't in the party and there's an open spot | `ADD TO PARTY` | Puts the hiker in the first open spot, as a double tap does, with the same sound and the sweep. The lifted card then goes back down onto its new spot, not to the list |
| The hiker is in a spot | `TAKE OUT` | Takes them out, as the spot's ✕ does |
| The party is full | `PARTY’S FULL`, dimmed, with the small line `Take someone out first.` | Nothing |
| Locked or WIP | Today's lock and WIP look | No add button |

- **Paths:**
  - A hiker with two paths: the button adds them with the path the lifted card shows. With ONE CARD PER PATH off, that's the path tab that's open; with it on, the card's own path.
  - With no path picked yet, the spot's `PICK A STARTING TRAIT` hint shows as it does now.
- **Size:** at least [56] stage px tall and [260] wide, so it's an easy thumb target on a phone even at today's scale.
- **The double tap** still adds, and dragging still works.
- **The empty spot's words:** on a phone, `DRAG A HIKER HERE` becomes `TAP A HIKER, OR DRAG ONE HERE`.

## 3. A lighter drag (every device; more with Lighter effects on)

**The ghost:**
- **Moved by `transform`** from a ref on each pointer move, at most once per frame. It doesn't re-render: `Ghost` reads the pointer through a subscription that writes the style directly, not through React state.
- **The lean and the settle** go on the same transform.
- **Drawn at list size** (`art="list"`), built once when the drag starts.
- **With Lighter effects on:** no brightness that follows the speed, no sliding shine bands, and no sparkles. It's a plain lifted card with a soft `box-shadow`. On a computer it keeps them all.

**`fitText`:** a job runs when its element's text or its box's size changes (a `ResizeObserver` and a text key), not on every render. Moving a ghost never re-measures.

**The rest of the screen during a drag:**
- `SelectScreen` and the list cards re-render only when the hovered spot changes, not on every move. Keep the pointer out of their render.
- The near-card watcher (66 §3) waits while a drag is on.
- The spots' rectangles are read once when the drag starts (and again on scroll or resize). `spotAt` and `spotUnder` use those, with no `getBoundingClientRect` per move.

**Target** at 852 × 393 with 4× CPU: a drag at least [40] frames a second (it's 15).

## 4. Tests

- **ADD TO PARTY:**
  - it adds to the first open spot, with the path the lifted card shows;
  - TAKE OUT takes the hiker out;
  - with the party full, the button is dimmed;
  - locked and WIP cards have no button;
  - the empty spot's words in Phone mode.
- **The ghost:** moving the pointer 20 times re-renders `Ghost` no more than once (a render counter). With Lighter on, it has no filter and no sparkle.
- **`fitText`:** re-renders with the same text and size don't measure again.
- **The spots' rectangles:** read once per drag (spy on `getBoundingClientRect` for the spots).

## 5. Checking

**In Chrome:** the drag's frames a second, before and after, in the PR.

**On the iPhone:**
1. Tap a card, then ADD TO PARTY, four times.
2. Tap a chosen card, then TAKE OUT.
3. Drag one in: it should follow the finger smoothly.
