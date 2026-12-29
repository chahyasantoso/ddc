# RODA (`/`)

The DDC photo story as paper theatre. One wheel rolls from Surabaya to Bandung and is the letter O of every word on the way. How it should look and move is in [DESIGN.md](../../DESIGN.md); this file says how it is built.

## The scenes, in order

| File in `scenes/` | Word | What the wheel does |
|---|---|---|
| `opening.ts` `list.ts` | RODA, then the list | Drops in, then turns through all seven words |
| `gaspol.ts` | GASPOL, Surabaya | Is the O, then runs the street over |
| `nasgor.ts` | NASGOR, Nganjuk | Pulls the night in like a curtain and becomes the plate, in the middle of a turning table with the photos around it |
| `wonosobo.ts` | WONOSOBO | Unrolls the market from the top. Four baskets are the Os, then hop onto the mat |
| `soto.ts` | SOTO, Purwokerto | Lands, and the shock stands the food stall up. The plate splits in two for the two Os |
| `gomblang.ts` | GOMBLANG | Swings on the sign, then goes over the falls |
| `byur.ts` | BYUR! | Comes up as an inner tube, until the plug is pulled |
| `baso.ts` | BASO, Tasikmalaya | The pool drains into the tube, which flips over into the bowl |
| `ngoding.ts` | NGODING, Bandung | Stamps the page, which flips over tile by tile. The O is a loading spinner |
| `ring.ts` | All photos | Gathers every photo on its rim |

## How it fits together

Each layer only knows the ones above it.

| Layer | Files | What it holds |
|---|---|---|
| Data | `load.ts` `theme.ts` `sections.ts` `places.ts` `pictures.ts` `props.ts` `cuts.ts` `story.ts` | Colours, what each section is made of (`sections.ts`), the photos and captions from the database, which photos a section shows (`places.ts`), which copy of a picture to ask for, the paper props, and what is cut out of the photos |
| Numbers | `timeline.ts` `curves.ts` `lettering.ts` `grounds.ts` `route.ts` `table.ts` `plan.ts` | When, where and how far. They touch no page and no 3D, so any moment can be worked out alone |
| Drawing | `stage.ts` `wheel.ts` `things.ts` `cards.ts` `drops.ts` `album/sheet.ts` | The Three.js stage and its three layers, the wheel and other round things, photos as cards that bend, a drop, a sheet in the wind |
| World | `movers.ts` `acts.ts` `hold.ts` `pace.ts` `world.ts` | What the engine moves, which nodes the browser holds, the visitor's hand on the photos, how fast a finger may scroll the story, and the one gerak engine with its writers and the scroll |
| Building blocks | `paper.ts` `round.ts` `turn.ts` `splash.ts` `gallery.ts` | Letters, sheets and props; the wheel and dishes; the hand on the last wheel; a burst of drops; all photos |
| Scenes | `scenes/*.ts` | One file each. A scene returns a `PhotoScene`: which photos it has, from where to where, the place of each, and the ground they lie on when opened |
| Page | `look.ts` `album/album.ts` `frame.ts` `showing.ts` `main.ts` `ride.ts` | Tapping, the gallery, what goes round the story, whether the ride or the plain story shows, Stage 1 pure-DOM opening with `roda.webp` stand-in (`main.ts`), and lazy Stage 2 that attaches Three.js and mounts scenes (`ride.ts`) |
| Plain story | `plain/chapters.ts` `plain/Story.astro` `plain/Word.astro` | The ride as a still page, made on the server from the same `sections.ts` and the same photos. It uses the first two layers only, and has only its layout for itself |
| For search and chats | `Head.astro` | Title, description, share picture, main address, and the same facts as structured data. `src/pages/sitemap.xml.ts` and `robots.txt.ts` go with it |

`album/` is what opens when a photo is tapped: `wind.ts` is the geometry of paper that bends, `sheet.ts` draws it, `flight.ts` is the way from the page to the pile and back, and `album.ts` is the pile of prints itself. It draws the flight on a canvas of its own (`air` in `world.ts`), which has no size while the gallery is closed.

`src/lib/assertNever.ts` is the end of every switch over a union.

Looks and stacking order are in `src/styles/roda.css`, those of the gallery in `roda-album.css`, those of the plain story in `roda-plain.css`. The paper props are drawn by `assets-src/roda/props.mjs` into `public/roda/`. `assets-src/roda/cut.py` cuts the rider out of photo 10 and saves only the outline, never the photo.

## Which photos a section shows

The admin panel decides, not the code. Each photo has a `section` in the database (**Tampil di** in the panel): a name from `SECTIONS`, or nothing for "only on the last wheel".

- `placedIn` (`places.ts`) gives a section the first photos meant for it, in the order of the ride, up to its `most`. The rest wait. The ride and the panel both ask it, so never pick photos in another way.
- A scene gets its photos from `story.shownIn(name)` and has to look right with any number of them, from none to `most`. `turnFor` (`curves.ts`) shares out its time: fewer photos rest longer.
- `most` is what fits on a phone at 412 × 780 without photos covering each other. Look at stills before you raise it.
- The plain story has room for all of them, so there waiting photos show in their section too.
- Fixed by photo id are only the cut-outs in `cuts.ts`, whose photos the server refuses to delete, and the name Banjarnegara for photo 17 in `soto.ts`.

## When the ride can't start

The plain story is always in the page, and it shows unless a script says otherwise. So a visitor without JavaScript needs nothing special. `data-showing` on `<html>` says what is on:

| `data-showing` | The visitor sees | Set by |
|---|---|---|
| none | The plain story | Nobody: no JavaScript, or a browser that can't draw the ride |
| `loading` | "Pompa ban dulu…", and after 9 seconds a link to the plain story | The first script in `index.astro` |
| `moving` | The ride | `main.ts`, once everything is there |
| `stuck` | The plain story with "Coba lagi" | The first script when a file does not arrive, `main.ts` when the ride fails, or `/?polos` |

- That first script and the few lines of CSS after it stand in the page itself, because any file may be the one that does not arrive. They also have to be readable for old browsers.
- After `stuck` the ride must leave the page alone. What listens to the scroll or the window takes the signal `off` of the world.
- A photo that is meant for no section shows with the next one of its stop. A stop without any gets a section with only its name.
- The wheel, the tube and the spinner are stills of the 3D ones: `assets-src/roda/rounds.mjs`. The dishes come from the photo host (`dishIn` in `cuts.ts`), so no part of a photo is in the repository.

## Adding a scene

1. Give it a stretch in `V` (`timeline.ts`). The page grows with `V.end`.
2. Add its colours to `theme.ts`, and the section to `SECTIONS` (`sections.ts`): place, word, what lies in the Os, colours, props and how many photos it can hold. The plain story and the list of stops show it from then on.
3. Add its ground to `grounds.ts`, and set the size and place of its word in `plan.ts`.
4. Add a leg to `LEGS` in `route.ts` and say what the wheel does there. The compiler asks for the missing case.
5. Write `scenes/<name>.ts`. It takes what it shows from its section, and says where that stands and how it moves: ground, letters, props, captions, and where photo `k` is at the moment `m`. With a `grip`, its photos can be pulled: letters and props then give way by themselves, anything else asks `brushed` (`hold.ts`).
6. Add it to the list in `main.ts`. If the ground at the foot of its plain section has a pattern, draw that in `roda-plain.css`.
7. Go through the list at the end of DESIGN.md.

## What a phone can hold

A phone's browser has little memory for drawings, and leaves out what does not fit: photos go missing. So:

- Every node belongs to an act (`w.act(from, to)`), the stretch of the scroll it shows in. Outside it, gerak's `writer.drawing(node, "none")` has the browser let go of it.
- A flat print is only as large as it shows (`print.width`), and no sheet of paper is larger than the screen.
- All 3D cards share one sheet of small pictures. The few that show large get a sharp picture each, at most 13 on a phone.
- A large picture is asked for in the size it shows at (`WIDTHS` in `pictures.ts`), from the moment a finger comes down, and the ones beside it load ahead.
- To see a phone's limits on a computer, start Chromium with `--force-gpu-mem-available-mb=64`.

## Working on it

- In dev, `window.roda.V` has the timeline. `/?frames` shows gerak's frame recorder.
- `/?polos` shows the plain story. Run Lighthouse on that one: on `/` it takes the loading screen for the page.
- `/?atur` shows sliders for how the scroll feels under a finger (`tuning.ts`). They change only the page that is open. The numbers for everyone are `FEEL` in `pace.ts`.
- The sample data has photos for two sections only, and no dishes: those are cut out of photos by their id in the live database.
- `/#nganjuk` opens the ride at that scene, with any name from `SECTIONS`, or `roda` for the last wheel. The moments are `ARRIVALS` in `timeline.ts`. The admin panel links to them.
- Name a CSS variable in a pose without its dashes: `hx` becomes `--hx`.
- In a pose, `z` is the level on the page, and `depth` is how far a card really comes out of it. `rotateX` leans the top back when it is positive on a round thing (`tiltX`), and towards you when it is negative on a card.
- Set a value on a card with a key from `CARD_KEYS` (`cards.ts`). `opacity` would copy its materials.
- Paper props: `NODE_PATH=$(npm root -g) node assets-src/roda/props.mjs [names]` (needs Playwright).
- The share picture and the site's icon: `assets-src/roda/share.mjs`, run the same way while the dev server is on.
- `vendor/gerak-0.0.0.tgz` was packed from gerak's main on 28 December 2026 (`9cb5619`).
- Not tested yet: Safari, Firefox, frame rate on a graphics card.
