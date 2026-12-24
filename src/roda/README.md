# RODA (`/roda`)

A second take on the DDC photo story, as a moving sample of the concept. One wheel rolls from Surabaya to Bandung and is the letter O of every word on the way. The first site stays at `/`.

Three rules:

1. The round thing is real (3D, or cut from the ride photos). Everything else is flat paper.
2. Nothing moves unless the wheel causes it.
3. Each stop has one word, one colour and one round thing.

## Files

| File | What it holds |
|---|---|
| `score.ts` | Numbers only: the scroll timeline `V` (hundredths of a screen), the wheel's path, how words are set, how paper wakes and is knocked over |
| `main.ts` | The scenes: letters, sheets, paper, the falls, the 48 photos, the hand on the wheel |
| `things.ts` | The round things: wheel, inner tube, dishes made from photos, spinner |
| `stage.ts` | The Three stage. One unit is one CSS px at z = 0, so letters and wheel share coordinates |
| `drops.ts` | Splash drops, drawn on a canvas |
| `../styles/roda.css` | Looks and stacking order |
| `../../assets-src/roda/props.mjs` | Draws the paper props into `public/roda/` |
| `../../assets-src/roda/cut.py` | Cuts the rider out of photo 10. Only the outline is saved, never the photo |

The ride photos are loaded from Cloudinary by photo id and are not in this repo.

## Built and not built

Built: RODA, the list, GASPOL (Surabaya), NASGOR (Nganjuk), GOMBLANG and BYUR! (the waterfall), the wheel of all photos.
Only in the list so far: WONOSOBO, SOTO, BASO, NGODING.

## Working on it

- `/roda?frames` shows gerak's frame recorder.
- In dev, `window.roda.V` has the timeline.
- A new scene is a new stretch of `V`, a pose for the wheel in `orbAt`, a sheet, and a `setLetters` call.
- `vendor/gerak-0.0.0.tgz` was packed from gerak's main on 24 December 2026. Both `/` and `/roda` use it.
