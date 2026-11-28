# Tiny Cars

A tiny, cheerful low-poly world in the browser, built with three.js. It's a grid of diorama tiles joined by one road, growing into a bigger map to drive around and explore.

## Tiles

Each tile is a 24 × 24 board on a grid (`TILES` in `src/terrain.js`). The ground is one continuous height function over the whole world, so tiles join seamlessly, and a thin seam in the wooden plinth shows where they meet.

**1. Meadow Road**
- Soft hills, a pond and cut-away soil sides
- A faceted little car with a suitcase on the roof
- Cottages with candy-coloured roofs, a roadside juice stand, trees, rocks, flowers and drifting clouds

**2. Lighthouse Cove**
- The road carries on along a sandy bay and leaves by the south edge into the raceway
- A see-through block of sea, beach huts, umbrellas, a pier with a bobbing boat and a pink ice cream van
- A striped lighthouse on a rocky headland, with a sweeping beam at dusk

**3. Hilltop Raceway** (south of the cove)
- A wiggly race loop in a grassy bowl, with red-and-white curbs and a spur road from the main road
- A chequered start arch, an infield grandstand, a pit garage, tyre stacks and a golden trophy
- A little blue race car doing laps
- The main road leaves by the west edge, ready for the next tile

**Everywhere**
- A day-to-dusk switch (button or the `N` key): lamps, windows and headlights glow at dusk
- Cartoon ink outlines around every shape (toggle with the button or the `O` key)
- Orbit camera: drag to look around, scroll or pinch to zoom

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
| `src/terrain.js` | Tiles, hills, pond, sea, soil sides and the road across all tiles |
| `src/car.js` | The little car |
| `src/props.js` | Shared builders (trees, cottages, lamps, rocks, flowers, clouds) and the Meadow Road tile |
| `src/cove.js` | The Lighthouse Cove tile |
| `src/raceway.js` | The Hilltop Raceway tile |
| `src/glow.js` | Glowing materials driven by the day/dusk switch |
| `src/outline.js` | The cartoon ink-line pass (depth + normal edges) |
| `src/main.js` | Renderer, camera, lighting, bloom, day/dusk switch, animation loop |
