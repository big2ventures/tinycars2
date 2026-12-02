# Tiny Cars Garage (configurator)

The landing page: build your toy car on a turntable in a little workshop, rev it, then test drive it in the world or buy it.

It is its own site and never changes the world (`../src`, the root config and scripts). The car model is a copy of the world's `src/car.js` and the parts in `src/carStyle.js`; if those change, copy the change into `src/car.js` here.

**Hand-off to the world:** the chosen style is saved to `localStorage['tinycars.style']` and added to the world link as `#car=paint.spoiler.rims.roof.exhaust`, both formats the world already reads. Secret parts found in the world (`localStorage['tinycars.found']`) unlock here. Set `VITE_WORLD_URL` to where the world is hosted (default `../`; the preview build links to the world's preview).

Prices, stats and the printed size are example numbers in `src/main.js`.

```
npx vite --config configurator/vite.config.js                         # dev server
npx vite build --config configurator/vite.config.js                   # site in configurator/dist
npx vite build --config configurator/vite.config.js --mode preview \
  && node configurator/scripts/artifact.mjs                           # one-file preview page
```

## Share code (v4)

`#car=paint.spoiler.rims.roof.exhaust.body.tyres.bumper.hood.skirt.glow.decal`. The world reads the first
five fields and falls back to its defaults for parts it doesn't know yet.

Bodies: hatch, sixties, city, suv, trekker, sport, coupe, formula. Every other slot has 8 options; bumpers
are 8 per body (`BUMPERS` in src/car.js). Part builders live in src/parts.js, card pictures in src/thumbs.js.

Creator mode: open with `#creator-<key>` (or `?creator=<key>`), or hold the logo for 2 seconds and type the
key. It is remembered in this browser only. Not security: it only skips the "find it in the world" locks.
