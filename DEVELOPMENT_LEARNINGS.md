# What was learned about D1 and Cloudflare Pages

How RODA is built is in [src/roda/README.md](src/roda/README.md). This file is about where the site runs.

## Cloudflare Pages

- The site is rendered on request: a worker answers, not a folder of files. `scripts/fix-wrangler.mjs` turns Astro's build into what Pages expects, with `_worker.js` as the way in.
- If a deployment answers 404 everywhere, look there first: a leftover metadata file or a static build can keep the worker from being asked.
- A deployment keeps the variables that it was built with. After a password change it has to be deployed again.
- Every branch gets a preview, and **every preview reads and writes the live database**.

## D1

- `no such table` in development means that the local database is empty: `npm run db:setup && npm run db:seed`.
- D1 is SQLite. `batch` runs its statements as one: all of them, or none.
- Code that no longer needs a column goes live before the column is dropped. On 26 December 2026 the release did the dropping itself, on its first request and only in the build of `master` (`src/lib/server/tidy.ts` in commit 98d4718). It worked, but one visit right after it got a page without photos. So drop columns when hardly anyone visits.
- **Deployments from before 26 December 2026 can't read the tidied database.** Don't roll back to one. Undo a change with a new commit instead.
