# RODA (`/roda`)

A second take on the DDC photo story. One wheel rolls from Surabaya to Bandung and is the letter O of every word on the way. The first site stays at `/`.

Three rules:

1. The round thing is real (3D, or cut from the ride photos). Everything else is flat paper.
2. Nothing moves unless the wheel causes it.
3. Each stop has one word, one colour and one round thing.

## Files

| File | What it holds |
|---|---|
| `score.ts` | Numbers only: the scroll timeline `V` (hundredths of a screen), the wheel's path, how words are set, where photos land, how paper wakes and is knocked over |
| `main.ts` | The scenes: letters, sheets, paper, the falls, the 48 photos, the hand on the wheel |
| `things.ts` | The round things: wheel, inner tube, dishes made from photos, spinner |
| `stage.ts` | The Three stage, in three layers: behind the wheel, the wheel, in front. One unit is one CSS px at z = 0, so letters and wheel share coordinates |
| `cards.ts` | Photos as 3D cards that bend, used on the falls, in the pool and on the last wheel |
| `viewer.ts` | A photo held up to be looked at: tap one to open it |
| `drops.ts` | Drops of water and soup, drawn on a canvas |
| `captions.ts` | Approved captions for photos that have none in the database yet |
| `../styles/roda.css` | Looks and stacking order |
| `../../assets-src/roda/props.mjs` | Draws the paper props into `public/roda/` |
| `../../assets-src/roda/cut.py` | Cuts the rider out of photo 10. Only the outline is saved, never the photo |

The ride photos are loaded from Cloudinary by photo id and are not in this repo.

## The scenes, in order

| Word | Stop | What the wheel does |
|---|---|---|
| RODA, then the list | | Drops in, then turns through all seven words |
| GASPOL | Surabaya | Is the O, then runs the street over |
| NASGOR | Nganjuk | Pulls the night in like a curtain and becomes the plate |
| WONOSOBO | Wonosobo | Unrolls the market from the top. Four baskets are the Os, then hop onto the mat |
| SOTO | Purwokerto | Lands, and the shock stands the food stall up. The plate splits in two for the two Os |
| GOMBLANG, BYUR! | Curug Gomblang | Swings on the sign, goes over the falls and comes up as an inner tube |
| BASO | Tasikmalaya | The pool drains into the tube, which flips over into the bowl |
| NGODING | Bandung | Stamps the page, which flips over tile by tile. The O is a loading spinner |
| All photos | | Gathers the 48 photos on its rim. Drag, tap a card at the side or use the arrow keys to turn it |

## What a phone can hold

A phone's browser has little memory for drawings, and leaves out what does not fit: photos go missing. So:

- Every node belongs to an act (`during` and `ACT` in `main.ts`), the stretch of the scroll it shows in. Outside it, gerak's `writer.drawing(node, "none")` has the browser let go of it. Set `act` before you `make` a node.
- A flat card is only as large as it shows (`widest`), and nothing on the page is a paper sheet larger than the screen.
- All 3D cards share one sheet of small pictures. The few that show large get a sharp picture each, at most 13 on a phone.
- To see a phone's limits on a computer, start Chromium with `--force-gpu-mem-available-mb=64`.

## Working on it

- `/roda?frames` shows gerak's frame recorder.
- In dev, `window.roda.V` has the timeline. The page height follows `V.end`.
- A new scene is a new stretch of `V`, a pose for the wheel in `orbAt`, a sheet, and a `setLetters` call.
- Name a CSS variable in a pose without its dashes: `hx` becomes `--hx`.
- Paper props: `NODE_PATH=$(npm root -g) node assets-src/roda/props.mjs [names]` (needs Playwright).
- `vendor/gerak-0.0.0.tgz` was packed from gerak's main on 24 December 2026. Both `/` and `/roda` use it.
- Not tested yet: a real phone, Safari, Firefox, frame rate on a graphics card.
