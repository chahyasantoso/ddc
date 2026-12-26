# DDC

A photo story: one old Honda Vario, 48 photos, and the road from Surabaya to Bandung for the Dicoding Developer Conference.

| Address | What it is |
|---|---|
| `/` | RODA, the story as paper theatre: one wheel is the letter O of every word |
| `/versi-1` | The first version: the ride in 3D, from before dawn to night. Nothing links to it |
| `/admin` | Where stops, photos and captions are kept |

Everything moves with [gerak](https://github.com/chahyasantoso/gerak), chahya's own animation engine.

## Documents

| Read | When |
|---|---|
| [DESIGN.md](DESIGN.md) | Before changing anything a visitor sees: the idea, colours, type, photos, motion, words |
| [CLAUDE.md](CLAUDE.md) | Before writing code: the rules, what never to do, the commands. Claude reads it by itself |
| [src/roda/README.md](src/roda/README.md) | How `/` is built, and how to add a scene |
| [src/ride/README.md](src/ride/README.md) | How `/versi-1` is built |
| [DEVELOPMENT_LEARNINGS.md](DEVELOPMENT_LEARNINGS.md) | What was learned about D1 and Cloudflare Pages |

## Run it

You need Node 22.12 or newer.

```sh
npm install
npm run db:setup    # makes the local database
npm run db:seed     # fills it with sample stops
npm run dev
```

For `/admin`, put `ADMIN_PASSWORD=...` in a file named `.dev.vars`. Git ignores it. `npm test` runs the tests.

The sample stops are not the real ones. The photos come from Cloudinary, so you need to be online to see them.

Cloudflare Pages builds every push. `master` is the live site, and every other branch gets a preview. Previews read and write the live database.
