# Update notes: Dec 21, the phone crashes, found in WebKit

One spec, **75** (`75-phone-memory-for-real.md`).

## What Wyatt reported and what was found

After spec 74, the iPhone still crashed:
- continuing a saved hike at a Ranger Station (every time);
- flicking up on Lava Lands' map, even zoomed out;
- in Crossing on that run;
- reopening that run.

Spec 74 had measured in Chrome, which under-counts what Safari spends. This time Claude ran the real build in **WebKitGTK** (Safari's engine) at iPhone size and followed its memory:

1. **Music is decoded to raw sound and never let go.** That's 363 MB two biomes in, and it grows with every biome, station, minigame and weather song. Lava Lands' day and night are 70 MB each.
2. **CSS `filter` at the station costs about 450 MB.** The radio's and record player's `drop-shadow` alone is about 300 MB.
3. **The trail map keeps running under the station and the minigames.** The land redraws at 30 fps in the heat shimmer.
4. **The station's endless animations** (flames, glow, record, notes, waves, drift) keep it at about 10 fps on a slowed CPU. Lighter doesn't stop them.
5. **The talk bubble's typing and letter sounds cost almost nothing** (Wyatt asked). No change.

**Wyatt's crashed run should open after this update, so it shouldn't be deleted.**

**The fix, prototyped and measured in WebKit:**
- keep only the playing song;
- decode at half the sample rate on phones;
- no filters in the station.

| | Before | After |
| --- | --- | --- |
| Five biomes, at the end | 1,417 MB (peak 1,692) | 973 MB (peak 1,184) |
| Continue into a station, settled | 1,257–1,356 MB (peak up to 1,446) | 916–926 MB (peak under 1,000) |

The map pausing under the station (§5) and the stopped animations (§4) come on top of that.

## Files

| In this package | Goes to |
| --- | --- |
| `75-phone-memory-for-real.md` | `docs/design/` |
| `UPDATE-2026-12-21-phone-memory.md` | `docs/` |
| `tools/webkit-memory/` (`run.py`, `go.sh`, `summ.py`, `biomes.json`, `station-make.json`, `station-continue.json`, `README.md`) | `tools/webkit-memory/` |

**What the tool needs:**
- Running it needs `apt` packages (`libwebkit2gtk-4.1-0`, `gir1.2-webkit2-4.1`, `gir1.2-gtk-3.0`, `python3-gi`, `python3-gi-cairo`, `xvfb`) and the system `python3.12`. Use it where they can be installed; nothing in the build or tests needs it.
- The scenarios use `window.__hitwo`, which spec 75 §7.1 adds (debug only).
- Add `tools/webkit-memory/data/` and `cache/` to `.gitignore`.

**CLAUDE.md:** add a row to the design-doc table:

| `docs/design/75-phone-memory-for-real.md` | Dec 21: the phone crashes, measured in WebKitGTK at 852 × 393 × 3 (Chrome under-counts). Music kept to the playing piece (+ the one fading, + one preload for [30] s); phone AudioContext at [24000] Hz; decoded sounds within [24] MB phone / [96] MB computer, least recently played out, short COMMON sounds pinned, stopped loops released. The station under Lighter: no CSS filter (drawn shadows, outline glow) and no endless animations. mapCovered also for the station, minigames, the night recap and the level reel: water, weather and the land's loop pause, the viewport hidden. After a sudden ending the hike reopens with music held until the phase ends. window.__hitwo with ?debug; tools/webkit-memory and its budget before phone PRs. The talk bubble measured and left alone. |

## Branch

**`phone-memory-2`:** spec 75 in one PR, in this order:
1. §1–3 (audio);
2. §4 (station);
3. §5 (map);
4. §6 (sudden ending);
5. §7 (handle, tool, checklist).

**Numbers in the PR:**
- If the WebKit tool can be installed, run it before and after, and put the numbers in the PR.
- If not, say so, and use the Sound tab's new `kept` / `sounds` lines after five biome changes: music should hold one piece, sounds at most [24] MB.

## Checking on the iPhone

1. **Open the crashed Lava Lands run.** It should open.
2. **Play a few phases on Lava Lands:**
   - flick up hard, zoomed in and out;
   - play a minigame.
3. **Continue a hike saved at a station.**
   - It should open.
   - The fire and record still are on the phone.
   - It shouldn't lag while the shopkeeper talks.
4. **Change biomes a few times with the debug panel,** then check Settings → Testing's Memory line.
5. **Listen to the music on the phone at 24 kHz.** If it sounds dull, say so, and it goes to 32 kHz.

## The words

- One new line: the toast after a sudden ending, `Music is paused after the game closed suddenly. It comes back next phase.`
- The Sound tab's debug lines (`kept {n} files · {MB} MB`, `sounds {MB} / {budget} MB · {n} kept`) are debug-only.
