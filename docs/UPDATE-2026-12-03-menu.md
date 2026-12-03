# Update, December 3: the menu, trail passes and hike slots

Start after **Phase 12g and the biome songs** (`45-biome-songs.md`) are merged: the menu plays `45`'s `title` song. The spec is `46-menu-and-trail-passes.md`.

The changes:
- **Trail passes:** each player has a pass with their own record, caps, unlocks (all, for now) and **3 hike slots**. The old single autosave moves into the first pass's Slot 1.
- **A save code or save file** (`.hikepass`) moves a pass and all its hikes to another computer.
- **Who's Hiking?** is the first screen:
  - the passes on the hiker-select paint, made darker;
  - picking one stamps it **CHECKED IN ✓ HIKE!**, and it flies off;
  - a slow white flash, like stepping out into daylight, opens onto the menu as the song starts.
- **The menu is the trail map:**
  - a real map scrolls slowly up the trail;
  - three hikers hop tile to tile to keep up, sideways and around too, never behind the buttons;
  - every 20–30 s it fades to another biome with other hikers;
  - the map always covers the screen, so no table shows.
- **Six colored buttons with icons:** Continue, Singleplayer, Multiplayer, Shop, Gallery and Settings.
  - They slide in within half a second, right after the title lands on the beat.
  - A click skips the intro.
- **Two parchment windows:**
  - **How Do You Hike?** lists the modes (Standard plays; the rest say SOON), with no difficulties.
  - **Pick a Trail Slot** has full-art slots. It opens for Continue, and after Standard to choose where the new hike goes.
- **The pixel-art title is retired.**

## Files

| In this folder | Goes to | What |
| --- | --- | --- |
| `46-menu-and-trail-passes.md` | `docs/design/` | The spec |
| `UPDATE-2026-12-03-menu.md` | `docs/` | This file |
| `art/menu/maps/*.webp`, `*.json` | `public/assets/menu/maps/` | The 7 map stills for the menu and the slots, with their tile centers (about 4 MB) |
| `mockups/menu/` | `docs/mockups/menu/` | `whos-hiking-flow.mp4` (the whole opening, with sound), `stills/` and `prototype/` (see its README) |

- Add this row to CLAUDE.md's table, and the font notes in `46`, section 6.5:

  `| docs/design/46-menu-and-trail-passes.md | The menu, trail passes and hike slots (Dec 3): Who's Hiking? with trail passes (stamp, fly-off, white flash), each pass's record and 3 hike slots, the save code, the trail-map menu (scrolling stills, hopping hikers, biome fades), the colored buttons, How Do You Hike? and Pick a Trail Slot. Prototype in docs/mockups/menu/. **Replaces the pixel-art title (39, section 24) and the single autosave.** |`
- Add the dependency `fflate`, for the save code.

## Branches

1. **`menu-passes`:** section 3 (the passes, slots, migration and save code, with their tests) and section 2 (Who's Hiking?, the New Pass form, Enter a Save Code and Manage Passes).
   - Until branch 2, the white flash opens onto today's title.
   - On that title, Continue opens the pass's last-played slot, and New Hike uses its first empty slot (or asks to replace Slot 1).
2. **`menu-map`:** sections 4–8.
   - The trail-map menu, the buttons and the two windows.
   - The rest of the wiring.
   - Retiring the pixel title.
   - The sounds and ambience, and the Settings section.
   - Its tests.

## Decisions
- **Wyatt:**
  - player profiles that unlock separately, movable between computers;
  - 3 hike slots each;
  - Who's Hiking first, before anything else;
  - trail passes (not TrailMates), stamped and then flying off;
  - a slow white flash into the menu, over the hiker-select paint made darker;
  - the trail map as the menu: a constant gentle climb, hikers hopping around to keep up, fades to other biomes, no table showing;
  - the button colors and icons, with "Singleplayer" for New Hike, and the buttons coming in much faster;
  - the parchment style, with full-art trail slots;
  - Pick a Trail Slot only for Continue and for a new hike;
  - no difficulties in the modes list; Standard's own window comes later.
- **Claude's calls:**
  - "pass" as the word for a player's profile, so "hiker" stays the characters' word (SWITCH PASS, New Pass);
  - the save code holds everything, hikes included, so it's for copying and pasting, and the save file is the same text;
  - an old hike is replaced only when the new one starts, never when its slot is picked;
  - stills of the real map for the menu, not live map generation (fast, and exactly what Wyatt saw);
  - hikers keep out from under the buttons;
  - the How Do You Hike? window's look (new: the agreed content in the agreed style);
  - the placeholder patches;
  - settings stay per computer;
  - the sounds reused from the manifest.

## Screenshots for Wyatt
- Who's Hiking with two passes, the New Pass form open, and the moment the stamp lands.
- The white flash at its peak, and halfway down.
- The menu settled; the menu mid-fade between two biomes; a button hovered.
- How Do You Hike?
- Pick a Trail Slot in both modes, and the Replace question.
- Enter a Save Code with a pasted code's preview, and Manage Passes.
- A first launch with an old hike in progress, showing the Slot 1 note.

## When it's done
Send a short list of the `TODO(wyatt)`s (`46`, section 11) and anything left undone.
