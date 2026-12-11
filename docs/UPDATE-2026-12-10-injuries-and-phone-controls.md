# Update notes: Dec 10, injuries and phone controls

Two specs this time:
- **`59-injuries-slots-and-black-diamond.md`:** Wyatt's list of changes.
  - The injury flash and its sounds; Black Diamond's party injuries.
  - A 3-2-1 count-in; the Gallery's night sounds; Fallen Branch as a team.
  - The packing slots: the first-spin lag, click to claim, enough reels.
  - The shop's prices; repeats you can cash in; the Nightmare card by area; three Black Diamond flags; brighter and weather player colors.
  - The Fire Flower's pixel look; item cards with changed numbers in color; tan empty bag slots; Black Diamond's Appetite once a day; P at 3/5 of the rows; XP for removed challenges.
- **`60-phone-controls.md`:** the first phone update.
  - The Computer/Phone pick and Phone mode; iPhone and Safari.
  - Minigames full-screen with side strips; a sticks-and-buttons kit; the pop-up's phone layout.
  - Every game's touch controls; touch ways for the trail and menus.
  - Phone layouts for the rest come next update.

The words are in `59-60-game-text.md`. Start from an up-to-date `main` (Dec 9's six branches are merged).

## Files

| In this package | Goes to |
| --- | --- |
| `59-injuries-slots-and-black-diamond.md`, `60-phone-controls.md` | `docs/design/` |
| `59-60-game-text.md` | `docs/design/` |
| `UPDATE-2026-12-10-injuries-and-phone-controls.md` | `docs/` |
| `art/audio/sfx/hurt-*.mp3`, `.ogg` (34 sounds: 1 crack, 29 grunts, 4 groans) | `public/assets/audio/sfx/` |
| `art/audio/sfx/source/` (Wyatt's two originals) | `assets/audio/injuries/` (not served) |
| `art/items/pixel/fire-flower.png` | `public/assets/items/pixel/` |
| `art/icons/apple-touch-icon.png`, `icon-192.png`, `icon-512.png` | `public/` |
| `mockups/*.png` (24) | `docs/mockups/dec10/` |
| `tools/*` | `docs/mockups/dec10/tools/` |

The tools:
- `player-colors-preview/` (`index.html` and its `a/` fonts and portraits): the colors and flags preview page, with the twelve new colors and the three Black Diamond flags moving. Open `index.html` in a browser.
- `dec10-colors-and-flags.ts.txt`: the new colors, their CSS and flag pixels, the two new flags, `nightmareFlag`, and the unlock rules, ready to paste (59 §13, §14).
- `zzPhone.tsx`: the phone prototype (pick, turn screen, strips, sticks, buttons, phone pop-up). Throwaway, for looks and sizes.
- `injury-overlays.js`: the injury, pass-out and party-injury mock-ups.
- `fallen_branch_mock.py` and `biker_bubbles_mock.py`: two mock-ups.
- `phone_frame.py`: frames the phone mock-ups.
- `greenify.py`: a Python copy of `greenify.ts`, used for the mock-ups only. The real sheet is made in the browser (59 §7).
- `clean_fire_flower.py` and `cut_injury_sounds.py`: how the art and sounds were made.

**CLAUDE.md:** add two rows to the design-doc table:

| `docs/design/59-injuries-slots-and-black-diamond.md` | Dec 10: the injury flash (a small strip: the cause's icon and a line) with Wyatt's sounds (hurt.crack, hurt.grunt, hurt.groan); Black Diamond's 3 party injuries (fill, knock out, one back each area); the 3-2-1 count-in (countIn); the demo-mute fix and a gallery sound gate; Fallen Branch as a team (a log each, one clock, a gliding needle, binding only off the bar); the first spin's lag (a pre-made greens sheet); click to claim and hiker-first in packing; at least as many reels as items owed; prices without NEED; repeats that pay a little or cash in (the Mini Pack cashes in both); the Nightmare card by area (20, 10, free); Black Diamond, Double Black Diamond and Nightmare Conqueror flags; eight brighter solids and four weather colors; the Fire Flower's pixel look; item numbers in color (effectiveNumbers); tan empty slots; Black Diamond's Appetite a day; P at 3/5; XP for removed or skipped challenges. Mock-ups in docs/mockups/dec10/. |
| `docs/design/60-phone-controls.md` | Dec 10: phone, part 1. How are you playing? (Computer/Phone, every launch) and Phone mode (useDevice, in place of every pointer: coarse guess); turn sideways; iPhone Home Screen (manifest, icons, the tip, safe areas, no zoom); minigames on a phone layer, full height with side strips; the kit (sticks fixed or float, buttons, toggles, gestures, virtual keys, PhoneScheme); the pop-up's phone layout with per-device Controls and a remembered switch; every game's touch controls (flashlights FINGER/STICK, Dodge STICK/DRAG, Incoming Bike's swipes and combos, Rock Skipping's swipes); touch ways for the trail and menus (long-press info, pinch, cancel buttons, the stack handle, Click→Tap). Part D: the phone layouts planned for next. |

## Branches, in order (one PR each)

**Spec 59:**
1. `injuries`: §1–3, the flash, the sounds, party injuries.
2. `minigame-fixes`: §4–6, count-in, gallery sounds, Fallen Branch.
3. `packing-slots`: §7–9, the lag, click to claim, the reel minimum.
4. `shop-and-unlocks`: §10–14, prices, repeats, the Nightmare card, the flags, the colors.
5. `balance-and-items`: §15–20, Fire Flower art, item numbers, empty slots, Black Diamond's Appetite, P, XP.

**Spec 60:**

6. `phone-mode`: §1–4 and §12, the pick, Phone mode, turn sideways, iPhone, the words.
7. `phone-controls-kit`: §5–7, the phone layer, the kit, the pop-up.
8. `phone-games`: §8, every game. If it's big, split it by its tables: move; reaction and rhythm; search, puzzle, memory and luck; opportunities.
9. `phone-trail`: §9–11, touch ways, pinch, the stack handle.

Every number goes in `balance.ts` with `TODO(wyatt)`. The save changes are in 59 §21. Spec 60 changes no saves (its settings are browser settings).

## Checking on a real iPhone

GitHub Pages deploys `main`, so after the phone branches merge, Wyatt can open https://robin-bird-bot.github.io/HITWO/ on the iPhone, pick Phone, and add it to the Home Screen. While building, test with Chrome's device mode (iPhone 14 Pro, touch on) and with Phone mode on a computer.

## Screenshots for Wyatt

Put each next to its mock-up in the PR.

**Spec 59:**
- The injury strip on the trail, two at once, and a hiker passing out (`injury-flash.png`, `injury-flash-several.png`, `pass-out-flash.png`).
- Black Diamond's party injuries with one slot filling (`party-injuries.png`).
- A count-in's "3" over Dodge (`countdown.png`).
- Fallen Branch with three hikers, mid-second log (`fallen-branch-team.png`).
- The packing screen with a hiker picked first and the plate's words.
- A pack with a repeat picked to cash in.
- Card Art's Nightmare card at each step; the three flags in the shop (`flags-black-diamond.png`).
- The colors grid with the twelve new ones; a weather color on a party frame (`player-colors.png`, `weather-color-on-frame.png`).
- The Fire Flower on a packing reel (`fire-flower-pixel.png`).
- Khachapuri after Meatball Soup (`item-numbers.png`).
- The bag's empty slots (`empty-bag-slots.png`).

**Spec 60, at 852 × 393 with touch:**
- The pick, on the computer and the phone (`pick-computer.png`, `phone-pick.png`).
- The turn screen (`phone-turn.png`).
- The phone pop-up's Controls tab with the switch (`phone-pop.png`).
- Abandoned Ranger Station, Floor Is Lava, Firefly Catch, Rafting, Minefield, and Spooky Ghost! on FINGER (`phone-station.png`, `phone-lava.png`, `phone-firefly.png`, `phone-raft.png`, `phone-mines.png`, `phone-ghost.png`).
- Incoming Bike! at Tier III (`biker-phone-bubbles.png`).
- The bag with a stack handle (`phone-stack-handle.png`).
