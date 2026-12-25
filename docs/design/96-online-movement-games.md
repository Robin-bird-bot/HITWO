# 96. Online movement games on one map, Hailstorm together, and the Abandoned station's roles (Dec 25)

Wyatt, Dec 25:

> "For co-op abandoned and abundant ranger station, are both players playing at the same time on the same map? If not that would be cool, if so perfect. Most movement games should have both players playing on the same map at the same time."

What was there:

- **Bountiful Ranger Station:** everyone already searches one station at once.
- **Abandoned Ranger Station:** with 2 players, one searched and one watched the cameras.
- **The movement games** played side by side: everyone at once, but each on their own copy, with only a corner strip of the others.

Wyatt's answers (Dec 25, AskUserQuestion):

> **Abandoned:** "I forgot about the cameras, that's perfect. But let's make it so in the order select screen they can pick if a player is on cameras, or if they're in the station, with 1 player max on cameras. That way if they prefer, all players could be in the station with no one on cameras. Let's also add an audio lure for the player on cameras, which attracts the bears to the room they're currently looking at, and they pause there confused for a second--but this is on a 5-10 second cooldown."
>
> **Movement games:** "Falling rocks, Rope Swing, Trails, and Pile Dive should be all on one map with others in lower opacity. Hailstorm should be a cooperative game, where players are playing together and trying to protect all of them, with more hail for more players to balance it"
>
> **Also on one map:** Coastal Cliff, Firefly Catch.

Rock Climb and Sketchy Bridge weren't picked, so they stay side by side. Everything here is online only: one device and pass and play don't change. Words are in `95-96-game-text.md`; mock-up `96-station-lineup.png`.

## 1. One map, the others see-through (6 games)

**Falling Rocks, Rope Swing, Trails, Pile Dive, Coastal Cliff and Firefly Catch.**

- **A new way, `ghost`,** in `OnlineWay` (catalog `online: 'ghost'`). `modeOf` gives it `each`, as `side` has: each player plays their own hikers on their own device, and sends their own result.
- **One map:**
  - every player's copy gets the same seed (`mgSeed(frame.id, room.seed, 0)`, as `live` games do, not `side`'s seed by player);
  - so everyone has the same rocks, ropes, trails, cliff and fireflies, turn for turn (each player's 1st hiker the same as everyone's 1st, and so on).
- **The others, see-through:**
  - each device sends its hiker's place in the `pos` live message, about [15] times a second;
  - every other player's current hiker is drawn in the scene at [40]% opacity, in their player color, with their name small over them, smoothed [100] ms behind (as in Play Together's test, `net/smooth.ts`);
  - they're under your own hiker and make no sound;
  - nothing touches: no bumping, and their catches, falls and hits don't change your game;
  - a player between turns or done shows no ghost.
- **Each game says what to send and how to draw it:** a small `ghostOf(state)` beside its logic (its hiker's place, facing and pose: the swing's angle, the dive's tilt, the runner's step), and a ghost layer in its screen. The ghost is the same hiker sprite the game already draws.
- **The corner strip** (88, §4) stays, with each player's ticks and score.
- **Firefly Catch:** everyone has the same fireflies; each catches in their own copy, and the others' catches aren't shown.
- **A gone or late player** still has the host's bot play for them, as `side` does now, with no ghost.
- **The pop-up's line** (`popups/together.ts`): `Everyone plays at once on the same map. The others show faintly.`
- **Tests:**
  - the six games have `online: 'ghost'` and `modeOf` gives `each`;
  - two devices get the same seed;
  - `pos` from one device draws a ghost on the other and changes nothing in its game state;
  - no ghost between turns.

## 2. Hailstorm, together

**Online, Hailstorm becomes one field for everyone:** every player's hiker is in the clearing at once, everyone throws, and the hail is shared.

- **Way `live`, mode `one`:** one shared game kept in step (`useShared`, as Camp Cleanup and the other live games), with the host's copy giving the result.
- **Rounds:**
  - each player's 1st hiker plays the first round together, then each player's 2nd, and so on (`roundOrder`);
  - a player with fewer hikers sits out the later rounds;
  - with one player left in a round, it plays as on one device.
- **Where they stand:**
  - 2 hikers: left and right of the middle, [36] units apart;
  - 3: a triangle;
  - 4: a square, [36] units across.
  
  Each aims and throws on their own (pointer or ← → and Space, or the phone's AIM and THROW), with their own snowballs and cooldown.
- **Protecting each other:**
  - a stone that hits a hiker costs that hiker a heart, with their own moment safe after;
  - a hiker out of hearts falls and sits out the rest of the round, and the hail keeps coming for the others;
  - any snowball breaks any stone, so a hiker can shoot the stone heading for a friend.
- **More hail for more players:** a round's stones are the Tier's plus [2] for each hiker after the first. The storm is [4] s longer with 3 or 4. TODO(wyatt): both.
- **Pass:** each hiker still standing when the storm passes, or when the hail is all cleared, passes.
- **A gone player's** hiker is played by the bot, on the host.
- **The pop-up's line:** `Everyone's in one clearing at once: protect each other. More players, more hail.`
- **Tests:**
  - stones by players;
  - a stone hitting one hiker leaves the others' hearts alone;
  - a fallen hiker sits out and the round goes on;
  - two devices agree, by the shared engine's `check`;
  - one device and pass and play are as before.

## 3. The Abandoned Ranger Station: station or cameras, and the sound lure

### 3.1 Picking in Line up

Mock-up: `96-station-lineup.png`.

- **Line up online** (the shared one, `LineUp` with `shared`) gets a box between the line and GO:
  - `WHO GOES IN?` and `ONE PLAYER CAN WATCH THE CAMERAS.`;
  - a row for each player, with their color, name, and `STATION` | `CAMERAS`.
- **Each player picks their own row.** Everyone starts on STATION.
  - At most one player is on CAMERAS. A second one's CAMERAS is refused, with `{NAME} IS ON THE CAMERAS` for a moment.
  - The host's frame keeps the picks (`MgFrame` gets `roles: Record<seat, 'station' | 'cameras'>`, through a `role` op), so everyone sees the same.
- **This replaces `BALANCE.online.minigames.creepyStation.searchers`** (1 searcher with 2 players, 2 with 3 or 4).
  - **In the station:** every STATION player has one hiker of theirs inside at once. When it's caught, their next hiker comes in, as now.
  - **On the cameras:** the CAMERAS player's hikers never go in. They pass if anyone gets out the back door, as everyone who wasn't caught does now.
  - **Light:** with someone on the cameras, the searchers have only their small light, as now. With nobody on the cameras, they have the headlamp, as on one device.
- **One device and pass and play** don't change (no cameras).

### 3.2 The sound lure

- **The camera player has a second lure,** `SOUND`, beside HONEY. It makes a noise in the room they're looking at.
- **Every bear within [2] rooms of it** (counted through doors) heads there. When it arrives it stops, confused, for [1] s, with a `?` over it, then goes back to what it was doing.
  - A bear that's chasing someone keeps chasing. (The honey is the one that draws a bear off a chase.)
- **Cooldown by Tier:** [5, 6, 7, 8.5, 10] s for Tiers I to V (Wyatt's 5–10 s). TODO(wyatt).
  - Its button shows the cooldown filling, like HONEY's.
  - It has its own cooldown, separate from HONEY's.
- **Keys:** computer `S` for SOUND (HONEY keeps its own key). Phone: a `SOUND` button in the strip beside HONEY.
- **The searchers hear it too:** a faint rattle sound from that room's direction, if they're within [3] rooms.
- **Online:** it's a `sound` act from the camera seat, like `honey`. The host's world does the rest.
- **Tests:**
  - only bears within 2 rooms come, and not chasing ones;
  - they stop for 1 s on arrival;
  - the cooldown by Tier;
  - refused from a seat that isn't on the cameras.

### 3.3 Tests for the roles

- Every player on STATION: everyone searches at once, with the headlamp.
- One on CAMERAS: their hikers never go in, and they pass when someone escapes.
- A second CAMERAS is refused.
- The picks reach every device.

## 4. Claude's calls

- **The ghosts are 40% opaque, smoothed 100 ms behind, with a small name.** Nothing touches.
- **Hailstorm online:** hikers stand [36] units apart, there are [2] more stones per extra hiker and [4] s more storm with 3 or 4, and any snowball breaks any stone.
- **Everyone starts in the station;** CAMERAS is picked.
- **The sound lure** draws bears within 2 rooms that aren't chasing, they're confused for 1 s, and its cooldown goes 5 to 10 s by Tier.
- **Rock Climb and Sketchy Bridge** stay side by side (not in Wyatt's picks).

## Files in this package for this spec

| File | Goes to |
| --- | --- |
| `96-online-movement-games.md`, `95-96-game-text.md` | `docs/design/` |
| `mockups/96-station-lineup.png` | `docs/mockups/dec25/` (its source, `roles.py`, is in `docs/mockups/dec25/mock94/`) |
