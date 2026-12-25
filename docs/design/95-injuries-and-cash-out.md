# 95. Injuries by level, and cashing out a hike (Dec 25)

Wyatt, Dec 25, on difficulty and tuning:

> "On easy, have an injury reset stats below 7 to 7. On medium, have it reset below 6 to 6. On Hard+ reset below 5 to 5"

> "Injuries should also reset negative effects, so conditions like dejected or burning shouldn't have an effect"

> "Let's add a way to cash out runs instead of just deleting them. Cashing out will give you the caps you would receive for if the run ended where you're currently at. It would count as a failure so you wouldn't get the usual passing caps, but you would get a little bit."

Words are in `95-96-game-text.md`.

## 1. An injury brings stats back up by level

- **Today:** every injury raises each stat below 5 back up to 5 (`BALANCE.injuries.raiseStatsBelowTo`, `raiseLowStats` in `src/engine/stats.ts`), on every level. That includes Black Diamond's party slot taking the injury (59, §3).
- **Now it's a level knob,** `injuryRaiseTo` in `DifficultySettings` (`src/config/difficulty.ts`), read through `difficultyOf(state)`:

| Level | Stats below this come back up to it |
| --- | --- |
| Easy | 7 |
| Medium (and the Daily Challenge, which plays as Medium) | 6 |
| Hard | 5 |
| Black Diamond | 5 |
| Custom | Its dial (below), from Medium's 6 |

- **`BALANCE.injuries.raiseStatsBelowTo` goes.** Its readers (the engine, the booklet's `injuries.raiseTo`, the tests) read the level's number.
- **Never past the stat's maximum:** each stat goes to `min(the level's number, statMax(state, hiker, stat))`. Today it sets the number outright, which at 7 could pass a lowered maximum.
- **Custom:**
  - a dial on the Custom Hike window next to the injury limit: **BACK UP TO** with `5`, `6` and `7`;
  - presets built on a level start from its number, and the default is Medium's 6;
  - the hardness score counts it a little: 7 −[0.1], 5 +[0.1]. TODO(wyatt).
  - It goes in `CustomRules.dials`, with the save's migration giving older Custom hikes 5, as they've played until now.
- **Older saves** of the four levels just read the new numbers. There's nothing to migrate.
- **Words:**
  - How Hard?'s INJURIES ALLOWED box's small line adds it: `The 3rd passes them out · stats back to 7`. Each level gets its own numbers.
  - The booklet's injury line becomes: `An injury clears every bad condition, and stats below 7 come back up to 7 (6 on Medium, 5 on Hard and up).`

## 2. An injury clears every bad condition

- **On every injury,** including Black Diamond's party slot taking it, the hiker's negative conditions all come off first. Then §1 raises the stats, so nothing like Dejected's cap or Burning's lower maximum holds the raise down.
- **The same set the Medkit clears:** `negativeConditions(hiker)`, then `removeCondition` for each, with the cause `injury`. Today that's 28 conditions: Sleepy, Nauseous, Bored, Dejected, Inappetent, Buzzed, Hangry, Food Poisoning, Blind, Sluggish, Nightmares, Strained, Brain Fog, Allergies, Unlucky, Wet, Soaked, Inept, Clumsy, Weak, Butterfingers, Tunnel Vision, Ringing Ears, Frozen, Bleeding, Shivering, Burning and Napping.
  - Frozen and Napping go too, so the hike can go on.
  - A condition queued behind one (`then`: Hangry, then Nauseous) goes with it.
- **Weather's** (Wet, Soaked) come back if the weather puts them on again, as they would after a Medkit.
- **Untouched:** positive conditions, threshold states (they follow the stats), traits, and being passed out.
- **Careful:** an injury can come from inside a condition's own turn (Bleeding's tick, Shivering at 5, Burning at 5). Don't take things out of `hiker.conditions` while it's being looped over: collect them first, or loop over a copy.
- **The injury flash and the log** show the cleared conditions as they show any condition ending, with no new words.

## 3. Cashing out a hike

### 3.1 Where

- **The slots window** (Continue's Pick a Trail Slot, and Settings → Saves where it lists them):
  - under an unfinished hike's slot, beside DELETE, a gold button: `CASH OUT · {N}`, with a golden cap's icon;
  - N is what it would pay now;
  - a finished hike's slot doesn't have one.
- **In a hike,** the hike's menu (the drawer with QUIT TO TITLE) gets `END HIKE · CASH OUT {N}`, for hikes on one device (Standard, Custom, Daily, and pass and play).
- **Online hikes:**
  - the host can cash out from the slots window, when no room is open;
  - in an online hike's menu it isn't offered, because it would end the hike for everyone;
  - the joiners' passes get nothing from a cash-out they weren't in.

### 3.2 What it does

- **First it asks** (the game's `ConfirmDialog`): `Cash out Slot {N}?` and `The hike ends here and counts as abandoned. You get {N} golden caps for how far you got.`, with `CASH OUT` and `KEEP HIKING`.
- **Then the hike ends where it is,** as an abandoned hike, through the usual end:
  - Hike Abandoned's screen and its score board;
  - the golden caps' flight;
  - Past Hikes, with `HIKE ABANDONED · CASHED OUT`;
  - both passes in pass and play.
  
  From the slots window the hike opens straight onto that end, as Continue on a finished hike does.
- **What it pays:** exactly what the hike would pay if it ended now as abandoned. That's `capsEarned` as it is, with the passing caps never reached:
  - **Standard:** the level's base × 0.5 × the share of the trail climbed, at least 1;
  - **Black Diamond:** its rows climbed (3 golden each, and its prismatic caps every 5 rows);
  - **Custom:** its own abandoned pay;
  - **nothing** with a Custom hike's minigame or item switched off, as now.
- **The engine:** a `cashOut` action sets `state.cashedOut = true`, and `isHikeOver` counts it, as it counts `outOfTime`. It's refused once the hike is over. `PastHike` gets `cashedOut: true`.
- **The Daily Challenge:** cashing out a daily try ends today's try without a summit.
- **The hike's own counters and stamps** keep what they've already counted. A cash-out adds nothing more and takes nothing away.
- **`SAVE_VERSION`** goes up for `cashedOut`. A save without it reads as false.

### 3.3 Tests

- `cashOut` ends the hike once, pays what an abandoned hike at that point pays (Standard, Black Diamond and Custom), and is refused on a finished hike.
- The slots window's number equals what the end pays.
- Past Hikes says CASHED OUT.
- Pass and play pays both passes.
- An online save cashed out from the slots window pays only the host.

## 4. Tests for §1 and §2

- Each level's number, including the Daily (6) and a Custom hike's dial.
- A stat below a lowered maximum stops at the maximum.
- An injury clears every negative condition and keeps the positive ones.
- Bleeding's tick, Shivering at 5 and Burning at 5 each injure without skipping or breaking the loop.
- Black Diamond's party slot clears conditions and raises to 5.
- An older Custom save reads 5.

## 5. Claude's calls

- **Custom gets a BACK UP TO dial** (5, 6, 7), defaulting to Medium's 6, and older Custom hikes keep 5.
- **Frozen and Napping clear on an injury** with the rest, and weather can put Wet and Soaked back.
- **Cash out is in the slots window and in a hike's menu**, but not in an online hike's menu. The host cashes out an online hike from the slots window, and only the host's pass gets it.
- **A cashed-out hike is an abandoned one,** with CASHED OUT in Past Hikes so it's told apart.

## Files in this package for this spec

| File | Goes to |
| --- | --- |
| `95-injuries-and-cash-out.md`, `95-96-game-text.md` | `docs/design/` |
