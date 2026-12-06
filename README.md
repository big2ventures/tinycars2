# Tiny Cars

A tiny, cheerful low-poly world in the browser, built with three.js. It's a grid of diorama tiles joined by one road, growing into a bigger map to drive around and explore.

## Tiles

Each tile is a 24 × 24 board on a grid (`TILES` in `src/terrain.js`). The ground is one continuous height function over the whole world, so tiles join seamlessly, and a thin seam in the wooden plinth shows where they meet.

**1. Meadow Road**
- Soft hills, a pond and cut-away soil sides: layers all round the board in each area's own colours (warm soil, grey-blue rock under the snow, dark earth and red clay under the jungle, basalt with glowing seams under Lava Island, sandstone under the desert, cloud under the Sky Fair), interlocking where one area meets the next
- A faceted little car with a suitcase on the roof
- Cottages with candy-coloured roofs, a roadside juice stand, trees, rocks, flowers and drifting clouds

**2. Lighthouse Cove**
- The road carries on along a sandy bay and leaves by the south edge towards the mountain
- A see-through block of sea, beach huts, umbrellas, a pier with a bobbing boat and a pink ice cream van
- A striped lighthouse on a rocky headland, with a sweeping beam at dusk

**3. Mountain Pass** (south of the cove)
- The road winds down a hairpin and into a tunnel through a rocky, snow-capped mountain
- The front half of the mountain is cut away like a cutaway diorama, showing layers of rock and the road inside
- Stone portals, warm tunnel lamps, a low wall along the open side, pine forest on the foothills

**4–7. Hilltop Raceway** (a 2 × 2 block east of the pass, above the cove)
- The road out of the mountain tunnel runs straight onto the start straight, under the chequered arch
- A figure-eight lap: up a climb after the start, round a long banked turn, over a bridge where the track crosses itself, round the southern loop, over the jump, up the east side and back under the bridge to a hairpin before the start
- The banked turn tilts up to about 32 degrees on the outside, so you can take it flat out; the car leans with it
- The bridge has stone sides on its ramps, an open span on four pillars over the lower road, and red-and-white railings all the way along, so you can't drive off it. The lower road dips a little to pass under it
- The jump: yellow boost chevrons up a wooden ramp, a gap over a little creek, and a long landing ramp that flares out a bit. The boost means you always clear it, and the car straightens up in the air towards the landing
- The creek starts at a small spring pool, runs under the jump and drops off the south edge as a little waterfall
- Red-and-white curbs on the corners and down the start straight, white edge lines, tyre stacks round the outside of the corners with room to run wide
- After a lap, take the exit lane: painted arrows bend off the start straight, an EXIT sign stands where it splits, and the curbs have a gap. It runs on north into the Desert Canyon

**Neon Harbor** (the raceway and the cove dressed up as a little harbor city; the track, the race and the podium are unchanged)
- A block of pastel city between the bay and the track, with a skyline of slim towers at the back, streets you can drive down, rooftop gardens, water tanks and a spire with a red light
- The Grand Hotel: the track runs straight through its ground floor, under a crystal chandelier. Its upper floors fade away while you drive through, so you can always see the car. On its roof, a neon outline of a car glows in your car's colour
- The marina: a boardwalk round the bay's north-east shore with lamps, four pontoons with yachts and sailboats bobbing, a café terrace with umbrellas, and a cat on a bollard who watches you drive by
- A tram runs from the HARBOR stop across the track to the CIRCUIT stop. It only crosses when no car is coming (the crossing lights flash while it does), and it's never solid, so it can't trap anyone
- The creek is a canal now, with stone banks and a footbridge with pink neon handrails. A pink yacht is moored right under the jump, and paparazzi on the bank flash their cameras whenever someone flies over it
- Race atmosphere: neon kerbs that glow at dusk, a neon start gantry, a pit wall with a PIT LANE sign, a big screen in the infield with a live map of every car, and light trails behind the cars at dusk
- Fireworks over the bay at dusk, a hot dog stand by the tram stop, and a hidden Tiny Cars billboard with a trophy round the back of the city (find it for a surprise)
- A NEON HARBOR welcome sign where the road comes in from the meadow, and the exit lane is the highway out: a diner, a motel with a VACANCY sign, and a big green DESERT sign
- Behind the start straight, foothills run on from Mountain Pass's mountain (see below); a pit garage in the infield, a golden trophy on the infield hill and two race cars (they bank through the turn and fly the jump too). The blue one waits on the grid; the purple one laps
- **The race:** drive up to the grid and the blue car's waiting. The start lights on the arch count down 3, 2, 1 and go green, then it's one lap against the blue car with a lap timer and your place on screen. At the line: confetti, fireworks and a little podium with your time (your best is remembered in this browser), then the exit lane or another lap for a rematch. The blue car drives a good line, eases off a little if you fall far behind and pushes a little when you're ahead: a clean lap of about 17.4 seconds wins, about 17.9 loses. It's solid, so you can bump it, and it goes round you rather than through you. While you race, the purple car pulls over onto the grass. The blue car does a cool-down lap and stops on the grid again
- Lighthouse Cove's bay reaches into the raceway's south-west tile, so the board stays one rectangle along the east side

**8–10. Lantern Ridge** (the notch west of the Mountain Pass, plus a full strip down the west side of the board, so the board stays one rectangle)
- The bed's passage now comes out at the west edge of this strip, and a short road runs along the foot of the mountain to Meadow Road
- A tall cedar-and-pine mountain (its peak stands about 17 high, the road's summit about 9.5) with steep rocky cliffs and layered ridges, all inside the same three tiles. A narrow two-lane drift road branches off at a wooden LANTERN RIDGE sign, climbs the south face in three tight back-to-back hairpins cut into the slope, passes a shrine gate, crosses the summit and sweeps down the far side in long flowing curves at an even grade. At the back (lower right of the mountain) it carries on as an ordinary two-lane road that curves round to the foot of the snowy mountain and into the pirate smugglers' cave (see Snowy Peaks). There's no fourth hairpin: there isn't room for one between the link road and the first leg
- Near the top there's a light dusting of snow on the rocks and trees, more of it higher up
- The summit road: at the top of the pass a road turns off north through a rocky col between the peaks and carries on into Snowy Peaks (below)
- Built for drifting: the hairpins are wider, with orange-and-white chevron boards round the outside and a stone lantern on the knoll inside. The road has its own height: the mountain is cut away above it (mossy stone walls) and drops away below it (white guard rails). The rails and walls keep you on the road and slide you along them, even if you hit them nearly head-on, so you never get wedged or fall off. The forest off the road is out of bounds
- The shrine: a red gate at the back of a little niche, stone lanterns either side, and steps up to a tiny shrine on the hillside
- The summit lookout: a paved parking spot on the valley side with two bays, a glowing vending machine, a bench, a coin viewer, a SUMMIT sign and a string of paper lanterns, with a view over the whole board
- At dusk the street lamps, the stone and paper lanterns and the vending machine glow, and the car's headlights sweep across the trees
- **Drift score:** slide through a corner (turn hard at speed, or tap the handbrake) and the car's tail steps out and a small score counts up. Finish the slide without touching a rail or a wall and it pops up, worth double in a hairpin. Touch one and that slide's score is lost
- A grassy saddle joins Lantern Ridge's east side to the tunnel mountain's west end, behind the road into the tunnel, so the two read as one range
- Where the mountain is cut off at the board's edges it shows layers of rock, like the tunnel mountain's cutaway

**11, 16 and 17. Snowy Peaks** (the two back-row tiles directly behind Lantern Ridge, and the range's tail along the back edge of the tile beside them)
- One long snowy range (its peak stands about 28 high, much taller than Lantern Ridge) that joins smoothly on to Lantern Ridge and fills the back corner: a big mountain, and a lower ridge running east along the board's back edge to a huge carved stone monster head. Its rock faces step up in big calm shelves, with snowy pines and cedars on them, and the snow thins out towards the edges so it blends into the green tiles beside it. Snow falls over the mountain
- A log ski chalet with a snowy roof, a chimney and warm glowing windows (they glow brighter at dusk), a snowman and a sled, on a ledge on the mountain's east face where you can see it from the normal board view, next to a frozen waterfall of ice columns and icicles that spills into a frozen pool
- The icy drift road: from Lantern Ridge's summit the road goes on through the col, wraps round the outside of the mountain (west side, then the back, then up the east side) and winds down the upper slopes. It's packed white snow with patches of blue ice and no road markings. On it the car slides much more than usual (it keeps going the way it was going for a moment, so it drifts wide), throws up snow spray from the tyres and leaves bluish grooves. Soft snow banks line both sides and slide you along instead of stopping you, and touching them doesn't spoil a drift. The drift score works all the way down
- Winter flair along the outside road (the mountain itself is unchanged): snow-capped lanterns all along it that glow warm at dusk; on the long straight down the west side a little SKI JUMP of packed snow in the middle of the road (take it fast for a short hop down the road, which is its landing, marked in blue between soft snow bales; slowly it's only a small step down, and you can drive round it), then a short tunnel of arches of blue ice crystals that glow at dusk; behind the mountain a yeti pops up from behind a snowy boulder to wave as you pass, and a harmless tumble of avalanche snow pours down onto the bank behind you; a chairlift with chairs going round climbs the east face from the mountain's foot, skiers carve down beside it and a snowboarder comes down the west face; snowmen in coloured scarves watch the road; below the mountain's corner the road swings through icy S-curves past a hot cocoa stand on stilts (a steaming mug on its roof, warm lights under the awning); and the northern lights ripple green and pink over the back of the range at dusk
- Where the snow gives way to the jungle: snowy rocks hung with icicles, then the first flowers poking up through the last patches of snow, more of them the further you go
- Lower down the outside of the range the snow thaws away in patches into a red-earth jungle road with ruts and log rails, and the snowy pines give way to palms, ferns, big leaves and trees hung with vines. It winds out over the grass and back to the monster head
- The pirate smugglers' cave: the lower Lantern Ridge road runs into a rocky cave mouth with a timber frame, torches, a Jolly Roger flag and a SMUGGLERS sign, right where it meets the mountain, and on inside the whole range. While you're in there the mountain turns see-through (like the Mountain Pass tunnel) so you can watch from above, and the lights go down: the sky and the board fade into the dark, the headlights come on, and the torches, lanterns and glowing mushrooms light the way. Along the way: an underground lagoon with a pirate ship moored at a jetty (a skeleton captain at the wheel with a parrot on his shoulder, a skeleton lookout waving from the crow's nest, and a cannon that puffs smoke over the water as you pass), an octopus waving its tentacles from the water, a wooden plank bridge over the inlet, barrels and crates, a grotto of treasure twinkling with sparkles, crabs scuttling about, bats flitting round the caverns, a hidden pirate camp with hammocks, a campfire and a map table, and a waterfall cave with glowing crystals. Three treasure chests by the road spring open as you drive past, with gold coins flying out, and the cave counts how many you've found. The rock walls keep you on the road. It comes out through the open mouth of the monster head, which has glowing eyes, tusks and vines
- The meeting point: in front of the monster head the cave road and the outside road meet and carry on as one long jungle run to Lava Island. It winds through a dense thicket of tall palms, giant leaves, ferns and bright flowers, with dips, bumps and tight bends, under two green tunnels of arching trees hung with vines (tall enough for the chase camera to ride under: it keeps down low under them). It crosses a rope bridge over the gorge that sways more as you drive over it, then drives through a big mossy stone temple: three stone arches, a stepped tower with a glowing idol head on top, and fallen pillars around it. A waterfall tumbles off a mossy cliff into a pool, and a shallow stream runs from it across the road (the car splashes through the ford) to a lily pond. Parrots perch on the arches and one flies loops round the temple, a monkey swings on a vine, butterflies flutter about, warm sun shafts slant through the leaves by day and fireflies come out at dusk. Bamboo fire poles with flickering flames line the road and light it warmly at dusk. It runs on over a stone bridge onto Lava Island. Tall plants are kept out of the chase camera's line of sight all along the run

**12 and 17. Lava Island** (the two back-row tiles directly east of the jungle, one behind the other)
- A dark rocky island of basalt and ash in a moat of glowing, slowly flowing lava, with a big cute low-poly volcano in the middle: lava rivers run down its sides, a lava pool bubbles in the crater and smoke puffs drift up from the top. At dusk the lava glows brighter and the crater lights the whole cone warm orange
- The jungle road crosses a little arched stone bridge over the lava and goes under a LAVA ISLAND gate with fire bowls, across the island's flat north end and spirals up round the volcano, crossing the lava rivers on small bridges, with bumps and drifts on the way (the island road is a little slippery). Low basalt walls keep you on it, and glowing lava lanterns line it so the road is always easy to see, even at dusk
- The summit plaza on the volcano's shoulder: a paved circle with a low wall, a 1-2-3 podium with a volcano flag, a camera on a tripod and the photo spot. Driving in sets off confetti and fireworks. Park on the photo spot for a camera flash and the "Print it for real" button (for now it only logs the click; the shop isn't built yet)
- On the far side, the volcano climb comes in from the Desert Canyon over a stone bridge and sweeps into the spiral on its way up, so coming from the desert you carry straight on up the volcano without a hairpin (a DESERT CANYON / rally stage sign points the way back out). It's the only road between the island and the desert
- Basalt columns, boulders, glowing cracks, fire lilies and little steam vents
- It blends into its neighbours: the lava's shore is a wavy line with tongues of black rock reaching out into it, and the island's ash and rock spill a few metres over its edges. Where the jungle meets it the ground turns to ash with charred, still-glowing trees, black boulders, glowing cracks and steam vents; on the desert side the sand turns to dark volcanic gravel with black cinders and lava-rock boulders, and the desert's dirt roads thin out in patches over the stone road instead of meeting it in a line. Behind Mountain Pass's mountain a foothill ridge (green up high, dark basalt towards its east end) runs down into the island's rocky plain, and at the mountain's east end the tunnel runs on a little further under a hood of rock that slopes down from the mountain (its warm rock darkening to basalt) to a rough rock arch with an overhanging slab, half buried in the crags beside it, with tumbled rocks, grass tufts and small pines down the seam. From there a chain of foothills runs on along the back of the start straight: dark basalt crags with basalt columns, charred trees and glowing cracks towards the island, warming into banded sandstone ridges and little stepped mesas with cacti towards the desert. So the mountain, the volcano and the desert read as one range. The foothills are solid rock; their gentle scree skirts are drivable

**13, 14, 18 and 19. Desert Canyon** (the back-right corner, behind the Hilltop Raceway)
- The raceway's exit lane runs on past a CANYON RALLY banner, and the grass fades into warm sand dunes. Big flat-topped mesas of red and orange rock with tall, calm stepped faces stand around the edges, with a butte in the middle, two rock arches (the road runs under one), rock spires, boulders, saguaro, barrel and prickly-pear cacti, tumbleweeds rolling across the sand and a sun-bleached cow skull on a rock
- A little abandoned gas station ("GAS ★ CACTUS JACK ★") with a pump, oil drums and a glowing sign that lights the forecourt at dusk
- The rally stage: a dusty dirt road with ruts and fast, wide sweeping curves round the butte. The tyres kick up dust clouds, the dirt is a little slippery, and the drift score works here too
- The canyon jump: a timber ramp with a boost strip launches the car over a deep crack in the rock onto a landing ramp on the far side. It always makes the landing, at any speed. A BYPASS road forks off before the ramp and goes round the crack's mouth, and a car that drops into the crack can drive out along its sandy floor (a rockfall closes off its far end, so there's no dead end)
- Fire barrels with flickering flames line the road and the bypass, so it's never too dark at dusk
- Both roads meet just before Lava Island's edge (a border of dark lava rocks; only the road goes through) and carry on as one, the volcano climb (straight on up the volcano)

**20 to 23. Sky Fair** (a column of four tiles down the whole east side, so the board stays one rectangle)
- The land stops in a cliff of soil, and beyond it lies a soft sea of white, lilac and blush cloud far below, with floating islands standing up out of it (green tops, peach rock sides vanishing into billows of cloud). Waterfalls spill off a few of them into the cloud, cotton-candy trees grow on them, and two hot-air balloons bob on their tethers
- The sky road runs over the islands, fenced with white posts and pink and mint rails, and it's two-way all along. From the raceway: where the jump straight turns north at its end, carry straight on east under the SKY FAIR arch, out along a harbor pier with round lanterns and a life ring, over island A, a sagging rope bridge, island B and a glass bridge, to the fair
- The fair, on the biggest island: an arch strung with bulbs ("welcome, racers!", with confetti the first time you drive under it), an open plaza with a golden star where you can drive about, a carousel with ponies going up and down, a bandstand with a little band, a clock tower, two domed pavilions and bunches of balloons. Fireworks go up over it at dusk
- From the plaza: straight on north up a striped boost ramp, over the gap past the airship and onto the north island (one way), or left over a glass bridge, a little island and a rope bridge (two-way)
- The north island: a banked loop round a Ferris wheel, then down a rickety wooden trestle held up by bunches of balloons to the desert canyon's rally road (a signpost marks the way up)
- The cloud sea is bouncy: a car that misses the jump springs back out of it and is put back on the run-up. The pink clouds under the jump wobble when they catch you
- A secret: a flagstone path through a gap in island A's fence leads over a little rope bridge to the hidden trophy island

**11 and 16. Back Country** (the rest of the two back rows)
- Plain low-poly grass and rock with gentle hills and a few rock clusters, for now, so the board stays one clean rectangle

**The Desk** (its own area, off to the west, not joined to any tile)
- A narrow kid's wooden desk at toy scale in the bedroom, with a window behind it and a slanting sunbeam
- A cute desktop 3D printer at the back left of the desk, facing the room, with a glowing nozzle, a spool of filament and a parking bay in front of it
- A big sheet of paper with a short hand-drawn marker road: out of the bay towards you, one right turn, over a ruler bridge on two coffee mugs and straight on to the desk's right edge. Dashed centre line, doodled arrows, scribbled trees and a river under the bridge
- Pencils laid end to end as guard rails, a closed laptop, a pile of erasers as boulders and sticky-note signs ("TURN →", "SLOW!!")
- Under the desk, a blue toy bin full of toys and a backpack lying on the floor with its strap trailing
- At the desk's right edge a bright orange toy track is clamped on. It drops down a long steep ramp, bends round through a battery booster with two spinning foam wheels, runs back past the bed into a big loop-the-loop, sweeps across the room and spirals down to land on the rug on the left, next to the cat. The pieces show their snap joints, and stands hold it up
- On the track the car rides on rails (steering only nudges it sideways), so the loop always works. During the drop the camera swings round to look across the room at the glowing bed
- The Desk button flies the camera over to it and back

**The Bedroom Floor** (round the desk, where the toy track lands; about three tiles by two)
- Warm wooden floorboards with no fixed road: drive anywhere, with invisible walls at the room's edges
- A big round braided rug (a little bumpy to drive on) with a ginger cat asleep on it. Its tail twitches and an ear flicks if you drive close or honk (`H` or the Honk button)
- Wooden letter blocks as a tunnel to drive through and a wobbly tower, a picture book propped open as a ramp, big crayons lying about like logs, a striped sock as a hill and a building-brick house
- A second window, with sunbeams falling on the floor and dust floating in them
- The bed in the back right corner, its headboard against the back wall, a slatted footboard facing you, and its starry blanket hanging to the floor down both long sides like a curtain. The side facing the room is the way in; the far side meets the diorama board
- Hints lead from left to right across the room: a trail of dropped crayon stubs from the landing past the props and through the block tunnel (with a paper "secret passage" sign) to the bed, a marble that rolls along the last stretch and under the blanket every few seconds, and a warm glow under the blanket that pulses brighter as you get close

**The Passage Under the Bed**
- Drive in through the blanket on the room side (it parts round the car and sways after), and the bed fades away so you can see underneath
- It's dim and cool blue in there: the room light drops away, and an old flashlight lying on its side lights the way
- Storage boxes at the head end, dust bunnies tumbling slowly along like tumbleweeds (bump them and they roll faster), a lost marble, a toy dinosaur half in shadow, and a tray of old toys along the foot
- A warm glow at the far side, where a plank propped on a stack of books leads up through the blanket onto the diorama board, right where Meadow Road starts

**Everywhere**
- A day-to-dusk switch (button or the `N` key): lamps, windows and headlights glow at dusk
- Orbit camera: drag to look around, scroll or pinch to zoom
- Test drive (the Drive button or `C`): a short intro prints your car on the desk's 3D printer layer by layer, the build plate slides out and the car drops onto the paper road (Skip, Space or Esc skips it). Then drive with WASD or the arrow keys, Space to brake, `R` to put the car back on the road, Esc to stop. `V` or the camera button switches between the cameras: a chase camera (the one you start with) up behind the car looking well down the road, swinging a little into the turns and seeing wider as you speed up (scroll or pinch to zoom it in or out; it remembers), keeping down low in tunnels, the cave and under the jungle's green tunnels, and a free camera: fly anywhere over the board (WASD, E/Q up and down, Shift faster, drag to look, wheel or pinch to fly forward and back) and click or tap any road to drop the car there, so you don't have to start from the beginning (Esc or `V` goes back). On touch screens, on-screen buttons appear. The camera follows the car, and you bump into pencils, erasers, signs, the laptop and the desk edge, and drive up over the ruler bridge
- Park on the photo spot at the top of Lava Island to get a "Print it for real" button
- After the landing ramp you can explore the bedroom floor, and drive through the passage under the bed out onto the board at the foot of Lantern Ridge, and on to Meadow Road and the rest of the diorama

Everything is built in code from simple flat-shaded shapes. The only textures are drawn in code too (the paper road, wood grain, floorboards, rug, blanket, letters and signs). The tile colours come from one palette in `src/palette.js`.

## How the car drives

- Arcade handling, tuned to be easy to judge: the throttle eases in and pulls strongly off the line, easing off near top speed; the brakes bite harder the longer you hold them, so a dab slows you a little and a long press stops you short; steering turns in smoothly, straightens up quickly when you let go, and is a little calmer at top speed
- Bumping into things: the car slides along walls, rails, banks and buildings instead of stopping dead. A glancing hit barely slows it and it turns to run along the wall; only a real head-on hit stops it with a bonk. It moves in small steps every frame, so it can't skip through a thin rail even at speed on a slow frame
- Small things get knocked over instead of stopping you: little trees, palms, bushes, ferns, flowers, cacti, the raceway's corner flags, tyre stacks and beach umbrellas. Trees topple away from the car, bushes squash flat in a flurry of leaves, tyre stacks tumble off, and the car only loses a little speed. A while later, once you're well away, each one springs back up where it was. Big rocks, buildings and the mountains stay solid. You can drive over the beach towels
- Drifting: turn hard at speed for a moment, or tap the handbrake (Space) in a corner, and the tail steps out and the car turns tighter than it could gripping, losing only a little speed, with thick tyre smoke. Come out of a long drift without touching anything and the car gets a small kick of speed (a pop of smoke out of the back)
- A gentle helping hand in corners: on a road the car is nudged round with it (more in tight corners, and when it's about to run off the edge), unless you steer the other way. It never steers for you and lets you leave the road on purpose

## Tyre smoke and skid marks

Everywhere you drive (the desk, the bedroom floor, the board), braking hard or turning hard at speed puts puffs of low-poly smoke behind the rear wheels and lays dark skid marks that fade away after a few seconds. Landing the jump kicks up a puff too. They come from fixed pools (700 skid-mark strips, 90 puffs, plus confetti and firework sparks), each drawn in one go, and hidden when there's nothing to show.

## Performance

The world is a few thousand small shapes, so a few things keep it quick:
- Once everything is built, `bake.js` merges every mesh that never moves into one mesh per material and per tile-sized cell. It finds what moves by running every animation through a few states first, so anything animated is left alone
- Street lamps don't each have a light. A pool of ten lights follows the camera to the nearest lamps, and only at dusk
- The bedroom's lights switch off while you look at the diorama, and the street lamps switch off while you're in the bedroom
- Bloom only runs from dusk on, when there's something to glow
- Every mix of lights is compiled at load, so nothing stutters when you switch to dusk or fly to the desk

## Run it

```sh
npm install
npm run dev            # local dev server
npm run build          # static site in dist/ (works on GitHub Pages)
npm run build:preview  # everything in one HTML file in dist-preview/
```

## Code map

| File | What it holds |
| --- | --- |
| `src/palette.js` | The shared colour palette |
| `src/terrain.js` | Tiles, hills, pond, sea, soil sides, the main road, the race track (bank, bridge deck, jump ramps), the creek, the exit lane, and Lantern Ridge's mountain, link road, drift road, summit road, flat spots and fence |
| `src/car.js` | The little car |
| `src/props.js` | Shared builders (trees, cottages, lamps, rocks, flowers, clouds) and the Meadow Road tile |
| `src/cove.js` | The Lighthouse Cove tile |
| `src/mountain.js` | The Mountain Pass tile: cutaway mountain, tunnel, portals |
| `src/raceway.js` | The four-tile Hilltop Raceway: bridge, jump, creek and all the trackside props |
| `src/harbor.js` | The Neon Harbor round the raceway and the cove: city, Grand Hotel, marina, canal, tram, big screen, light trails, paparazzi, fireworks, the secret billboard and the highway |
| `src/neon.js` | The neon materials (soft by day, bright at dusk) |
| `src/desk.js` | The desk area: furniture, paper road drawing, pencils, mugs, laptop, signs |
| `src/printer.js` | The desk's 3D printer and the print-the-car intro |
| `src/toytrack.js` | The orange toy track from the desk to the rug, its clamps, booster, loop, spiral and stands, and the toy bin and backpack under the desk |
| `src/room.js` | The bedroom: boards, walls all round with a ceiling and a door (so the board can't be seen from inside), the arched mousehole behind the bed, rug, cat, blocks, book, crayons, sock, brick house, bed, sunbeams, the hints, the passage under the bed, and driving on the floor and out onto the board |
| `src/worldSky.js` | The board's own sky once you're through the mousehole: a pastel gradient dome that goes orange and purple at dusk with a glow round the sun, puffy clouds on the horizon, and a sea of cloud under the board's edges |
| `src/ridge.js` | The Lantern Ridge tiles: stone walls, guard rails, cedars and pines (snowy up high), chevron boards, lamps, the shrine, the summit lookout, signs, barriers, and the island roads' basalt walls |
| `src/drift.js` | The drift score on the drift road, the summit road and the snow road |
| `src/foothills.js` | What stands on the foothills east of Mountain Pass's mountain (basalt columns, charred trees, glowing cracks, sandstone boulders, cacti), and clearing the trees that stood where they now are |
| `src/signposts.js` | Fingerposts at the main junctions (13 of them, one shared arrow shape, styled per area: wood, snow, pirate, bamboo, basalt, sandstone, neon, candy-striped sky); each stands just off the road, slides to a clear spot, clears the small props right there and breaks like a pole |
| `src/seams.js` | Where two areas meet: pebbles and stones, grass tufts, flower clumps, low bushes and the odd small pine scattered across the line in both areas' colours (never on or beside a road, in water or on steep ground); goes with the colour tongues terrain.js's seamWarp makes there |
| `src/suspension.js` | The look of springs (the driving is unchanged): from how the car moves, the body leans out of corners, squats on the gas, dips its nose on the brakes and bounces on landings, bumps and knocks, while each wheel stays down on the road and squashes into its arch |
| `src/carStyle.js` | The car's looks, over the garage: the configurator's paints, bodies and parts (from `configurator/src/car.js`), the 10 hidden parts and special paints found in the world, what's found and kept (saved in the browser, packed into the share link), and each body's engine sound (`VARIANT_OF`: Standard, SUV, Race car, F1) |
| `src/garage/stage.js` | The start scene: the configurator's workshop (turntable, walls, shelves, lights, print-in) as its own scene placed on the desk's printer bay and drawn with the world's renderer; the world car is a holder the garage mounts any of the 8 bodies into; `setOpen()` folds the walls down for Test drive |
| `src/garage/ui.js`, `src/garage/garage.css` | The garage's menus (body, paint, wheels, spoiler, front, extras, creator mode, checkout), from the configurator, scoped under `#garage-ui` |
| `src/admire.js` | Seven admire spots (Lantern Ridge lookout, volcano, pirate ship, harbor, oasis, Ferris wheel, peak): a marked bay with a prompt, the car glides into a pose, an orbit camera circles it, photo mode with filters and PNG download, a share link and Buy |
| `src/garages.js` | Five drive-in garages styled per area (meadow barn, neon pit, motel with a gas pump, Japanese temple garage carved into the cliff beside the Lantern Ridge drift road, candy tent at the Sky Fair): door closes, a little workshop moment, then the fitting screen with the car on a turntable |
| `src/capsules.js` | Ten glowing capsule boxes, one in each area's secret corner: drive through one for a fanfare and a found card, and an arrow points to the nearest garage |
| `src/sound.js` | The car's sounds, synthesized live with Web Audio (no files), using the settings from the sound lab: a kart-brrm engine with a real six-gear feel (rev drop and kick on upshifts, blip and pops on downshifts, burble when coasting), in Standard, SUV, Race car and F1 variants (`carSound.setVariant`; Standard for now); the idle wobble of the body; a low gritty tyre scrub in drifts and hard stops, with the engine dipping under it; plank clacks and gravel ticks; landing thuds, knocks and crashes, a whoosh on the drift kick, a muffled echo in the cave and the tunnel; a master limiter that keeps peaks under about 0.45; one shared volume (loud, soft, off; M) remembered in the browser |
| `src/lava.js` | Lava Island: the lava moat and rivers, crater pool, smoke and steam, the stone bridges, gate, lava lanterns, the summit plaza (podium, photo spot), the desert sign, and the ash, charred trees and cinders spilling over into the jungle and the desert |
| `src/desert.js` | The Desert Canyon: the jump's ramps, rock arches and spires, cacti, tumbleweeds, the skull, the gas station, fire barrels, the CANYON RALLY banner, the rockfall and boulders |
| `src/dunes.js` | The dunes road through the desert's front-left pocket: rippled crests, the oasis (pool, reeds, palms, camels, striped market tent, crates and lanterns that glow at dusk) and the ruins (half-buried pillars and walls, the sand-filled archway the road drives through, the sphinx head, a toppled statue, pots, a scarab and a lizard); the crests, hop and road are in terrain.js (DUNES, DHOP, dunes) |
| `src/sky.js` | The Sky Fair: the cloud billows, the sky road's paving, its bridges (pier, rope, glass, trestle) and fences, the jump with its boost ramp, the airship and the bouncy clouds, the entry arches and signs, and the fair (carousel, Ferris wheel, bandstand, clock tower, pavilions, balloons, hot-air balloons, the trophy on the summit island, fireworks); the islands step up at different heights (SKY_ISLES in terrain.js) |
| `src/skyFloat.js` | What makes the Sky Fair float: rocky undersides under every island (roots, vines, crystals, waterfalls fading into the cloud, a cloud patch below), the sky spire (banded rock column, its spiral road with candy rails, the plank bridge and the summit island with the trophy), the wind geyser pad and its landing ring, drifting decor islands with shadows on the cloud, floating crystals and paper lanterns (painted glows at dusk), sky whales and paper-kite birds. The spiral's driving (spireAt, spirePoint) and the geyser launch (SGEY, skyGeyser) are in terrain.js and drive.js; the camera swings out beside the car round the spire (drive.js, spireHides) |
| `src/winter.js` | Winter flair along the outside snow road: lanterns, the ski jump, the ice tunnel, the chairlift with skiers and a snowboarder, the cocoa stand, snowmen, the yeti, the avalanche puff, the northern lights and the thaw's icicles and flowers |
| `src/snow.js` | The Snowy Peaks tiles (chalet ledge, snowman and sled, frozen waterfall, snowy forest, snowfall) and the plain back-row tiles |
| `src/cave.js` | The pirate smugglers' cave inside the range: its floor and rock walls, the lagoon and ship, treasure, camp, waterfall cave, plank bridge, the cave mouth and the monster head, and the see-through view |
| `src/caveLife.js` | The cave's life: the chests that pop open, bats, glowing mushrooms, the ship's lookout, parrot and cannon, the octopus, crabs and treasure sparkles |
| `src/jungle.js` | The jungle at the range's foot: palms, ferns, big leaves, vine trees, temple ruins, the rope bridge and gorge stream, and the trees on the range's tail |
| `src/jungleRun.js` | The jungle run's set pieces: the drive-through temple, the waterfall, pool, stream ford and pond, the green tunnels, flowers, fire poles, parrots, the monkey, butterflies, fireflies, sun shafts, and the chase camera's line-of-sight check |
| `src/race.js` | The race: grid trigger, start lights, lap timer, the blue car's driving, the podium |
| `src/fx.js` | Tyre smoke, snow spray, skid marks, confetti and fireworks |
| `src/drive.js` | Drive mode: controls, arcade handling, drifts and the drift kick, the corner assist, collisions (sliding along walls, small steps), decks (driving over or under the bridge), the jumps, the chase camera (the default), the follow camera (the toy track always rides in Follow, then goes back to your camera) and the free camera (the car waits; dropAt puts it on a road). On the spire it keeps the car's corners inside the rails (CORNERS, spireNudge) |
| `src/freeRoam.js` | The free camera (V, after Follow): fly anywhere (WASD, E/Q up and down, Shift faster, drag to look, wheel or pinch to fly forward and back), a marker on the nearest road under the pointer, and a click or tap drops the car there |
| `src/breakables.js` | The small things the car knocks over (little trees, bushes, cacti, flags, tyre stacks, umbrellas) and how they fall and spring back |
| `src/glow.js` | Glowing materials driven by the day/dusk switch |
| `src/bake.js` | Static batching: merges every mesh that never moves into a few big ones (plain one-colour materials are merged across colours, with the colour moved into the vertices) |
| `src/shadowCache.js` | Cached sun shadows: the still things are drawn into the shadow map once, and only the moving things whose shadow can reach the screen are drawn each frame (looks exactly the same, far fewer draws) |
| `src/lampGlow.js` | The painted glow round each lamp's foot at dusk, for every lamp that hasn't got one of the few real lights (main.js's pool) just now; one mesh for all of them |
| `src/main.js` | Renderer, camera, lighting, the street-lamp light pool, bloom, day/dusk switch, animation loop; the start in the garage and Test drive (the garage's picture, from the same camera, fades over the bedroom as the camera pulls back to the car on the desk; 🔧 Garage goes back) |
