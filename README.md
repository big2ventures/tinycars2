# Tiny Cars

A tiny, cheerful low-poly world in the browser, built with three.js. It starts as one small diorama tile and will grow into a bigger map to drive around and explore.

## Tile 1: the meadow road

- A 24 × 24 diorama board with soft hills, a pond and cut-away soil sides
- One road winding from edge to edge, so later tiles can connect to it
- A faceted little car with a suitcase on the roof
- Cottages with candy-coloured roofs, a roadside juice stand, trees, rocks, flowers and drifting clouds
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
| `src/terrain.js` | Board, hills, pond, soil sides and the road curve |
| `src/car.js` | The little car |
| `src/props.js` | Cottages, juice stand, lamps, trees, rocks, flowers, clouds |
| `src/outline.js` | The cartoon ink-line pass (depth + normal edges) |
| `src/main.js` | Renderer, camera, lighting, bloom, day/dusk switch, animation loop |
