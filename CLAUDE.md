# DDC

The photo story of chahya's scooter ride from Surabaya to Bandung, for the Dicoding Developer Conference. Astro on Cloudflare Pages, photos in Cloudinary, stops and captions in Cloudflare D1. [gerak](https://github.com/chahyasantoso/gerak) moves everything.

## Read first

- **[DESIGN.md](DESIGN.md) before any change that a visitor can see**: colour, type, layout, motion, photos, words. If your change breaks one of its rules, stop and ask, or change the rule there in the same commit.
- [src/roda/README.md](src/roda/README.md) before working on `/`.
- [src/ride/README.md](src/ride/README.md) before working on `/versi-1`, the first version of the site.
- [DEVELOPMENT_LEARNINGS.md](DEVELOPMENT_LEARNINGS.md) for D1 and Cloudflare Pages. Its parts on the old page are out of date, as it says itself.

## Code rules

1. Follow security best practices.
2. Write maintainable, readable code.
3. Follow KISS, SOLID, DRY and clean architecture.
4. Model states as discriminated unions, and handle them with an exhaustive `switch` that ends in `assertNever` (`src/lib/assertNever.ts`).

What that means here:

- Text from the database goes on the page as text (`textContent`, Astro's `{}`), never as HTML. Addresses from it are checked before use (`readStory` in `src/roda/story.ts`).
- Secrets live in Cloudflare's settings and in `.dev.vars`. This repository is public.
- All SQL is in `src/lib/server/`. An API route only reads the request and picks the answer.
- Pure numbers, drawing and page events stay in separate files. A scene never reaches into another scene.
- A comment says why, or what a number means. Names say the rest.
- `src/roda` is formatted with Prettier (`.prettierrc.json`).

## Never

- Run `db/schema.sql` against the live database. It drops the stops and photos.
- Commit the ride photos, or private details about anyone.
- Alter people in photos, or show a real number plate.
- Merge, or change live data, without chahya's word. A preview deployment uses the live database too.

## Commands

```sh
npm run dev                    # http://localhost:4321, needs the local database: npm run db:setup && npm run db:seed
npm test                       # login, sessions and input checks
npx astro check                # types: no errors
npx prettier@3.6.2 --check "src/roda/**/*.ts" src/styles/roda.css
npm run build                  # stop the dev server first
```

Every push to a branch gets its own preview from Cloudflare Pages. Check a visible change there, on a phone size too.
