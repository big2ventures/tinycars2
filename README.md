# Tiny Cars

A tiny, cheerful low-poly world in the browser, built with three.js. It's a grid of diorama tiles joined by one road, growing into a bigger map to drive around and explore.

## Tiles

Each tile is a 24 × 24 board on a grid (`TILES` in `src/terrain.js`). The ground is one continuous height function over the whole world, so tiles join seamlessly, and a thin seam in the wooden plinth shows where they meet.

**1. Meadow Road**
- Soft hills, a pond and cut-away soil sides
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
- After a lap, take the exit lane: painted arrows bend off the start straight, an EXIT sign stands where it splits, and the curbs have a gap. It ends at the north edge, ready for the next area
- Two grandstands overlooking the start straight, a pit garage in the infield, a golden trophy on the infield hill and two race cars (they bank through the turn and fly the jump too). The blue one waits on the grid; the purple one laps
- **The race:** drive up to the grid and the blue car's waiting. The start lights on the arch count down 3, 2, 1 and go green, then it's one lap against the blue car with a lap timer and your place on screen. At the line: confetti, fireworks and a little podium with your time (your best is remembered in this browser), then the exit lane or another lap for a rematch. The blue car drives a good line, eases off a little if you fall far behind and pushes a little when you're ahead: a clean lap of about 17.4 seconds wins, about 17.9 loses. It's solid, so you can bump it, and it goes round you rather than through you. While you race, the purple car pulls over onto the grass. The blue car does a cool-down lap and stops on the grid again
- Lighthouse Cove's bay reaches into the raceway's south-west tile, so the board stays one rectangle along the east side

**8–10. Lantern Ridge** (the notch west of the Mountain Pass, plus a full strip down the west side of the board, so the board stays one rectangle)
- The bed's passage now comes out at the west edge of this strip, and a short road runs along the foot of the mountain to Meadow Road
- A cedar-and-pine mountain with a narrow two-lane drift road: it branches off at a wooden LANTERN RIDGE sign, climbs the south face in three tight back-to-back hairpins, passes a shrine gate, crosses the summit and sweeps down the far side in long flowing curves to the board's back edge, where it carries on into the backyard (the raceway's exit lane ends on the same edge)
- Built for drifting: the hairpins are wider, with orange-and-white chevron boards round the outside and a stone lantern on the knoll inside. The road has its own height: the mountain is cut away above it (mossy stone walls) and drops away below it (white guard rails). The rails and walls keep you on the road and slide you along them, even if you hit them nearly head-on, so you never get wedged or fall off. The forest off the road is out of bounds
- The shrine: a red gate at the back of a little niche, stone lanterns either side, and steps up to a tiny shrine on the hillside
- The summit lookout: a paved parking spot on the valley side with two bays, a glowing vending machine, a bench, a coin viewer, a SUMMIT sign and a string of paper lanterns, with a view over the whole board
- At dusk the street lamps, the stone and paper lanterns and the vending machine glow, and the car's headlights sweep across the trees
- **Drift score:** slide through a corner (turn hard at speed, or tap the handbrake) and the car's tail steps out and a small score counts up. Finish the slide without touching a rail or a wall and it pops up, worth double in a hairpin. Touch one and that slide's score is lost
- Where the mountain is cut off at the board's edges it shows layers of rock, like the tunnel mountain's cutaway

**The Backyard** (behind the board's back edge, not a tile, so the board stays one rectangle): the end of the test drive
- Two wooden plank roads on trestles carry on from the bottom of the Lantern Ridge drift road and from the raceway's exit lane, curve round behind the board and meet at an open garden door: a white rose arbour in a picket fence, with fairy lights
- Past the door a little stone patio with flower pots, then a plank ramp down into a big sandbox
- The sand is soft dunes: the car loses some grip and top speed, slides easily, and leaves tyre tracks wherever it drives (they fade after a while). Sliding throws up big clouds of sand
- A bucket-shaped sand castle with a flag, a big toy shovel to jump off, a half-buried toy excavator, and a tipped-over watering can with its puddle like a small lake
- The sky here is a big warm sunset (later and redder at dusk) that takes over as the camera goes behind the board
- **Photo spot:** follow the pennants from the foot of the ramp to the PHOTO SPOT square and stop. The camera swings round low in front of the car with the sunset behind it, confetti pops, and the "Buy this car" button comes up (for now it shows "The shop is coming soon!"). "Keep driving" (or Esc) carries on
- **Drift park** (the west half, signposted at the foot of the ramp; optional): stacked toy tyres to slalom, a line of cones (they get knocked flying and set up again), a bucket to donut round, a narrow gap between two sand castles to slide through sideways, a spinning top wandering about, and a little shovel ramp into a 180° slide
- **Combo score:** slides score as on the ridge, and linking them builds a combo: each slide, donut, gap, 180 or jump that follows the last within a moment adds one to the multiplier. Let it lapse and it's banked (points × combo). Bump into something or knock a cone and the combo is lost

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
- Test drive (the Drive button or `C`): a short intro prints your car on the desk's 3D printer layer by layer, the build plate slides out and the car drops onto the paper road (Skip, Space or Esc skips it). Then drive with WASD or the arrow keys, Space to brake, `R` to put the car back on the road, Esc to stop. `V` or the camera button switches between three cameras: the follow camera, a chase camera behind and a little above the car (like in most car games) and one riding alongside it. On touch screens, on-screen buttons appear. The camera follows the car, and you bump into pencils, erasers, signs, the laptop and the desk edge, and drive up over the ruler bridge
- Park back in the bay in front of the printer to get a "Print it for real" button (for now it only logs the click; the shop isn't built yet)
- After the landing ramp you can explore the bedroom floor, and drive through the passage under the bed out onto the board at the foot of Lantern Ridge, and on to Meadow Road and the rest of the diorama

Everything is built in code from simple flat-shaded shapes. The only textures are drawn in code too (the paper road, wood grain, floorboards, rug, blanket, letters and signs). The tile colours come from one palette in `src/palette.js`.

## Tyre smoke and skid marks

Everywhere you drive (the desk, the bedroom floor, the board, the backyard), braking hard or turning hard at speed puts puffs of low-poly smoke behind the rear wheels and lays dark skid marks that fade away after a few seconds. Landing the jump kicks up a puff too. In the sandbox the wheels always leave sand-coloured tracks, and sliding throws up big sand clouds. They come from fixed pools (1,400 mark strips, 90 smoke and 160 sand puffs, plus confetti and firework sparks), each drawn in one go, and hidden when there's nothing to show.

## Performance

The world is a few thousand small shapes, so a few things keep it quick:
- Once everything is built, `bake.js` merges every mesh that never moves into one mesh per material and per tile-sized cell. It finds what moves by running every animation through a few states first, so anything animated is left alone
- Street lamps don't each have a light. A pool of ten lights follows the camera to the nearest lamps, and only at dusk
- The bedroom's lights switch off while you look at the diorama, and the street lamps switch off while you're in the bedroom
- Bloom only runs from dusk on (and at the backyard's sunset), when there's something to glow
- The backyard's static shapes are flattened into a handful of meshes with their colours in the vertices; each cone, pennant and the spinning top are one mesh each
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
| `src/terrain.js` | Tiles, hills, pond, sea, soil sides, the main road, the race track (bank, bridge deck, jump ramps), the creek, the exit lane, and Lantern Ridge's mountain, link road, drift road, flat spots and fence |
| `src/car.js` | The little car |
| `src/props.js` | Shared builders (trees, cottages, lamps, rocks, flowers, clouds) and the Meadow Road tile |
| `src/cove.js` | The Lighthouse Cove tile |
| `src/mountain.js` | The Mountain Pass tile: cutaway mountain, tunnel, portals |
| `src/raceway.js` | The four-tile Hilltop Raceway: bridge, jump, creek and all the trackside props |
| `src/desk.js` | The desk area: furniture, paper road drawing, pencils, mugs, laptop, signs |
| `src/printer.js` | The desk's 3D printer and the print-the-car intro |
| `src/toytrack.js` | The orange toy track from the desk to the rug, its clamps, booster, loop, spiral and stands, and the toy bin and backpack under the desk |
| `src/room.js` | The bedroom floor: boards, rug, cat, blocks, book, crayons, sock, brick house, bed, sunbeams, the hints, the passage under the bed, and driving on the floor and out onto the board |
| `src/ridge.js` | The Lantern Ridge tiles: stone walls, guard rails, cedars and pines, chevron boards, lamps, the shrine, the summit lookout, signs |
| `src/yard.js` | The backyard: plank roads, garden door, patio, sandbox and dunes, castle, shovels, excavator, watering can, drift park toys, photo spot, sunset disc, and its driving rules |
| `src/drift.js` | The drift score on the drift road, and the backyard's combo score |
| `src/race.js` | The race: grid trigger, start lights, lap timer, the blue car's driving, the podium |
| `src/fx.js` | Tyre smoke, skid marks, confetti and fireworks |
| `src/drive.js` | Drive mode: controls, arcade handling, collisions, decks (driving over or under the bridge), the raceway jump, the follow, chase and side cameras |
| `src/glow.js` | Glowing materials driven by the day/dusk switch |
| `src/bake.js` | Static batching: merges every mesh that never moves into a few big ones |
| `src/main.js` | Renderer, camera, lighting, the street-lamp light pool, bloom, day/dusk switch, animation loop |
