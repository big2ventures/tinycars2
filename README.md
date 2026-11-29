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

**4–5. Hilltop Raceway** (two tiles east of the pass)
- The road out of the mountain tunnel runs straight onto the start straight, under the chequered arch
- One flowing lap over the hills: up a climb after the start, a tight hairpin at the far end, a long rolling back straight with a small jump crest where the car gets a little air, and a sweeping bend back to the start
- Red-and-white curbs on the corners and down the start straight, white edge lines, tyre stacks round the outside of the corners
- After a lap, take the exit lane: painted arrows bend off the start straight, an EXIT sign stands where it splits, and the curbs have a gap. It ends at the tile's north edge, ready for the next area
- Two grandstands overlooking the start straight, a pit garage in the infield, a golden trophy on the infield hill and two race cars doing laps

**The Desk** (its own area, off to the west, not joined to any tile)
- A kid's wooden desk at toy scale in the bedroom, with a window behind it and a slanting sunbeam
- A big sheet of paper with a hand-drawn marker road, a dashed centre line, doodled arrows, scribbled trees and a river
- Pencils laid end to end as guard rails, a closed laptop the road crosses, a ruler bridge on two coffee mugs, a pile of erasers as boulders and sticky-note signs ("TURN →", "SLOW!!")
- A cute desktop 3D printer next to the start of the road, with a glowing nozzle and a spool of filament, and a parking bay in front of it
- The road ends at the desk's front edge, where a bright orange toy track is clamped on. It drops down a long steep ramp, runs through a battery booster with two spinning foam wheels, does a big loop-the-loop, spirals down past the drawers and a dangling backpack strap, and lands on the floor on a curved ramp. The pieces show their snap joints, and stands hold it up
- On the track the car rides on rails (steering only nudges it sideways), so the loop always works, and the camera pulls back at the top of the drop
- The Desk button flies the camera over to it and back

**The Bedroom Floor** (round the desk, where the toy track lands; about three tiles by two)
- Warm wooden floorboards with no fixed road: drive anywhere, with invisible walls at the room's edges
- A big round braided rug (a little bumpy to drive on) with a ginger cat asleep on it. Its tail twitches and an ear flicks if you drive close or honk (`H` or the Honk button)
- Wooden letter blocks as a tunnel to drive through and a wobbly tower, a picture book propped open as a ramp, big crayons lying about like logs, a striped sock as a hill and a building-brick house
- A second window, with sunbeams falling on the floor and dust floating in them
- The bed along the room's right edge, its foot against the diorama board and its starry blanket hanging to the floor like a curtain on every side
- Soft hints lead round the back of the bed: a trail of dropped crayon stubs from the landing ramp, a marble that rolls along it and under the blanket every few seconds, a warm glow leaking out under the blanket, and a paper "secret passage" sign taped to the block tunnel

**The Passage Under the Bed**
- Drive in through the back curtain (it parts round the car and sways after), and the bed fades away so you can see underneath
- It's dim and cool blue in there: the room light drops away, and an old flashlight lying on its side lights the way
- Dust bunnies tumble slowly along like tumbleweeds (bump them and they roll faster), a lost marble, a toy dinosaur half in shadow, and a tray of old toys along the front
- A warm glow at the far end, where a plank propped on a stack of books leads up through the foot curtain onto the diorama board, right where Meadow Road starts

**Everywhere**
- A day-to-dusk switch (button or the `N` key): lamps, windows and headlights glow at dusk
- Cartoon ink outlines around every shape (toggle with the button or the `O` key)
- Orbit camera: drag to look around, scroll or pinch to zoom
- Test drive (the Drive button or `C`): a short intro prints your car on the desk's 3D printer layer by layer, the build plate slides out and the car drops onto the paper road (Skip, Space or Esc skips it). Then drive with WASD or the arrow keys, Space to brake, `R` to put the car back on the road, Esc to stop. On touch screens, on-screen buttons appear. The camera follows the car, and you bump into pencils, erasers, signs and the desk edge, and drive up over the laptop and the ruler bridge
- Park back in the bay in front of the printer to get a "Print it for real" button (for now it only logs the click; the shop isn't built yet)
- After the landing ramp you can explore the bedroom floor, and drive through the passage under the bed out onto Meadow Road and the rest of the diorama

Everything is built in code from simple flat-shaded shapes. The only textures are drawn in code too (the paper road, wood grain, floorboards, rug, blanket, letters and signs). The tile colours come from one palette in `src/palette.js`.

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
| `src/terrain.js` | Tiles, hills, pond, sea, soil sides, the main road, the race track, its jump crest and exit lane |
| `src/car.js` | The little car |
| `src/props.js` | Shared builders (trees, cottages, lamps, rocks, flowers, clouds) and the Meadow Road tile |
| `src/cove.js` | The Lighthouse Cove tile |
| `src/mountain.js` | The Mountain Pass tile: cutaway mountain, tunnel, portals |
| `src/raceway.js` | The two-tile Hilltop Raceway |
| `src/desk.js` | The desk area: furniture, paper road drawing, pencils, mugs, laptop, signs |
| `src/printer.js` | The desk's 3D printer and the print-the-car intro |
| `src/toytrack.js` | The orange toy track from the desk to the floor, its clamps, booster, stands, the drawers and backpack |
| `src/room.js` | The bedroom floor: boards, rug, cat, blocks, book, crayons, sock, brick house, bed, sunbeams, the hints, the passage under the bed, and driving on the floor and out onto the board |
| `src/drive.js` | Drive mode: controls, arcade handling, collisions, the jump at the raceway crest, follow camera |
| `src/glow.js` | Glowing materials driven by the day/dusk switch |
| `src/outline.js` | The cartoon ink-line pass (depth + normal edges) |
| `src/main.js` | Renderer, camera, lighting, bloom, day/dusk switch, animation loop |
