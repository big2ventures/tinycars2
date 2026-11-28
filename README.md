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
- One big circuit across two tiles: a long straight, a sweeping hairpin and an infield chicane, with red-and-white curbs
- A chequered start arch, two grandstands, a pit garage, tyre stacks and a golden trophy on the infield hill
- Two race cars doing laps

**The Desk** (its own area, off to the west, not joined to any tile)
- A kid's wooden desk at toy scale on a patch of wooden floor, with a window behind it and a slanting sunbeam
- A big sheet of paper with a hand-drawn marker road, a dashed centre line, doodled arrows, scribbled trees and a river
- Pencils laid end to end as guard rails, a closed laptop the road crosses, a ruler bridge on two coffee mugs, a pile of erasers as boulders and sticky-note signs ("TURN →", "SLOW!!")
- A cute desktop 3D printer next to the start of the road, with a glowing nozzle and a spool of filament, and a parking bay in front of it
- The road ends at the desk's front edge, where a bright orange toy track is clamped on. It drops down a long steep ramp, runs through a battery booster with two spinning foam wheels, does a big loop-the-loop, spirals down past the drawers and a dangling backpack strap, and lands on the floor on a curved ramp. The pieces show their snap joints, and stands hold it up
- On the track the car rides on rails (steering only nudges it sideways), so the loop always works, and the camera pulls back at the top of the drop
- The floor is a plain placeholder for now
- The Desk button flies the camera over to it and back

**Everywhere**
- A day-to-dusk switch (button or the `N` key): lamps, windows and headlights glow at dusk
- Cartoon ink outlines around every shape (toggle with the button or the `O` key)
- Orbit camera: drag to look around, scroll or pinch to zoom
- Test drive (the Drive button or `C`): a short intro prints your car on the desk's 3D printer layer by layer, the build plate slides out and the car drops onto the paper road (Skip, Space or Esc skips it). Then drive with WASD or the arrow keys, Space to brake, `R` to put the car back on the road, Esc to stop. On touch screens, on-screen buttons appear. The camera follows the car, and you bump into pencils, erasers, signs and the desk edge, and drive up over the laptop and the ruler bridge
- Park back in the bay in front of the printer to get a "Print it for real" button (for now it only logs the click; the shop isn't built yet)
- After the landing ramp you can drive around the floor. The diorama boards stand on the same floor, but the car can't drive up onto them yet. The code for driving on the board is ready (`boardWorld` in `src/drive.js`)

Everything is built in code from simple flat-shaded shapes, with no textures. All colours come from one palette in `src/palette.js`.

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
| `src/terrain.js` | Tiles, hills, pond, sea, soil sides, the main road and the race track |
| `src/car.js` | The little car |
| `src/props.js` | Shared builders (trees, cottages, lamps, rocks, flowers, clouds) and the Meadow Road tile |
| `src/cove.js` | The Lighthouse Cove tile |
| `src/mountain.js` | The Mountain Pass tile: cutaway mountain, tunnel, portals |
| `src/raceway.js` | The two-tile Hilltop Raceway |
| `src/desk.js` | The desk area: furniture, paper road drawing, pencils, mugs, laptop, signs |
| `src/printer.js` | The desk's 3D printer and the print-the-car intro |
| `src/toytrack.js` | The orange toy track from the desk to the floor, its clamps, booster, stands, the drawers, backpack and placeholder floor |
| `src/drive.js` | Drive mode: controls, arcade handling, collisions, follow camera |
| `src/glow.js` | Glowing materials driven by the day/dusk switch |
| `src/outline.js` | The cartoon ink-line pass (depth + normal edges) |
| `src/main.js` | Renderer, camera, lighting, bloom, day/dusk switch, animation loop |
