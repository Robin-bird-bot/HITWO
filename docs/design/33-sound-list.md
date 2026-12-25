# Sound

Every sound the game needs: where it plays, what it sounds like, and whether it's made. **455 sounds** (603 files, counting variations; Dec 25): **419 made**, **18 placeholders** (made, but a real recording would be better), **13 that need a recording**, and **5 already in the game's code** (the packing machines). Listen to all of them on the sound board: https://claude.ai/artifact/RyKcF15ft8Yyi49ZudQVLH

## How the sound works
- **Two families, like the art.** The trail side (menus, cards, the map) sounds organic: wood clicks, marimba, kalimba, paper, cloth. The TrailMate side (items, the packing machine, minigames) uses soft device bleeps.
- **Five volume groups:** Interface, Sound effects, Minigames, Ambience and Music. Settings gets a slider for Master, Music, Ambience and Sound effects (Interface and Minigames follow Sound effects).
- **Variations:** sounds that repeat a lot (footsteps, card deals, clicks) have 2 to 4 versions, picked at random, never the same one twice in a row, with a tiny random pitch change.
- **Ambience** is a loop per biome and time of day, plus layers for weather, rivers and fire, plus one-shots (birds, a woodpecker, an owl) scattered now and then.
- **Footsteps** follow the trail line (dirt, gravel, paved, steep, mud), snow while it snows, and the hiker's kind (boots, paws, plush).

## What I still need from Wyatt
Pixabay or Freesound (CC0) is perfect. I'll trim, level and convert them.
- **Animals (night events):** a fox scream. (Coyotes, hyenas and raccoons are made from Wyatt's Dec 21 recordings.)
- **Generic voices:** a man and a woman (a happy cheer, an "oof", a yawn), a dog (a happy bark, a whimper, a yawn) and a cat (a happy meow or trill, a hiss or yowl, a yawn). The plush voices are made (squeaky toys).
- **Optional nature one-shots:** an owl hooting, a single frog croak, a wolf howl, a few clear birdcalls, a small stream. These would replace the made placeholders.

Already in: the bear growl, leopard, eagle, chant, beer, laugh and hiccup, and nine nature recordings (all six biome beds, rain, wind and thunder). Credits are in rec/CREDITS.md.

## The list

### Menus and windows

| Sound | When it plays | What it sounds like | Status |
| --- | --- | --- | --- |
| `ui.hover` (2 versions) | The pointer moves onto a button (buttons only, not cards or tiles). | A tiny, soft wooden tick. | Made |
| `ui.click` (3 versions) | Any button or menu item is pressed. | A short wooden click, like a pencil tapped on a desk. | Made |
| `ui.confirm` | OK, Done, Take, Buy: a choice is made. | Two marimba notes going up (C, then G). | Made |
| `ui.cancel` | Cancel, Back, closing a choice without picking. | Two soft marimba notes going down. | Made |
| `ui.error` | Something can't be done (not enough caps, can't move there). | A muffled low double "bonk", a little out of tune. | Made |
| `ui.windowOpen` | A window opens (scavenge, crafting, the station counter, traits, the infoboard). | A poster unrolling: a quick paper swish up and a soft thump. | Made |
| `ui.windowClose` | A window closes. | The same paper swish going down, ending in a light tap. | Made |
| `ui.tab` (2 versions) | Switching tabs in a window. | A quick paper flick. | Made |
| `ui.toggleOn` | A setting is switched on. | A switch clicking up: two quick clicks, the second higher. | Made |
| `ui.toggleOff` | A setting is switched off. | The same clicks going down. | Made |
| `ui.slider` | Dragging a slider (it also plays at the new volume, so you hear the level). | A small tick per step. | Made |
| `ui.toast` | A note pops up (a trait worked, "Family Cookbook: no Energy"). | One kalimba note and its fifth, light. | Made |
| `ui.dragPick` | Picking up something to drag (a resource, an item, a hiker on the map). | A soft lift: a tiny rising swish and a tick. | Made |
| `ui.dragDrop` | Dropping it somewhere it can go. | A soft place: a small thud and a tick. | Made |
| `ui.dragNo` | Dropping it somewhere it can't go (it slides back). | A soft, short buzz. | Made |
| `ui.endPhase` | The End Phase button. | A deeper wooden knock with a little chime on top. | Made |
| `ui.settings` | The settings or pause menu opens. | A drawer sliding open (soft wood scrape and click). | Made |

### Title and hiker select

| Sound | When it plays | What it sounds like | Status |
| --- | --- | --- | --- |
| `title.start` | New hike or Continue on the title screen. | A bright marimba run up, C-E-G-C, with a glockenspiel on the top note. | Made |
| `select.add` | A hiker joins the party on hiker select. | A card snap and two bright kalimba notes going up. | Made |
| `select.remove` | A hiker leaves the party. | A card slid back into the deck: a swish down. | Made |
| `select.flip` | Flipping a hiker card to see the back. | A card flip: a snap and a short swish. | Made |
| `select.sort` | Sorting the hiker cards (the ribbons). | A short shuffle of cards. | Made |
| `select.go` | Let's go: the party is picked, on to packing. | Boots stomping twice and a rising whistle-like glock. | Made |

### Cards

| Sound | When it plays | What it sounds like | Status |
| --- | --- | --- | --- |
| `card.deal` (4 versions) | Each card dealt (scavenge, crafting, challenge, level-up choices). | A quick card swish that lands with a tiny tap. | Made |
| `card.flip` (3 versions) | A card turns face up. | A crisp snap. | Made |
| `card.hover` | The pointer moves onto a face-down card (it lifts a little). | A very soft paper brush. | Made |
| `card.take` (2 versions) | A card is taken (a resource or item goes to the bag). | A swish up and a round pop. | Made |
| `card.discard` | Cards that weren't taken slide away. | A swish going down. | Made |
| `card.shuffle` | A deck is shuffled (a reroll, a new deal). | A riffle: a run of tiny card clicks that speeds up. | Made |
| `card.rare` | A rare card shows (a glow on a face-down card, a Tier II+ item). | A glassy shimmer that rises. | Made |
| `card.challenge` | A challenge card slides in from the top, flips and zooms in. Not played since the Dec 4 card reveal, whose stings (`reveal.*`, 47 section 3.3) replace it. | A longer slide, a thump as it lands, then a flip snap. | Made |

### Phase 12 UI

| Sound | When it plays | What it sounds like | Status |
| --- | --- | --- | --- |
| `ui.frameOpen` | A hiker frame opens to show traits, conditions and gear. | A paper tag unfolding: a soft flap and a wooden tick. | Made |
| `ui.frameClose` | A hiker frame folds back up. | The same flap, shorter, ending a step lower. | Made |
| `ui.wheelOpen` | The action wheel pops open above the selected hiker. | A soft puff, then seven tiny wooden pops going up, one per button. | Made |
| `ui.wheelClose` | The action wheel closes. | The pops going back down, quicker and softer. | Made |
| `ui.star` | A recipe or a resource is starred as a favorite. | A bright kalimba ding-ding, going up. | Made |
| `ui.unstar` | A favorite is unstarred. | One soft, lower kalimba note. | Made |
| `book.page` (2 versions) | The recipe book turns to another tab. | A page turning: a soft paper sweep with a little crackle. | Made |
| `craft.slot` (2 versions) | A resource lands in a workbench slot (the game raises the pitch a step for each slot). | A short wooden clack with a soft thud under it. | Made |
| `craft.ghost` | A slot the recipe needs but the hiker is missing. | A hollow, muted knock. | Made |
| `craft.clear` | The workbench is cleared (Clear, or picking another recipe). | A quick wooden rattle sliding down. | Made |
| `craft.ready` | Every slot is filled: the recipe can be crafted. | Two small glockenspiel notes, a fifth apart. | Made |
| `scav.brush.forest` (3 versions) | Brushing leaves off a scavenge card (the brush reveal) on a Forest card; repeats while dragging. Also **Leaf Search:** a leaf is picked up (and, softer, a leaf drifts down). Also **Pile Jump:** softer, with the landing in the pile. Also **Leaf Raker:** softer, with the rake catching leaves. | A dry leaf rustle. | Made |
| `scav.brush.river` (3 versions) | Brushing water and pebbles off a River card. Also **Beach Glass:** a stone is picked up. | A small water swish with a pebble click. | Made |
| `scav.brush.wildlife` (3 versions) | Brushing tall grass aside on a Wildlife card. | A grassy swish. | Made |
| `scav.brush.mountain` (3 versions) | Brushing gravel off a Mountain card. | A gravelly scrape. | Made |
| `scav.uncover` | A covered card is fully brushed clear and pops up. | A puff, then a little rising sparkle. | Made |
| `trans.irisIn` | The spotlight transition closes in on a point (a click, a tile, a button). | A soft, falling whoosh that tightens, ending in a small low thump as it goes dark. | Made |
| `trans.irisOut` | The spotlight transition opens on the new scene. | A rising, airy whoosh with a light shimmer at the top. | Made |
| `trans.sign` | Checking in: the station's name sign swings down onto the black screen. | A short wooden creak and a solid thunk as the sign lands. | Made |
| `trans.wipe` | The clock wipe from the station sign into the station (and any other wipe). | A soft tick, then an airy sweep that rises as the wipe goes round. | Made |
| `camp.nightRoll` | The night recap: the night number rolls over to the next one, like a flip clock. | A quick flutter of flip-clock clacks slowing down, then a soft glockenspiel note as it lands. | Made |
| `xp.fill` (loop) | The night recap: the party XP bar fills smoothly (a loop; the game raises its pitch as the bar fills, from rate 1 to [1.6]). | A soft, airy shimmer: two high sine tones with a gentle flutter and a little breath. | Made |
| `ui.allActed` | Every hiker has acted: the big next-day button pops up. | Two warm kalimba notes going up, like "all done". | Made |
| `ui.tmHum` (loop) | Quietly under every TrailMate screen: the loading screens, minigame previews, and the TrailMate looks for crafting and packing. | A low computer hum (Wyatt's recording, an 18 s loop). From Pixabay (soul_serenity_sounds), Pixabay Content License. | Made |
| `load.jump` | The little hiker jumps on the loading screen (runner and jumper). | A soft TrailMate boop sliding up. | Made |
| `title.logo` | The title logo drops in on the title screen. | A heavy wooden thunk and a puff of leaves. | Made |
| `card.reveal.uncommon` | A card flips face up and is uncommon (slot-machine style: one more chime per rarity step). Common cards just snap. | 2 quick bell chimes going up. | Made |
| `card.reveal.rare` | A card flips face up and is rare (slot-machine style: one more chime per rarity step). Common cards just snap. | 3 quick bell chimes going up. | Made |
| `card.reveal.veryRare` | A card flips face up and is very rare (slot-machine style: one more chime per rarity step). Common cards just snap. | 4 quick bell chimes going up. | Made |
| `card.reveal.legendary` | A card flips face up and is legendary (slot-machine style: one more chime per rarity step). Common cards just snap. | 5 quick bell chimes going up, over a low bell boom. | Made |
| `card.reveal.mythic` | A card flips face up and is mythic (slot-machine style: one more chime per rarity step). Common cards just snap. | 6 quick bell chimes going up, over a low bell boom. | Made |
| `card.wanted` | A revealed card is a resource a starred recipe still needs. | Two quick bright pings, like a metal detector finding something. | Made |

### Resources and caps

| Sound | When it plays | What it sounds like | Status |
| --- | --- | --- | --- |
| `res.food` (2 versions) | Getting a Food resource (berries, mushrooms, fish). | A soft round pluck. | Made |
| `res.building` (2 versions) | Getting a Building resource (sticks, stone, logs). | Two quick wood knocks. | Made |
| `res.fiber` (2 versions) | Getting a Fiber resource (grass, bark, wool). | A soft rustle. | Made |
| `res.fire` | Getting a Fire resource (tinder, pinecones, sap). | A match flick: a scratch and a little whoosh. | Made |
| `res.trinket` (2 versions) | Getting a Trinket resource (shells, feathers, shiny things). | A small glass ting. | Made |
| `res.caps` (2 versions) | Getting acorn caps (the money). | Little wooden clicks, like caps dropping into a pouch. | Made |
| `res.capsSpend` | Spending caps (buying, the infoboard). | The pouch shaken: a clatter of caps. | Made |
| `res.lose` | Losing resources (a punishment, a night event). | A soft puff going down. | Made |
| `res.bundleBurst` | Packing: the bundles burst into resources when the hike starts. | A cluster of pops. | Made |

### Items

| Sound | When it plays | What it sounds like | Status |
| --- | --- | --- | --- |
| `item.new` | An item card goes into a bag. | The TrailMate wakes: two quick soft bleeps going up. | Made |
| `item.equip` (2 versions) | Putting on clothes. | A cloth rustle and a light zip. | Made |
| `item.unequip` | Taking clothes off. | A shorter cloth rustle. | Made |
| `item.use` (2 versions) | Using a tool (a Shovel, the Binoculars, a Swiss Army Knife). | A small metal clink. | Made |
| `item.ledDown` | A use is spent: one LED on the card goes dark. | A TrailMate blip going down, with a flicker. | Made |
| `item.break` | An item is used up or breaks. | A crunch and a snap. | Made |
| `item.eat` (3 versions) | Eating a bite of food. | Two quick munches (Wyatt's recording, cut three ways). From Pixabay (freesound_community), Pixabay Content License. | Made |
| `item.drink` (3 versions) | Taking a sip of a drink. | A slurp and swallow, a sip, a sip (Wyatt's files, Phase 12g; they replaced the two made blips). From Pixabay (freesound_community), Pixabay Content License. | Made |
| `item.drop` | Dropping an item on the ground. | A thud on dirt. | Made |
| `item.give` | Giving an item or resource to another hiker. | A quick hand-off swish. | Made |
| `present.wrap` | Wrapping a present (holiday hikers). | Paper crinkling. | Made |
| `present.open` | Opening a present. | Paper ripping, then a little sparkle. | Made |

### Stats, conditions and XP

| Sound | When it plays | What it sounds like | Status |
| --- | --- | --- | --- |
| `stat.energyUp` | Energy goes up (sleep, a drink). | Two light, rising chimes. | Made |
| `stat.appetiteUp` | Appetite goes up (food). | Two warm, low marimba notes. | Made |
| `stat.moraleUp` | Morale goes up. | A quick sparkly kalimba run up. | Made |
| `stat.down` | Any stat goes down (paying a cost). | A soft blip going down. | Made |
| `stat.low` | A stat drops below its warning line (Tired, Hungry, Sad). | Two low, soft heartbeat thumps. | Made |
| `cond.good` | Getting a good condition (Lucky, Energized, Refreshed). | A short sparkle. | Made |
| `cond.bad` | Getting a bad condition (Unlucky, Bleeding, Crippled, Buzzed). | A muffled, slightly sour low chord. | Made |
| `cond.cured` | A bad condition goes away. | A gentle chime, like something let go. | Made |
| `injury` | Not played since Dec 10: `hurt.crack` and a voice took its place (59, section 1). | A dull thud and a low "dum". | Made |
| `healed` | An injury heals. | A warm, soft major chord. | Made |
| `passedOut` | A hiker passes out: [0.3 s] after the crack and the groan or oof (59, section 1). | A slow whoosh going down and a body falling on grass. | Made |
| `hurt.crack` | A hiker is hurt, passes out, or fills a party injury slot (Black Diamond): with the injury flash's strip, or at once with the flash off (59, section 1). | A bone crack (Wyatt's recording, cut and leveled near −21 LUFS). | Made |
| `hurt.grunt` (29 versions) | A person (man or woman) is hurt: [0.05 s] after the crack. Dogs, cats and plush keep their `voice.*.oof`. | A short hurt grunt (Wyatt's recording, cut and leveled near −24 LUFS like the oofs). | Made |
| `hurt.groan` (4 versions) | A person passes out or is knocked out: [0.05 s] after the crack, before the `passedOut` sting. | A long, falling groan (Wyatt's recording, cut and leveled near −24 LUFS). | Made |
| `xp.gain` | XP is added (it counts up). | Tiny TrailMate bleeps, one per point. | Made |
| `levelUp` | The party levels up. | A short jingle: marimba and glockenspiel climbing to a bright chord, with a soft cymbal swell. | Made |
| `trait.learn` | Learning a step on a skill trail. | A rubber stamp and a chime. | Made |
| `trait.levelStep` (3 versions) | Raising a leveled step (Game Sight, free crafting): level 2, 3, 4. | A chime that climbs one note higher each level. | Made |
| `trait.proc` | A trait works ("Family Cookbook: no Energy"). | A tiny sparkle. | Made |

### Map and moving

| Sound | When it plays | What it sounds like | Status |
| --- | --- | --- | --- |
| `foot.dirt` (4 versions) | Each step on a normal trail line (people). | A boot on packed dirt: a soft heel-toe with a little grit. | Made |
| `foot.gravel` (4 versions) | Each step on a rough line. | A boot on gravel: a crunchier, longer step. | Made |
| `foot.paved` (4 versions) | Each step on a paved line. | A boot on stone: a harder click and less grit. | Made |
| `foot.steep` (3 versions) | Each step on a steep line. | A heavier step that scrapes a little as the boot slips. | Made |
| `foot.mud` (3 versions) | Each step on a muddy line. | A squelch: a wet suck as the boot pulls out. | Made |
| `foot.snow` (4 versions) | Each step while it snows (replaces the line's step). | A soft snow crunch with a tiny squeak. | Made |
| `foot.paw` (3 versions) | Each step for the dogs and cats (soft ground). | A light, quick paw pat. | Made |
| `foot.pawHard` (3 versions) | Dog steps on paved lines and rock. | A paw pat with tiny claw clicks. | Made |
| `foot.plush` (3 versions) | Each step for plush hikers. | A soft, squishy "fwump". | Made |
| `map.select` | Picking a hiker on the map (clicking their icon). | Picking up a wooden game piece. | Made |
| `map.arrive` | A hiker reaches a tile and stops. | A game piece set down on a board. | Made |
| `map.reveal` | New tiles are revealed (the fog lifts). | An airy whoosh with a faint shimmer. | Made |
| `map.challengeLand` | A hiker steps onto a challenge tile (just before the card slides in). | A low drum hit and a short rising string-like swell. | Made |
| `map.checkpoint` | The party reaches a checkpoint (a new section begins). | A ranger's handbell, ding-ding, and a warm chord. | Made |
| `map.pan` | The map pans by itself (to a found tile, to the next section). | A soft, long air whoosh. | Made |
| `map.pin` | A pin drops on the map (the infoboard's WHERE IS IT?). | A thumbtack pressed into cork. | Made |

### Spaces on the map

| Sound | When it plays | What it sounds like | Status |
| --- | --- | --- | --- |
| `space.trailSign` | Landing on a Trail Sign. | Knock-knock on a wooden post. | Made |
| `space.trailSign.reveal` | A hiker stands on a Trail Sign: its tiles light up (51, section 6). | The post's knock, then three little glockenspiel notes going up. | Made |
| `space.trailSign.pop` | Each tile the Trail Sign shows, as its icon bounces in (51, section 6), one after another. | A soft cork pop with a tiny bell on top, a step higher each time. (3 variations) | Made |
| `space.geoCache` | Landing on a Geocache. | A metal detector: TrailMate beeps that speed up, then a found chime. | Made |
| `space.campsite` | Landing on a Campsite. | A fire catching, and a warm guitar-like chord. | Made |
| `space.overlook` | Landing on an Overlook. | A gust of wind and a wide, airy chord that swells. | Made |
| `space.narrowPath` | Landing on a Narrow Path. | Careful steps and a few pebbles falling away. | Made |
| `space.mystery` | Landing on a Mystery space. | A mysterious glassy shimmer (whole-tone notes). | Made |
| `space.choice` | Landing on a Choice space (pick one of two). | A marimba question: up, then hanging. | Made |
| `space.opportunity` | Landing on an opportunity (when they come back). | A bright "oh!": two quick glockenspiel notes. | Made |

### Actions

| Sound | When it plays | What it sounds like | Status |
| --- | --- | --- | --- |
| `act.scavenge.forest` | Scavenging on a Forest node (as the cards are dealt). | Rummaging in bushes: leaves rustling and a twig snapping. | Made |
| `act.scavenge.river` | Scavenging on a River node. | Hands in a stream: a splash and pebbles. | Made |
| `act.scavenge.wildlife` | Scavenging on a Wildlife node. | Rustling in tall grass with a little critter squeak. | Made |
| `act.scavenge.mountain` | Scavenging on a Mountain node. | Turning over rocks: a stony scrape and a clack. | Made |
| `act.tend` | Tending a node (raising Abundance). | Patting soil and a soft rustle. | Made |
| `act.craft.tool` | Crafting a tool. | Three hammer taps on wood and metal. | Made |
| `act.craft.clothes` | Crafting clothes. | Sewing: three quick needle pulls. | Made |
| `act.craft.food` | Crafting food. | Chopping on a board, then a sizzle. | Made |
| `act.craft.shelter` | Crafting a shelter. | Tent stakes hammered in and fabric pulled tight. | Made |
| `act.craft.trinket` | Crafting a trinket. | Tinkering: small clicks and a tiny chime. | Made |
| `act.craftDone` | The crafted item is picked and made. | A little success jingle, half marimba, half TrailMate. | Made |
| `act.sleep` | Sleep is picked for the night. | A sleeping bag zip, then three slow lullaby notes. | Made |
| `act.keepWatch` | Keep Watch is picked. | A lantern clicking on and a low hum. | Made |
| `act.sitByFire` | Sit by the Fire is picked. | A log dropped on a fire and a burst of crackle. | Made |
| `act.shelterUp` | Setting up a shelter. | A long tent zip and two stake taps. | Made |
| `act.shelterDown` | Packing up a shelter. | A zip and fabric being rolled up. | Made |
| `act.teach` | Teaching a blueprint to another hiker. | A page turning and a chime. | Made |
| `act.returnToNature` | Returning a resource to nature. | A leafy rustle and a soft, low chime. | Made |
| `act.carry` | Picking up a hiker to carry them. | A cloth rustle and an effort thump. | Made |
| `act.abandon` | A hiker leaves the party. | Two slow, sad marimba notes. | Made |

### Day and night

| Sound | When it plays | What it sounds like | Status |
| --- | --- | --- | --- |
| `day.morning` | Morning begins (with the new day banner). | A sunrise: a soft rising swell, a glockenspiel twinkle and a bird. | Made |
| `day.afternoon` | Afternoon begins. | Two light, warm notes. | Made |
| `day.night` | Night falls. | A low, soft chime and a swell of crickets. | Made |

### Weather

| Sound | When it plays | What it sounds like | Status |
| --- | --- | --- | --- |
| `weather.rain` | The weather turns to rain (with the weather change screen). | Rain starting: patters growing into a shower. | Made |
| `weather.thunder` (3 versions) | Now and then while it rains (random, rare). | Thunder: a close crack and rumble, and two farther rolls. From Pixabay (soundreality), Pixabay Content License. | Made |
| `weather.snow` | The weather turns to snow. | A hush: soft wind and a few glassy, high notes. | Made |
| `weather.wind` | The weather turns windy. | A big gust that whistles through trees. | Made |
| `weather.heatwave` | A heatwave begins. | Cicadas buzzing up in a long swell. | Made |
| `weather.clear` | The weather clears up. | Birdsong coming back: two bright chirps. | Made |

### Ranger Station

| Sound | When it plays | What it sounds like | Status |
| --- | --- | --- | --- |
| `station.enter` | Entering the Ranger Station. | A shop door bell jingling and the door creaking shut. | Made |
| `station.radio` (loop) | The station radio, quietly in the background while it's on (a loop; on when you arrive). Click the radio to turn it off and on. | A goofy voice babbling on an old radio: narrow, a little crunchy, with hiss and crackle (Wyatt's "blablabla" recording, a 30 s loop). From Pixabay (freesound_community), Pixabay Content License. | Made |
| `station.radioOn` | Clicking the radio on. | A knob click and a short sweep of static finding the station. | Made |
| `station.radioOff` | Clicking the radio off. | A knob click and the sound dropping out with a little "bloop". | Made |
| `station.jukeboxOn` | Clicking the jukebox on (the music starts after it). | A coin clinking in, the jukebox mechanism whirring, the arm dropping, and a little record crackle. | Made |
| `station.jukeboxOff` | Clicking the jukebox off (the music fades out with it). | The record slowing to a stop ("wow-w-w") and the arm lifting off. | Made |
| `talk.finn` | Finn (Fancy Finn's Fashion Franchise): while their words type out, one blip every 2 letters (not spaces or punctuation), its pitch jittered ±[4%]. | A bright, posh little "pip" that lifts at the end. | Made |
| `talk.ellie` | Chef Bear Ellie: while their words type out, one blip every 2 letters (not spaces or punctuation), its pitch jittered ±[4%]. | A warm, round, friendly "bup" with a little wobble. | Made |
| `talk.wink` | Sleepy Wink (also types slowly): while their words type out, one blip every 2 letters (not spaces or punctuation), its pitch jittered ±[4%]. | A soft, low, breathy "mmh", like talking half asleep. | Made |
| `talk.business` | The Serious Businessman: while their words type out, one blip every 2 letters (not spaces or punctuation), its pitch jittered ±[4%]. | A flat, clipped monotone beep. | Made |
| `talk.rocco` | Rocco the raccoon (both of his stations): while their words type out, one blip every 2 letters (not spaces or punctuation), its pitch jittered ±[4%]. | A quick, squeaky chirp sliding up. | Made |
| `talk.sckhunk` | Dr. Sckhunk: while their words type out, one blip every 2 letters (not spaces or punctuation), its pitch jittered ±[4%]. | A nasal, reedy "nyeh". | Made |
| `talk.bear` | The bears (Hoomhen Bean; Bearry a little lower): while their words type out, one blip every 2 letters (not spaces or punctuation), its pitch jittered ±[4%]. | A deep, growly "hrm". | Made |
| `talk.trader` | Allen, the Traveling Trader: while their words type out, one blip every 2 letters (not spaces or punctuation), its pitch jittered ±[4%]. | A short, raspy crow "kaw" that drops at the end. | Made |
| `station.leave` | Leaving the station. | The door bell, shorter. | Made |
| `station.buy` | Buying something. | A cash register: "ka-ching". | Made |
| `station.sell` | Selling something. | Caps poured onto the counter. | Made |
| `station.trade` | Trading an item. | A paper slid across the counter and stamped. | Made |
| `station.ask` | Asking the ranger what's ahead (the radio). | Radio static and a beep. | Made |
| `station.rest` | Rest and Go. | A chair creak and a content sigh of a chord. | Made |
| `station.workbench` | Using the Workbench. | A wood plane stroke and a tap. | Made |

### Wonders, skill trails and the infoboard

| Sound | When it plays | What it sounds like | Status |
| --- | --- | --- | --- |
| `wonder.open` | A Wonder's window opens. | An awe chord swelling, like light breaking through. | Made |
| `wonder.done` | A Wonder is accomplished. | A short fanfare on glockenspiel and marimba. | Made |
| `trails.open` | The skill trails window opens. | A trail map unfolding. | Made |
| `infoboard.open` | The Trail Infoboard opens. | A knock on a wooden board and paper fluttering. | Made |
| `infoboard.clink` | The infoboard's acorn flies and the caps are paid ("the clink"). | A single bright cap clink. | Made |
| `infoboard.shake` | Not enough caps: the box shakes. | A few rattly clicks. | Made |

### Challenges and minigames (shared)

| Sound | When it plays | What it sounds like | Status |
| --- | --- | --- | --- |
| `chal.prepareSlot` | Putting a resource or item into a Prepare slot. | A solid "clunk" into a slot. | Made |
| `chal.prepareRemove` | Taking it back out. | A lighter "clunk" going up. | Made |
| `chal.start` | Play: the party GPS powers on for the minigame. | The TrailMate starting up: a rising sweep and two bleeps. | Made |
| `mg.count` | Each number of the 3-2-1 countdown. | A TrailMate beep. | Made |
| `mg.go` | GO! | A higher, longer beep. | Made |
| `mg.turn` | The next hiker's turn. | A quick two-tone swap blip. | Made |
| `mg.point` (3 versions) | Something right (a dodge, a catch, a match, a locked bearing). Also **Leaf Raker:** softly, a leaf onto the tarp. | A bright bleep up. | Made |
| `mg.wrong` | Something wrong (a wrong key, a miss). | A low double bleep. | Made |
| `mg.heartLost` | A heart (or a try) is lost. Also **Pile Jump** and **Cliff Dive:** a branch, rock, bird or gull hits the hiker. | A crunchy TrailMate hit going down. | Made |
| `mg.heartGained` | A heart is gained (Bandages). | A warm bleep arpeggio up. | Made |
| `mg.tick` (5 versions) | The last 5 seconds on a clock (one per second, getting higher). | A clock tick from the device. | Made |
| `mg.timeUp` | Time runs out. | A low buzzer. | Made |
| `mg.hikerPassed` | One hiker passes their part. | Three quick notes up. | Made |
| `mg.hikerFailed` | One hiker fails their part. | Three notes down. | Made |
| `mg.passed` | Challenge Passed (the end screen). | A TrailMate fanfare, 2 seconds. | Made |
| `mg.failed` | Challenge Failed (the end screen). | A slow, sad TrailMate tune going down, 2 seconds. | Made |
| `mg.stamp` | The PASSED or FAILED stamp hits. | A heavy rubber stamp thunk. | Made |
| `mg.punish` | A punishment is applied after a fail. | A soft thud and a blip down. | Made |
| `mg.place` | Hook `place`: placing a piece, a block, a pot shard. | A small solid click. | Made |
| `mg.ready` | Hook `ready`: something is ready (a bear about to wake, a turn about to start). | Two soft bleeps. | Made |
| `mg.pop` (3 versions) | Hook `pop`: something pops up (a raccoon, a firefly, a sign). | A quick bubbly pop. | Made |
| `mg.hit` (2 versions) | Hook `hit`: hitting the target (a whack, a swat). | A punchy bonk. | Made |
| `mg.miss` | Hook `miss`: missing (a whoosh through air). | A small swish. | Made |
| `mg.bearUp` | Hook `bearUp`: the Sleeping Bear sits up. | A low grumble rising: the bear growl, slowed a little and faded in. From Pixabay (universfield), Pixabay Content License. | Made |
| `mg.note1` | Hook `note`: Birdsong note 1 (one per color: orange). | A chirp from Wyatt's recordings, pitched to step 1 of a G major pentatonic ladder (57-minigame-changes.md, section 10.2). | Made |
| `mg.note2` | Hook `note`: Birdsong note 2 (one per color: blue). | A chirp from Wyatt's recordings, pitched to step 2 of a G major pentatonic ladder (57-minigame-changes.md, section 10.2). | Made |
| `mg.note3` | Hook `note`: Birdsong note 3 (one per color: yellow). | A chirp from Wyatt's recordings, pitched to step 3 of a G major pentatonic ladder (57-minigame-changes.md, section 10.2). | Made |
| `mg.note4` | Hook `note`: Birdsong note 4 (one per color: purple). | A chirp from Wyatt's recordings, pitched to step 4 of a G major pentatonic ladder (57-minigame-changes.md, section 10.2). | Made |
| `mg.note5` | Hook `note`: Birdsong note 5 (one per color: red). | A chirp from Wyatt's recordings, pitched to step 5 of a G major pentatonic ladder (57-minigame-changes.md, section 10.2). | Made |
| `mg.note6` | Hook `note`: Birdsong note 6 (one per color: teal). | A chirp from Wyatt's recordings, pitched to step 6 of a G major pentatonic ladder (57-minigame-changes.md, section 10.2). | Made |
| `mg.note7` | Hook `note`: Birdsong note 7 (one per color: pink). | A chirp from Wyatt's recordings, pitched to step 7 of a G major pentatonic ladder (57-minigame-changes.md, section 10.2). | Made |
| `mg.note8` | Hook `note`: Birdsong note 8 (one per color: white). | A chirp from Wyatt's recordings, pitched to step 8 of a G major pentatonic ladder (57-minigame-changes.md, section 10.2). | Made |
| `mg.birdDecoy` | **Birdsong:** another bird chirps between the song's notes, from Tier III (57-minigame-changes.md, section 10.3). | Five other birds' calls (warbles and buzzy calls) from Wyatt's recordings. | Made |
| `mg.sing.guitar1` | Campfire Sing-Along: a hit by a hiker on acoustic guitar (lane × 2 + hits mod 2 + 1 = 1). | Acoustic guitar, D2 (D major pentatonic), Wyatt's note, cropped, tuned and leveled, 1.6 s with a fade. | Made |
| `mg.sing.guitar2` | Campfire Sing-Along: a hit by a hiker on acoustic guitar (lane × 2 + hits mod 2 + 1 = 2). | Acoustic guitar, E2 (D major pentatonic), Wyatt's note, cropped, tuned and leveled, 1.6 s with a fade. | Made |
| `mg.sing.guitar3` | Campfire Sing-Along: a hit by a hiker on acoustic guitar (lane × 2 + hits mod 2 + 1 = 3). | Acoustic guitar, F#2 (D major pentatonic), Wyatt's note, cropped, tuned and leveled, 1.6 s with a fade. | Made |
| `mg.sing.guitar4` | Campfire Sing-Along: a hit by a hiker on acoustic guitar (lane × 2 + hits mod 2 + 1 = 4). | Acoustic guitar, A2 (D major pentatonic), Wyatt's note, cropped, tuned and leveled, 1.6 s with a fade. | Made |
| `mg.sing.guitar5` | Campfire Sing-Along: a hit by a hiker on acoustic guitar (lane × 2 + hits mod 2 + 1 = 5). | Acoustic guitar, B2 (D major pentatonic), Wyatt's note, cropped, tuned and leveled, 1.6 s with a fade. | Made |
| `mg.sing.guitar6` | Campfire Sing-Along: a hit by a hiker on acoustic guitar (lane × 2 + hits mod 2 + 1 = 6). | Acoustic guitar, D3 (D major pentatonic), Wyatt's note, cropped, tuned and leveled, 1.6 s with a fade. | Made |
| `mg.sing.sansula1` | Campfire Sing-Along: a hit by a hiker on sansula (lane × 2 + hits mod 2 + 1 = 1). | Sansula, E3 (D major pentatonic), Wyatt's note, cropped, tuned and leveled, 1.6 s with a fade. | Made |
| `mg.sing.sansula2` | Campfire Sing-Along: a hit by a hiker on sansula (lane × 2 + hits mod 2 + 1 = 2). | Sansula, F#3 (D major pentatonic), Wyatt's note, cropped, tuned and leveled, 1.6 s with a fade. | Made |
| `mg.sing.sansula3` | Campfire Sing-Along: a hit by a hiker on sansula (lane × 2 + hits mod 2 + 1 = 3). | Sansula, A3 (D major pentatonic), Wyatt's note, cropped, tuned and leveled, 1.6 s with a fade. | Made |
| `mg.sing.sansula4` | Campfire Sing-Along: a hit by a hiker on sansula (lane × 2 + hits mod 2 + 1 = 4). | Sansula, B3 (D major pentatonic), Wyatt's note, cropped, tuned and leveled, 1.6 s with a fade. | Made |
| `mg.sing.sansula5` | Campfire Sing-Along: a hit by a hiker on sansula (lane × 2 + hits mod 2 + 1 = 5). | Sansula, D4 (D major pentatonic), Wyatt's note, cropped, tuned and leveled, 1.6 s with a fade. | Made |
| `mg.sing.sansula6` | Campfire Sing-Along: a hit by a hiker on sansula (lane × 2 + hits mod 2 + 1 = 6). | Sansula, E4 (D major pentatonic), Wyatt's note, cropped, tuned and leveled, 1.6 s with a fade. | Made |
| `mg.sing.keys1` | Campfire Sing-Along: a hit by a hiker on keys (lane × 2 + hits mod 2 + 1 = 1). | Keys, A3 (D major pentatonic), Wyatt's note, cropped, tuned and leveled, 1.6 s with a fade. | Made |
| `mg.sing.keys2` | Campfire Sing-Along: a hit by a hiker on keys (lane × 2 + hits mod 2 + 1 = 2). | Keys, B3 (D major pentatonic), Wyatt's note, cropped, tuned and leveled, 1.6 s with a fade. | Made |
| `mg.sing.keys3` | Campfire Sing-Along: a hit by a hiker on keys (lane × 2 + hits mod 2 + 1 = 3). | Keys, D4 (D major pentatonic), Wyatt's note, cropped, tuned and leveled, 1.6 s with a fade. | Made |
| `mg.sing.keys4` | Campfire Sing-Along: a hit by a hiker on keys (lane × 2 + hits mod 2 + 1 = 4). | Keys, E4 (D major pentatonic), Wyatt's note, cropped, tuned and leveled, 1.6 s with a fade. | Made |
| `mg.sing.keys5` | Campfire Sing-Along: a hit by a hiker on keys (lane × 2 + hits mod 2 + 1 = 5). | Keys, F#4 (D major pentatonic), Wyatt's note, cropped, tuned and leveled, 1.6 s with a fade. | Made |
| `mg.sing.keys6` | Campfire Sing-Along: a hit by a hiker on keys (lane × 2 + hits mod 2 + 1 = 6). | Keys, A4 (D major pentatonic), Wyatt's note, cropped, tuned and leveled, 1.6 s with a fade. | Made |
| `mg.sing.electric1` | Campfire Sing-Along: a hit by a hiker on clean electric guitar (lane × 2 + hits mod 2 + 1 = 1). | Clean electric guitar, D2 (D major pentatonic), Wyatt's note, cropped, tuned and leveled, 1.6 s with a fade. | Made |
| `mg.sing.electric2` | Campfire Sing-Along: a hit by a hiker on clean electric guitar (lane × 2 + hits mod 2 + 1 = 2). | Clean electric guitar, E2 (D major pentatonic), Wyatt's note, cropped, tuned and leveled, 1.6 s with a fade. | Made |
| `mg.sing.electric3` | Campfire Sing-Along: a hit by a hiker on clean electric guitar (lane × 2 + hits mod 2 + 1 = 3). | Clean electric guitar, F#2 (D major pentatonic), Wyatt's note, cropped, tuned and leveled, 1.6 s with a fade. | Made |
| `mg.sing.electric4` | Campfire Sing-Along: a hit by a hiker on clean electric guitar (lane × 2 + hits mod 2 + 1 = 4). | Clean electric guitar, A2 (D major pentatonic), Wyatt's note, cropped, tuned and leveled, 1.6 s with a fade. | Made |
| `mg.sing.electric5` | Campfire Sing-Along: a hit by a hiker on clean electric guitar (lane × 2 + hits mod 2 + 1 = 5). | Clean electric guitar, B2 (D major pentatonic), Wyatt's note, cropped, tuned and leveled, 1.6 s with a fade. | Made |
| `mg.sing.electric6` | Campfire Sing-Along: a hit by a hiker on clean electric guitar (lane × 2 + hits mod 2 + 1 = 6). | Clean electric guitar, D3 (D major pentatonic), Wyatt's note, cropped, tuned and leveled, 1.6 s with a fade. | Made |

### Minigame signatures

| Sound | When it plays | What it sounds like | Status |
| --- | --- | --- | --- |
| `bike.bell` | **Incoming Bike!:** a bike appears up the trail. | A bicycle bell: ring-ring. | Made |
| `bike.whoosh` (2 versions) | **Incoming Bike!:** a bike flies past. | Tires and air rushing by. | Made |
| `bike.hop` | **Incoming Bike!:** the hiker hops aside. | A springy little hop. | Made |
| `bike.clip` | **Incoming Bike!:** a bike clips the hiker. | A clatter: bike rattle and a bump. | Made |
| `compass.ratchet` | **Wrong Turn:** the needle turns (a tick every few degrees). | A fine ratchet tick. | Made |
| `compass.hold` | **Wrong Turn:** the needle is in the notch and the lock bar fills. | A soft rising tone. | Made |
| `compass.lock` | **Wrong Turn:** a bearing locks. | A firm click and a chime. | Made |
| `saw.stroke` (2 versions) | **Fallen Branch:** each saw stroke (A pushes, D pulls). | A raspy saw stroke; push and pull sound a little different. | Made |
| `saw.bind` | **Fallen Branch:** the saw binds (too fast). | A dull clunk and a metal twang. | Made |
| `saw.knot` | **Fallen Branch:** the cut reaches a knot. | A woody creak. | Made |
| `saw.through` | **Fallen Branch:** the branch is cut through and falls. | A crack and a heavy thud. | Made |
| `rope.drag` | **Snagged Pack:** dragging a rope from cell to cell (a tick per cell). | A soft rope rub. | Made |
| `rope.join` | **Snagged Pack:** a rope reaches its socket. | A snug click. | Made |
| `rope.slide` | **Rope Swing:** a hiker grabs a rope above its knot and slides down to it, or grabs a red top and slips off (57-minigame-changes.md, section 3). | A short zip down a rope (for now `rope.join`, pitched up). | Placeholder |
| `whackoon.bonk` | **Whackoon:** the mallet hits a raccoon (Wyatt's hammer). | A cartoon wooden BONK with a squeak. | Made |
| `raccoon.chitter` | **Whackoon:** a raccoon pops up. | A raccoon chitter (a real recording would be better). | Placeholder |
| `fly.buzz` | **Fly Swatter:** flies buzzing (a loop while they fly). | A fly buzz that wanders in pitch. | Made |
| `fly.splat` | **Fly Swatter:** a fly is swatted. | A wet splat. | Made |
| `firefly.catch` (2 versions) | **Firefly Catch:** a firefly is caught. | A twinkle and a jar clink. | Made |
| `sizeup.stretch` (2 versions) | **Size Up:** growing or shrinking a step. | A springy "boing" up or down. | Made |
| `safari.shutter` | **Safari:** taking a photo. | A camera shutter and film wind. | Made |
| `safari.bigfoot` | **Safari:** the rare Bigfoot appears. | A big distant roar: the bear growl, slowed way down, with a lot of echo. From Pixabay (universfield), Pixabay Content License. | Made |
| `shuffle.slide` (2 versions) | **Raccoon Shuffle:** the cups slide around. | Wooden cups scraping on a table. | Made |
| `shuffle.lift` | **Raccoon Shuffle:** a cup is lifted. | A light wood clack. | Made |
| `train.horn` | **Train!:** a train is coming (with the headlight flash). | A three-note train horn. | Made |
| `train.pass` | **Train!:** a train rumbles past. | A rumble with wheels clacking over rail joints. | Made |
| `train.crossing` | **Train!:** the crossing bell (a loop while a train is near). | Ding-ding of a railroad crossing. | Made |
| `train.grab` | **Train!:** the sprite grabs a piece of dropped gear. | A bright little pickup chime with a soft thump of something caught. | **Needs a recording** |
| `crossing.car` (2 versions) | **Crossing:** a car whooshes by. | A car passing: engine hum and air. | Made |
| `crossing.horn` | **Crossing:** a car honks at a slow hiker. | A short car horn. | Made |
| `crossing.hop` | **Crossing:** each hop forward. | A small hop. | Made |
| `crossing.splash` | **Crossing:** falling in the river. Also **Cliff Dive:** landing in the deep water. | A splash. | Made |
| `raft.paddle` (2 versions) | **Rafting:** steering starts (a key or a finger down). | A paddle dipping into water. | Made |
| `raft.bump` | **Rafting:** the raft hits a rock, a branch, a chute's rocks or a whirlpool's middle. | A rubbery thud and a splash. | Made |
| `raft.log` | **Rafting:** the raft hits a drifting log (57, section 8.5). | A hollow knock on wood. For now `raft.bump` at rate 0.8. | **Needs a recording** |
| `raft.whirl` | **Rafting:** a whirlpool starts pulling the raft in (once each). | A swirling gurgle. For now `scav.brush.river` at rate 0.7. | **Needs a recording** |
| `raft.splash` | **Rafting:** the raft goes through a waterfall chute's gap. | A splash as the raft drops a little. For now `scav.brush.river`. | **Needs a recording** |
| `bear.snore` | **Sleeping Bear:** the bear sleeps (a loop). | Slow, rumbly snoring. | Made |
| `bear.tiptoe` (2 versions) | **Sleeping Bear:** a careful step near the bear. | A tiny, careful step. | Made |
| `bear.roar` | **Sleeping Bear:** the bear wakes up. | A bear growl. From Pixabay (universfield), Pixabay Content License. | Made |
| `berryPatch.nom` | **Berry Patch:** a bear starts eating, with the NOM bubble: the black bear at a bunch of berries, or any bear at a honey lure. | A quick, greedy munch: two soft chomps and a snuffle. | **Needs a recording** |
| `berryPatch.honeyDrop` | **Berry Patch:** a hiker drops a honey pot as a lure. | A clay pot set down on dirt with a soft thunk, and a sticky glug. | Made (Wyatt's recording, Dec 21) |
| `ghost.wail` | **Spooky Ghost!:** a ghost floats by. | A wavering, theremin-like wail with an echo. | Made |
| `ghost.flashlight` | **Spooky Ghost!:** the flashlight clicks on or off. | A plastic switch click. | Made |
| `ghost.heartbeat` | **Spooky Ghost!:** sanity is low (a loop that speeds up). | A heartbeat. | Made |
| `ghost.mitten` | **Spooky Ghost!:** a hiker's mitten is found. Also **Leaf Search** and **Beach Glass:** a hiker's mitten or sea glass is found. Also **Leaf Raker:** a hiker gets enough leaves onto the tarp. | A soft, relieved chime. | Made |
| `station.rattle` | **Bountiful Ranger Station:** a haunted box or cabinet starts to shake in the light. **Abandoned Ranger Station** online: the camera player's SOUND, faint from its side for the ones in the station (`96`, section 3.2). | A wooden box rattling on the floor and a door creaking open a crack. | Made (Wyatt's recording, Dec 21) |
| `station.boo` | **Bountiful Ranger Station:** a haunted box or cabinet is opened (BOO!). | A ghostly "BOO!" with a whoosh, playful rather than scary. | Made (Wyatt's recording, Dec 21) |
| `station.bearStep` | **Abandoned Ranger Station:** a bear's step, each cell it walks or charges, louder as it comes closer and from its side (57-minigame-changes.md, section 1). | A heavy paw step on wooden boards (for now `foot.pawHard`'s files, lower and louder: a real one would be much better). | Placeholder |
| `leafSearch.wave` | **Beach Glass:** a wave rolls in and shifts the stones (Tier IV and V). | A small wave washing up the sand and sliding back, with pebbles clinking. | **Needs a recording** |
| `pileJump.leafLand` | **Pile Jump:** a hiker lands in the leaf pile. | A soft, deep crunch into a big pile of dry leaves, with leaves settling. | Made (Wyatt's recording, Dec 21) |
| `leafRaker.rake` | **Leaf Raker:** the rake catches leaves. | A rake's tines scratching through dry leaves on grass. | Made (Wyatt's recording, Dec 21) |
| `pots.shard` (3 versions) | **Cracked Pots:** a shard is picked up or set down. | A ceramic clink. | Made |
| `pots.whole` | **Cracked Pots:** a pot is whole again. | A ringing "ting" of a full pot. | Made |
| `ice.crack` (2 versions) | **Thin Ice:** the ice cracks under a step. | A sharp, zinging ice crack. | Made |
| `ice.fall` | **Thin Ice:** a hiker falls through. | Ice breaking and a cold splash. | Made |
| `minefield.squish` | **Minefield:** stepping in dog waste. | A wet squish (and an "ew" if Wyatt records one). | Made |
| `minefield.sniff` | **Minefield:** the dog sniffs a square. | Two quick sniffs. | Made |
| `blocks.land` (2 versions) | **Trail Blocks:** a block lands. | A wooden block clack. | Made |
| `blocks.clear` | **Trail Blocks:** a line clears. | A sweep and a chime. | Made |
| `bridge.creak` (2 versions) | **Sketchy Bridge:** the bridge creaks (louder as it weakens). | Old wood and rope creaking. | Made |
| `bridge.break` | **Sketchy Bridge:** the bridge breaks. | Planks snapping and falling. | Made |
| `rocks.fall` (2 versions) | **Falling Rocks:** a rock falls toward its shadow. | A falling whistle. | Made |
| `rocks.impact` (2 versions) | **Falling Rocks:** a rock lands. Also **Cliff Dive:** missing the deep water and landing on the rocks. | A heavy thud and gravel. | Made |
| `rocks.rumble` | **Falling Rocks:** a rockslide or avalanche warning. | A deep rumble. | Made |
| `climb.grab` (2 versions) | **Rock Climb:** a hand grabs a hold. | A hand slap on rock. | Made |
| `climb.power` | **Rock Climb:** the power meter goes up and down. | A soft tone that rises and falls with it. | Made |
| `climb.fall` | **Rock Climb:** a climber falls. Also **Pile Jump:** missing the pile, and **Pile Jump** and **Cliff Dive:** out of hearts. | A whoosh down and a bump. | Made |
| `dodge.bees` | **Dodge:** bees (a loop while they swarm). | A swarm buzz. | Made |
| `dodge.swordSwing` (2 versions) | **Dodge:** a sword swings or flies. | A sharp blade whoosh. | Made |
| `dodge.swordPoke` | **Dodge:** Sword Volley: a numbered sword pokes in. | A metal "shing". | Made |
| `dodge.shot` | **Dodge:** Bear with a Gun fires (cartoony). | A cartoon pop-bang with a short echo. | Made |
| `dodge.aim` | **Dodge:** an aim line locks on. | A rising lock-on beep. | Made |
| `dodge.ricochet` | **Dodge:** Ricochet bounces. | A cartoon "pew-yeww". | Made |
| `dodge.trap` | **Dodge:** a bear trap snaps. | A metal snap and clank. | Made |
| `dodge.ants` | **Dodge:** ants march (a loop). | Tiny skittering clicks. | Made |
| `dodge.antPop` | **Dodge:** a fire ant explodes. | A small pop and fizz. | Made |
| `dodge.arrow` | **Dodge:** an arrow flies. | A thin arrow whistle and a thunk. | Made |
| `dodge.hurt` | **Dodge:** the party icon is hit. | A bump and a down blip. | Made |
| `dodge.eagle` | **Dodge:** an Eagle swoops. | An eagle screech. From Pixabay (u_jfkxueyart), Pixabay Content License. | Made |
| `dodge.snowLeopard` | **Dodge:** the Snow Leopard pounces. | A big-cat snarl (the first roar of the leopard recording). From Pixabay (dffdv), Pixabay Content License. | Made |
| `dodge.snowgirl` | **Dodge:** the Abominable Snowgirl roars. | A smaller, higher roar: the bear growl sped up, with an icy echo. *(Claude's pick)* From Pixabay (universfield), Pixabay Content License. | Made |
| `dodge.bearRoar` | **Dodge:** Bear with a Sword or Gun arrives. | The bear growl, a little bigger. From Pixabay (universfield), Pixabay Content License. | Made |
| `dodge.monster` | **Dodge:** the Woods Monster attacks. | A deep, weird growl. | Placeholder |
| `dodge.warn` | **Dodge:** a danger zone flashes its warning before it goes live (once per wave of them). | Two quick, soft high blips. | Made |
| `dodge.whoosh` (3 versions) | **Dodge:** a fast move goes live: a dash, swoop, leap, pounce, slash, claw, talon, tail, jab, poke or grab. Also **Pile Jump** and **Cliff Dive:** the jump off the ledge. | A quick air whoosh. | Made |
| `dodge.throw` (2 versions) | **Dodge:** something is thrown: a nut, pinecone, acorn, snowball, icicle or anything else tossed. | A small launch click and a tossing whoosh. | Made |
| `dodge.splat` (2 versions) | **Dodge:** a puddle, oil, honey or a drip lands. | A wet splat. | Made |
| `dodge.flame` | **Dodge:** fire or a flame bursts up. | A "whoomph" of fire with a crackle. | Made |
| `dodge.burn` | **Dodge:** a hiker touches a burning wall (Black Diamond's fire walls). | A short sizzle. | Made (Wyatt's recording, Dec 21) |
| `dodge.boom` | **Dodge:** a bomb goes off, or shrapnel bursts. | A cartoon boom with bits scattering. | Made |
| `dodge.ice` | **Dodge:** icicles or snowflakes come in. | Icy tinkles and a crack. | Made |
| `dodge.spooky` | **Dodge:** the Woods Monster's wisps, ritual, dark or glare. | An eerie, wavering shimmer. | Made |
| `dodge.gust` | **Dodge:** a gust or a wave sweeps across. | A wide wind whoosh. | Made |
| `dodge.crumbs` | **Dodge:** crumbs scatter (Crumb Rush). | A crunchy scatter. | Made |
| `dodge.herd` | **Dodge:** a herd stampedes (a loop while it runs). | A low rumble of hooves. | Made |
| `dodge.roundClear` | **Dodge:** an attack ends and the party is still standing. | Two soft kalimba notes going up: "phew". | Made |
| `mg.dodge.sunSpot` | **Dodge:** in a heat wave, the sprite steps on a sun spot and gets a burst of speed (the spot vanishes). | A bright chime: a quick, warm shimmer going up. | **Needs a recording** |
| `squirrel.scurry` | **Squirrel Theft:** a squirrel scurries. | Tiny claws pattering on bark. | Made |
| `squirrel.chitter` | **Squirrel Theft:** a squirrel steals something. | A squirrel chitter (a real recording would be better). | Placeholder |
| `pack.drop` (2 versions) | **Pack It Up:** an item drops into the pack grid. | A soft canvas thunk. | Made |
| `pack.rotate` | **Pack It Up:** rotating an item. | A quick click-turn. | Made |
| `cleanup.pick` (2 versions) | **Camp Cleanup:** trash is picked up. | A plastic crinkle. | Made |
| `cleanup.crash` | **Camp Cleanup:** the line crashes and drops bags. | A bump and bags tumbling. | Made |
| `signs.stamp` (2 versions) | **Fake Trail Signs:** a sign is judged REAL or FAKE. | A wooden stamp. | Made |
| `trails.offTrail` | **Trails:** the hiker leaves the trail (a loop while off it). | Brushing through undergrowth. | Made |
| `trails.gust` | **Trails:** Ridgeline: a wind gust. Also **Pile Jump** and **Cliff Dive:** a gust (Tier III and up). Also **Leaf Raker:** a gust (Tier III and up). | A strong gust. | Made |
| `trails.scree` | **Trails:** Ridgeline: scree slides. | Gravel sliding away. | Made |
| `crossroads.arrow` (4 versions) | **Crossroads:** each arrow of the row shows. | A soft blip, higher for each arrow. | Made |
| `traildle.key` (2 versions) | **Traildle:** typing a letter. | A typewriter-ish key tick. | Made |
| `memory.match` | **Memory Puzzle:** two cards match. | A bright two-note chime. | Made |
| `puzzle.snap` | **Picture Puzzle:** a piece snaps into place. | A satisfying cardboard snap. | Made |
| `birdsong.phrase` | **Birdsong:** the bird sings the phrase to repeat (uses notes 1-8). | Uses the eight `mg.note` sounds. | Made |

### Night events

| Sound | When it plays | What it sounds like | Status |
| --- | --- | --- | --- |
| `night.nuisance` | A nuisance night event begins (Raccoons, Opossums, Foxes, Bats, Drunk Hiker). | A sneaky pizzicato-like sting: four plucks tiptoeing down. | Made |
| `night.danger` | A dangerous night event begins (Wolves, Coyotes, Hyenas, Bears, Leopards, Bobcats, Robbers). | A tense low sting: a deep hit and a dark swell. | Made |
| `night.eerie` | An eerie night event begins (Cultists, the Monster). | A weird, wavering low drone and glassy notes. | Made |
| `night.good` | The night event ends well. | A relieved, warm two-note chime. | Made |
| `night.bad` | The night event ends badly (something lost or hurt). | A soft, low "oh no" of two notes falling. | Made |
| `night.bats` | Bats. | Quick, very high squeaks and wing flutters. | Made |
| `night.robbers` | Robbers. | Sneaking footsteps and a bag being rummaged. | Made |
| `night.opossums` | Opossums. | A hiss. | Placeholder |
| `night.wolves` | Wolves. | A wolf howl (a real recording would be much better). | Placeholder |
| `night.monster` | The Monster. | Uses the Woods Monster growl from Dodge. Same file as dodge.monster. | Placeholder |
| `night.bears` | Bears. | The bear growl, slower, out in the dark. From Pixabay (universfield), Pixabay Content License. | Made |
| `night.leopards` | Leopards. | The whole leopard recording: a snarling attack. From Pixabay (dffdv), Pixabay Content License. | Made |
| `night.bobcats` | Bobcats. | The leopard snarls sped up into a smaller, higher cat. From Pixabay (dffdv), Pixabay Content License. | Made |
| `night.cultists` | Cultists. | Low occult chanting, faded in and out (12 seconds of the recording). From Pixabay (alex_jauk), Pixabay Content License. | Made |
| `night.drunkHiker` | The Drunk Hiker. | A can cracking open, a laugh, then a hiccup. From Pixabay (saboteurcomics, universfield, freesound_community), Pixabay Content License. | Made |
| `night.raccoons` | Raccoons. | Raccoon chitters and trash rattling. | Made (Wyatt's recording, Dec 21) |
| `night.foxes` | Foxes. | A fox scream. | **Needs a recording** |
| `night.coyotes` | Coyotes. | Coyote yips. | Made (Wyatt's recording, Dec 21) |
| `night.hyenas` | Hyenas. | Hyena laughs. | Made (Wyatt's recording, Dec 21) |
| `night.raccoonGang` | Raccoon Gang. | Lots of raccoon chitters. | Made (Wyatt's recording, Dec 21) |

### Hiker voices

| Sound | When it plays | What it sounds like | Status |
| --- | --- | --- | --- |
| `voice.man.cheer` | Any man hiker: a level up, a passed challenge, a Wonder. | A happy "Yes!" or "Woo!". A generic stock sound. | **Needs a recording** |
| `voice.woman.cheer` | Any woman hiker: a level up, a passed challenge, a Wonder. | A happy "Yay!" or "Woo!". A generic stock sound. | **Needs a recording** |
| `voice.dog.cheer` | Any dog hiker: a level up, a passed challenge, a Wonder. | A happy bark or two. A generic stock sound. | **Needs a recording** |
| `voice.dog.oof` | Any dog hiker: an injury, a failed part, passing out. | A whimper. A generic stock sound. | **Needs a recording** |
| `voice.dog.yawn` | Any dog hiker: Sleep. | A dog yawn or a big sigh. A generic stock sound. | **Needs a recording** |
| `voice.cat.cheer` | Any cat hiker: a level up, a passed challenge, a Wonder. | A happy meow. A generic stock sound. | **Needs a recording** |
| `voice.cat.oof` | Any cat hiker: an injury, a failed part, passing out. | A hiss or yowl. A generic stock sound. | **Needs a recording** |
| `voice.cat.yawn` | Any cat hiker: Sleep. | A purr. A generic stock sound. | **Needs a recording** |
| `voice.man.oof` (4 versions) | Any man hiker: a failed part (an injury grunts and passing out groans since Dec 10: `hurt.grunt`, `hurt.groan`). | A short hurt grunt (Wyatt's recordings: one hurt sound and three grunts). From Pixabay (freesound_community), Pixabay Content License. | Made |
| `voice.woman.oof` (4 versions) | Any woman hiker: a failed part (an injury grunts and passing out groans since Dec 10: `hurt.grunt`, `hurt.groan`). | A short hurt cry (the quick, falling cries from Wyatt's battle-cries recording). From Pixabay (freesound_community), Pixabay Content License. | Made |
| `voice.man.yawn` | Any man hiker: Sleep. | A big, deep yawn (Wyatt's recording). From Pixabay (dragon-studio), Pixabay Content License. | Made |
| `voice.woman.yawn` | Any woman hiker: Sleep. | A yawn (Wyatt's recording). From Pixabay (freesound_community), Pixabay Content License. | Made |
| `voice.plush.cheer` | Any plush hiker: a level up, a passed challenge, a Wonder. | Two happy squeaks of a squeaky toy, going up. | Made |
| `voice.plush.oof` | Any plush hiker: an injury, a failed part, passing out. | A long, deflating squeak going down. | Made |
| `voice.plush.yawn` | Any plush hiker: Sleep. | A slow, soft squeak like air leaving a cushion. | Made |

### Ambience

| Sound | When it plays | What it sounds like | Status |
| --- | --- | --- | --- |
| `amb.meadow.day` (loop) | The Meadow by day (loops under everything). | A sunny forest edge full of songbirds. From Pixabay (dany_photo), Pixabay Content License. | Made |
| `amb.meadow.night` (loop) | The Meadow at night. | A steady chorus of crickets. From Pixabay (capaholiczsfx), Pixabay Content License. | Made |
| `amb.rainforest.day` (loop) | The Boreal Forest by day. | A rich, busy forest: many birds, rustling leaves. From Pixabay (soundreality), Pixabay Content License. | Made |
| `amb.rainforest.night` (loop) | The Boreal Forest at night. | Frogs and crickets pulsing together. From Pixabay (eryliaa), Pixabay Content License. | Made |
| `amb.alpine.day` (loop) | The Alpine biome by day. | A steady mountain wind (the one-shot birds still come now and then). From Pixabay (soundreality), Pixabay Content License. | Made |
| `amb.alpine.night` (loop) | The Alpine biome at night. | A cold, hollow blizzard wind, softened. From Pixabay (dragon-studio), Pixabay Content License. | Made |
| `amb.coast.day` (loop) | The Oregon Coast by day. | Waves on the beach with far gulls (a 40 s loop; Wyatt's file). From Pixabay (soundsforyou, sound_garage, scottishperson, stereogenicstudio, freesound_community), Pixabay Content License. | Made |
| `amb.coast.night` (loop) | The Oregon Coast at night. | The same waves, no gulls (Wyatt's file). From Pixabay (soundsforyou, sound_garage, scottishperson, stereogenicstudio, freesound_community), Pixabay Content License. | Made |
| `amb.desert.day` (loop) | The High Desert and the Painted Hills by day. | A dry, hollow wind ("desert monolith", a 44 s loop; Wyatt's file). From Pixabay (freesound_community), Pixabay Content License. | Made |
| `amb.desert.night` (loop) | The High Desert and the Painted Hills at night. | The same dry wind, at 80%. From Pixabay (freesound_community), Pixabay Content License. | Made |
| `amb.glacier.day` (loop) | Glacier Fields by day. | Open wind (a 60 s loop; Wyatt's file), quieter than a windy day's layer. From Pixabay (soundsforyou, sound_garage, scottishperson, stereogenicstudio, freesound_community), Pixabay Content License. | Made |
| `amb.glacier.night` (loop) | Glacier Fields at night. | The same open wind, at 80%. From Pixabay (soundsforyou, sound_garage, scottishperson, stereogenicstudio, freesound_community), Pixabay Content License. | Made |
| `amb.lava.day` (loop) | Lava Lands by day. | Wyatt's lava loop, bubbling and popping, with the wind low and dark under it (a 37 s loop). From Pixabay (soundsforyou, sound_garage, scottishperson, stereogenicstudio, freesound_community), Pixabay Content License. | Made |
| `amb.lava.night` (loop) | Lava Lands at night. | The same lava loop, at 80%. From Pixabay (soundsforyou, sound_garage, scottishperson, stereogenicstudio, freesound_community), Pixabay Content License. | Made |
| `amb.river` (loop) | Layered on top when the selected hiker is on a tile with a River node. | A gentle, quiet stream (Wyatt's pick, November 28). From Pixabay (dragon-studio), Pixabay Content License. | Made |
| `amb.fire` (loop) | Layered on at night when someone sits by the fire, at campsites, and in the station. | A crackling campfire. | Made |
| `amb.rain` (loop) | Layered on while it rains (any biome). | Steady rain in a forest. From Pixabay (soundsforyou), Pixabay Content License. | Made |
| `amb.wind` (loop) | Layered on while it's windy. | Strong winter gusts. From Pixabay (dragon-studio), Pixabay Content License. | Made |
| `amb.snow` (loop) | Layered on while it snows. | A hush: very soft, muffled wind. | Made |
| `amb.heat` (loop) | Layered on during a heatwave (by day). | Cicadas buzzing in slow waves. | Made |
| `amb.title` (loop) | The title screen (under the menu music). | Evening forest: a few crickets and a soft breeze. | Made |

### Ambience one-shots

| Sound | When it plays | What it sounds like | Status |
| --- | --- | --- | --- |
| `amb.bird` (4 versions) | Random birds by day (the ambience scheduler plays these now and then, panned). | Songbird calls: a "fee-bee", a trill, a robin phrase, a chirp. | Placeholder |
| `amb.gull` (6 versions) | Random on the Oregon Coast by day, every 8 to 20 s. | A single gull call, 1 to 3 s (Wyatt's files). From Pixabay (soundsforyou, sound_garage, scottishperson, stereogenicstudio, freesound_community), Pixabay Content License. | Made |
| `amb.woodpecker` | Random, in the Forest and Boreal Forest by day. | A woodpecker drumming. | Made |
| `amb.owl` | Random at night. | An owl: "hoo, hoo-hoooo". | Placeholder |
| `amb.twig` | Random, all biomes by day and night. | A twig snapping somewhere nearby. | Made |
| `amb.frog` | Random near River nodes and in the Boreal Forest. | A single frog croak. | Placeholder |
| `amb.wolfFar` | Very rarely, Alpine nights. | A wolf howling far away. Uses night.wolves, quieter and with more reverb. | Placeholder |

### Start and end of a hike

| Sound | When it plays | What it sounds like | Status |
| --- | --- | --- | --- |
| `hike.start` | The hike starts (after packing, as the map appears). | A trail whistle and boots setting off. | Made |
| `hike.summit` | The party reaches the summit (the hike is won). | A big, happy fanfare: marimba, glockenspiel and a cymbal swell, 4 seconds. | Made |
| `hike.over` | The hike is over: everyone passed out or left. | A gentle, sad phrase going down, 3 seconds. | Made |
| `hike.tally` | Counting up the final numbers on the end screen. | Quick ticks, one per point. | Made |

### Summit Reached and Hike Abandoned

| Sound | When it plays | What it sounds like | Status |
| --- | --- | --- | --- |
| `score.type` | A score row's name types out on the end screen: one per letter. | A soft typewriter tick. | Made |
| `score.count` | A score row's number counts up (half a second). | Rising ticks. | Made |
| `score.stamp` | A score row's letter stamps down. | A rubber-stamp thump. | Made |
| `score.stampP` | A row's letter stamps down at P or P+. | The stamp's thump with a bright chime. | Made |
| `score.overall` | The overall grade stamps in (the screen shakes). | A bigger stamp with a cymbal swell. | Made |
| `score.fireworks` | Fireworks burst over the summit (A and better). | Soft pops and crackle. | Made |
| `score.flag` | The leader plants the flag at the summit. | The flag's flap. | Made |

### Packing machines

| Sound | When it plays | What it sounds like | Status |
| --- | --- | --- | --- |
| `packing.reels` | Packing: reels. | Already made in code for both looks: tick, stop, ratchet. | In code |
| `packing.taking` | Packing: taking and bonuses. | Already made in code for both looks: clink, pop, clack. | In code |
| `packing.rows` | Packing: rows and jackpots. | Already made in code for both looks: chime, win, fanfare, drum. | In code |
| `packing.second` | Packing: Second Wind and misses. | Already made in code for both looks: whoosh, sad. | In code |
| `packing.trailmate` | Packing: TrailMate only. | Already made in code for both looks: crtOn, zap, modem, boot, sweep. | In code |

### Trading Post

| Sound | When it plays | What it sounds like | Status |
| --- | --- | --- | --- |
| `shop.whirr` | **The vending machine:** after BUY, while the coil turns and the item drops (about 0.8 s). The thunk as it lands is `ui.crateDrop`; a key landing in the wallet is `infoboard.clink`. | A small electric motor whirring, with a wire coil creaking round once. | Made (Wyatt's recording, Dec 21) |
| `shop.crinkle` (5 versions) | **Opening a pack:** grabbing the pack to rip it. | Foil crinkling in a hand. Wyatt's (Pixabay). | Made |
| `shop.rip` (4 versions) | **Opening a pack:** the tear, as it starts (a fifth of the way across, or as a click's tear begins). | A foil pouch tearing open. Wyatt's (Pixabay). | Made |
| `shop.choir.common`, `.rare`, `.epic`, `.legendary` | **Opening a pack:** the build, from the moment the top flies off. Each ends on the same climax at 1.1, 1.6, 2.2 or 3.0 s (by the best card's rarity), when the cards fly, then about 1 s of echo. Skipping fades it out. | A suspense choir swelling to a cut-off. Wyatt's pick (Pixabay, `poorartistt`), cut by `shop_choir_cut.py`. | Made |
| `shop.sparkle` | **Opening a pack:** the climax, when the best card is Rare or better. | A glittery shimmer. Wyatt's (Pixabay). | Made |
