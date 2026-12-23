# 84: The Woods Monster: his entrance, his song, his Dodge and his gift (Dec 22, part 3)

Wyatt (Dec 22, morning), in four messages:
- **Dodge:**
  - "On Tier V, make it so there's six cultists, with 2 more in-between the current cultists, in the middle."
  - "On Tier III+, add two more stages to the fire attack where they come out of the side walls as well."
  - "Can we make the fire attack look more like it used to with the more candle looking fire?"
- **How he comes:**
  - "Instead of having a card, or being scoutable, the Woods Monster has a low chance to replace any challenge. This chance is increased at night, when abundance is low, and even more when abundance is zero."
  - "Have the normal challenge card pop out … but then play an animation where the monster's arm reaches out from the boundaries of the screen and drags it away. Then he slowly and creepily stands up from the bottom of the screen. Then have big edit undo font text come onto the screen, which reads 'Those whose mistreat the woods will face my wrath.' And have the text flashing through the colors of his rune circles and the normal light green minigame color."
- **His look:**
  - "Give his body more detail: make it look like it's made of branches, and that he's wearing leaves or cloth as a sort of cape."
  - "In the challenge version, make the background a red fuzzy VHS effect over the background instead of a black screen, and on the opportunity version change it to opportunity blue."
- **The gift version:**
  - "A Woods Monster opportunity game, where when the player has really high abundance, he comes out and rewards you instead of fighting him."
  - "A quick pick from various boons he can give you, which appear as pixel art magic tomes in the colors of his runes. You get to pick 1 from 3 that benefits the whole party: some increase all of appetite, morale, or energy to full, one cures 1 injury from all hikers, some give beneficial conditions to all for 3 days, like inspired, some give each hiker a random high tier item, etc."
- **The song and his Dodge:**
  - "I've also added a song for him. When he comes in for either challenges or opportunities, the music cuts out and this begins playing. It plays even during the dodge minigame instead of the usual music."
  - "Once the screen gets to the part where the text is showing and he's there, have it pause and wait for the player's input. Once they press a button, the screen glitches and it takes them straight into the dodge game, with all hikers on the map present."
  - "It then shows an animation of the Abundance bar becoming the timer, so the lower the abundance, the longer the challenge takes. At 0 abundance the challenge is even longer than usual Dodge challenges, but at the highest abundance it can be with him still having a chance to appear, it's about the usual time."
  - "When you complete the game, he restores 4 abundance for each hiker who fails, by showing them exploding into nature."
  - "There's then a 3 day cooldown for him being able to show up again for either opportunities or challenges."

Wyatt's answers (Dec 22):
- the gift is a quick pick, not a game;
- it can come from Abundance 16, more likely the higher it is;
- in the gift version his hands tear the card apart;
- every card still flips by itself.

| # | What | Section |
| --- | --- | --- |
| 1 | When he comes: by Abundance, his odds, the 3-day rest | 1 |
| 2 | His entrance: the card, the VHS screen, his arm, him standing, his words | 2 |
| 3 | His Dodge: everyone plays, Abundance becomes the clock, the burst into nature | 3 |
| 4 | His gift: three tomes, one for the whole party | 4 |
| 5 | His Dodge's attacks: six cultists, fire from the walls, candle flames | 5 |
| 6 | His song, The Woods Await | 6 |
| 7 | The save | 7 |
| 8 | Tests | 8 |
| 9 | Files and checks | 9 |

**Mock-ups** (`docs/mockups/dec22c/`):
- `woods-monster-entrance.mp4` (the challenge version, with his song, 18 s);
- `woods-monster-gift.mp4` (the gift version, 16 s);
- `entrance-frames.png` and `gift-frames.png` (their key moments);
- the pages they were filmed from (`entrance.html`, `dodge.html`; `?mode=gift` for the gift).

The mock-ups' timings, sizes and positions are the spec's unless this text says otherwise.

**One branch:** `dec22c-woods-monster`. Rules marked **(Claude's call)** go in the PR's list. Numbers in brackets are `TODO(wyatt)` in `BALANCE.woodsMonster`.

---

## 1. When he comes

### 1.1 Two versions, by the biome's Abundance

| Abundance | What he can take | Version |
| --- | --- | --- |
| 0 to 15 | an unseen challenge | his Dodge (sections 2 and 3) |
| 16 to 20 | an unseen opportunity | his gift (sections 2 and 4) |

The split is at 15, where each biome starts **(Claude's call: Wyatt's "the highest abundance he can still appear at" for the challenge, and "from 16" for the gift)**.

### 1.2 His odds

**The challenge version** (`monsterChance`) keeps today's day and night chances, times the Abundance:

| Abundance | Times |
| --- | --- |
| 6 to 15 | ×1 |
| 1 to 5 | ×[1.5] |
| 0 | ×[2.5] |

- So with the bar empty at night he comes [30%] of the time (12% × 2.5).
- Then times the level's `woodsMonsterMultiplier`, at most `WOODS_MONSTER_MAX`, as now.

**The gift version** (`giftChance`): none below 16; [3%] at 16, rising evenly to [12%] at 20.
- The same by day and night.
- Not changed by the level **(Claude's call: Easy's ×0.5 would make his gift rarer on the easiest level)**.

**`BALANCE.woodsMonster`:**

```ts
chance: { day: 0.04, night: 0.12 },
byAbundance: { lowUpTo: 5, low: 1.5, empty: 2.5 },
challengeUpTo: 15,
gift: { from: 16, chance: [0.03, 0.12] },
restDays: 3,
```

### 1.3 Which cards he can take

These are today's rules, kept:
- only a card nobody has seen (`cardSeen`), so he can never be scouted;
- never on a Mystery, extreme or Choice space;
- for a challenge, only one he can replace (`replaceable`).

He still has no card on the map: he's only ever a surprise.

**For the gift:** any opportunity card dealt on landing, except Hot Springs, which stays on its tile for later soaks **(Claude's call)**. `monsterWaits` gets the opportunity case beside the challenge one (`reveal.ts`, both places it's asked).

### 1.4 The rest: 3 days

After he comes, either version, he can't come again (either version) for [3] days.
- `state.woodsMonsterDay` is the day he last came. He can come again from day `woodsMonsterDay + restDays`.
- This replaces **once per biome**: `section.monsterMet` is no longer read.
- The debug panel's push still brings him whatever the odds or the rest.

---

## 2. His entrance

One component for both versions (`src/ui/reveal/WoodsMonsterEntrance.tsx`), in place of today's beat (the card turning into his black card).
- `MonsterCard` and `IT'S THE WOODS MONSTER!` leave the reveal.
- His card stays for the debug list and the Gallery.
- Times are from the landing, as `revealTimeline.ts` counts them, and go in `BALANCE.ui.cardReveal.monster` (the mock-up's numbers).

### 2.1 The steps

1. **The card deals and flips by itself,** as every card does: the "!", the deal, the flip, its sting. It shows the real card he's about to take: a challenge's poster, or an opportunity's.
2. **His arrival** (at [2.45] s; [2.2] s for the gift):
   - the music cuts and his song starts (section 6);
   - the card trembles;
   - the screen behind it turns to VHS with a burst of glitch (section 2.4): red for the challenge, opportunity blue for the gift.
3. **His arm or arms:**
   - **Challenge:** his arm reaches in from the right edge, the hand closes on the card, and after a beat it drags the card off the right side, tilting.
   - **Gift:** an arm reaches in from each side, and the hands close on the card's two edges. They strain, then tear it in two along a jagged line. Each half goes off with its hand, turning outward, and a few scraps fly.
4. **He stands up from the bottom of the screen,** slowly:
   - his antlers first, then his head, in two moves with a pause between ([2.1] s, [0.45] s, [1.25] s);
   - a low rumble shakes the screen while he rises;
   - he blinks once in the pause;
   - his eyes flare red as he finishes, then glow on.
5. **His words slam in,** a line at a time, in big Edit Undo (84 px) with a dark outline. They step through his rune colors and the minigame green, [0.3] s each:
   - the colors: `#BAC995`, `#b98cf0`, `#e5624a`, `#f2d25a`, `#f0913a`, `#6fb6ff`;
   - [0.3] s keeps it under about 3 changes a second;
   - under Reduced Motion they hold the green.

| Version | His words |
| --- | --- |
| Challenge | `THOSE WHO MISTREAT THE WOODS` / `WILL FACE MY WRATH.` (Wyatt's line, "whose" read as "who") |
| Gift | `THOSE WHO CARE FOR THE WOODS` / `WILL SHARE IN ITS GIFTS.` **(Claude's draft; TODO(wyatt))** |

Then:
- **Challenge:** he waits for the player (2.2).
- **Gift:** his tomes come (section 4).

### 2.2 The challenge waits for a press

- **The wait:** `PRESS ANY BUTTON` blinks in a dark box at the bottom ([0.5] s on, [0.5] s off), and nothing goes on until a click, tap or key.
- **The press:** the screen glitches out in [0.5] s. He and the words jump sideways in slices, and the VHS breaks up into full static.
- **Then straight into his Dodge** (section 3): no pop-up, no Prepare.

### 2.3 Skipping and Reduced Motion

- **A click or key before the words** jumps to the words (his song plays on).
  - For the challenge, `PRESS ANY BUTTON` then waits for a second press, so nobody goes past him without seeing him.
  - For the gift, the tomes come.
- **Under Reduced Motion:**
  - the arms don't move: the card fades out (the gift's halves part in place and fade);
  - he fades in standing;
  - there's no shake and no rolling band;
  - the words hold the green;
  - the glitch is a plain fade through static.

### 2.4 How it's drawn

**The VHS screen:** a canvas over the map, built from the map as it is when he comes (the land's canvas, or the stage's still):
- a copy of it, blurred [3] px, greyed [0.7] and a little more contrast, made once;
- drawn each frame in 8 px slices, each nudged sideways a little, more inside a rolling band ([90] px tall, [150] px a second down the screen) and in the burst;
- tinted by multiply: `#B3261E` for the challenge, `#2F6FA8` (the opportunity back's blue) for the gift;
- darkened ([0.38] black);
- grain: a 320 × 200 noise canvas, new each frame at [15] fps, stretched smooth over the screen at [0.16] with screen blending (brighter in the band);
- scan lines (a 4 px pattern, [0.32] black) and a dark rim.

Under **Lighter effects:**
- no blur (the grey copy is still made once);
- the grain stays still;
- there's no rolling band.

It covers the map, so `mapCovered` pauses the land, the water and the weather under it (spec 75).

**His pixel art** (new, in `public/assets/woods-monster/`), made from the Dodge art by the scripts in `tools/woods-monster/` (section 9):

| Files | What |
| --- | --- |
| `head.png`, `head-blink.png` | his Solid + red portrait as in Dodge: dark, with the screen green inside his eyes and mouth, and a 1 px G9 rim so he reads on a dark screen |
| `body.png` | 134 × 86: a torso of twisted branches with branch ribs and a knotted spine, under a cape of hanging leaves in the GPS greens, open at the front, with a leaf collar and twigs through the shoulders |
| `arm.png`, `hand-open.png`, `hand-grab.png` | his right arm (a gnarled limb) and the Dodge hands, turned to point left |
| `arm-l.png`, `hand-open-l.png`, `hand-grab-l.png` | the same, mirrored |

**Sizes and places on the 1600 × 1000 stage:**
- His arms are drawn at 8 stage px a pixel, and he's drawn at 10.
- The body sits under the head, 36 pixels down.
- When he's up, his head's top is 250 px from the top.
- His eyes' glow is a soft red spot on each pupil, pulsing.
- The phone stage scales it like any window.

---

## 3. His Dodge (the challenge version)

### 3.1 Who and what

- **Everyone plays:** every active hiker in the party, wherever they are on the map (not passed out, checked in or gone). It's Dodge's usual `time` play, the active hiker switching every few seconds.
- **Nobody sits out:** Tiny, Hidden and anything that skips challenges don't apply to him **(Claude's call: he drags everyone in)**.
- **His tier:** one above the card he took, at most V (as now).
- **What a fail costs:** the card he took's punishment, worked out at his tier, for each hiker who fails (as now).
- **XP:** as for any challenge at his tier.

### 3.2 Abundance becomes the clock

Straight after the static (mock-up `dodge.html`; times from its start):

| Time | What happens |
| --- | --- |
| [0.4] s | The static clears to his Dodge, frozen. |
| [0.45 to 0.75] s | The hike's Abundance bar drops in over the box, big (640 × 150, the hike bar's own colors), with `ABUNDANCE` and the level (`6/20`). |
| [1.0 to 1.7] s | The bar's empty part glows red, and a line under it says `THE LESS ABUNDANCE, THE LONGER HE STAYS`. |
| [1.9 to 2.6] s | The empty part lifts off and flies into the time meter, stretching to its width, and the bar fades. |
| [2.5 to 3.0] s | The meter fills, showing the seconds. |
| then | The count-in, and the Dodge starts. |

- **How long:** Dodge's `lengthSec` at his tier, times [1.5] at Abundance 0, falling evenly to ×[1.0] at 15. So Tier III at Abundance 6 is 30 × 1.3 = 39 s. `BALANCE.woodsMonster.clock: { atEmpty: 1.5, atTop: 1.0 }`.
- **Reduced Motion:** the bar shows, then the meter fills, with no flight.

### 3.3 Back on the trail: the burst into nature

After the end screen, back on the map, each hiker who failed, one after another ([0.6] s apart):
1. **The burst:** their token bursts into leaves, petals and sprouts (in the GPS greens, with a few petals in the biome's flower color).
2. **The Abundance:** the bits fly to the Abundance bar, which rises [4] (never past the top), with a `+4` at the bar.
3. **They come back:** the hiker forms again from a swirl of leaves where they stood.

Then:
- his song fades into the biome's music;
- the log says: `The Woods Monster took Bee Attack. Mom and Ellie failed: +8 Abundance.`;
- under Reduced Motion, each token fades out and in, and the bar steps up.

`BALANCE.woodsMonster.perFail: 4`.

---

## 4. His gift (the opportunity version)

Not a minigame: the rest of his entrance. Mock-up `woods-monster-gift.mp4`.

### 4.1 On screen

1. **His words fade** ([9.6] s), and he looms up a little to make room: his head rises [170] px.
2. **Three tomes rise** in front of his chest, one after another. They're drawn at 8 stage px a pixel, 28 × 34 pixels each, centered at 416, 800 and 1184 px, their tops at 560 px. Each one has:
   - a dark pool and a glow in its color behind it, and a slow bob;
   - a two-line label under it (Edit Undo 26 px, then 18 px in green);
   - `PICK ONE GIFT FOR THE WHOLE PARTY` under them all.
3. **Picking:** click or tap a tome, or ← → then SPACE or ENTER.
   - **Hover or focus:** the tome lifts 2 pixels, its glow brightens, and its label takes its color.
   - **The pick:** the tome glides to the middle and opens (`tome-*-open.png`) with turning rays of its color, and the others sink and fade.
   - **Then:** its result line shows in big Edit Undo in its color (`EVERYONE'S ENERGY IS FULL!`), the gift is given, and the bars, conditions and packs change.
4. **He leaves:** after [1.8] s he sinks back down, the VHS clears to the map, and his song fades into the biome's.

- **Who picks:** in Co-op, whoever's turn it is.
- **Under Reduced Motion:** the tomes fade in where they stop, and there are no rays.

### 4.2 The gifts

Three different gifts each time, drawn from these, never one that would do nothing:

| Tome | Gift | Label | Result | Never when |
| --- | --- | --- | --- | --- |
| Orange | Every hiker's Appetite to full | `APPETITE TO FULL` / `FOR EVERYONE` | `EVERYONE'S APPETITE IS FULL!` | it's full for all |
| Yellow | Every hiker's Energy to full | `ENERGY TO FULL` / `FOR EVERYONE` | `EVERYONE'S ENERGY IS FULL!` | it's full for all |
| Purple | Every hiker's Morale to full | `MORALE TO FULL` / `FOR EVERYONE` | `EVERYONE'S MORALE IS FULL!` | it's full for all |
| Red | 1 injury healed for each hiker who has one | `HEAL AN INJURY` / `FOR EVERYONE HURT` | `INJURIES HEALED!` | nobody is hurt |
| Blue | A good condition for every hiker for [3] days: one of Inspired, Lucky, Happy, Refreshed or Full, drawn as the tomes are | `INSPIRED · 3 DAYS` / its line (`EVERY XP GAIN DOUBLED`) | `EVERYONE IS INSPIRED!` | everyone already has that one |
| All five colors, stepping every [0.3] s | A random Tier IV item for each hiker, given as other gifts give items (a full pack goes by today's rules) | `AN ITEM EACH` / `A RANDOM TIER IV ITEM` | `AN ITEM FOR EVERYONE!` | never |

- **Every hiker** means every active hiker in the party, wherever they are.
- **The weights:** all [1].
- **The draw:** seeded from the tile's own stream, so a reload deals the same three.
- **Stamps:** it counts as an opportunity for each hiker **(Claude's call)**.
- **The Blue tome's icon** is a sparkle, whichever condition it holds. Its label names the condition.
- **The tomes** (`public/assets/woods-monster/`):
  - one per gift: `tome-appetite.png`, `tome-energy.png`, `tome-morale.png`, `tome-heal.png`, `tome-condition.png`;
  - the item tome, one per rune color: `tome-item-<color>.png`;
  - each one open: `tome-<gift>-open.png` and `tome-item-open.png`.

  Each cover has a spine and clasps, with the gift's icon pressed in dark: a drumstick, a lightning bolt, a heart, a cross, a sparkle or a present.

**`BALANCE.woodsMonster.gifts`:**

```ts
{ conditionDays: 3, conditions: ['inspired', 'lucky', 'happy', 'refreshed', 'full'], itemTier: 4 }
```

---

## 5. His Dodge's attacks

`src/minigames/dodge/attacks/monster.ts`, `src/ui/minigames/dodge/parts/MonsterParts.tsx`, `Portraits.tsx`.

### 5.1 Six cultists at Tier V

- `CANDLES` gains two: one on each side at the box's middle height, halfway between the top pair and the bottom pair, moving with the box. `candlesAt(5)` is 6.
- Wisps come from all six in turn.
- The portraits draw the middle pair as the others, out of step with their neighbors.

### 5.2 Fire from the walls, from Tier III

After the ceiling wave and the floor wave, two more waves come:
1. **From the left wall,** in rows.
2. **Then from the right wall.**

- **The same rules, turned on their side:**
  - safe rows that never burn (`F.safe`), one within reach of the sprite;
  - the rows the sprite touches wait for the second side's wave;
  - a "!" at each burning row's wall end;
  - `waveGapSec` between waves.
- `planFire` serves rows too (by the sprite's y).
- **How many rows:** `F.rows` [7–8] at Tier III, [8–9] at IV and V.
- **Unchanged:** Tiers I and II, and blue's fire from the walls.

### 5.3 The candle flames again

- **The look:** each burning column (and row) is drawn with `flame-1.png` and `flame-2.png` again, swapping every `frameSec`, as before spec 76:
  - stretched along its column to the flame's length;
  - flipped for the ceiling, and turned for the walls.
- **The embers:** three small embers flicker at a column's base before it rises, beside its "!".
- **The hit shape** stays the rectangle and tip.

---

## 6. His song: The Woods Await

**The files:** Wyatt's recording (Dec 22), as the game's two files:
- `public/assets/audio/music/the-woods-await.ogg` (Vorbis, 192 kbps, 44.1 kHz);
- `public/assets/audio/music/the-woods-await.mp3`.

**The loop:** found on its beat grid and baked in, as spec 45 did for the biome songs:
- the last beat and a half before `loopEnd` fades into the music just before `loopStart`, so the jump is seamless;
- the files end 1 s after `loopEnd`.

**The manifest** (`public/assets/audio/music/manifest.json`, under `pieces`):

```json
"woodsAwait": { "bpm": 71.003, "beatsPerBar": 4, "bars": 48, "firstBeat": 0.2842, "loopStart": 18.875, "loopEnd": 181.1221, "versions": { "main": "the-woods-await" } }
```

**When it plays:**
- **It starts** the moment his arm comes, in either version. The music playing cuts at once (no fade), and his song starts from the top.
- **It plays through** the words, the wait, the tomes or the Abundance clock, his whole Dodge (in place of Dodge's music: `minigamePieces` gives `woodsAwait` for him, in place of `bigTrouble`, which has no file), the end screen and the burst into nature.
- **It fades** into the biome's music as the trail comes back.
- **The Minigame Gallery's** Woods Monster plays it too.

**Docs:** in `docs/design/34-music.md`, row 17 (Big Trouble) gets: `The Woods Monster has his own song now: The Woods Await (spec 84, section 6).`

---

## 7. The save

`SAVE_VERSION` 73:
- `GameState.woodsMonsterDay?: number` (the day he last came);
- `Section.monsterMet` is no longer read;
- an older save loads with no rest running.

---

## 8. Tests

- **The odds:**
  - by Abundance at 0, 3, 10 and 15, by day and night, with the level's multiplier and the cap;
  - no challenge roll at 16 or more;
  - the gift chance at 15 (none), 16, 18 and 20.
- **The rest:** after he comes on day 4, no roll brings him on days 4 to 6, and he can come on day 7. The debug push still works.
- **The gift's cards:** never Hot Springs, a seen card, a Mystery, extreme or Choice space.
- **The entrance:**
  - nothing reaches his Dodge before the press;
  - a skip lands on the words, and the press is still needed;
  - Reduced Motion's path;
  - the words step every 0.3 s, and hold under Reduced Motion.
- **His Dodge:**
  - every active hiker plays, and nobody sits out;
  - the length at Abundance 0 is 1.5×, and at 15 it's 1×;
  - +4 Abundance for each failed hiker, never past the top.
- **His gift:**
  - three different gifts, none that does nothing (all full, nobody hurt);
  - each gift reaches every active hiker;
  - the condition lasts 3 days;
  - the items are Tier IV;
  - a reload deals the same three.
- **The attacks:**
  - six candles at Tier V;
  - wall waves from Tier III and never below;
  - the rows' safe and waiting rules;
  - the flames draw `flame-1.png` and `flame-2.png`.
- **The song:**
  - `minigamePieces('dodge', true)` starts with `woodsAwait`;
  - the manifest entry has both files, and `loopEnd > loopStart`.
- **The save:** a save at 72 loads.

---

## 9. Files and checks

| In the zip | Goes to |
| --- | --- |
| `84-woods-monster-entrance-gift-and-song.md` | `docs/design/84-woods-monster-entrance-gift-and-song.md` |
| `mockups/*` | `docs/mockups/dec22c/` |
| `assets/woods-monster/*.png` | `public/assets/woods-monster/` |
| `assets/audio/the-woods-await.ogg`, `.mp3` | `public/assets/audio/music/` |
| `tools/woods-monster/*.py` | `tools/woods-monster/` (they remake the pixel art from the Dodge art: `python3 tools/woods-monster/sprites.py`, then `body.py`, then `tomes.py`, with Pillow) |
| `tools/audio/woods-await-loop.py` | `tools/audio/` (a record of how the loop was found; it needs librosa, so it isn't part of the build) |

- **`CLAUDE.md`:** add a design-doc row for spec 84, ending `SAVE_VERSION 73. Mock-ups in docs/mockups/dec22c/.`
- **`docs/design/12-minigames-dodge.md`**, the Woods Monster's section, gets: `His entrance, his song, his gift and the changes to his attacks: spec 84.`
- `npm run lint`, `npx tsc -b` and `npm test` pass.
- **Check by eye:**
  - with the debug panel's push, land on an unseen challenge at Abundance 6 at night and on an unseen opportunity at Abundance 18, and compare both with the mock-ups;
  - play his Dodge at Tiers III and V in `#debug-minigame?game=dodge&animal=monster&tier=5` (six cultists, fire from four sides, candle flames).
