# WebKit memory check (spec 75, section 7)

Chrome under-counts what an iPhone spends: on Dec 20, Chrome's numbers said the station and the trail were fine, and they kept crashing on the iPhone. This runs the real game in **WebKitGTK**, the same engine as Safari, in a window the size of an iPhone held sideways (852 × 393 at 3×). It prints the web process's memory as the game goes.

The numbers are higher than on an iPhone: WebKitGTK draws in software, and it starts at about 400 MB on the menu. Compare runs with each other, not with the phone.

## Setup (once, Ubuntu 24.04)

```
sudo apt-get install -y libwebkit2gtk-4.1-0 gir1.2-webkit2-4.1 gir1.2-gtk-3.0 python3-gi python3-gi-cairo xvfb
```

It runs with the system Python (`/usr/bin/python3.12`), the one the `gi` bindings are built for.

## Running

```
npm run build && npx vite preview          # serves the build at http://localhost:4173/HITWO/
./go.sh biomes.json                        # a test hike: Meadow, then Lava Lands, zoom out, 24 flicks up, then 3 more biomes
./go.sh station-make.json                  # a test hike checked in at a station, saved
KEEP=1 TRACE=1 ./go.sh station-continue.json | python3 summ.py   # a fresh launch, Continue into that station
```

- The scenarios need the game's debug handle, `window.__hitwo` (only with `?debug`; spec 75, section 7.1), and the debug button "New hike with 4 test hikers".
- Each `MARK` line shows the memory then, and the peak since the last mark.
- `[audio N MB]` counts the decoded audio made so far. It's a running total, so freed sounds still count.
- A `*** WEB PROCESS TERMINATED` line means WebKit killed the page.
- Pass a second argument (a limit in MB) to have WebKit kill the page past that limit, like iOS does.

## The budget (spec 75, section 7.2)

| Scenario | Dec 21, before | With the spec 75 prototype | Budget |
| --- | --- | --- | --- |
| `biomes.json`, at the end (5 biomes played) | 1,417 MB (peak 1,692) | 973 MB (peak 1,184) | under [1,050] MB, peak under [1,250] |
| `station-continue.json`, settled | 1,257–1,356 MB (peak up to 1,446) | 916–926 MB (peak 949–970) | under [900] MB, peak under [1,000] |

## Frame cost (spec 86)

How much each frame costs the web process, with a minigame's bot playing it in Phone mode. `run.py` logs a `CPU` line between a page's `cpu-start:NAME` and `cpu-end:NAME|frames` marks; `lag.py` writes the scenario.

```
npm run build && npx vite preview
python3 lag.py dodge 5 --q '&animal=monster&hikers=6' --seeds 3,4,5,6 --sec 8 > /tmp/s.json
T=400 ./go.sh /tmp/s.json | grep CPU
```

- **Read `cpu_ms_per_frame`.** A frame needs under about 16 ms for 60 fps. WebKitGTK here draws in software with no graphics chip, so its numbers are higher than a phone's: compare runs with each other. (Its frame rate isn't capped at 60 on game pages, so frames per second don't mean much here.)
- **`--ab 'a CSS rule'`** runs each seed again with that rule added: the quickest way to find what costs the most (hide a part, see what's left).
- **The bot plays differently each run,** so a game's cost changes with what's on screen. Use a few seeds, and compare the same seeds.
- **What it can't tell you:** WebGL (the swirls) and very big layers cost far more here than on a phone's graphics chip. A canvas that redraws also makes WebKitGTK repaint what's under it, which an iPhone may not do.

| Dec 23 (spec 86) | Before | After |
| --- | --- | --- |
| Woods Monster, Tier V, 6 hikers, seeds 3–6, 8 s | 114 / 27 / 16 / 43 ms | 3.6 / 5.8 / 3.3 / 4.5 ms |
| Rafting, Tier V, seed 4 | 143 ms | 11 ms |
| Bountiful Ranger Station (`abandonedStation`), Tier III | 43–50 ms | 15–17 ms |
| Abandoned Ranger Station (`creepyStation`), Tier III | 23–29 ms | 11–13 ms |
