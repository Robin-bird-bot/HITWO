# The menu, trail passes and hike slots: pictures and prototype (46)

Reference only: sizes, colors, fonts and timing. The spec is `docs/design/46-menu-and-trail-passes.md`.

- `whos-hiking-flow.mp4`: the whole opening with sound. The passes deal in, the stamp lands, the pass flies off, and the slow white flash opens onto the menu as the song starts.
- `stills/`:
  - `whos-hiking.png`, `whos-hiking-stamped.png`, and `whos-hiking-punch.png` (the alternate, not to build);
  - `menu.png` and `menu-marshland.png`;
  - `modes.png`;
  - `slots-continue.png` and `slots-new.png`.

## The prototype (`prototype/`)
Serve the folder and open it at 1600 × 1000 (for example `python3 -m http.server` in it).

| Page | Shows |
| --- | --- |
| `whohiking.html` | Who's Hiking, still. `?flow=1&play=1` plays the opening in real time with the song; `?flow=1&t=4.3` is one frame; `?punch=1` is the hole-punch alternate |
| `mapmenu2.html` | The menu. With no parameters it waits for a click, then plays with the song (music time 0 = the song starts). `?t=14` is a still. `?mode=old` is the retired folded-map opening: ignore it |
| `modes.html` | How Do You Hike? |
| `slots.html` | Pick a Trail Slot for Continue; `?mode=new` for a new hike |

| File | Has |
| --- | --- |
| `passes.css` | The parchment, the buttons and the trail pass |
| `ui.js` | The cap drawings (`cap()`) |
| `ui2.js` | The menu icons (`ICON`) and the button colors (`BTN`) |
| `bg.frag` | The hiker-select shader, as in `src/shaders/` |
| `img/` | The map stills at half size, plus the hiker portraits |

`img/full-<biome>.json` is the prototype's own format (tile centers in CSS pixels at capture). The game's files in `public/assets/menu/maps/` use image pixels.
