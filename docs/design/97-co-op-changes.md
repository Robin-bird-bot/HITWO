# 97. Co-op changes after Christmas Day's play (Dec 25)

Wyatt, Dec 25, after playing online with Mom:

> "Some changes to add to co-op:
> - Definitely make it so the map can be switched to when it does eventually draw, and allow it some more time to draw.
> - When a player is done: make the ready button big and centered at the bottom, and animated so it's clear to press it. Also make the click to continue more clear in the minigame screen at the end
> - In the practice mode-- show when another player has readied up. And also add a way to watch other player's practices.
> - Let players move items or resources from another player's inventory to theirs to request a trade. This could also bring up a trade window where they could request multiple items/resources, and also give some in return
> - Shadow puppets is supposed to have the shapes over eachother to form a puzzling shape that you figure out, not seperate
> - The recap at the end is using blank squares instead of the biome maps
> - Also for skill points--let's instead find a way to split it between all players in co-op. Have each player spin their own wheel with smaller amount so account for the split. And every player should only be able to spend points on their own hiker's trees."

> "Also quick changes to add on top: have the flashlight in Build-a-tent also show the items when it's over them. Let's have Lost in the Maze be rotated a different way for each player, so they can't just say top left or top right, and have a color coordinated item or two that each hiker has to find before they can meet with everyone-- and a wild item that can be picked up by any hiker."

His answers (Dec 25, AskUserQuestion):

- **Trade reach:** same as giving.
- **Trade reply:** accept, decline or change it.
- **Points split:** by hikers each player has.
- **Late map:** a SHOW IT button.

"Co-op" here means both kinds, pass and play and online, unless a section says otherwise. Words are in `97-game-text.md`. Mock-ups are in `docs/mockups/dec25/97-*.png`.

## 1. The drawn map: more time, and SHOW IT when it's late

### 1.1 What happens today

- A section's Illustrated land gets [6] s of on-screen time to draw in its worker (`MAP_STYLE.budget.giveUpSeconds`, more for long maps).
- Past that, or if the worker errors, `landService.ts` marks it `failed`. The section stays Classic until the next section, with `Using the classic map style for this section`.
- `requestLand` never tries a failed key again.
- Nothing about it is co-op's own. But the first section is drawn as an online hike opens, the busiest moment on both devices.
  - Measured on a 2-core box, a single-player Meadow took 2.9 s (land 1.5 s).
  - So a slower laptop at an online start can pass 6 s.

### 1.2 Now

- **More time:** `giveUpSeconds` [6] → [15]. Still on-screen time only, and still longer for long maps.
- **Past the time, it keeps drawing:**
  - the section shows Classic, as now, but the worker isn't stopped and the land isn't marked failed;
  - a new status, `late`, means "Classic on screen, still drawing";
  - `useLand` gives `drawing` → `late` → `ready`.
- **When a late land is ready,** a small note at the top of the map says `THE DRAWN MAP IS READY` with a `SHOW IT` button (Wyatt's pick).
  - SHOW IT switches the map to Illustrated, with the land's usual reveal.
  - If it isn't pressed, the map switches by itself when the next phase starts (Morning, Afternoon or Night), so it never changes under someone mid-move.
  - The note goes when it's pressed or when the switch happens.
- **A real failure** (the worker errors, or it can't run) tries once more with a fresh worker, then falls back for the section as now, with the old toast.
- **Earlier start:** the first section's land is asked for as soon as the hike's state exists, during the packing screen's last moments and the loading screen, not when the trail screen mounts.
  - The loading screen already waits for the land's first frame; with a late land it lifts on Classic, as now.
- **The same for the recap's lands** (§2) and the booklet's side lands: `late`, then switch in when ready (no button there; they just fade in).
- **Tests:**
  - a draw that passes the time ends `ready`, never `failed`;
  - SHOW IT switches;
  - the next phase switches by itself;
  - an error retries once, then stays Classic;
  - a new section starts fresh.

## 2. The trail recap's maps

- **What Wyatt saw:** the recap at the hike's end showed blank squares where each biome's map should be.
- **What to look into** (found while reading, not yet reproduced):
  - **Failed lands:** the recap's lands come from the side-land worker, one at a time, each with the same [6] s give-up as above. A card whose land fails looks Classic (`lookOf` in `TrailRecap.tsx`).
  - **Blank tiles:** the Classic look draws a tile's nodes only if the record says it was visited (`RecapMap`: `t.visited ? t : { ...t, nodes: [] }`). So if the record's `visited` list is empty, every tile is a blank square. That could happen if `closeSection` (`trailRecord.ts`) runs before tiles are marked, or if online moves (`engine/online/apply.ts`) don't set `tile.visited` the way `arrive` in `actions/common.ts` does.
- **Do this:**
  - reproduce with an online hike and a pass and play hike, played to the end on the local link;
  - find which of those it is (or both), and fix it;
  - give the recap's lands §1's `late` treatment, and start drawing them while the score screen shows, before TRAIL RECAP is pressed.
- **Tests:**
  - a recorded section's visited tiles survive into the recap, online and in pass and play;
  - a recap card whose land is late still ends Illustrated.

## 3. DONE when you're done, and CONTINUE after a minigame

### 3.1 DONE

Mock-up: `97-done-big.png`.

- When this player has nothing left to do, the DONE button (`DoneButtons.tsx`) leaves its corner and comes to the **bottom middle of the trail screen**, big. "Nothing left" is when `data-ready` is set today: every one of their hikers has acted or planned.
  - Computer: [360] × [84] stage px, the label at [34] px and its line under it.
  - Phone: the stage's width less [120], [64] tall, above the party strip.
- **It pulses gently,** about once a second: a glow out from its edge and a small lift. Reduced motion has a steady glow and no pulse.
- **It sits over the map,** not over a window. When a window opens it hides, and it comes back when the window closes.
- **Pressed:** it goes back to its usual size and place, with its pressed look and `WAITING FOR MOM` under it, as now. Pressed again, it takes DONE back, as now.
- **Pass and play:** the same for its `DONE · MOM'S TURN` button (`doneLabel`) when the player whose turn it is has nothing left.

### 3.2 CONTINUE after a minigame

Mock-ups: `97-continue.png`, and online after pressing, `97-continue-waiting.png`.

- The end screen's `TAP TO CONTINUE` (`EndScreen.tsx`) becomes a real button, `CONTINUE`, at the bottom middle of the TrailMate's screen: [300] × [64], pale on dark, with the same gentle pulse.
  - A tap anywhere still works, as now.
- **Online, once pressed:** the button is replaced by the waiting line, as now (`WAITING FOR MOM`). Each player who has pressed gets a small tick under it.
- **The phone layer:** the same button, scaled.
- Practice's end (spec 94, §2.3) gets the same look for PRACTICE AGAIN and BACK TO PREPARE.

## 4. Practice online: who's ready, and watching

### 4.1 Who's ready, while you practice

Mock-ups: `97-practice-ready.png` (Wyatt practicing, Mom ready and watching) and `97-practice-watching.png` (Mom's TrailMate, watching).

- **A strip at the top right** of the practice's screen, level with the PRACTICE strip, shows every other player:
  - their color and name;
  - `READY`, `PRACTICING` or `CHOOSING` (on Prepare, not ready).
- When everyone else is READY, the strip says `EVERYONE ELSE IS READY` with a soft chime, once. The EXIT side button pulses.
- **The pop-up's READY strip** already says `MOM IS PRACTICING` (94, §2.5's `practice { on }`). It adds a `WATCH` button beside that line (§4.2).

### 4.2 Watching someone's practice

- **WATCH** beside a practicing player, on the pop-up's READY strip, opens their practice on your TrailMate.
  - The TrailMate turns as for a practice, with `WATCHING MOM'S PRACTICE` on its strip, and `BACK` on its bottom side button.
  - You can't play in it, and nothing you do reaches theirs.
- **How it gets there:**
  - the practicing device sends its practice the way a `watch` game sends its turn to the others (88, §5);
  - it sends only while at least one player is watching (`watchPractice { on }` from the watcher, `practiceFeed` from the player);
  - when they restart, the feed starts again; when they exit or the game starts, watching ends.
- **The person practicing** sees `MOM IS WATCHING` small in their strip.
- **Watching doesn't count** as a practice, and doesn't touch your READY.
- **Tests:**
  - the feed starts only with a watcher;
  - it ends on EXIT;
  - the watcher can't act;
  - READY isn't changed by watching;
  - the strip shows READY, PRACTICING and CHOOSING.

## 5. Trading between players

### 5.1 Starting a trade

- **Drag from another player's hiker to yours:** in their hiker's bag or resources (the drawers and windows where giving works today), drag an item or resource onto one of your hikers. That opens the **trade window** with it already in the "I'd like" side.
- **TRADE** on another player's hiker's details opens the window empty, too.
- **Who can trade:** the same reach as giving (Wyatt's pick). Your hiker and theirs must be on the same tile, or either carries a Walkie-Talkie (`canHandOver` and `tradesAnywhere` in `give.ts`). Out of reach, the drag is refused, with `TOO FAR TO TRADE` for a moment.

### 5.2 The trade window

Mock-ups: `97-trade-window.png` (sending) and `97-trade-reply.png` (the other player's screen). They're drawn on paper to show the layout; build it in the look the hike's other windows have.

- **The top:** `Trade with Mom`, and under it both hikers, `FINN ↔ ELLIE`. Each side can change which hiker it is, from those in reach.
- **Two columns:**
  - **Left, "I'd like":** their hiker's bag and resources. Click or drag things in, and click a stack's count to choose how many. What's chosen gathers in a tray at the column's foot, each with a small × to take it out.
  - **Right, "I'll give":** my hiker's bag and resources, chosen the same way.
- **Under them:** `SEND REQUEST` and `CANCEL`. A trade can ask for nothing (a gift request isn't one: that's giving) or give nothing (a plain ask). It can't be empty on both sides.
- **Fit:** a trade that wouldn't fit someone's bag is refused before it's sent, with the bag that's full named (`FINN'S BAG IS FULL`).

### 5.3 The other player's reply

- **Their screen** gets the same window, turned round:
  - `FINN WOULD LIKE` (their things) and `AND GIVES` (mine);
  - with `ACCEPT`, `DECLINE` and `CHANGE IT` (Wyatt's pick).
- **CHANGE IT** lets them edit both sides and press `SEND BACK`. It returns to the first player as a counter-offer, with the same three buttons. Back and forth as often as they like.
- **ACCEPT** makes the swap at once, both ways, as one engine action (`trade`). It's checked again when it lands: reach, that every thing is still there, and bag room. If something changed, it's refused, with `THAT TRADE CAN'T HAPPEN NOW` to both.
- **DECLINE,** or the sender's CANCEL, closes it for both, with `MOM DECLINED` or `FINN TOOK IT BACK`.
- **One open trade per pair of players** at a time.
- **Costs and turns:** trading takes no action or Energy, like giving, and works in any phase where giving works.
- **A gone player's** open trades close.
- **Online:**
  - requests and replies are messages through the host (`tradeOffer`, `tradeReply`);
  - the swap is a host-ordered `act` like any other;
  - a window waits on the other player's screen without blocking them, as a small `TRADE FROM FINN` chip they open when they like.
- **Pass and play:**
  - the request shows straight away on the same screen, with `MOM, YOUR ANSWER` over it;
  - the device doesn't change hands for it.
- **Tests:**
  - reach;
  - counts;
  - a full bag refused before sending;
  - ACCEPT swaps both ways as one action;
  - a counter-offer;
  - a changed bag refused at ACCEPT;
  - one open trade per pair;
  - a gone player's trades closing;
  - online messages.

## 6. Shadow Puppets: one shape from everyone's hands

- **What changes:** every player's hands now cast onto **the same spot**, over each other, so the wall shows one dark shape made of everyone's shadows together. The puzzle is working out which hand shapes, laid over each other, make the target.
  - Today the parts sit apart at Tiers I and II, touch at III, and overlap at IV and V (`gap` in `BALANCE.coopGames.shadowPuppets.tiers`). This replaces `gap` at every Tier.
- **Right means the shape matches,** not the exact hands:
  - the wall's shadow is compared to the target pixel by pixel (both at the wall's resolution), and it's right when no more than [12] pixels differ;
  - any choice of hands that makes the same shape counts.
- **Making a target:** the maker picks one hand shape for each part, as now. It keeps only targets where every part changes the whole shape by at least [60] pixels (`shows`), so no hand is hidden under the others and unguessable.
- **The MAKE THIS card** shows the whole shape, solid.
- **The new ladder:**

| Tier | Hands each | Shapes to pick from | On the wall | Shapes to make | Time |
| --- | --- | --- | --- | --- | --- |
| I | 1 | 4 | all over each other, in the middle | [3] | [60] s |
| II | 1 | 8 | the same | [4] | [70] s |
| III | 2 | 8 | the same | [4] | [80] s |
| IV | 2 | 8 | the same; some parts turned (TURN turns a hand 90°) | [4] | [90] s |
| V | 2 | 8 | each part a little off the middle (its own small shift, shown as a faint dot where that hand's middle goes); turned parts | [5] | [100] s |

- **With 3 or 4 players** there are more parts in the one shape, up to [6]. The maker keeps the shape about [72] px wide at most, so it still fits the wall.
- **The bot** picks hands that make the shape.
- **The mock-up:** `97-shadow-stacked.png` (Tier II solved, and Tier IV with one hand still unturned; the note on the right shows Tier IV's four parts). It replaces `89-shadow.png` for this game.
- **Tests:**
  - a different set of hands that makes the same shape passes;
  - a shape one hand off fails;
  - every made target's parts each show by at least `shows`;
  - Tier V's shifts are seeded.

## 7. Skill points in co-op: each player's own wheel and own points

- **Points are each player's own:** `party.points` becomes `party.pointsBy` (by player) in a co-op hike. Single player keeps `party.points`.
  - A player spends only their own points, and only on their own hikers' Skill Trails (`validateAction` refuses another player's hiker's step, as it refuses their moves).
- **The level-up reel:** at a party level-up, each player spins their own reel, one after another in player order, each in their color. Online, each spins on their own device, at once.
  - **Their share** is their hikers ÷ the party's hikers, counting hikers still in the hike (Wyatt's pick).
  - **Points outcomes** are the usual band's values × their share, rounded up, so never 0.
  - **The least** for the level (58, §12.1: the level, up to 5) is scaled the same way and rounded up.
  - **Bonus points from a hiker's own effect** (Wise III, `levelRollBonus` in `effects.ts`) go to that hiker's player, unscaled.
  - **The two specials:** bonus XP goes on the shared bar at the usual share × their share. A free trinket goes to one of their own hikers.
  - Example: 2 players with 2 hikers each, at level 5 (least 5): each player's reel gives at least 3 (5 × ½, rounded up), so 6 between them where single player gets 5. Rounding up is on purpose (Claude's call).
- **Respec** (points back from a hiker's trees) returns them to that hiker's player.
- **Pass and play:** the reels spin one after another on the device, with the player's name over each. No PASS THE DEVICE box, since everyone's watching.
- **Skill Trails windows** show `YOUR POINTS: 3` (the player's own) in place of the party's, and another player's hiker's trees are view-only, with `MOM'S HIKER` on them.
- **Older co-op saves:** their party points split by the same share when loaded, rounded down, with the rest to player 1. `SAVE_VERSION` goes up.
- **Tests:**
  - shares by hikers;
  - rounding up;
  - the least;
  - spending only on your own hikers;
  - respec to the owner;
  - a hiker's bonus points to their own player;
  - an older save's split;
  - single player unchanged.

## 8. Build-a-Tent: the flashlight shows the pieces

- **Today** the flashlight's beam shows only faint outlines of the hedges, never the pieces (89, §4.1).
- **Now its beam also shows the tent pieces** it falls on, drawn as a lantern shows them, for as long as the beam is on them.
  - Buttons and paths still show only once a lantern has been there.
  - A piece the beam has shown stays as a faint outline for [3] s after the beam leaves.
- **Tests:** a piece in the beam shows, a piece behind the beam's reach doesn't, and the outline fades after 3 s.

## 9. Lost in the Maze: turned views, each hiker's own finds, and a wild one

Mock-up: `97-maze-turned.png` (Wyatt's view as it is, Mom's turned a quarter; the fountain and statue are the same places).

- **Each player's view is turned:** player 1 sees the maze as it is, and players 2, 3 and 4 see it turned a quarter, a half and three quarters (seeded, so who gets which changes each time). So "top left" means something different on each screen. The landmarks are where they are, so they become the way to explain where you are.
  - **Walking** is by your own screen: up is up on your screen.
  - **Hollers** come from the right place on each screen.
  - **The fog and the clear circle** don't change.
- **Each hiker's finds:**
  - every hiker in the game has [1] find at Tiers I and II, and [2] from Tier III, in their own color: a small lantern, a hat or a map piece, whichever shape, in their color;
  - finds are spread through the maze, away from their own hiker's gate;
  - only that hiker can pick theirs up, by walking onto it;
  - finds glow through the fog on every screen (Claude's call), so players can tell each other where they are: "yours is by the statue".
- **The wild find:** one in every maze (two with 4 players), drawn in the palest green with a sparkle. Any hiker can pick it up, and it counts as one of their own.
- **Meeting only counts** once every hiker has all their finds. Until then, meeting doesn't end it.
  - The bar shows each player's finds as small marks in their color.
- **Pass:** everyone has their finds, and everyone meets, before dark.
- **Bot:** goes for its finds, then the meeting.
- **Online:** picking up is the host's to settle, as meeting is.
- **Tests:**
  - each player's view turns by seat;
  - walking keys move by the screen;
  - a hiker can't pick up another's find;
  - a wild find counts for whoever takes it;
  - meeting without all finds doesn't pass.

## 10. Order and checks (in the UPDATE file)

One PR each:

1. `map-late`, with §2's recap fix;
2. `done-continue`;
3. `practice-watch`;
4. `trades`;
5. `shadow-stacked`;
6. `coop-points`;
7. `tent-and-maze` (§8 and §9).

Before each PR: lint, `tsc -b`, `npm test`.

## 11. Claude's calls

- **Late map:** the give-up goes to 15 s, a late land keeps drawing, and it switches by itself at the next phase if SHOW IT isn't pressed. A worker error retries once.
- **DONE's size and pulse;** CONTINUE becomes a real button.
- **Watching a practice** streams only while someone's watching, and the one practicing sees that they're watched.
- **Trades** take no action or Energy, there's one open trade per pair, and in pass and play they don't hand the device over.
- **Shadow Puppets** passes on a shape that's within 12 pixels, whatever hands made it. Tier V has small shifts instead of swapping spots.
- **Points shares round up,** so a co-op party gets a little more than single player at some levels. Older saves split rounding down.
- **The flashlight's outlines** of pieces linger for 3 s.
- **Lost in the Maze:** 1 find each at Tiers I–II and 2 from III, one wild find (two with 4 players), finds that glow through the fog, and views turned by seat.

## Files in this package for this spec

- `docs/design/97-co-op-changes.md` (this file) and `docs/design/97-game-text.md`.
- `docs/mockups/dec25/97-done-big.png`, `97-continue.png`, `97-continue-waiting.png`, `97-practice-ready.png`, `97-practice-watching.png`, `97-trade-window.png`, `97-trade-reply.png`, `97-shadow-stacked.png`, `97-maze-turned.png`.
- `docs/mockups/dec25/mock97/`: what drew them (reference only).
