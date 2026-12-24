# The ride

The public page: one scroll from Surabaya to Bandung, moved from start to end by [gerak](https://github.com/chahyasantoso/gerak).

`src/pages/index.astro` renders every stop and photo as plain HTML. With WebGL 2, `main.ts` then builds the ride over it from the same data; without it, without JavaScript, or with `?foto` in the address, the plain photo story stays.

## How it fits together

- `score.ts` turns the stops and photos from the database into a score: which scene shows which photo, and where on the scroll. New stops and photos get their place by themselves.
- `stage.ts` holds the one engine, its clocks (`pos` is the scroll, `ride` follows it smoothly, `ambient` is time) and the drawing order.
- `scenes/` are the Three.js and shader scenes: `road`, `island`, `sheet` (full-screen photos), `clouds` (the wipe between them).
- `canvas/` draws the rain and the photos made of dots. `dom/` is the text, the prints, the controls, the viewer and the ending.
- `palette.ts` sets the hour of the day. `geo.ts` holds the route, the mountains and the plate letters of each region.

"Mesin" on the page counts what gerak writes to each of these outputs per second.

## Assets

`public/ride/` is built by the scripts in `assets-src/` (Python, with `bpy` for Blender); each says at its top how to run it. The models are then packed with `gltfpack -cc -kn -km`; `vario-ringan.glb`, the lighter bike for phones, adds `-si 0.35 -sa -se 0.03`. The textures are from Poly Haven (CC0), the coastline is from Natural Earth. The mountains stand where they are in reality, the land between them is made up, and so is the exact line of the road.

`water/*.webp` are masks drawn by hand for six photos: only the water inside them moves.

## gerak

It is not on npm yet, so it is packed in `vendor/`. To update it, run `npm pack` in the gerak repository, replace the file and run `npm install`.
