# 82: The Woods Monster, Citro Tub's reel, and fixes (Dec 22)

Wyatt (Dec 22, after midnight), added to package 42 before it went out:

| # | What | Section |
| --- | --- | --- |
| 1 | The Woods Monster: rune circles overlap the next attack; purple pulls; a new orange circle; a sign on each circle; fire one side at a time; Tier III harder; two more cultists from Tier IV | 1 |
| 2 | Citro Tub's reel, like Stardew Valley's: you move the zone and keep the catch in it | 2 |
| 3 | Fly Block's swat reaches farther and cools down faster | 3 |
| 4 | Tier V's overlapping attacks, a little gentler (every Dodge animal) | 4 |
| 5 | CONTINUE always lets you pick the hike | 5 |
| 6 | The Fishing Rod, Woodcutting Axe, Shears and Pickaxe guarantee a card | 6 |
| 7 | Passing out comes sooner: the 3rd injury on Easy, the 2nd on Medium and Hard | 7 |

**Wyatt's answers (Dec 22):**
- The tools at Quality 4–5 give a **Choice ×2**.
- **CONTINUE always opens the picker,** with the Daily in it.
- **Tier III** steps up by the list in section 1.6.

No save or pass changes.

**Branches:** three, after spec 80's two and before spec 81's three (so the booklet's contact sheet shows the new numbers):
1. **`dec22-woods-monster`:** sections 1, 3 and 4.
2. **`dec22-citro-tub`:** section 2.
3. **`dec22-continue-tools-injuries`:** sections 5, 6 and 7.

Rules marked **(Claude's call)** go in the PR's list. Numbers marked `TODO(wyatt)` go in `BALANCE` with that comment.

**Mock-ups** (they go to `docs/mockups/dec22/`):
- `rune-circle-signs.png`: the five colors with their signs.
- `citro-tub-reel.png`: the new reel, drawn over today's game.

---

## 1. The Woods Monster

All in `src/minigames/dodge/attacks/monster.ts` and `BALANCE.minigames.dodge` (`ritual`, `fire`, `hands`, `wisps`, `runes`, `monster`), with the drawing in `src/ui/minigames/dodge/`.

### 1.1 Rune circles let the next attack start

Wyatt: "they're meant to overlap a bit, like oil from Freeagle or sap from the Bear. As soon as the circle is complete, it can move on, with the remnants of that circle type still there."

- **When it ends:** `RITUAL.start` returns `endsAt: closeAt`, not `'parts'`. The next attack comes after the usual gap, while the closed circles keep doing their thing until their own `endAt`.
- **One ritual at a time** **(Claude's call):** while any rune circle is still on the board, the pool doesn't pick another Rune circle. Otherwise circles would pile up.
- **Colors:** a new circle's color also follows the clash rules against circles still on the board. There's no red while a blue is on, and no blue while a red is on.
- **The bot** (`bot.ts`) already reads the circles' shapes. Check it still survives Tier III with circles lingering under other attacks.

### 1.2 Purple pulls you in

Purple still slows you inside it and grows. Now it also **pulls toward its middle**, through the rule's `push` (as Wing Gust pushes):
- **Inside its radius:** a strong pull, `BALANCE…ritual.purple.pull` (`TODO(wyatt): [30]` units/s).
  - The sprite moves 80, halved to 40 inside a purple circle. So you can still walk out, but it takes holding a direction.
- **From anywhere in the box, from Tier II:** a weak pull, `purple.pullFar` (`TODO(wyatt): [12]` units/s), while the circle is on.
- Two purples' pulls add up.
- The pull stops when the circle's time ends. It doesn't apply while the circle is still drawing.

### 1.3 A new circle: orange

Wyatt: "an inverse yellow circle, where stars come from outside into the center of the circle."
- **`RuneColor` gains `'orange'`.** Its `RUNE_LOOK` color is `#f0913a`.
- **When it closes,** rings of stars start **outside** it, on a ring `orange.from` times its radius (`TODO(wyatt): [3]`), clipped to the box. They fly **in** to its middle and vanish there.
  - A ring comes every `everySec`, turning a little each time, as yellow's rings do.
  - The stars reuse `RuneStarPart`, with a flag for flying in, and are done when they reach the middle.
- **No speed-up.** Yellow's boost is yellow's alone.
- **Numbers** (`ritual.orange`, each `TODO(wyatt)`): `sec` [4], `everySec` [0.7], `stars` [6], `turnDeg` [20], `speed` [55], `from` [3].
- **Its weight** in `ritual.colors`, from Tier III:
  - III, IV and V: purple 30, red 20, blue 20, yellow 15, orange 15 (`TODO(wyatt)`).
  - Tiers I and II: unchanged, no orange.
- **The docs:** add it to `12-minigames-dodge.md` and to the attack's comment at the top of `monster.ts`.

### 1.4 A sign on each circle

Wyatt: "little indicators for each circle, to make them slightly more clear: a swirling vortex for purple, a star for yellow, an X for red, and a movement icon for blue. On Tier V remove these indicators." Then: "make them match the Dodge art style: pixel art, no circle background, more a part of the actual circle." Mock-up: `rune-circle-signs.png`.

- **Pixel art, one game pixel per scene unit,** like the other Dodge sprites (`rune.png` is 9 × 9). Each sign is 11 to 14 pixels across.
- **No disc behind it.** It's drawn **into the circle**:
  - in the circle's own color (`RUNE_LOOK`), at [0.8] opacity;
  - centred on the circle;
  - above its fill and ticks, below the sprite and the stars.
- **Draw it as SVG rects** (`shape-rendering="crispEdges"`), from the grids below, so it stays crisp at any zoom. No image files.
- **When:** it appears when the circle closes and shows its color, and fades with it.
- **Purple's turns:** a quarter turn every [0.5] s (the grid rotated by 90°, so it stays pixel-perfect).
- **No signs at Tier V,** where you're meant to know them by color.

| Color | The sign |
| --- | --- |
| Purple | a spiral (the vortex) |
| Red | an X |
| Yellow | a four-point star (stars fly out) |
| Orange | a small star with four arrowheads pointing in (stars fly in) **(Claude's call: Wyatt didn't name orange's)** |
| Blue | two footprints (moving: get inside) |

`src/ui/minigames/dodge/parts/runeSigns.ts`, `#` is a pixel:

```ts
export const RUNE_SIGNS: Readonly<Record<RuneColor, readonly string[]>> = {
  purple: [
    '....####.....',
    '..###..###...',
    '.##......##..',
    '##..####..##.',
    '#..##..##..#.',
    '#..#....#..#.',
    '#..#..#.##..#',
    '#..####.##.##',
    '##......#..#.',
    '.##....##..#.',
    '..######..##.',
    '.........##..',
    '........##...',
    '.....####....',
  ],
  red: [
    '##.......##',
    '###.....###',
    '.###...###.',
    '..###.###..',
    '...#####...',
    '....###....',
    '...#####...',
    '..###.###..',
    '.###...###.',
    '###.....###',
    '##.......##',
  ],
  yellow: [
    '......#......',
    '......#......',
    '......#......',
    '.....###.....',
    '.....###.....',
    '....#####....',
    '#############',
    '....#####....',
    '.....###.....',
    '.....###.....',
    '......#......',
    '......#......',
    '......#......',
  ],
  orange: [
    '....#####....',
    '.....###.....',
    '......#......',
    '.............',
    '#.....#.....#',
    '##...###...##',
    '###.#####.###',
    '##...###...##',
    '#.....#.....#',
    '.............',
    '......#......',
    '.....###.....',
    '....#####....',
  ],
  blue: [
    '.##........',
    '####.......',
    '####.......',
    '####.......',
    '.##........',
    '...........',
    '.##.....##.',
    '.##....####',
    '.......####',
    '.......####',
    '........##.',
    '...........',
    '........##.',
    '........##.',
  ],
};
```

### 1.5 Fire: one side at a time

Wyatt: "first the top comes down, and then goes back up, and then the second comes up."
- **Wave 1 is always from the ceiling** (no coin flip). Wave 2 is from the floor.
- **Wave 2 waits until wave 1 has gone:**
  - Its "!" turns bright as wave 1 starts sinking (at `first + riseSec + flickerSec`).
  - It rises `fire.waveGapSec` after wave 1 has fully sunk.
- **`waveGapSec`** becomes that pause between the two waves: `[0.45, 0.4, 0.35, 0.3, 0.25]` by tier (`TODO(wyatt)`).
- `planFire` is unchanged: wave 1 still misses the columns you stand in, so standing still survives it, and there's time to reach a safe column for wave 2.

### 1.6 Tier III steps up

Wyatt picked "a step". Today the hands, wisps and rune beams don't change with the tier, so these become **tables by tier**:

| | Tier I–II | Tier III | Tier IV | Tier V |
| --- | --- | --- | --- | --- |
| Grasping hands (`hands.count`) | [4–6] | **[5–7]** | [5–7] | [5–8] |
| Candle wisps (`wisps.count`) | [3–5] | **[4–6]** | [5–8] (four candles, section 1.7) | [6–9] |
| Rune beams (`runes.lines`) | [2–3] | **[3]** | [3] | [3–4] |
| Rune circles at once (`ritual.count`) | 1 | **[1–2]** | [1–2] | [2–3] |
| His speed (`monster.speedByTier`) | ×1 | **×1.1** | ×1.1 | ×1.2 (his boost) |

- Everything in the table is `TODO(wyatt)`.
- Tiers IV and V never drop below Tier III, so the tiers still climb.
- The Woods Monster from night events starts at Tier III. The Gallery and Custom can play I and II.

### 1.7 Two more cultists from Tier IV

Wyatt: "at Tier IV+ 2 more cultists are at the bottom, so that the candle wisps are even harder."
- **`CANDLES`** gets two more points **below** the box, mirroring the top two: x 55 and 265, at the box's bottom edge plus the same gap.
  - From Tier IV, wisps come from all four candles, in turn.
  - Below Tier IV, only the top two.
- **The cultists:** `Portraits.tsx` draws two more cultists below the box, the same art, standing on the bottom edge, their candles up.
  - They sway out of step, like the top two.
  - When the box shrinks (his second half), they move with its bottom edge, as the top two move with its top.
- **The phone:** check the four cultists fit the phone's dodge layout. If the bottom two cover the controls, lift them into the box's margin and say so in the PR.

### 1.8 Tests (`monster76.test.ts` and new ones)

- A ritual's round ends at its close, and its parts outlive it.
- No second ritual while one is on.
- Purple's push points to its middle (strong inside, weak outside from Tier II, none at Tier I).
- Orange's stars start outside and end at the middle.
- No signs at Tier V.
- Fire's wave 2 rises after wave 1 has sunk.
- Tier III's counts match the table.
- Four candles from Tier IV.
- **The bot:** it survives Tier III and Tier IV runs about as often as before (`tuning.test.ts`'s check), within its range.

---

## 2. Citro Tub: a Stardew Valley reel

Wyatt: "nearly impossible to reel things in. Let's make it more like Stardew Valley, where you control the radius, and have to keep the little icon in that radius. Staying in the radius reels the item up, but if it's outside it goes back down. If it's outside for too long, then it snaps." Mock-up: `citro-tub-reel.png`.

**Today:** a TENSION marker you raise and lower, to stay inside a drifting green zone. Too high too long snaps the line, and too low slips off.

**Now** it works like Sketchy Bridge's bar (`src/minigames/sketchyBridge/logic.ts`, which is already Stardew-style): reuse its zone physics.

- **The REEL bar** stands where TENSION was, [150] tall.
- **The green zone is yours.**
  - Hold (Space, the mouse, or a touch anywhere) and it rises. Let go and it falls, bouncing softly off the bottom.
  - Sketchy Bridge's `rise`, `fall`, `maxSpeed` and `bounce`.
- **The catch's icon** is a small bottle, or a small chest for a chest. It moves up and down the bar **by itself**: every so often it picks a new height and eases toward it.
  - Deeper catches move faster and farther.
  - From the deep lane, it sometimes darts (as Sketchy Bridge's icon does from Tier III).
- **In the zone:** the **CATCH** bar beside it fills, and on screen the catch rises toward the surface on its line.
- **Out of the zone:** CATCH drains (at `drain` × the fill rate), and the catch sinks back.
- **Snap:** outside the zone for `snapSec` **in a row**, and the line snaps. The catch is lost, and the cast is used.
  - A small SNAP meter under the bar fills while it's outside, and empties at once when it's back in.
  - CATCH emptying to 0 doesn't snap it. Only time outside does.
- **Caught:** CATCH full. The catch comes up as now, and the prize is won.
- The wait before the bar moves (`reelWaitSec`, 1 s) stays.

**Numbers** (`BALANCE.minigames.goneFishin`, all `TODO(wyatt)`). They replace `rise`, `fall`, `highSec`, `lowSec`, `zone`, `zoneSpeed` and `drift` for the reel. Aiming and dropping the hook don't change.

| | Tier I | II | III | IV | V |
| --- | --- | --- | --- | --- | --- |
| Zone height | [56] | [52] | [48] | [44] | [40] |
| Icon speed (units/s) | [40] | [48] | [56] | [64] | [72] |
| Fill seconds | today's `fillSec` (2.5 … 3.3) | | | | |

| By depth | Top | Middle | Deep | Chest |
| --- | --- | --- | --- | --- |
| Zone × | [1.2] | [1] | [0.9] | [0.8] |
| Icon speed × | [0.8] | [1] | [1.15] | [1.3] |
| Fill × | today's (0.7 / 1 / 1.35 / 1.7) | | | |
| Darts | no | no | yes | yes |
| Snap after (s outside) | [2.0] | [1.7] | [1.4] | [1.2] |

- **`drain`:** [0.6] of the fill rate.

**The words:**
- The hint becomes `KEEP THE CATCH IN THE GREEN`.
- The help line becomes `Slide the hook and drop it. Hold and let go to keep the catch in the green.`
- Update spec 77's section 6 in `docs/design/77-new-hikers-citro-tub-and-sounds.md` with one line: `The reel changed in spec 82, section 2.`

**The bot** (`goneFishin/bot.ts`): it holds when the icon is above the zone's middle and lets go when below, with a small lag, so it catches about [70%] at Tier III.

**The phone** (`phoneGoneFishin.ts`): hold anywhere on the screen.

**Tests:**
- In the zone fills CATCH, and out drains it.
- Outside for `snapSec` in a row snaps, and stepping back in resets the count.
- The bot catches at least half its casts at Tier III over a seeded run.

---

## 3. Fly Block: a longer swat, a shorter wait

Wyatt: "too hard."

`BALANCE.minigames.flyBlock.swat`:
- `reach`: 40 → **[65]** (of the lane's 110);
- `cooldownSec`: 2 → **[1]**.

Both are `TODO(wyatt)`. The bot's `fastReach` stays.

---

## 4. Tier V Dodge: a little less overlap

Wyatt: "tone down the overlap on all tier V dodge attacks by just a bit, so they're a bit less intense and a bit more possible."

All `TODO(wyatt)`:
- `BALANCE.minigames.dodge.tiers[5].overlapChance`: 0.6 → **[0.5]**.
- **An overlapping attack starts a little later at Tier V:** `overlapAfterSec` becomes by tier. It stays [0.3–0.8] at Tiers I–IV (they don't overlap anyway), and becomes **[0.5–1.1]** at Tier V.
- **The Woods Monster's boss boost** at Tier V: `overlapChance` +0.2 → **[+0.15]**. His `maxAtOnce` stays.

`maxAtOnce` (3) stays. The animals and their attacks don't change; only how often and how soon they pile up.

---

## 5. CONTINUE always lets you pick

**Today:** CONTINUE opens the slot picker (continue mode), but when the pass's last hike was the Daily, it jumps straight into the Daily. Then there's no way from CONTINUE to the other slots.

**Now** (Wyatt's pick: always the picker):
- **CONTINUE always opens the picker** (`slotsContinue`). Drop the `dailyCont` shortcut in `MenuScreen.tsx`'s `pick`.
- **Today's Daily is one of its cards** when its try is unfinished: a fourth card after the three slots, `TODAY'S DAILY`. It has the Daily's look from the Daily window.
- **The last hike played starts selected,** the Daily too. **CONTINUE HIKE ▶** (or Enter, or a double-click) opens it.
- Finished hikes and empty slots can't be picked in this mode, as now.
- **Check every way in:** the menu button, the keyboard (Enter on CONTINUE), the phone's menu, and any title-screen shortcut. They all open the picker.
- **The booklet** (spec 81's text, page 27) says it: `**CONTINUE** lets you pick which one to pick up, your last one first.` (`81-booklet-text.md` already has this.)
- **Tests:** in `menuFlow.test.ts`, CONTINUE after a Daily opens the picker, with the Daily selected.

---

## 6. The gathering tools guarantee a card

Wyatt: "Fishing Rod, Woodcutting Axe, Shears and Pickaxe: guarantee that one card is of that resource type (even on tiles without its node), and that resource will be a pair at least. At Quality 4 and 5, it guarantees that it will be a choice for that resource type." He picked **Choice ×2** for Quality 4–5.

**Today** (`nodeTool` in `src/content/items/tools.ts`): with the node on the tile, that node's resources are ×[2–4] as likely.

**Now,** for this phase's scavenges, as before (same `uses`):
- **One card of the deal is that node's,** even on a tile without the node. It's dealt in place of the first card, so the deal's size doesn't change.
- **Quality 1–3:** at least a pair. It's rolled among that node's **pair, ×2, trio and ×3** cards, by their usual weights.
- **Quality 4–5:** a **Choice ×2** of that node (`choiceX2`): pick which of its resources, and get 2.
- **Never Empty** **(Claude's call)**: a guarantee shouldn't come up empty.
- Luck, Fatigued's greyed cards and the rest work on it as on any card.

**How:**
- A new `DealInput.guaranteed?: { node: NodeType; types: readonly ScavengeCardType[] }`. `dealCards` deals it first, from `types` by their weights, on that node, whether or not the tile has it.
- The tool's boost sets it in `scavenge/setup.ts`, by the tool's Quality.
- Not through `extraCards`, which only deals nodes on the tile.

**Gone:** `BALANCE.items.nodeTools.mult` and the ×likely boost.

**The tool text** (one sentence, by Quality):
- **1–3:** `When scavenging this phase, one card is sure to be {Node} resources, a pair or better, even on a tile without a {Node} node.`
- **4–5:** `When scavenging this phase, one card is sure to be a Choice ×2 of {Node} resources, even on a tile without a {Node} node.`

**Tests:**
- a Woodcutting Axe on a tile with no Forest node deals one Forest card, of pair or better, never Empty;
- at Quality 4, it's a Choice ×2;
- the deal's size is unchanged.

---

## 7. Passing out comes sooner

Wyatt: "it's a bit easy right now."

`src/config/difficulty.ts`, `injuryLimit` (the injury that passes a hiker out):

| Level | Now | New |
| --- | --- | --- |
| Easy | 4th | **3rd** |
| Medium | 3rd | **2nd** |
| Hard | 2nd | 2nd |
| Black Diamond | 1st (after the party's 3) | unchanged |

**What follows by itself:**
- The frame's injury diamonds, How Hard?'s facts and Custom's injury dial default all read `injuryLimit`.
- The booklet's numbers do too (`passOut.*`).

**Check these:**
- **Custom:** Very Hard is Hard's limit −1 = 1, which is still fine. Custom's hardness score (its bands are `BALANCE.daily.bands`) uses the limit, so Medium's preset now scores higher. Run Custom's and the Daily's band tests, and if Medium's own settings no longer land in the Medium band, move `bands.medium` up just enough, and say so in the PR.
- **Dailies** that set their own limit: leave them.

**Hikes in progress** take the new limit from the next injury. A hiker already at or past it isn't knocked out on load **(Claude's call)**. The station's check at the next trailhead uses the new limit, as it does for any hiker at the limit.

**Tests:** each level's limit, and a Medium hiker passing out at the 2nd injury.

---

## 8. Docs and checks

- **Copy:**
  - this spec → `docs/design/82-woods-monster-citro-tub-and-fixes.md`;
  - the mock-ups → `docs/mockups/dec22/`.
- **`CLAUDE.md`:** a row for this spec in the design-doc table, ending `No version changes. Mock-ups in docs/mockups/dec22/.`
- **`docs/design/12-minigames-dodge.md`:** the Woods Monster's section gains:
  - the overlap rule;
  - purple's pull;
  - orange;
  - the signs;
  - the one-side fire;
  - the tier table.
- **Before each PR:** `npm run lint`, `npx tsc -b` and `npm test` pass. Play each changed game by eye:
  - **the Woods Monster** at Tiers III and V, from the Gallery's Dodge page (or `#debug-minigame`, if it can pick the animal);
  - **Citro Tub:** `#debug-minigame?game=goneFishin&tier=3`;
  - **Fly Block:** `#debug-minigame?game=flyBlock&tier=3`.
- **Also:**
  - Scavenge with a Pickaxe on a tile with no Mountain node.
  - Pass out a Medium hiker with two injuries.
  - Press CONTINUE after a Daily.
