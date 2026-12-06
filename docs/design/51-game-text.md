# New: Dec 6 evening

The words for the December 6 evening update (`51-past-hikes-pop-up-shops-and-trail-signs.md`). These are Claude's first drafts. Edit them like the other tabs; Claude Code builds with whatever is here. `{n}`, `{day}` and the like are filled in by the game.

## Past Hikes (the Gallery)

| Where | Text | ID |
| --- | --- | --- |
| Gallery chooser, the fourth tile | Past Hikes | `gallery:past:name` |
| Its line | Every hike this pass finished, with its score board. | `gallery:past:line` |
| Window kicker · title | GALLERY · {pass} · Past Hikes | `gallery:past:title` |
| A hike's result | SUMMIT REACHED · HIKE ABANDONED | `gallery:past:result` |
| A hike's line | {DIFFICULTY} · {n} DAYS · {biome} → {biome} → {biome} | `gallery:past:line2` |
| The board's subtitle | {PEAK} · DAY {n} · {DATE} | `gallery:past:sub` |
| Under the board | Saved the moment the hike ended. | `gallery:past:saved` |
| Button | ▶ WATCH THE SUMMIT AGAIN | `gallery:past:watch` |
| Button, on an abandoned hike | ▶ WATCH THE END AGAIN | `gallery:past:watchOver` |
| Older device records, header | ON THIS DEVICE, FROM BEFORE PAST HIKES | `gallery:past:older` |
| Empty | No finished hikes yet. Reach the summit, and it'll be here. | `gallery:past:empty` |

## The end screen's safe board (if the summit screen ever fails)

| Where | Text | ID |
| --- | --- | --- |
| Title | SUMMIT REACHED · HIKE ABANDONED (the same as the real screen) | `summit:safe:title` |
| Note | The summit's animation hit a snag, so here's your score. It's saved in Gallery → Past Hikes. | `summit:safe:note` |
| Buttons | NEW HIKE · MAIN MENU (TRY AGAIN · MAIN MENU when abandoned) | `summit:safe:buttons` |

## The Merchant's pop-ups

Each ranger's pop-up name, and their greeting there (in their station voice).

| Ranger | Pop-up name | Greeting | ID |
| --- | --- | --- | --- |
| Finn | Fancy Finn’s Pop-Up | A pop-up! Out here! \*wiggle\* Only the fanciest for the trail! | `popup:finn` |
| Ellie (Chef Bear) | Chef Bear’s Grill-to-Go | Fresh off the grill! Mostly fresh. Some grill. | `popup:chefBear` |
| Wink | Sleepy Wink’s Nap Stop | Mmm… you woke me. Buy something soft. Then let me sleep. | `popup:wink` |
| The Businessman | Serious Businessman’s Satellite Office | I’ve opened a satellite office. Very serious. Very portable. | `popup:businessman` |
| Rocco (Boutique) | Rocco’s “Borrowed” Pop-Up | Don’t ask where it came from. It came from the trail. | `popup:roccoBoutique` |
| Rocco (Resale) | Rocco’s Random Pop-Up | Mystery goods! Even I don’t know what’s in them! | `popup:roccoResale` |
| Dr. Sckhunk | Dr. Sckhunk’s Trailside Clinic | Trailside checkup! Say ahh. Now buy a bandage. | `popup:drSckhunk` |
| Hoomhen Bean | Bea-R-E-I Trail Outpost | Outpost open, hoomhen. Normal hoomhen stuff. Out here. | `popup:bearEI` |
| Bearry | Bearnes and Nobles Book Cart | Quiet, please. The book cart is open. | `popup:bearnes` |

| Where | Text | ID |
| --- | --- | --- |
| Sign's small line | TRAIL POP-UP · {SPECIALTY} | `popup:sign:sub` |
| Specialties | FASHION · FOOD · COMFORT · BUSINESS · “FOUND” GOODS · MYSTERIES · MEDICINE · HIKING GEAR · BOOKS | `popup:sign:specialty` |
| Days tag | HERE THROUGH DAY {day} · THEN IT PACKS UP | `popup:days` |
| Days tag, its last day | LAST DAY HERE · PACKS UP TONIGHT | `popup:lastDay` |
| Tile tooltip | Merchant: {pop-up name} · {RANGER} · HERE THROUGH DAY {day} | `popup:tip` |
| Footer | Click a tag to buy. Anyone on this tile can shop here. | `popup:foot` |
| Tab chips | ALL {n} · ITEMS {n} · BLUEPRINTS {n} · BUNDLES {n} | `popup:tabs` |
| Above the biome's tier, on a tag | TIER {n} ↑ | `shop:above` |
| Its tooltip | Above this biome’s tier. | `shop:aboveTip` |
| Trail log, it packs up | {pop-up name} packed up for the day. It’ll pop up somewhere else tomorrow. | `log:popup:gone` |
| Trail log, it pops up | {pop-up name} popped up on the trail! | `log:popup:new` |

## The Traveling Trader

| Where | Text | ID |
| --- | --- | --- |
| Sign | TRAVELING TRADER · SWAPS ONLY · NO CAPS · {n} TRADES TODAY | `trader:sign` |
| Greeting | Something of yours for something of mine. Fair’s fair. | `trader:greet` |
| A trade's header | TRADE {n} | `trader:trade` |
| What it wants | ANY 1 TOOL · ANY 1 FOOD · ANY 1 CLOTHES | `trader:wants` |
| Where from | FROM A BAG · BAG OR WORN | `trader:from` |
| Button | PICK WHAT TO GIVE | `trader:pick` |
| Button, after picking | GIVE {your item} FOR {their item} | `trader:give` |
| Done | {NAME} TRADED · stamp: TRADED | `trader:done` |
| Footer | Pick a trade, then the item you’ll give. Each trade happens once. No caps here. | `trader:foot` |
| Tile tooltip | Traveling Trader · {n} OF 3 TRADES LEFT | `trader:tip` |
| All traded | The Trader’s all traded out. | `trader:empty` |

## The Trail Sign

| Where | Text | ID |
| --- | --- | --- |
| Its description (the doc’s) | Trail Sign: reveals the challenges on certain tiles, visible only while a hiker stands on it. | `space:trailSign:tip` |
| Banner, title | TRAIL SIGN | `space:trailSign:banner` |
| Banner, line | {n} CHALLENGES SHOWN WHILE A HIKER STANDS HERE (1: 1 CHALLENGE SHOWN…) | `space:trailSign:line` |
| Folded tag | {n} SHOWN | `space:trailSign:tag` |
| A shown tile's tooltip, second line | SHOWN BY THE TRAIL SIGN | `space:trailSign:shownTip` |

## The Overlook

| Where | Text | ID |
| --- | --- | --- |
| Its description (the doc’s) | Overlook: reveals every tile connected to it. | `space:overlook:tip` |
| Trail log | {Name} looked out from the Overlook: {n} tiles revealed. | `log:overlook` |
